// Visual effects: pooled particles (Points + InstancedMesh), fireballs, rings, hit stars, speed lines.
// See ARCHITECTURE.md §3. No per-frame allocations in update().
import * as THREE from 'three';
import { bus } from './events.js';
import { TireMarks } from './tire-marks.js';
import { BoostTrails } from './boost-trails.js';
import { ExhaustFlow } from './exhaust-flow.js';
import { UnityVfx } from './unity-vfx.js';
import { RACE } from './config.js';

const ADD_COUNT = 3000;     // additive glow / spark particles
const SMOKE_COUNT = 1200;   // alpha-blended smoke / dust particles
const CHUNK_COUNT = 450;    // instanced shards, debris, confetti, grass flecks
const FIREBALLS = 10;
const RINGS = 16;
const STAR_SLOTS = 8;
const STARS_PER = 5;
const STREAKS = 38;
const STREAK = 2;
const WHEEL_SPARK = 3;
const BUBBLE = 4;
const FOAM = 5;
const GROUND_SMOKE = -1;

const DRIFT_COLORS = [0xffffff, 0x3fb8ff, 0xff9a1f, 0xe040fb];
const DRIFT_COLORS_HOT = [0xffffff, 0xa8e2ff, 0xffcf70, 0xf49cff];
const TURBO_HUES = [undefined, 'blue', 'amber', 'violet'];

// scratch (module-level, reused)
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _leftExhaust = new THREE.Vector3();
const _rightExhaust = new THREE.Vector3();
const _jet = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _c0 = new THREE.Color();
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const _drawSize = new THREE.Vector2();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _tireBack = new THREE.Vector3();
const _tireAxis = new THREE.Vector3();
const _launchWake = new THREE.Vector3();
const _particleGround = new THREE.Vector3();

const rand = (a, b) => a + Math.random() * (b - a);
const finite = (n, d = 0) => (Number.isFinite(n) ? n : d);

