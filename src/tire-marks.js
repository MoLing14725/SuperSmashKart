import * as THREE from 'three';

const PAIRS = 384;
const VERTICES = 8;
const INDICES = 12;
const LIFETIME = 5.5;
const MIN_STEP = 0.32;
const MAX_STEP = 4.8;
const SAMPLE_INTERVAL = 1 / 34;
const MARK_LIFT = 0.027;

const VERTEX = /* glsl */`
  attribute vec2 mark;
  attribute float edge;
  varying vec2 vMark;
  varying float vEdge;
  #include <fog_pars_vertex>
  void main() {
    vMark = mark;
    vEdge = edge;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENT = /* glsl */`
  uniform float uTime;
  uniform vec3 uRubber;
  varying vec2 vMark;
  varying float vEdge;
  #include <fog_pars_fragment>
  void main() {
    float age = max(0.0, uTime - vMark.x);
    float fade = 1.0 - smoothstep(0.45, ${LIFETIME}, age);
    float crossSection = abs(vEdge - 0.5);
    float shoulder = mix(0.36, 0.5, fade);
    float feather = 1.0 - smoothstep(shoulder - 0.19, shoulder, crossSection);
    float alpha = feather * fade * vMark.y;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uRubber, alpha);
    #include <fog_fragment>
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class TireMarks {
  constructor(group) {
    this.time = 0;
    this.next = 0;
    this.count = 0;
    this.written = 0;
    this.samples = new WeakMap();
    this.ends = new Float64Array(PAIRS);
    this.left = new THREE.Vector3();
    this.vertex = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.current = new Float32Array(12);

    const edges = new Float32Array(PAIRS * VERTICES);
    const index = new Uint16Array(PAIRS * INDICES);
    for (let i = 0; i < PAIRS; i++) {
      for (let wheel = 0; wheel < 2; wheel++) {
        const vertex = i * VERTICES + wheel * 4, offset = i * INDICES + wheel * 6;
        edges[vertex + 1] = edges[vertex + 3] = 1;
        index.set([vertex, vertex + 1, vertex + 2, vertex + 2, vertex + 1, vertex + 3], offset);
      }
    }
    this.position = new THREE.BufferAttribute(new Float32Array(PAIRS * VERTICES * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.mark = new THREE.BufferAttribute(new Float32Array(PAIRS * VERTICES * 2), 2).setUsage(THREE.DynamicDrawUsage);
    this.dynamicAttributes = [this.position, this.mark];
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('mark', this.mark);
    this.geometry.setAttribute('edge', new THREE.BufferAttribute(edges, 1));
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.geometry.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 },
        uRubber: { value: new THREE.Color(0x29262a) },
      }]),
      fog: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = 'tireMarks';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
  }

  _sample(kart) {
    let last = this.samples.get(kart);
    const p = kart.position;
    const edge = (kart.track?.halfWidthAt?.(kart.trackT) ?? (kart.track?.roadWidth ?? 24) * 0.5) - 1.2;
    if (!p || !kart.drifting || (kart.motion && (!kart.motion.ground || kart.motion.kind === 'water')) || kart.surface !== 'road' || kart.speed < 8 || kart.airborne || kart.hopping ||
        kart.hopY > 0.06 || kart.respawnTimer > 0 || kart.spinTimer > 0 || Math.abs(kart.lateral ?? 0) > edge) {
      if (last) last.active = false;
      return;
    }
    if (!last) {
      last = {
        points: new Float32Array(12), active: false, x: 0, y: 0, z: 0,
        started: 0, sideX: 0, sideZ: 0, time: 0, opacity: 0,
      };
      this.samples.set(kart, last);
    }
    const dx = p.x - last.x, dz = p.z - last.z;
    const gapSq = dx * dx + dz * dz;
    if (last.active) {
      if (gapSq > MAX_STEP * MAX_STEP || Math.abs(p.y - last.y) > 1.8 || this.time - last.time > 0.28) {
        last.active = false;
      } else if (gapSq < MIN_STEP * MIN_STEP || this.time - last.time < SAMPLE_INTERVAL) {
        return;
      }
    }
    if (!last.active) last.started = this.time;
    const buildup = THREE.MathUtils.clamp((this.time - last.started) / 0.23, 0, 1);
    this._contacts(kart, last, dx, dz, 0.53 + 0.47 * buildup);
    const opacity = THREE.MathUtils.clamp(0.19 + kart.speed * 0.010, 0.25, 0.49) * (0.65 + 0.35 * buildup);
    if (last.active) this._append(last, opacity);
    last.opacity = last.active ? opacity : 0;
    last.points.set(this.current);
    last.x = p.x;
    last.y = p.y;
    last.z = p.z;
    last.time = this.time;
    last.active = true;
  }

  _contacts(kart, last, dx, dz, widthScale) {
    const p = kart.position;
    const left = this.left, right = this.right;
    const anchors = kart.model?.anchors;
    if (anchors?.wheelRL && anchors.wheelRR) {
      anchors.wheelRL.getWorldPosition(left);
      anchors.wheelRR.getWorldPosition(right);
    } else {
      const x = Math.sin(kart.heading), z = Math.cos(kart.heading);
      left.set(p.x + z * 0.66 - x * 0.7, p.y, p.z - x * 0.66 - z * 0.7);
      right.set(p.x - z * 0.66 - x * 0.7, p.y, p.z + x * 0.66 - z * 0.7);
    }
    const span = Math.hypot(left.x - right.x, left.z - right.z);
    const width = THREE.MathUtils.clamp(span * 0.12, 0.09, 0.19) * widthScale;
    let nx = (left.x - right.x) / (span || 1), nz = (left.z - right.z) / (span || 1);
    const travel = Math.hypot(dx, dz);
    if (last.active && travel > 0) {
      // Orient the cross section against the traveled path, so a sideways kart still lays smooth strips.
      nx = dz / travel;
      nz = -dx / travel;
      if (nx * last.sideX + nz * last.sideZ < 0) { nx = -nx; nz = -nz; }
    }
    last.sideX = nx;
    last.sideZ = nz;
    const sideX = nx * width, sideZ = nz * width;
    const normal = kart.groundNormal;
    const slopeX = normal?.y > 0.2 ? -normal.x / normal.y : 0;
    const slopeZ = normal?.y > 0.2 ? -normal.z / normal.y : 0;
    const verts = this.current;
    const bank = kart.track?.frame?.at(p,kart.trackT);
    for (let i = 0; i < 4; i++) {
      const wheel = i < 2 ? left : right;
      const sign = i % 2 === 0 ? 1 : -1;
      const x = wheel.x + sign * sideX, z = wheel.z + sign * sideZ;
      const j = i * 3;
      verts[j] = x;
      verts[j + 1] = p.y + (x - p.x) * slopeX + (z - p.z) * slopeZ + MARK_LIFT;
      verts[j + 2] = z;
      if (bank) this.vertex.fromArray(verts,j).applyMatrix4(bank).toArray(verts,j);
    }
  }

  _append(last, opacity) {
    const i = this.next;
    const vert = i * VERTICES;
    const pos = this.position.array, marks = this.mark.array;
    for (let j = 0; j < VERTICES; j++) {
      const old = j % 4 < 2;
      const a = old ? last.points : this.current;
      const src = (Math.floor(j / 4) * 2 + j % 2) * 3;
      const p = (vert + j) * 3, m = (vert + j) * 2;
      pos[p] = a[src];
      pos[p + 1] = a[src + 1];
      pos[p + 2] = a[src + 2];
      marks[m] = old ? last.time : this.time;
      marks[m + 1] = old ? last.opacity : opacity;
    }
    this.ends[i] = this.time;
    this.next = (i + 1) % PAIRS;
    this.count = Math.min(PAIRS, this.count + 1);
    this.written++;
  }

  update(dt, karts) {
    this.time += dt;
    const start = this.next;
    this.written = 0;
    if (karts) for (const kart of karts) if (kart) this._sample(kart);
    let oldest = (this.next + PAIRS - this.count) % PAIRS;
    while (this.count && this.time - this.ends[oldest] >= LIFETIME) {
      this.count--;
      oldest = (oldest + 1) % PAIRS;
    }
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.material.uniforms.uTime.value = this.time;
    if (oldest + this.count <= PAIRS) this.geometry.setDrawRange(oldest * INDICES, this.count * INDICES);
    else this.geometry.setDrawRange(0, PAIRS * INDICES);
    if (this.written) {
      const first = Math.min(this.written, PAIRS - start);
      const wrap = this.written - first;
      for (const attribute of this.dynamicAttributes) {
        const stride = VERTICES * attribute.itemSize;
        attribute.addUpdateRange(start * stride, first * stride);
        if (wrap) attribute.addUpdateRange(0, wrap * stride);
        attribute.needsUpdate = true;
      }
    }
  }

  clear() {
    this.samples = new WeakMap();
    this.next = this.count = 0;
    this.geometry.setDrawRange(0, 0);
    for (const attribute of this.dynamicAttributes) attribute.clearUpdateRanges();
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
