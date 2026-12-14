// ShortGame runs this deterministic simulation outside the browser. The sampled course
// describes Palm Cove's curvature, walls, items, boost pads and ramps in meters.
// BEGIN SHARED COURSE DATA
const COURSE = {"length":2116.341041,"road":[[99521,19.01,19.23],[100114,19.02,19.17],[100080,19.02,19.1],[100051,19.02,19.05],[100026,19.02,19.02],[100003,19.01,19.01],[99982,19.01,19.02],[99962,19,19.03],[99943,19,19.04],[99924,19,19.05],[99904,19,19.07],[99884,19,19.08],[99863,19,19.09],[99840,19.02,19.1],[99814,19.05,19.09],[99786,19.11,19.08],[99754,19.19,19.06],[100844,19.26,19.04],[100872,19.3,19.02],[100622,19.3,19.02],[100382,19.25,19.04],[100148,19.18,19.08],[99915,19.1,19.16],[99681,19.05,19.28],[99441,19.02,19.42],[99190,19,19.59],[98925,19,19.78],[98640,19,19.99],[98329,19,20.2],[97984,19,20.36],[97599,19,20.41],[97163,19,20.35],[96664,19,20.19],[99965,19.01,19.98],[100234,19.01,19.86],[99495,19.01,19.92],[98732,19,20.17],[97915,19,20.64],[97010,19,21.28],[95981,19,22.01],[94787,19,22.76],[93386,19,23.47],[91747,19,24.08],[89880,19,24.5],[87874,19,24.72],[90040,19,24.78],[91599,19,24.7],[92205,19,24.56],[92566,19,24.44],[92718,19,24.37],[92675,19,24.39],[92436,19,24.48],[91981,19,24.62],[91275,19,24.77],[90259,19,24.86],[88374,19,24.86],[89162,19,24.75],[90989,19,24.52],[92370,19,24.16],[93408,19,23.74],[94185,19,23.3],[94760,19,22.91],[95172,19,22.6],[95447,19,22.4],[95593,19,22.3],[95609,19,22.28],[95319,19,22.3],[94798,19,22.33],[95125,19,22.34],[95305,19,22.35],[95365,19,22.37],[95319,19,22.43],[95170,19,22.55],[94913,19,22.74],[94535,19,23],[94013,19,23.26],[93309,19,23.48],[92375,19,23.61],[92502,19,23.61],[93812,19,23.51],[94198,19,23.39],[94331,19,23.31],[94253,19,23.36],[93972,19,23.54],[93468,19,23.82],[92693,19,24.15],[91558,19,24.47],[89926,19,24.72],[87590,19,24.86],[73109,19,24.8],[76389,19.03,24.43],[85856,19.23,23.76],[92355,19.69,22.82],[97148,20.42,21.7],[101457,21.41,20.64],[106450,22.56,19.83],[113772,23.56,19.28],[126022,24.29,19],[142898,24.74,18.92],[145780,24.78,18.92],[124661,24.42,18.94],[112981,23.76,19.04],[106847,22.83,19.34],[103024,21.73,19.9],[100024,20.69,20.72],[96956,19.8,21.76],[92850,19.03,22.87],[85840,18.52,23.79],[71371,18.19,24.44],[44907,15.45,24.78],[49047,16.22,24.7],[73740,18.29,24.21],[87359,18.82,23.44],[94421,19.61,22.41],[99022,20.64,21.27],[103071,21.77,20.31],[107919,22.89,19.62],[115383,23.81,19.19],[128463,24.46,19.02],[142417,24.81,19],[130151,24.77,19],[119408,24.36,19.01],[111583,23.67,19.09],[106409,22.72,19.34],[102742,21.62,19.84],[99771,20.6,20.61],[96954,19.8,21.57],[93850,19.2,22.42],[90019,18.7,22.8],[85043,18.12,22.36],[88097,16.99,20.45],[94674,15.33,17.29],[95105,13.95,14.6],[95442,13.33,13.43],[95701,13.2,13.21],[95891,13.2,13.2],[96018,13.2,13.2],[96087,13.2,13.2],[96096,13.2,13.2],[96043,13.2,13.2],[95921,13.2,13.2],[96623,13.2,13.2],[97000,13.2,13.2],[96604,13.2,13.2],[96158,13.2,13.2],[95646,13.2,13.2],[95051,13.2,13.2],[94355,13.2,13.2],[93540,13.2,13.2],[92588,13.2,13.2],[91494,13.2,13.2],[90308,13.2,13.2],[90964,13.2,13.2],[92123,13.2,13.2],[93072,13.2,13.2],[93838,13.2,13.2],[94451,13.3,13.36],[94935,13.87,14.24],[95310,15.22,16.34],[95588,16.9,19],[95778,18.07,20.96],[95882,18.61,22],[94563,18.87,22.63],[92124,18.97,22.91],[93317,19,22.86],[94491,19,22.55],[95608,19,22.05],[96656,19.01,21.42],[97638,19.04,20.77],[98567,19.09,20.19],[99459,19.15,19.75],[100334,19.2,19.49],[101210,19.23,19.4],[100981,19.2,19.44],[98081,19.15,19.56],[98403,19.1,19.66],[98714,19.04,19.68],[99013,19.01,19.62],[99304,19.02,19.5],[99588,19.05,19.34],[99867,19.11,19.21],[100142,19.21,19.11],[100415,19.34,19.05],[100689,19.48,19.02],[100964,19.61,19],[101394,19.68,19],[101474,19.68,19],[101053,19.59,19.02],[100653,19.46,19.06],[100267,19.31,19.13],[99886,19.17,19.26],[99504,19.08,19.44],[99113,19.03,19.67],[98705,19.01,19.9],[98272,19.01,20.06],[97806,19.05,20.11],[97296,19.1,20.03],[97489,19.15,19.85],[102027,19.19,19.68],[100814,19.19,19.66],[99760,19.15,19.84],[98740,19.11,20.31],[97640,19.06,21.04],[96335,19.02,21.91],[94646,19,22.81],[92288,19,23.64],[88778,19,24.26],[83331,19,24.67],[79922,19,24.9],[86063,19,24.99],[87509,18.97,25],[86782,18.88,25],[83384,18.79,25],[74367,18.7,25],[50371,17.79,25],[54799,18.46,25],[76579,18.72,25],[85130,18.81,25],[88609,18.9,25],[89610,18.98,24.99],[87348,19,24.85],[73183,19.02,24.46],[84511,19.18,23.8],[91968,19.59,22.88],[97068,20.26,21.76],[101191,21.2,20.7],[105288,22.24,19.89],[110172,23.11,19.34],[116600,23.65,19.07],[109115,23.87,19],[104738,23.83,19],[105326,23.78,19],[106128,23.86,19],[107205,24.09,19],[108651,24.39,19],[110588,24.68,19],[113151,24.86,19],[116993,24.86,19],[115695,24.62,19],[111878,24.11,19.01],[108172,23.32,19.05],[104931,22.33,19.11],[102159,21.34,19.17],[99742,20.56,19.23],[97553,20.08,19.26],[100675,19.91,19.22],[102808,19.95,19.16],[102221,20,19.1],[101682,19.96,19.04],[101190,19.82,19.01],[100744,19.61,19.04],[100340,19.38,19.09],[99975,19.21,19.16],[99646,19.1,19.22],[99349,19.04,19.27],[99082,19.02,19.28]],"boxes":[[171.42,120],[171.42,124],[171.42,128],[171.42,132],[171.42,136],[688.9,120],[688.88,124],[688.87,128],[688.87,132],[688.87,136],[921.59,120],[921.63,124],[921.67,128],[921.67,132],[921.67,136],[1208.45,120],[1208.44,124],[1208.43,128],[1208.43,132],[1208.43,136],[1571.38,120],[1571.38,124],[1571.38,128],[1571.38,132],[1571.38,136],[1932.22,120],[1932.22,124],[1932.22,128],[1932.24,132],[1932.25,136]],"pads":[[1026.43,122,7.41,2.6],[1042.3,128,7.41,2.6],[1058.17,134,7.41,2.6],[1860.26,123.5,7.41,2.6],[1860.26,132.5,7.41,2.6],[1892.01,128,7.41,2.6],[468.77,123.7,7.41,2.6],[484.64,123.35,7.41,2.6]]};

const NEUTRAL = { f: 0, b: 0, s: 0, d: false, i: false, h: false, r: false, l: false };
// END SHARED COURSE DATA

