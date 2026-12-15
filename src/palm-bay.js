// Trackside scenery only. All placement uses the physical (forward) track, so
// spectators see the same landmarks and the back of each arrow on the return route.
import * as THREE from 'three';
import { satin } from './satin.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const cream = 0xfff6ef, coral = 0xff3767, gold = 0xffbe3c, aqua = 0x23dada, navy = 0x3d3568;
const stripes = [coral, cream, gold, aqua, cream, 0x428aff];

// Merge once per zone, retaining separate frustum bounds for the bridge and beach.
function batch(root, keep, name, material) {
  const parts = [];
  const matrix = new THREE.Matrix4();
  function place(x, y, z, heading) {
    matrix.makeRotationY(heading).setPosition(x, y, z);
  }
  function part(shape, tint, x, y, z) {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    if (shape !== geo) shape.dispose();
    geo.deleteAttribute('uv');
    geo.translate(x, y, z).applyMatrix4(matrix);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    const color = new THREE.Color(tint);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  function finish() {
    if (!parts.length) return;
    const geo = keep(mergeGeometries(parts));
    for (const p of parts) p.dispose();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  return { place, part, finish };
}

function bridgeGates(L, group) {
  const { part, place } = group;
  const span = 14.8;
  const spacing = Math.round(29 / L.ds);
  for (let i = 0; i < L.N; i++) {
    if (L.bridge[i] < 0.995) continue;
    place(L.px[i], L.py[i], L.pz[i], L.head[i]);
    // A double inflatable arch rises from pontoons just outside the parapets.
    for (const [radius, width, color] of [[span, 1.08, aqua], [span + 1.28, 0.43, cream], [span + 1.96, 0.51, coral]]) {
      part(new THREE.TorusGeometry(radius, width, 10, 36, PI).scale(1, 0.79, 1), color, 0, 2.2, 0);
    }
    // Raised bands on both faces remain readable when driving in reverse.
    for (const angle of [0.29, 0.94, PI - 0.94, PI - 0.29]) {
      for (const [offset, tint] of [[-0.066, cream], [0, gold], [0.066, cream]]) {
        const band = new THREE.TorusGeometry(span, 1.15, 10, 2, 0.063);
        part(band.rotateZ(angle + offset - 0.0315).scale(1, 0.79, 1), tint, 0, 2.2, 0);
      }
    }
    for (const side of [-1, 1]) {
      const x = (span + 0.6) * side;
      part(new THREE.CylinderGeometry(1.95, 1.74, 4.6, 12), navy, x, 0, 0);
      part(new THREE.CylinderGeometry(2, 2, 0.8, 12), gold, x, 1.72, 0);
      for (let k = 0; k < 4; k++) {
        const ring = new THREE.TorusGeometry(1.18, 0.34, 8, 8, PI / 2).rotateZ(k * PI / 2 + PI / 4);
        part(ring.clone(), k % 2 ? coral : cream, x, 3.6, 1.02);
        part(ring, k % 2 ? coral : cream, x, 3.6, -1.02);
      }
    }
    // Porthole with a raised, two-sided gold star.
    const y = 2.2 + (span + 0.48) * 0.79;
    part(new THREE.CylinderGeometry(2.06, 2.06, 2.4, 28).rotateX(PI / 2), navy, 0, y, 0);
    const star = new THREE.Shape();
    for (let j = 0; j < 10; j++) {
      const a = j * PI / 5, r = j % 2 ? 0.81 : 1.48;
      if (!j) star.moveTo(0, r);
      else star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    }
    star.closePath();
    part(new THREE.ExtrudeGeometry(star, { depth: 2.56, bevelThickness: 0.09, bevelSize: 0.06, bevelSegments: 2 }), gold, 0, y, -1.28);
    for (const z of [-1.18, 1.18]) part(new THREE.TorusGeometry(1.91, 0.19, 7, 28), cream, 0, y, z);
    i += spacing - 1;
  }
  group.finish();
}

function bunting(L, group) {
  const { part, place } = group;
  for (const distance of [111, 159, 207]) {
    const i = Math.round(distance / L.ds);
    place(L.px[i], L.py[i], L.pz[i], L.head[i]);
    const span = Math.max(L.wallL[i], L.wallR[i]) + 1.45;
    for (const side of [-1, 1]) {
      part(new THREE.CylinderGeometry(0.15, 0.26, 13, 8), cream, side * span, 5.6, 0);
      part(new THREE.SphereGeometry(0.43, 9, 6), gold, side * span, 12.18, 0);
    }
    const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-span, 11.9, 0),
      new THREE.Vector3(0, 5.3, 0), new THREE.Vector3(span, 11.9, 0));
    part(new THREE.TubeGeometry(line, 24, 0.053, 4), cream, 0, 0, 0);
    for (let k = 0; k < 23; k++) {
      const p = line.getPoint((k + 0.5) / 23);
      const flag = new THREE.Shape();
      flag.moveTo(-0.81, 0); flag.lineTo(0.81, 0); flag.lineTo(0, -1.68);
      part(new THREE.ShapeGeometry(flag).rotateX(-0.27).rotateZ(Math.atan(6.6 * p.x / (span * span))),
        stripes[k % stripes.length], p.x, p.y, 0);
    }
  }
  group.finish();
}

