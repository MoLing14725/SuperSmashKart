import * as THREE from 'three';
import { FLAME_DEPTH, advanceFlame, sampleFlame } from './exhaust-flow.js';
import { ATLAS_FRAMES, AURA_POS, AURA_UV, PRESETS } from './unity-vfx-data.js';

const { clamp, lerp, degToRad } = THREE.MathUtils;
const TWO_PI = 2 * Math.PI;
const EXHAUST_AXIS = new THREE.Vector3(0, 0, 1);
const CAPACITY = 1200;
const SOURCE_COLORS = {
  blue: [0.035, 0.728, 1],
  amber: [1, 0.46, 0.04],
  violet: [0.80, 0.20, 1],
};
const TIRE_SMOKE_PROFILES = {
  Clouds: {
    life: [0.20, 0.29],
    speed: [0.55, 0.92],
    gravity: -0.055,
    size: [0.75, 1.08],
    velocity: null,
    shape: { radius: 0.13, angle: 22, offset: [0, 0, 0.035] },
    alpha: [[0, 0], [0.16, 0.43], [0.49, 0.29], [1, 0]],
  },
  SmokeBurstWhiteSoft: {
    life: [0.16, 0.24],
    speed: [0.38, 0.66],
    gravity: -0.045,
    size: [0.65, 0.9],
    sizeOverLife: { keys: [[0, 0.58, 0.44, 0.44], [1, 1.02, 0.44, 0.44]] },
    shape: { radius: 0.12, angle: 18 },
    renderMode: 0,
    alpha: [[0, 0], [0.21, 0.38], [0.57, 0.24], [1, 0]],
  },
};

let atlasRequest;

function loadAtlas() {
  if (!atlasRequest) {
    atlasRequest = new THREE.TextureLoader().loadAsync(new URL('../assets/unity-vfx/particle-atlas.png', import.meta.url).href)
      .then(texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        return texture;
      })
      .catch(error => {
        console.warn('[unity-vfx] Particle atlas did not load', error);
        atlasRequest = undefined;
        return null;
      });
  }
  return atlasRequest;
}

function hermite(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [end, next, inSlope] = keys[i];
    if (t > end) continue;
    const [start, prev, , outSlope] = keys[i - 1];
    const span = end - start;
    const u = (t - start) / span;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * prev + (u3 - 2 * u2 + u) * span * outSlope
      + (-2 * u3 + 3 * u2) * next + (u3 - u2) * span * inSlope;
  }
  return keys[keys.length - 1][1];
}

function evaluate(curve, t, seed) {
  if (typeof curve === 'number') return curve;
  if (Array.isArray(curve)) return lerp(curve[0], curve[1], seed);
  const high = hermite(curve.keys, t);
  return curve.min ? lerp(hermite(curve.min, t), high, seed) : high;
}

function gradientValue(keys, t, channel) {
  if (t <= keys[0][0]) return keys[0][channel];
  for (let i = 1; i < keys.length; i++) {
    const next = keys[i];
    if (t > next[0]) continue;
    const prev = keys[i - 1];
    return lerp(prev[channel], next[channel], (t - prev[0]) / (next[0] - prev[0]));
  }
  return keys[keys.length - 1][channel];
}

// Blending and curve interpolation use the authored gamma-space colors.
function colorAt(layer, t, tint, opacity, out) {
  const { color, colorOverLife: gradient } = layer;
  let r = color[0] * gradientValue(gradient.rgb, t, 1);
  let g = color[1] * gradientValue(gradient.rgb, t, 2);
  let b = color[2] * gradientValue(gradient.rgb, t, 3);
  if (tint) {
    const peak = Math.max(r, g, b);
    const base = Math.min(r, g, b);
    const chroma = peak - base;
    r = base + chroma * tint[0];
    g = base + chroma * tint[1];
    b = base + chroma * tint[2];
  }
  const alpha = color[3] * gradientValue(gradient.alpha, t, 1) * opacity;
  out.set(r, g, b, alpha);
}