// BEGIN SHARED RACE RULES
// Browser rules are generated from this section. Keep it independent of either track representation.
const RACE_RULES = {
  physicsHz: 60, countdownMs: 3500, finishWindowMs: 10000, loadingMinMs: 3000, loadingTimeoutMs: 15000,
  maxSpeed: 38, accel: 22, reverseSpeed: 12, brake: 45, coast: 8,
  boostAccel: 60, boostKick: 5, boostSpeed: 16, offroadSpeed: 0.45, overspeed: 16, offroadOverspeed: 48,
  gravity: 38, hopGravity: 40, hopVelocity: 4.8, wallImpact: 3, wallDriftCancel: 12, wallCooldown: 0.25,
  wallRestitution: 0.35, kartRestitution: 0.55, kartRadius: 1.3,
  kartHalfWidth: 0.85, kartHalfLength: 1.33, kartContactHeight: 1.05, bumpImpact: 2, bumpCooldown: 0.3,
  itemCooldown: 0.28, itemDraw: 1.6, itemDrawRecovery: 0.2,
  mushroomBoost: 1.3, hitProtection: 1.4, spinTime: 1.1, tumbleTime: 1.6,
  padBoost: 1, padCooldown: 0.35, trickBoost: 0.7, trickStrength: 0.8, rampCooldown: 0.6, rampMinSpeed: 6,
  driftMinSpeed: 9.6, driftCancelSpeed: 8, driftSteer: 0.22, driftSpeedFactor: 0.88,
  driftThresholds: [0.9, 1.9, 3.0], turboTimes: [0.55, 0.45, 0.5], turboStrength: [0.72, 0.86, 1],
};
const CLASS_SPEED = { easy: 0.86, normal: 1, hard: 1.14 };
const DIFFICULTY = {
  easy: { aiSpeedFactor: 0.86, aiSkill: 0.55, rubberBand: 0.08 },
  normal: { aiSpeedFactor: 0.94, aiSkill: 0.75, rubberBand: 0.12 },
  hard: { aiSpeedFactor: 1, aiSkill: 0.95, rubberBand: 0.16 },
};
const ONLINE_ITEM_CYCLE = ['mushroom', 'banana', 'green_shell', 'red_shell'];
const RACER_STATS = [
  { speed: 3, accel: 3, handling: 3, weight: 3 },
  { speed: 3, accel: 4, handling: 3, weight: 2 },
  { speed: 2, accel: 4, handling: 5, weight: 2 },
  { speed: 2, accel: 5, handling: 4, weight: 1 },
  { speed: 5, accel: 1, handling: 2, weight: 5 },
  { speed: 4, accel: 2, handling: 2, weight: 4 },
  { speed: 3, accel: 3, handling: 4, weight: 2 },
  { speed: 2, accel: 4, handling: 4, weight: 1 },
];
// Forward start as a fraction of the circuit, half-width and rise in meters.
const RAMP_LAYOUT = [[0.649, 10, 1.7], [0.244, 9, 1.5]];
const RAMP_SAMPLES = 2000;
const ROCKET_STARTS = { full: [1.2, 1], partial: [0.5, 0.7], stall: [0.9, 0] };

function physicsSubsteps(dtMs) {
  return Math.max(1, Math.ceil(dtMs * RACE_RULES.physicsHz / 1000 - 1e-9));
}

function rocketStart(heldMs) {
  if (heldMs < 200) return null;
  if (heldMs <= 950) return ROCKET_STARTS.full;
  if (heldMs <= 1300) return ROCKET_STARTS.partial;
  return ROCKET_STARTS.stall;
}
function statMultiplier(value, min, max) {
  return min + (max - min) * Math.min(1, Math.max(0, ((Number.isFinite(value) ? value : 3) - 1) / 4));
}
function kartTuning(stats) {
  return {
    maxSpeed: RACE_RULES.maxSpeed * statMultiplier(stats.speed, 0.93, 1.07),
    accel: RACE_RULES.accel * statMultiplier(stats.accel, 0.8, 1.28),
    turnRate: 2.15 * statMultiplier(stats.handling, 0.88, 1.14),
    driftCharge: statMultiplier(stats.handling, 0.92, 1.1),
    mass: statMultiplier(stats.weight, 0.75, 1.4),
  };
}
function roadTopSpeed(base, boost, offroad) {
  return (offroad && !boost ? base * RACE_RULES.offroadSpeed : base) + RACE_RULES.boostSpeed * boost;
}
function drivingSpeed(speed, top, accel, throttle, brake, boostAccel, spinDrag, offroad, dt) {
  if (boostAccel > 0) {
    if (speed < top) speed = Math.min(top, speed + boostAccel * dt);
  } else if (brake > 0 && brake >= throttle) {
    speed = speed > 0.5 ? Math.max(0, speed - RACE_RULES.brake * brake * dt)
      : Math.max(-RACE_RULES.reverseSpeed, speed - accel * 0.7 * brake * dt);
  } else if (throttle > 0) {
    if (speed < 0) speed = Math.min(0, speed + RACE_RULES.brake * throttle * dt) + (speed > -1 ? accel * throttle * dt : 0);
    else if (speed < top) speed = Math.min(top, speed + accel * Math.max(0.3, 1.6 - 1.2 * speed / Math.max(1, top)) * throttle * dt);
  } else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - RACE_RULES.coast * dt);
  if (spinDrag > 0) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - spinDrag * dt);
  if (speed > top) speed = Math.max(top, speed - (offroad && !boostAccel ? RACE_RULES.offroadOverspeed : RACE_RULES.overspeed) * dt);
  return speed;
}
function steeringRate(speed, tuning) {
  return tuning.turnRate * Math.min(1, Math.abs(speed) / 9) * (1 - 0.16 * Math.min(1, Math.abs(speed) / tuning.maxSpeed));
}
function canStartDrift(speed, steer) {
  return speed > RACE_RULES.driftMinSpeed && Math.abs(steer) > RACE_RULES.driftSteer;
}
function driftChargeFor(charge, steerIntoDrift, multiplier, dt, assist) {
  const rate = 1 + steerIntoDrift * (steerIntoDrift < 0 ? 0.3 : 0.4);
  const next = charge + rate * multiplier * dt;
  return assist ? Math.min(RACE_RULES.driftThresholds[1], next) : next;
}
function driftLevelFor(charge, assist) {
  const max = assist ? 2 : RACE_RULES.driftThresholds.length;
  let level = 0;
  while (level < max && charge >= RACE_RULES.driftThresholds[level]) level++;
  return level;
}
function driftBlendFor(seconds) {
  const t = Math.min(1, seconds / 0.15);
  return t * t * (3 - 2 * t);
}
function driftTopSpeed(roadTop, entrySpeed, driftingFor) {
  const entry = Math.min(roadTop, entrySpeed > 0 ? entrySpeed : roadTop);
  const target = Math.max(Math.min(entry, RACE_RULES.driftMinSpeed + 1.5), entry * RACE_RULES.driftSpeedFactor);
  return entry + (target - entry) * driftBlendFor(driftingFor);
}
function driftYawFor(yaw, dir, steer, turnRate, blend) {
  return yaw + (dir * 0.54 * (1 + steer * dir) * turnRate * 1.08 - yaw) * blend;
}
function driftGripFor(blend) { return 13 + (4.9 - 13) * blend; }
function driftPushFor(steerIntoDrift) { return 0.055 * (1 + Math.min(0, steerIntoDrift)); }
function assistStrength(lateral, predictedLateral, edge) {
  if (Math.abs(predictedLateral) <= Math.abs(lateral) + 0.25) return 0;
  const t = Math.min(1, Math.max(0, (Math.abs(predictedLateral) - (edge - 1.6)) / 2.4));
  return t * t * (3 - 2 * t);
}
function wallParallelKeep(impact) { return 1 - 0.12 * Math.min(1, impact / 12); }
function kartDriftYaw(dir, steer) { return -dir * 0.42 * (0.85 + 0.15 * steer * dir); }
function kartWallReach(forwardTowardWall) {
  const n = Math.min(1, Math.abs(forwardTowardWall));
  return RACE_RULES.kartHalfLength * n + RACE_RULES.kartHalfWidth * Math.sqrt(1 - n * n);
}
function kartContactAllowed(spin, stall, respawn) { return !(respawn > 0 || spin > 0 && !stall); }
function kartImpactImpulse(impact, ma, mb) { return (1 + RACE_RULES.kartRestitution) * impact / (1 / ma + 1 / mb); }

