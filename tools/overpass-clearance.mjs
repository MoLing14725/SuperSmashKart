import { DECK_CLEARANCE, SECTION_METRES } from '../src/overpass.js';

const orient = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);

// Clip one road triangle against the other's horizontal footprint. Each
// height is linear on its triangle, so the smallest gap is at a vertex of
// the intersection, or zero if the two planes cross there.
function clearance(first, second) {
  const [a, b, c] = second;
  const area = orient(a, b, c);
  let points = first;
  for (let i = 0; i < 3; i++) {
    const start = second[i], end = second[(i + 1) % 3];
    const clipped = [];
    let p = points.at(-1), d = orient(start, end, p) * Math.sign(area);
    for (const q of points) {
      const e = orient(start, end, q) * Math.sign(area);
      if ((d < 0) !== (e < 0)) {
        const f = d / (d - e);
        clipped.push({ x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y), z: p.z + f * (q.z - p.z) });
      }
      if (e >= 0) clipped.push(q);
      p = q;
      d = e;
    }
    if (!clipped.length) return Infinity;
    points = clipped;
  }
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    const gap = p.y - (orient(b, c, p) * a.y + orient(c, a, p) * b.y + orient(a, b, p) * c.y) / area;
    min = Math.min(min, gap);
    max = Math.max(max, gap);
  }
  return Math.max(0, min, -max);
}

export function checkOverpass(map, path, count, halfWidth) {
  const sections = Array.from({ length: count }, (_, i) => {
    const p = path.getPointAt(i / count), t = path.getTangentAt(i / count);
    const scale = halfWidth / Math.hypot(t.x, t.z);
    return [-scale, 0, scale].map(s => ({ x: p.x - t.z * s, y: p.y, z: p.z + t.x * s }));
  });
  const strips = sections.map(([l, m, r], i) => {
    const [L, M, R] = sections[(i + 1) % count];
    return {
      minX: Math.min(l.x, r.x, L.x, R.x), maxX: Math.max(l.x, r.x, L.x, R.x),
      minZ: Math.min(l.z, r.z, L.z, R.z), maxZ: Math.max(l.z, r.z, L.z, R.z),
      minY: Math.min(m.y, M.y), maxY: Math.max(m.y, M.y),
      faces: [[l, m, L], [m, M, L], [m, r, M], [r, R, M]],
    };
  });
  const skip = Math.ceil(SECTION_METRES * count / path.getLength());
  for (let i = 0; i < count; i++) {
    const a = strips[i];
    for (let j = i + skip; j < count && j <= i + count - skip; j++) {
      const b = strips[j];
      if (a.minX > b.maxX || b.minX > a.maxX || a.minZ > b.maxZ || b.minZ > a.maxZ ||
          a.minY - b.maxY >= DECK_CLEARANCE || b.minY - a.maxY >= DECK_CLEARANCE) continue;
      for (const face of a.faces) for (const other of b.faces) {
        const gap = clearance(face, other);
        if (!(gap >= DECK_CLEARANCE - 1e-7)) {
          throw Error(`${map} overpass clearance ${gap.toFixed(3)} m at t=${i/count}, ${j/count} (minimum ${DECK_CLEARANCE} m)`);
        }
      }
    }
  }
}