const layersByEffect = Object.fromEntries(Object.entries(PRESETS).map(([name, layers]) => [
  name,
  layers.map(layer => {
    const { shape: shapeTuning, alpha, ...settings } = TIRE_SMOKE_PROFILES[layer.name] ?? {};
    const shape = shapeTuning ? { ...layer.shape, ...shapeTuning } : layer.shape;
    const rotation = shape?.rotation.map(degToRad);
    return {
      ...layer,
      ...settings,
      shape,
      colorOverLife: alpha ? { ...layer.colorOverLife, alpha } : layer.colorOverLife,
      offset: new THREE.Vector3(...layer.position),
      quaternion: new THREE.Quaternion(...layer.orientation).normalize(),
      shapeOffset: shape && new THREE.Vector3(...shape.offset),
      shapeScale: shape && new THREE.Vector3(...shape.scale),
      shapeRotation: rotation && new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation, 'YXZ')),
      frames: ATLAS_FRAMES[layer.texture],
    };
  }),
]));

const VERTEX = /* glsl */ `
  attribute vec3 center;
  attribute vec3 rightAxis;
  attribute vec3 upAxis;
  attribute vec3 forwardAxis;
  attribute vec4 colorAlpha;
  attribute vec4 frameUV;
  attribute vec4 groundPlane;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vGroundHeight;
  void main() {
    vec3 p = center + rightAxis * position.x + upAxis * position.y + forwardAxis * position.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vUv = frameUV.xy + uv * frameUV.zw;
    vColor = colorAlpha;
    vGroundHeight = dot(p, groundPlane.xyz) - groundPlane.w;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D atlas;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vGroundHeight;
  void main() {
    vec4 sprite = texture2D(atlas, vUv);
    // Feather low particles before their billboards intersect the road.
    float alpha = sprite.a * vColor.a * smoothstep(0.018, 0.18, vGroundHeight);
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(sRGBTransferEOTF(vec4(vColor.rgb, 1.0)).rgb * sprite.rgb, alpha);
    #include <colorspace_fragment>
  }
`;

class ParticleBatch {
  constructor(group, atlas, additive, aura = false) {
    const geometry = new THREE.InstancedBufferGeometry();
    if (aura) {
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(AURA_POS, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(AURA_UV, 2));
    } else {
      const source = new THREE.PlaneGeometry(1, 1);
      geometry.copy(source);
      source.dispose();
    }
    const capacity = aura ? 32 : CAPACITY;
    this.attributes = Object.fromEntries([
      ['center', 3], ['rightAxis', 3], ['upAxis', 3], ['forwardAxis', 3],
      ['colorAlpha', 4], ['frameUV', 4], ['groundPlane', 4],
    ].map(([label, size]) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(size * capacity), size);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(label, attribute);
      return [label, attribute];
    }));
    this.capacity = capacity;
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms: { atlas: { value: atlas } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, toneMapped: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide, forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = aura ? 'Unity VFX shock mesh' : additive ? 'Unity VFX light' : 'Unity VFX smoke';
    this.mesh.renderOrder = additive ? 11 : 10;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
    this.count = 0;
  }

  append(center, right, up, forward, color, frame, particle) {
    if (this.count >= this.capacity) return;
    const a = this.attributes;
    const i = this.count++;
    a.center.setXYZ(i, center.x, center.y, center.z);
    a.rightAxis.setXYZ(i, right.x, right.y, right.z);
    a.upAxis.setXYZ(i, up.x, up.y, up.z);
    a.forwardAxis.setXYZ(i, forward.x, forward.y, forward.z);
    a.colorAlpha.setXYZW(i, color.x, color.y, color.z, color.w);
    a.frameUV.setXYZW(i, frame[0], frame[1], frame[2], frame[3]);
    const normal = particle.groundNormal;
    if (particle.featherGround) a.groundPlane.setXYZW(i, normal.x, normal.y, normal.z, particle.ground);
    else a.groundPlane.setXYZW(i, 0, 0, 0, -1);
  }

  flush() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.instanceCount = this.count;
    if (!this.count) return;
    for (const attribute of Object.values(this.attributes)) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    this.count = 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function newParticle() {
  return {
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), animatedVelocity: new THREE.Vector3(),
    carry: new THREE.Vector3(), groundNormal: new THREE.Vector3(), orientation: new THREE.Quaternion(),
  };
}

const spawnDirection = new THREE.Vector3();
const spawnOrigin = new THREE.Vector3();
const spawnOrientation = new THREE.Quaternion();