// SAT on the two chassis footprints. Sweeping their relative translation catches fast crossings between ticks.
function kartHullContact(x, y, ax, ay, bx, by, scaleA = 1, scaleB = 1, oldX = x, oldY = y) {
  const { kartHalfLength: length, kartHalfWidth: width } = RACE_RULES;
  let entry = 0, exit = 1, depth = Infinity, initiallyOverlapping = true;
  let nx = 0, ny = 0, sweepX = 0, sweepY = 0;
  for (const [fx, fy] of [[ax, ay], [-ay, ax], [bx, by], [-by, bx]]) {
    const reach = scaleA * (length * Math.abs(fx * ax + fy * ay) + width * Math.abs(fx * ay - fy * ax)) +
      scaleB * (length * Math.abs(fx * bx + fy * by) + width * Math.abs(fx * by - fy * bx));
    const past = oldX * fx + oldY * fy;
    const now = x * fx + y * fy;
    initiallyOverlapping &&= Math.abs(past) < reach;
    const overlap = reach - Math.abs(now);
    if (overlap < depth) {
      depth = overlap;
      const sign = now < 0 ? -1 : 1;
      nx = fx * sign; ny = fy * sign;
    }
    const delta = now - past;
    if (Math.abs(delta) < 1e-6) {
      if (Math.abs(past) >= reach) return null;
    } else {
      const near = (Math.sign(delta) * -reach - past) / delta;
      const far = (Math.sign(delta) * reach - past) / delta;
      if (near >= entry) {
        entry = near;
        sweepX = -Math.sign(delta) * fx; sweepY = -Math.sign(delta) * fy;
      }
      exit = Math.min(exit, far);
      if (entry > exit) return null;
    }
  }
  if (!initiallyOverlapping) return { nx: sweepX, ny: sweepY, depth: 0.001, time: entry };
  return depth > 0 ? { nx, ny, depth, time: 1 } : null;
}

function circleSweep(x, y, dx, dy, radius) {
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, b = x * dx + y * dy;
  const discriminant = b * b - a * c;
  if (!a || b >= 0 || discriminant < 0) return Infinity;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t <= 1 ? t : Infinity;
}

function boxSweep(x, y, dx, dy, halfX, halfY) {
  if ((!dx && Math.abs(x) > halfX) || (!dy && Math.abs(y) > halfY)) return Infinity;
  const x0 = dx ? (-halfX - x) / dx : -Infinity, x1 = dx ? (halfX - x) / dx : Infinity;
  const y0 = dy ? (-halfY - y) / dy : -Infinity, y1 = dy ? (halfY - y) / dy : Infinity;
  const entry = Math.max(0, Math.min(x0, x1), Math.min(y0, y1));
  return entry <= Math.min(1, Math.max(x0, x1), Math.max(y0, y1)) ? entry : Infinity;
}

function kartHullHit(x, y, dx, dy, fx, fy, radius, scale = 1) {
  const length = RACE_RULES.kartHalfLength * scale, width = RACE_RULES.kartHalfWidth * scale;
  const f = x * fx + y * fy, s = y * fx - x * fy;
  const df = dx * fx + dy * fy, ds = dy * fx - dx * fy;
  if (boxSweep(f, s, df, ds, length + radius, width + radius) === Infinity) return Infinity;
  const time = Math.min(boxSweep(f, s, df, ds, length + radius, width), boxSweep(f, s, df, ds, length, width + radius));
  if (time === 0) return time;
  return Math.min(time, circleSweep(f + length, s + width, df, ds, radius), circleSweep(f + length, s - width, df, ds, radius),
    circleSweep(f - length, s + width, df, ds, radius), circleSweep(f - length, s - width, df, ds, radius));
}
function jumpVelocity(speed) { return 9.5 + 0.17 * speed; }
function hopHeight(seconds = 0) { return Math.max(0, seconds * (RACE_RULES.hopVelocity - RACE_RULES.hopGravity * seconds * 0.5)); }
function rampSampleCount(stepSize) { return Math.max(4, Math.round(9 / stepSize)); }
// END SHARED RACE RULES

const LIMIT = 90000;
const BANANA_GRACE = 550;
const BANANA_LIFETIME = 16000;
const BANANA_LIMIT = 20;
const TRAIL_DISTANCE = 2.45;
const SHELL_LIMIT = 20;
const ITEM_BOX_ITEMS = ['mushroom', 'banana', 'mushroom', 'green_shell', 'banana', 'mushroom', 'red_shell', 'banana', 'mushroom'];

// BEGIN SHARED TRACK MATH
function clamp(value, low, high) { return Math.min(high, Math.max(low, value)); }
function wrap(value, size) { return ((value % size) + size) % size; }
function mix(a, b, t) { return a + (b - a) * t; }
function street(distance, reversed) {
  const p = wrap(reversed ? -distance : distance, COURSE.length) / COURSE.length * COURSE.road.length;
  const index = Math.floor(p);
  const a = COURSE.road[index], b = COURSE.road[(index + 1) % COURSE.road.length];
  const curve = (mix(a[0], b[0], p - index) - 100000) / 1000000;
  const left = mix(a[1], b[1], p - index);
  const right = mix(a[2], b[2], p - index);
  return reversed ? [-curve, right, left] : [curve, left, right];
}
// END SHARED TRACK MATH
function loopDelta(to, from) { return wrap(to - from + COURSE.length / 2, COURSE.length) - COURSE.length / 2; }
function itemKind(item) { return item === true ? 'mushroom' : ITEM_BOX_ITEMS.includes(item) ? item : null; }
function canContact(racer) { return racer.finish === null && !racer.abandoned && kartContactAllowed(racer.spin, racer.stall, racer.respawn); }
function valid(input) {
  return input && typeof input === 'object' && !Array.isArray(input) &&
    Number.isFinite(input.f) && Number.isFinite(input.b) && Number.isFinite(input.s) &&
    input.f >= 0 && input.f <= 1 && input.b >= 0 && input.b <= 1 && Math.abs(input.s) <= 1 &&
    typeof input.d === 'boolean' && typeof input.i === 'boolean' &&
    (input.p === undefined || typeof input.p === 'boolean') &&
    (input.q === undefined || (Number.isSafeInteger(input.q) && input.q > 0)) &&
    (input.h === undefined || typeof input.h === 'boolean') && (input.r === undefined || typeof input.r === 'boolean') &&
    (input.l === undefined || typeof input.l === 'boolean') &&
    (input.ping === undefined || (Number.isSafeInteger(input.ping) && input.ping > 0));
}
function driver(seat, name = null) {
  return { name, characterIndex: seat % 8, bot: false, abandoned: false, at: -8 - Math.floor(seat / 2) * 5.2,
    lat: seat % 2 ? 4.5 : -4.5, angle: 0, speed: 0, slip: 0,
    steer: 0, throttle: 0, input: NEUTRAL, inputAck: 0, inputClock: 0, silence: 0, drift: 0, charge: 0, level: 0,
    hop: 0, bodyYaw: 0, driftTime: 0, driftEntrySpeed: 0, driftArmed: false, assist: 0, item: null, reserveItem: null, itemCooldown: 0,
    pickupCount: 0, pickupSlot: 0, pickupBox: 0, drawUntil: 0, awardCount: 0, awardItem: null,
    itemUseCount: 0, itemUsed: null, trailingItem: null, itemBlockCount: 0, blockAt: 0, blockLat: 0,
    boost: 0, boostKind: '', boostCount: 0, boostStrength: 1, padLock: 0, launchHeldAt: null,
    airHeight: 0, airVy: 0, rampLock: false, rampCooldown: 0, driftHeld: false, trickTime: null,
    jumpCount: 0, landCount: 0, landImpact: 0,
    spin: 0, spinDuration: 0, stall: false, invuln: 0, respawn: 0, hitCount: 0, hitBy: -1, hitItem: null,
    bumpCooldown: 0, bumpCount: 0, bumpWith: -1, bumpImpact: 0, bumpClock: 0,
    wallCooldown: 0, wallCount: 0, wallImpact: 0,
    lap: 1, lapStarted: 0, bestLap: null, finish: null };
}

function validCharacter(index) { return Number.isInteger(index) && index >= 0 && index < 8; }

function changeDriver(state, racers, seat) {
  if (!state.pendingInputs) return { ...state, racers };
  const pendingInputs = state.pendingInputs.map((actions, index) => index === seat ? [] : actions);
  return { ...state, racers, pendingInputs };
}

export function initial(seats, rng, setup) {
  const selectedCharacters = setup?.characters ?? [];
  const remainingCharacters = Array.from({ length: 8 }, (_, index) => index)
    .filter(index => !selectedCharacters.includes(index));
  const racers = Array.from({ length: seats }, (_, seat) => {
    const racer = driver(seat);
    const selected = selectedCharacters[seat];
    racer.characterIndex = validCharacter(selected) ? selected : remainingCharacters.shift() ?? racer.characterIndex;
    return racer;
  });
  return { racers, boxes: COURSE.boxes.map(() => 0), bananas: [], nextBananaId: 1, shells: [], nextShellId: 1,
    ...(setup?.startGate === 'waiting' || setup?.startGate === 'loading'
      ? { staging: { phase: setup.startGate, ms: 0, ready: racers.map(() => false) } } : {}),
    clock: 0, elapsed: 0, finishDeadline: null, length: COURSE.length, difficulty: Object.hasOwn(CLASS_SPEED, setup?.difficulty) ? setup.difficulty : 'normal',
    reversed: setup?.map === 'palm-cove-reverse',
    driveMode: setup?.driveMode === 'assist' ? 'assist' : 'manual',
    laps: [1, 3, 5].includes(setup?.laps) ? setup.laps : 1, done: false };
}

