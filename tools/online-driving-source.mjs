import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

function sharedSection(roomSource, name) {
  const startMarker = `// BEGIN SHARED ${name}`;
  const start = roomSource.indexOf(startMarker);
  const end = roomSource.indexOf(`// END SHARED ${name}`, start);
  if (start < 0 || end < 0) throw new Error(`Missing shared room source: ${name}`);
  return roomSource.slice(start + startMarker.length, end).trim();
}

const ruleExports = 'RACE_RULES, ROAD_BANKS, roadRoll, roadHalf, sidePush, ONLINE_ITEM_CYCLE, CLASS_SPEED, DIFFICULTY, RACER_STATS, WORLD_RAMPS, activeAt, RAMP_SAMPLES, COURSE_ZONES, LAUNCH_RUN, runUp, flights, flightHeight, leapSpeed, leapAngle, flightSteer, courseMotion, coinLayout, coinLane, nearbyCoinIds, scatterCoins, expireDrops, claimDrops, coinSpeedFactor, physicsSubsteps, rocketStart, botKit, garageStats, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount';

export function raceRulesSource(roomSource) {
  return `// Generated from room.server.js by tools/online-driving-source.mjs.
${sharedSection(roomSource, 'RACE RULES')}

// Renderers use signed offsets in metres.
const COURSE_ZONES = {
  ...ZONES,
  rings: ZONES.rings.map(([u, x]) => [u, x - 128]),
  currents: ZONES.currents.map(([a, b, x]) => [a, b, x - 128]),
};
const signedForks = routes => Object.fromEntries(Object.entries(routes).map(([id,[a,b,mid,events]])=>[id,[a,b,mid-128,events]]));
const forkRoutes = signedForks(FORKS), extraRoutes = signedForks(EXTRA_FORKS);
const forkStrips = Object.fromEntries(Object.entries(FORK_PADS).map(([id,pads])=>[id,pads.map(([u,x,...extra])=>[u,x-128,...extra])]));
const RAMP_LAYOUT = WORLD_RAMPS['palm-cove'].filter(r=>!r[3]);
const SNOW_RAMP = WORLD_RAMPS['alpine-rail'];
const nextRailStage = (stage,racers,length) => nextCourseStage('alpine-rail',stage,racers,length);
export { RAINBOW_RUNS, ITEM_ROW, boxLane, courseLaps, ROAD_WIDTHS, ROAD_ISLANDS, islandAvoid, PISTE, QUAY, GIZA_GATES, tombGate, RAMP_LAYOUT, zoneLane, SNOW_RAMP, forkRoutes as FORKS, extraRoutes as EXTRA_FORKS, forkStrips as FORK_PADS, forkLimits, forkLane, separated, closedCoin, nextRailStage, nextCourseStage, litForkPad, eventCenters, WORLD_EVENTS, SECTORS, eventState, bankEdge, bridgeRise, eventLane, eventSpeed, ${ruleExports} };
`;
}

export function onlineDrivingSource(roomSource) {
  const sections = ['COURSE DATA', 'TRACK MATH', 'KART MOTION'].map(name => sharedSection(roomSource, name));

  return `// Generated from the shared driving sections in room.server.js.
import { eventSpeed, forkLimits, islandAvoid, ${ruleExports} } from './race-rules.js';

${sections.join('\n\n')}

export function racerTrackVelocity(racer, map) {
  const course = circuit(map);
  const [curve, left, right, stretch] = street(racer.at, course, racer.lat);
  const cos = Math.cos(racer.angle), sin = Math.sin(racer.angle);
  const slip = racer.slip ?? 0;
  const hullWidth = kartWallReach(Math.sin(racer.angle - (racer.bodyYaw ?? 0)));
  const bounds = forkLimits(map, wrap(racer.at,course.length)/course.length, racer.lat, racer.stage);
  return {
    at: (cos * racer.speed - sin * slip) / clamp(1 - curve * racer.lat, 0.6, 1.4) / stretch,
    lat: sin * racer.speed + cos * slip,
    minLat: (bounds?.[0] ?? -left) + hullWidth,
    maxLat: (bounds?.[1] ?? right) - hullWidth,
  };
}

export function projectDriver(racer, input, dtMs, elapsed, settings) {
  if (!(dtMs > 0)) return;
  racer.input = input;
  const count = physicsSubsteps(dtMs);
  const tickMs = 1000 / RACE_RULES.physicsHz;
  const smart = settings.driveMode === 'assist';
  const classSpeed = CLASS_SPEED[settings.difficulty];
  const course = circuit(settings.map);
  for (let i = 0; i < count && racer.finish === null; i++) {
    // Match the authority on full ticks and use one partial tick for rendering between them.
    const remaining = dtMs - i * tickMs;
    const seconds = (remaining + 1e-8 >= tickMs ? tickMs : remaining) / 1000;
    const disabled = racer.spin > 0 || racer.respawn > 0;
    const tick = elapsed - Math.max(0, remaining - tickMs);
    const motion = prepareDriver(racer, seconds, disabled, smart, classSpeed, course, tick);
    advanceDriver(racer, seconds, tick, settings.laps, disabled, smart, classSpeed, course, motion);
  }
}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const room = await readFile(new URL('../room.server.js', import.meta.url), 'utf8');
  await Promise.all([
    writeFile(new URL('../src/race-rules.js', import.meta.url), raceRulesSource(room)),
    writeFile(new URL('../src/online-driving.js', import.meta.url), onlineDrivingSource(room)),
  ]);
}
