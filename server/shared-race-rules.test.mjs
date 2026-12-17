import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { initial, onJoin, step, view } from '../room.server.js';
import { setup } from '../account.server.js';
import { CHARACTERS } from '../src/config.js';
import { projectDriver } from '../src/online-driving.js';
import { OnlineRace } from '../src/online-race.js';
import { RACE_RULES, RAMP_LAYOUT, driftTopSpeed, drivingSpeed, kartTuning, rocketStart } from '../src/race-rules.js';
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
    const tuning = kartTuning(CHARACTERS[index].stats);
    let expected = 0;
    for (let i = 0; i < 3; i++) expected = drivingSpeed(expected, tuning.maxSpeed, tuning.accel, 1, 0, 0, 0, false, 1 / 60);
    assert.equal(actual.speed, expected);
    return actual.speed;
  });
  assert(opening[0] > opening[1], 'Skipper accelerates faster than Sprout');
  assert(kartTuning(CHARACTERS[4].stats).maxSpeed > kartTuning(CHARACTERS[3].stats).maxSpeed);
});

test('holding full throttle slows a drifting kart and client prediction agrees', () => {
  const dt = 1000 / RACE_RULES.physicsHz;
  const drift = { ...gas, d: true, s: 0.28 };
  for (const driveMode of ['manual', 'assist']) {
    let state = race({ driveMode });
    Object.assign(state.racers[0], { at: 0, lat: 0, speed: 34 });
    for (let i = 0; i < 37; i++) {
      const prediction = { ...state.racers[0] };
      projectDriver(prediction, drift, dt, state.elapsed + dt, state);
      state = step(state, [[drift]], dt).state;
      assert.equal(state.racers[0].speed, prediction.speed);
      assert.equal(state.racers[0].driftEntrySpeed, prediction.driftEntrySpeed);
    }
    const racer = state.racers[0];
    assert.notEqual(racer.drift, 0);
    assert.equal(racer.wallCount, 0);
    assert(racer.speed < 33 && racer.speed < racer.driftEntrySpeed * 0.92, driveMode);
    assert(racer.speed > racer.driftEntrySpeed * 0.8, driveMode);
    const released = tick(state, gas).racers[0];
    assert.equal(released.drift, 0);
    assert(released.speed > racer.speed);
  }
});

test('manual and smart steering charge all three tiers and release the same third-tier turbo', () => {
  const drift = { ...gas, d: true, s: 1 };
  const dt = 1000 / RACE_RULES.physicsHz;
  for (const driveMode of ['manual', 'assist']) {
    let state = race({ driveMode });
    Object.assign(state.racers[0], { at: 0, lat: 0, speed: 12 });
    const prediction = { ...state.racers[0] };
    const levels = new Set();
    for (let i = 0; i < 3 * RACE_RULES.physicsHz; i++) {
      projectDriver(prediction, drift, dt, state.elapsed + dt, state);
      state = step(state, [[drift]], dt).state;
      const racer = state.racers[0];
      assert.equal(racer.charge, prediction.charge, driveMode);
      assert.equal(racer.level, prediction.level, driveMode);
      levels.add(racer.level);
    }
    assert.deepEqual([...levels], [0, 1, 2, 3], driveMode);
    projectDriver(prediction, gas, dt, state.elapsed + dt, state);
    const released = step(state, [[gas]], dt).state.racers[0];
    for (const racer of [released, prediction]) {
      assert.deepEqual([racer.level, racer.charge, racer.boostCount], [0, 0, 1], driveMode);
      assert.deepEqual([racer.boostKind, racer.boostStrength, racer.boost],
        ['miniTurbo', RACE_RULES.turboStrength[2], RACE_RULES.turboTimes[2]], driveMode);
    }
  }
});

test('drift slows gradually and does not choke low-speed drifts or cancel an active boost', () => {
  assert.equal(driftTopSpeed(38, 34, 0), 34);
  assert(driftTopSpeed(38, 34, 0.075) > driftTopSpeed(38, 34, 0.15));
  assert.equal(driftTopSpeed(38, 34, 0.15), 34 * RACE_RULES.driftSpeedFactor);
  assert.equal(driftTopSpeed(38, 10, 0.15), 10);
  for (const boost of [0, 1]) {
    const state = race();
    Object.assign(state.racers[0], { at: 0, lat: 0, speed: 34, drift: 1, driftTime: 0.25, driftEntrySpeed: 34,
      boost, boostStrength: 1, driftHeld: true });
    const next = tick(state, { ...gas, d: true, s: 0.28 }).racers[0];
    assert.equal(Math.sign(next.speed - 34), boost ? 1 : -1);
  }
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
    assert.deepEqual([racer.boostKind, racer.boostStrength, racer.boostCount], ['miniTurbo', RACE_RULES.turboStrength[level - 1], 1]);
    const afterTrigger = 0.05 - 1 / RACE_RULES.physicsHz;
    assert(Math.abs(racer.boost + afterTrigger - RACE_RULES.turboTimes[level - 1]) < 1e-9);
  }
});