export function onJoin(state, seat, player) {
  const racers = state.racers.slice();
  const current = racers[seat];
  const computer = player?.bot === true;
  const activeSeat = state.clock > 0 || (current.bot && !computer);
  const name = computer ? `CPU ${seat + 1}`
    : typeof player?.name === 'string' ? player.name.slice(0, 30) : `Racer ${seat + 1}`;
  racers[seat] = { ...(activeSeat ? current : driver(seat)), name,
    characterIndex: !activeSeat && validCharacter(player?.characterIndex) ? player.characterIndex : current.characterIndex,
    bot: computer, abandoned: false, input: NEUTRAL, silence: 0 };
  return changeDriver(state, racers, seat);
}

export function onLeave(state, seat) {
  if (state.done) return state;
  const racers = state.racers.slice();
  if (state.clock > 0 || racers.every(racer => racer.name !== null)) {
    racers[seat] = { ...racers[seat], abandoned: true, input: NEUTRAL, speed: 0, slip: 0,
      drift: 0, driftEntrySpeed: 0, charge: 0, level: 0, boost: 0, trailingItem: null, drawUntil: 0 };
  } else {
    racers[seat] = driver(seat);
  }
  return changeDriver(state, racers, seat);
}

function consumeSlot(racer) {
  racer.item = racer.reserveItem;
  racer.reserveItem = null;
  racer.trailingItem = null;
  racer.itemCooldown = RACE_RULES.itemCooldown;
  if (racer.drawUntil > 0) racer.pickupSlot = 0;
}

function completeItemDraw(racer, seat, elapsed) {
  if (!(racer.drawUntil > 0) || elapsed < racer.drawUntil) return;
  const index = (racer.pickupCount - 1 + seat + Math.floor(racer.pickupBox / 5)) % ITEM_BOX_ITEMS.length;
  const item = ITEM_BOX_ITEMS[index];
  if (racer.pickupSlot === 1) racer.reserveItem = item;
  else {
    racer.item = item;
    racer.itemCooldown = Math.max(racer.itemCooldown, RACE_RULES.itemDrawRecovery);
  }
  racer.drawUntil = 0;
  racer.awardItem = item;
  racer.awardCount = (racer.awardCount ?? 0) + 1;
}

function trailingPosition(racer) {
  return { at: racer.at - Math.cos(racer.angle) * TRAIL_DISTANCE,
    lat: racer.lat - Math.sin(racer.angle) * TRAIL_DISTANCE };
}

function consumeItem(racer, seat, elapsed, classSpeed, room) {
  const item = racer.item;
  consumeSlot(racer);
  racer.itemUseCount = (racer.itemUseCount ?? 0) + 1;
  racer.itemUsed = item;
  if (item === 'mushroom') {
    boost(racer, RACE_RULES.mushroomBoost, 'item', classSpeed);
    return;
  }
  if (item !== 'banana') {
    addShell(item, racer, seat, elapsed, room);
    return;
  }
  const at = wrap(racer.at - Math.cos(racer.angle) * 3, COURSE.length);
  const [, left, right] = street(at, room.reversed);
  const lat = clamp(racer.lat - Math.sin(racer.angle) * 3, -left + 0.75, right - 0.75);
  if (room.bananas.length >= BANANA_LIMIT) room.bananas.shift();
  room.bananas.push({ id: room.nextBananaId++, owner: seat, at, lat, born: elapsed, expires: elapsed + BANANA_LIFETIME });
}

// BEGIN SHARED KART MOTION
function boost(racer, seconds, kind, classSpeed, strength = 1) {
  racer.boostStrength = racer.boost > 0 ? Math.max(racer.boostStrength ?? 1, strength) : strength;
  racer.boost = Math.max(racer.boost, seconds);
  racer.boostKind = kind;
  racer.boostCount++;
  const top = roadTopSpeed(kartTuning(RACER_STATS[racer.characterIndex]).maxSpeed * classSpeed, strength, false);
  if (racer.speed < top) racer.speed = Math.min(top, racer.speed + RACE_RULES.boostKick * strength);
}

function rampRise(at, lateral, reversed) {
  const spacing = COURSE.length / RAMP_SAMPLES;
  const length = rampSampleCount(spacing) * spacing;
  for (const [fraction, halfWidth, height] of RAMP_LAYOUT) {
    const start = fraction * COURSE.length;
    const entrance = reversed ? -start - length : start;
    const distance = wrap(at - entrance, COURSE.length);
    if (distance <= length && Math.abs(lateral) <= halfWidth) return height * distance / length;
  }
  return -1;
}

function updateJump(racer, previousAt, seconds, disabled, classSpeed, reversed) {
  const rise = rampRise(racer.at, racer.lat, reversed);
  if (rise < 0) racer.rampLock = false;
  if (racer.airHeight > 0) {
    const gravity = RACE_RULES.gravity;
    racer.airHeight += (racer.airVy - gravity * seconds / 2) * seconds;
    racer.airVy -= gravity * seconds;
    if (racer.airHeight > Math.max(0, rise)) {
      if (racer.trickTime !== null) racer.trickTime += seconds;
      return;
    }
    racer.landImpact = Math.max(0, -racer.airVy);
    racer.landCount = (racer.landCount ?? 0) + 1;
    racer.airHeight = racer.airVy = 0;
    if (racer.trickTime !== null && !disabled) boost(racer, RACE_RULES.trickBoost, 'trick', classSpeed, RACE_RULES.trickStrength);
    racer.trickTime = null;
  } else if (!disabled && !racer.rampLock && !(racer.rampCooldown > 0) && rise >= 0 && racer.at > previousAt && racer.speed > RACE_RULES.rampMinSpeed) {
    racer.airHeight = rise + 0.05;
    racer.airVy = jumpVelocity(racer.speed);
    racer.trickTime = null;
    racer.rampLock = true;
    racer.rampCooldown = RACE_RULES.rampCooldown;
    racer.hop = 0;
    racer.jumpCount = (racer.jumpCount ?? 0) + 1;
  }
}

function endDrift(racer) {
  racer.drift = racer.driftTime = racer.driftEntrySpeed = racer.charge = racer.level = 0;
  racer.driftArmed = false;
}

function prepareDriver(racer, seconds, disabled, smart, classSpeed, driftPressed = false) {
  const { f, s, d } = disabled ? NEUTRAL : racer.input;
  const airborne = racer.airHeight > 0;
  const pressed = !disabled && (driftPressed || d && !racer.driftHeld);
  racer.driftHeld = racer.input.d;
  if (pressed && airborne && racer.trickTime === null) racer.trickTime = 0;
  const offroad = Math.abs(racer.lat) > 12;
  racer.steer = s;
  racer.throttle = f;
  racer.boost = Math.max(0, racer.boost - seconds);
  racer.padLock = Math.max(0, racer.padLock - seconds);
  racer.hop = Math.max(0, racer.hop - seconds);
  racer.rampCooldown = Math.max(0, (racer.rampCooldown ?? 0) - seconds);
  racer.wallCooldown = Math.max(0, (racer.wallCooldown ?? 0) - seconds);
  racer.itemCooldown = Math.max(0, (racer.itemCooldown ?? 0) - seconds);
  racer.spin = Math.max(0, (racer.spin ?? 0) - seconds);
  if (!racer.spin) racer.stall = false;
  racer.invuln = Math.max(0, (racer.invuln ?? 0) - seconds);
  racer.respawn = Math.max(0, (racer.respawn ?? 0) - seconds);
  racer.bumpCooldown = Math.max(0, (racer.bumpCooldown ?? 0) - seconds);
  if (pressed && !airborne && !racer.hop && !racer.drift) {
    racer.hop = 2 * RACE_RULES.hopVelocity / RACE_RULES.hopGravity;
    racer.driftArmed = d;
  }
  if (smart && pressed && d && !racer.drift) racer.driftArmed = true;
  if (!d || airborne && !smart) racer.driftArmed = false;
  if (racer.driftArmed && !airborne && (!smart || !racer.hop) && canStartDrift(racer.speed, s)) {
    racer.drift = Math.sign(s);
    racer.driftEntrySpeed = racer.speed;
    racer.driftArmed = false;
  }
  if (racer.drift && (!d || racer.speed < RACE_RULES.driftCancelSpeed)) {
    if (!d && !disabled && racer.level) boost(racer, RACE_RULES.turboTimes[racer.level - 1], 'miniTurbo', classSpeed, RACE_RULES.turboStrength[racer.level - 1]);
    endDrift(racer);
  }
  if (racer.drift) {
    racer.driftTime = (racer.driftTime ?? 0) + seconds;
    if (!airborne && !racer.hop && !offroad) {
      const tuning = kartTuning(RACER_STATS[racer.characterIndex]);
      racer.charge = driftChargeFor(racer.charge, s * racer.drift, tuning.driftCharge, seconds, smart);
      racer.level = driftLevelFor(racer.charge, smart);
    }
  }
}

