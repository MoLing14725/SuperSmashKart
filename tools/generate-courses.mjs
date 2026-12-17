// Regenerate the compact, server-only steering samples after editing adventure-layout.js.
// node tools/generate-courses.mjs .local-tools/three-deps/node_modules/three
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { adventureCurve, PALM_ITEMS, ROUTES, DECK_EDGE } from '../src/adventure-layout.js';
import { buildBranchPaths, projectBranch } from '../src/branch-paths.js';
import { roomSourceForExport } from './room-source.mjs';
import { checkOverpass } from './overpass-clearance.mjs';
import { DECK_CLEARANCE } from '../src/overpass.js';
import { flights } from '../src/race-rules.js';

const THREE = await import(pathToFileURL(resolve(process.argv[2] ?? 'node_modules/three', 'build/three.module.js')));
const server = new URL('../room.server.js', import.meta.url);
const source = await readFile(server, 'utf8');
// Palm Cove stores three base64 digits per bend and two per wall (centimetres).
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function digits(n, count) {
  if (!Number.isInteger(n) || n < 0 || n >= 64 ** count) throw Error('Out of range: ' + n);
  let text = '';
  while (count--) { text = alphabet[n & 63] + text; n >>= 6; }
  return text;
}

// Use the same 1/80000 rad/m steps as fork steering. Carry rounding error to
// the next station so a whole bend does not accumulate a heading error.
// This leaves space for both fork roads and the additional launch stations.
function packBends(map, road) {
  let text = '', carry = 0;
  for (const biased of road) {
    const exact = (biased-100000)*.08 + carry;
    const turn = Math.round(exact);
    carry = exact-turn;
    const n = 4400+turn;
    if (n<0 || n>=94**2) throw Error(map+' bend out of range');
    text += String.fromCharCode(33+Math.floor(n/94),33+n%94);
  }
  return text;
}

// All pickup positions were already rounded to centimetres. A longitudinal
// coordinate fits three printable digits, a biased lateral coordinate two.
function cm(value, count, bias = 0) {
  let n = Math.round(value * 100) - bias, packed = '';
  if ((n + bias) / 100 !== value || n < 0 || n >= 94 ** count) throw Error('Unrepresentable pickup: ' + value);
  while (count--) {
    packed = String.fromCharCode(33 + n % 94) + packed;
    n = Math.floor(n / 94);
  }
  return packed;
}
function pad(at, lane) { return cm(at, 3) + cm(lane, 2, 10000); }

const palm = JSON.parse(source.match(/const COURSE = (.*);/)[1]);
palm.map = 'palm-cove';
palm.ramps = true;
if (Array.isArray(palm.road)) {
  palm.road = palm.road.map(([k, a, b]) => digits(k, 3) + digits(Math.round(a * 100), 2) + digits(Math.round(b * 100), 2)).join('');
}
// Keep Palm Cove's per-lane offsets, including fractional lateral positions.
if (Array.isArray(palm.pads)) {
  palm.padLength ??= palm.pads[0][2];
  palm.pads = palm.pads.map(([at, lane, length = palm.padLength, width = 2.6]) => {
    if (length !== palm.padLength || width !== 2.6) throw Error('Unexpected Palm Cove pad size');
    return pad(at,lane);
  }).join('');
}
const n = Number(source.match(/const RAMP_SAMPLES = (\d+)/)[1]);
palm.boxes = PALM_ITEMS.map(t => cm(Math.round(Math.round(t*n) * palm.length/n * 100)/100,3)).join('');
const base = source.replace(/const COURSE = .*;/, () => 'const COURSE = ' + JSON.stringify(palm) + ';');
const round = x => Math.round(x * 100) / 100;

// A fork still uses the main lap coordinate. The branch's own moving frame
// can turn faster or slower and can cover more metres over the same interval.
function packBranch(map, branch, length) {
  if (!branch) return null;
  const { lo, hi, center, px, pz, rx, rz, head } = branch;
  const start = Math.round(lo * n), end = Math.round(hi * n);
  const segments = Math.max(44, Math.min(65, Math.round((hi - lo) * length / 6)));
  function encode(value) {
    if (!Number.isInteger(value) || value < 0 || value >= 94 ** 2) {
      throw Error(`${map} branch at ${lo}: invalid steering sample ${value}`);
    }
    return String.fromCharCode(33 + Math.floor(value / 94), 33 + value % 94);
  }
  let text = '';
  // Integrate the polyline in each sample's half-step window. Fractional
  // weights avoid shifting a sharp bend to the nearest mesh point.
  const step = (end - start) / segments;
  for (let i = 0; i <= segments; i++) {
    const a = Math.max(start, start + step * (i - .5)), b = Math.min(end, start + step * (i + .5));
    let distance = 0, angle = 0;
    for (let j = Math.floor(a); j < b; j++) {
      const weight = Math.min(b, j + 1) - Math.max(a, j);
      const turn = head[j] - head[j + 1];
      angle += weight * Math.atan2(Math.sin(turn), Math.cos(turn));
      distance += weight * Math.hypot(px[j + 1] - px[j] + center * (rx[j + 1] - rx[j]),
        pz[j + 1] - pz[j] + center * (rz[j + 1] - rz[j]));
    }
    // Remove the lateral offset of the measured centre before computing
    // curvature. The driver will apply its own lateral offset at runtime.
    const run = distance + angle * center;
    const stretch = Math.round(3000 * run * n / ((b - a) * length));
    // The contact prefilter assumes longitudinal scale >= .5 after the
    // driver's lateral correction (minimum .6). 2500 / 3000 * .6 = .5.
    if (stretch < 2500) throw Error(`${map} branch too short near ${a / n}`);
    text += encode(4400 + Math.round(80000 * angle / run)) + encode(stretch);
  }
  return [lo, hi, text];
}

