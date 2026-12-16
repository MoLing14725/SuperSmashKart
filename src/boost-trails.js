import * as THREE from 'three';

// A short, continuous core joins each nozzle to its plume, even at low FPS.
const SAMPLE_CAPACITY = 8;
const CORE_LENGTH = 2.35;

export class BoostTrails {
  constructor(group) {
    this.length = 0;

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
    this.tangent = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.toCamera = new THREE.Vector3();
  }

  update(dt, camera, left, right, color, rear, flow, hasPlume) {
    // Only bridge the gap at the tip when the independent plume is present.
    // Without the atlas, the ribbon still draws the full-length flame.
    const reach = hasPlume ? .8 : CORE_LENGTH;
    if (color) {
      this.length = Math.min(reach, this.length + dt * 21);
      this.material.uniforms.uColor.value.copy(color);
    }
    this.mesh.visible = true;
    const positions = this.position.array;
    const alpha = this.opacity.array;
    for (let i = 0; i < SAMPLE_CAPACITY; i++) {
      const life = i / (SAMPLE_CAPACITY - 1);
      // Keep a continuous filament between the increasingly spaced sprites.
      const fill = (flow.stretch - 1) * 4 * life * (1 - life);
      const width = .115 * (.16 + .84 * life + .22 * fill);
      const distance = this.length * (1 - life) * flow.power;
      const offset = flow.offset(distance, CORE_LENGTH) * flow.stretch;
      const slope = 2 * flow.bend * distance / CORE_LENGTH;
      this.tangent.set(rear.x + rear.z * slope, 0, rear.z - rear.x * slope);
      for (let side = 0; side < 2; side++) {
        this.center.copy(side === 0 ? left : right).addScaledVector(rear, distance * flow.stretch);
        this.center.x += rear.z * offset;
        this.center.z -= rear.x * offset;
        this.toCamera.subVectors(camera.position, this.center);
        this.side.crossVectors(this.tangent, this.toCamera);
        if (this.side.lengthSq() < 1e-6) this.side.setFromMatrixColumn(camera.matrixWorld, 0);
        this.side.normalize().multiplyScalar(width);
        const j = i * 4 + side * 2;
        this.center.sub(this.side).toArray(positions, j * 3);
        this.center.addScaledVector(this.side, 2).toArray(positions, (j + 1) * 3);
        alpha[j] = alpha[j + 1] = (.72 * life * life + .39 * fill) * flow.power;
      }
    }
    this.position.needsUpdate = this.opacity.needsUpdate = true;
    this.geometry.setDrawRange(0, (SAMPLE_CAPACITY - 1) * 12);
  }

  clear() {
    this.length = 0;
    this.mesh.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