function advanceDriver(racer, seconds, elapsed, laps, disabled, smart, classSpeed, reversed) {
  const { f, b, s } = disabled ? NEUTRAL : racer.input;
  const [curve, left, right] = street(racer.at, reversed);
  const offroad = Math.abs(racer.lat) > 12;
  const airborne = racer.airHeight > 0;
  const tuning = kartTuning(RACER_STATS[racer.characterIndex]);
  const boosting = racer.boost > 0;
  let top = roadTopSpeed(tuning.maxSpeed * classSpeed, boosting ? racer.boostStrength ?? 1 : 0, offroad);
  let speed = racer.speed;
  if (!airborne) {
    if (racer.drift && !boosting && !offroad) top = driftTopSpeed(top, racer.driftEntrySpeed, racer.driftTime);
    const spinDrag = racer.spin > 0 ? (racer.hitItem && racer.hitItem !== 'banana' && !racer.stall ? 30 : 22) : 0;
    speed = drivingSpeed(speed, top, tuning.accel, f, b, boosting ? RACE_RULES.boostAccel : 0, spinDrag, offroad, seconds);
  }

  const turnRate = steeringRate(speed, tuning);
  const blend = racer.drift ? driftBlendFor(racer.driftTime ?? 0) : 0;
  racer.bodyYaw = mix(racer.bodyYaw ?? 0, kartDriftYaw(racer.drift, s), 1 - Math.exp(-10 * seconds));
  let yaw = s * turnRate * (speed < -0.5 ? -1 : 1);
  if (racer.drift) yaw = driftYawFor(yaw, racer.drift, s, turnRate, blend);
  else if (racer.hop > 0) yaw *= 1.15;
  if (airborne) yaw *= 0.4;

  const along = Math.cos(racer.angle) * speed - Math.sin(racer.angle) * racer.slip;
  const side = Math.sin(racer.angle) * speed + Math.cos(racer.angle) * racer.slip;
  const follow = curve * along / clamp(1 - curve * racer.lat, 0.6, 1.4);
  const lookAhead = racer.drift ? 0.6 : 0.5;
  const future = racer.lat + side * lookAhead + (yaw - follow) * speed * lookAhead ** 2 * 0.5;
  const danger = !airborne && !disabled && smart && speed > 3 ? assistStrength(racer.lat, future, 12 - RACE_RULES.kartRadius) : 0;
  if (danger) {
    const safeHeading = -Math.sign(future) * 0.32;
    const correction = clamp((safeHeading - racer.angle) * 3.5 + follow, -turnRate, turnRate);
    yaw = mix(yaw, correction, danger);
    speed -= Math.min(Math.max(0, speed - 13), danger * RACE_RULES.brake * 0.5 * seconds);
  }
  racer.assist = danger;
  const turn = yaw * seconds;
  racer.angle = wrap(racer.angle + turn - follow * seconds + Math.PI, Math.PI * 2) - Math.PI;
  const grip = airborne ? 0.4 : racer.spin > 0 ? 3 : driftGripFor(blend);
  racer.slip = (racer.slip * Math.cos(turn) - speed * Math.sin(turn)) * Math.exp(-grip * seconds);
  if (racer.drift && !airborne) racer.slip -= racer.drift * Math.abs(speed) * driftPushFor(s * racer.drift) * seconds * blend;
  racer.lat += (Math.sin(racer.angle) * speed + Math.cos(racer.angle) * racer.slip) * seconds;
  const hullWidth = kartWallReach(Math.sin(racer.angle - racer.bodyYaw));
  const wall = clamp(racer.lat, -left + hullWidth, right - hullWidth);
  if (wall !== racer.lat) {
    const outward = Math.sign(racer.lat - wall);
    racer.lat = wall;
    const cs = Math.cos(racer.angle), sn = Math.sin(racer.angle);
    const impact = outward * (sn * speed + cs * racer.slip);
    if (impact > 0) {
      const parallel = (cs * speed - sn * racer.slip) * wallParallelKeep(impact);
      const rebound = -outward * impact * RACE_RULES.wallRestitution;
      if (Math.abs(parallel) > 4 && outward * sn < 0.75 && outward * sn > 0) {
        racer.angle = mix(racer.angle, parallel > 0 ? 0 : Math.sign(racer.angle) * Math.PI, 0.35);
      }
      speed = Math.cos(racer.angle) * parallel + Math.sin(racer.angle) * rebound;
      racer.slip = -Math.sin(racer.angle) * parallel + Math.cos(racer.angle) * rebound;
      if (impact > RACE_RULES.wallImpact && !racer.wallCooldown) {
        racer.wallCooldown = RACE_RULES.wallCooldown;
        racer.wallCount = (racer.wallCount ?? 0) + 1;
        racer.wallImpact = impact;
        if (racer.drift && impact > RACE_RULES.wallDriftCancel) endDrift(racer);
      }
    }
  }
  racer.speed = speed;
  const previousAt = racer.at;
  racer.at = Math.max(-35, racer.at + (Math.cos(racer.angle) * speed - Math.sin(racer.angle) * racer.slip) * seconds / clamp(1 - curve * racer.lat, 0.6, 1.4));
  updateJump(racer, previousAt, seconds, disabled, classSpeed, reversed);
  const line = COURSE.length * racer.lap;
  if (racer.at >= line) {
    const crossedAt = Math.round(elapsed - seconds * 1000 * (racer.at - line) / Math.max(0.001, racer.at - previousAt));
    racer.bestLap = Math.min(racer.bestLap ?? Infinity, crossedAt - racer.lapStarted);
    racer.lapStarted = crossedAt;
    if (racer.lap === laps) {
      racer.finish = crossedAt;
      racer.trailingItem = null;
      racer.drawUntil = 0;
      racer.at = line;
      racer.speed = 0;
      racer.slip = 0;
      return;
    }
    racer.lap++;
  }
}
// END SHARED KART MOTION

function launch(racer, previousClock, clock, classSpeed) {
  const COUNTDOWN = RACE_RULES.countdownMs;
  if (previousClock > COUNTDOWN) return;
  if (racer.input.f <= 0.5) racer.launchHeldAt = null;
  else racer.launchHeldAt ??= previousClock;
  if (clock <= COUNTDOWN || racer.launchHeldAt === null) return;
  const held = COUNTDOWN - racer.launchHeldAt;
  racer.launchHeldAt = null;
  const start = rocketStart(held);
  if (!start) return;
  const [seconds, strength] = start;
  if (strength) boost(racer, seconds, 'start', classSpeed, strength);
  else {
    racer.spin = racer.spinDuration = seconds;
    racer.stall = true;
  }
}

function clearance(racer, reversed) {
  return racer.airHeight > 0 ? racer.airHeight - Math.max(0, rampRise(racer.at, racer.lat, reversed)) : 0;
}

function move(racer, seat, seconds, itemPressed, itemReleased, driftPressed, elapsed, room) {
  const disabled = racer.spin > 0 || racer.respawn > 0;
  const itemReady = !disabled && racer.item && !(racer.itemCooldown > 0);
  const smart = room.driveMode === 'assist';
  const classSpeed = CLASS_SPEED[room.difficulty];
  prepareDriver(racer, seconds, disabled, smart, classSpeed, driftPressed);
  if (!itemReady || (racer.trailingItem && racer.trailingItem !== racer.item)) racer.trailingItem = null;
  else if (racer.trailingItem && !racer.input.h) {
    racer.trailingItem = null;
    if (itemReleased) consumeItem(racer, seat, elapsed, classSpeed, room);
  } else if (!racer.trailingItem && itemPressed) {
    if (racer.input.h && racer.item !== 'mushroom') racer.trailingItem = racer.item;
    else consumeItem(racer, seat, elapsed, classSpeed, room);
  }
  advanceDriver(racer, seconds, elapsed, room.laps, disabled, smart, classSpeed, room.reversed);
  if (racer.finish !== null) return;
  // The start, item boxes and boost pads occupy the same world positions in either direction.
  const at = wrap(room.reversed ? -racer.at : racer.at, COURSE.length);
  const lat = room.reversed ? -racer.lat : racer.lat;
  if (!disabled && !(racer.airHeight > 0) && !racer.padLock) {
    for (const [start, lateral, length, width] of COURSE.pads) {
      if (wrap(at - start, COURSE.length) < length && Math.abs(lat - (lateral - 128)) < width) {
        boost(racer, RACE_RULES.padBoost, 'pad', classSpeed);
        racer.padLock = RACE_RULES.padCooldown;
        break;
      }
    }
  }
  if (!disabled && !racer.reserveItem && !racer.drawUntil && clearance(racer, room.reversed) < 2.25) {
    for (let index = 0; index < COURSE.boxes.length; index++) {
      const [atBox, latBox] = COURSE.boxes[index];
      if (room.boxes[index] <= elapsed && Math.hypot(loopDelta(at, atBox), lat - (latBox - 128)) < 2.7) {
        racer.pickupSlot = racer.item ? 1 : 0;
        racer.pickupBox = index;
        racer.pickupCount = (racer.pickupCount ?? 0) + 1;
        racer.drawUntil = elapsed + RACE_RULES.itemDraw * 1000;
        room.boxes[index] = elapsed + 4200;
        break;
      }
    }
  }
  completeItemDraw(racer, seat, elapsed);
}

