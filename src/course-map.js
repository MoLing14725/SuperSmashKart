import { DECK_EDGE } from './adventure-layout.js';
import { RAINBOW_RUNS, QUAY, RAMP_SAMPLES, flights, COURSE_ZONES, ROAD_WIDTHS, ROAD_ISLANDS, roadHalf } from './race-rules.js';

// Sample by distance so the colours span the whole power section, even
// through tight bends where a screen-space gradient would double back.
export function rainbowBands(map, curve) {
  const run = RAINBOW_RUNS[map];
  if (!run) return [];
  const colors = ['#ff527b','#ff9648','#ffdb50','#5de389','#44d9ff','#6092ff','#c775ff'];
  const size = (run[1]-run[0])/colors.length;
  const steps = Math.ceil(size*RAMP_SAMPLES/6);
  return colors.map((color,i)=>({
    color,
    points: Array.from({length:steps+1},(_,j)=>curve.getPointAt(run[0]+size*(i+j/steps))),
  }));
}

// Sample the same XZ outline in both views. Only the bridge maps need Y.
export function courseOutline(curve, overpass) {
  const n = overpass ? 384 : 256;
  return Array.from({ length: n }, (_, i) => curve.getPointAt(i / n));
}

// A jump has no deck and a fork has two real lanes, never a third road
// through the middle. Retain ordinary width changes in the main path.
export function bridgeSpans(points, scale, width, split) {
  const road = [], lanes = [];
  const main = points.map((p,i) =>
    split?.cuts.some(([a,b])=>i/points.length>a && i/points.length<b) ? null : p);
  const segments = [];
  for (const line of [main, ...(split?.lanes ?? [])]) {
    const closed = line === main;
    for (let i=0; i<line.length-(closed?0:1); i++) {
      const a = line[i], b = line[(i+1)%line.length];
      if (!a || !b) continue;
      segments.push({line,i,a,b,x:b.x-a.x,z:b.z-a.z});
    }
  }
  // Cover the lower stroke at the crossing angle, stopping at either
  // end of the upper deck. This runs only when building a map.
  function overlay(top,lower,det) {
    const {line,i} = top, n = line.length, closed = line === main;
    const step = Math.abs(det)/Math.hypot(lower.x,lower.z);
    const reach = Math.min(Math.floor(n/3),Math.ceil(.9*width/(scale*step)));
    const span = [top.a,top.b];
    for (const dir of [-1,1]) {
      for (let j=1; j<=reach; j++) {
        const k = i+(dir>0?1:0)+j*dir;
        const point = line[closed ? (k+n)%n : k];
        if (!point) break;
        if (dir<0) span.unshift(point);
        else span.push(point);
      }
    }
    (closed ? road : lanes).push(span);
  }
  for (let i=0; i<segments.length; i++) {
    const a = segments[i];
    for (let j=i+1; j<segments.length; j++) {
      const b = segments[j];
      if (a.b===b.a || b.b===a.a) continue;
      const det = a.x*b.z-a.z*b.x;
      if (Math.abs(det)<1e-8) continue;
      const dx = b.a.x-a.a.x, dz = b.a.z-a.a.z;
      const u = (dx*b.z-dz*b.x)/det, v = (dx*a.z-dz*a.x)/det;
      if (u<0 || u>=1 || v<0 || v>=1) continue;
      const height = a.a.y+u*(a.b.y-a.a.y) - b.a.y-v*(b.b.y-b.a.y);
      if (height>1) overlay(a,b,det);
      if (height<-1) overlay(b,a,det);
    }
  }
  return {road,lanes};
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
          line.push({ x: path.px[i] + lat * path.rx[i], y: point(i).y, z: path.pz[i] + lat * path.rz[i] });
        } else {
          const p = point(i), d = curve.getTangentAt(t);
          const offset = lat / Math.hypot(d.x, d.z);
          line.push({ x: p.x - d.z * offset, y: p.y, z: p.z + d.x * offset });
        }
      }
      line.push(point(b));
      lanes.push(line);
    }
  }
  trunk(from, RAMP_SAMPLES);
  return { road, lanes, air, ribbons, islands, points: [...road,...lanes,...air,...ribbons].flat(),
    cuts: sections.filter(s=>s[2]!=='variable').map(([a,b])=>[a/RAMP_SAMPLES,b/RAMP_SAMPLES]) };
}