function beach(L, group, heightAt, spot) {
  const { place, part } = group;
  const colors = [coral, aqua, gold, 0x527eff];
  for (let k = 0; k < 19; k++) {
    const i = Math.round((92 + k * 31) / L.ds);
    for (const side of [-1, 1]) {
      // Keep the inside of each curve open and leave room for the turn signs.
      if (Math.abs(L.kS[i]) > 1 / 105 && side * L.kS[i] < 0) continue;
      const offset = side * ((side > 0 ? L.wallR[i] : L.wallL[i]) + 6.6);
      const x = L.px[i] + L.rx[i] * offset, z = L.pz[i] + L.rz[i] * offset;
      if (!spot(x, z, 3).ok) continue;
      const y = heightAt(x, z);
      const color = colors[(k + side + 1) % colors.length];
      place(x, y - 0.5, z, L.head[i] - side * 0.32);
      if ((k + (side > 0 ? 1 : 0)) % 2) {
        // Beach parasols with striped, curved gores.
        part(new THREE.CylinderGeometry(0.12, 0.18, 5.1, 6), cream, 0, 2.5, 0);
        for (let j = 0; j < 10; j++) {
          const panel = new THREE.SphereGeometry(3.7, 3, 4, j * PI / 5, PI / 5, 0, PI * 0.46);
          part(panel.scale(1, 0.45, 1), j % 2 ? cream : color, 0, 3.9, 0);
        }
        part(new THREE.SphereGeometry(0.23, 8, 5), gold, 0, 5.6, 0);
      } else {
        // Paired surfboards with inlaid stringers.
        for (const s of [-1, 1]) {
          const angle = s * -0.25, h = s < 0 ? 3.62 : 3;
          part(new THREE.SphereGeometry(1, 12, 8).scale(0.98, h, 0.28).rotateZ(angle),
            s < 0 ? color : colors[(k + 1) % colors.length], s * 1.14, h - 0.34, s * 0.32);
          part(new THREE.SphereGeometry(1, 8, 8).scale(0.12, h, 0.31).rotateZ(angle),
            cream, s * 1.14, h - 0.34, s * 0.32);
        }
      }
    }
  }
  group.finish();
}

function turnSigns(L, group) {
  const { place, part } = group;
  // Local +X is screen-left. Place two-sided signs on the outside of bends.
  const step = Math.round(18 / L.ds);
  for (let i = 0; i < L.N; i++) {
    if (Math.abs(L.kS[i]) < 1 / 105 || L.bridge[i] > 0.05) continue;
    const side = Math.sign(L.kS[i]);
    const lat = side * ((side > 0 ? L.wallR[i] : L.wallL[i]) + 2.3);
    place(L.px[i] + L.rx[i] * lat, L.py[i], L.pz[i] + L.rz[i] * lat, L.head[i]);
    part(new THREE.CylinderGeometry(0.14, 0.2, 4.6, 6), cream, 0, 0.66, 0);
    part(new THREE.BoxGeometry(5.3, 2.48, 0.24), cream, 0, 3.13, 0);
    part(new THREE.BoxGeometry(5.1, 2.28, 0.26), navy, 0, 3.13, 0);
    for (const x of [-1.48, 0, 1.48]) {
      const arrow = new THREE.Shape();
      arrow.moveTo(-0.69, 0.89); arrow.lineTo(0, 0.89); arrow.lineTo(0.72, 0);
      arrow.lineTo(0, -0.89); arrow.lineTo(-0.69, -0.89); arrow.lineTo(0.01, 0);
      part(new THREE.ExtrudeGeometry(arrow, { depth: 0.32, bevelEnabled: false }).rotateZ(side < 0 ? PI : 0),
        0xffda39, x, 3.13, -0.16);
    }
    i += step - 1;
  }
  group.finish();
}