function itemChassis(previous, racer, reversed) {
  const [curve] = street(racer.at, reversed);
  const heading = racer.angle - (racer.bodyYaw ?? 0);
  return {
    at: previous.at, lat: previous.lat, along: racer.at - previous.at, side: racer.lat - previous.lat,
    scale: clamp(1 - curve * racer.lat, 0.6, 1.4), fx: Math.cos(heading), fy: Math.sin(heading),
    fromHeight: clearance(previous, reversed) + hopHeight(previous.hop), toHeight: clearance(racer, reversed) + hopHeight(racer.hop),
  };
}

function itemChassisContact(from, along, side, chassis) {
  const x = loopDelta(from.at, chassis.at), y = from.lat - chassis.lat;
  const dx = along - chassis.along, dy = side - chassis.side;
  if (Math.abs(x) > 3.5 + Math.abs(dx) || Math.abs(y) > 2.5 + Math.abs(dy)) return Infinity;
  const time = kartHullHit(x * chassis.scale, y, dx * chassis.scale, dy, chassis.fx, chassis.fy, 0.75);
  if (time === Infinity) return time;
  const verticalGap = mix(chassis.fromHeight, chassis.toHeight, time);
  return verticalGap < 1.25 ? time : Infinity;
}

function hitBananas(racers, previous, chassis, bananas, elapsed) {
  for (let i = bananas.length - 1; i >= 0; i--) {
    const banana = bananas[i];
    for (const [seat, racer] of racers.entries()) {
      if (!canContact(racer) || racer.invuln > 0 || !canContact(previous[seat])) continue;
      if (seat === banana.owner && elapsed - banana.born < BANANA_GRACE) continue;
      if (itemChassisContact(banana, 0, 0, chassis[seat]) === Infinity) continue;
      hitRacer(racer, banana.owner, 'banana');
      bananas.splice(i, 1);
      break;
    }
  }
}

function hitRacer(racer, owner, item) {
  const spin = item === 'banana';
  const stun = spin ? RACE_RULES.spinTime : RACE_RULES.tumbleTime;
  racer.spin = racer.spinDuration = stun;
  racer.stall = false;
  racer.invuln = stun + RACE_RULES.hitProtection;
  racer.hitCount = (racer.hitCount ?? 0) + 1;
  racer.hitBy = owner;
  racer.hitItem = item;
  racer.trailingItem = null;
  racer.speed *= spin ? 0.45 : 0.12;
  racer.slip *= spin ? 0.45 : 0.12;
  racer.boost = racer.hop = 0;
  endDrift(racer);
}

function addShell(type, racer, seat, elapsed, room) {
  const back = racer.input.l === true;
  const angle = racer.angle + (back ? Math.PI : 0);
  const at = wrap(racer.at + Math.cos(angle) * 2.7, COURSE.length);
  const [, left, right] = street(at, room.reversed);
  const lat = clamp(racer.lat + Math.sin(angle) * 2.7, -left + 0.75, right - 0.75);
  let target = -1, nearest = Infinity;
  if (type === 'red_shell' && !back) {
    for (const [index, opponent] of room.racers.entries()) {
      if (index === seat || !canContact(opponent)) continue;
      const ahead = loopDelta(opponent.at, racer.at);
      if (ahead > 0 && ahead < nearest) { target = index; nearest = ahead; }
    }
  }
  if (room.shells.length >= SHELL_LIMIT) room.shells.shift();
  room.shells.push({ id: room.nextShellId++, type, owner: seat, at, lat, angle, target,
    speed: (type === 'red_shell' ? 58 : 62) + (back ? 0 : Math.max(0, racer.speed) * 0.35),
    bounces: 0, born: elapsed, expires: elapsed + (type === 'red_shell' ? 11000 : 8000) });
}

function shellContact(from, shell, start, end, radius) {
  const x = loopDelta(from.at, start.at), y = from.lat - start.lat;
  const dx = loopDelta(shell.at, from.at) - loopDelta(end.at, start.at);
  const dy = (shell.lat - from.lat) - (end.lat - start.lat);
  return circleSweep(x, y, dx, dy, radius);
}

function moveShells(racers, previous, hulls, items, elapsed, seconds, reversed) {
  for (let index = items.shells.length - 1; index >= 0; index--) {
    const shell = items.shells[index];
    const from = { at: shell.at, lat: shell.lat };
    const [curve] = street(from.at, reversed);
    const target = racers[shell.target];
    if (target && canContact(target)) {
      const ahead = Math.max(3, loopDelta(target.at, from.at));
      shell.angle = Math.atan(clamp((target.lat - from.lat) / ahead, -0.72, 0.72));
    } else shell.angle -= curve * Math.cos(shell.angle) * shell.speed * seconds;
    shell.at = wrap(from.at + Math.cos(shell.angle) * shell.speed * seconds, COURSE.length);
    shell.lat = from.lat + Math.sin(shell.angle) * shell.speed * seconds;
    const [, left, right] = street(shell.at, reversed);
    const roadLat = clamp(shell.lat, -left + 0.75, right - 0.75);
    if (roadLat !== shell.lat) {
      shell.lat = roadLat;
      shell.angle = -shell.angle;
      if (++shell.bounces > (shell.type === 'red_shell' && shell.target < 0 ? 0 : 5)) { items.shells.splice(index, 1); continue; }
    }

    const along = loopDelta(shell.at, from.at), side = shell.lat - from.lat;
    let time = Infinity, struckSeat = -1, blocked = false, struckBanana = -1;
    for (const [seat, racer] of racers.entries()) {
      if (!canContact(racer) || (seat === shell.owner && elapsed - shell.born < BANANA_GRACE)) continue;
      const chassis = racer.invuln > 0 ? Infinity : itemChassisContact(from, along, side, hulls[seat]);
      let guard = racer.trailingItem && seat !== shell.owner
        ? shellContact(from, shell, trailingPosition(previous[seat]), trailingPosition(racer), 1.4) : Infinity;
      if (guard < Infinity && mix(clearance(previous[seat], reversed), clearance(racer, reversed), guard) >= 1.45) guard = Infinity;
      const contact = Math.min(chassis, guard);
      if (contact < time) {
        time = contact; struckSeat = seat; blocked = guard <= chassis;
      }
    }
    for (const [id, banana] of items.bananas.entries()) {
      const contact = shellContact(from, shell, banana, banana, 1.4);
      if (contact < time) { time = contact; struckBanana = id; }
    }
    if (struckBanana >= 0) items.bananas.splice(struckBanana, 1);
    else if (struckSeat >= 0) {
      const racer = racers[struckSeat];
      if (blocked) {
        const position = trailingPosition(racer);
        racer.blockAt = position.at;
        racer.blockLat = position.lat;
        racer.itemBlockCount = (racer.itemBlockCount ?? 0) + 1;
        consumeSlot(racer);
      } else hitRacer(racer, shell.owner, shell.type);
    }
    if (time < Infinity) items.shells.splice(index, 1);
  }
}

function separate(racer, at, lateral, reversed) {
  // Position correction cannot advance a lap; the next movement tick owns lap timing.
  racer.at = clamp(racer.at + at, -35, COURSE.length * racer.lap - 0.001);
  const [, left, right] = street(racer.at, reversed);
  const hullWidth = kartWallReach(Math.sin(racer.angle - (racer.bodyYaw ?? 0)));
  racer.lat = clamp(racer.lat + lateral, -left + hullWidth, right - hullWidth);
}

function kartHeight(racer, reversed) {
  return Math.max(racer.airHeight ?? 0, rampRise(racer.at, racer.lat, reversed)) + hopHeight(racer.hop ?? 0);
}

