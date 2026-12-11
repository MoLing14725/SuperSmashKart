import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

function sharedSection(roomSource, name) {
  const startMarker = `// BEGIN SHARED ${name}`;
  const start = roomSource.indexOf(startMarker);
  const end = roomSource.indexOf(`// END SHARED ${name}`, start);
  if (start < 0 || end < 0) throw new Error(`Missing shared room source: ${name}`);
  return roomSource.slice(start + startMarker.length, end).trim();
}

const ruleExports = 'RACE_RULES, ONLINE_ITEM_CYCLE, CLASS_SPEED, RACER_STATS, RAMP_LAYOUT, RAMP_SAMPLES, rocketStart, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift, driftChargeFor, driftLevelFor, driftBlendFor, driftYawFor, driftGripFor, driftPushFor, assistStrength, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartHullHit, kartWallReach, kartDriftYaw, jumpVelocity, hopHeight, rampSampleCount';

export function raceRulesSource(roomSource) {
  return `// Generated from room.server.js by tools/online-driving-source.mjs.\n${sharedSection(roomSource, 'RACE RULES')}\n\nexport { ${ruleExports} };\n`;
}

export function onlineDrivingSource(roomSource) {
  const sections = ['COURSE DATA', 'TRACK MATH', 'KART MOTION'].map(name => sharedSection(roomSource, name));

  return `// Generated from the shared driving sections in room.server.js.
import { ${ruleExports} } from './race-rules.js';

${sections.join('\n\n')}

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
  racer.input = input;
  const seconds = dtMs / 1000;
  const disabled = racer.spin > 0 || racer.respawn > 0;
  const smart = settings.driveMode === 'assist';
  const classSpeed = CLASS_SPEED[settings.difficulty];
  prepareDriver(racer, seconds, disabled, smart, classSpeed);
  advanceDriver(racer, seconds, elapsed, settings.laps, disabled, smart, classSpeed, settings.reversed);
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