// Ordinary courses must stay apart in XZ. Only declared overpasses can
// overlap, and their actual road faces need enough headroom at every edge.
function checkClearance(map, path, count) {
  if (ROUTES[map].overpass) return checkOverpass(map, path, n, DECK_EDGE);
  const points = Array.from({ length: count }, (_, i) => path.getPointAt(i / count));
  const step = path.getLength() / count;
  const skip = Math.ceil(4 * DECK_EDGE / step);
  const clearanceSq = (2 * DECK_EDGE + step) ** 2;
  for (let i = 0; i < count; i++) {
    for (let j = i + skip; j < count && j <= i + count - skip; j++) {
      const dx = points[i].x - points[j].x, dz = points[i].z - points[j].z;
      if (dx * dx + dz * dz < clearanceSq) {
        throw Error(`${map} overlapping decks near samples ${i} and ${j} of ${count}`);
      }
    }
  }
}

// The browser uses the nearest point of the main spline to select a road,
// then the branch frame to recover progress. Check both edges as well as
// the centre, so an excursion cannot turn back through the dividing line
// or steal a section of a different bend when editing the track.
function checkBranches(map, curve, fork) {
  const base = Array.from({length:n}, (_,i)=>curve.getPointAt(i/n));
  const y = base.map(p=>p.y);
  for (const side of [-1,1]) {
    const path = fork[side];
    if (!path) continue;
    const {px,pz,rx,rz,lo,hi,center}=path;
    const start=Math.round(lo*n), end=Math.round(hi*n);
    for (let i=start+1;i<end;i++) {
      for (const lat of [side*DECK_EDGE,center,fork.mid+side]) {
        const x=px[i]+rx[i]*lat, z=pz[i]+rz[i]*lat;
        let nearest=0, distance=Infinity;
        for (let j=0;j<n;j++) {
          // A branch can cross a lower road. Compare only with stations on
          // its own deck; a different floor must clear the full road width.
          if (ROUTES[map].overpass && Math.abs(y[j]-y[i])>=DECK_CLEARANCE) continue;
          const d=(x-base[j].x)**2+(z-base[j].z)**2;
          if (d<distance) { nearest=j; distance=d; }
        }
        const t=curve.getTangentAt(nearest/n), p=base[nearest];
        const lateral=((z-p.z)*t.x-(x-p.x)*t.z)/Math.hypot(t.x,t.z);
        const projected={};
        projectBranch(path,x,z,nearest,y,projected);
        if ((lateral-fork.mid)*side<=0 || nearest<start || nearest>end ||
            !(projected.step>0 && Math.abs(projected.s-i)<.01 && Math.abs(projected.lat-lat)<.01)) {
          throw Error(`${map} branch ${side} overlaps near sample ${i} at lateral ${lat}`);
        }
      }
    }
  }
}

const data = {};
for (const [map, route] of Object.entries(ROUTES)) {
  const path = adventureCurve(THREE, route, flights(map));
  const length = +path.getLength().toFixed(6);
  // Shorter circuits need fewer stations. Bound spacing by the 5 km
  // circuits' existing 384-sample resolution, with extra detail for hairpins.
  const ds = length / n, count = Math.min(384, Math.max(224, Math.ceil(length/10)));
  checkClearance(map, path, count);
  const heading = t => {
    const v = path.getTangentAt((t + 1) % 1);
    return Math.atan2(v.x, v.z);
  };
  const road = Array.from({ length: count }, (_, i) => {
    const d = heading((i - 0.5) / count) - heading((i + 0.5) / count);
    const k = Math.atan2(Math.sin(d), Math.cos(d)) * count / length;
    if (Math.abs(k) * DECK_EDGE > 0.74) throw Error(map + ' corner too tight at ' + i / count);
    return 100000 + Math.round(1e6 * k);
  });
  const at = t => round(Math.round(t * n) * ds);
  const boxes = route.items.map(t => cm(at(t),3)).join('');
  const padLength = round(Math.max(3, Math.round(7 / ds)) * ds);
  const pads = route.pads.map(([t, lat]) => pad(at(t), lat+128)).join('');
  data[map] = { map, length, road: packBends(map, road), width: DECK_EDGE, boxes, pads, padLength };
  const fork = buildBranchPaths(map, path, n);
  if (fork) {
    checkBranches(map, path, fork);
    data[map].fork = [fork.mid + 128, packBranch(map, fork[-1], length), packBranch(map, fork[1], length)];
    if (fork.extra) {
      checkBranches(map, path, fork.extra);
      data[map].fork.push(packBranch(map, fork.extra[-1], length), packBranch(map, fork.extra[1], length));
    }
  }
  console.log(map, length, 'm / min radius', Math.round(1e6/Math.max(...road.map(k=>Math.abs(k-100000)))));
}
const pattern = /(\/\/ BEGIN ADVENTURE COURSES\r?\n)[\s\S]*?(\/\/ END ADVENTURE COURSES)/;
if (!pattern.test(source)) throw Error('Missing ADVENTURE COURSES markers in room.server.js');
const updated = base.replace(pattern, (_, open, close) => open + 'const ADVENTURE_COURSES = ' + JSON.stringify(data) + ';' + (open.endsWith('\r\n') ? '\r\n' : '\n') + close);
const bytes = Buffer.byteLength(roomSourceForExport(updated));
console.log('ShortGame room script:', bytes, 'bytes of', 64 * 1024);
if (process.argv.includes('--check')) {
  if (updated !== source) throw Error('Run tools/generate-courses.mjs to refresh the course data');
} else if (updated !== source) await writeFile(server, updated);
