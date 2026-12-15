// Trackside scenery only. All placement uses the physical (forward) track, so
// spectators see the same landmarks and the back of each arrow on the return route.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const cream = 0xfff5db, coral = 0xfe435d, gold = 0xffb92e, aqua = 0x10cecc, navy = 0x20366b;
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
  // Screen-left is local +X on the forward lap. A two-sided sign mirrors
  // automatically for reverse racers, with the same outside-of-bend placement.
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

export function addPalmBayScenery(root, keep, layout, heightAt, spot) {
  const enamel = keep(new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.36, metalness: 0.035,
  }));
  const zone = name => batch(root, keep, name, enamel);
  bridgeGates(layout, zone('lagoon-arches'));
  bunting(layout, zone('promenade-flags'));
  beach(layout, zone('beach-club'), heightAt, spot);
  turnSigns(layout, zone('curve-markers'));
}