function resolveContacts(racers, previous, classSpeed, reversed, clock) {
  const reach = 2 * Math.hypot(RACE_RULES.kartHalfLength, RACE_RULES.kartHalfWidth);
  for (let i = 0; i < racers.length; i++) {
    const a = racers[i];
    if (!canContact(a)) continue;
    for (let j = i + 1; j < racers.length; j++) {
      const b = racers[j];
      if (!canContact(b)) continue;
      const oldA = previous[i], oldB = previous[j];
      const along = loopDelta(b.at, a.at), y = b.lat - a.lat;
      const oldAlong = loopDelta(oldB.at, oldA.at), oldY = oldB.lat - oldA.lat;
      if (Math.min(Math.abs(along), Math.abs(oldAlong)) > reach / 0.6 && along * oldAlong > 0) continue;
      if (Math.min(Math.abs(y), Math.abs(oldY)) > reach && y * oldY > 0) continue;
      const [curve] = street(a.at + along * 0.5, reversed);
      const alongScale = clamp(1 - curve * (a.lat + b.lat) * 0.5, 0.6, 1.4);
      const turn = curve * along * 0.5;
      const aHeading = a.angle - turn, bHeading = b.angle + turn;
      const aHull = aHeading - (a.bodyYaw ?? 0), bHull = bHeading - (b.bodyYaw ?? 0);
      const contact = kartHullContact(along * alongScale, y, Math.cos(aHull), Math.sin(aHull),
        Math.cos(bHull), Math.sin(bHull), 1, 1, oldAlong * alongScale, oldY);
      if (!contact) continue;
      const { nx, ny, depth: overlap, time } = contact;
      const height = mix(kartHeight(oldB, reversed) - kartHeight(oldA, reversed),
        kartHeight(b, reversed) - kartHeight(a, reversed), time);
      if (Math.abs(height) > RACE_RULES.kartContactHeight) continue;
      const ta = kartTuning(RACER_STATS[a.characterIndex]), tb = kartTuning(RACER_STATS[b.characterIndex]);
      const ma = ta.mass, mb = tb.mass;
      const pushA = overlap * mb / (ma + mb), pushB = overlap - pushA;
      const remaining = 1 - time;
      separate(a, (oldA.at - a.at) * remaining - nx * pushA / alongScale, (oldA.lat - a.lat) * remaining - ny * pushA, reversed);
      separate(b, (oldB.at - b.at) * remaining + nx * pushB / alongScale, (oldB.lat - b.lat) * remaining + ny * pushB, reversed);

      // Resolve the approach along the contact normal in the track coordinate frame.
      const aForward = nx * Math.cos(aHeading) + ny * Math.sin(aHeading);
      const aSide = ny * Math.cos(aHeading) - nx * Math.sin(aHeading);
      const bForward = nx * Math.cos(bHeading) + ny * Math.sin(bHeading);
      const bSide = ny * Math.cos(bHeading) - nx * Math.sin(bHeading);
      const impact = aForward * a.speed + aSide * a.slip - bForward * b.speed - bSide * b.slip;
      if (impact <= 0) continue;
      const impulse = kartImpactImpulse(impact, ma, mb);
      a.speed = clamp(a.speed - aForward * impulse / ma, -RACE_RULES.reverseSpeed, ta.maxSpeed * classSpeed + RACE_RULES.boostSpeed);
      b.speed = clamp(b.speed + bForward * impulse / mb, -RACE_RULES.reverseSpeed, tb.maxSpeed * classSpeed + RACE_RULES.boostSpeed);
      a.slip = clamp(a.slip - aSide * impulse / ma, -15, 15);
      b.slip = clamp(b.slip + bSide * impulse / mb, -15, 15);
      if (impact > RACE_RULES.bumpImpact && !(a.bumpCooldown > 0 || b.bumpCooldown > 0)) {
        a.bumpCooldown = b.bumpCooldown = RACE_RULES.bumpCooldown;
        a.bumpClock = b.bumpClock = clock;
        a.bumpCount = (a.bumpCount ?? 0) + 1;
        a.bumpWith = j;
        a.bumpImpact = impact;
        a.bumpAt = a.at + loopDelta(b.at, a.at) * 0.5;
        a.bumpLat = (a.lat + b.lat) * 0.5;
        a.bumpHeight = Math.max(0, (clearance(a, reversed) + clearance(b, reversed) + hopHeight(a.hop) + hopHeight(b.hop)) * 0.5);
      }
    }
  }
}

function botLane(racer, reversed, elapsed, lane, look, nearby, bananas, boxes) {
  const range = 14 + Math.max(0, racer.speed) * 0.58;
  const direction = reversed ? -1 : 1;
  let choice = Infinity, aim = lane;
  for (const [at, lateral, length] of COURSE.pads) {
    const ahead = loopDelta(direction * at - (reversed ? length : 0) + length * 0.5, racer.at);
    const target = direction * (lateral - 128);
    const score = Math.abs(target - racer.lat) * 2 + Math.max(0, ahead) * 0.18;
    if (ahead >= -2 && ahead < range && score < choice && (ahead > 5 || Math.abs(target - racer.lat) < 4)) {
      choice = score;
      aim = target;
    }
  }
  if (choice === Infinity && !racer.reserveItem && !racer.drawUntil && Math.abs(look) < 0.036) {
    for (let i = 0; i < COURSE.boxes.length; i++) {
      if (boxes[i] > elapsed) continue;
      const [at, lateral] = COURSE.boxes[i];
      const ahead = loopDelta(direction * at, racer.at);
      const target = direction * (lateral - 128);
      const score = Math.abs(target - lane) + Math.abs(target - racer.lat) + Math.max(0, ahead) * 0.2;
      if (ahead >= -1 && ahead < range - 2 && score < choice && (ahead > 7 || Math.abs(target - racer.lat) < 2.7)) {
        choice = score;
        aim = target;
      }
    }
  }
  for (const [ahead, lat, speed] of nearby) {
    if (ahead <= 0 || ahead > 10 + Math.max(0, racer.speed - speed) * 0.8 || Math.abs(aim - lat) >= 2.3) continue;
    aim = lat + (racer.lat < lat || racer.lat === lat && lane < lat ? -2.9 : 2.9);
  }
  for (const [ahead, lat] of bananas) {
    if (ahead < 1 || ahead > 14 || Math.abs(aim - lat) > 2.2) continue;
    aim = lat + (racer.lat < lat ? -3 : 3);
  }
  return clamp(aim, -9, 9);
}

function botItem(racer, turn, nearby) {
  if (!racer.item || racer.itemCooldown > 0 || racer.spin > 0 || racer.respawn > 0) return false;
  if (racer.item === 'mushroom') return !racer.boost && (Math.abs(racer.lat) > 12 ||
    Math.abs(turn) < 0.016 && Math.abs(racer.angle) < 0.25 && racer.airHeight <= 0);
  return nearby.some(([ahead, lat]) => {
    const offset = Math.abs(lat - racer.lat);
    if (racer.item === 'banana') return ahead < -3 && ahead > -22 && offset < 3;
    if (racer.item === 'red_shell') return ahead > 5 && ahead < 48;
    return ahead > 4 && ahead < 28 && Math.abs(lat - racer.lat - Math.tan(racer.angle) * ahead) < 2.5;
  }) || (!!racer.reserveItem && racer.item !== 'red_shell' && Math.abs(turn) < 0.016);
}

export function bot({ racer, reversed, difficulty = 'normal', clock = RACE_RULES.countdownMs,
  boxes = [], nearby = [], bananas = [] }, seat) {
  if (!racer) return null;
  if (clock < RACE_RULES.countdownMs) {
    // Use the same launch window as players. Stagger starts without relying on every tick arriving.
    const held = difficulty === 'easy' && seat % 3 === 0 ? 0 : 540 + (seat * 67 % 350);
    return { f: clock >= RACE_RULES.countdownMs - held ? 1 : 0, b: 0, s: 0, d: false, i: false };
  }
  const speed = Math.max(0, racer.speed);
  const tuning = kartTuning(RACER_STATS[racer.characterIndex ?? seat % RACER_STATS.length]);
  const { aiSpeedFactor, aiSkill } = DIFFICULTY[difficulty];
  const cruise = tuning.maxSpeed * (aiSpeedFactor + Math.max(0, CLASS_SPEED[difficulty] - 1) - (seat * 5 % 7) * 0.004);
  const rate = steeringRate(Math.max(1, speed), tuning);
  const curve = street(racer.at, reversed)[0];
  const near = street(racer.at + 3 + speed * 0.2, reversed)[0];
  const look = street(racer.at + 10 + speed * 0.5, reversed)[0];
  const lane = (seat % 4 - 1.5) * 1.5 + clamp((near * 0.45 + look * 0.55) * 85, -3, 3);
  const aim = botLane(racer, reversed, clock - RACE_RULES.countdownMs, lane, look, nearby, bananas, boxes);
  const follow = mix(curve, near, 0.28) * speed / clamp(1 - curve * racer.lat, 0.6, 1.4);
  const air = racer.airHeight > 0;
  const desiredSide = clamp(((Math.abs(racer.lat) > 10 ? lane : aim) - racer.lat) * 1.4, -8, 8);
  const heading = clamp(desiredSide / Math.max(speed, 9) + follow / 13, -0.53, 0.53);
  const yaw = follow + (heading - racer.angle) * 4.2;
  const steer = clamp(yaw / (rate * (air ? 0.4 : 1)), -1, 1);

  let target = cruise;
  for (let distance = 0; distance <= 48; distance += 6) {
    const curvature = street(racer.at + distance, reversed)[0];
    const safeCurve = Math.abs(curvature) / clamp(1 - curvature * aim, 0.65, 1.35);
    const corner = tuning.turnRate * (0.48 + aiSkill * 0.18) / Math.max(0.015, safeCurve);
    target = Math.min(target, Math.sqrt(corner * corner + 2 * 14 * distance));
  }
  if (Math.abs(racer.lat) > 10 || Math.abs(racer.angle) > 0.6) target = Math.min(target, 15);
  const throttle = clamp((target - speed) * 0.48 + 0.35, 0, 1);
  const brake = clamp((speed - target - 1.1) * 0.18, 0, 0.85);
  return { f: throttle, b: brake, s: steer, d: false, p: air && racer.trickTime === null, i: botItem(racer, look, nearby) };
}

