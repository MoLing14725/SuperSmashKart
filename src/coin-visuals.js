import * as THREE from 'three';
import { bus } from './events.js';
import { RACE } from './config.js';
import { RACE_RULES } from './race-rules.js';

const TAU = 2 * Math.PI;
const UP = new THREE.Vector3(0, 1, 0);
const SEGMENTS = 24;

// Both sides have the same raised lightning stamp. The edge and the inset
// are geometry, so the silhouette remains legible while the coin turns.
function coinGeometry() {
  const xyz = [], rgb = [], indices = [];
  const color = new THREE.Color();
  function vertex(x, y, z, hex) {
    xyz.push(x, y, z);
    color.setHex(hex);
    rgb.push(color.r, color.g, color.b);
    return xyz.length / 3 - 1;
  }
  const stamp = [[.07,.69],[-.46,-.09],[-.09,-.09],[-.27,-.69],
    [.48,.13],[.12,.13],[.36,.69]].map(([x,y]) => new THREE.Vector2(x,y));
  const faces = THREE.ShapeUtils.triangulateShape(stamp, []);
  const profile = [
    [0,.131], [.72,.131,0xffb616], [.78,.19,0xcf6903],
    [.89,.19,0xffed6c], [.96,.155,0xffce14], [1,.098,0xf99505], [1,0,0xba5505],
  ];
  for (const side of [-1, 1]) {
    for (let j = 1; j < profile.length; j++) {
      const [r0,z0] = profile[j-1], [r,z,hex] = profile[j];
      const first = xyz.length / 3;
      for (let i = 0; i < SEGMENTS; i++) {
        const angle = i * TAU / SEGMENTS, x = side * Math.cos(angle), y = Math.sin(angle);
        const a = vertex(x * r0, y * r0, side * z0, hex);
        const b = vertex(x * r, y * r, side * z, hex);
        const next = first + ((i + 1) % SEGMENTS) * 2;
        indices.push(a, b, next + 1);
        if (r0) indices.push(a, next + 1, next);
      }
    }
    for (const [depth, offset, size, hex] of [[.137,-.055,1.09,0xc56406],[.156,0,1,0xfffbd9]]) {
      const layer = stamp.map(p => vertex(side*p.x*size,p.y*size+offset,side*depth,hex));
      for (const [a,b,c] of faces) indices.push(layer[a],layer[b],layer[c]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function coinMaterial() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    vertexShader: `
      varying vec3 tint;
      varying float stripe;
      void main() {
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        tint = color * (.84 + .26 * n.y + .13 * position.y + .16 * n.z);
        stripe = position.x + .38 * position.y + 1.9 * n.x;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float stripe;
      void main() {
        float gloss = 1. - smoothstep(.015, .24, abs(stripe));
        gl_FragColor = vec4(tint + gloss * vec3(.5,.42,.23), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// The instance color encodes per-kart animation parameters for the two
// translucent batches. No material changes are needed during a race.
function effectMaterial(fragment) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 param;
      varying vec3 local;
      varying float facing;
      void main() {
        param = instanceColor;
        local = position;
        vec4 eye = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        facing = dot(n, normalize(-eye.xyz));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 param;
      varying vec3 local;
      varying float facing;
      void main() {
        ${fragment}
        #include <colorspace_fragment>
      }`,
  });
}

const shieldShader = `
  float edge = pow(1. - abs(facing), 2.7);
  float arc = 1. - smoothstep(.005,.04,abs(local.y - .34 * sin(param.x)));
  float shine = smoothstep(.935, .98, dot(local,vec3(-.54,.8,.26)));
  vec3 tint = mix(vec3(.015,.45,1.),vec3(.78,1.,1.),edge + .7 * shine);
  gl_FragColor = vec4(tint, param.y * (.085 + .85 * edge + .26 * arc + .42 * shine));
`;

const ringShader = `
  float r = length(local.xz);
  float band = 1. - smoothstep(.012,.049,abs(r-.95));
  float inner = 1. - smoothstep(.0,.022,abs(r-.81));
  if (param.z > .5) {
    float a = atan(local.z,local.x) * .63662;
    float dash = smoothstep(.08,.86,fract(a - param.x));
    float echo = smoothstep(.18,.75,fract(a + param.x));
    vec3 tint = mix(vec3(1.,.06,.11),vec3(1.,.65,.52),band * dash * dash);
    gl_FragColor = vec4(mix(tint,vec3(.45,.93,1.),inner),param.y * (band * dash + inner * echo * .82));
  } else {
    vec3 tint = mix(vec3(.35,.04,1.),vec3(1.,.56,.97),band);
    tint = mix(tint,vec3(1.,.93,.98),inner);
    gl_FragColor = vec4(tint,param.y * (band + inner * .74 + .29 * smoothstep(.72,.95,r)));
  }
`;

function pool(size, init) {
  const slots = Array.from({ length: size }, () => ({ life: 0, origin: new THREE.Vector3(), ...init() }));
  let cursor = 0;
  return {
    slots,
    take(position, duration) {
      const slot = slots[cursor++ % size];
      slot.origin.copy(position);
      slot.life = slot.duration = duration;
      return slot;
    },
  };
}

export function createCoinVisuals(scene, positions, roadFrame) {
  const batches = [];
  const obj = new THREE.Object3D(), param = new THREE.Color();
  function batch(name, geometry, material, capacity, colored = false) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (colored) {
      mesh.setColorAt(0, param);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    mesh.count = 0;
    mesh.visible = false;
    batches.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  const attracted = pool(RACE.racers * RACE_RULES.coinLoss, () => ({ target: null }));
  const sparks = pool(RACE.racers * 12, () => ({ velocity: new THREE.Vector3(), color: new THREE.Color() }));
  const waves = pool(RACE.racers, () => ({ normal: new THREE.Vector3() }));
  const coins = batch('Lightning coins', coinGeometry(), coinMaterial(), positions.length + RACE_RULES.dropLimit + attracted.slots.length);
  const shields = batch('Shield bubbles', new THREE.SphereGeometry(1, 24, 14), effectMaterial(shieldShader), RACE.racers, true);
  const rings = batch('Magnet and pulse rings', new THREE.RingGeometry(.72, 1, 64).rotateX(-Math.PI/2),
    effectMaterial(ringShader), RACE.racers * 2, true);
  const star = new THREE.Shape();
  star.moveTo(0,1);
  star.lineTo(.19,.19); star.lineTo(.83,0); star.lineTo(.19,-.19);
  star.lineTo(0,-1); star.lineTo(-.19,-.19); star.lineTo(-.83,0); star.lineTo(-.19,.19);
  star.closePath();
  const glints = batch('Pickup glints', new THREE.ShapeGeometry(star),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    sparks.slots.length, true);

  function add(mesh, color) {
    obj.updateMatrix();
    const bank = roadFrame?.at(obj.position);
    if (bank) obj.matrix.premultiply(bank);
    if (color) mesh.setColorAt(mesh.count, color);
    mesh.setMatrixAt(mesh.count++, obj.matrix);
  }
  function burst(kart, tint = 0xffbd15) {
    for (let i = 0; i < 10; i++) {
      const s = sparks.take(kart.position, .28 + .14 * Math.random());
      const a = i * TAU / 10;
      s.origin.y += .85 + (kart.hopY || 0);
      s.velocity.set(Math.cos(a)*4, 1 + Math.random()*6, Math.sin(a)*4);
      if (kart.velocity) s.velocity.addScaledVector(kart.velocity, .73);
      s.color.setHex(i % 3 === 0 ? 0xffffff : tint);
    }
  }
  const off = [
    bus.on('coin:pickup', ({ kart, position }) => {
      if (kart.magnetTimer > 0 && position && kart.position.distanceToSquared(position) > RACE_RULES.coinRadius ** 2) {
        attracted.take(position, .15).target = kart;
      } else burst(kart);
    }),
    bus.on('shield:block', ({ kart }) => burst(kart, 0x48ddff)),
    bus.on('item:use', ({ kart, item }) => {
      if (item === 'pulse') {
        waves.take(kart.position, .46).normal.copy(kart.groundNormal || UP);
        burst(kart, 0xfa80ff);
      }
      if (item === 'shield') burst(kart, 0x48ddff);
      if (item === 'magnet') burst(kart, 0xff4362);
    }),
  ];

  // Instanced draws with count=0 never reach the driver. Submit one clipped
  // instance of each material during loading, without emitting gameplay events.
  function warmup() {
    const clipped = new THREE.Matrix4().makeTranslation(0, -100000, 0);
    for (const mesh of batches) {
      mesh.setMatrixAt(0, clipped);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.count = 1;
      mesh.visible = true;
    }
    return () => {
      for (const mesh of batches) {
        mesh.count = 0;
        mesh.visible = false;
      }
    };
  }

  function update(dt, time, karts, ready, elapsedMs, camera, landings, closed, stage) {
    for (const mesh of batches) mesh.count = 0;
    const eye = camera.position;
    for (let i = 0; i < positions.length; i++) {
      const ageMs = elapsedMs - (ready[i] || 0);
      if (ageMs < 0 || closed[i][stage]) continue;
      const pos = positions[i], distSq = eye.distanceToSquared(pos);
      if (distSq > 145*145) continue;
      const phase = time * 2.9 + i * .54;
      obj.position.copy(pos);
      obj.position.y += .095 * Math.sin(phase);
      obj.rotation.set(.075,phase,.05);
      const spawn = ready[i] > 0 ? Math.min(1, .1 + ageMs/165) : 1;
      obj.scale.setScalar(.56 * spawn * Math.min(1, (145*145-distSq)/5200));
      add(coins);
    }
    for (const d of landings.values()) {
      const age = Math.max(0, elapsedMs - d.born);
      const left = RACE_RULES.dropLifeMs - age;
      if (left <= 0 || eye.distanceToSquared(d.position) > 145*145) continue;
      const t = Math.min(1, age / RACE_RULES.dropLandMs);
      obj.position.lerpVectors(d.origin, d.position, t);
      obj.position.y += 6.8 * t * (1 - t) + .1 * Math.sin((age - RACE_RULES.dropLandMs) * .007) * t;
      obj.rotation.set(.075 + (1 - t) * Math.PI * 2, time * 3.5 + d.position.x, .05);
      const blink = left < 1000 ? .8 + .2 * Math.cos(left * .032) : 1;
      obj.scale.setScalar(.51 * blink * Math.min(1, left / 170));
      add(coins);
    }
    for (const d of attracted.slots) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        if (eye.distanceToSquared(d.origin) <= 90*90) burst(d.target);
        d.target = null;
        continue;
      }
      if (eye.distanceToSquared(d.origin) > 90*90) continue;
      const t = 1 - d.life/d.duration;
      obj.position.lerpVectors(d.origin, d.target.position, t);
      obj.position.y += t * (1 + (d.target.hopY || 0)) + Math.sin(t*Math.PI)*.65;
      obj.rotation.set(t*3,time*12,0);
      obj.scale.setScalar(.44 * Math.min(1,(1-t)*4));
      add(coins);
    }
    for (const kart of karts) {
      if (!(kart.shieldTimer > 0 || kart.magnetTimer > 0) || eye.distanceToSquared(kart.position) > 95*95) continue;
      obj.position.copy(kart.position);
      obj.position.y += (kart.hopY || 0) + .85;
      obj.quaternion.setFromUnitVectors(UP, kart.groundNormal || UP);
      if (kart.shieldTimer > 0) {
        obj.scale.setScalar(1.77);
        add(shields, param.setRGB(time * 3, Math.min(1,kart.shieldTimer*3),0));
      }
      if (kart.magnetTimer > 0) {
        obj.position.y -= .45;
        obj.scale.setScalar(1.85 + Math.sin(time*7)*.1);
        add(rings, param.setRGB(time * 1.8, Math.min(1,kart.magnetTimer*3),1));
      }
    }
    for (const w of waves.slots) {
      if (w.life <= 0) continue;
      w.life -= dt;
      if (w.life <= 0 || eye.distanceToSquared(w.origin) > 110*110) continue;
      const t = 1 - w.life/w.duration;
      obj.position.copy(w.origin).addScaledVector(w.normal, .32);
      obj.quaternion.setFromUnitVectors(UP,w.normal);
      obj.scale.setScalar(1 + (RACE_RULES.pulseRadius - 1) * t * (2-t));
      add(rings, param.setRGB(0, Math.min(1, (1-t)*3),0));
    }
    for (const s of sparks.slots) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0 || eye.distanceToSquared(s.origin) > 75*75) continue;
      const t = s.duration - s.life;
      obj.position.copy(s.origin).addScaledVector(s.velocity,t);
      obj.position.y -= 6*t*t;
      obj.quaternion.copy(camera.quaternion);
      obj.rotateZ(t*4);
      obj.scale.setScalar(.29 * Math.sin(Math.PI * t / s.duration));
      add(glints, s.color);
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  function dispose() {
    for (const unsubscribe of off) unsubscribe();
    for (const mesh of batches) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  return { warmup, update, dispose };
}