// The observation wheel sits beyond the first sweeping turn. The frame and
// spokes rotate together while each car hangs vertically from its pivot.
function observationWheel(root, keep, material, heightAt) {
  const pier = new THREE.Group();
  pier.position.set(64, heightAt(64, 432) + 54, 432);
  pier.rotation.y = 0.37;
  root.add(pier);
  const radius = 45, seats = 16;
  const frame = batch(pier, keep, 'pier', material);
  for (const side of [-1, 1]) {
    for (const z of [-6, 6]) {
      frame.part(new THREE.CylinderGeometry(1.04, 1.76, 64, 8).rotateZ(side * 0.34), aqua, side * 10, -29, z);
      frame.part(new THREE.CylinderGeometry(2.4, 3, 14, 8), cream, side * 18, -52, z);
    }
  }
  frame.part(new THREE.CylinderGeometry(4.7, 4.7, 16, 24).rotateX(PI / 2), navy, 0, 0, 0);
  frame.part(new THREE.CylinderGeometry(3.8, 3.8, 17, 24).rotateX(PI / 2), gold, 0, 0, 0);
  frame.finish();
  const wheel = batch(pier, keep, 'wheel', material);
  for (const z of [-2.5, 2.5]) {
    wheel.part(new THREE.TorusGeometry(radius, 0.82, 6, 64), cream, 0, 0, z);
    wheel.part(new THREE.TorusGeometry(radius - 4, 0.58, 5, 64), coral, 0, 0, z);
  }
  wheel.part(new THREE.TorusGeometry(14, 0.75, 6, 40), gold, 0, 0, 0);
  for (let j = 0; j < seats; j++) {
    const a = j * PI * 2 / seats, x = radius * Math.cos(a), y = radius * Math.sin(a);
    wheel.part(new THREE.CylinderGeometry(0.45, 0.62, radius, 6).rotateZ(a - PI / 2), cream, x / 2, y / 2, 0);
    wheel.part(new THREE.CylinderGeometry(0.6, 0.6, 7, 6).rotateX(PI / 2), navy, x, y, 0);
    for (const sign of [-1, 1]) {
      const b = a + sign * PI / seats;
      const x1 = (radius - 4) * Math.cos(b), y1 = (radius - 4) * Math.sin(b);
      wheel.part(new THREE.BoxGeometry(Math.hypot(x1 - x, y1 - y), 0.52, 0.52)
        .rotateZ(Math.atan2(y1 - y, x1 - x)), gold, (x1 + x) / 2, (y1 + y) / 2, 0);
    }
  }
  const rotor = wheel.finish();
  const pods = batch(pier, keep, 'gondolas', material);
  for (const [geo, color, y] of [
    [new THREE.CylinderGeometry(0.29, 0.29, 2.6, 5), navy, -1.3],
    [new THREE.SphereGeometry(3.45, 10, 6).scale(1, 0.54, 1), 0xffffff, -3],
    [new THREE.CylinderGeometry(2.68, 2.68, 2.8, 10), 0x3e6898, -4.8],
    [new THREE.SphereGeometry(3.12, 10, 6).scale(1, 0.65, 1), 0xffffff, -6.9],
  ]) pods.part(geo, color, 0, y, 0);
  const pod = pods.finish();
  pier.remove(pod);
  const gondolas = new THREE.InstancedMesh(pod.geometry, material, seats);
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  for (let i = 0; i < seats; i++) gondolas.setColorAt(i, color.setHex([coral, gold, aqua, 0xff88bc][i % 4]));
  gondolas.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -4, 0), radius + 6);
  pier.add(gondolas);
  return time => {
    rotor.rotation.z = time * 0.065;
    for (let i = 0; i < seats; i++) {
      const a = i * PI * 2 / seats + rotor.rotation.z;
      gondolas.setMatrixAt(i, matrix.makeTranslation(radius * Math.cos(a), radius * Math.sin(a), 0));
    }
    gondolas.instanceMatrix.needsUpdate = true;
  };
}

