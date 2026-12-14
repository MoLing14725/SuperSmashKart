// Generated from the shared driving sections in room.server.js.
import { RACE_RULES, ONLINE_ITEM_CYCLE, CLASS_SPEED, DIFFICULTY, RACER_STATS, RAMP_LAYOUT, RAMP_SAMPLES, physicsSubsteps, rocketStart, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount } from './race-rules.js';

const COURSE = {"length":2116.341041,"road":[[99521,19.01,19.23],[100114,19.02,19.17],[100080,19.02,19.1],[100051,19.02,19.05],[100026,19.02,19.02],[100003,19.01,19.01],[99982,19.01,19.02],[99962,19,19.03],[99943,19,19.04],[99924,19,19.05],[99904,19,19.07],[99884,19,19.08],[99863,19,19.09],[99840,19.02,19.1],[99814,19.05,19.09],[99786,19.11,19.08],[99754,19.19,19.06],[100844,19.26,19.04],[100872,19.3,19.02],[100622,19.3,19.02],[100382,19.25,19.04],[100148,19.18,19.08],[99915,19.1,19.16],[99681,19.05,19.28],[99441,19.02,19.42],[99190,19,19.59],[98925,19,19.78],[98640,19,19.99],[98329,19,20.2],[97984,19,20.36],[97599,19,20.41],[97163,19,20.35],[96664,19,20.19],[99965,19.01,19.98],[100234,19.01,19.86],[99495,19.01,19.92],[98732,19,20.17],[97915,19,20.64],[97010,19,21.28],[95981,19,22.01],[94787,19,22.76],[93386,19,23.47],[91747,19,24.08],[89880,19,24.5],[87874,19,24.72],[90040,19,24.78],[91599,19,24.7],[92205,19,24.56],[92566,19,24.44],[92718,19,24.37],[92675,19,24.39],[92436,19,24.48],[91981,19,24.62],[91275,19,24.77],[90259,19,24.86],[88374,19,24.86],[89162,19,24.75],[90989,19,24.52],[92370,19,24.16],[93408,19,23.74],[94185,19,23.3],[94760,19,22.91],[95172,19,22.6],[95447,19,22.4],[95593,19,22.3],[95609,19,22.28],[95319,19,22.3],[94798,19,22.33],[95125,19,22.34],[95305,19,22.35],[95365,19,22.37],[95319,19,22.43],[95170,19,22.55],[94913,19,22.74],[94535,19,23],[94013,19,23.26],[93309,19,23.48],[92375,19,23.61],[92502,19,23.61],[93812,19,23.51],[94198,19,23.39],[94331,19,23.31],[94253,19,23.36],[93972,19,23.54],[93468,19,23.82],[92693,19,24.15],[91558,19,24.47],[89926,19,24.72],[87590,19,24.86],[73109,19,24.8],[76389,19.03,24.43],[85856,19.23,23.76],[92355,19.69,22.82],[97148,20.42,21.7],[101457,21.41,20.64],[106450,22.56,19.83],[113772,23.56,19.28],[126022,24.29,19],[142898,24.74,18.92],[145780,24.78,18.92],[124661,24.42,18.94],[112981,23.76,19.04],[106847,22.83,19.34],[103024,21.73,19.9],[100024,20.69,20.72],[96956,19.8,21.76],[92850,19.03,22.87],[85840,18.52,23.79],[71371,18.19,24.44],[44907,15.45,24.78],[49047,16.22,24.7],[73740,18.29,24.21],[87359,18.82,23.44],[94421,19.61,22.41],[99022,20.64,21.27],[103071,21.77,20.31],[107919,22.89,19.62],[115383,23.81,19.19],[128463,24.46,19.02],[142417,24.81,19],[130151,24.77,19],[119408,24.36,19.01],[111583,23.67,19.09],[106409,22.72,19.34],[102742,21.62,19.84],[99771,20.6,20.61],[96954,19.8,21.57],[93850,19.2,22.42],[90019,18.7,22.8],[85043,18.12,22.36],[88097,16.99,20.45],[94674,15.33,17.29],[95105,13.95,14.6],[95442,13.33,13.43],[95701,13.2,13.21],[95891,13.2,13.2],[96018,13.2,13.2],[96087,13.2,13.2],[96096,13.2,13.2],[96043,13.2,13.2],[95921,13.2,13.2],[96623,13.2,13.2],[97000,13.2,13.2],[96604,13.2,13.2],[96158,13.2,13.2],[95646,13.2,13.2],[95051,13.2,13.2],[94355,13.2,13.2],[93540,13.2,13.2],[92588,13.2,13.2],[91494,13.2,13.2],[90308,13.2,13.2],[90964,13.2,13.2],[92123,13.2,13.2],[93072,13.2,13.2],[93838,13.2,13.2],[94451,13.3,13.36],[94935,13.87,14.24],[95310,15.22,16.34],[95588,16.9,19],[95778,18.07,20.96],[95882,18.61,22],[94563,18.87,22.63],[92124,18.97,22.91],[93317,19,22.86],[94491,19,22.55],[95608,19,22.05],[96656,19.01,21.42],[97638,19.04,20.77],[98567,19.09,20.19],[99459,19.15,19.75],[100334,19.2,19.49],[101210,19.23,19.4],[100981,19.2,19.44],[98081,19.15,19.56],[98403,19.1,19.66],[98714,19.04,19.68],[99013,19.01,19.62],[99304,19.02,19.5],[99588,19.05,19.34],[99867,19.11,19.21],[100142,19.21,19.11],[100415,19.34,19.05],[100689,19.48,19.02],[100964,19.61,19],[101394,19.68,19],[101474,19.68,19],[101053,19.59,19.02],[100653,19.46,19.06],[100267,19.31,19.13],[99886,19.17,19.26],[99504,19.08,19.44],[99113,19.03,19.67],[98705,19.01,19.9],[98272,19.01,20.06],[97806,19.05,20.11],[97296,19.1,20.03],[97489,19.15,19.85],[102027,19.19,19.68],[100814,19.19,19.66],[99760,19.15,19.84],[98740,19.11,20.31],[97640,19.06,21.04],[96335,19.02,21.91],[94646,19,22.81],[92288,19,23.64],[88778,19,24.26],[83331,19,24.67],[79922,19,24.9],[86063,19,24.99],[87509,18.97,25],[86782,18.88,25],[83384,18.79,25],[74367,18.7,25],[50371,17.79,25],[54799,18.46,25],[76579,18.72,25],[85130,18.81,25],[88609,18.9,25],[89610,18.98,24.99],[87348,19,24.85],[73183,19.02,24.46],[84511,19.18,23.8],[91968,19.59,22.88],[97068,20.26,21.76],[101191,21.2,20.7],[105288,22.24,19.89],[110172,23.11,19.34],[116600,23.65,19.07],[109115,23.87,19],[104738,23.83,19],[105326,23.78,19],[106128,23.86,19],[107205,24.09,19],[108651,24.39,19],[110588,24.68,19],[113151,24.86,19],[116993,24.86,19],[115695,24.62,19],[111878,24.11,19.01],[108172,23.32,19.05],[104931,22.33,19.11],[102159,21.34,19.17],[99742,20.56,19.23],[97553,20.08,19.26],[100675,19.91,19.22],[102808,19.95,19.16],[102221,20,19.1],[101682,19.96,19.04],[101190,19.82,19.01],[100744,19.61,19.04],[100340,19.38,19.09],[99975,19.21,19.16],[99646,19.1,19.22],[99349,19.04,19.27],[99082,19.02,19.28]],"boxes":[[171.42,120],[171.42,124],[171.42,128],[171.42,132],[171.42,136],[688.9,120],[688.88,124],[688.87,128],[688.87,132],[688.87,136],[921.59,120],[921.63,124],[921.67,128],[921.67,132],[921.67,136],[1208.45,120],[1208.44,124],[1208.43,128],[1208.43,132],[1208.43,136],[1571.38,120],[1571.38,124],[1571.38,128],[1571.38,132],[1571.38,136],[1932.22,120],[1932.22,124],[1932.22,128],[1932.24,132],[1932.25,136]],"pads":[[1026.43,122,7.41,2.6],[1042.3,128,7.41,2.6],[1058.17,134,7.41,2.6],[1860.26,123.5,7.41,2.6],[1860.26,132.5,7.41,2.6],[1892.01,128,7.41,2.6],[468.77,123.7,7.41,2.6],[484.64,123.35,7.41,2.6]]};