function simulateSubstep(state, inputs, clock, dtMs) {
  const elapsed = Math.max(0, clock - RACE_RULES.countdownMs);
  const { bananas, shells } = state;
  for (let i = bananas.length - 1; i >= 0; i--) if (bananas[i].expires <= elapsed) bananas.splice(i, 1);
  for (let i = shells.length - 1; i >= 0; i--) if (shells[i].expires <= elapsed) shells.splice(i, 1);
  const racers = state.racers.map((previous, seat) => {
    const racer = { ...previous };
    if (racer.abandoned || (racer.bot && racer.finish !== null)) return racer;
    const driving = racer.finish === null;
    if (driving) racer.silence += dtMs;
    const actions = inputs?.[seat] ?? [];
    let item = false, released = false, driftPressed = false;
    for (const action of actions) {
      if (!valid(action)) continue;
      if (action.q !== undefined) {
        if (action.q <= (racer.inputAck ?? 0)) continue;
        racer.inputAck = action.q;
        racer.inputClock = clock;
      }
      if (action.ping !== undefined) racer.ping = action.ping;
      if (!driving) continue;
      driftPressed ||= action.p === true || action.d && !racer.input.d;
      if (state.clock < RACE_RULES.countdownMs && action.f <= 0.5) racer.launchHeldAt = null;
      racer.input = { f: action.f, b: action.b, s: action.s, d: action.d, h: action.h === true, l: action.l === true };
      racer.silence = 0;
      item ||= action.i;
      released ||= action.r === true;
    }
    if (!driving) return racer;
    if (racer.silence >= 650) racer.input = NEUTRAL;
    if (elapsed <= 0) racer.driftHeld = racer.input.d;
    launch(racer, state.clock, clock, CLASS_SPEED[state.difficulty]);
    racer.item = itemKind(racer.item);
    racer.reserveItem = itemKind(racer.reserveItem);
    if (elapsed > 0) move(racer, seat, dtMs / 1000, item && state.elapsed > 0, released && state.elapsed > 0,
      driftPressed && state.elapsed > 0, elapsed, state);
    return racer;
  });
  if (elapsed > 0) {
    if (shells.length || bananas.length) {
      const hulls = racers.map((racer, seat) => itemChassis(state.racers[seat], racer, state.reversed));
      moveShells(racers, state.racers, hulls, state, elapsed, dtMs / 1000, state.reversed);
      hitBananas(racers, state.racers, hulls, bananas, elapsed);
    }
    resolveContacts(racers, state.racers, CLASS_SPEED[state.difficulty], state.reversed, clock);
  }
  if (state.finishDeadline == null) {
    const first = Math.min(...racers.map(racer => racer.finish ?? Infinity));
    if (first < Infinity) state.finishDeadline = first + RACE_RULES.finishWindowMs;
  }
  const timeout = state.finishDeadline ?? LIMIT * state.laps;
  state.clock = clock;
  state.elapsed = elapsed;
  state.racers = racers;
  state.done = elapsed >= timeout || racers.every(racer => racer.finish !== null || racer.abandoned);
}

function startHostSeat(state) {
  return state.racers.findIndex(racer => racer.name !== null && !racer.bot && !racer.abandoned);
}

function stageRace(state, inputs, dtMs) {
  const stage = state.staging;
  if (stage.phase === 'waiting') {
    const hostSeat = startHostSeat(state);
    if (state.racers.some(racer => racer.abandoned)) return state;
    if (hostSeat >= 0 && !inputs?.[hostSeat]?.some(action => action?.startRace === true)) return state;
    return { ...state, staging: { ...stage, phase: 'loading' } };
  }
  const ms = stage.ms + dtMs;
  const ready = stage.ready.map((confirmed, seat) =>
    confirmed || inputs?.[seat]?.some(action => action?.readyForRace === true) || false);
  const everyoneReady = state.racers.every((racer, seat) => racer.bot || racer.abandoned || ready[seat]);
  return { ...state, staging: ms >= RACE_RULES.loadingMinMs && (everyoneReady || ms >= RACE_RULES.loadingTimeoutMs)
    ? null : { ...stage, ms, ready } };
}

function cutoffClock(state) {
  return (state.finishDeadline ?? LIMIT * state.laps) + RACE_RULES.countdownMs;
}

export function step(state, inputs, dtMs) {
  if (state.done || !Number.isFinite(dtMs) || dtMs <= 0 || !state.racers.every(racer => racer.name !== null)) return { state };
  if (state.staging) return { state: stageRace(state, inputs, dtMs) };
  // Accumulate platform time so 33 ms packets still advance physics in exact 1/60 s steps.
  const networkClock = Math.max(state.networkClock ?? 0, state.clock) + dtMs;
  const hz = RACE_RULES.physicsHz;
  const first = Math.floor(state.clock * hz / 1000 + 1e-8) + 1;
  if (state.pendingInputs) inputs = state.pendingInputs.map((pending, seat) => pending.concat(inputs?.[seat] ?? []));
  if (Math.min(first * 1000 / hz, cutoffClock(state)) > networkClock + 1e-9) {
    const pendingInputs = state.racers.map((_, seat) => (inputs?.[seat] ?? []).filter(valid));
    return { state: { ...state, networkClock, pendingInputs } };
  }
  // Keep snapshots immutable while reusing the mutable item lists within this room update.
  state = { ...state, networkClock, boxes: state.boxes.slice(), bananas: state.bananas?.slice() ?? [], nextBananaId: state.nextBananaId ?? 1,
    shells: state.shells?.map(shell => ({ ...shell })) ?? [], nextShellId: state.nextShellId ?? 1 };
  if (state.pendingInputs) delete state.pendingInputs;
  // Apply input edges once. Held controls carry over to the remaining physics ticks.
  for (let tick = first; !state.done; tick++) {
    const nextClock = tick * 1000 / hz;
    const clock = Math.min(nextClock, cutoffClock(state));
    if (clock > networkClock + 1e-9) break;
    simulateSubstep(state, tick === first ? inputs : null, clock, 1000 / hz - (nextClock - clock));
  }
  return { state };
}

export function view(state, seat) {
  const racer = state.racers[seat];
  if (racer?.bot) {
    if (state.staging || state.done || racer.finish !== null || racer.abandoned) return { racer: null };
    const { at, lat, angle, speed, item, characterIndex, airHeight, trickTime, boost, itemCooldown, spin, respawn,
      drawUntil, reserveItem } = racer;
    const nearby = [], bananas = [];
    for (const other of state.racers) {
      if (other === racer || !canContact(other)) continue;
      const ahead = loopDelta(other.at, at);
      if (ahead > -25 && ahead < 50) nearby.push([ahead, other.lat, other.speed]);
    }
    for (const hazard of state.bananas) {
      const ahead = loopDelta(hazard.at, at);
      if (ahead > 0 && ahead < 15 && (hazard.owner !== seat || state.elapsed >= hazard.born + BANANA_GRACE)) {
        bananas.push([ahead, hazard.lat]);
      }
    }
    return { racer: { at, lat, angle, speed, item, characterIndex, airHeight, trickTime, boost, itemCooldown, spin, respawn,
      drawUntil, reserveItem }, reversed: state.reversed, difficulty: state.difficulty, clock: state.clock, boxes: state.boxes, nearby, bananas };
  }
  if (state.staging?.phase === 'waiting') return { ...state, hostSeat: startHostSeat(state) };
  return state;
}

export function result(state) {
  if (!state.done) return { done: false };
  const scores = state.racers.map(racer => racer.finish === null ? Math.max(0, Math.round(racer.at)) : 500000 - racer.finish);
  return { done: true, scores, report: { dnf: state.racers.map(racer => racer.finish === null) } };
}