// Staggered seaside hotels. The arcade, painted glass and shutters repeat once
// per bay, keeping the curved balcony fronts to one textured draw per district.
function hotels(root, keep, material, heightAt, spot) {
  const art = document.createElement('canvas');
  art.width = art.height = 128;
  const ctx = art.getContext('2d');
  const wall = ctx.createLinearGradient(0, 0, 0, 128);
  wall.addColorStop(0, '#ba7866'); wall.addColorStop(0.28, '#fff4d7'); wall.addColorStop(1, '#fbc58f');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, 128, 128);
  const glass = ctx.createLinearGradient(0, 16, 0, 108);
  glass.addColorStop(0, '#184886'); glass.addColorStop(0.7, '#37a6d9'); glass.addColorStop(1, '#a9f3f2');
  ctx.beginPath(); ctx.arc(64, 56, 31, PI, 2 * PI); ctx.lineTo(95, 107); ctx.lineTo(33, 107); ctx.closePath();
  ctx.lineWidth = 10; ctx.strokeStyle = '#fff9ef'; ctx.stroke();
  ctx.fillStyle = glass; ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.transform(1, -0.62, 0, 1, 0, 0);
  ctx.fillStyle = '#d9ffff80';
  ctx.fillRect(28, 96, 75, 13);
  ctx.fillRect(28, 114, 75, 4);
  ctx.restore();
  ctx.fillStyle = '#defdff'; ctx.fillRect(62, 25, 4, 83); ctx.fillRect(33, 54, 62, 4);
  ctx.fillStyle = '#bb7d68'; ctx.fillRect(15, 101, 98, 17);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#e54262' : '#fffddd';
    ctx.fillRect(16 + i * 16, 95, 16, 12);
    ctx.beginPath(); ctx.arc(24 + i * 16, 107, 8, 0, PI); ctx.fill();
  }
  const tex = keep(new THREE.CanvasTexture(art));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const facade = keep(new THREE.MeshLambertMaterial({ map: tex }));
  const districts = [
    [[-81, 158, 12, 3], [-89, 192, 17, 5], [-81, 232, 12, 3], [-66, 270, 15, 2]],
    [[-31, 369, 13, 3], [3, 395, 16, 4], [118, 426, 15, 3], [158, 428, 21, 5], [205, 417, 14, 3]],
    [[335, 333, 14, 2], [360, 304, 19, 5], [378, 261, 13, 3], [371, 218, 16, 2]],
    [[223, 104, 12, 2], [199, 78, 14, 4], [209, 42, 11, 3], [190, 12, 14, 2]],
    [[103, -431, 16, 3], [66, -440, 18, 5], [29, -436, 12, 2], [-13, -454, 16, 4]],
    [[-219, -394, 14, 2], [-244, -365, 16, 4], [-256, -325, 12, 3], [-237, -272, 21, 2]],
    [[-41, -123, 11, 3], [-68, -132, 13, 4], [-96, -124, 11, 2]],
  ];
  for (const district of districts) {
    const trim = batch(root, keep, 'hotel-balconies', material);
    const fronts = [];
    for (const [x, z, radius, floors] of district) {
      if (!spot(x, z, radius + 5).ok) continue;
      const y = heightAt(x, z), h = floors * 5;
      const color = [aqua, coral, 0x2886df, 0xf88837][floors % 4];
      const g = new THREE.CylinderGeometry(radius, radius, h, 24, 1, true);
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.round(radius * 1.25), uv.getY(k) * floors);
      fronts.push(g.translate(x, y + h / 2, z));
      trim.place(x, y, z, 0);
      trim.part(new THREE.CylinderGeometry(radius, radius + 3, 14, 20), 0xffc699, 0, -7, 0);
      for (let j = 0; j <= floors; j++) {
        trim.part(new THREE.CylinderGeometry(radius + 1.15, radius + 0.78, 0.67, 24), cream, 0, j * 5, 0);
        trim.part(new THREE.CylinderGeometry(radius + 1.2, radius + 1.15, 0.31, 24, 1, true), color, 0, j * 5 - 0.25, 0);
      }
      // Rolled eaves, a sunlit band and curved silhouettes for the promenade.
      const peak = radius * (floors % 2 ? 0.94 : 0.56);
      const roof = new THREE.LatheGeometry([
        new THREE.Vector2(radius + 1, 0), new THREE.Vector2(radius + 1.94, 0.42),
        new THREE.Vector2(radius + 1.73, 1.1), new THREE.Vector2(radius * 0.82, peak * 0.31),
        new THREE.Vector2(radius * (floors % 2 ? 0.41 : 0.62), peak * 0.68), new THREE.Vector2(0.65, peak),
      ], 24);
      trim.part(roof, color, 0, h + 0.28, 0);
      trim.part(new THREE.CylinderGeometry(radius + 1.8, radius + 1.98, 0.35, 24, 1, true), gold, 0, h + 0.88, 0);
      trim.part(new THREE.CylinderGeometry(0.15, 0.3, 6, 6), cream, 0, h + peak + 3, 0);
      trim.part(new THREE.SphereGeometry(0.89, 8, 5), gold, 0, h + peak + 0.49, 0);
      trim.part(new THREE.ConeGeometry(1.3, 5, 3).scale(1, 1, 0.24).rotateZ(-PI / 2), color === coral ? gold : coral, 2.5, h + peak + 5, 0);
    }
    if (!fronts.length) continue;
    const windows = new THREE.Mesh(keep(mergeGeometries(fronts)), facade);
    for (const g of fronts) g.dispose();
    windows.name = 'hotel-arcade';
    root.add(windows);
    trim.finish();
  }
}