const NEUTRAL = { f: 0, b: 0, s: 0, d: false, i: false, h: false, r: false, l: false };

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

export function racerTrackVelocity(racer, reversed) {
  const [curve, left, right] = street(racer.at, reversed);
  const cos = Math.cos(racer.angle), sin = Math.sin(racer.angle);
  const slip = racer.slip ?? 0;
  const hullWidth = kartWallReach(Math.sin(racer.angle - (racer.bodyYaw ?? 0)));
  return {
    at: (cos * racer.speed - sin * slip) / clamp(1 - curve * racer.lat, 0.6, 1.4),
    lat: sin * racer.speed + cos * slip,
    minLat: -left + hullWidth,
    maxLat: right - hullWidth,
  };
}

export function projectDriver(racer, input, dtMs, elapsed, settings) {
  if (!(dtMs > 0)) return;
  racer.input = input;
  const count = physicsSubsteps(dtMs);
  const tickMs = 1000 / RACE_RULES.physicsHz;
  const smart = settings.driveMode === 'assist';
  const classSpeed = CLASS_SPEED[settings.difficulty];
  for (let i = 0; i < count && racer.finish === null; i++) {
    // Match the authority on full ticks and use one partial tick for rendering between them.
    const remaining = dtMs - i * tickMs;
    const seconds = (remaining + 1e-8 >= tickMs ? tickMs : remaining) / 1000;
    const disabled = racer.spin > 0 || racer.respawn > 0;
    prepareDriver(racer, seconds, disabled, smart, classSpeed);
    advanceDriver(racer, seconds, elapsed - Math.max(0, remaining - tickMs), settings.laps, disabled, smart, classSpeed, settings.reversed);
  }
}
