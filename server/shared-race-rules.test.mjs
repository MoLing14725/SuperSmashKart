import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { CHARACTERS } from '../src/config.js';
import { projectDriver } from '../src/online-driving.js';
import { OnlineRace } from '../src/online-race.js';
import { RACE_RULES, RAMP_LAYOUT, RAMP_SAMPLES, kartTuning, rampSampleCount, rocketStart } from '../src/race-rules.js';
import { onlineDrivingSource, raceRulesSource } from '../tools/online-driving-source.mjs';
import { Matchmaker } from './matchmaker.mjs';

const idle = { f: 0, b: 0, s: 0, d: false, i: false };
const gas = { ...idle, f: 1 };

function race(setup) {
  const state = onJoin(initial(1, null, setup), 0, { name: 'Racer' });
  state.clock = 4000;
  state.elapsed = state.clock - RACE_RULES.countdownMs;
  return state;
}

const tick = (state, ...actions) => step(state, [actions], 50).state;

test('ships browser rules and prediction generated from the room source', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const room = read('../room.server.js');
  assert.equal(read('../src/race-rules.js'), raceRulesSource(room));
  assert.equal(read('../src/online-driving.js'), onlineDrivingSource(room));
});

test('uses individual character stats and the same strengths in server and local prediction', () => {
  const opening = [3, 4].map(index => {
    const state = race({ characters: [index] });
    const racer = state.racers[0];
    Object.assign(racer, { at: 200, lat: 0, speed: 0 });
    const prediction = { ...racer };
    projectDriver(prediction, gas, 50, state.elapsed + 50, state);
    const actual = tick(state, gas).racers[0];
    assert.equal(actual.speed, prediction.speed);
    assert.equal(actual.speed, kartTuning(CHARACTERS[index].stats).accel * 1.6 * 0.05);
    return actual.speed;
  });
  assert(opening[0] > opening[1], 'Toadly accelerates faster than Rex');
  assert(kartTuning(CHARACTERS[4].stats).maxSpeed > kartTuning(CHARACTERS[3].stats).maxSpeed);
});

test('uses the common rocket start timing and preserves each turbo strength and duration', () => {
  for (const held of [100, 200, 950, 1000, 1300, 1350]) {
    let state = race();
    state.clock = state.elapsed = 0;
    for (let ms = 0; ms <= RACE_RULES.countdownMs; ms += 50) {
      state = tick(state, ms >= RACE_RULES.countdownMs - held ? gas : idle);
    }
    const start = rocketStart(held);
    const racer = state.racers[0];
    assert.equal(racer.boostKind, start?.[1] ? 'start' : '');
    assert.equal(racer.stall, start?.[1] === 0);
    if (start?.[1]) assert.equal(racer.boostStrength, start[1]);
  }
  for (const level of [1, 2, 3]) {
    const state = race();
    Object.assign(state.racers[0], { at: 200, lat: 0, drift: 1, speed: 25, level });
    const racer = tick(state, gas).racers[0];
    assert.deepEqual([racer.boostKind, racer.boost, racer.boostStrength],
      ['miniTurbo', RACE_RULES.turboTimes[level - 1], RACE_RULES.turboStrength[level - 1]]);
  }
});

test('a quick Space press survives input coalescing and still grants a trick boost on landing', () => {
  const tap = { ...gas, p: true };
  const track = race();
  assert(tick(track, tap).racers[0].hop > 0, 'A straight-line tap hops');
  Object.assign(track.racers[0], { at: 530, lat: 0, speed: 25, airHeight: 2.5, airVy: 3, jumpCount: 1 });
  let frame = tick(track, { ...gas, d: true }, gas);
  assert(frame.racers[0].trickTime > 0);
  for (let i = 0; i < 20 && !frame.racers[0].landCount; i++) frame = tick(frame, gas);
  assert.equal(frame.racers[0].landCount, 1);
  assert.equal(frame.racers[0].boostKind, 'trick');

  const races = new Matchmaker();
  const player = { id: 'one', name: 'One', guest: false };
  const other = { id: 'two', name: 'Two', guest: false };
  const settings = { characterIndex: 0, difficulty: 'normal', driveMode: 'manual', laps: 1 };
  const { roomId } = races.admit(player, settings, 'create');
  races.configure(player, { roomId, capacity: 2, difficulty: 'normal', map: 'palm-cove', laps: 1 });
  races.admit(other, settings, 'join', roomId);
  const { room, seat } = races.members.get(player.id);
  races.input(player, roomId, { ...gas, d: true, seq: 1 });
  races.input(player, roomId, { ...gas, seq: 2 });
  assert.equal(room.seats[seat].inbox[0].p, true);
  assert.equal(room.seats[seat].inbox[0].d, false);
});

test('the browser sends a latched Space tap even if the key has already been released', async () => {
  const originalDocument = globalThis.document;
  globalThis.document = { hidden: false };
  const sent = [];
  const race = {
    current: { phase: 'playing', data: { elapsed: 200 } }, overlay: { hidden: true },
    itemPressedAt: null, itemReleasedAt: null, driftPressedAt: null,
    motion: { recordControls() {} }, platform: { send(action) { sent.push(action); return Promise.resolve(); } },
    lastSent: performance.now(), lastPingSent: performance.now(), outgoing: { ...gas, h: false, l: false },
  };
  try {
    OnlineRace.prototype.send.call(race, { throttle: 1, brake: 0, steer: 0, drift: false, driftPressed: true });
    await Promise.resolve();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].p, true);
    assert.equal(sent[0].d, false);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test('heavy wall contact cancels drift without paying out a turbo', () => {
  const state = race();
  Object.assign(state.racers[0], { at: 0, lat: 17.7, angle: 1, speed: 26, drift: 1, charge: 1, level: 1 });
  const hit = tick(state, { ...gas, s: 0.8, d: true });
  const racer = hit.racers[0];
  assert.equal(racer.wallCount, 1);
  assert(racer.wallImpact > RACE_RULES.wallDriftCancel);
  assert.deepEqual([racer.drift, racer.charge, racer.level], [0, 0, 0]);
  assert.notEqual(tick(hit, gas).racers[0].boostKind, 'miniTurbo');
});

test('jump entrances and vertical prediction match in both track directions', () => {
  for (const reversed of [false, true]) for (const [position] of RAMP_LAYOUT) {
    let state = race({ map: reversed ? 'palm-cove-reverse' : 'palm-cove' });
    const spacing = state.length / RAMP_SAMPLES;
    const length = rampSampleCount(spacing) * spacing;
    const entrance = reversed ? state.length * (1 - position) - length : state.length * position;
    Object.assign(state.racers[0], { at: entrance - 1, lat: 0, speed: 28 });
    let height = 0;
    for (let i = 0; i < 25; i++) {
      const prediction = { ...state.racers[0] };
      projectDriver(prediction, gas, 50, state.elapsed + 50, state);
      state = tick(state, gas);
      const racer = state.racers[0];
      assert.equal(racer.airHeight, prediction.airHeight);
      height = Math.max(height, racer.airHeight);
    }
    assert(height > 2);
    assert.equal(state.racers[0].jumpCount, 1);
    assert.equal(state.racers[0].landCount, 1);
  }
});