function balloons(group) {
  // Each envelope has twelve scalloped gores, a racing sash and a short skirt.
  const profile = [[0.19, -1.35], [0.24, -1.19], [0.62, -0.8], [0.9, -0.43],
    [1, -0.08], [1, 0.15], [0.95, 0.4], [0.78, 0.68], [0.49, 0.9], [0.2, 0.99], [0, 1]];
  for (const [x, y, z, r, color] of [
    [-46, 50, 248, 11, coral], [-98, 74, 339, 8, gold], [250, 57, 402, 13, aqua],
    [365, 55, 142, 9, gold], [267, 56, -263, 13, coral], [241, 72, -278, 7, aqua],
    [-238, 48, -319, 13, gold], [-134, 61, -140, 10, aqua], [86, 46, 14, 9, coral],
  ]) {
    group.place(x, y, z, x);
    for (let j = 0; j < 12; j++) {
      const panel = new THREE.LatheGeometry(profile.map(([u, v]) => new THREE.Vector2(u * r, v * r)), 3, j * PI / 6, PI / 6);
      const pos = panel.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        if (k < profile.length || k >= profile.length * 3) continue;
        pos.setXYZ(k, pos.getX(k) * 1.035, pos.getY(k), pos.getZ(k) * 1.035);
      }
      panel.computeVertexNormals();
      group.part(panel, j % 2 ? cream : color, 0, 0, 0);
    }
    for (const [dy, width, tint] of [[0, 0.18, color], [-0.117, 0.046, gold], [0.117, 0.046, gold]]) {
      group.part(new THREE.CylinderGeometry(1.049 * r, 1.049 * r, width * r, 36, 1, true), tint, 0, dy * r, 0);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      group.part(new THREE.CylinderGeometry(0.014 * r, 0.014 * r, 0.39 * r, 4), navy, sx * 0.116 * r, -1.5 * r, sz * 0.116 * r);
    }
    group.part(new THREE.CylinderGeometry(0.195 * r, 0.155 * r, 0.24 * r, 8), 0xae5937, 0, -1.79 * r, 0);
    group.part(new THREE.CylinderGeometry(0.204 * r, 0.204 * r, 0.06 * r, 8), gold, 0, -1.68 * r, 0);
  }
  group.finish().castShadow = false;
}

export function addPalmBayScenery(root, keep, layout, heightAt, spot) {
  const enamel = keep(satin({ vertexColors: true, side: THREE.DoubleSide }));
  const zone = name => batch(root, keep, name, enamel);
  bridgeGates(layout, zone('lagoon-arches'));
  bunting(layout, zone('promenade-flags'));
  beach(layout, zone('beach-club'), heightAt, spot);
  turnSigns(layout, zone('curve-markers'));
  balloons(zone('regatta'));
  hotels(root, keep, enamel, heightAt, spot);
  return observationWheel(root, keep, enamel, heightAt);
}