function placeParticle(p, layer, random) {
  const { shape } = layer;
  p.position.set(0, 0, 0);
  spawnDirection.copy(EXHAUST_AXIS);
  if (shape) {
    const azimuth = random() * TWO_PI;
    const x = Math.cos(azimuth);
    const y = Math.sin(azimuth);
    if (shape.type === 0) {
      const z = 2 * random() - 1;
      const lateral = Math.sqrt(1 - z * z);
      const inner = 1 - shape.thickness;
      const radius = shape.radius * Math.cbrt(lerp(inner ** 3, 1, random()));
      spawnDirection.set(x * lateral, y * lateral, z);
      p.position.copy(spawnDirection).multiplyScalar(radius);
    } else {
      // Cone and Cone Volume both emit along their local +Z axis.
      const inner = 1 - shape.thickness;
      const radiusFraction = Math.sqrt(lerp(inner ** 2, 1, random()));
      const height = shape.type === 8 ? random() * shape.length : 0;
      const angle = degToRad(shape.angle);
      const radius = (shape.radius + height * Math.tan(angle)) * radiusFraction;
      const spread = angle * radiusFraction;
      p.position.set(radius * x, radius * y, height);
      spawnDirection.set(Math.sin(spread) * x, Math.sin(spread) * y, Math.cos(spread));
    }
    p.position.multiply(layer.shapeScale).applyQuaternion(layer.shapeRotation).add(layer.shapeOffset);
    spawnDirection.applyQuaternion(layer.shapeRotation);
  }
  p.position.applyQuaternion(layer.quaternion).add(layer.offset);
  spawnDirection.applyQuaternion(layer.quaternion);
}

const center = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const forward = new THREE.Vector3();
const cameraRight = new THREE.Vector3();
const cameraUp = new THREE.Vector3();
const viewPosition = new THREE.Vector3();
const viewVelocity = new THREE.Vector3();
const totalVelocity = new THREE.Vector3();
const color = new THREE.Vector4();
const spin = new THREE.Quaternion();
const orientation = new THREE.Quaternion();
const farthestFirst = (a, b) => b.depth - a.depth;

export class UnityVfx {
  #loadingFinished = false;

