// Track (Agent 1 — World). See ARCHITECTURE.md §1 for the contract.
// createTrack(scene, renderer, circuit) -> Track
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { satin } from './satin.js';
import { GAME_TITLE } from './config.js';
import { t } from './i18n.js';
import { bus } from './events.js';
import * as TX from './track-textures.js';
import { createPrismEnvironment, prismTexture, addPrismPortal } from './prism.js';
import { createEnvironment } from './environment.js';
import { RACE_RULES, RAINBOW_RUNS, ITEM_ROW, boxLane, zoneLane, RAMP_SAMPLES, WORLD_RAMPS, activeAt, COURSE_ZONES, flights, flightHeight, kartWallReach, rampSampleCount, FORKS, EXTRA_FORKS, forkLimits, roadHalf, ROAD_ISLANDS } from './race-rules.js';
import { CIRCUITS, resolveCircuit } from './online-settings.js';
import { PALM_ITEMS, ROUTES, adventureCurve, DECK_EDGE } from './adventure-layout.js';
import { createAdventureEnvironment } from './adventure-scenery.js';
import { createWorldEnvironment } from './world-scenery.js';
import { ROAD_COLORS, worldRoad, addWorldFeatures } from './world-features.js';
import { addLaunchDecks } from './launch-deck.js';
import { addAdventureFeatures, deckTexture } from './adventure-features.js';
import { createGliders } from './glider.js';
import { createMedianArt } from './median-art.js';
import { addFlowerIslands } from './flower-islands.js';
import { createRoadFrame } from './road-frame.js';
import { createRoadYaw } from './road-yaw.js';
import { createFork, deckLift } from './fork.js';
import { buildBranchPaths, projectBranch } from './branch-paths.js';
import { SECTION_METRES, selectDeck } from './overpass.js';

const SCALE = 1.15;
const N = RAMP_SAMPLES;           // centerline samples
const HALF_W = 12;              // road half width (roadWidth = 24)
const GRID_CELL = 40;

// Control points [x, y, z] (x/z scaled by SCALE). Race direction = list order. CP0 = start/finish line.
const CP = [
  [0, 0, -60],      // 0  start / finish (main straight, heading +Z)
  [0, 0, 60],       // 1
  [2, 0, 175],      // 2
  [22, 1, 258],     // 3  big sweeping left
  [80, 3, 302],     // 4
  [160, 5, 296],    // 5
  [230, 6, 252],    // 6  sweeping right
  [262, 6, 182],    // 7
  [238, 5, 118],    // 8  S-bend
  [292, 4, 64],     // 9
  [258, 4, 4],      // 10
  [296, 6, -62],    // 11 climb to the bridge
  [304, 10, -140],  // 12 bridge over the lagoon
  [284, 10, -212],  // 13
  [226, 6, -262],   // 14 downhill jump
  [150, 3, -284],   // 15
  [66, 1, -300],    // 16
  [-20, 0, -318],   // 17 into the hairpin
  [-96, 0, -322],   // 18
  [-128, 0, -292],  // 19 hairpin apex
  [-106, 0, -256],  // 20
  [-50, 0, -236],   // 21
  [-8, 0, -196],    // 22
  [0, 0, -140],     // 23
];

// Lagoon crossed by the bridge (world coords). Shared with environment.
const LAKE = { x: 405, z: -205, r: 125 };
const WATER_LEVEL = -1;

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrapAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrapT = t => ((t % 1) + 1) % 1;

function smoothCircular(arr, radius, passes = 1) {
  let src = Float32Array.from(arr);
  const n = src.length;
  for (let p = 0; p < passes; p++) {
    const dst = new Float32Array(n);
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += src[(k + n) % n];
    const w = 2 * radius + 1;
    for (let i = 0; i < n; i++) {
      dst[i] = sum / w;
      sum += src[(i + radius + 1) % n] - src[(i - radius + n) % n];
    }
    src = dst;
  }
  return src;
}

