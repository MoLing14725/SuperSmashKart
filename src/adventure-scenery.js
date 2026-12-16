// Floating airfield and sunken reef. All decoration is generated once from the
// physical centreline and kept outside both walls, including on the hairpins.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURSE_ZONES } from './race-rules.js';
import { satin } from './satin.js';

const { PI, cos, sin } = Math;
const TAU = 2 * PI;
const ivory = 0xfff6eb, gold = 0xffbf47, coral = 0xff3d68, blue = 0x357ff2;
const navy = 0x343c73, copper = 0xd77552, mint = 0x28d3bf;
const inFlight = t => COURSE_ZONES.glides.some(([a, b]) => t >= a && t <= b);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { makeWorkshop, skyPuffs, sceneryLayout, ball, rod };
// Stagger the latitude rings so the silhouette has more edges without
// tessellating it further. Only the exposed cap is needed for buried bushes.
function ball(x, y, z, n = 10, cap = false) {
  const rows = cap ? 4 : Math.max(4, Math.round(n * .46));
  const g = new THREE.SphereGeometry(1, n, rows, 0, TAU, 0, cap ? PI * .64 : PI);
  const pos = g.attributes.position, normal = g.attributes.normal;
  for (let row = 1; row <= rows; row++) {
    const a = -row * PI / n;
    const c = cos(a), s = sin(a);
    for (let i = row * (n + 1); i < (row + 1) * (n + 1); i++) {
      const u = c * pos.getX(i) + s * pos.getZ(i);
      const v = c * pos.getZ(i) - s * pos.getX(i);
      pos.setXYZ(i, u, pos.getY(i), v);
      normal.setXYZ(i, u, pos.getY(i), v);
    }
  }
  return g.scale(x, y, z);
}
const bar = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const drum = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const hoop = (r, w, arc = TAU) => new THREE.TorusGeometry(r, w, 6, arc === TAU ? 20 : 12, arc);
const lathe = (path, n = 16) => new THREE.LatheGeometry(path.map(([r, h]) => new THREE.Vector2(r, h)), n);
const rod = (r, a, b) => {
  const delta = b.clone().sub(a);
  const g = drum(r, r, delta.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), delta.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
};

