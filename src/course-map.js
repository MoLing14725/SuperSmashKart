import { DECK_EDGE } from './adventure-layout.js';
import { QUAY, RAMP_SAMPLES, flights, COURSE_ZONES, ROAD_WIDTHS, ROAD_ISLANDS, roadHalf } from './race-rules.js';

// Sample the same XZ outline in both views. Only the bridge maps need Y.
export function courseOutline(curve, overpass) {
  const n = overpass ? 384 : 256;
  return Array.from({ length: n }, (_, i) => curve.getPointAt(i / n));
}

// Find non-adjacent segments that cross in plan view. Repaint the higher
// road for just long enough to cover the lower road, even at a shallow angle.
// This runs once per cached map, never during the race frame loop.
export function bridgeSpans(points, scale, width, cuts) {
  const spans = [], n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i+1) % n];
    const ax = b.x - a.x, az = b.z - a.z;
    for (let j = i+2; j < n; j++) {
      if (i === 0 && j === n-1) continue;
      const c = points[j], d = points[(j+1) % n];
      const cx = d.x - c.x, cz = d.z - c.z;
      const det = ax * cz - az * cx;
      if (Math.abs(det) < 1e-8) continue;
      const dx = c.x - a.x, dz = c.z - a.z;
      const u = (dx * cz - dz * cx) / det;
      const v = (dx * az - dz * ax) / det;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const deltaY = a.y + u * (b.y - a.y) - c.y - v * (d.y - c.y);
      if (Math.abs(deltaY) < 1) continue;
      const top = deltaY > 0 ? i : j;
      if (cuts?.some(([a,b]) => top/n >= a && top/n <= b)) continue;
      const lowerLength = deltaY > 0 ? Math.hypot(cx, cz) : Math.hypot(ax, az);
      const step = Math.abs(det) / lowerLength;
      const reach = Math.min(Math.floor(n/12), Math.ceil(.9 * width / (scale * step)));
      spans.push(Array.from({ length: 2*reach+2 }, (_, k) => points[(top-reach+k+n) % n]));
    }
  }
  return spans;
}

// Menu and HUD both draw in world XZ. Replace the split section entirely,
// so the old spline cannot leave a third road between the two branches.
export function splitCourseMap(map, curve, branches) {
  const spans = flights(map) ?? [];
  const widths = ROAD_WIDTHS[map] ?? [];
  if (!branches && !spans.length && !widths.length) return null;
  const index = t => Math.round(t * RAMP_SAMPLES);
  const point = i => curve.getPointAt(i / RAMP_SAMPLES);
  const road = [], lanes = [], air = [], ribbons = [];
  const islandPlan = ROAD_ISLANDS[map];
  const islands = (islandPlan?.centers ?? []).map(t=>({
    ...curve.getPointAt(t), radius: islandPlan.radius,
  }));
  const { start, end, mid } = branches ?? {};
  const sections = branches ? [[index(start), index(end)]] : [];
  if (map === 'venice-tide') {
    const [entry, exit] = QUAY.map(u => index(start + (end - start) * u));
    sections[0][1] = entry;
    sections.push([exit, index(end)]);
  }

  function trunk(a, b, lines = road) {
    const line = [];
    for (let i = a; i < b; i += 8) line.push(point(i));
    line.push(point(b));
    lines.push(line);
  }

  const extra = branches?.extra;
  if (extra) sections.push([index(extra.start), index(extra.end)]);
  for (const [a,b] of spans) sections.push([index(a),index(b),true]);
  if (map === 'coral-reef') {
    for (const [a,b] of [...COURSE_ZONES.water,...COURSE_ZONES.channels]) sections.push([index(a),index(b),true]);
  }
  for (const row of widths) sections.push([index(row[0]),index(row[row.length-2]),'variable']);
  sections.sort((a,b)=>a[0]-b[0]);
  let from = 0;
  for (const [a, b, open] of sections) {
    trunk(from, a);
    from = b;
    if (open === 'variable') {
      const left=[],right=[];
      for (let i=a;;i=Math.min(i+2,b)) {
        const t=i/RAMP_SAMPLES, p=point(i), d=curve.getTangentAt(t);
        const w=roadHalf(map,t)/Math.hypot(d.x,d.z);
        left.push({x:p.x+d.z*w,z:p.z-d.x*w});
        right.push({x:p.x-d.z*w,z:p.z+d.x*w});
        if (i===b) break;
      }
      ribbons.push(left.concat(right.reverse()));
      continue;
    }
    if (open) {
      trunk(a,b,air);
      continue;
    }
    for (const side of [-1, 1]) {
      const path = (extra && a === index(extra.start) ? extra : branches)[side];
      const center = path?.center ?? (mid + DECK_EDGE * side) / 2;
      const line = [point(a)];
      for (let i = a + 4; i < b; i += 4) {
        const t = i / RAMP_SAMPLES;
        // Join the two strokes at the median ends, including the quay.
        const lat = center * Math.min(1, (i - a) / 12, (b - i) / 12);
        if (path && t >= path.lo && t <= path.hi) {
          line.push({ x: path.px[i] + lat * path.rx[i], z: path.pz[i] + lat * path.rz[i] });
        } else {
          const p = point(i), d = curve.getTangentAt(t);
          const offset = lat / Math.hypot(d.x, d.z);
          line.push({ x: p.x - d.z * offset, z: p.z + d.x * offset });
        }
      }
      line.push(point(b));
      lanes.push(line);
    }
  }
  trunk(from, RAMP_SAMPLES);
  return { road, lanes, air, ribbons, islands, points: [...road,...lanes,...air,...ribbons].flat(),
    cuts: sections.map(([a,b])=>[a/RAMP_SAMPLES,b/RAMP_SAMPLES]) };
}