// ---------------------------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------------------------
function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  // Overlapping, irregular wisps share one softly feathered atlas tile.
  const wisps = [[61, 63, 41, 0.50, 0.81], [37, 61, 27, 0.36, 0.69], [88, 58, 30, 0.36, 0.70],
    [76, 77, 28, 0.27, 0.62], [50, 79, 23, 0.22, 0.65], [62, 45, 25, 0.26, 0.84]];
  for (const [x, y, r, a, squish] of wisps) {
    g.save();
    g.translate(x, y);
    g.scale(1, squish);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.44, `rgba(255,255,255,${a * 0.7})`);
    grad.addColorStop(0.76, `rgba(255,255,255,${a * 0.23})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ---------------------------------------------------------------------------------------------
// Point particle pool
// ---------------------------------------------------------------------------------------------
const POINT_VERT = /* glsl */`
  attribute vec4 aColor;
  attribute float aSize;
  attribute float aRot;
  attribute float aShape;
  attribute vec4 aGroundPlane;
  uniform float uScale;
  varying vec4 vColor;
  varying float vRot;
  varying float vShape;
  varying vec3 vGround;
  void main() {
    vColor = aColor; vRot = aRot; vShape = aShape;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / max(0.2, -mv.z);
    if (aShape < -0.5 || (aShape > 2.5 && aShape < 3.5)) {
      vec3 normal = mat3(modelViewMatrix) * aGroundPlane.xyz;
      vGround = vec3(dot(aGroundPlane.xyz, position) - aGroundPlane.w, normal.xy * aSize);
    } else {
      vGround = vec3(0.0);
    }
    if (aSize <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const POINT_FRAG = /* glsl */`
  uniform sampler2D uMap;
  varying vec4 vColor;
  varying float vRot;
  varying float vShape;
  varying vec3 vGround;
  float sparkRay(vec2 p, vec2 heading, float reach, float width) {
    float along = dot(p, heading);
    float across = abs(p.x * heading.y - p.y * heading.x);
    float taper = 1.0 - smoothstep(0.06, reach, along);
    return smoothstep(-0.025, 0.045, along) * taper
      * (1.0 - smoothstep(0.0, width * (0.28 + 0.72 * taper), across));
  }
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(vRot), s = sin(vRot);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    vec3 color = vColor.rgb;
    float a;
    if (vShape > 4.5) {
      // A broken white crest, aligned with the projected wake of each hull.
      vec2 q = vec2(p.x, p.y * 2.8);
      float crest = length(q + vec2(0.12, 0.0));
      float froth = length(q - vec2(0.15, 0.08));
      float bead = length(p - vec2(0.26, -0.13));
      a = 1.0 - smoothstep(.18, .34, min(crest, froth * 1.35));
      a = max(a, 1.0 - smoothstep(.027, .052, bead));
    } else if (vShape > 3.5) {
      float r = length(p);
      float rim = 1.0 - smoothstep(0.014, 0.068, abs(r - 0.405));
      float glint = 1.0 - smoothstep(0.015, 0.12, length(p + vec2(0.18, 0.22)));
      a = 0.58 * rim + glint + 0.08 * (1.0 - smoothstep(0.32, 0.42, r));
    } else if (vShape > 2.5) {
      vec2 center = p + vec2(0.10, 0.0);
      float radius = length(center);
      float core = 1.0 - smoothstep(0.026, 0.125, radius);
      float halo = 1.0 - smoothstep(0.06, 0.36, radius);
      float rays = max(sparkRay(center, vec2(1.0, 0.0), 0.52, 0.053),
        max(sparkRay(center, vec2(0.78, 0.63), 0.39, 0.043),
          sparkRay(center, vec2(0.84, -0.54), 0.33, 0.048)));
      a = min(1.0, core * 0.95 + halo * 0.48 + rays * 0.95);
      color = mix(color * (2.2 + 0.6 * rays), vec3(2.35), core * 0.58);
    } else if (vShape > 1.5) {
      // Narrow hot core with a soft coloured envelope and a tapered tail.
      float along = p.x * 2.0;
      float life = smoothstep(-0.98, 0.42, along) * (1.0 - smoothstep(0.63, 0.98, along));
      float width = mix(0.024, 0.085, smoothstep(-0.8, 0.54, along));
      float distance = abs(p.y);
      float core = 1.0 - smoothstep(width * 0.18, width * 0.55, distance);
      float edge = 1.0 - smoothstep(width * 0.6, width * 2.1, distance);
      a = life * (edge * 0.38 + core * 0.62);
      color = mix(color, vec3(1.0), 0.54 * core * life);
    } else {
      a = texture2D(uMap, p + 0.5).a;
      if (vShape > 0.5) {
        vec2 q = abs(p * 2.0);
        float star = max(0.0, 1.0 - q.x * 7.0) * max(0.0, 1.0 - q.y) + max(0.0, 1.0 - q.y * 7.0) * max(0.0, 1.0 - q.x);
        a = max(a * 0.37, star);
      }
    }
    if (vShape < -0.5 || (vShape > 2.5 && vShape < 3.5)) {
      // Use the unrotated billboard coordinates to feather before the road occludes it.
      vec2 offset = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
      float fadeEnd = vShape > 2.5 ? 0.15 : 0.24;
      a *= smoothstep(0.025, fadeEnd, vGround.x + dot(vGround.yz, offset));
    }
    a *= vColor.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(color, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

class PointPool {
  constructor(count, texture, blending, fadeIn) {
    this.n = count;
    this.cursor = 0;
    this.fadeIn = fadeIn;
    this.alive = 0;
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 4);
    this.size = new Float32Array(count);
    this.rot = new Float32Array(count);
    this.shape = new Float32Array(count);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count);
    this.s0 = new Float32Array(count);
    this.s1 = new Float32Array(count);
    this.c0 = new Float32Array(count * 3);
    this.c1 = new Float32Array(count * 3);
    this.a0 = new Float32Array(count);
    this.grav = new Float32Array(count);
    this.drag = new Float32Array(count);
    this.spin = new Float32Array(count);

    const geo = new THREE.BufferGeometry();
    geo.setDrawRange(0, 0);
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.aRot = new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage);
    this.aShape = new THREE.BufferAttribute(this.shape, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aColor', this.aCol);
    geo.setAttribute('aSize', this.aSize);
    geo.setAttribute('aRot', this.aRot);
    geo.setAttribute('aShape', this.aShape);
    this.aGroundPlane = new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGroundPlane', this.aGroundPlane);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.geometry = geo;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture }, uScale: { value: 600 } },
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      transparent: true,
      depthWrite: false,
      blending,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    const uScale = this.material.uniforms.uScale;
    this.points.onBeforeRender = (renderer, scene, camera) => {
      if (!camera?.isPerspectiveCamera) return;
      renderer.getDrawingBufferSize(_drawSize);
      uScale.value = _drawSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * (camera.zoom ? 1 / camera.zoom : 1));
    };
  }

  // Shape 0: soft dot. Shape 1: sparkle. STREAK and WHEEL_SPARK use a screen angle.
  spawn(x, y, z, vx, vy, vz, life, s0, s1, col0, col1, alpha, grav, drag, shape = 0, spin = 0, normal, ground) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.n;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life;
    this.s0[i] = s0; this.s1[i] = s1;
    this.c0[i3] = col0.r; this.c0[i3 + 1] = col0.g; this.c0[i3 + 2] = col0.b;
    this.c1[i3] = col1.r; this.c1[i3 + 1] = col1.g; this.c1[i3 + 2] = col1.b;
    this.a0[i] = alpha;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.shape[i] = shape;
    const directional = shape === STREAK || shape === WHEEL_SPARK || shape === FOAM;
    this.spin[i] = directional ? 0 : spin;
    this.rot[i] = directional ? spin : Math.random() * Math.PI * 2;
    this.size[i] = s0;
    if (shape === GROUND_SMOKE || shape === WHEEL_SPARK) {
      this.aGroundPlane.setXYZW(i, normal.x, normal.y, normal.z, normal.dot(ground));
      this.aGroundPlane.addUpdateRange(i * 4, 4);
      this.aGroundPlane.needsUpdate = true;
    }
    const i4 = i * 4;
    this.col[i4] = col0.r; this.col[i4 + 1] = col0.g; this.col[i4 + 2] = col0.b;
    this.col[i4 + 3] = this.fadeIn ? 0 : alpha;
    this.alive = Math.max(this.alive, 1);
  }

  update(dt) {
    if (this.alive === 0) return;
    let alive = 0, first = this.n, last = -1;
    const { pos, vel, life, maxLife, s0, s1, c0, c1, a0, grav, drag, col, size, shape, rot, spin } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { size[i] = 0; col[i * 4 + 3] = 0; continue; }
      alive++;
      first = Math.min(first, i);
      last = i;
      const i3 = i * 3;
      const d = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= d; vel[i3 + 1] = vel[i3 + 1] * d - grav[i] * dt; vel[i3 + 2] *= d;
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      const f = 1 - life[i] / maxLife[i];
      const grow = this.fadeIn ? f * (2 - f) : f;
      size[i] = s0[i] + (s1[i] - s0[i]) * grow;
      rot[i] += spin[i] * dt;
      const i4 = i * 4;
      col[i4] = c0[i3] + (c1[i3] - c0[i3]) * f;
      col[i4 + 1] = c0[i3 + 1] + (c1[i3 + 1] - c0[i3 + 1]) * f;
      col[i4 + 2] = c0[i3 + 2] + (c1[i3 + 2] - c0[i3 + 2]) * f;
      const fin = this.fadeIn ? Math.min(1, f * 6) : 1;
      const fade = shape[i] === WHEEL_SPARK || shape[i] === FOAM ? 1 - f * f * f : (1 - f) * (1 - f * 0.6);
      col[i4 + 3] = a0[i] * fin * fin * fade;
    }
    this.alive = alive;
    this.points.visible = alive > 0;
    if (!alive) return;
    const length = last - first + 1;
    this.geometry.setDrawRange(first, length);
    this._upload(this.aPos, first, length);
    this._upload(this.aCol, first, length);
    this._upload(this.aSize, first, length);
    this._upload(this.aRot, first, length);
    this._upload(this.aShape, first, length);
  }

  _upload(attribute, start, count) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(start * attribute.itemSize, count * attribute.itemSize);
    attribute.needsUpdate = true;
  }

  clear() { this.life.fill(0); this.size.fill(0); this.alive = 0; this.points.visible = false; }

  dispose() { this.geometry.dispose(); this.material.dispose(); }
}

// ---------------------------------------------------------------------------------------------
// Instanced chunk pool (cubes / confetti / flecks)
// ---------------------------------------------------------------------------------------------
class ChunkPool {
  constructor(count) {
    this.n = count;
    this.cursor = 0;
    this.alive = 0;
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.05, emissive: 0x222222 });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.rot = new Float32Array(count * 3);
    this.angVel = new Float32Array(count * 3);
    this.scl = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count);
    this.grav = new Float32Array(count);
    this.drag = new Float32Array(count);
    this.floor = new Float32Array(count);
    this.flutter = new Float32Array(count);
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, _m);
  }

  spawn(x, y, z, vx, vy, vz, life, sx, sy, sz, color, grav, drag, floorY, flutter = 0) {
    const i = this.cursor;
    this.cursor = (i + 1) % this.n;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.rot[i3] = Math.random() * 6; this.rot[i3 + 1] = Math.random() * 6; this.rot[i3 + 2] = Math.random() * 6;
    this.angVel[i3] = rand(-10, 10); this.angVel[i3 + 1] = rand(-10, 10); this.angVel[i3 + 2] = rand(-10, 10);
    this.scl[i3] = sx; this.scl[i3 + 1] = sy; this.scl[i3 + 2] = sz;
    this.life[i] = life; this.maxLife[i] = life;
    this.grav[i] = grav; this.drag[i] = drag; this.floor[i] = floorY; this.flutter[i] = flutter;
    this.mesh.setColorAt(i, color);
    this.mesh.instanceColor.needsUpdate = true;
    this.alive = Math.max(1, this.alive);
  }

  update(dt, time) {
    if (this.alive === 0) return;
    let alive = 0, last = -1;
    const { pos, vel, rot, angVel, scl, life, maxLife, grav, drag, floor, flutter } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      const i3 = i * 3;
      life[i] -= dt;
      if (life[i] <= 0) {
        _m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, _m);
        continue;
      }
      alive++;
      last = i;
      const d = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= d; vel[i3 + 2] *= d;
      vel[i3 + 1] = vel[i3 + 1] * d - grav[i] * dt;
      if (flutter[i] > 0) {
        pos[i3] += Math.sin(time * 7 + i) * flutter[i] * dt;
        pos[i3 + 2] += Math.cos(time * 6 + i * 1.3) * flutter[i] * dt;
      }
      pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;
      if (pos[i3 + 1] < floor[i]) {
        pos[i3 + 1] = floor[i];
        if (vel[i3 + 1] < 0) vel[i3 + 1] *= -0.35;
        vel[i3] *= 0.6; vel[i3 + 2] *= 0.6;
        angVel[i3] *= 0.6; angVel[i3 + 1] *= 0.6; angVel[i3 + 2] *= 0.6;
      }
      rot[i3] += angVel[i3] * dt; rot[i3 + 1] += angVel[i3 + 1] * dt; rot[i3 + 2] += angVel[i3 + 2] * dt;
      const f = life[i] / maxLife[i];
      const k = f < 0.2 ? f / 0.2 : 1; // shrink out at the end
      _e.set(rot[i3], rot[i3 + 1], rot[i3 + 2]);
      _q.setFromEuler(_e);
      _v.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
      _s.set(scl[i3] * k, scl[i3 + 1] * k, scl[i3 + 2] * k);
      _m.compose(_v, _q, _s);
      this.mesh.setMatrixAt(i, _m);
    }
    this.alive = alive;
    this.mesh.count = last + 1;
    this.mesh.visible = alive > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    this.life.fill(0);
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, _m);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alive = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  dispose() { this.geometry.dispose(); this.material.dispose(); this.mesh.dispose?.(); }
}

// ---------------------------------------------------------------------------------------------
// Fireball + ring shaders
// ---------------------------------------------------------------------------------------------
const FIRE_VERT = /* glsl */`
  uniform float uTime;
  varying float vNoise;
  varying vec3 vN;
  varying vec3 vV;
  float n3(vec3 p) {
    return sin(p.x * 3.1 + uTime * 5.0) * sin(p.y * 2.7 + uTime * 4.3) * sin(p.z * 3.3 + uTime * 6.1)
         + 0.5 * sin(p.x * 7.3 - uTime * 7.0) * sin(p.z * 6.1 + uTime * 5.0);
  }
  void main() {
    vec3 p = position;
    float n = n3(normal * 2.0);
    vNoise = n;
    p += normal * n * 0.22;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const FIRE_FRAG = /* glsl */`
  uniform float uLife;
  uniform float uOpacity;
  uniform vec3 uEmber;
  uniform vec3 uCore;
  varying float vNoise;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float fres = 1.0 - abs(dot(vN, vV));
    float heat = clamp(0.9 - uLife * 1.5 + vNoise * 0.4 - fres * 0.75, 0.0, 1.0);
    vec3 col = mix(uEmber * 0.28, uEmber, smoothstep(0.0, 0.45, heat));
    col = mix(col, uCore, smoothstep(0.55, 1.0, heat));
    float edge = smoothstep(0.0, 0.55, 1.0 - fres);
    float a = uOpacity * pow(1.0 - uLife, 1.25) * edge;
    gl_FragColor = vec4(col * 1.15, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const RING_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const RING_FRAG = /* glsl */`
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uThick;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float ring = smoothstep(1.0 - uThick, 1.0 - uThick * 0.35, d) * (1.0 - smoothstep(0.93, 1.0, d));
    float inner = (1.0 - smoothstep(0.0, 1.0 - uThick, d)) * 0.025;
    float a = (ring + inner) * uOpacity;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const STREAK_VERT = /* glsl */`
  attribute float aAlpha;
  varying float vAlpha;
  void main() { vAlpha = aAlpha; gl_Position = projectionMatrix * vec4(position, 1.0); }
`;
const STREAK_FRAG = /* glsl */`
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.004) discard;
    gl_FragColor = vec4(uColor, vAlpha);
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------------------------------------
// One decal per vehicle. Each axle carries the half-track, longitudinal
// position and inverse size of its contact patch. Zero half-track gives a
// single centre tire without a separate material or a second draw call.
function createContactShadows() {
  const plane = new THREE.PlaneGeometry(2.7, 3.5).rotateX(-Math.PI / 2);
  for (const name of ['contact','frontFoot','rearFoot','tread']) {
    const size = name === 'tread' ? 1 : 4;
    const data = new THREE.InstancedBufferAttribute(new Float32Array(RACE.racers * size),size);
    plane.setAttribute(name,data.setUsage(THREE.DynamicDrawUsage));
  }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: /* glsl */`
      attribute vec4 contact, frontFoot, rearFoot;
      attribute float tread;
      varying vec3 local;
      varying vec4 shade, frontAxle, rearAxle;
      void main() {
        local = vec3(position.xz,position.x-tread);
        shade = contact;
        frontAxle = frontFoot;
        rearAxle = rearFoot;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 local;
      varying vec4 shade, frontAxle, rearAxle;
      float falloff(vec2 p) {
        return 1.0 - smoothstep(0.0,1.0,dot(p,p));
      }
      void main() {
        vec2 d = vec2(abs(local.x - shade.z) * shade.y, abs(local.y));
        vec2 body = max(d - vec2(.21,.42),0.0) * vec2(1.13,1.04);
        vec2 wheel = vec2(abs(local.z),local.y);
        float tires = falloff((wheel-frontAxle.xy)*frontAxle.zw)
                    + falloff((wheel-rearAxle.xy)*rearAxle.zw);
        float ao = .52 * falloff(body) + .53 * shade.w * tires;
        gl_FragColor = vec4(.027,.023,.045,shade.x * min(ao,.87));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(plane, material, RACE.racers);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'kart-contact';
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

function writeAxle(attribute, i, axle) {
  attribute.setXYZW(i,axle.x,axle.z,1 / (.117 + .62 * axle.width),1 / (.13 + .89 * axle.radius));
}

// Effects
// ---------------------------------------------------------------------------------------------
export class Effects {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.time = 0;
    this.reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.group = new THREE.Group();
    this.group.name = 'Effects';
    scene?.add(this.group);
    this.tireMarks = new TireMarks(this.group);
    this.contacts = createContactShadows();
    this.group.add(this.contacts);
    this.boostTrails = new BoostTrails(this.group);
    this.unityVfx = new UnityVfx(this.group, camera);

    this.glowTex = makeGlowTexture();
    this.smokeTex = makeSmokeTexture();
    this.add = new PointPool(ADD_COUNT, this.glowTex, THREE.AdditiveBlending, false);
    this.smoke = new PointPool(SMOKE_COUNT, this.smokeTex, THREE.NormalBlending, true);
    this.chunks = new ChunkPool(CHUNK_COUNT);
    this.smoke.points.renderOrder = 5;
    this.add.points.renderOrder = 6;
    this.group.add(this.chunks.mesh, this.smoke.points, this.add.points);

    // fireballs
    this.fireGeo = new THREE.IcosahedronGeometry(1, 3);
    this.fireballs = [];
    for (let i = 0; i < FIREBALLS; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uLife: { value: 0 }, uOpacity: { value: 1 },
          uEmber: { value: new THREE.Color() }, uCore: { value: new THREE.Color() } },
        vertexShader: FIRE_VERT, fragmentShader: FIRE_FRAG,
        transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(this.fireGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 7;
      this.group.add(mesh);
      this.fireballs.push({ mesh, mat, t: 0, dur: 0, size: 1, active: false, seed: Math.random() * 10 });
    }
    this.fireCursor = 0;

    // rings
    this.ringGeo = new THREE.PlaneGeometry(2, 2);
    this.rings = [];
    for (let i = 0; i < RINGS; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 0 }, uThick: { value: 0.3 } },
        vertexShader: RING_VERT, fragmentShader: RING_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.rings.push({ mesh, mat, t: 0, dur: 0, r0: 0, r1: 1, active: false, kart: null, back: 0 });
    }
    this.ringCursor = 0;

    // hit stars (little stars circling a dizzy kart)
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.26 : 0.11;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    this.starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
    this.starGeo.center();
    this.starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.starMesh = new THREE.InstancedMesh(this.starGeo, this.starMat, STAR_SLOTS * STARS_PER);
    this.starMesh.frustumCulled = false;
    this.starMesh.visible = false;
    this.starMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.starMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(STAR_SLOTS * STARS_PER * 3), 3);
    _m.makeScale(0, 0, 0);
    const starCols = [0xffe14d, 0xffffff, 0xffb300, 0xfff59d, 0xffd54f];
    for (let i = 0; i < STAR_SLOTS * STARS_PER; i++) {
      this.starMesh.setMatrixAt(i, _m);
      this.starMesh.setColorAt(i, _c0.setHex(starCols[i % starCols.length]));
    }
    this.group.add(this.starMesh);
    this.starSlots = [];
    for (let i = 0; i < STAR_SLOTS; i++) this.starSlots.push({ kart: null, t: 0, dur: 0, active: false });

    // speed streaks (view-space quads, drawn over the scene)
    this.streakPos = new Float32Array(STREAKS * 4 * 3);
    this.streakAlpha = new Float32Array(STREAKS * 4);
    const idx = new Uint16Array(STREAKS * 6);
    for (let i = 0; i < STREAKS; i++) {
      const v = i * 4, o = i * 6;
      idx[o] = v; idx[o + 1] = v + 2; idx[o + 2] = v + 1;
      idx[o + 3] = v + 1; idx[o + 4] = v + 2; idx[o + 5] = v + 3;
    }
    const sg = new THREE.BufferGeometry();
    this.aStreakPos = new THREE.BufferAttribute(this.streakPos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aStreakAlpha = new THREE.BufferAttribute(this.streakAlpha, 1).setUsage(THREE.DynamicDrawUsage);
    sg.setAttribute('position', this.aStreakPos);
    sg.setAttribute('aAlpha', this.aStreakAlpha);
    sg.setIndex(new THREE.BufferAttribute(idx, 1));
    this.streakGeo = sg;
    this.streakMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0.9, 0.95, 1.0) } },
      vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.streakMesh = new THREE.Mesh(sg, this.streakMat);
    this.streakMesh.frustumCulled = false;
    this.streakMesh.renderOrder = 999;
    this.streakMesh.visible = false;
    this.group.add(this.streakMesh);
    this.streaks = [];
    for (let i = 0; i < STREAKS; i++) this.streaks.push({ ang: 0, k: 0, d: 0, len: 0, w: 0, spd: 0, bright: 0 });
    for (const s of this.streaks) this._resetStreak(s, true);
    this.streakIntensity = 0;

    // per-kart emitter state
    this.kartState = new Map();

    // colours (linear) reused for spawning
    this.driftCols = DRIFT_COLORS.map((h) => new THREE.Color(h));
    this.driftHot = DRIFT_COLORS_HOT.map((h) => new THREE.Color(h));
    this.C = {
      white: new THREE.Color(0xffffff),
      flameCore: new THREE.Color(1.0, 0.72, 0.22),
      flameEnd: new THREE.Color(0.85, 0.1, 0.0),
      flameBlue: new THREE.Color(0.55, 0.75, 1.0),
      boostBlue: new THREE.Color(0x48b6ff),
      smokeLight: new THREE.Color(0xe8e8e8),
      smokeGrey: new THREE.Color(0xb0b0b0),
      smokeDark: new THREE.Color(0x3a3530),
      dust: new THREE.Color(0xc9a878),
      dustEnd: new THREE.Color(0xe0cfae),
      grass1: new THREE.Color(0x5dbb3a),
      grass2: new THREE.Color(0x3d8f25),
      dirt: new THREE.Color(0x7a5230),
      spark: new THREE.Color(1.0, 0.85, 0.4),
      sparkEnd: new THREE.Color(1.0, 0.3, 0.05),
      orange: new THREE.Color(0xff7a1a),
      yellow: new THREE.Color(0xffe14d),
      water: new THREE.Color(0xd8f3ff),
      waterEnd: new THREE.Color(0x7fc8ff),
      debris: new THREE.Color(0x3b3330),
    };
    this.rainbow = [0xff3b5c, 0xff9f1c, 0xffe14d, 0x3ddc84, 0x2fb5ff, 0x8a5cff, 0xff5cc8].map((h) => new THREE.Color(h));

    // bus subscriptions
    this.unsubs = [];
    const on = (name, fn) => this.unsubs.push(bus.on(name, (d) => { try { fn(d || {}); } catch (err) { console.error('[effects]', name, err); } }));
    on('item:pickup', (d) => this.burst('itemBox', d.position || d.kart?.position));
    on('item:explode', (d) => this.burst('explosion', d.position, { radius: d.radius, kind: d.kind }));
    on('item:block', ({ position }) => this.burst('sparks', position, { small: true, intensity: 0.75 }));
    on('kart:hit', (d) => {
      if (!d.kart) return;
      if (d.kind === 'shrink') this.burst('shrink', d.kart.position, { kart: d.kart });
      else this.burst('hitStars', d.kart.position, { kart: d.kart, kind: d.kind });
    });
    on('kart:land', (d) => d.kart && this.burst('landingDust', d.kart.position, { kart: d.kart, impact: d.impact }));
    on('race:finish', (d) => { if (d.kart?.isPlayer) this.burst('confetti', d.kart.position, { kart: d.kart }); });
    on('kart:wallBump', (d) => {
      const k = d.kart; if (!k?.position) return;
      this._kartForward(k, _fwd);
      _v3.copy(k.position).addScaledVector(_fwd, finite(k.radius, 1.3) * 0.8); _v3.y += 0.5;
      this.burst('sparks', _v3, { intensity: d.intensity });
    });
    on('kart:bump', (d) => {
      if (d.position) _v3.copy(d.position);
      else {
        if (!d.a?.position || !d.b?.position) return;
        _v3.addVectors(d.a.position, d.b.position).multiplyScalar(0.5); _v3.y += 0.6;
      }
      this.burst('sparks', _v3, { intensity: d.intensity, small: true });
    });
    on('kart:driftLevel', ({ kart, level }) => {
      if (kart?.position) this._burstDriftLevel(kart, level);
    });
    on('kart:miniTurbo', ({ kart, level }) => {
      if (kart) this._state(kart).pendingTurbo = level ?? 1;
    });
    on('kart:boost', (d) => {
      if (!d.kart) return;
      const st = this._state(d.kart);
      if (d.source === 'pad' && d.kart.motion?.kind === 'glide') st.ringBurst = true;
      if (d.source === 'mushroom' || d.source === 'item') st.bigBoost = true;
      if (d.source !== 'miniTurbo') st.boostLevel = 0;
    });
  }

  // ------------------------------------------------------------------ helpers
  _state(kart) {
    let s = this.kartState.get(kart);
    if (!s) {
      s = { flow: new ExhaustFlow(), spark: 0, glow: 0, smoke: 0, flame: 0, dust: 0, fleck: 0, star: 0, puff: 0, bigBoost: false, boostLevel: 0, pendingTurbo: 0 };
      this.kartState.set(kart, s);
    }
    return s;
  }

  _kartForward(kart, out) {
    const h = finite(kart.heading, kart.object3D?.rotation?.y ?? 0);
    return out.set(Math.sin(h), 0, Math.cos(h));
  }

  // world position of a model anchor, falling back to a local offset on kart.object3D
  _anchor(kart, name, lx, ly, lz, out) {
    const a = kart.model?.anchors?.[name];
    if (a && a.isObject3D) {
      try { a.updateWorldMatrix(true, false); return out.setFromMatrixPosition(a.matrixWorld); } catch (_) { /* fall through */ }
    }
    const o = kart.object3D;
    if (o && o.isObject3D) {
      o.updateWorldMatrix(true, false);
      return out.set(lx, ly, lz).applyMatrix4(o.matrixWorld);
    }
    // bare fallback using heading
    this._kartForward(kart, _fwd);
    const p = kart.position || _v2.set(0, 0, 0);
    // right = (-cos h, 0, sin h); local +X is driver's left
    return out.set(p.x + _fwd.z * lx + _fwd.x * lz, p.y + ly, p.z - _fwd.x * lx + _fwd.z * lz);
  }

  _contact(kart, left, out) {
    this._anchor(kart, left ? 'wheelRL' : 'wheelRR', left ? 0.78 : -0.78, 0, -0.85, out);
    out.y += 0.1;
    return out;
  }

  _exhaust(kart, left, out, direction) {
    const name = left ? 'exhaustL' : 'exhaustR';
    this._anchor(kart, name, left ? 0.22 : -0.22, 0.65, -1.33, out);
    if (!direction) return;
    const anchor = kart.model?.anchors?.[name];
    // The chrome tips tilt upwards. Use their centers, but aim along the
    // body's rear heading (including drift yaw), independent of pitch/roll.
    if (anchor?.parent) {
      direction.setFromMatrixColumn(anchor.parent.matrixWorld, 2).negate();
      direction.y = 0;
      if (direction.lengthSq() > 1e-6) {
        direction.normalize();
        return;
      }
    }
    this._kartForward(kart, direction).negate();
  }

  _driftSparkContact(kart, side, scale, out) {
    this._contact(kart, side < 0, out);
    out.addScaledVector(_fwd, -0.28 * scale).addScaledVector(_right, side * 0.08 * scale);
    out.addScaledVector(kart.groundNormal ?? _up, 0.055 * scale);
  }

  _streakAngle(p, vx, vy, vz) {
    const m = this.camera?.matrixWorldInverse.elements;
    if (!m) return Math.atan2(vy, vx);
    const depth = Math.max(0.1, -(m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14]));
    const x = m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12];
    const y = m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13];
    const dx = m[0] * vx + m[4] * vy + m[8] * vz;
    const dy = m[1] * vx + m[5] * vy + m[9] * vz;
    const dz = m[2] * vx + m[6] * vy + m[10] * vz;
    return Math.atan2(dy * depth + y * dz, dx * depth + x * dz);
  }

  _streak(p, vx, vy, vz, life, size, hot, color, alpha, gravity, drag) {
    this.add.spawn(p.x, p.y, p.z, vx, vy, vz, life, size, 0.04, hot, color, alpha, gravity, drag,
      STREAK, this._streakAngle(p, vx, vy, vz));
  }

  _flash(p, size, hot, color, alpha = 0.65) {
    if (this.reduceMotion?.matches) return;
    this.add.spawn(p.x, p.y, p.z, 0, 0, 0, 0.12, size, size * 0.42, hot, color, alpha, 0, 0);
  }

  // Draw zero-size particles and a transparent ring behind the loader.
  // A coin pouch can trigger the race's first boost immediately after a draw.
  warmupPickup() {
    const chunks = this.chunks.mesh, ring = this.rings[0].mesh;
    const count = chunks.count;
    chunks.count = 1; // the initial instance matrix has zero scale
    chunks.visible = true;
    for (const pool of [this.add, this.smoke]) {
      pool.geometry.setDrawRange(0, 1);
      pool.points.visible = true;
    }
    ring.frustumCulled = false;
    ring.visible = true;
    this.streakMesh.visible = true;
    const restoreJets = this.unityVfx.available ? this.unityVfx.warmup() : null;
    this.boostTrails.geometry.setDrawRange(0, 12);
    this.boostTrails.mesh.visible = true;
    return () => {
      chunks.visible = false;
      chunks.count = count;
      for (const pool of [this.add, this.smoke]) {
        pool.points.visible = false;
        pool.geometry.setDrawRange(0, 0);
      }
      ring.visible = false;
      ring.frustumCulled = true;
      this.streakMesh.visible = false;
      if (restoreJets) restoreJets();
      this.boostTrails.clear();
    };
  }

  // ------------------------------------------------------------------ frame update
  update(dt, karts) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    try {
      this.contacts.count = 0;
      if (karts) for (const k of karts) if (k) this._emitKart(k, dt);
      this.contacts.instanceMatrix.needsUpdate = true;
      const attributes = this.contacts.geometry.attributes;
      attributes.contact.needsUpdate = attributes.frontFoot.needsUpdate =
        attributes.rearFoot.needsUpdate = attributes.tread.needsUpdate = true;
    } catch (err) { console.error('[effects] emit', err); }
    try {
      this.tireMarks.update(dt, karts);
      if (this.unityVfx.available) this.unityVfx.update(dt);
      this._updateBoostTrails(dt, karts?.find(kart => kart?.isPlayer));
      this.add.update(dt);
      this.smoke.update(dt);
      this.chunks.update(dt, this.time);
      this._updateFireballs(dt);
      this._updateRings(dt);
      this._updateStars(dt);
      this._updateStreaks(dt, karts);
    } catch (err) { console.error('[effects] update', err); }
  }

  _updateBoostTrails(dt, kart) {
    if (!kart?.position || !this.camera || this.reduceMotion?.matches ||
        kart.respawnTimer > 0 || kart.spinTimer > 0) {
      if (kart && !this.unityVfx.available) this._state(kart).flow.reset();
      this.boostTrails.clear();
      return;
    }
    const boost = this._state(kart);
    const active = (kart.boostTimer > 0 || kart.motion?.kind === 'prism') && kart.speed > 9;
    if (!active && !this.boostTrails.length) return;
    this._exhaust(kart, true, _leftExhaust, _jet);
    this._exhaust(kart, false, _rightExhaust);
    // With the atlas available the particle pass has already sampled this frame.
    if (!this.unityVfx.available) boost.flow.update(dt, kart.position, _jet, kart.speed, active);
    if (!boost.flow.power || (kart.boostTimer > 0 && !active)) {
      this.boostTrails.clear();
      return;
    }
    const color = boost.boostLevel ? this.driftCols[boost.boostLevel] : boost.bigBoost ? this.C.boostBlue : this.C.flameCore;
    this.boostTrails.update(dt, this.camera, _leftExhaust, _rightExhaust, active ? color : null, _jet, boost.flow, this.unityVfx.available);
  }

  _emitUnityVfx(kart, state, dt, scale, fwd, drifting, boost) {
    const fx = this.unityVfx;
    const trigger = state.pendingTurbo !== 0;
    if (trigger) state.boostLevel = Math.min(3, Math.max(1, state.pendingTurbo | 0));
    state.pendingTurbo = 0;
    const launchRev = finite(kart.launchRev);
    const tireSmoke = (drifting || launchRev > 0) && kart.surface !== 'offroad' && (!kart.motion || (kart.motion.ground && kart.motion.kind !== 'water'));
    const wanted = tireSmoke || boost > 0 || trigger;
    const distance = kart.isPlayer ? 0 : this.camera.position.distanceToSquared(kart.position);
    if (distance > 72 ** 2 || kart.respawnTimer > 0 || kart.spinTimer > 0) {
      state.flow.reset();
      for (const port of state.unityPorts ?? []) {
        fx.emit(port.smoke, dt, { active: false });
        // Retire the flash and its trail together during respawns and spins.
        port.flame.emitting = port.burst.emitting = false;
        port.flame.initialized = port.burst.initialized = false;
      }
      return;
    }
    if (!state.unityPorts && !wanted) return;
    state.unityPorts ??= Array.from({ length: 2 }, () => ({
      smoke: fx.createEmitter('smoke'),
      flame: fx.createEmitter('flame'), burst: fx.createEmitter('burst'),
    }));

    const normal = kart.groundNormal ?? _up;
    const density = distance > 26 ** 2 ? 0.35 : kart.isPlayer ? 1 : 0.65;
    const smokeDensity = density * (launchRev > 0 ? 1.4 + 2.2 * launchRev : Math.min(6, 1.1 + 0.125 * Math.abs(finite(kart.speed))));
    const opacity = this.reduceMotion?.matches ? 0.62 : 1;
    const hue = TURBO_HUES[state.boostLevel];
    _tireBack.copy(normal).multiplyScalar(fwd.dot(normal)).sub(fwd).normalize();
    _tireAxis.copy(normal).addScaledVector(_tireBack, launchRev > 0 ? 1.1 : 0.55).normalize();
    const smokeMotion = launchRev > 0
      ? _launchWake.copy(_tireBack).multiplyScalar(5 + 4 * launchRev) : kart.velocity;
    _particleGround.copy(kart.position);
    _particleGround.y = finite(kart.groundHeight, kart.position.y);

    for (let i = 0; i < state.unityPorts.length; i++) {
      const { smoke, flame, burst } = state.unityPorts[i];
      if (tireSmoke) {
        this._contact(kart, i === 0, _v);
        _v.addScaledVector(_tireBack, 0.13 * scale);
        fx.emit(smoke, dt, { position: _v, axis: _tireAxis, scale: (launchRev > 0 ? 0.94 : 0.82) * scale,
          density: smokeDensity, opacity: opacity * (launchRev > 0 ? 0.92 : 0.68),
          motion: smokeMotion, ground: _particleGround, normal });
      } else {
        fx.emit(smoke, dt, { active: false });
      }
      if (boost > 0 || trigger || burst.emitting || burst.layers.some(layer => layer.count > 0)
          || state.flow.power || flame.layers.some(layer => layer.count > 0)) {
        this._exhaust(kart, i === 0, _v, _jet);
        if (i === 0) state.flow.update(dt, kart.position, _jet, finite(kart.speed), boost > 0);
        fx.emit(burst, dt, { position: _v, axis: _jet, scale: 0.62 * scale, trigger, hue, opacity });
        fx.emit(flame, dt, { position: _v, axis: _jet, scale: 0.51 * scale, active: boost > 0,
          hue, density: density * (this.reduceMotion?.matches ? 1 : state.flow.stretch),
          opacity, motion: this.reduceMotion?.matches ? null : kart.velocity });
      } else {
        fx.emit(flame, dt, { active: false });
      }
    }
  }

  _contactShadow(k) {
    if (k.motion?.kind === 'glide' || k.bodyGroup?.visible === false) return;
    const ground = k.groundHeight;
    if (!Number.isFinite(ground) || !this.camera || k.respawnTimer > 0 || k.object3D?.visible === false) return;
    const dist = this.camera.position.distanceToSquared(k.position);
    const lift = Math.max(0, k.position.y - ground + finite(k.bodyGroup?.position?.y));
    if (dist > 95 ** 2 || lift > 3 || this.contacts.count >= RACE.racers) return;
    const normal = k.groundNormal ?? _up;
    const yaw = finite(k.heading) + finite(k.bodyGroup?.rotation?.y);
    _v.set(Math.sin(yaw), 0, Math.cos(yaw));
    _v2.crossVectors(normal, _v).normalize();
    _v.crossVectors(_v2, normal);
    const scale = (k.model?.root?.scale.x ?? 1) * (k.bodyGroup?.scale.x ?? 1) * (1 + lift * .12);
    _m.makeBasis(_v2, normal, _v).scale(_s.set(scale, 1, scale));
    _m.setPosition(k.position.x, ground + (k.surface === 'boost' ? 0.052 : 0.032), k.position.z);
    const i = this.contacts.count++;
    const bank = k.track?.frame?.at(k.position,k.trackT);
    if (bank) _m.premultiply(bank);
    this.contacts.setMatrixAt(i, _m);
    const fade = 1 - THREE.MathUtils.smoothstep(dist, 60 ** 2, 95 ** 2);
    const fp = k.model?.footprint;
    const attr = this.contacts.geometry.attributes;
    let wheelWeight = 0;
    if (fp) {
      writeAxle(attr.frontFoot,i,fp.front);
      writeAxle(attr.rearFoot,i,fp.rear);
      // The wheels retract on water. In the air their sharp shadows disappear
      // before the broad, softer chassis shadow.
      const pivot = fp.rear.pivot;
      wheelWeight = pivot.visible ? pivot.scale.x * Math.max(0,1 - lift * 4) : 0;
    }
    const wet = fp?.hull || k.motion?.kind === 'water' || k.motion?.kind === 'dive';
    const width = wet ? 1.08 : fp?.width ?? .93;
    attr.tread.setX(i,fp?.tread ?? 0);
    attr.contact.setXYZW(i,fade * (1 - lift / 3) / (1 + lift * 1.8),1 / width,fp?.offset ?? 0,wheelWeight);
  }

  _emitKart(k, dt) {
    if (!k.position) return;
    this._contactShadow(k);
    const st = this._state(k);
    if (st.pendingTurbo && !this.unityVfx.available) {
      this._burstMiniTurbo(k.position, { kart: k, level: st.pendingTurbo });
      st.pendingTurbo = 0;
    }
    const add = this.add, smoke = this.smoke, C = this.C;
    const speed = finite(k.speed);
    const absSpeed = Math.abs(speed);
    const fwd = this._kartForward(k, _fwd);
    _right.set(-fwd.z, 0, fwd.x); // driver's right = (-cos h, 0, sin h)
    const vx = finite(k.velocity?.x), vy = finite(k.velocity?.y), vz = finite(k.velocity?.z);
    const scale = finite(k.object3D?.scale?.x, 1) * (finite(k.shrinkTimer) > 0 ? 0.7 : 1);
    const airborne = !!k.airborne;
    const drifting = k.drifting && !airborne && !k.hopping && finite(k.hopY) <= 0.06;
    const lvl = Math.max(0, Math.min(3, finite(k.driftLevel) | 0));
    const dir = finite(k.driftDir, 1);
    const boost = finite(k.boostTimer) || (k.motion?.kind === 'prism' && speed > 9 && !k.spinning ? 1 : 0);
    if (this.unityVfx.available) this._emitUnityVfx(k, st, dt, scale, fwd, drifting, boost);
    if (st.ringBurst) {
      st.ringBurst = false;
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        const x = Math.cos(angle), y = Math.sin(angle);
        add.spawn(k.position.x + _right.x * 1.7 * x, k.position.y + 1 + y, k.position.z + _right.z * 1.7 * x,
          vx * .78 + _right.x * 5 * x, vy * .78 + 5 * y, vz * .78 + _right.z * 5 * x,
          .3, .65, .08, C.white, i % 2 ? C.yellow : C.waterEnd, 1, 0, .2, 1);
      }
    }
    const wet = k.motion?.kind === 'water' || k.motion?.kind === 'dive';
    const submerged = wet && k.position.y < -0.65;
    if (wet && (!st.wet || st.submerged !== submerged) && !airborne && absSpeed > 8) {
      this._burstSplash(k.position, { scale: k.isPlayer ? 1 : .66 });
    }
    st.wet = wet;
    st.submerged = submerged;
    if (wet && absSpeed > 2 && !airborne && this.camera.position.distanceToSquared(k.position) < 60 ** 2) {
      const amount = Math.min(1, absSpeed / 32) * (k.isPlayer ? 1 : .42);
      st.spray = (st.spray || 0) + dt * amount * (submerged ? 40 : 100);
      while (st.spray >= 1) {
        st.spray -= 1;
        st.leftSpray = !st.leftSpray;
        const side = st.leftSpray ? -1 : 1;
        const anchor = submerged ? (st.leftSpray ? 'propellerL' : 'propellerR') : (st.leftSpray ? 'wakeL' : 'wakeR');
        this._anchor(k, anchor, -side * (submerged ? .67 : .94), submerged ? .36 : .08, -1.48, _v);
        const out = side * (submerged ? rand(.4, 1.5) : rand(2, 5));
        if (submerged) {
          add.spawn(_v.x, _v.y, _v.z, vx*.44 + _right.x*out, vy*.44 + rand(.9,2.6), vz*.44 + _right.z*out,
            rand(.28,.62), rand(.07,.17)*scale, .27*scale, C.water, C.waterEnd, .82, -1.4, .6, BUBBLE);
        } else {
          const dx = _right.x*out, dz = _right.z*out;
          const angle = this._streakAngle(_v, dx - vx*.65, 0, dz - vz*.65);
          smoke.spawn(_v.x, Math.max(.035, _v.y), _v.z, vx*.35 + dx, rand(.25,1.3), vz*.35 + dz,
            rand(.19,.34), .39*scale, rand(.86,1.38)*scale, C.white, C.water, .87, 5, .8, FOAM, angle);
        }
      }
    }

    // ---- drift sparks / tire smoke
    if (drifting) {
      if (lvl >= 1) {
        st.spark += dt * (25 + 6 * lvl);
        const col = this.driftCols[lvl], hot = this.driftHot[lvl];
        while (st.spark >= 1) {
          st.spark -= 1;
          const side = Math.random() < (dir < 0 ? 0.63 : 0.37) ? -1 : 1;
          this._driftSparkContact(k, side, scale, _v);
          const out = side * rand(2.4, 5.2);
          const back = rand(3.6, 7.8);
          const sx = vx * 0.7 - fwd.x * back + _right.x * out;
          const sz = vz * 0.7 - fwd.z * back + _right.z * out;
          const sy = rand(1.2, 3.6);
          if (Math.random() < 0.52) {
            this._streak(_v, sx, sy, sz, rand(0.09, 0.15), rand(0.62, 0.94) * scale, hot, col, 0.98, 15, 1.8);
          } else {
            add.spawn(_v.x, _v.y, _v.z, sx, sy, sz, rand(0.11, 0.18), rand(0.28, 0.47) * scale, 0.09 * scale,
              hot, col, 0.94, 15, 1.8, 1);
          }
        }
        // Overlapping flashes follow both rear tires to make the current charge readable between bursts.
        st.glow += dt * 20;
        while (st.glow >= 1) {
          st.glow -= 1;
          for (let side = -1; side <= 1; side += 2) {
            this._driftSparkContact(k, side, scale, _v);
            const emphasis = side === dir ? 1 : 0.82;
            const angle = this._streakAngle(_v, _right.x * side - fwd.x * 0.25, rand(0.25, 0.73),
              _right.z * side - fwd.z * 0.25);
            const size = (1.04 + lvl * 0.09) * scale * emphasis;
            // The pool advances newborn particles this frame. Start one step back to keep the bright core on the tire.
            add.spawn(_v.x - vx * dt, _v.y, _v.z - vz * dt, vx, 0.12, vz, 0.10, size, size * 0.79,
              col, col, 0.98 * emphasis, 0, 0, WHEEL_SPARK, angle, k.groundNormal ?? _up, k.position);
          }
        }
      }
    } else {
      st.spark = st.glow = 0;
    }

    const launchRev = finite(k.launchRev);
    if (!wet && !this.unityVfx.available && (drifting || launchRev > 0) && k.surface !== 'offroad') {
      st.smoke += dt * (launchRev > 0 ? 14 + 24 * launchRev : lvl ? 6 : 12);
      while (st.smoke >= 1) {
        st.smoke -= 1;
        this._contact(k, Math.random() < 0.5, _v);
        const out = launchRev > 0 ? rand(-0.55, 0.55) : dir * rand(0.7, 1.6);
        const back = launchRev > 0 ? 2.4 : 1.2;
        const rise = launchRev > 0 ? rand(0.35, 0.7) : rand(0.58, 1.04);
        const life = launchRev > 0 ? rand(0.23, 0.36) : rand(0.38, 0.58);
        _v.y += 0.09;
        smoke.spawn(_v.x, _v.y, _v.z, vx * 0.32 - fwd.x * back - _right.x * out, rise,
          vz * 0.32 - fwd.z * back - _right.z * out, life, 0.46 * scale, rand(0.94, 1.24) * scale,
          C.smokeLight, C.smokeGrey, 0.62, -0.58, 2.25, GROUND_SMOKE, rand(-0.55, 0.55), k.groundNormal ?? _up, k.position);
      }
    } else {
      st.smoke = 0;
    }

    // ---- boost flames
    if (boost > 0 && !this.unityVfx.available) {
      const big = st.bigBoost;
      const tier = st.boostLevel;
      const hot = tier ? this.driftHot[tier] : big ? C.flameBlue : C.flameCore;
      const color = tier ? this.driftCols[tier] : big ? C.boostBlue : C.flameEnd;
      const ribbonActive = k.isPlayer && speed > 9 && !this.reduceMotion?.matches;
      st.flame += dt * (ribbonActive ? 25 * st.flow.stretch : big ? 46 : 35);
      const sz = (big ? 1.85 : 1.3) * scale;
      while (st.flame >= 1) {
        st.flame -= 1;
        for (let e = 0; e < 2; e++) {
          this._exhaust(k, e === 0, _v, _jet);
          const back = rand(4, big ? 9 : 7);
          this._streak(_v, vx + _jet.x * back, 0, vz + _jet.z * back,
            rand(0.12, 0.21), sz * rand(0.88, 1.32), hot, color, 0.86, 0, 0.45);
        }
      }
    } else if (boost <= 0) {
      st.flame = 0;
      st.boostLevel = 0;
      st.bigBoost = false;
      // idle exhaust puffs while pulling away
      if (!wet && finite(k.input?.throttle) > 0.2 && absSpeed < 14 && !airborne) {
        st.puff += dt * 7;
        while (st.puff >= 1) {
          st.puff -= 1;
          this._exhaust(k, Math.random() < 0.5, _v, _jet);
          smoke.spawn(_v.x, _v.y, _v.z, vx * 0.5 + _jet.x * 2, 0, vz * 0.5 + _jet.z * 2,
            0.6, 0.25 * scale, 0.9 * scale, C.smokeGrey, C.smokeLight, 0.35, 0, 2, 0, rand(-1, 1));
        }
      }
    }

    // ---- offroad dust & grass flecks
    if (!wet && k.surface === 'offroad' && absSpeed > 4 && !airborne) {
      const rate = Math.min(1, absSpeed / 30);
      st.dust += dt * 21 * rate;
      st.fleck += dt * 14 * rate;
      while (st.dust >= 1) {
        st.dust -= 1;
        this._contact(k, Math.random() < 0.5, _v);
        smoke.spawn(_v.x, _v.y, _v.z, vx * 0.19 - fwd.x * 3 + rand(-1.1, 1.1), rand(0.45, 1.05),
          vz * 0.19 - fwd.z * 3 + rand(-1.1, 1.1), rand(0.48, 0.8), 0.62 * scale, rand(1.7, 2.5) * scale,
          C.dust, C.dustEnd, 0.73, -0.3, 2.1, 0, rand(-0.65, 0.65));
      }
      while (st.fleck >= 1) {
        st.fleck -= 1;
        this._contact(k, Math.random() < 0.5, _v);
        const r = Math.random();
        const col = r < 0.45 ? C.grass1 : r < 0.8 ? C.grass2 : C.dirt;
        const s = rand(0.08, 0.16);
        this.chunks.spawn(_v.x, _v.y, _v.z,
          vx * 0.24 - fwd.x * rand(3, 6) + rand(-1.6, 1.6), rand(2.6, 5.1), vz * 0.24 - fwd.z * rand(3, 6) + rand(-1.6, 1.6),
          rand(0.36, 0.58), s, s * 0.32, s * 1.65, col, 25, 0.7, _v.y - 0.15);
      }
    }

    // ---- star rainbow sparkles
    if (finite(k.starTimer) > 0) {
      st.star += dt * 62;
      while (st.star >= 1) {
        st.star -= 1;
        const hueCol = this.rainbow[(Math.random() * this.rainbow.length) | 0];
        _c2.copy(hueCol).lerp(C.white, 0.35);
        const ox = rand(-1.1, 1.1), oy = rand(0.2, 1.8), oz = rand(-1.4, 1.0);
        _v.set(k.position.x + _right.x * ox + fwd.x * oz, k.position.y + oy, k.position.z + _right.z * ox + fwd.z * oz);
        add.spawn(_v.x, _v.y, _v.z, vx * 0.5 + rand(-1, 1), rand(0.5, 2.5), vz * 0.5 + rand(-1, 1),
          rand(0.26, 0.50), rand(0.48, 0.83) * scale, 0.05, _c2, hueCol, 0.82, -1, 2, 1, rand(-3, 3));
      }
    }
  }

  // ------------------------------------------------------------------ bursts
  burst(kind, position, opts = {}) {
    try {
      if (!position) position = opts.kart?.position;
      if (!position || !Number.isFinite(position.x)) return;
      switch (kind) {
        case 'itemBox': return this._burstItemBox(position);
        case 'explosion': return this._burstExplosion(position, opts);
        case 'confetti': return this._burstConfetti(position, opts);
        case 'hitStars': return this._burstHitStars(position, opts);
        case 'splash': return this._burstSplash(position, opts);
        case 'landingDust': return this._burstLanding(position, opts);
        case 'sparks': return this._burstSparks(position, opts);
        case 'miniTurbo': return this._burstMiniTurbo(position, opts);
        case 'shrink': return this._burstShrink(position, opts);
        case 'smoke': return this._burstSmoke(position, opts);
        default: return undefined;
      }
    } catch (err) {
      console.error('[effects] burst', kind, err);
    }
    return undefined;
  }

  _burstItemBox(p) {
    const C = this.C;
    this._flash(p, 2.2, C.white, C.water, 0.62);
    for (let i = 0; i < 15; i++) {
      const col = this.rainbow[i % this.rainbow.length];
      const a = Math.random() * Math.PI * 2, e = rand(-0.3, 1);
      const sp = rand(3.5, 7.8);
      const s = rand(0.13, 0.23);
      this.chunks.spawn(p.x, p.y, p.z, Math.cos(a) * sp, e * sp * 0.8 + 4, Math.sin(a) * sp,
        rand(0.45, 0.78), s, s * 1.4, s * 0.30, col, 24, 1.1, p.y - 1.2);
    }
    for (let i = 0; i < 19; i++) {
      const col = this.rainbow[i % this.rainbow.length];
      _c2.copy(col).lerp(C.white, 0.5);
      const a = Math.random() * Math.PI * 2, u = rand(-1, 1), sp = rand(3, 9);
      const r = Math.sqrt(1 - u * u);
      this.add.spawn(p.x, p.y, p.z, Math.cos(a) * r * sp, u * sp + 1.5, Math.sin(a) * r * sp,
        rand(0.24, 0.53), rand(0.44, 0.75), 0.05, _c2, col, 0.90, 4, 2.5, 1, rand(-3, 3));
    }
    this._ring(p, 0, null, 0.4, 2.1, 0.27, C.water, 0.38, 'ground', 0.15);
  }

  _burstExplosion(p, opts) {
    const C = this.C;
    const radius = finite(opts.radius, 3);
    const s = Math.max(0.4, radius / 3);
    const small = opts.kind === 'small' || radius < 2;
    const blue = opts.kind === 'blue_shell';
    const hot = blue ? C.water : C.flameCore;
    const ember = blue ? C.boostBlue : C.orange;
    this._fireball(p.x, p.y + radius * 0.29, p.z, radius * (small ? 0.58 : 0.54), small ? 0.33 : 0.68, hot, ember);
    _v3.copy(p); _v3.y += 0.55;
    this._flash(_v3, radius * (small ? 1.2 : 1.35), hot, ember, 0.56);
    // sparks
    const nSparks = Math.round(small ? 12 : 24 * Math.min(2, s));
    for (let i = 0; i < nSparks; i++) {
      const a = Math.random() * Math.PI * 2, u = rand(-0.2, 1), sp = rand(8, 20) * Math.sqrt(s);
      const r = Math.sqrt(1 - u * u);
      this._streak(_v3, Math.cos(a) * r * sp, u * sp + 3, Math.sin(a) * r * sp,
        rand(0.25, 0.55), rand(0.85, 1.3) * Math.min(1.45, s), hot, ember, 0.9, 22, 1.5);
    }
    // smoke
    const nSmoke = Math.round(small ? 5 : 9 * Math.min(2, s));
    for (let i = 0; i < nSmoke; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(1, 4) * s;
      this.smoke.spawn(p.x + Math.cos(a) * s * 0.8, p.y + rand(0.35, 0.9) * s, p.z + Math.sin(a) * s * 0.8,
        Math.cos(a) * sp, rand(1.2, 3.5) * Math.sqrt(s), Math.sin(a) * sp,
        rand(0.65, 1.32), rand(1.3, 2.0) * s, rand(3, 4.6) * s, C.smokeDark, C.smokeGrey, 0.68, -0.75, 1.4, 0, rand(-0.7, 0.7));
    }
    // debris
    const nDebris = small ? 4 : Math.round(8 * Math.min(2, s));
    for (let i = 0; i < nDebris; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(5, 12) * Math.sqrt(s);
      const sz = rand(0.15, 0.35) * Math.sqrt(s);
      this.chunks.spawn(p.x, p.y + 0.6, p.z, Math.cos(a) * sp, rand(6, 13), Math.sin(a) * sp,
        rand(0.62, 1.12), sz * 0.8, sz, sz * 0.54, Math.random() < 0.4 ? ember : C.debris, 30, 0.3, p.y);
    }
    // shockwave
    this._ring(p, 0.03, null, 0.5 * s, radius * 1.5, small ? 0.28 : 0.44, hot, 0.76, 'ground', 0.15);
  }

  _burstConfetti(p) {
    for (let i = 0; i < 132; i++) {
      const col = this.rainbow[i % this.rainbow.length];
      const a = Math.random() * Math.PI * 2, sp = rand(2, 9);
      this.chunks.spawn(p.x + rand(-2, 2), p.y + rand(1, 3), p.z + rand(-2, 2),
        Math.cos(a) * sp, rand(9, 20), Math.sin(a) * sp,
        rand(3, 5), rand(0.18, 0.28), 0.02, rand(0.1, 0.16), col, 9, 2.4, p.y - 0.5, rand(1, 3));
    }
    for (let i = 0; i < 36; i++) {
      const col = this.rainbow[(Math.random() * this.rainbow.length) | 0];
      this.add.spawn(p.x + rand(-3, 3), p.y + rand(1, 5), p.z + rand(-3, 3), rand(-2, 2), rand(1, 5), rand(-2, 2),
        rand(0.6, 1.4), rand(0.5, 0.9), 0.05, this.C.white, col, 1, 1, 1, 1, rand(-3, 3));
    }
  }

  _burstHitStars(p, opts) {
    const k = opts.kart;
    const C = this.C;
    if (k) {
      let slot = this.starSlots.find((s) => s.active && s.kart === k) || this.starSlots.find((s) => !s.active);
      if (!slot) slot = this.starSlots.reduce((a, b) => (a.t / a.dur > b.t / b.dur ? a : b));
      slot.kart = k; slot.t = 0; slot.dur = opts.kind === 'spin' ? 1.2 : 1.55; slot.active = true;
    }
    _v3.copy(p); _v3.y += 0.75;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(4, 9);
      this._streak(_v3, Math.cos(a) * sp, rand(1.7, 4.3), Math.sin(a) * sp,
        rand(0.22, 0.4), rand(0.65, 1.02), C.white, C.yellow, 0.84, 14, 1.7);
    }
    for (let i = 0; i < 4; i++) {
      this.smoke.spawn(p.x + rand(-0.8, 0.8), p.y + 0.5, p.z + rand(-0.8, 0.8), rand(-1.5, 1.5), rand(1, 2.5), rand(-1.5, 1.5),
        0.52, 0.8, 1.7, C.smokeLight, C.smokeGrey, 0.53, -0.5, 2, 0, rand(-0.8, 0.8));
    }
  }

  _burstShrink(p, opts) {
    const C = this.C;
    _v3.copy(p); _v3.y += 0.75;
    this._flash(_v3, 2.4, C.white, C.yellow);
    for (let i = 0; i < 11; i++) {
      const a = Math.random() * Math.PI * 2;
      this.add.spawn(p.x + Math.cos(a) * 1.5, p.y + rand(0.2, 2), p.z + Math.sin(a) * 1.5, -Math.cos(a) * 3, rand(0, 2), -Math.sin(a) * 3,
        rand(0.3, 0.5), 0.5, 0.05, C.white, C.yellow, 1, 0, 1, 1, rand(-4, 4));
    }
    this._burstSmoke(p, { count: 4 });
    if (opts.kart) this._burstHitStars(p, { kart: opts.kart, kind: 'spin' });
  }

  _burstSmoke(p, opts) {
    const C = this.C;
    const n = finite(opts.count, 8);
    for (let i = 0; i < n; i++) {
      this.smoke.spawn(p.x + rand(-1, 1), p.y + rand(0.3, 1.2), p.z + rand(-1, 1), rand(-2, 2), rand(1, 3), rand(-2, 2),
        rand(0.6, 1), 1.2, 3, C.smokeLight, C.smokeGrey, 0.6, -0.5, 2, 0, rand(-1, 1));
    }
  }

  _burstSplash(p, opts) {
    const C = this.C;
    const s = finite(opts.scale, 1);
    _v3.copy(p); _v3.y += 0.2;
    for (let i = 0; i < 25; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(2, 6) * s;
      this._streak(_v3, Math.cos(a) * sp, rand(4, 9) * s, Math.sin(a) * sp,
        rand(0.32, 0.63), rand(0.48, 0.86) * s, C.water, C.waterEnd, 0.76, 24, 0.7);
    }
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      this.smoke.spawn(p.x + Math.cos(a), p.y + 0.3, p.z + Math.sin(a), Math.cos(a) * 3, rand(1, 3), Math.sin(a) * 3,
        0.57, 0.8 * s, 2.2 * s, C.water, C.waterEnd, 0.58, 0, 2, 0, rand(-0.75, 0.75));
    }
    this._ring(p, 0.04, null, 0.4, 3.1 * s, 0.53, C.water, 0.66, 'ground', 0.16);
  }

  _burstLanding(p, opts) {
    const C = this.C;
    const k = opts.kart;
    const offroad = k?.surface === 'offroad';
    const col0 = offroad ? C.dust : C.smokeLight, col1 = offroad ? C.dustEnd : C.smokeGrey;
    const scl = finite(k?.object3D?.scale?.x, 1);
    const weight = THREE.MathUtils.clamp(finite(opts.impact, 8) / 20, 0.2, 1);
    const count = Math.round(5 + 7 * weight);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + rand(-0.24, 0.24);
      const x = Math.cos(a), z = Math.sin(a), sp = rand(2.6, 4.6) + 2.4 * weight;
      this.smoke.spawn(p.x + x * 0.78 * scl, p.y + 0.10, p.z + z * 0.78 * scl,
        x * sp + finite(k?.velocity?.x) * 0.12, rand(0.13, 0.48), z * sp + finite(k?.velocity?.z) * 0.12,
        rand(0.30, 0.54), 0.55 * scl, (1.3 + weight * 0.65) * scl, col0, col1, 0.51 + weight * 0.20,
        -0.24, 2.9, 0, rand(-0.7, 0.7));
    }
  }

  _burstSparks(p, opts) {
    const C = this.C;
    let inten = finite(opts.intensity, 0.5);
    if (inten > 2) inten /= 20;
    inten = Math.max(0.15, Math.min(1, inten));
    const n = Math.round((opts.small ? 4 : 6) + inten * (opts.small ? 8 : 16));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(3.8, 9.5) + inten * 3;
      this._streak(p, Math.cos(a) * sp, rand(1.5, 5.5), Math.sin(a) * sp,
        rand(0.15, 0.34), rand(0.55, 0.94) + 0.24 * inten, C.spark, C.sparkEnd, 0.92, 24, 1.7);
    }
    if (inten > 0.35) this._flash(p, 0.85 + inten * 0.9, C.spark, C.orange, 0.54);
  }

  _burstDriftLevel(k, level) {
    const lvl = Math.max(1, Math.min(3, finite(level, 1) | 0));
    const hot = this.driftHot[lvl], color = this.driftCols[lvl];
    const fwd = this._kartForward(k, _fwd);
    _right.set(-fwd.z, 0, fwd.x);
    this._state(k).glow = 1;
    const vx = finite(k.velocity?.x) * 0.58, vz = finite(k.velocity?.z) * 0.58;
    const scale = finite(k.object3D?.scale?.x, 1) * (finite(k.shrinkTimer) > 0 ? 0.7 : 1);
    for (let side = -1; side <= 1; side += 2) {
      this._driftSparkContact(k, side, scale, _v);
      _v.y += 0.26 * scale;
      this._flash(_v, (0.92 + lvl * 0.12) * scale, hot, color, 0.69);
      _v.y -= 0.26 * scale;
      for (let i = 0; i < 4; i++) {
        const spread = rand(2.4, 5.2) * side;
        const back = rand(2.6, 6.2);
        this._streak(_v, vx - fwd.x * back + _right.x * spread, rand(1.5, 3.4), vz - fwd.z * back + _right.z * spread,
          rand(0.11, 0.17), (0.59 + 0.09 * lvl) * scale, hot, color, 0.95, 14, 1.9);
      }
    }
  }

  _burstMiniTurbo(p, opts) {
    const k = opts.kart;
    const lvl = Math.max(1, Math.min(3, finite(opts.level, 1) | 0));
    const col = this.driftCols[lvl], hot = this.driftHot[lvl];
    if (k) {
      this._state(k).boostLevel = lvl;
      this._exhaust(k, true, _leftExhaust);
      this._exhaust(k, false, _rightExhaust);
      _v.addVectors(_leftExhaust, _rightExhaust).multiplyScalar(0.5);
      this._ring(_v, 0, k, 0.32, 1.18 + lvl * 0.29, 0.24, col, 0.67, 'kart', 0.16);
    }
    const vx = finite(k?.velocity?.x), vz = finite(k?.velocity?.z);
    const ports = k ? 2 : 1;
    for (let e = 0; e < ports; e++) {
      if (k) this._exhaust(k, e === 0, _v, _jet);
      else { _v.copy(p); _v.y += 0.6; _jet.set(0, 0, -1); }
      this._flash(_v, 0.85 + lvl * 0.22, hot, col);
      for (let i = e; i < 8 + lvl * 5; i += ports) {
        const back = rand(8, 15);
        this._streak(_v, vx + _jet.x * back, 0, vz + _jet.z * back,
          rand(0.19, 0.34), rand(0.89, 1.59), hot, col, 0.91, 0, 1.6);
      }
    }
  }

  // ------------------------------------------------------------------ fireballs / rings / stars
  _fireball(x, y, z, size, dur, hot, ember) {
    const f = this.fireballs[this.fireCursor];
    this.fireCursor = (this.fireCursor + 1) % this.fireballs.length;
    f.active = true; f.t = 0; f.dur = dur; f.size = size;
    f.mesh.position.set(x, y, z);
    f.mesh.visible = true;
    f.mesh.scale.setScalar(0.01);
    f.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    f.mat.uniforms.uCore.value.copy(hot);
    f.mat.uniforms.uEmber.value.copy(ember);
    f.mat.uniforms.uLife.value = 0;
    f.mat.uniforms.uOpacity.value = this.reduceMotion?.matches ? 0.64 : 0.91;
  }

  _updateFireballs(dt) {
    for (const f of this.fireballs) {
      if (!f.active) continue;
      f.t += dt;
      const life = f.t / f.dur;
      if (life >= 1) { f.active = false; f.mesh.visible = false; continue; }
      const grow = 1 - Math.pow(1 - Math.min(1, life * 2.5), 3);
      f.mesh.scale.setScalar(f.size * (0.25 + 0.85 * grow));
      f.mesh.position.y += dt * f.size * 0.6;
      f.mat.uniforms.uLife.value = life;
      f.mat.uniforms.uTime.value = this.time + f.seed;
    }
  }

  // mode 'ground' = flat on XZ; 'kart' = vertical ring facing the kart's forward, following it
  _ring(p, delay, kart, r0, r1, dur, color, opacity, mode, thick = 0.3) {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    r.active = true; r.t = -delay; r.dur = dur; r.r0 = r0; r.r1 = r1; r.kart = kart; r.mode = mode; r.opacity = opacity;
    r.mat.uniforms.uColor.value.copy(color);
    r.mat.uniforms.uThick.value = thick;
    r.mat.uniforms.uOpacity.value = 0;
    r.mesh.position.copy(p);
    if (mode === 'ground') { r.mesh.position.y += 0.18; r.mesh.quaternion.setFromAxisAngle(_v2.set(1, 0, 0), -Math.PI / 2); }
    r.mesh.scale.setScalar(Math.max(0.001, r0));
    r.mesh.visible = false;
  }

  _updateRings(dt) {
    for (const r of this.rings) {
      if (!r.active) continue;
      r.t += dt;
      if (r.t < 0) continue;
      const f = r.t / r.dur;
      if (f >= 1) { r.active = false; r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      const ease = 1 - Math.pow(1 - f, 3);
      r.mesh.scale.setScalar(Math.max(0.001, r.r0 + (r.r1 - r.r0) * ease));
      r.mat.uniforms.uOpacity.value = r.opacity * (1 - f) * (1 - f) * Math.min(1, f * 13);
      if (r.mode === 'kart' && r.kart?.position) {
        this._kartForward(r.kart, _fwd);
        r.mesh.position.copy(r.kart.position).addScaledVector(_fwd, -1.45 - f * 1.9);
        r.mesh.position.y += 0.64;
        r.mesh.quaternion.setFromUnitVectors(_zAxis, _fwd);
      }
    }
  }

  _updateStars(dt) {
    const mesh = this.starMesh;
    let dirty = false, visible = false;
    for (let si = 0; si < this.starSlots.length; si++) {
      const slot = this.starSlots[si];
      const base = si * STARS_PER;
      if (!slot.active) continue;
      slot.t += dt;
      const k = slot.kart;
      if (slot.t >= slot.dur || !k?.position) {
        slot.active = false;
        _m.makeScale(0, 0, 0);
        for (let j = 0; j < STARS_PER; j++) mesh.setMatrixAt(base + j, _m);
        dirty = true;
        continue;
      }
      dirty = visible = true;
      const f = slot.t / slot.dur;
      const entrance = Math.min(1, slot.t * 7);
      const pop = entrance * (2 - entrance) * Math.min(1, (1 - f) / 0.25);
      const kScale = finite(k.object3D?.scale?.x, 1);
      for (let j = 0; j < STARS_PER; j++) {
        const a = slot.t * 4.3 + (j / STARS_PER) * Math.PI * 2;
        const rad = (0.45 + 0.55 * pop) * kScale;
        _v.set(k.position.x + Math.cos(a) * rad, k.position.y + 1.96 * kScale + Math.sin(a * 2 + j) * 0.1, k.position.z + Math.sin(a) * rad);
        _e.set(0.25, -a + slot.t * 3, Math.sin(slot.t * 4 + j) * 0.3);
        _q.setFromEuler(_e);
        _s.setScalar(Math.max(0.001, pop * (0.58 + 0.22 * (j % 2)) * kScale));
        _m.compose(_v, _q, _s);
        mesh.setMatrixAt(base + j, _m);
      }
    }
    mesh.visible = visible;
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------------ speed streaks
  _resetStreak(s, initial) {
    s.ang = Math.random() * Math.PI * 2;
    s.k = rand(0.71, 1.15);
    s.d = initial ? rand(12, 39) : rand(33, 46);
    s.len = rand(6, 14);
    s.w = rand(0.023, 0.076);
    s.spd = rand(36, 63);
    s.bright = rand(0.36, 0.9);
  }

  _updateStreaks(dt, karts) {
    if (this.reduceMotion?.matches) {
      this.streakIntensity = 0;
      this.streakMesh.visible = false;
      return;
    }
    let player = null;
    if (karts) for (const k of karts) if (k?.isPlayer) { player = k; break; }
    let target = 0;
    let color = this.C.water;
    if (player) {
      if (finite(player.boostTimer) > 0) {
        const st = this._state(player);
        target = st.bigBoost ? 0.86 : 0.49 + st.boostLevel * 0.10;
        if (st.boostLevel) color = this.driftHot[st.boostLevel];
      }
      if (finite(player.starTimer) > 0) { target = Math.max(target, 0.68); color = this.C.yellow; }
      target *= THREE.MathUtils.clamp((Math.abs(finite(player.speed)) - 8) / 21, 0, 1);
    }
    const rate = target > this.streakIntensity ? 9 : 6;
    this.streakIntensity += (target - this.streakIntensity) * (1 - Math.exp(-dt * rate));
    const cam = this.camera;
    if (this.streakIntensity < 0.01 || !cam?.isPerspectiveCamera) { this.streakMesh.visible = false; return; }
    this.streakMesh.visible = true;
    this.streakMat.uniforms.uColor.value.lerp(color, Math.min(1, dt * 12));
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5));
    const aspect = finite(cam.aspect, 1.6);
    const P = this.streakPos, A = this.streakAlpha;
    const I = this.streakIntensity;
    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i];
      s.d -= s.spd * dt * (0.65 + I * 0.6);
      if (s.d < 10) this._resetStreak(s, false);
      const x = Math.cos(s.ang), y = Math.sin(s.ang);
      const radius = s.k * 36 * tanHalf;
      const cx = x * radius * aspect, cy = y * radius;
      const tx = -y * s.w * aspect, ty = x * s.w;
      const zh = -s.d, zt = -(s.d + s.len);
      const v = i * 12;
      P[v] = cx + tx; P[v + 1] = cy + ty; P[v + 2] = zh;
      P[v + 3] = cx - tx; P[v + 4] = cy - ty; P[v + 5] = zh;
      P[v + 6] = cx + tx * 0.1; P[v + 7] = cy + ty * 0.1; P[v + 8] = zt;
      P[v + 9] = cx - tx * 0.1; P[v + 10] = cy - ty * 0.1; P[v + 11] = zt;
      // fade in from distance, fade near camera
      const fadeFar = THREE.MathUtils.smoothstep(46 - s.d, 0, 13);
      const fadeNear = THREE.MathUtils.smoothstep(s.d, 10, 21);
      const a = I * s.bright * 0.29 * fadeFar * fadeNear;
      const a4 = i * 4;
      A[a4] = a; A[a4 + 1] = a; A[a4 + 2] = 0; A[a4 + 3] = 0;
    }
    this.aStreakPos.needsUpdate = true;
    this.aStreakAlpha.needsUpdate = true;
  }

  // ------------------------------------------------------------------ lifecycle
  clear() {
    this.contacts.count = 0;
    this.tireMarks.clear();
    this.boostTrails.clear();
    this.unityVfx.clear();
    this.add.clear(); this.smoke.clear(); this.chunks.clear();
    for (const f of this.fireballs) { f.active = false; f.mesh.visible = false; }
    for (const r of this.rings) { r.active = false; r.mesh.visible = false; }
    for (const s of this.starSlots) s.active = false;
    _m.makeScale(0, 0, 0);
    for (let i = 0; i < STAR_SLOTS * STARS_PER; i++) this.starMesh.setMatrixAt(i, _m);
    this.starMesh.visible = false;
    this.streakIntensity = 0;
    this.streakMesh.visible = false;
    this.kartState.clear();
  }

  dispose() {
    for (const u of this.unsubs) { try { u(); } catch (_) { /* ignore */ } }
    this.unsubs.length = 0;
    this.scene?.remove(this.group);
    this.tireMarks.dispose();
    this.contacts.geometry.dispose();
    this.contacts.material.dispose();
    this.contacts.dispose();
    this.boostTrails.dispose();
    this.unityVfx.dispose();
    this.add.dispose(); this.smoke.dispose(); this.chunks.dispose();
    this.fireGeo.dispose(); for (const f of this.fireballs) f.mat.dispose();
    this.ringGeo.dispose(); for (const r of this.rings) r.mat.dispose();
    this.starGeo.dispose(); this.starMat.dispose(); this.starMesh.dispose?.();
    this.streakGeo.dispose(); this.streakMat.dispose();
    this.glowTex.dispose(); this.smokeTex.dispose();
    this.kartState.clear();
  }
}