// Each model has one indexed geometry. Its paint and occlusion are baked into
// vertices so different parts and moving assemblies can share one material.
function assemble(build) {
  const parts = [], tint = new THREE.Color();
  function part(g, color, x = 0, y = 0, z = 0, base = 1) {
    g.deleteAttribute('uv');
    const p = g.attributes.position;
    if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
    const data = new Float32Array(p.count * 3);
    const col = new THREE.Color(color);
    if (base !== 1) g.computeBoundingBox();
    const bounds = g.boundingBox;
    for (let i = 0; i < p.count; i++) {
      const light = base === 1 ? 1 : base + (1 - base) * (p.getY(i) - bounds.min.y) / (bounds.max.y - bounds.min.y || 1);
      tint.copy(col).multiplyScalar(light);
      if (base < 1) {
        // A cool bounce below, and a warm highlight on upward-facing caps.
        // Bake these broad gradients once for all instances.
        const bounce = 1 - light;
        const top = Math.max(0, g.attributes.normal.getY(i));
        const shine = top ** 6 * .105;
        tint.r += .085 * bounce + shine;
        tint.g += .092 * bounce + .91 * shine;
        tint.b += .245 * bounce + .82 * shine;
      }
      tint.toArray(data, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(data, 3));
    parts.push(g.translate(x, y, z));
  }
  build(part);
  const combined = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return combined;
}

function makeWorkshop(root, keep) {
  const paint = keep(satin({ vertexColors: true, side: THREE.DoubleSide }));
  const unlit = keep(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const jobs = [], animations = [];
  const transform = new THREE.Object3D();
  const cloud = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  function model(name, build, { shadow = false, flat = false, animate, vapor = false, water } = {}) {
    const copies = [];
    jobs.push(() => {
      if (!copies.length) return;
      const geometry = keep(water?.geometry ?? assemble(build));
      const material = water ? keep(water.material) : vapor ? cloud : flat ? unlit : paint;
      const mesh = new THREE.InstancedMesh(geometry, material, copies.length);
      mesh.name = name;
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      // Compact each batch to the current view. This also keeps the complete
      // bank of windmills and distant sea stacks out of the shadow pass.
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const bounds = geometry.boundingSphere;
      const radius = bounds.radius + bounds.center.length();
      const sync = (time, eye) => {
        if (water) water.uniforms.clock.value = time;
        let count = 0;
        for (let i = 0; i < copies.length; i++) {
          const item = copies[i];
          if (eye) {
            sphere.center.set(item.x, item.y, item.z);
            sphere.radius = radius * item.scale + (animate ? 12 : 0);
            const nearShadow = shadow && sphere.center.distanceToSquared(eye) < (118 + sphere.radius) ** 2;
            if (!nearShadow && !frustum.intersectsSphere(sphere)) continue;
          }
          transform.position.set(item.x, item.y, item.z);
          transform.rotation.set(0, item.heading, 0, 'YXZ');
          transform.scale.setScalar(item.scale);
          if (animate) animate(transform, item, time);
          transform.updateMatrix();
          mesh.setMatrixAt(count++, transform.matrix);
        }
        mesh.count = count;
        mesh.visible = count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      };
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      animations.push(sync);
      sync(0);
      mesh.computeBoundingSphere();
      if (animate) mesh.boundingSphere.radius += 16;
      root.add(mesh);
    });
    return (x, y, z, heading = 0, scale = 1, phase = 0) => copies.push({ x, y, z, heading, scale, phase });
  }
  return { model, finish() {
    for (const job of jobs) job();
    return (time, camera) => {
      if (camera) frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const update of animations) update(time, camera?.position);
    };
  } };
}

function buildSky(root, keep, airfield, time, immersion) {
  const uniforms = {
    top: { value: new THREE.Color(airfield ? 0x3183e9 : 0x177ae4) },
    horizon: { value: new THREE.Color(airfield ? 0xffe0ba : 0xc0f8ff) },
    sun: { value: V(0.6, 0.74, -0.23).normalize() },
    immersion, time,
  };
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 32, 16)), keep(new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 top, horizon, sun;
      uniform float immersion;
      void main(){
        vec3 d = normalize(ray);
        float altitude = 1.0 - exp(-max(d.y, 0.0) * 5.1);
        float shine = max(dot(d, sun), 0.);
        vec3 day = mix(horizon, top, altitude);
        day.gb += vec2(.24,.35) * altitude * (1. - altitude);
        day += vec3(1.,.76,.44) * (.15 * pow(shine, 7.) + .53 * pow(shine, 61.) + 2. * smoothstep(.998,.999,shine));
        day = mix(day, vec3(.53,.78,1.), smoothstep(.04,.46,-d.y));
        vec3 deep = mix(vec3(.015,.22,.47), vec3(.08,.81,.79), smoothstep(-.24,.53,d.y));
        gl_FragColor = vec4(mix(day,deep,immersion),1.);
        #include <colorspace_fragment>
      }`,
  })));
  dome.frustumCulled = false;
  dome.name = 'adventure-sky';
  dome.renderOrder = -1000;
  root.add(dome);
  return uniforms;
}

function skyPuffs(model, L, random, airfield) {
  const puff = model('cotton-clouds', part => {
    const pieces = [[-6, 0, 0, 3], [-2, 1.4, 0, 4.4], [2.2, 0.7, 0, 3.8], [6, 0, 0, 2.5],
      [1, 0, 2.8, 2.6], [-4, 0, 2.6, 2.1], [10, 0, .2, 1.15]];
    for (const [x, y, z, size] of pieces) {
      const shape = ball(size * 1.41, size * .82, size, 10);
      const pos = shape.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const height = y + pos.getY(i);
        pos.setY(i, height < 0 ? height * 0.55 : height);
      }
      part(shape, 0xfffaff, x, 0, z, .69);
    }
  }, { vapor: true });
  const { minX, maxX, minZ, maxZ } = L.bounds;
  const x = (minX + maxX) / 2, z = (minZ + maxZ) / 2;
  for (let k = 0; k < 72; k++) {
    const a = k * 2.4, r = 150 + random() * 540;
    puff(x + r * cos(a), 64 + random() * 77, z + r * sin(a), -a - PI / 2, 2.4 + 4.3 * random());
  }
  if (airfield) {
    for (let i = 0; i < L.N; i += Math.round(33 / L.ds)) {
      const side = random() > 0.5 ? 1 : -1;
      const offset = side * (26 + random() * 88);
      puff(L.px[i] + L.rx[i] * offset, -55 - random() * 30, L.pz[i] + L.rz[i] * offset, i, 4 + random() * 4);
    }
  }
}

// Positional checks include the entire circuit, not just the sampled segment.
function sceneryLayout(L) {
  function outside(x, z, radius) {
    const { i, d2 } = L.nearest(x, z, radius < 50);
    if (i < 0) return true;
    return d2 > (Math.max(L.wallL[i], L.wallR[i]) + radius + 0.8) ** 2;
  }
  function edges(spacing, callback) {
    const steps = Math.max(1, Math.round(L.length / spacing));
    for (let k = 0; k < steps; k++) {
      const i = Math.round(L.N * k / steps);
      for (const side of [-1, 1]) {
        const wall = side > 0 ? L.wallR[i] : L.wallL[i];
        const at = (d, r, place) => {
          const offset = (d + wall) * side;
          const x = L.px[i] + L.rx[i] * offset, z = L.pz[i] + L.rz[i] * offset;
          if (outside(x, z, r)) place(x, L.py[i], z, L.head[i]);
        };
        callback(at, side, i, k);
      }
    }
  }
  return { edges, outside };
}

function markers(model, L, edges, airfield) {
  const marker = model('bend-boards', part => {
    part(drum(.15, .27, 5, 6), navy, 0, 0.5);
    part(bar(5.7, 2.65, .22), airfield ? ivory : mint, 0, 3.35);
    part(bar(5.45, 2.42, .26), navy, 0, 3.35);
    for (const x of [-1.56, 0, 1.56]) {
      for (const side of [-1, 1]) {
        part(bar(.61, 1.35, .3).rotateZ(side * .65), 0xffdd52, x, 3.35 + side * .46);
      }
    }
  }, { flat: true });
  edges(20, (at, side, i) => {
    const t = i / L.N;
    if (side * L.kS[i] < 1 / 106) return;
    if (airfield ? inFlight(t) : Math.abs(L.py[i]) < .3) return;
    at(4.25, 2.85, (x, y, z, heading) => marker(x, y, z, heading + (side < 0 ? PI : 0)));
  });
}


// The airfield uses a shared ivory-and-brass design for propellers, towers
// and mooring platforms. Fixed island bases keep clear of the flight lanes.
function floatingRock(part) {
  part(lathe([[0,-16],[4,-15],[7,-12],[10.7,-9],[12.4,-6],[13,-3],[12.5,-1]], 18), 0xd88069, 0, 0, 0, .62);
  part(lathe([[12.2,-6.4],[12.9,-6.2],[13.1,-5.5],[12.7,-5.2]], 18), 0xffc680, 0, 0, 0, .77);
  part(ball(14.2, 3.3, 14.2, 16), 0x9bdd57, 0, -1.3, 0, .57);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    const x = cos(a) * 10.7, z = sin(a) * 10.7;
    part(ball(3.3, 2.48 + (i % 2) * 1.2, 3.26, 9, true), i % 2 ? 0xb4e053 : 0x43ce93, x, .25, z, .62);
    if (i % 4 === 0) part(ball(1.32, 3.51, 1.32, 8), 0x2cbfad, x * 1.21, -2.9, z * 1.21, .63);
  }
}

function cottage(part, x, z, roof, h) {
  part(drum(1.7, 2.3, h, 10), ivory, x, 1.4 + h / 2, z, .68);
  part(lathe([[2.55, 0], [2.67, .58], [2.31, 1.32], [.9, 2.83], [0, 3.1]], 12), roof, x, 1.25 + h, z, .77);
  part(drum(2.66, 2.63, .28), gold, x, h + 1.49, z);
  for (let j = 0; j < 6; j++) {
    const a = j * TAU / 6;
    part(bar(.7, 1.4, .35).rotateY(a), navy, x + sin(a) * 1.95, .7 + h * .7, z + cos(a) * 1.95);
  }
}

function rotor(part) {
  part(drum(1.17, 1.17, 1.6).rotateX(PI / 2), copper);
  part(ball(1.14, 1.14, .8), gold, 0, 0, 1);
  for (let k = 0; k < 4; k++) {
    const a = k * PI / 2;
    const blade = (g, color, x, y, z) => part(g.rotateY(-.16).translate(x, y, z).rotateZ(a), color);
    blade(bar(.32, 11.7, .38), copper, 0, 6.3, 0);
    blade(bar(2.37, 7.65, .28), ivory, -.99, 7.5, 0);
    blade(bar(2.45, 1.36, .32), coral, -.99, 10.68, 0);
    blade(bar(2.44, .35, .32), coral, -.99, 9.27, 0);
    for (const y of [4, 6.6, 11.35]) blade(bar(2.76, .24, .56), gold, -1, y, 0);
  }
}

function zeppelin(part, primary) {
  // Longitudinal gores meet at nose and tail, with a gold belt around the airship.
  for (let i = 0; i < 12; i++) {
    const gore = new THREE.SphereGeometry(1, 3, 12, i * PI / 6, PI / 6)
      .scale(6.95, 15.3, 6.95).rotateZ(PI / 2);
    part(gore, i % 2 ? ivory : primary, 0, 0, 0, .69);
  }
  for (const side of [-1, 1]) {
    part(drum(6.19, 6.19, .68, 24).rotateZ(PI / 2), copper, side * 7.7);
    part(drum(6.23, 6.23, .35, 24).rotateZ(PI / 2), gold, side * 7.7);
    part(rod(.13, V(side * 6.9, -5.5, 0), V(side * 3.4, -8.8, 0)), navy);
    part(bar(5.8, .35, 5.2).rotateX(side * .16), primary, -12.85, 0, side * 4.9);
    part(bar(.89, .45, 5.25).rotateX(side * .16), ivory, -14.2, 0, side * 4.9);
  }
  part(ball(2.1, 2.3, 2.3), gold, 14, 0, 0);
  part(ball(3.6, 4.55, .55), coral, -12.8, 2.8);
  part(bar(5, .95, .9), ivory, -13, 5.2);
  part(ball(4.6, 1.7, 2.15), copper, 0, -9.4, 0);
  part(bar(7.5, 1.85, 3.25), navy, 0, -8.46);
  part(bar(7.89, .46, 3.65), gold, 0, -7.52);
  for (let j = -2; j <= 2; j++) part(bar(.95, .95, 3.28), 0x69e8ef, j * 1.39, -8.4);
  for (const side of [-1, 1]) {
    part(drum(3, 3, .44, 20).rotateX(PI / 2), navy, 0, 0, side * 6.8);
    part(hoop(2.92, .27), gold, 0, 0, side * 7.04);
    for (const s of [-1, 1]) {
      part(ball(2.15, .44, .18).rotateZ(.67 * s), ivory, -.9 * s, .17, side * 7.28);
    }
  }
}

function airHarbor(model, L, edges, outside, random) {
  const mill = model('windmill-isles', part => {
    floatingRock(part);
    part(drum(3.6, 5.7, 17, 16), ivory, 0, 9.55, 0, .72);
    for (const [y, r] of [[3.8, 5.55], [12, 4.59], [17.8, 4.2]]) {
      part(drum(r, r, .7, 16), copper, 0, y);
      part(drum(r + .1, r + .1, .24, 16), gold, 0, y + .31);
    }
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10;
      part(bar(1.43, 2.8, .48).rotateY(a), 0x319fca, sin(a) * 4.94, 7.89, cos(a) * 4.94);
    }
    part(ball(4.57, 4.84, 4.57, 16), coral, 0, 18.5);
    part(ball(.89, 1.1, .89), gold, 0, 23.35);
    part(drum(.46, .53, 6.5, 8).rotateX(PI / 2), copper, 0, 17.5, 3.25);
    cottage(part, -7, 3, 0x20c5c1, 6.7);
    cottage(part, 4, -8, coral, 5.3);
  }, { shadow: true });
  const sails = model('turning-sails', rotor, {
    animate(o, item, time) { o.rotation.z = item.phase + time * .64; },
  });
  const tower = model('control-towers', part => {
    floatingRock(part);
    part(drum(3.1, 4.9, 19, 14), ivory, 0, 10.3, 0, .68);
    for (let i = 0; i < 3; i++) part(drum(4.36 - .46 * i, 4.61 - .46 * i, 2.5), coral, 0, 6.9 + i * 4.8);
    part(drum(7.36, 3.2, 3.2, 16), navy, 0, 20.2);
    part(drum(7.7, 7.7, .9, 16), gold, 0, 21.9);
    part(drum(6.76, 5.65, 4.8, 16), 0x35c2e4, 0, 24.45, 0, .62);
    for (let j = 0; j < 16; j++) {
      const a = j * TAU / 16;
      part(bar(.29, 5.38, .39).rotateX(.217).rotateY(a), ivory, 6.2 * sin(a), 24.5, 6.2 * cos(a));
    }
    part(drum(7.97, 7.93, .87, 16), ivory, 0, 26.9);
    part(ball(7.89, 1.9, 7.89, 16), mint, 0, 27.3);
    part(drum(.13, .41, 5.36, 8), navy, 0, 31.37);
    part(ball(.83, .83, .83), coral, 0, 34.1);
    for (const s of [-1, 1]) cottage(part, s * 6.89, 0, s > 0 ? mint : coral, 7.6);
  }, { shadow: true });
  const hamlet = model('sky-villages', part => {
    floatingRock(part);
    cottage(part, -4, -3, coral, 11);
    cottage(part, 0, 5, 0x23b8be, 8);
    cottage(part, 5, 1, gold, 5.1);
    for (let i = 0; i < 5; i++) {
      const x = 8.9 * sin(i * 1.25), z = 8.9 * cos(i * 1.25);
      part(drum(.4, .6, 5, 7), copper, x, 2, z);
      part(ball(2.15, 3.36, 2.15, 9), i % 2 ? 0x31d3a5 : 0xb0e459, x, 5 + i % 3, z, .61);
    }
  });
  const blimps = [gold, 0x28bdca, coral].map(color => model('air-ferries', p => zeppelin(p, color), {
    animate(o, item, time) {
      o.position.y += sin(time * .63 + item.phase) * 1.68;
      o.rotation.z = cos(time * .51 + item.phase) * .055;
    },
  }));
  const windsock = model('wind-cones', part => {
    part(drum(.11, .23, 7.6, 7), navy, 0, 2.5);
    part(ball(.3, .3, .3), gold, 0, 6.36);
    part(hoop(.91, .099).rotateY(PI / 2), gold, .78, 6);
    for (let i = 0; i < 5; i++) {
      part(drum(.91 - i * .113, .8 - i * .113, 1.05, 12).rotateZ(1.43), i % 2 ? ivory : coral, 1.27 + i, 5.93 - i * .135);
    }
    part(drum(.65, .93, 2.8, 8), copper, 0, -.8);
  });
  const dock = model('landing-piers', part => {
    part(drum(1.04, .57, 7, 8), navy, 0, -2.85);
    part(drum(1.22, 1.16, .97, 8), gold, 0, .72);
    part(drum(.91, .88, .41, 8), ivory, 0, 1.38);
    part(ball(.69, 1.04, .69), 0x28deda, 0, 1.37);
    part(rod(.43, V(0, -4.6, 0), V(2.4, -.63, 0)), copper);
  });
  edges(15, (at, side, i, k) => {
    const t = i / L.N;
    if (inFlight(t)) return;
    at(2.3, .97, (x, y, z, h) => dock(x, y, z, h + (side < 0 ? PI : 0)));
    if (k % 4 === 1 && side === (k % 8 === 1 ? 1 : -1)) {
      at(4, 1.6, (x, y, z, h) => windsock(x, y, z, h + (side > 0 ? PI : 0)));
    }
  });
  edges(60, (at, side, i, k) => {
    const s = .8 + random() * .68;
    const kind = (k + (side > 0 ? 3 : 0)) % 6;
    if (kind === 4 || kind === 2) return;
    const d = kind === 3 ? 22 : (28 + random() * 34);
    at(d, 15 * s, (x, y, z, h) => {
      const base = y - 7 + random() * 7;
      const angle = h + PI - side * .52;
      if (kind === 0) tower(x, base, z, angle, s);
      else if (kind === 3) {
        mill(x, base, z, angle, s);
        sails(x + sin(angle) * 6.51 * s, base + 17.5 * s, z + cos(angle) * 6.51 * s, angle, s, i);
      } else hamlet(x, base, z, angle, s);
    });
  });
  edges(141, (at, side, i, k) => {
    if (side !== (k % 2 ? 1 : -1)) return;
    at(46 + random() * 24, 27, (x, y, z, h) => {
      blimps[k % 3](x, y + 24 + random() * 11, z, h + side * .25, 1.12 + random() * .77, k);
    });
  });
  const { minX, maxX, minZ, maxZ } = L.bounds;
  for (let i = 0; i < 71; i++) {
    const x = minX - 310 + random() * (maxX - minX + 620);
    const z = minZ - 310 + random() * (maxZ - minZ + 620);
    if (outside(x, z, 74)) hamlet(x, -24 + random() * 67, z, i, 1 + random() * 2.28);
  }
}


// Subtropical sea stacks beyond the reef, with a shallow foam collar at the
// waterline. The summit and the underwater foot share one closed silhouette.
function seaStack(part) {
  const g = lathe([[0, -21], [12, -21], [11.3, -.6], [10.6, 6], [9.69, 16],
    [8.2, 21], [6.65, 24.8], [4.3, 27], [0, 27.5]], 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i));
    const h = p.getY(i);
    const d = 1 + .045 * sin(4 * angle) + .048 * cos(3 * angle);
    p.setXYZ(i, p.getX(i) * d + h * .087, h, p.getZ(i) * d);
  }
  g.computeVertexNormals();
  part(g, 0x65bbbe, 0, 0, 0, .59);
  part(ball(8.1, 5.1, 8.5, 12), 0x44d3a1, 2, 25, 0, .6);
  part(ball(5, 4.65, 4.6, 10), 0xaee660, 5.4, 27, 0, .58);
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    part(ball(4.08, 3.7, 4.03, 9), i % 2 ? 0x34c697 : 0x9cde5f, cos(a) * 6.5 + 1.8, 20 + i % 3, sin(a) * 6.5, .55);
  }
  part(ball(15, 3.35, 14.9, 15), 0xffcd81, 0, -1);
  part(hoop(15, .81).rotateX(PI / 2).scale(1, .38, 1), 0xbcfaf3, 0, -.22);
}

function palm(part, x, z, h, angle) {
  const trunk = new THREE.CylinderGeometry(.31, .63, h, 7, 8);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) / h + .5);
    const bend = h * .24 * t * t;
    const scale = Math.round(t * 8) % 2 ? 1.16 : 1;
    p.setXYZ(i, p.getX(i) * scale + cos(angle) * bend, p.getY(i), p.getZ(i) * scale + sin(angle) * bend);
  }
  trunk.computeVertexNormals();
  part(trunk, 0xc67a44, x, h / 2 + .4, z);
  const tx = x + h * .24 * cos(angle), tz = z + h * .24 * sin(angle);
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.PlaneGeometry(1, 2, 8, 2);
    const v = leaf.attributes.position;
    for (let j = 0; j < v.count; j++) {
      const t = v.getX(j) + .5, a = v.getY(j);
      const slit = t === .75 && a !== 0;
      const width = a * sin(PI * t) * (slit ? .36 : 1.15);
      v.setXYZ(j, t * 5.1 - (slit ? .4 : 0), (i % 2 ? 8 : 5.4) * t - 7.3 * t * t - Math.abs(width) * .55, width);
    }
    leaf.computeVertexNormals();
    part(leaf.rotateY(angle + i * PI / 4), i % 2 ? 0xade945 : 0x20cf99, tx, h + .36, tz, .56);
  }
  for (let j = 0; j < 3; j++) part(ball(.57, .69, .57, 7), 0xff9c27, tx + .59 * sin(j * 2), h - .13, tz + .59 * cos(j * 2));
}

function sailboat(part, tint) {
  part(lathe([[0, -.66], [1.1, -.63], [1.76, .82], [1.87, 1.34], [0, 1.42]], 12).scale(2.75, 1, 1), ivory);
  part(drum(1.85, 1.76, .4).scale(2.78, 1, 1), tint, 0, .93);
  part(drum(.106, .203, 11.8, 7), copper, 0, 7.03);
  for (const side of [-1, 1]) {
    const sail = new THREE.PlaneGeometry(1, 1, 5, 4);
    const pos = sail.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i) + .5;
      const u = pos.getX(i) + .5;
      pos.setXYZ(i, (.22 + u * (1 - h) * (side < 0 ? 4.3 : 3.45)) * side, h * (side < 0 ? 9.8 : 8.2), sin(PI * u) * (1 - h) * 1.55);
    }
    sail.computeVertexNormals();
    part(sail, side < 0 ? tint : ivory, 0, 2.3, 0, .78);
  }
  part(new THREE.ConeGeometry(.49, 2.1, 3).rotateZ(PI / 2).scale(1, 1, .14), gold, -1, 12.71);
}

// Branching coral, fan sponge chimneys and anemones. Models use a shared
// palette but alternate scale/rotation to avoid a repeated hedge appearance.
function coralBranch(part, color) {
  part(ball(2.27, 1.29, 2, 9), 0x7088c4);
  // One curved tube per branch. The last ring and its normals turn inward
  // to form a round tip, avoiding hidden balls and cylinder end caps.
  function branch(radius, points) {
    const path = new THREE.CatmullRomCurve3(points);
    const steps = points.length * 2;
    const shape = new THREE.TubeGeometry(path, steps, radius, 7);
    const { position, normal } = shape.attributes;
    const tip = path.getTangentAt(1);
    const axis = V(0, 0, 0);
    for (let row = 0; row <= steps; row++) {
      const center = path.getPointAt(row / steps);
      const end = row === steps;
      const r = radius * (1 - .32 * row / steps);
      for (let i = row * 8; i < row * 8 + 8; i++) {
        axis.fromBufferAttribute(normal, i);
        const p = end ? center : center.clone().addScaledVector(axis, r);
        if (end) axis.copy(tip);
        else if (row === steps - 1) axis.addScaledVector(tip, .47).normalize();
        position.setXYZ(i, p.x, p.y, p.z);
        normal.setXYZ(i, axis.x, axis.y, axis.z);
      }
    }
    part(shape, color, 0, 0, 0, .71);
  }
  branch(.73, [V(0, 0, 0), V(.29, 3.4, 0), V(0, 5.6, .25), V(.4, 6.9, .17), V(.44, 7.45, .17)]);
  for (const side of [-1, 1]) {
    const y = side < 0 ? 2.56 : 1.76;
    const p = (x, dy, z) => V(side * x, y + dy, side * z);
    branch(.57, [p(0, 0, 0), p(1.93, 1, .45), p(2.4, 2, .68), p(2.45, 3.36, .8)]);
    branch(.39, [p(2.36, 2.09, .62), p(3.52, 2.95, 0), p(3.8, 4.32, 0)]);
    branch(.36, [V(0, 4.85, 0), V(side * 1.08, 5.68, -side * .47), V(side * 1.31, 6.88, -side * .49)]);
  }
}

function sponge(part) {
  part(ball(3.42, 2.4, 3.4, 10), 0x6571bb);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.0472;
    const h = 2.45 + (k % 3) * .89;
    const g = lathe([[.5, 0], [.73, h - .28], [.86, h - .17], [.88, h], [.51, h], [.42, h - .55], [0, h - .53]], 9);
    const slope = .2 + .1 * (k % 3);
    part(g.rotateX(slope).rotateY(a), k % 2 === 0 ? 0xff89b7 : 0xc483ff, sin(a) * 1.56, 1.2, cos(a) * 1.56, .58);
    part(new THREE.TorusGeometry(.69, .17, 5, 11).rotateX(-PI / 2 + slope).rotateY(a), 0xffba88, sin(a) * (1.56 + sin(slope) * h), 1.2 + h * cos(slope), cos(a) * (1.56 + sin(slope) * h));
  }
  for (let k = 0; k < 9; k++) {
    const a = k * TAU / 9;
    part(ball(.67, 2.49, .23, 6).rotateX(.61).rotateY(a), k % 2 ? 0x24d59a : 0xabdf5a, sin(a) * 3.45, 1.34, cos(a) * 3.45, .46);
  }
}

function pearl(part) {
  for (const sign of [-1, 1]) {
    part(ball(4.23, .63, 3.46, 14).rotateX(-sign * .67), 0xf773a0, 0, 2.9 + sign * 1.86, .13, .68);
    for (let i = -4; i <= 4; i++) {
      const angle = i * .296;
      const shape = ball(.86, .68, 3.51, 8).translate(0, 0, 2.3).rotateY(angle).rotateX(-sign * .67);
      part(shape, i % 2 ? 0xffadc4 : 0xffd9c2, 0, 2.9, -1.8, .74);
    }
  }
  part(ball(1.85, 1.85, 1.85, 16), 0xdcffff, 0, 2.85, 1.64, .56);
  part(ball(.52, .38, .31), 0xffffff, -.45, 3.56, 3.08);
}

function colonnade(part) {
  const stone = 0xf6ecdb;
  for (const s of [-1, 1]) {
    const x = s * 19;
    part(drum(2.56, 2.97, 2.2, 8), 0x428d87, x, -1.1);
    part(drum(1.66, 2.06, 7.8, 12), stone, x, 2.73, 0, .56);
    for (const y of [1, 5.11, 6.7]) part(drum(2.39, 2.19, .77, 12), 0x299b96, x, y);
    for (const y of [1.5, 5.78]) part(drum(2.11, 2.09, .39, 12), gold, x, y);
    part(bar(5.67, 1.25, 4.74), ivory, x, 6.7);
    for (let j = -2; j <= 2; j++) {
      part(ball(.55, 1.76 + cos(j), .52, 7).rotateZ(-j * .31), j % 2 ? 0x36ce88 : 0x80e687, x + j, 8.03, 0);
    }
  }
  const size = PI / 15;
  for (let j = 0; j < 15; j++) {
    const piece = new THREE.TorusGeometry(19, 1.74, 8, 4, size - .009).rotateZ(j * size).scale(1, .285, 1);
    part(piece, j % 2 ? 0x74ddcd : stone, 0, 6.57, 0, .82);
  }
  part(hoop(17.48, .4, PI).scale(1, .286, 1), gold, 0, 6.57);
  part(drum(2.18, 2.18, 3.59, 12).rotateX(PI / 2), 0x117975, 0, 12.31);
  part(hoop(1.94, .26), gold, 0, 12.31, -1.88);
  // Scallop emblem at the keystone.
  for (let i = -3; i <= 3; i++) {
    part(ball(.25, .92, .26, 7).translate(0, .62, 0).rotateZ(i * .39), i % 2 ? 0xffc899 : ivory, 0, 11.68, -2);
  }
}

function clownfish(part, color) {
  part(ball(1.53, .96, .67, 12), color, 0, 0, 0, .7);
  for (const x of [-.92, .44]) {
    const f = x < 0 ? .85 : .98;
    part(drum(f, f, .29, 12).rotateZ(PI / 2).scale(1, .96, .688), ivory, x);
  }
  part(ball(.58, .84, .14, 8), color, -1.67);
  part(ball(.66, .35, .18, 8), color, -.48, .94);
  for (const side of [-1, 1]) {
    part(ball(.214, .214, .13, 8), ivory, 1.01, .12, side * .51);
    part(ball(.128, .145, .098, 8), navy, 1.03, .12, side * .62);
    part(ball(.52, .29, .087, 8).rotateZ(-.44), gold, -.28, -.14, .69 * side);
  }
}


function reefDecor(model, L, edges, outside, random) {
  const stack = model('lagoon-karsts', seaStack);
  const key = model('coconut-keys', part => {
    part(drum(9.9, 8.3, 18.7, 12), 0x649485, 0, -11.38);
    part(ball(12.7, 4.4, 12.7, 15), 0xffd388, 0, -2.1);
    part(hoop(11.35, .85).rotateX(PI / 2).scale(1, .32, 1), 0xcdfff9, 0, -.11);
    palm(part, 3, 1, 11.5, .18);
    palm(part, -3.1, -2.5, 8.2, 3.7);
    for (let i = 0; i < 7; i++) {
      part(ball(2.3, 1.96, 2.1, 8, true), i % 2 ? 0x4dd591 : 0xb6e750, 4.65 * cos(i), 1.9, 3.28 * sin(i), .47);
    }
  }, { shadow: true });
  const floatBoat = (o, item, t) => {
    o.position.y += .2 * sin(t * 1.8 + item.phase);
    o.rotation.z = .108 * sin(t * 1.5 + item.phase);
  };
  const boat = [coral, blue, gold].map(c => model('dinghies', p => sailboat(p, c), { animate: floatBoat }));
  const anemone = model('pipe-sponges', sponge);
  const coralHeads = [0xff495b, 0xff915b, 0xff74c4].map(c => model('red-coral', p => coralBranch(p, c)));
  const pearlBed = model('pearl-beds', pearl, { shadow: true });
  const gates = model('temple-of-the-pearl', colonnade, { shadow: true });
  const columns = model('submerged-columns', part => {
    part(drum(2.69, 3.28, 1.2), 0x27969a, 0, 1);
    part(drum(1.59, 2.28, 10.5), 0xbeccab, 0, 6.75, 0, .57);
    for (let j = 0; j < 8; j++) {
      const a = j * TAU / 8;
      part(drum(.26, .36, 9.3, 7).rotateX(-.066).rotateY(a), 0xdbdbb3, sin(a) * 1.81, 6.5, cos(a) * 1.81);
    }
    part(drum(2.25, 1.89, 1.14), 0x20b0bd, 0, 11.75);
    part(bar(4.5, .88, 4.5), ivory, 0, 12.56);
    part(drum(2.55, 2.42, .31), gold, 0, 12.03);
  });
  const fish = [0xff782d, 0xffcd28, 0x3398fb].map(color => model('reef-fish', p => clownfish(p, color), {
    animate(o, item, t) {
      const phase = item.phase + t * .5;
      o.position.x += 3.7 * cos(phase) * cos(item.heading);
      o.position.y += .43 * sin(phase * 2.3);
      o.position.z -= 3.7 * cos(phase) * sin(item.heading);
      o.rotation.y += -phase + .16 * sin(6 * t + item.phase);
      o.rotation.z = .16 * sin(phase * 2);
    },
  }));
  const rays = model('eagle-rays', part => {
    part(ball(1.43, .56, 2.3, 11), 0x1266a4);
    part(ball(1.36, .43, 2.16), 0xa5fffd, 0, -.22);
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1, 1, 7, 4);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + .5;
        p.setXYZ(i, (u * 5.16 + .59) * s, u * u * 1.4 - .47 * sin(PI * u), p.getY(i) * 4.33 * (1 - u) - 1.4 * u);
      }
      g.computeVertexNormals();
      part(g, 0x1f80c8, 0, 0, 0, .45);
      part(ball(.22, .21, .28, 6), navy, s * .97, .13, 1.4);
      part(ball(.29, .19, .87, 7), 0x2e85c4, s * .81, 0, 2.18);
      for (let i = 0; i < 4; i++) {
        part(ball(.14, .08, .13, 6), 0x6be9ee, s * (i * .59 + 1.51), .02 + .18 * i, .4 - i * .22);
      }
    }
    part(new THREE.ConeGeometry(.19, 5.1, 7).rotateX(-1.44), 0x114f8b, 0, .27, -4.15);
  }, {
    animate(o, item, t) {
      const phase = item.phase + t * .47;
      o.position.x += 8 * cos(phase);
      o.position.y += .8 * sin(2.3 * phase);
      o.position.z += 8 * sin(phase);
      o.rotation.y = -phase;
      o.rotation.z = .21 * cos(phase * 3.8);
      o.rotation.x = .15 * cos(phase * 2.3);
    },
  });
  const { minX, maxX, minZ, maxZ } = L.bounds;
  for (let i = 0; i < 103; i++) {
    const x = minX - 260 + random() * (maxX - minX + 520);
    const z = minZ - 260 + random() * (maxZ - minZ + 520);
    const s = .78 + random() * 2.36;
    if (outside(x, z, 65)) stack(x, 0, z, i, s);
  }
  edges(51, (at, side, i, k) => {
    if (L.py[i] < -5) return;
    const mode = (k + (side > 0 ? 3 : 0)) % 5;
    if (mode === 0) at(24, 15, (x, y, z, h) => boat[k % 3](x, 0, z, h + .37, 1.22 + random() * .48, k));
    else if (mode === 1 || mode === 3) at(21, 17, (x, y, z, h) => key(x, 0, z, h + random() * TAU, .88 + random() * .38));
    else if (mode === 4) at(51, 30, (x, y, z, h) => stack(x, 0, z, h, 1.21 + random() * .66));
  });
  edges(15, (at, side, i, k) => {
    if (L.py[i] > -1.3) return;
    const motif = k + 3 * side;
    const nearGate = [.314, .333, .352].some(t => Math.abs(t - i / L.N) * L.length < 6);
    if (!nearGate) at(6.9 + random() * 2, 6.2, (x, y, z, h) => {
      const base = Math.max(-20, y - 5.5);
      const scale = 1.18 + .48 * random();
      if (motif % 5 === 2) anemone(x, base, z, i, scale);
      else coralHeads[motif % 3](x, base, z, h + side * .43, scale);
    });
    if (motif % 4 === 1) at(13, 9, (x, y, z, h) => pearlBed(x, -18.35, z, h + PI - side * .7, 1.59));
    if (motif % 3 !== 2) at(24 + random() * 10, 8, (x, y, z, h) => columns(x, -21, z, h, .8 + random() * .6));
    if (motif % 4 === 0 && L.py[i] < -7) at(7.8, 5.8, (x, y, z, h) => {
      const center = Math.min(-3.2, y + 4.4 + random() * 5.7);
      for (let j = 0; j < 6; j++) {
        const offset = j * 1.98 - 5;
        fish[k % 3](x + L.tx[i] * offset, center + sin(j * 2.91) * 1.59, z + L.tz[i] * offset,
          h + PI * .56, .59 + random() * .44, i + j * .13);
      }
    });
  });
  for (const t of [.314, .333, .352]) {
    const i = Math.round(t * L.N);
    gates(L.px[i], Math.min(-14.86, L.py[i]), L.pz[i], L.head[i]);
  }
  for (const t of [.259, .294, .376, .415, .447]) {
    const i = Math.round(t * L.N);
    rays(L.px[i], -3.2, L.pz[i], 0, 1.02 + random() * .44, t * 20);
  }
}

// A tiny seamless atlas supplies both the highlights on the water surface and
// animated patches of light on the submerged sand. No reflection render target.
function waveTexture() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (x + size * y) * 4;
      const a = x * TAU / size, b = y * TAU / size;
      const u = a * 3 + .93 * sin(2 * b - a) + .47 * sin(3 * b + 2 * a);
      const v = b * 3 + .87 * cos(2 * a + b) + .69 * sin(a - b);
      const q = cos(u) + cos(v) + sin(v + u);
      pixels[i] = Math.min(255, Math.round(255 * Math.exp(-3.9 * Math.abs(q + .22))));
      pixels[i + 1] = Math.round(128 + 45 * cos(u + v) + 57 * sin(v));
      pixels[i + 2] = Math.round(128 + 51 * sin(u * 2 - v) + 45 * sin(3 * v));
      pixels[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Both shafts and pearl bubbles use the same instanced billboard. The shader
// moves their centres, so the per-frame cost is a single uniform update.
function underwaterLight(root, keep, L, random, time, immersion) {
  const material = keep(new THREE.ShaderMaterial({
    uniforms: { time, immersion },
    depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 local;
      varying float glow, ray;
      uniform float time, immersion;
      void main(){
        vec3 pos = instanceMatrix[3].xyz;
        float phase = instanceMatrix[2][2];
        vec2 size = vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
        ray = step(1., size.x);
        local = position.xy * 2.;
        float t = phase + time * .6;
        float fade = .8 + .2 * cos(t);
        if(ray > .5){
          pos.x += local.y * 3.6 + sin(t);
          size.x *= 1. - .51 * local.y;
        } else {
          float age = fract(phase + .12 * time);
          fade *= smoothstep(.0,.12,age) * (1. - smoothstep(.84,1.,age));
          pos.y += age * 13.;
          pos.x += .69 * sin(t * 2.8);
          pos.z += .32 * sin(t * 4.);
        }
        vec4 mv = modelViewMatrix * vec4(pos,1.);
        glow = fade * immersion * (1. - smoothstep(28.,107.,-mv.z)) * smoothstep(3.,11.,-mv.z);
        mv.xy += size * position.xy;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying float glow, ray;
      void main(){
        float spread = 1. - abs(local.x);
        float column = .23 * spread * spread * smoothstep(-1.,1.,local.y);
        float r = dot(local,local);
        float ring = smoothstep(.38,.67,r) * (1. - smoothstep(.68,.95,r));
        float glint = 1. - smoothstep(.11,.29,length(local - vec2(-.38,.49)));
        float alpha = glow * mix(.45 * ring + .8 * glint, column, ray);
        gl_FragColor = vec4(.38,.91,1.,alpha);
        #include <colorspace_fragment>
      }`,
  }));
  const placements = [];
  const [a, b] = COURSE_ZONES.dive;
  for (let i = Math.round(a * L.N); i < b * L.N; i += Math.round(17 / L.ds)) {
    if (L.py[i] > -7) continue;
    const side = random() < .5 ? -1 : 1;
    const offset = side * (10 + random() * 17);
    const x = L.px[i] + L.rx[i] * offset, z = L.pz[i] + L.rz[i] * offset;
    placements.push(new THREE.Matrix4().makeScale(5 + random() * 10, 19, random() * 9).setPosition(x, -9.79, z));
    for (let j = 0; j < 9; j++) {
      const r = .14 + random() * .41;
      placements.push(new THREE.Matrix4().makeScale(r, r, random() * 9)
        .setPosition(x + random() * 5 - 2.5, -15.2, z + random() * 4 - 2));
    }
  }
  const light = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, 1)), material, placements.length);
  light.name = 'reef-light';
  placements.forEach((m, i) => light.setMatrixAt(i, m));
  light.frustumCulled = false;
  light.visible = false;
  root.add(light);
  return light;
}