test('33 ms snapshots and 16.67 ms snapshots run the same 60 physics ticks per second', () => {
  const physicsStep = 1000 / RACE_RULES.physicsHz;
  const initialState = race();
  Object.assign(initialState.racers[0], { at: 210, lat: 0, item: 'mushroom', reserveItem: 'banana' });
  let reference = initialState;
  for (let i = 0; i < RACE_RULES.physicsHz; i++) {
    reference = step(reference, [[{ ...gas, i: i === 0 }]], physicsStep).state;
  }
  for (const interval of [50, 33, 16.67]) {
    let batched = initialState;
    for (let ms = 0; ms < 1000; ms += interval) {
      const deadline = Math.min(1000, ms + interval);
      batched = step(batched, [[{ ...gas, i: ms === 0 }]], deadline - ms).state;
      assert(batched.clock <= initialState.clock + deadline + 1e-8);
      assert(initialState.clock + deadline - batched.clock < physicsStep + 1e-8);
    }
    assert.equal(batched.clock - initialState.clock, 1000);
    const { silence, ...racer } = batched.racers[0];
    const { silence: _, ...expected } = reference.racers[0];
    assert(silence < interval + physicsStep);
    assert.deepEqual(racer, expected);
    assert.equal(racer.itemUseCount, 1);
    assert.equal(racer.boostCount, 1);
    assert.equal(racer.item, 'banana');
  }
});

test('a short network tick queues valid input until it can be applied and acknowledged', () => {
  const initialState = race();
  Object.assign(initialState.racers[0], { at: 200, item: 'mushroom', reserveItem: 'mushroom' });
  const buffered = step(initialState, [[{ ...gas, i: true, q: 1 }, null]], 8).state;
  assert.equal(buffered.clock, initialState.clock);
  assert.equal(buffered.racers[0].inputAck, 0);
  const applied = step(buffered, [[{ ...gas, q: 2 }]], 9).state;
  assert.equal(applied.racers[0].inputAck, 2);
  assert.equal(applied.racers[0].itemUseCount, 1);
  assert.equal(step(applied, [[]], 33).state.racers[0].itemUseCount, 1);
  assert.equal(initialState.racers[0].inputAck, 0);
});

test('ShortGame waits for the host then holds the grid until the clients have loaded', () => {
  const seats = [{ name: 'Host' }, { name: 'Friend' }, { bot: true }];
  const start = { startRace: true };
  const ready = { readyForRace: true };
  let stage = initial(seats.length, null, setup(seats).setup);
  for (const [seat, player] of seats.entries()) stage = onJoin(stage, seat, player);
  const canStart = Object.getOwnPropertyDescriptor(OnlineRace.prototype, 'canStartRoom').get;
  const snapshot = { phase: 'playing', seat: 1, data: view(stage, 1) };
  assert.equal(snapshot.data.hostSeat, 0);
  assert.equal(canStart.call({ platform: {}, current: snapshot }), false);
  assert.equal(canStart.call({ platform: {}, current: { ...snapshot, seat: 0 } }), true);
  assert.equal(step(stage, [[], [start]], 33).state, stage);
  stage = step(stage, [[start]], 33).state;
  assert.equal(stage.staging.phase, 'loading');
  const both = step(stage, [[ready], [ready]], RACE_RULES.loadingMinMs - 1).state;
  assert.equal(both.clock, 0);
  assert.equal(both.staging.phase, 'loading');
  assert.equal(step(both, [], 1).state.staging, null);
  const one = step(stage, [[ready]], RACE_RULES.loadingMinMs + 1).state;
  assert.equal(one.staging.phase, 'loading');
  assert.equal(step(one, [[], [ready]], 33).state.staging, null);
  assert.equal(step(stage, [[ready]], RACE_RULES.loadingTimeoutMs).state.staging, null);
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
  const full = races.admit(other, settings, 'join', roomId);
  races.startPrivate(player, full);
  const { room, seat } = races.members.get(player.id);
  room.state.staging = null;
  races.input(player, roomId, { ...gas, d: true, seq: 1 });
  races.input(player, roomId, { ...gas, seq: 2 });
  assert.equal(room.seats[seat].inbox[0].p, true);
  assert.equal(room.seats[seat].inbox[0].d, false);
});

test('room only acknowledges applied inputs and discards a late packet with an older sequence', () => {
  const initialState = race();
  initialState.racers[0].item = 'banana';
  const confirmed = tick(initialState, { ...gas, q: 8 });
  const player = confirmed.racers[0];
  assert.equal(initialState.racers[0].inputAck, 0);
  assert.equal(player.inputAck, 8);
  assert.equal(player.inputClock, initialState.clock + 50 / 3);
  const older = tick(confirmed, { ...idle, i: true, q: 7 });
  assert.equal(older.racers[0].inputAck, 8);
  assert.equal(older.racers[0].input.f, 1);
  assert.equal(older.racers[0].itemUseCount, 0);
  const latest = tick(older, { ...idle, i: true, q: 9 });
  assert.equal(latest.racers[0].inputAck, 9);
  assert.equal(latest.racers[0].itemUseCount, 1);
});

test('the browser sends a latched Space tap even if the key has already been released', async () => {
  const originalDocument = globalThis.document;
  globalThis.document = { hidden: false };
  const sent = [];
  const race = {
    current: { phase: 'playing', data: { elapsed: 200 } }, overlay: { hidden: true },
    itemPressedAt: null, itemReleasedAt: null, driftPressedAt: null,
    seq: 0, motion: { recordControls() {}, recordSent() {} }, platform: { send(action) { sent.push(action); return Promise.resolve(); } },
    lastSent: performance.now(), lastPingSent: performance.now(), outgoing: { ...gas, h: false, l: false },
  };
  try {
    OnlineRace.prototype.send.call(race, { throttle: 1, brake: 0, steer: 0, drift: false, driftPressed: true });
    await Promise.resolve();
    assert.equal(sent.length, 1);
    assert.equal(sent[0].q, 1);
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

test('jump entrances and vertical prediction match on the first and final Palm Cove laps', () => {
  for (const lap of [1, 3]) for (const [position] of RAMP_LAYOUT) {
    let state = race({ map: 'palm-cove', laps: 3 });
    const entrance = state.length * (lap - 1 + position);
    Object.assign(state.racers[0], { lap, at: entrance - 1, lat: 0, speed: 28 });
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