export function createTrack(scene, renderer, circuit) {
  const map = resolveCircuit(circuit);
  const route = ROUTES[map];
  const prism = map === 'rainbow-orbit';
  const sky = map === 'sky-harbor';
  const reef = map === 'coral-reef';
  const country = ROAD_COLORS[map];
  const fork = FORKS[map], extra = EXTRA_FORKS[map];
  const onFork = t => !!fork && ((t >= fork[0] && t <= fork[1]) || !!extra && t >= extra[0] && t <= extra[1]);
  const leaps = flights(map);
  const gaps = [...(leaps ?? [])];
  if (fork) gaps.push(fork);
  if (extra) gaps.push(extra);
  if (reef) gaps.push(...COURSE_ZONES.water,...COURSE_ZONES.channels);
  const open = i => gaps.some(([start, end]) => i >= Math.round(start*N) && i <= Math.round(end*N));
  const root = new THREE.Group();
  root.name = 'track';
  scene.add(root);
  const disposables = [];
  const track = {
    get jumpRamps() {
      return ramps.filter(r=>activeAt(r.pattern,track.stage)).map(r=>({
        t: wrapT(r.s0 / N), length: r.len * ds, halfWidth: r.hw, height: r.h, lateral: r.lat,
      }));
    },
  };

  // ------------------------------------------------------------------ centerline
  const curve = route ? adventureCurve(THREE, route, leaps)
    : new THREE.CatmullRomCurve3(CP.map(([x, y, z]) => new THREE.Vector3(x * SCALE, y, z * SCALE)), true);
  if (!route) {
    curve.arcLengthDivisions = 6000;
    curve.updateArcLengths();
  }
  const length = curve.getLength();
  const ds = length / N;
  const branches = buildBranchPaths(map, curve, N);

  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);
  const tx = new Float32Array(N), ty = new Float32Array(N), tz = new Float32Array(N);
  const rx = new Float32Array(N), rz = new Float32Array(N);
  const head = new Float32Array(N);
  const _p = new THREE.Vector3(), _t = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const u = i / N;
    curve.getPointAt(u, _p);
    curve.getTangentAt(u, _t).normalize();
    px[i] = _p.x; py[i] = _p.y; pz[i] = _p.z;
    tx[i] = _t.x; ty[i] = _t.y; tz[i] = _t.z;
    const hl = Math.hypot(_t.x, _t.z) || 1;
    rx[i] = -_t.z / hl; rz[i] = _t.x / hl;   // right = tangent × up
    head[i] = Math.atan2(_t.x, _t.z);
  }

  // signed curvature (dh/ds; + = turning left)
  const kRaw = new Float32Array(N);
  for (let i = 0; i < N; i++) kRaw[i] = wrapAngle(head[(i + 1) % N] - head[(i - 1 + N) % N]) / (2 * ds);
  const kS = smoothCircular(kRaw, 6, 2);
  const kWide = smoothCircular(kRaw, 22, 3);

  // bridge factor (over the lagoon)
  let bridge = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = Math.hypot(px[i] - LAKE.x, pz[i] - LAKE.z);
    bridge[i] = 1 - smoothstep(LAKE.r - 5, LAKE.r + 28, d);
  }
  bridge = smoothCircular(bridge, 8, 1);
  if (route) bridge.fill(1);

  // wall offsets (distance from centerline to barrier inner face)
  const wallBase = (side) => {
    const w = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const outer = side > 0 ? Math.max(0, kS[i]) : Math.max(0, -kS[i]);
      w[i] = HALF_W + 7 + Math.min(6, outer * 700);
    }
    return w;
  };
  const innerClamp = (w, side) => {
    for (let i = 0; i < N; i++) {
      const inner = side > 0 ? Math.max(0, -kS[i]) : Math.max(0, kS[i]);
      if (inner > 1e-4) w[i] = Math.min(w[i], 1 / inner - 5);
      w[i] = Math.max(HALF_W + 1.5, w[i]);
      w[i] = w[i] * (1 - bridge[i]) + DECK_EDGE * bridge[i];
    }
    return w;
  };
  let wallR = innerClamp(smoothCircular(innerClamp(wallBase(1), 1), 18, 2), 1);
  let wallL = innerClamp(smoothCircular(innerClamp(wallBase(-1), -1), 18, 2), -1);
  // The deck, kerbs and collision queries all sample the same width.
  const widths = new Float32Array(N).fill(HALF_W);
  if (route) for (let i=0;i<N;i++) {
    widths[i] = roadHalf(map,i/N);
    wallR[i] = wallL[i] = widths[i] + (DECK_EDGE-HALF_W);
  }
  const islandPlan = ROAD_ISLANDS[map];
  const islands = islandPlan?.centers.map(t=>({t,r:islandPlan.radius}));
  const maxWall = Math.max(...wallR, ...wallL);

  // racing line lateral offsets
  const maxOff = HALF_W - 3;
  const apex = new Float32Array(N);
  for (let i = 0; i < N; i++) apex[i] = -clamp(kWide[i] * 160, -1, 1) * maxOff;
  const lookA = Math.round(32 / ds);
  let race = new Float32Array(N);
  for (let i = 0; i < N; i++) race[i] = clamp(apex[i] - 0.55 * apex[(i + lookA) % N], -maxOff, maxOff);
  race = smoothCircular(race, 14, 2);
  // Let the AI aim at the useful side of a gate before it reaches the boost.
  const racingLines = [null,race];
  if (sky || reef) for (let stage = 1; stage <= 3; stage++) {
    const line = racingLines[stage] = race.slice();
    const aim = (start, end, offset) => {
      for (let i = 0; i < N; i++) {
        const distance = Math.max(start - i/N, i/N - end, 0) * length;
        line[i] += (offset - line[i]) * (1 - smoothstep(4, 52, distance));
      }
    };
    if (sky) {
      for (const [start, end] of COURSE_ZONES.glides) {
        for (const [u, x] of COURSE_ZONES.rings) {
          const t = start + (end - start) * u;
          aim(t, t, zoneLane(start,x,stage));
        }
      }
    } else {
      for (const [a,b,x] of COURSE_ZONES.currents) aim(a,b,zoneLane(a,x,stage));
    }
  }

  // ------------------------------------------------------------------ spatial grid
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < N; i++) {
    minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]);
    minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]);
  }
  const gx0 = minX - 200, gz0 = minZ - 200;
  const gw = Math.ceil((maxX - minX + 400) / GRID_CELL), gh = Math.ceil((maxZ - minZ + 400) / GRID_CELL);
  const grid = Array.from({ length: gw * gh }, () => []);
  for (let i = 0; i < N; i++) {
    const cx = Math.floor((px[i] - gx0) / GRID_CELL), cz = Math.floor((pz[i] - gz0) / GRID_CELL);
    grid[cz * gw + cx].push(i);
  }
  // Additional terrain and landmark clearance probes along the detours.
  // The original centreline still serves as the broad phase for driving.
  const extraX=[], extraZ=[], extraIndex=[];
  let detourReach = 0;
  for (const pair of [branches, branches?.extra]) if (pair) for (const side of [-1,1]) {
    const path=pair[side];
    if (!path) continue;
    for (let i=Math.round(path.lo*N);i<=Math.round(path.hi*N);i++) {
      const x=path.px[i]+path.rx[i]*path.center, z=path.pz[i]+path.rz[i]*path.center;
      const key=Math.floor((z-gz0)/GRID_CELL)*gw+Math.floor((x-gx0)/GRID_CELL);
      grid[key].push(N+extraIndex.length);
      extraX.push(x); extraZ.push(z); extraIndex.push(i);
      detourReach = Math.max(detourReach, Math.hypot(x - px[i], z - pz[i]));
    }
  }

  // nearest centerline sample (horizontal). Returns index, stores squared dist in _nd2.
  let _nd2 = 0;
  function nearestGrid(x, z, noFallback = false, scenery = false) {
    const cx = Math.floor((x - gx0) / GRID_CELL), cz = Math.floor((z - gz0) / GRID_CELL);
    let best = -1, bd = Infinity;
    for (let r = 1; r <= 2; r++) {
      for (let j = cz - r; j <= cz + r; j++) {
        if (j < 0 || j >= gh) continue;
        for (let k = cx - r; k <= cx + r; k++) {
          if (k < 0 || k >= gw) continue;
          if (r === 2 && j > cz - 2 && j < cz + 2 && k > cx - 2 && k < cx + 2) continue;
          const cell = grid[j * gw + k];
          for (let m = 0; m < cell.length; m++) {
            const i = cell[m];
            if (i>=N) {
              if (!scenery) break;
              const dx=extraX[i-N]-x, dz=extraZ[i-N]-z, d=dx*dx+dz*dz;
              if (d<bd) { bd=d; best=extraIndex[i-N]; }
              continue;
            }
            const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
            if (d < bd) { bd = d; best = i; }
          }
        }
      }
      if (best >= 0 && bd <= (GRID_CELL * r) * (GRID_CELL * r)) { _nd2 = bd; return best; }
    }
    if (noFallback) { _nd2 = Infinity; return -1; }
    if (scenery) for (let i=0;i<extraIndex.length;i++) {
      const dx=extraX[i]-x, dz=extraZ[i]-z, d=dx*dx+dz*dz;
      if (d<bd) { bd=d; best=extraIndex[i]; }
    }
    for (let i = 0; i < N; i++) {
      const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    _nd2 = bd;
    return best;
  }

  // Keep the local search shorter than the separation between two decks.
  // A valid progress hint wins even during a jump below an upper roadway.
  const WIN = route?.overpass ? Math.floor(SECTION_METRES / ds) : 45;
  function nearest(x, z, hintT, y) {
    if (Number.isFinite(hintT)) {
      const c = Math.round(wrapT(hintT) * N);
      let best = -1, bd = Infinity, bk = 0;
      for (let k = -WIN; k <= WIN; k++) {
        const i = (c + k + N) % N;
        const dx = px[i] - x, dz = pz[i] - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; bk = k; }
      }
      const lim = maxWall + (onFork(hintT) ? detourReach + 3 : 8);
      if (bd < lim * lim && Math.abs(bk) < WIN) { _nd2 = bd; return best; }
    }
    const i = nearestGrid(x, z);
    return route?.overpass ? selectDeck(px, py, pz, x, y, z, i, maxWall + (fork ? 48 : 3)) : i;
  }

  // Projects (x,z) onto the centerline. Fills `proj`.
  const through = fork && {px,pz,rx,rz,lo:fork[0],hi:fork[1]};
  const secondThrough = extra && {px,pz,rx,rz,lo:extra[0],hi:extra[1]};
  const proj = { a: 0, b: 1, f: 0, s: 0, lat: 0, y: 0, cx: 0, cz: 0, rx: 0, rz: 0, step: ds };
  // Rendering follows the exact cross sections. Keep physics projection
  // independent of where the visual roll starts and ends.
  const frame = createRoadFrame(map,length,N,kS,(x,z,t,y) => project(x,z,t,y,true),ty);
  function project(x, z, hintT, y, crossSections = route?.overpass) {
    const i = nearest(x, z, hintT, y);
    const n = (i + 1) % N, p = (i - 1 + N) % N;
    const along = (x - px[i]) * tx[i] + (z - pz[i]) * tz[i];
    const a = along >= 0 ? i : p, b = along >= 0 ? n : i;
    const sx = px[b] - px[a], sz = pz[b] - pz[a];
    let f;
    if (crossSections) {
      // Recover progress between the two horizontal cross sections. The
      // outer edge of a tight turn travels farther than its centreline.
      const da = (x - px[a]) * rz[a] - (z - pz[a]) * rx[a];
      const db = (x - px[b]) * rz[b] - (z - pz[b]) * rx[b];
      f = clamp(da / (da - db || 1), 0, 1);
    } else {
      const L2 = sx * sx + sz * sz || 1;
      f = clamp(((x - px[a]) * sx + (z - pz[a]) * sz) / L2, 0, 1);
    }
    const cx = px[a] + sx * f, cz = pz[a] + sz * f;
    let rxi = rx[a] + (rx[b] - rx[a]) * f, rzi = rz[a] + (rz[b] - rz[a]) * f;
    const rl = Math.hypot(rxi, rzi) || 1; rxi /= rl; rzi /= rl;
    proj.a = a; proj.b = b; proj.f = f;
    proj.s = a + f;                              // in samples
    proj.cx = cx; proj.cz = cz;
    proj.y = py[a] + (py[b] - py[a]) * f;
    proj.rx = rxi; proj.rz = rzi;
    proj.lat = (x - cx) * rxi + (z - cz) * rzi;
    proj.step = ds;
    const path = branches && branchAt(proj.s/N,proj.lat);
    if (path) projectBranch(path,x,z,i,py,proj);
    return proj;
  }

  const lerpArr = (arr, a, b, f) => arr[a] + (arr[b] - arr[a]) * f;
  const idxAtDist = (d) => ((((d / ds) % N) + N) % N);

  // ------------------------------------------------------------------ features
  const nearestToCP = (cpf) => {
    const i0 = Math.floor(cpf) % CP.length, i1 = (i0 + 1) % CP.length, f = cpf - Math.floor(cpf);
    const x = (CP[i0][0] + (CP[i1][0] - CP[i0][0]) * f) * SCALE;
    const z = (CP[i0][2] + (CP[i1][2] - CP[i0][2]) * f) * SCALE;
    return nearestGrid(x, z);
  };

  // Boost pads: s0/len in samples, lateral centre, half width
  const PAD_LEN = Math.max(3, Math.round(7 / ds));
  const boostPads = [];
  const addPad = (sIdx, lat) => boostPads.push({ s0: ((sIdx % N) + N) % N, len: PAD_LEN, lat, hw: 2.6 });
  const padStep = Math.round(16 / ds);
  if (route) {
    for (const [t, lat] of route.pads) addPad(Math.round(t * N), lat);
  } else {
    const bend = nearestToCP(10.45), hairpin = nearestToCP(20.55), jump = nearestToCP(4.15);
    addPad(bend, -6); addPad(bend + padStep, 0); addPad(bend + padStep * 2, 6);
    addPad(hairpin, -4.5); addPad(hairpin, 4.5); addPad(hairpin + padStep * 2, 0);
    addPad(jump, race[jump]); addPad(jump + padStep, race[(jump + padStep) % N]);
  }

  // Jump ramps
  const rampLength = rampSampleCount(ds);
  const rampLayout = WORLD_RAMPS[map] ?? [];
  const ramps = rampLayout.map(([t, hw, h, pattern, x=128]) => ({ s0: Math.round(t * N), len: rampLength, hw, h, pattern, lat:x-128 }));
  const rampMeshes = [];

  // Item box rows
  const itemBoxPositions = [];
  const itemRowIdx = (route?.items ?? PALM_ITEMS).map(t => Math.round(t * N));
  for (const i of itemRowIdx) {
    for (let j=0; j<ITEM_ROW.count; j++) {
      const lat = boxLane(j);
      itemBoxPositions.push(new THREE.Vector3(px[i] + rx[i] * lat, py[i] + 1.4, pz[i] + rz[i] * lat));
    }
  }

  // ------------------------------------------------------------------ public API
  const wrapDelta = (s, s0) => { let d = s - s0; if (d < 0) d += N; return d; };

  function getSurfaceInfo(pos, hintT) {
    if (!pos || !isFinite(pos.x) || !isFinite(pos.z)) {
      return { height: 0, baseHeight: 0, normal: new THREE.Vector3(0, 1, 0), surface: 'road', t: 0, lateral: 0, onRoad: true };
    }
    const pr = project(pos.x, pos.z, hintT, pos.y);
    const { a, b, f } = pr;
    const lat = pr.lat;
    const t = (pr.s / N) % 1;
    let height = pr.y;
    if (onFork(t)) height += deckLift(map,t,lat,pr.y);
    const baseHeight = height;
    // slope normal = right × tangent
    const Tx = fork ? pr.rz : lerpArr(tx, a, b, f), Ty = lerpArr(ty, a, b, f), Tz = fork ? -pr.rx : lerpArr(tz, a, b, f);
    const normal = new THREE.Vector3(-pr.rz * Ty, pr.rz * Tx - pr.rx * Tz, pr.rx * Ty).normalize();
    if (onFork(t)) {
      const slope = (py[b]-py[a]+(deckLift(map,t+1/N,lat,pr.y+Ty*ds)-deckLift(map,t-1/N,lat,pr.y-Ty*ds))*.5)/pr.step;
      normal.set(-Tx*slope,1,-Tz*slope).normalize();
    }
    if (track.bridgeHeight) {
      const lift = track.bridgeHeight(t);
      height += lift;
      if (lift > 0) {
        const slope = (track.bridgeHeight(t + 1/N) - track.bridgeHeight(t - 1/N)) / (2*ds);
        normal.set(normal.x - Tx * slope, normal.y - Ty * slope, normal.z - Tz * slope).normalize();
      }
    }
    const halfWidth = lerpArr(widths, a, b, f);
    const onRoad = Math.abs(lat) <= halfWidth;
    let surface = onRoad ? 'road' : 'offroad';
    if (onRoad) {
      for (const r of ramps) {
        if (!activeAt(r.pattern,track.stage)) continue;
        const d = wrapDelta(pr.s, r.s0);
        if (d <= r.len && Math.abs(lat-r.lat) <= r.hw) {
          const slope = r.h / (r.len * ds);
          height += slope * d * ds;
          surface = 'jump';
          normal.set(normal.x - Tx * slope, normal.y - Ty * slope, normal.z - Tz * slope).normalize();
          break;
        }
      }
      if (surface === 'road') {
        for (let k = 0; k < boostPads.length; k++) {
          const p = boostPads[k];
          if (wrapDelta(pr.s, p.s0) <= p.len && Math.abs(lat - p.lat) <= p.hw) { surface = 'boost'; break; }
        }
      }
    }
    return { height, baseHeight, normal, surface, t, lateral: lat, halfWidth, onRoad };
  }

  function resolveWall(pos, radius = RACE_RULES.kartRadius, heading, priorLat, hintT) {
    if (!pos || !isFinite(pos.x) || !isFinite(pos.z)) return null;
    const pr = project(pos.x, pos.z, route?.overpass ? hintT : undefined, pos.y);
    const limits = (fork || islands) && forkLimits(map,pr.s/N,priorLat ?? pr.lat,track.stage);
    const wr = limits ? limits[1] : lerpArr(wallR, pr.a, pr.b, pr.f);
    const wl = limits ? -limits[0] : lerpArr(wallL, pr.a, pr.b, pr.f);
    const reach = Number.isFinite(heading)
      ? kartWallReach(Math.sin(heading) * pr.rx + Math.cos(heading) * pr.rz) * radius / RACE_RULES.kartRadius : radius;
    if (pr.lat + reach > wr) {
      return { normal: new THREE.Vector3(-pr.rx, 0, -pr.rz), depth: pr.lat + reach - wr };
    }
    if (-pr.lat + reach > wl) {
      return { normal: new THREE.Vector3(pr.rx, 0, pr.rz), depth: -pr.lat + reach - wl };
    }
    return null;
  }

  function branchAt(t,lat) {
    if (lat == null || !onFork(t)) return null;
    const pair = t >= branches.start && t <= branches.end ? branches : branches.extra;
    return pair[lat < pair.mid ? -1 : 1] ?? (pair === branches ? through : secondThrough);
  }
  function getPointAt(t,lat) {
    t=wrapT(t);
    const path=branchAt(t,lat);
    if (!path) return curve.getPointAt(t);
    const i=Math.floor(t*N), f=t*N-i;
    return new THREE.Vector3(lerpArr(path.px,i,i+1,f),lerpArr(py,i,i+1,f),lerpArr(path.pz,i,i+1,f));
  }
  function getTangentAt(t,lat) {
    t=wrapT(t);
    const path=branchAt(t,lat);
    if (!path) return curve.getTangentAt(t).normalize();
    const i=Math.floor(t*N), f=t*N-i;
    return new THREE.Vector3(lerpArr(path.rz,i,i+1,f),0,-lerpArr(path.rx,i,i+1,f)).normalize();
  }
  function getLanePoint(t,lat) {
    const point=getPointAt(t,lat), dir=getTangentAt(t,lat);
    const offset=lat/Math.hypot(dir.x,dir.z);
    point.x-=dir.z*offset;
    point.z+=dir.x*offset;
    if (onFork(t)) point.y+=deckLift(map,t,lat,point.y);
    return point;
  }
  function getRacingLine(t) {
    const s = wrapT(t) * N;
    const a = Math.floor(s) % N, b = (a + 1) % N, f = s - Math.floor(s);
    const line = racingLines[track.stage] ?? race;
    const off = line[a] + (line[b] - line[a]) * f;
    const x = lerpArr(px, a, b, f), y = lerpArr(py, a, b, f), z = lerpArr(pz, a, b, f);
    let rxi = lerpArr(rx, a, b, f), rzi = lerpArr(rz, a, b, f);
    const rl = Math.hypot(rxi, rzi) || 1; rxi /= rl; rzi /= rl;
    return new THREE.Vector3(x + rxi * off, y, z + rzi * off);
  }

  // Start grid: staggered 2-wide, pole (index 0) nearest the line.
  const startPositions = [];
  for (let k = 0; k < 8; k++) {
    const back = 8 + k * 5.2;
    const s = idxAtDist(length - back);
    const a = Math.floor(s) % N, b = (a + 1) % N, f = s - Math.floor(s);
    const lat = k % 2 === 0 ? -4.5 : 4.5;
    const x = lerpArr(px, a, b, f) + lerpArr(rx, a, b, f) * lat;
    const z = lerpArr(pz, a, b, f) + lerpArr(rz, a, b, f) * lat;
    startPositions.push({
      position: new THREE.Vector3(x, lerpArr(py, a, b, f), z),
      heading: Math.atan2(lerpArr(tx, a, b, f), lerpArr(tz, a, b, f)),
    });
  }

  const minimap = { points: [], bounds: { minX, maxX, minZ, maxZ } };
  for (let i = 0; i < 256; i++) {
    const j = Math.floor(i * N / 256);
    minimap.points.push({ x: px[j], z: pz[j] });
  }

  // ------------------------------------------------------------------ geometry helpers
  // Extrude a cross-section polyline along samples [i0, i1] (i1 may exceed N; wraps).
  // profile(i) -> [[lat, dy], ...]; uv: across from `across` array or lateral/acrossScale;
  // along = (i - i0) * ds / alongScale * alongSign.
  function extrude(i0, i1, profile, { across = null, acrossScale = 1, alongScale = 1, alongSign = 1, swap = false, step = 1, path = null } = {}) {
    const rings = [];
    for (let i = i0; i < i1; i += step) rings.push(i);
    rings.push(i1);
    const m = profile(i0 % N).length;
    const pos = new Float32Array(rings.length * m * 3);
    const uv = new Float32Array(rings.length * m * 2);
    let p = 0, q = 0;
    for (const ii of rings) {
      const i = ((Math.round(ii) % N) + N) % N;
      const prof = profile(i, ii);
      const along = (ii - i0) * ds / alongScale * alongSign;
      for (let j = 0; j < m; j++) {
        const [lat, dy] = prof[j];
        const side = frame ? lat*frame.cos[i] + dy*frame.sin[i] : lat;
        pos[p++] = path ? path.px[i] + path.rx[i]*side : px[i] + rx[i] * side;
        pos[p++] = py[i] + (frame ? dy*frame.cos[i] - lat*frame.sin[i] : dy);
        pos[p++] = path ? path.pz[i] + path.rz[i]*side : pz[i] + rz[i] * side;
        const ac = across ? across[j] : lat / acrossScale;
        if (swap) { uv[q++] = along; uv[q++] = ac; } else { uv[q++] = ac; uv[q++] = along; }
      }
    }
    const idx = [];
    for (let r = 0; r < rings.length - 1; r++) {
      for (let j = 0; j < m - 1; j++) {
        const A = r * m + j, B = r * m + j + 1, C = (r + 1) * m + j, D = (r + 1) * m + j + 1;
        idx.push(A, B, C, B, D, C);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // Runs of samples where predicate(i) is true, as [start, end] (end may exceed N for wrap).
  function runs(pred, minLen = 1) {
    const out = [];
    const flags = new Uint8Array(N);
    for (let i = 0; i < N; i++) flags[i] = pred(i) ? 1 : 0;
    if (flags.every((v) => v)) return [[0, N]];
    let start = 0;
    while (flags[start]) start++;   // start at a false sample so runs don't split at the seam
    let runStart = -1;
    for (let k = 1; k <= N; k++) {
      const i = start + k;
      const v = flags[i % N];
      if (v && runStart < 0) runStart = i;
      if (!v && runStart >= 0) { if (i - runStart >= minLen) out.push([runStart - 1, i]); runStart = -1; }
    }
    return out;
  }

  const addMesh = (geo, mat, { cast = false, receive = true, name = '', skinned = false } = {}) => {
    const mesh = skinned ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
    mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.name = name;
    root.add(mesh);
    disposables.push(geo);
    return mesh;
  };
  const mat = (m) => { disposables.push(m); if (m.map) disposables.push(m.map); return m; };
  const mattePaint = (opts) => {
    const material = mat(new THREE.MeshStandardMaterial(opts));
    material.onBeforeCompile = (shader) => {
      // Keep ordinary paint in display range before the HDR bloom pass samples it.
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight = min(outgoingLight, vec3(1.0));\n#include <opaque_fragment>');
    };
    return material;
  };

  // ------------------------------------------------------------------ road surface
  const rainbowRun = RAINBOW_RUNS[map];
  const prismRoad = () => {
    const map = prismTexture();
    return mattePaint({ map, vertexColors:prism, emissiveMap:map, emissive:0x7771a6, roughness:.94, envMapIntensity:.24 });
  };
  const roadMat = prism ? prismRoad() : mattePaint({
    map: country ? worldRoad(map) : route ? deckTexture(sky) : TX.makeAsphaltTexture(),
    vertexColors: true, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.24,
  });
  // Keep the low sun off the asphalt, including when the detail maps arrive.
  const finishRoad = roadMat.onBeforeCompile;
  roadMat.onBeforeCompile = (shader) => {
    finishRoad(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, 0.78);');
  };
  const roadStrip = (a,b) => extrude(a,b,i=>[[-widths[i],0],[0,0],[widths[i],0]],
    {across:[0,.5,1],alongScale:22});
  const paved = runs(i => !open(i));
  const roadParts = [];
  for (const [a,b] of paved) {
    // A run spanning the finish line can be indexed beyond N. Split the
    // actual deck at the simulation samples, never stack two road surfaces.
    if (rainbowRun && !prism) {
      const [start,end] = rainbowRun.map(t=>Math.round(t*N));
      const first = start < a ? start+N : start;
      const last = first+end-start;
      if (first>=a && last<=b) {
        if (a<first) roadParts.push(roadStrip(a,first));
        addMesh(roadStrip(first,last),prismRoad(),{name:'rainbow-run'});
        if (last<b) roadParts.push(roadStrip(last,b));
        addPrismPortal({px,py,pz,head,frame,mat,addMesh},start,widths[start]);
        continue;
      }
    }
    roadParts.push(roadStrip(a,b));
  }
  const road = roadParts.length === 1 ? roadParts[0] : mergeGeometries(roadParts);
  // Broad pools of sun and cool cloud shade. Sampling world XZ keeps joins
  // continuous around the lap and avoids any additional fragment textures.
  const positions = road.attributes.position;
  const daylight = new Float32Array(positions.count * 3);
  for (let j = 0; j < positions.count; j++) {
    const x = positions.getX(j), z = positions.getZ(j);
    const shade = smoothstep(-.9, .42, .61 * Math.cos(x * .091 + z * .13) + .39 * Math.sin(x * .18 - z * .075));
    daylight[j * 3] = 1.05 - .31 * shade;
    daylight[j * 3 + 1] = 1.02 - .22 * shade;
    daylight[j * 3 + 2] = 1.00 - .12 * shade;
  }
  road.setAttribute('color', new THREE.BufferAttribute(daylight, 3));
  addMesh(road, roadMat, { name: 'road' });
  if (roadParts.length > 1) roadParts.forEach(part => part.dispose());

  // Curbs through corners (raised red/white rumble strips)
  const curbMat = mattePaint({ map: TX.makeCurbTexture(), roughness: 0.37 });
  const curbMask = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (Math.abs(kS[i]) > 1 / 240 && bridge[i] < 0.2) {
    for (let k = -30; k <= 30; k++) curbMask[(i + k + N) % N] = 1;
  }
  for (let i = 0; i < N; i++) if (bridge[i] > 0.05) curbMask[i] = 0;
  const curbGeos = [];
  for (const [a, b] of runs((i) => curbMask[i], 10)) {
    curbGeos.push(extrude(a, b, () => [[HALF_W - 1.4, 0.0], [HALF_W - 1.1, 0.08], [HALF_W + 0.7, 0.08], [HALF_W + 0.9, -0.05]], { across: [0, 0.15, 0.9, 1], alongScale: 4 }));
    curbGeos.push(extrude(a, b, () => [[-HALF_W - 0.9, -0.05], [-HALF_W - 0.7, 0.08], [-HALF_W + 1.1, 0.08], [-HALF_W + 1.4, 0.0]], { across: [0, 0.1, 0.85, 1], alongScale: 4 }));
  }
  if (curbGeos.length) addMesh(mergeGeometries(curbGeos), curbMat, { name: 'curbs' });
  curbGeos.forEach((g) => g.dispose());

  // Offroad bands (grass) + bridge deck edge (concrete)
  const grassMat = mat(new THREE.MeshStandardMaterial({ map: TX.makeGrassTexture(), roughness: 1, vertexColors: true }));
  grassMat.map.repeat.set(1, 1);
  const originalGrass = grassMat.map;
  const concreteMat = mat(new THREE.MeshStandardMaterial({ map: prism ? null : TX.makeConcreteTexture(), color: prism ? 0x463095 : 0xffffff, roughness: 0.9 }));
  const bandGeos = [], deckGeos = [];
  for (const [a, b] of runs((i) => bridge[i] < 0.5, 5)) {
    bandGeos.push(extrude(a, b, (i) => [[HALF_W - 0.2, -0.03], [wallR[i] + 0.35, -0.03]], { acrossScale: 6, alongScale: 6 }));
    bandGeos.push(extrude(a, b, (i) => [[-wallL[i] - 0.35, -0.03], [-HALF_W + 0.2, -0.03]], { acrossScale: 6, alongScale: 6 }));
  }
  const bridgeRuns = runs((i) => bridge[i] >= 0.5 && !open(i), 5);
  for (const [a, b] of bridgeRuns) {
    deckGeos.push(extrude(a, b, (i) => [[widths[i] - 0.2, -0.02], [wallR[i] + 0.8, -0.02]], { acrossScale: 4, alongScale: 4 }));
    deckGeos.push(extrude(a, b, (i) => [[-wallL[i] - 0.8, -0.02], [-widths[i] + 0.2, -0.02]], { acrossScale: 4, alongScale: 4 }));
    // deck sides + underside
    deckGeos.push(extrude(a, b, (i) => [[wallR[i] + 0.8, -0.02], [wallR[i] + 0.8, -2.4]], { acrossScale: 4, alongScale: 4 }));
    deckGeos.push(extrude(a, b, (i) => [[-wallL[i] - 0.8, -2.4], [-wallL[i] - 0.8, -0.02]], { acrossScale: 4, alongScale: 4 }));
    deckGeos.push(extrude(a, b, (i) => [[wallR[i] + 0.8, -2.4], [-wallL[i] - 0.8, -2.4]], { acrossScale: 4, alongScale: 4 }));
  }
  if (bandGeos.length) {
    const verge = mergeGeometries(bandGeos);
    const uv = verge.attributes.uv;
    const shade = new Float32Array(uv.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < uv.count; i++) {
      const atWall = Math.abs(uv.getX(i)) * 6 > HALF_W;
      color.setHex(atWall ? 0x93c0dd : 0xfffeda).toArray(shade, i * 3);
    }
    verge.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    addMesh(verge, grassMat, { name: 'offroad' });
  }
  if (deckGeos.length) addMesh(mergeGeometries(deckGeos), concreteMat, { name: 'deck', cast: true });
  bandGeos.forEach((g) => g.dispose()); deckGeos.forEach((g) => g.dispose());

  // ------------------------------------------------------------------ barriers
  // type per side: 'rail' (bridge), 'tires' (outside of tight corners), 'wall'
  const barrierType = (side) => {
    const typ = new Array(N);
    const tight = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const outer = side > 0 ? kS[i] > 1 / 55 : kS[i] < -1 / 55;
      if (outer) for (let k = -18; k <= 18; k++) tight[(i + k + N) % N] = 1;
    }
    for (let i = 0; i < N; i++) typ[i] = open(i) ? 'open' : bridge[i] >= 0.5 ? 'rail' : tight[i] ? 'tires' : 'wall';
    return typ;
  };
  const typeR = barrierType(1), typeL = barrierType(-1);

  const wallTex = TX.makeBarrierTexture();
  const wallMat = mat(satin({ map: wallTex }, .66));
  const wallTopMat = mat(satin({ map: TX.makeRailTexture(prism ? '#fbb846' : sky ? '#ff475b' : route ? '#17d1c0' : '#ff4169') }, .88));
  const railMat = mat(satin({ map: TX.makeRailTexture(prism ? '#6545db' : country ? country[1] : sky ? '#ff6542' : reef ? '#08bccc' : '#309ceb') }, .76));
  const WALL_H = 1.25, WALL_T = 0.7, TEX_LEN = 14;
  const vMap = (y) => (y + 0.05) / (WALL_H + 0.05);
  const wallFaces = [], wallTops = [], railFaces = [];
  const sectionStarts = route ? [0] : [0, nearestToCP(2.15), nearestToCP(10.35), nearestToCP(14.7), nearestToCP(21.65)];
  const sectionRows = [0, 1, 2, 3, 0];
  const sectionCuts = [...sectionStarts, ...sectionStarts.map((i) => i + N)];
  function addBarrierFace(kind, a, b, profile, across, alongSign = 1) {
    const opts = { across, alongScale: TEX_LEN, alongSign, swap: true };
    if (kind === 'rail') {
      railFaces.push(extrude(a, b, profile, opts));
      return;
    }
    // Duplicate the UV seam at each palette boundary, keeping the same triangles and one wall draw.
    const cuts = [a, ...sectionCuts.filter((i) => i > a && i < b), b];
    for (let j = 1; j < cuts.length; j++) {
      const start = cuts[j - 1];
      const index = (start % N + N) % N;
      let section = sectionStarts.length - 1;
      while (index < sectionStarts[section]) section--;
      const row = TX.BARRIER_ROWS - 1 - sectionRows[section];
      const uv = across.map((v) => (row + 0.075 + clamp(v, 0, 1) * 0.85) / TX.BARRIER_ROWS);
      wallFaces.push(extrude(start, cuts[j], profile, { ...opts, across: uv }));
    }
  }
  for (const side of [1, -1]) {
    const typ = side > 0 ? typeR : typeL;
    const W = side > 0 ? wallR : wallL;
    for (const kind of ['wall', 'rail']) {
      const bottom = kind === 'rail' ? -2.4 : -1.5;
      const h = kind === 'rail' ? 1.1 : WALL_H;
      for (const [a, b] of runs((i) => typ[i] === kind, 4)) {
        // Rounded enamel cap with a small lip that catches the skylight.
        wallTops.push(extrude(a, b, (i) => {
          const x = side > 0 ? W[i] : -W[i] - WALL_T;
          return [[x, h], [x + 0.16, h + 0.17], [x + WALL_T - 0.16, h + 0.17], [x + WALL_T, h]];
        }, { across: [.02, .25, .75, .98], alongScale: TEX_LEN, swap: true }));
        if (side > 0) {
          addBarrierFace(kind, a, b, (i) => [[W[i], bottom], [W[i], h]], [vMap(bottom), vMap(h)], -1);
          addBarrierFace(kind, a, b, (i) => [[W[i] + WALL_T, h], [W[i] + WALL_T, bottom]], [vMap(h), vMap(bottom)]);
        } else {
          addBarrierFace(kind, a, b, (i) => [[-W[i] - WALL_T, bottom], [-W[i] - WALL_T, h]], [vMap(bottom), vMap(h)], -1);
          addBarrierFace(kind, a, b, (i) => [[-W[i], h], [-W[i], bottom]], [vMap(h), vMap(bottom)]);
        }
      }
    }
  }
  if (wallFaces.length) addMesh(mergeGeometries(wallFaces), wallMat, { cast: true, name: 'walls' });
  if (railFaces.length) {
    railMat.map.repeat.set(1, 1);
    addMesh(mergeGeometries(railFaces), railMat, { cast: true, name: 'rails' });
  }
  if (wallTops.length) addMesh(mergeGeometries(wallTops), wallTopMat, { cast: false, name: 'wallTops' });
  [...wallFaces, ...railFaces, ...wallTops].forEach((g) => g.dispose());

  // Tire stacks (instanced) — inner face sits exactly on the collision line.
  {
    const TR = 0.9;
    // One closed stack instead of three full tires with hidden end caps.
    const tireGeo = new THREE.CylinderGeometry(TR, TR, 1.3, 14);
    const { normal, uv } = tireGeo.attributes;
    for (let j = 0; j < uv.count; j++) if (normal.getY(j) > 0.9) uv.setY(j, 0.95);
    const places = [[], []];
    for (const side of [1, -1]) {
      const typ = side > 0 ? typeR : typeL;
      const W = side > 0 ? wallR : wallL;
      for (const [a, b] of runs((i) => typ[i] === 'tires', 4)) {
        let acc = 1e9, lx = 0, lz = 0, stack = 0;
        for (let ii = a; ii <= b; ii++) {
          const i = ii % N;
          const lat = side * (W[i] + TR);
          const x = px[i] + rx[i] * lat, z = pz[i] + rz[i] * lat;
          acc += Math.hypot(x - lx, z - lz); lx = x; lz = z;
          if (acc >= TR * 1.95) { acc = 0; places[stack++ % 2].push({ x, y: py[i], z }); }
        }
      }
    }
    const m4 = new THREE.Matrix4();
    for (const [i, stacks] of places.entries()) {
      const map = TX.makeTireStackTexture(i ? '#179bb6' : '#f8445e');
      const tireMat = mat(new THREE.MeshStandardMaterial({ map, roughness: 0.8 }));
      const im = new THREE.InstancedMesh(tireGeo, tireMat, stacks.length);
      stacks.forEach((p, n) => im.setMatrixAt(n, m4.makeTranslation(p.x, p.y + 0.65, p.z)));
      im.castShadow = true; im.receiveShadow = true;
      im.name = 'tires';
      root.add(im);
    }
    disposables.push(tireGeo);
  }

  // Bridge piers
  if (!route) {
    const pierGeo = new THREE.BoxGeometry(1, 1, 1);
    const pierMat = mat(new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.85 }));
    const mats = [];
    for (const [a, b] of bridgeRuns) {
      const span = Math.round(26 / ds);
      for (let ii = a + Math.round(span / 2); ii < b - span / 3; ii += span) {
        const i = ii % N;
        const top = py[i] - 2.4, bottom = WATER_LEVEL - 12;
        const hgt = top - bottom;
        const m4 = new THREE.Matrix4().makeRotationY(head[i]);
        m4.scale(new THREE.Vector3(wallR[i] + wallL[i] - 2, hgt, 2.6));
        const off = (wallR[i] - wallL[i]) / 2;
        m4.setPosition(px[i] + rx[i] * off, bottom + hgt / 2, pz[i] + rz[i] * off);
        mats.push(m4);
      }
    }
    const im = new THREE.InstancedMesh(pierGeo, pierMat, Math.max(1, mats.length));
    mats.forEach((m4, k) => im.setMatrixAt(k, m4));
    im.count = mats.length;
    im.castShadow = true; im.receiveShadow = true;
    root.add(im);
    disposables.push(pierGeo);
  }

  // ------------------------------------------------------------------ boost pads & ramps
  const boostTex = TX.makeBoostTexture();
  const boostMat = mat(new THREE.MeshBasicMaterial({
    map: boostTex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  boostMat.color.setScalar(1.25);
  let boostGlowing = false;
  let boostHalo;
  {
    const geos = boostPads.map((p) => extrude(p.s0, p.s0 + p.len, () => [[p.lat - p.hw, 0.04], [p.lat + p.hw, 0.04]], { across: [0, 1], alongScale: p.len * ds / 2 }));
    addMesh(mergeGeometries(geos), boostMat, { name: 'boostPads' });
    geos.forEach((g) => g.dispose());
  }
  function setBoostGlow(enabled) {
    if (boostGlowing === enabled) return;
    boostGlowing = enabled;
    if (enabled && !boostHalo) {
      const haloMaterial = mat(new THREE.MeshBasicMaterial({
        map: TX.makeBoostHaloTexture(), color: new THREE.Color(2.0, 0.77, 0.12),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      const geos = boostPads.map((p) => extrude(p.s0 - 6, p.s0 + p.len + 6,
        () => [[p.lat - p.hw - 4.5, 0.08], [p.lat + p.hw + 4.5, 0.08]],
        { across: [0, 1], alongScale: (p.len + 12) * ds }));
      boostHalo = addMesh(mergeGeometries(geos), haloMaterial, { name: 'boostGlow', receive: false });
      boostHalo.renderOrder = 2;
      geos.forEach((g) => g.dispose());
    }
    if (boostHalo) boostHalo.visible = enabled;
    boostMat.color.setScalar(enabled ? 2.85 : 1.25);
  }
  if (ramps.length) {
    const rampMat = mattePaint({ map: TX.makeRampTexture(), roughness: 0.5, side: THREE.DoubleSide });
    const sideMat = mat(new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.6, side: THREE.DoubleSide }));
    for (const pattern of new Set(ramps.map(r => r.pattern))) {
      const tops = [], sides = [];
      for (const r of ramps) {
        if (r.pattern !== pattern) continue;
        const hAt = (ii) => r.h * clamp((ii - r.s0) / r.len, 0, 1);
        tops.push(extrude(r.s0, r.s0 + r.len, (i, ii) => [[r.lat-r.hw, hAt(ii) + 0.03], [r.lat+r.hw, hAt(ii) + 0.03]], { across: [0, 1], alongScale: r.len * ds }));
        sides.push(extrude(r.s0, r.s0 + r.len, (i, ii) => [[r.lat+r.hw, hAt(ii) + 0.03], [r.lat+r.hw, -0.1]], { across: [0, 1] }));
        sides.push(extrude(r.s0, r.s0 + r.len, (i, ii) => [[r.lat-r.hw, -0.1], [r.lat-r.hw, hAt(ii) + 0.03]], { across: [0, 1] }));
        const e = (r.s0 + r.len) % N;
        sides.push(extrude(e, e + 0.001, (i, ii) => ii === e ? [[r.lat-r.hw, r.h + 0.03], [r.lat+r.hw, r.h + 0.03]] : [[r.lat-r.hw, -0.1], [r.lat+r.hw, -0.1]], { across: [0, 1] }));
      }
      const top = addMesh(mergeGeometries(tops), rampMat, { cast: true, name: 'ramps' });
      const side = addMesh(mergeGeometries(sides), sideMat, { cast: true, name: 'rampSides' });
      top.visible = side.visible = activeAt(pattern,1);
      if (pattern) rampMeshes.push({pattern,top,side});
      [...tops, ...sides].forEach((g) => g.dispose());
    }
  }

  // ------------------------------------------------------------------ start line, grid, gantry
  const decalMat = (opts) => mattePaint({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...opts });
  {
    const chk = TX.makeCheckerTexture(12, 2);
    const w = Math.max(2, Math.round(1.5 / ds));
    addMesh(extrude(N - w, N + w, () => [[-HALF_W, 0.02], [HALF_W, 0.02]], { across: [0, 1], alongScale: 2 * w * ds }), decalMat({ map: chk }), { name: 'startLine' });
    // grid slot brackets
    const slotGeos = [];
    for (const sp of startPositions) {
      const h = sp.heading;
      const fwd = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
      const right = new THREE.Vector3(-Math.cos(h), 0, Math.sin(h));
      const addBar = (w2, l2, offF, offR) => {
        const g = new THREE.PlaneGeometry(w2, l2).rotateX(-Math.PI / 2).rotateY(h);
        const c = sp.position.clone().addScaledVector(fwd, offF).addScaledVector(right, offR);
        g.translate(c.x, c.y + 0.025, c.z);
        slotGeos.push(g);
      };
      addBar(3.6, 0.35, 2.0, 0);
      addBar(0.3, 1.6, 1.3, 1.65);
      addBar(0.3, 1.6, 1.3, -1.65);
    }
    addMesh(mergeGeometries(slotGeos), decalMat({ color: 0xffffff }), { name: 'gridMarks' });
    slotGeos.forEach((g) => g.dispose());
  }

  // Gantry arch with banner + start lights
  const lamps = [];
  {
    const g = new THREE.Group();
    g.position.set(px[0], py[0], pz[0]);
    g.rotation.y = head[0];
    // local frame: +Z forward, +X = left (right is -X)
    const xL = wallL[0] + 2.2, xR = -(wallR[0] + 2.2);
    const pillarMat = mat(new THREE.MeshStandardMaterial({ map: TX.makeStripeTexture('#ffffff', '#e8322f', 10), roughness: 0.5 }));
    pillarMat.map.rotation = Math.PI / 2;
    const pGeo = new THREE.CylinderGeometry(0.9, 1.1, 12, 16);
    disposables.push(pGeo);
    for (const x of [xL, xR]) {
      const p = new THREE.Mesh(pGeo, pillarMat);
      p.position.set(x, 6, 0); p.castShadow = true; g.add(p);
    }
    const span = xL - xR + 2.5;
    const bannerTex = TX.makeBannerTexture(GAME_TITLE);
    disposables.push(bannerTex);
    const beamSide = mat(new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.5 }));
    const bannerMat = mat(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.5, emissive: 0x220000 }));
    const beamGeo = new THREE.BoxGeometry(span, 3, 1.4);
    disposables.push(beamGeo);
    const beam = new THREE.Mesh(beamGeo, [beamSide, beamSide, beamSide, beamSide, bannerMat, bannerMat]);
    beam.position.set((xL + xR) / 2, 11, 0); beam.castShadow = true;
    g.add(beam);
    // light housing facing the grid (-Z side)
    const houseGeo = new THREE.BoxGeometry(6.5, 2, 0.8);
    disposables.push(houseGeo);
    const house = new THREE.Mesh(houseGeo, mat(new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.4 })));
    house.position.set(0, 8.4, -0.4); g.add(house);
    const lampGeo = new THREE.SphereGeometry(0.62, 16, 12);
    disposables.push(lampGeo);
    for (let k = 0; k < 3; k++) {
      const lm = mat(new THREE.MeshStandardMaterial({ color: 0x331111, emissive: 0x000000, roughness: 0.3 }));
      const lamp = new THREE.Mesh(lampGeo, lm);
      lamp.position.set((k - 1) * 2, 8.4, -0.85);
      g.add(lamp); lamps.push(lm);
    }
    // checkered flags on top of pillars
    const flagGeo = new THREE.PlaneGeometry(3, 2, 1, 1).translate(1.5, 0, 0);
    disposables.push(flagGeo);
    const chkMat = mat(new THREE.MeshStandardMaterial({ map: TX.makeCheckerTexture(6, 4), side: THREE.DoubleSide, roughness: 0.8 }));
    for (const x of [xL, xR]) {
      const f = new THREE.Mesh(flagGeo, chkMat);
      f.position.set(x, 13.2, 0); f.rotation.y = Math.PI / 2;
      g.add(f);
    }
    root.add(g);
  }
  const setLamps = (n, color) => {
    lamps.forEach((m, k) => {
      const on = k < n;
      m.emissive.setHex(on ? color : 0x000000);
      m.emissiveIntensity = on ? 3 : 0;
      m.color.setHex(on ? color : 0x331111);
    });
  };
  let lampTimer = 0;
  const unsub = [
    bus.on('race:countdown', (d) => { const n = d && d.n; setLamps(n === 3 ? 1 : n === 2 ? 2 : 3, 0xff2a1a); lampTimer = 0; }),
    bus.on('race:go', () => { setLamps(3, 0x22ff55); lampTimer = 3; }),
  ];

  // ------------------------------------------------------------------ environment
  const layout = {
    overpass: !!route?.overpass,
    N, ds, length, px, py, pz, rx, rz, tx, tz, head, kS, wallL, wallR, bridge, fork, halfWidth: HALF_W,
    branches, leaps, frame,
    nearest: (x, z, noFallback = false) => { const i = nearestGrid(x, z, noFallback, true); return { i, d2: _nd2 }; },
    map, extrude, roadMaterial: roadMat, lake: LAKE, waterLevel: prism ? -1000 : route ? (sky ? -40 : 0) : WATER_LEVEL,
    bounds: { minX, maxX, minZ, maxZ },
    boostPads, ramps, startPositions,
  };
  const environment = prism ? createPrismEnvironment : country ? createWorldEnvironment : route ? createAdventureEnvironment : createEnvironment;
  const env = environment(scene, renderer, root, layout);
  frame?.trim(extrude,addMesh,mat);
  if (leaps) addLaunchDecks({ ...layout, extrude, addMesh, mat }, leaps, sky);
  const features = country ? addWorldFeatures(layout, extrude, addMesh, mat, track)
    : (route && !prism ? addAdventureFeatures(layout, extrude, addMesh, mat, track) : null);
  let gliders;
  const medianArt = map === 'dutch-windmills' ? addFlowerIslands(layout, addMesh, mat, islands)
    : createMedianArt(layout, addMesh, mat, islands);
  const islandFork = !country && fork && createFork(layout, extrude, addMesh, mat, track);
  const secondFork = extra && createFork({ ...layout, fork:extra, branches:branches.extra, secondary:true }, extrude, addMesh, mat, track);

  // ------------------------------------------------------------------ Track object
  Object.assign(track, {
    map, name: t(CIRCUITS[map]), frame,
    roadYawBetween: frame && createRoadYaw(head, frame),
    // Physics stores world headings in the flat XZ plane. Only the component
    // of the bend along the rolled deck's right axis is a turn seen by a driver.
    rollYawRate: frame && ((t,lat,v,dt) => {
      const s = t*N;
      if (s < frame.first-1 || s > frame.last+1) return 0;
      const i = Math.floor(s), j=i+1, f=s-i;
      const along = v.x*lerpArr(rz,i,j,f) - v.z*lerpArr(rx,i,j,f);
      const k = lerpArr(kRaw,i,j,f);
      // Cross the same arc at any tick rate, even at a change in curvature.
      const progress = along / clamp(1+k*lat,.6,1.4) / length;
      return dt > 0 ? track.roadYawBetween(t,t+progress*dt)/dt : 0;
    }),
    attachKarts(karts) {
      features?.attachKarts?.(karts);
      gliders?.dispose();
      if (leaps) gliders = createGliders(karts, leaps, length);
      env.attachKarts?.(karts);
    },
    worldEvents: !!country, overpass: !!route?.overpass, elapsedMs: 0, fork, branches, onFork, islands, stage: 1,
    curve,
    length,
    roadWidth: HALF_W * 2,
    halfWidthAt: t => roadHalf(map,wrapT(t)),
    startPositions,
    itemBoxPositions,
    minimap,
    getSurfaceInfo,
    // Released items follow the same air stream as the karts between islands.
    itemLift: leaps ? t => flightHeight(map, t) ?? 0 : null,
    resolveWall,
    getPointAt,
    getTangentAt,
    getLanePoint,
    getRacingLine,
    // extras
    boostPads: boostPads.map((p) => ({ t: wrapT(p.s0 / N), lateral: p.lat, length: p.len * ds, halfWidth: p.hw })),
    waterLevel: layout.waterLevel,
    sunLight: env.sunLight,
    getWallOffsets(t) {
      const s = wrapT(t) * N, a = Math.floor(s) % N, b = (a + 1) % N, f = s - Math.floor(s);
      return { left: lerpArr(wallL, a, b, f), right: lerpArr(wallR, a, b, f) };
    },
    setShadowFocus(v) { env.setShadowFocus(v); },
    setMaterials(options = {}, assets = {}) {
      const asphaltMaps = options.asphalt && !prism ? assets.asphalt : null;
      const normalMap = asphaltMaps?.normalMap ?? null;
      if (roadMat.normalMap !== normalMap) {
        roadMat.normalMap = normalMap;
        roadMat.roughnessMap = asphaltMaps?.roughnessMap ?? null;
        roadMat.normalScale.setScalar(asphaltMaps ? 0.055 : 1);
        roadMat.needsUpdate = true;
      }
      const paintedGround = options.ground ? assets.ground : null;
      const grassMap = paintedGround?.grass ?? originalGrass;
      if (grassMat.map !== grassMap) {
        grassMat.map = grassMap;
        grassMat.needsUpdate = true;
      }
      env.setPaintedGround(paintedGround);
      env.setStylizedWater(options.water === true);
      env.setSunset(options.sunset === true);
      setBoostGlow(options.boost === true);
    },
    update(dt, time, camera) {
      try {
        const tt = typeof time === 'number' ? time : 0;
        boostTex.offset.y = -(tt * 1.6 % 1);
        if (boostGlowing) boostHalo.material.opacity = 0.57 + Math.sin(tt * 6) * 0.14;
        if (lampTimer > 0) { lampTimer -= dt || 0; if (lampTimer <= 0) setLamps(0, 0); }
        env.update(dt || 0, tt, camera);
        for (const r of rampMeshes) r.top.visible = r.side.visible = activeAt(r.pattern, track.stage);
        features?.update(dt || 0, tt, camera);
        gliders?.update();
        medianArt?.update(dt || 0, tt);
        islandFork?.update?.(dt || 0);
        secondFork?.update?.(dt || 0);
      } catch (e) {
        if (!track.updateError) console.error('Track animation failed', e);
        track.updateError = e;
      }
    },
    dispose() {
      unsub.forEach((u) => u && u());
      features?.dispose();
      gliders?.dispose();
      islandFork?.dispose?.();
      secondFork?.dispose?.();
      env.dispose();
      root.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      disposables.forEach((d) => d && d.dispose && d.dispose());
      scene.remove(root);
    },
  });
  return track;
}