// Apply absorption after the kart's pearlescent coating and reflections.
// World height keeps the waterline independent of the camera and each racer.
function lightReefKarts(karts, waves, clock) {
  const saved = new Map();
  function install(material) {
    if (!material || saved.has(material) || material.isShaderMaterial) return;
    const { onBeforeCompile, customProgramCacheKey } = material;
    const key = material.customProgramCacheKey() + ':reef-kart';
    saved.set(material, { onBeforeCompile, customProgramCacheKey });
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader, renderer) => {
      onBeforeCompile.call(material, shader, renderer);
      shader.uniforms.reefWaves = waves;
      shader.uniforms.reefClock = clock;
      shader.vertexShader = 'varying vec3 vKartWorld;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', '#include <project_vertex>\nvKartWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
      shader.fragmentShader = 'uniform sampler2D reefWaves; uniform float reefClock; varying vec3 vKartWorld;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
          #include <opaque_fragment>
          float depthBelow = -0.15 - vKartWorld.y;
          if (depthBelow > 0.) {
            float wet = smoothstep(0., 2.2, depthBelow);
            float deep = smoothstep(1., 15., depthBelow);
            vec2 uv = (vKartWorld.xz + vKartWorld.y * vec2(.32,.42)) * .088;
            vec3 wave = texture2D(reefWaves, uv + vec2(.025, -.017) * reefClock).rgb;
            vec3 tint = mix(vec3(.71,.93,1.), vec3(.53,.75,.97), deep);
            vec3 lit = gl_FragColor.rgb * tint * (.92 + .15 * wave.g + .24 * wave.r);
            lit += vec3(.004,.035,.092) * (.65 + .65 * deep + .65 * wave.r);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, lit, wet);
          }
        `);
    };
    material.needsUpdate = true;
  }
  for (const kart of karts) kart.bodyGroup.traverse(node => {
    if (!node.isMesh) return;
    if (Array.isArray(node.material)) node.material.forEach(install);
    else install(node.material);
  });
  // Driver materials and decals are cached across tracks.
  return () => {
    for (const [material, original] of saved) {
      Object.assign(material, original);
      material.needsUpdate = true;
    }
    saved.clear();
  };
}

// The submerged channels stay open. Raise the sand only at their mouths
// so the main deck and both branches meet the seabed instead of ending in air.
function reefFloor({ N, ds, py, wallL, wallR, extrude }) {
  const floor = -20;
  const patches = [new THREE.PlaneGeometry(2600, 2600).rotateX(-PI / 2).translate(0, floor, 0)];
  const water = [...COURSE_ZONES.water, ...COURSE_ZONES.channels];
  for (const [start, end] of water) {
    for (const dir of [1, -1]) {
      const t = dir === 1 ? start : end;
      // Adjacent water sections have no deck between them.
      if (water.some(([a, b]) => (dir === 1 ? b : a) === t)) continue;
      const lip = Math.round(t * N);
      const reach = Math.min(16, (end - start) * ds * N * .33);
      const outer = lip + dir * Math.ceil(reach / ds);
      const inner = lip - dir * Math.ceil(7 / ds);
      patches.push(extrude(Math.min(inner, outer), Math.max(inner, outer), i => {
        const d = (i - lip) * ds * dir;
        const u = THREE.MathUtils.smoothstep(Math.abs(d), 0, d > 0 ? reach : 7);
        const base = floor - .25 - py[i];
        const top = base * u;
        const w = Math.max(wallL[i], wallR[i]) + .85;
        const edge = top + (base - top) * .16;
        return [[-w-7,base],[-w-2,edge],[-w,top],[0,top],[w,top],[w+2,edge],[w+7,base]];
      }));
    }
  }
  const bed = mergeGeometries(patches);
  for (const patch of patches) patch.dispose();
  return bed;
}

function createSea(root, keep, time, immersion, focus, layout) {
  const stylized = { value: true };
  const waves = { value: keep(waveTexture()) };
  const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time, immersion, waves, stylized, focus };
  const water = new THREE.Mesh(keep(new THREE.PlaneGeometry(3200, 3200).rotateX(-PI / 2)),
    keep(new THREE.ShaderMaterial({
      uniforms, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: `
        varying vec3 world;
        #include <fog_pars_vertex>
        void main() {
          world = (modelMatrix * vec4(position,1.)).xyz;
          vec4 mvPosition = viewMatrix * vec4(world,1.);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform float time, immersion;
        uniform bool stylized;
        uniform sampler2D waves;
        uniform vec3 focus;
        varying vec3 world;
        #include <fog_pars_fragment>
        void main(){
          vec3 path = cameraPosition - world;
          float d = length(path);
          vec2 uv = world.xz * vec2(.039,.063);
          vec3 w1 = texture2D(waves, uv + vec2(.014, .029) * time).rgb;
          vec3 w2 = texture2D(waves, uv.yx * 1.33 + vec2(.023,-.019) * time + .038 * w1.gb).rgb;
          float ripple = .58*w1.g + .42*w2.b;
          float slope = abs(path.y) / max(d,.01);
          float nearEye = smoothstep(.0, 1.3, abs(path.y));
          float below = 1. - smoothstep(-.25,.25,path.y);
          vec3 sea = mix(vec3(.007,.24,.55), vec3(.025,.78,.74), .42 * ripple + .66 * slope);
          float foam = smoothstep(.50,.96, w1.r + .47 * w2.r);
          sea += vec3(.43,.54,.51) * (smoothstep(.673,.80,ripple) + foam * (stylized ? .72 : .39));
          vec3 ceiling = mix(vec3(.036,.50,.71),vec3(.45,.96,.88), slope + .13 * ripple);
          ceiling += vec3(.35,.42,.36) * foam;
          vec3 color = mix(sea, ceiling, below);
          float crossing = 1. - smoothstep(.0, 2.4, abs(path.y));
          // When the chase camera crosses the water first, keep the kart and
          // the next stretch of the diving road visible through that patch.
          float through = smoothstep(.25, 2.45, -focus.y) * (1. - immersion);
          float alpha = mix(.992, .34, max(crossing,through) * (1. - smoothstep(9.,44.,d)));
          alpha *= mix(smoothstep(0.,13.,d), 1., nearEye);
          gl_FragColor = vec4(color, alpha);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })));
  water.position.y = -.15;
  water.name = 'tide';
  water.renderOrder = -2;
  root.add(water);

  const mat = keep(new THREE.MeshLambertMaterial({ color: 0xd6c9a6 }));
  // The road and seabed share one wave atlas and clock. Keep the racing
  // line legible by fading the light pattern out as we reach the beach.
  function caustics(material, strength) {
    const finish = material.onBeforeCompile;
    material.onBeforeCompile = shader => {
      finish.call(material, shader);
      shader.uniforms.reefWaves = waves;
      shader.uniforms.reefClock = time;
      shader.uniforms.reefStrength = { value: strength };
      shader.fragmentShader = 'uniform sampler2D reefWaves; uniform float reefClock, reefStrength; varying vec3 vReef;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          float wet = smoothstep(.0, 4., -vReef.y);
          vec3 a = texture2D(reefWaves, vReef.xz + vec2(.025,-.017) * reefClock).rgb;
          vec3 b = texture2D(reefWaves, vReef.zx * 1.17 + .05 * a.gb + vec2(.008,.023) * reefClock).rgb;
          diffuseColor.rgb *= mix(1., .62 + .32 * a.g + .47 * a.r + .5 * b.r, wet * reefStrength);
        `);
      shader.vertexShader = 'varying vec3 vReef;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvReef = position * vec3(.037, 1., .037);');
    };
  }
  caustics(mat, .50);
  caustics(layout.roadMaterial, .44);
  const sand = new THREE.Mesh(keep(reefFloor(layout)), mat);
  sand.name = 'sandbank';
  sand.receiveShadow = true;
  root.add(sand);
  return { stylized, waves };
}


export function createAdventureEnvironment(scene, renderer, root, L) {
  const airfield = L.map === 'sky-harbor';
  const resources = [];
  const keep = obj => { resources.push(obj); return obj; };
  let seed = airfield ? 7301 : 9093;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);

  const time = { value: 0 }, immersion = { value: 0 }, focus = { value: new THREE.Vector3() };
  const sky = buildSky(root, keep, airfield, time, immersion);
  const workshop = makeWorkshop(root, keep);
  const { edges, outside } = sceneryLayout(L);
  const { model } = workshop;
  skyPuffs(model, L, random, airfield);
  markers(model, L, edges, airfield);
  if (airfield) airHarbor(model, L, edges, outside, random);
  else reefDecor(model, L, edges, outside, random);
  const animate = workshop.finish();
  let restoreKartLight;
  const tide = airfield ? null : createSea(root, keep, time, immersion, focus, L);
  const shafts = airfield ? null : underwaterLight(root, keep, L, random, time, immersion);

  const previousFog = scene.fog, previousBg = scene.background;
  const hemi = new THREE.HemisphereLight(0xdbedff, 0xfec494, 1.97);
  const sun = new THREE.DirectionalLight(0xfff4df, 2.57);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  const span = 52;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 550 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .028;
  sun.shadow.intensity = .76;
  scene.add(sun, sun.target, hemi);
  const day = {
    sky: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), fog: new THREE.Color(),
  };
  const deep = {
    sky: new THREE.Color(0xbef5ff), ground: new THREE.Color(0xa7c7ee),
    sun: new THREE.Color(0xcdfffe), fog: new THREE.Color(0x0f89bc),
  };
  const fog = new THREE.Fog(0xcceff9, 38, 490);
  scene.fog = fog;
  scene.background = fog.color;
  let sunset = false;
  function applyLight(depth) {
    immersion.value = depth;
    if (shafts) shafts.visible = depth > 0;
    fog.color.copy(day.fog).lerp(deep.fog, depth);
    fog.near = 33 - 26 * depth;
    fog.far = 466 - 330 * depth;
    hemi.color.copy(day.sky).lerp(deep.sky, depth);
    hemi.groundColor.copy(day.ground).lerp(deep.ground, depth);
    sun.color.copy(day.sun).lerp(deep.sun, depth);
    sun.intensity = (sunset ? 2.81 : 2.43) - depth * .28;
    hemi.intensity = (sunset ? 1.64 : 2.04) + depth * .17;
  }
  const texel = 2 * span / sun.shadow.mapSize.x;
  function setShadowFocus(v) {
    if (!v || !Number.isFinite(v.x)) return;
    focus.value.copy(v);
    sun.target.position.set(Math.round(v.x / texel) * texel, v.y, Math.round(v.z / texel) * texel);
    sun.position.copy(sun.target.position).addScaledVector(sky.sun.value, 238);
    sun.target.updateMatrixWorld();
  }
  function setSunset(enabled) {
    sunset = enabled;
    sky.top.value.setHex(sunset ? 0x706cca : airfield ? 0x4a90ff : 0x2d9ffa);
    sky.horizon.value.setHex(sunset ? 0xffac72 : airfield ? 0xffdfdc : 0xe3f3ff);
    sky.sun.value.set(sunset ? -.49 : .6, sunset ? .28 : .74, sunset ? -.77 : -.23).normalize();
    day.fog.setHex(sunset ? 0xffbf99 : airfield ? 0xffdfec : 0xe4ebff);
    day.sky.setHex(sunset ? 0xd4c9ff : 0xf2f3ff);
    day.ground.setHex(sunset ? 0xe99770 : airfield ? 0xffc5d8 : 0xb3e1ff);
    day.sun.setHex(sunset ? 0xffb974 : airfield ? 0xffeddc : 0xfff4e6);
    applyLight(immersion.value);
    setShadowFocus(focus.value);
  }
  setSunset(false);
  setShadowFocus(L.startPositions[0].position);
  // The chase camera can switch to look-back *after* physics and track
  // updates. At render time both its final transform and its lens are valid.
  const renderHook = scene.onBeforeRender;
  function prepareView(r, s, camera, target) {
    renderHook.call(this, r, s, camera, target);
    animate(time.value, camera);
  }
  scene.onBeforeRender = prepareView;

  return {
    sunLight: sun,
    hemiLight: hemi,
    heightAt() { return airfield ? -65 : -20; },
    setShadowFocus, setSunset,
    attachKarts(karts) {
      restoreKartLight?.();
      if (tide) restoreKartLight = lightReefKarts(karts, tide.waves, time);
    },
    setStylizedWater(on) { if (tide) tide.stylized.value = on; },
    setPaintedGround() {}, // The new tracks have no grass verges.
    update(dt, seconds, camera) {
      time.value = seconds;
      if (tide) {
        const eyeY = camera?.position?.y ?? (focus.value.y + 2.45);
        const depth = 1 - THREE.MathUtils.smoothstep(eyeY, -2.45, 1.52);
        if (immersion.value !== depth) applyLight(depth);
      }
    },
    dispose() {
      restoreKartLight?.();
      if (scene.onBeforeRender === prepareView) scene.onBeforeRender = renderHook;
      scene.remove(hemi, sun, sun.target);
      sun.shadow.dispose();
      for (const item of resources) item.dispose();
      // Track.dispose owns the InstancedMesh instance buffers.
      scene.fog = previousFog;
      scene.background = previousBg;
    },
  };
}
