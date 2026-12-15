import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { RACE_RULES, coinLane } from '../src/race-rules.js';
import { createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { roomSourceForExport } from '../tools/room-source.mjs';

const tick = 1000 / RACE_RULES.physicsHz;
const use = { f: 0, b: 0, s: 0, d: false, i: true };
const advance = (state, ms = tick) => step(state, [], ms).state;

function race(seats = 2, map = 'palm-cove') {
  let state = initial(seats, 0, { map, laps: 3 });
  for (let seat = 0; seat < seats; seat++) {
    state = onJoin(state, seat, { name: 'P' + seat });
    Object.assign(state.racers[seat], { at: 100 + seat * 20, lat: 0 });
  }
  state.elapsed = 1000;
  state.clock = RACE_RULES.countdownMs + state.elapsed;
  state.coinReady.fill(30000); // Isolate drops from permanent pickup rows.
  return state;
}

function drop(state, props = {}) {
  state.drops.push({ id: -2, owner: 1, at: 100, lat: 0, born: 0, ...props });
}

test('one pulse scatters only coins actually lost, with unique IDs even for simultaneous hits', () => {
  const state = race(5);
  state.racers[0].item = 'pulse';
  Object.assign(state.racers[1], { at: 94, lat: -4, coins: 9 });
  Object.assign(state.racers[2], { at: 94, lat: 4, coins: 2 });
  Object.assign(state.racers[3], { at: 106, lat: -4, coins: 8, shieldTimer: 1 });
  Object.assign(state.racers[4], { at: 106, lat: 4, coins: 0 });
  const next = step(state, [[use]], tick).state;
  assert.deepEqual(state.drops, []);
  assert.deepEqual(next.racers.map(r => r.coins), [0, 6, 0, 8, 0]);
  assert.equal(next.racers[3].shieldBlocks, 1);
  assert.deepEqual(next.drops.map(d => d.owner).sort(), [1, 1, 1, 2, 2]);
  assert.equal(new Set(next.drops.map(d => d.id)).size, 5);
  for (const d of next.drops) {
    assert(d.id <= -2 && Number.isFinite(d.at) && Number.isFinite(d.lat));
    assert(Math.abs(d.born - next.elapsed) < 1);
  }
});

test('a landed drop has one winner even at the cap and never enters the track respawn queue', () => {
  const state = race(3);
  drop(state, { born: state.elapsed, owner: 2 });
  for (const seat of [0, 1]) Object.assign(state.racers[seat], { at: 100, lat: seat ? 1 : -1, coins: 10 });
  const falling = advance(state, RACE_RULES.dropLandMs - tick);
  const before = structuredClone(falling.drops);
  assert.equal(before.length, 1);
  const claimed = advance(falling);
  assert.deepEqual(falling.drops, before);
  assert.deepEqual(claimed.drops, []);
  const winners = claimed.racers.filter(r => r.coinPickups);
  assert.equal(winners.length, 1);
  assert.deepEqual([winners[0].coins, winners[0].lastCoinId, winners[0].coinPickups], [10, -2, 1]);
  assert.deepEqual(claimed.coinReady, state.coinReady);
  assert.deepEqual(advance(claimed, RACE_RULES.coinRespawn * 1000 + tick).drops, []);
});

test('the owner cannot immediately pull dropped coins back with a magnet', () => {
  const state = race();
  state.racers[0].magnetTimer = RACE_RULES.magnetTime;
  drop(state, { born: state.elapsed, owner: 0, lat: 6 });
  const locked = advance(state, RACE_RULES.dropOwnerMs - tick);
  assert.equal(locked.racers[0].coins, 0);
  const ready = advance(locked);
  assert.equal(ready.racers[0].coins, 1);
  assert.equal(ready.drops.length, 0);
});

test('bots target a dropped coin only during their own pickup window', () => {
  const state = race();
  drop(state, { at: 118, lat: 3, born: state.elapsed });
  const aim = (seat, ms) => coinLane([], [], state.elapsed + ms, state.length, 100, 0, 0, 30, state.drops, seat);
  for (const [seat, delay] of [[0, RACE_RULES.dropLandMs], [1, RACE_RULES.dropOwnerMs]]) {
    assert.equal(aim(seat, delay - 1), 0);
    assert.equal(aim(seat, delay), 3);
    assert.equal(aim(seat, RACE_RULES.dropLifeMs), 0);
  }
});

test('a drop expires at six seconds, before any same-tick pickup', () => {
  const state = race();
  drop(state, { born: state.elapsed, lat: 6 });
  const last = advance(state, RACE_RULES.dropLifeMs - tick);
  assert.equal(last.drops.length, 1);
  assert.deepEqual(advance(last).drops, []);
  last.racers[0].lat = 6;
  const expired = advance(last);
  assert.equal(expired.racers[0].coins, 0);
  assert.deepEqual(expired.drops, []);
});

test('a banana hit by the start line scatters onto the road and a following bot can recover all three', () => {
  const state = onJoin(race(), 1, { bot: true });
  Object.assign(state.racers[0], { at: 1, lat: 11, coins: 3 });
  state.bananas.push({ id: 1, at: 1, lat: 11, owner: 1, born: 0, expires: 6000 });
  const hit = advance(state);
  assert.equal(hit.drops.length, 3);
  for (const d of hit.drops) {
    assert(d.at > state.length - 10 && d.at < state.length);
    assert(Math.abs(d.lat) < 12);
  }
  Object.assign(hit.racers[1], { at: -2, lat: 8, magnetTimer: 1 });
  const recovered = advance(hit, RACE_RULES.dropLandMs);
  assert.deepEqual(recovered.drops, []);
  assert.equal(recovered.racers[1].coins, 3);
  assert.equal(recovered.racers[1].coinPickups, 3);
});

test('drops wrap at the lap line and use the same height and magnet range as fixed coins', () => {
  const state = race(2, 'palm-cove');
  drop(state, { at: 0.5 });
  const racer = state.racers[0];
  racer.at = state.length - 1;
  racer.airHeight = 4;
  assert.equal(advance(state).racers[0].coins, 0);
  racer.airHeight = 0;
  assert.equal(advance(state).racers[0].coins, 1);
  racer.lat = 7;
  assert.equal(advance(state).racers[0].coins, 0);
  racer.magnetTimer = 1;
  assert.equal(advance(state).racers[0].coins, 1);
  racer.airHeight = 7;
  assert.equal(advance(state).racers[0].coins, 0);
});

test('ShortGame clients agree on shell drops and their removal after pickup', async t => {
  const source = readFileSync(new URL('../room.server.js', import.meta.url), 'utf8');
  const room = await createRoomRuntime(roomSourceForExport(source), 'realtime');
  t.after(() => room.dispose());
  const state = race(2, 'coral-reef');
  const at = state.length * .35;
  Object.assign(state.racers[0], { at, item: 'green_shell' });
  Object.assign(state.racers[1], { at: at + 6, coins: 1 });
  const hit = room.step(state, [[use], []], 66, 1);
  assert.equal(hit.drops.length, 1);
  assert.deepEqual(room.view(hit, 0).drops, room.view(hit, 1).drops);
  const [coin] = hit.drops;
  Object.assign(hit.racers[0], { at: coin.at, lat: coin.lat });
  const collected = room.step(hit, [[], []], RACE_RULES.dropLandMs + 50, 2);
  for (const seat of [0, 1]) {
    const snapshot = room.view(collected, seat);
    assert.deepEqual(snapshot.drops, []);
    assert.equal(snapshot.racers[0].lastCoinId, coin.id);
    assert.equal(snapshot.racers[0].coins, 1);
  }
  assert.deepEqual(hit.drops, [coin]);
});