  constructor(group, camera, random = Math.random) {
    this.random = random;
    this.camera = camera;
    this.live = [];
    this.spare = [];
    this.transparent = [];
    this.ready = loadAtlas().then(texture => {
      if (!texture || this.disposed || this.#loadingFinished) return false;
      this.light = new ParticleBatch(group, texture, true);
      this.smoke = new ParticleBatch(group, texture, false);
      this.aura = new ParticleBatch(group, texture, true, true);
      return true;
    });
  }

  get available() { return !!this.light; }

  finishLoading() {
    // Keep the fallback for this race if the shared atlas finishes after the loading screen closes.
    this.#loadingFinished = true;
  }

  warmup() {
    // Submit one zero-area, zero-alpha instance to upload the atlas and buffers.
    const batches = [this.light, this.smoke, this.aura];
    for (const batch of batches) {
      batch.count = 1;
      batch.flush();
    }
    return () => { for (const batch of batches) batch.flush(); };
  }

  createEmitter(name) {
    return {
      name, position: new THREE.Vector3(), previousPosition: new THREE.Vector3(),
      orientation: new THREE.Quaternion(), previousOrientation: new THREE.Quaternion(),
      axis: new THREE.Vector3(), generation: 0, initialized: false, emitting: false,
      scale: 1, tint: null, opacity: 1,
      layers: layersByEffect[name].map(layer => ({ layer, elapsed: 0, count: 0, fraction: 0, burst: 0 })),
    };
  }

  emit(emitter, dt, {
    position, axis, scale, active = true, trigger = false, density = 1,
    hue, opacity = 1, motion, ground, normal,
  }) {
    if (!this.available) return;
    const continuous = emitter.name !== 'burst';
    const starting = trigger || (continuous && active && !emitter.emitting);
    if (position) {
      emitter.previousPosition.copy(emitter.position);
      emitter.previousOrientation.copy(emitter.orientation);
      emitter.position.copy(position);
      emitter.axis.copy(axis);
      emitter.orientation.setFromUnitVectors(EXHAUST_AXIS, axis);
      const jump = dt > .15 || emitter.previousPosition.distanceToSquared(position) > 25;
      if (jump || !emitter.initialized) emitter.generation++;
      if (starting || jump || !emitter.initialized) {
        emitter.previousPosition.copy(position);
        emitter.previousOrientation.copy(emitter.orientation);
        if (motion && emitter.name === 'flame') emitter.previousPosition.addScaledVector(motion, -dt);
      }
      emitter.initialized = true;
      emitter.scale = scale;
      if (active || trigger) emitter.tint = SOURCE_COLORS[hue] ?? null;
      emitter.opacity = opacity;
    }

    if (starting) {
      emitter.emitting = true;
      for (const state of emitter.layers) {
        state.elapsed = 0;
        state.fraction = 0;
        state.burst = 0;
      }
    } else if (continuous && !active) {
      emitter.emitting = false;
    }
    if (!emitter.emitting) return;

    for (const state of emitter.layers) {
      const { layer, elapsed } = state;
      const end = elapsed + dt;
      const systemDuration = layer.duration;
      const rate = layer.rate * density;
      if (rate > 0) {
        const first = Math.min(dt, Math.max(0, layer.duration - elapsed));
        this.emitRate(emitter, state, first, 0, rate, dt, motion, ground, normal);
        if (continuous && end > systemDuration) {
          this.emitRate(emitter, state, end - systemDuration, systemDuration - elapsed, rate, dt, motion, ground, normal);
        }
      }
      while (state.burst < layer.bursts.length && layer.bursts[state.burst][0] <= end + 1e-9) {
        const [time, quantity] = layer.bursts[state.burst++];
        // A timed burst uses the current socket pose, including a burst at t=0.
        const fraction = time === 0 ? 1 : clamp((time - elapsed) / dt, 0, 1);
        for (let i = 0; i < quantity; i++) this.spawn(emitter, state, fraction, motion, ground, normal);
      }
      state.elapsed = continuous ? end % systemDuration : end;
    }
    if (!continuous && emitter.layers.every(state => state.burst === state.layer.bursts.length)) {
      emitter.emitting = false;
    }
  }

  emitRate(emitter, state, duration, offset, rate, dt, motion, ground, normal) {
    const total = state.fraction + duration * rate;
    const count = Math.floor(total + 1e-9);
    for (let i = 0; i < count; i++) {
      const time = offset + (i + 1 - state.fraction) / rate;
      this.spawn(emitter, state, clamp(time / dt, 0, 1), motion, ground, normal);
    }
    state.fraction = Math.max(0, total - count);
  }

  spawn(emitter, state, fraction, motion, ground, normal) {
    if (this.live.length >= CAPACITY || state.count >= state.layer.maxParticles) return;
    const random = this.random;
    const { layer } = state;
    const p = this.spare.pop() ?? newParticle();
    const t = state.elapsed / layer.duration;
    p.state = state;
    p.emitter = emitter;
    p.age = 0;
    p.life = evaluate(layer.life, t, random());
    p.sizeX = evaluate(layer.size, t, random());
    p.sizeY = layer.sizeYZ ? evaluate(layer.sizeYZ[0], t, random()) : p.sizeX;
    p.sizeZ = layer.sizeYZ ? evaluate(layer.sizeYZ[1], t, random()) : p.sizeX;
    p.angle = evaluate(layer.angle, t, random());
    p.sizeSeed = random();
    p.rotationSeed = random();
    p.frameSeed = random();
    p.frameStart = layer.sheet ? evaluate(layer.sheet[1], t, random()) : 0;
    const exhaust = emitter.name === 'flame' || emitter.name === 'burst';
    p.gravity = exhaust ? 0 : -9.81 * evaluate(layer.gravity, t, random());
    p.scale = emitter.scale;
    p.generation = emitter.generation;
    p.freeJet = emitter.name === 'flame' && !!motion;
    p.local = exhaust ? !p.freeJet : !layer.world && emitter.name !== 'smoke';
    p.tint = emitter.tint;
    p.opacity = emitter.opacity;

    placeParticle(p, layer, random);
    p.velocity.copy(spawnDirection).multiplyScalar(evaluate(layer.speed, t, random()));
    p.animatedVelocity.set(0, 0, 0);
    if (exhaust) {
      p.position.x = clamp(p.position.x, -0.12, 0.12);
      p.position.y = clamp(p.position.y, -0.12, 0.12);
      p.position.z = Math.max(0, p.position.z);
      const speed = p.velocity.length();
      if (p.freeJet) {
        // Preserve the prefab's horizontal cone. Slight variation in exit
        // speed breaks up the edge of the otherwise uniform glow layer.
        p.velocity.y = 0;
        p.velocity.z = speed * (.92 + .16 * p.sizeSeed);
      } else {
        // The ignition flash and reduced-motion flame stay on the nozzle.
        p.velocity.set(0, 0, emitter.name === 'flame' ? Math.min(speed, FLAME_DEPTH / p.life) : speed);
      }
    } else if (layer.velocity) {
      p.animatedVelocity.set(...layer.velocity.map(curve => evaluate(curve, t, random())))
        .applyQuaternion(layer.quaternion);
    }
    p.carry.set(0, 0, 0);
    if (!p.local) {
      spawnOrientation.copy(emitter.previousOrientation).slerp(emitter.orientation, fraction);
      spawnOrigin.copy(emitter.previousPosition).lerp(emitter.position, fraction);
      if (p.freeJet) spawnOrigin.y = 0; // Only XZ is in world space.
      p.position.multiplyScalar(p.scale).applyQuaternion(spawnOrientation).add(spawnOrigin);
      p.velocity.applyQuaternion(spawnOrientation);
      p.animatedVelocity.applyQuaternion(spawnOrientation);
      p.orientation.copy(spawnOrientation).multiply(layer.quaternion);
      if (p.freeJet) {
        p.carry.set(motion.x, 0, motion.z).multiplyScalar(.88);
        if (!layer.additive) {
          // The stock red smoke obscures the tail at high emission rates.
          p.life *= .62;
          p.opacity *= .36;
        }
      } else if (motion && emitter.name === 'smoke') {
        // Fresh tire smoke inherits a little speed along the road surface.
        p.carry.copy(motion).multiplyScalar(0.24);
        if (normal) p.carry.addScaledVector(normal, -p.carry.dot(normal));
        else p.carry.y = 0;
      }
    }
    if (normal) p.groundNormal.copy(normal);
    else p.groundNormal.set(0, 1, 0);
    p.ground = ground ? p.groundNormal.dot(ground) : -Infinity;
    p.featherGround = !!ground && emitter.name === 'smoke';
    p.stepFraction = 1 - fraction;
    state.count++;
    this.live.push(p);
  }

  update(dt) {
    if (!this.available) return;
    if (!this.live.length && !this.light.mesh.visible && !this.smoke.mesh.visible && !this.aura.mesh.visible) return;
    this.camera.updateWorldMatrix(true, false);
    const view = this.camera.matrixWorldInverse;
    cameraRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    cameraUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    this.transparent.length = 0;
    let count = 0;
    for (let i = 0; i < this.live.length; i++) {
      const p = this.live[i];
      const layer = p.state.layer;
      // Newly emitted particles advance only by the part of the frame after birth.
      const step = dt * p.stepFraction;
      p.stepFraction = 1;
      p.age += step;
      if (p.age >= p.life || ((p.local || p.freeJet) &&
          (!p.emitter.initialized || p.generation !== p.emitter.generation))) {
        p.state.count--;
        this.spare.push(p);
        continue;
      }
      this.live[count++] = p;
      if (step) this.advance(p, layer, step);
      this.project(p, view);
      if (p.depth <= 0) continue;
      if (layer.additive) this.draw(p, layer.mesh ? this.aura : this.light);
      else this.transparent.push(p);
    }
    this.live.length = count;
    this.transparent.sort(farthestFirst);
    for (const p of this.transparent) {
      this.project(p, view);
      this.draw(p, this.smoke);
    }
    this.light.flush();
    this.smoke.flush();
    this.aura.flush();
  }

  advance(p, layer, dt) {
    const t = p.age / p.life;
    p.velocity.y += p.gravity * dt;
    p.angle += evaluate(layer.angleSpeed, t, p.rotationSeed) * dt;
    if (p.freeJet) {
      const cap = layer.limit ? evaluate(layer.limit[0], t, p.sizeSeed) : Infinity;
      advanceFlame(p, dt, cap, layer.limit?.[1]);
      return;
    }
    // Local particles already get their emitter scale during projection.
    const distanceFactor = p.local ? dt : dt * p.scale;
    p.position.addScaledVector(p.velocity, distanceFactor).addScaledVector(p.animatedVelocity, distanceFactor)
      .addScaledVector(p.carry, dt);
    if (layer.limit && p.emitter.name !== 'flame') {
      const cap = evaluate(layer.limit[0], t, p.sizeSeed);
      const speed = p.velocity.length();
      if (speed > cap) {
        const decay = (1 - layer.limit[1]) ** (dt * 60);
        p.velocity.multiplyScalar((cap + (speed - cap) * decay) / speed);
      }
    }
    if (layer.collision && p.ground > -Infinity) {
      const clearance = p.groundNormal.dot(p.position) - p.ground;
      const normalSpeed = p.groundNormal.dot(p.velocity);
      if (clearance < 0 && normalSpeed < 0) {
        const [damping, bounce, loss] = layer.collision;
        p.position.addScaledVector(p.groundNormal, -clearance);
        p.velocity.addScaledVector(p.groundNormal, -normalSpeed * (1 + bounce)).multiplyScalar(1 - damping);
        p.age += loss * p.life;
      }
    }
  }

  project(p, view) {
    if (p.freeJet) {
      if (!sampleFlame(center, p.position, p.age, p.emitter.position, p.emitter.axis)) {
        p.depth = -1;
        return;
      }
    } else {
      center.copy(p.position);
      if (p.local) center.multiplyScalar(p.scale).applyQuaternion(p.emitter.orientation).add(p.emitter.position);
    }
    viewPosition.copy(center).applyMatrix4(view);
    p.depth = -viewPosition.z;
  }

  draw(p, batch) {
    const layer = p.state.layer;
    const t = clamp(p.age / p.life, 0, 1);
    colorAt(layer, t, p.tint, p.opacity, color);
    if (color.w < 0.002) return;
    let taper = 1;
    if (p.emitter.name === 'flame') taper = p.freeJet ? 1.38 - .76 * t : 1.46 - 1.27 * t;
    const size = Math.max(0, evaluate(layer.sizeOverLife, t, p.sizeSeed)) * p.scale * taper;
    if (!size) return;
    let width = p.sizeX * size;
    let height = p.sizeY * size;
    let angle = p.angle;
    forward.set(0, 0, 0);
    if (layer.renderMode === 4) {
      orientation.copy(p.local ? p.emitter.orientation : p.orientation);
      if (p.local) orientation.multiply(layer.quaternion);
      orientation.multiply(spin.setFromAxisAngle(EXHAUST_AXIS, angle));
      right.set(width, 0, 0).applyQuaternion(orientation);
      up.set(0, height, 0).applyQuaternion(orientation);
      if (layer.mesh) forward.set(0, 0, p.sizeZ * size).applyQuaternion(orientation);
    } else {
      if (layer.renderMode === 1) {
        totalVelocity.copy(p.velocity).add(p.animatedVelocity);
        if (p.local) totalVelocity.applyQuaternion(p.emitter.orientation);
        // Perspective-projected velocity determines the streak's screen direction.
        const view = this.camera.matrixWorldInverse;
        viewVelocity.copy(totalVelocity).transformDirection(view);
        angle = Math.atan2(viewVelocity.y * p.depth + viewPosition.y * viewVelocity.z,
          viewVelocity.x * p.depth + viewPosition.x * viewVelocity.z);
        width = width * layer.lengthScale + totalVelocity.length() * p.scale * layer.velocityScale;
      }
      const maxWorld = layer.maxSize * 2 * p.depth / this.camera.projectionMatrix.elements[5];
      const fit = Math.min(1, maxWorld / Math.max(width, height));
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      right.copy(cameraRight).multiplyScalar(cos).addScaledVector(cameraUp, sin).multiplyScalar(width * fit);
      up.copy(cameraUp).multiplyScalar(cos).addScaledVector(cameraRight, -sin).multiplyScalar(height * fit);
    }
    let tile = 0;
    if (layer.sheet) {
      const [frames, , cycles] = layer.sheet;
      const index = (p.frameStart + evaluate(frames, t, p.frameSeed) * cycles) * layer.frames.length;
      tile = Math.floor(index) % layer.frames.length;
    }
    batch.append(center, right, up, forward, color, layer.frames[tile], p);
  }

  clear() {
    for (const p of this.live) {
      p.state.count--;
      this.spare.push(p);
    }
    this.live.length = 0;
    this.transparent.length = 0;
    this.light?.flush();
    this.smoke?.flush();
    this.aura?.flush();
  }

  dispose() {
    this.disposed = true;
    this.clear();
    this.light?.dispose();
    this.smoke?.dispose();
    this.aura?.dispose();
  }
}
