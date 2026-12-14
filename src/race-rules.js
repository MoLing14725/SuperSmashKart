// Generated from room.server.js by tools/online-driving-source.mjs.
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

export { RACE_RULES, ONLINE_ITEM_CYCLE, CLASS_SPEED, DIFFICULTY, RACER_STATS, RAMP_LAYOUT, RAMP_SAMPLES, physicsSubsteps, rocketStart, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount };
