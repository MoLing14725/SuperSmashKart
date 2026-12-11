import * as THREE from 'three';

const SAMPLE_CAPACITY = 20;
const LIFETIME = 0.30;
const MIN_SPACING_SQ = 0.16 ** 2;
const BREAK_DISTANCE_SQ = 7 ** 2;

// Two exhaust ribbons occupy one dynamic mesh. Each sample stores both exhaust positions.
export class BoostTrails {
  constructor(group) {
    this.samples = new Float32Array(SAMPLE_CAPACITY * 6);
    this.times = new Float32Array(SAMPLE_CAPACITY);
    this.count = 0;
    this.start = 0;
    this.time = 0;

    this.geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(SAMPLE_CAPACITY * 4 * 3), 3)
      .setUsage(THREE.DynamicDrawUsage);
    this.opacity = new THREE.BufferAttribute(new Float32Array(SAMPLE_CAPACITY * 4), 1)
      .setUsage(THREE.DynamicDrawUsage);
    const edge = new Float32Array(SAMPLE_CAPACITY * 4);
    const indices = new Uint16Array((SAMPLE_CAPACITY - 1) * 12);
    for (let i = 0; i < SAMPLE_CAPACITY; i++) {
      edge[i * 4 + 1] = edge[i * 4 + 3] = 1;
      if (i < SAMPLE_CAPACITY - 1) {
        const p = i * 4;
        indices.set([p, p + 1, p + 4, p + 1, p + 5, p + 4,
          p + 2, p + 3, p + 6, p + 3, p + 7, p + 6], i * 12);
      }
    }
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('aOpacity', this.opacity);
    this.geometry.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
    this.geometry.setDrawRange(0, 0);

    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x8edcff) } },
      vertexShader: /* glsl */`
        attribute float aOpacity;
        attribute float aEdge;
        varying float vOpacity;
        varying float vEdge;
        void main() {
          vOpacity = aOpacity;
          vEdge = aEdge;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        varying float vOpacity;
        varying float vEdge;
        void main() {
          float offset = abs(vEdge * 2.0 - 1.0);
          float core = 1.0 - smoothstep(0.10, 0.37, offset);
          float edge = 1.0 - smoothstep(0.38, 1.0, offset);
          gl_FragColor = vec4(mix(uColor, vec3(1.0), core * 0.54), vOpacity * edge);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'boost-trails';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    group.add(this.mesh);

    this.center = new THREE.Vector3();
    this.older = new THREE.Vector3();
    this.newer = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.toCamera = new THREE.Vector3();
  }

  update(dt, camera, left, right, color) {
    this.time += dt;
    while (this.count && this.time - this.times[this.start] >= LIFETIME) {
      this.start = (this.start + 1) % SAMPLE_CAPACITY;
      this.count--;
    }
    if (left && right) {
      let spacing = Infinity;
      if (this.count) {
        const previous = (this.start + this.count - 1) % SAMPLE_CAPACITY;
        this.center.fromArray(this.samples, previous * 6);
        spacing = this.center.distanceToSquared(left);
      }
      if (spacing > BREAK_DISTANCE_SQ) this.clear();
      if (spacing >= MIN_SPACING_SQ) this.append(left, right);
      this.material.uniforms.uColor.value.copy(color);
    }
    this.mesh.visible = this.count >= 2;
    if (!this.mesh.visible) return;

    const positions = this.position.array;
    const alpha = this.opacity.array;
    for (let i = 0; i < this.count; i++) {
      const slot = (this.start + i) % SAMPLE_CAPACITY;
      const previous = (this.start + Math.max(0, i - 1)) % SAMPLE_CAPACITY;
      const next = (this.start + Math.min(this.count - 1, i + 1)) % SAMPLE_CAPACITY;
      const life = Math.max(0, 1 - (this.time - this.times[slot]) / LIFETIME);
      const width = 0.115 * (0.16 + 0.84 * life);
      for (let side = 0; side < 2; side++) {
        const offset = side * 3;
        const nozzle = side === 0 ? left : right;
        if (nozzle && i === this.count - 1) this.center.copy(nozzle);
        else this.center.fromArray(this.samples, slot * 6 + offset);
        this.older.fromArray(this.samples, previous * 6 + offset);
        if (nozzle && i >= this.count - 2) this.newer.copy(nozzle);
        else this.newer.fromArray(this.samples, next * 6 + offset);
        this.toCamera.subVectors(camera.position, this.center);
        this.side.crossVectors(this.newer.sub(this.older), this.toCamera);
        if (this.side.lengthSq() < 1e-6) this.side.setFromMatrixColumn(camera.matrixWorld, 0);
        this.side.normalize().multiplyScalar(width);
        const j = i * 4 + side * 2;
        this.center.sub(this.side).toArray(positions, j * 3);
        this.center.addScaledVector(this.side, 2).toArray(positions, (j + 1) * 3);
        alpha[j] = alpha[j + 1] = 0.72 * life * life;
      }
    }
    this.position.clearUpdateRanges();
    this.opacity.clearUpdateRanges();
    this.position.addUpdateRange(0, this.count * 12);
    this.opacity.addUpdateRange(0, this.count * 4);
    this.position.needsUpdate = this.opacity.needsUpdate = true;
    this.geometry.setDrawRange(0, (this.count - 1) * 12);
  }

  append(left, right) {
    const slot = (this.start + this.count) % SAMPLE_CAPACITY;
    left.toArray(this.samples, slot * 6);
    right.toArray(this.samples, slot * 6 + 3);
    this.times[slot] = this.time;
    if (this.count === SAMPLE_CAPACITY) this.start = (this.start + 1) % SAMPLE_CAPACITY;
    else this.count++;
  }

  clear() {
    this.start = this.count = 0;
    this.mesh.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
