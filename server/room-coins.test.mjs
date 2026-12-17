import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, initial, onJoin, step, view } from '../room.server.js';
import { projectDriver } from '../src/online-driving.js';
import { OnlineRace } from '../src/online-race.js';
import { CIRCUITS, DEFAULT_CIRCUIT } from '../src/online-settings.js';
import { bus } from '../src/events.js';
import {
  ONLINE_ITEM_CYCLE, RACE_RULES, coinLane, coinLayout, coinSpeedFactor, courseMotion, nearbyCoinIds, roadHalf,
} from '../src/race-rules.js';

const maps = Object.keys(CIRCUITS);
const tick = 1000 / RACE_RULES.physicsHz;
const use = { f: 0, b: 0, s: 0, i: true, d: false, h: true };
const gas = { ...use, f: 1, i: false, h: false };

function race(seats = 1, map = DEFAULT_CIRCUIT) {
  let state = initial(seats, 0, { map, laps: 3 });
  for (let seat = 0; seat < seats; seat++) {
    state = onJoin(state, seat, { name: 'P' + seat });
    Object.assign(state.racers[seat], { at: 90 + seat * 6, lat: 0 });
  }
  state.clock = 4000;
  state.elapsed = state.clock - RACE_RULES.countdownMs;
  return state;
}

test('coin rows are ordered and clear all grid seats on every course', () => {
  for (const map of maps) {
    const { racers, length, coinReady, map: actual } = initial(8, 0, { map });
    assert.equal(actual, map);
    const layout = coinLayout(map);
    assert.ok(layout.length > 0);
    assert.equal(layout.length, coinReady.length);
    for (const [id, coin] of layout.entries()) {
      assert(coin.t > 0 && coin.t < 1 && Math.abs(coin.lat) <= Math.max(9,roadHalf(map,coin.t)-3));
      assert(!id || coin.t >= layout[id - 1].t);
    }
    for (const r of racers) {
      assert.deepEqual(nearbyCoinIds(layout, 1 + r.at / length, r.lat, length, 0, RACE_RULES.magnetTime), []);
    }
  }
});

test('short arc lookup wraps the line, checks height, and resets its reusable output', () => {
  const layout = [{ t: .001, lat: 0 }, { t: .5, lat: 0 }, { t: .999, lat: 0 }];
  const out = [];
  assert.equal(nearbyCoinIds(layout, 0, 0, 1000, 0, 0, out), out);
  assert.deepEqual(out, [2, 0]);
  assert.deepEqual(nearbyCoinIds(layout, .5, 0, 1000, 4, 0, out), []);
  assert.deepEqual(nearbyCoinIds(layout, .5, 7, 1000, 4, 1, out), [1]);
});

test('client feedback uses room counters once, even at the cap or after skipped snapshots', t => {
  const kart = { position: { x: 1 } }, point = { x: 4 };
  const world = { karts: [kart], coins: { positions: [point] } };
  const racer = { ...race().racers[0], coins: 10, coinPickups: 10 };
  const events = [];
  for (const name of ['coin:pickup', 'coin:loss', 'shield:block', 'kart:hit']) {
    t.after(bus.on(name, data => events.push([name, data.amount ?? data.kind, data.position])));
  }
  const apply = snapshot => OnlineRace.prototype.playItemAndContactEvents(world, { racers: [snapshot] }, [snapshot], 0);
  apply(racer);
  assert.equal(events.length, 0);
  const pickup = { ...racer, coinPickups: 12, lastCoinId: 0 };
  apply(pickup);
  apply(pickup);
  apply({ ...pickup });
  const block = { ...pickup, shieldBlocks: 1 };
  apply(block);
  const hit = { ...block, coins: 7, coinLosses: 3, hitCount: 1, hitItem: 'pulse' };
  apply(hit);
  apply({ ...hit, coins: 9, coinPickups: 14, lastCoinId: -1 });
  assert.deepEqual(events, [
    ['coin:pickup', 2, point], ['shield:block', undefined, kart.position],
    ['coin:loss', 3, kart.position], ['kart:hit', 'spin', undefined], ['coin:pickup', 2, kart.position],
  ]);
});

test('coins can be collected on every course, including glides, water and dives', () => {
  const segments = [...maps.map(map => [map, map === 'rainbow-orbit' ? 'prism' : undefined]), ['sky-harbor', 'glide'], ['coral-reef', 'water'], ['coral-reef', 'dive']];
  for (const [map, kind] of segments) {
    const state = race(1, map);
    const layout = coinLayout(map);
    const id = layout.findIndex(c => c.t > .05 && courseMotion(map, c.t, c.lat)?.kind === kind);
    const { t, lat } = layout[id];
    const height = courseMotion(map, t, lat)?.height ?? 0;
    Object.assign(state.racers[0], { at: t * state.length, lat, airHeight: height });
    const next = step(state, [[]], tick).state;
    assert.equal(next.racers[0].coins, 1, map + ' ' + kind);
    assert.equal(next.racers[0].lastCoinId, id);
    assert.equal(state.coinReady[id], 0, 'previous snapshot is immutable');
    assert.equal(next.coinReady[id], Math.round(next.elapsed + RACE_RULES.coinRespawn * 1000));
  }
});

test('one driver claims each coin until its cooldown expires, even when capped', () => {
  const state = race(2);
  const { t, lat } = coinLayout(state.map)[0];
  for (const [seat, r] of state.racers.entries()) {
    Object.assign(r, { at: t * state.length, lat: lat + (seat ? 1 : -1), coins: 10 });
  }
  const first = step(state, [[], []], tick).state;
  assert.deepEqual(first.racers.map(r => r.coinPickups), [1, 0]);
  assert.equal(first.racers[0].coins, 10);
  assert.equal(first.racers[0].speed, RACE_RULES.coinKick);
  first.racers[0].at += 100;
  const waiting = step(first, [[], []], 6000 - tick).state;
  assert.equal(waiting.racers[1].coinPickups, 0);
  const ready = step(waiting, [[], []], 2 * tick).state;
  assert.equal(ready.racers[1].coinPickups, 1);
});

test('the coin speed bonus and active timers agree between prediction and authority', () => {
  const state = race();
  // Isolate cruise speed from the pickup kick, which only the room can award.
  state.coinReady.fill(state.elapsed + 1000);
  Object.assign(state.racers[0], { speed: 38, coins: 10, magnetTimer: 8, shieldTimer: 6 });
  const predicted = { ...state.racers[0] };
  projectDriver(predicted, gas, 400, state.elapsed + 400, state);
  const driver = step(state, [[gas]], 400).state.racers[0];
  assert.equal(coinSpeedFactor(10), 1.06);
  assert.equal(driver.speed, RACE_RULES.maxSpeed * 1.06);
  for (const key of ['speed', 'at', 'shieldTimer', 'magnetTimer']) assert.equal(driver[key], predicted[key], key);
});

test('all eight online items can be awarded to either slot', () => {
  for (const pickupSlot of [0, 1]) {
    const pool = new Set();
    for (let pickupCount = 1; pickupCount <= 16; pickupCount++) {
      const state = race();
      Object.assign(state.racers[0], { pickupBox: 0, drawUntil: state.elapsed, pickupSlot, pickupCount, item: pickupSlot ? 'banana' : null });
      const driver = step(state, [[]], tick).state.racers[0];
      pool.add(pickupSlot ? driver.reserveItem : driver.item);
      if (pickupSlot) assert.equal(driver.item, 'banana');
    }
    assert.deepEqual(pool, new Set(ONLINE_ITEM_CYCLE));
  }
});

test('a pouch gives two coins and a short boost, then promotes the reserve item', () => {
  const state = race();
  Object.assign(state.racers[0], { item: 'coin_pouch', reserveItem: 'shield', coins: 9 });
  const next = step(state, [[use]], tick).state;
  const r = next.racers[0];
  assert.deepEqual([r.coins, r.coinPickups, r.lastCoinId], [10, 2, -1]);
  assert.deepEqual([r.item, r.reserveItem, r.trailingItem], ['shield', null, null]);
  assert.equal(r.boost, RACE_RULES.pouchBoost);
  assert.equal(next.shells.length, 0);
});

test('a magnet attracts coins outside the ordinary pickup radius and expires', () => {
  const state = race();
  const { t, lat } = coinLayout(state.map)[0];
  Object.assign(state.racers[0], { at: t * state.length, lat: lat - 5, item: 'magnet' });
  const before = step(state, [[]], tick).state;
  assert.equal(before.racers[0].coins, 0);
  const after = step(before, [[use]], tick).state;
  assert.equal(after.racers[0].magnetTimer, RACE_RULES.magnetTime);
  assert.equal(after.racers[0].trailingItem, null);
  assert.equal(after.racers[0].coins, 1);
  const expired = step(after, [[]], (RACE_RULES.magnetTime + .1) * 1000).state;
  assert.equal(expired.racers[0].magnetTimer, 0);
  assert.equal(expired.racers[0].coins, 2, 'the magnet is still active at the first respawn');
  assert.equal(step(expired, [[]], 5000).state.racers[0].coins, 2);
});

test('a pulse fires once, respects range and immunity, and lets a same-tick shield absorb the hit', () => {
  const state = race(5);
  Object.assign(state.racers[0], { item: 'pulse', coins: 2 });
  Object.assign(state.racers[1], { item: 'shield', coins: 7 });
  Object.assign(state.racers[2], { at: 80, lat: -4, item: 'magnet', coins: 4 });
  Object.assign(state.racers[3], { at: 84, invuln: .5, coins: 2 });
  const next = step(state, [[use], [use], [], [], []], tick).state;
  const [owner, shield, hit, immune, distant] = next.racers;
  assert.equal(next.shells.length, 0);
  assert.deepEqual([owner.coins, owner.hitCount, owner.trailingItem], [2, 0, null]);
  assert.deepEqual([shield.shieldTimer, shield.shieldBlocks, shield.invuln], [0, 1, RACE_RULES.shieldGrace]);
  assert.deepEqual([shield.coins, shield.hitCount], [7, 0]);
  assert.deepEqual([hit.hitItem, hit.hitBy, hit.spin, hit.item], ['pulse', 0, RACE_RULES.spinTime, 'magnet']);
  assert.deepEqual([hit.coins, hit.coinLosses, immune.hitCount, distant.hitCount], [1, 3, 0, 0]);
  const later = step(next, [], 1000).state;
  assert.equal(later.racers[1].hitCount, 0);
});

test('banana hits spend a shield first, lose at most the coins held, and leave walls harmless', () => {
  const state = race();
  const target = state.racers[0];
  Object.assign(target, { coins: 2, shieldTimer: 1 });
  const trap = { at: target.at, lat: target.lat, born: 0, expires: 5000, owner: 1 };
  state.bananas.push({ ...trap, id: 1 }, { ...trap, id: 2 });
  const saved = step(state, [[]], tick).state;
  assert.equal(saved.racers[0].shieldBlocks, 1);
  assert.equal(saved.racers[0].coins, 2);
  const hit = step(saved, [[]], 750).state;
  assert.equal(hit.racers[0].coinLosses, 2);
  assert.equal(hit.racers[0].coins, 0);
  const wall = race();
  Object.assign(wall.racers[0], { coins: 3, lat: 32, slip: 14 });
  const crashed = step(wall, [[]], tick).state;
  assert.equal(crashed.racers[0].wallCount, 1);
  assert.equal(crashed.racers[0].coins, 3);
});

test('bots use each new item and save a pulse until in range', () => {
  const state = onJoin(race(2), 0, { bot: true });
  for (const item of ['shield', 'magnet', 'coin_pouch', 'pulse']) {
    state.racers[0].item = item;
    assert.equal(bot(view(state, 0), 0).i, true, item);
  }
  state.racers[1].at += 50;
  assert.equal(bot(view(state, 0), 0).i, false);
});

test('shared bot steering aims only for available, reachable coins across laps', () => {
  const rows = [{ t: .012, lat: 3 }, { t: .015, lat: -8 }, { t: .98, lat: 1 }];
  const choose = (elapsed, range = 35) => coinLane(rows, [500, 0, 0], elapsed, 1000, 1990, 0, .5, range);
  assert.equal(choose(450), .5);
  assert.equal(choose(500), 3);
  assert.equal(choose(600, 20), .5);
});

test('side contact while converging on one coin line preserves forward travel', () => {
  const state = race(2);
  Object.assign(state.racers[0], { at: 90, lat: -.851, speed: 35, slip: 2 });
  Object.assign(state.racers[1], { at: 90, lat: .851, speed: 35, slip: -2 });
  const [a, b] = step(state, [], tick).state.racers;
  assert(b.lat - a.lat >= 1.7);
  assert(a.at > 90.55 && b.at > 90.55);
});

test('opposite sides of the circuit cannot collide as the signed gap wraps', () => {
  const state = race(2);
  const rear = state.racers[0];
  const front = state.racers[1];
  front.at = rear.at + state.length / 2 - .1;
  front.speed = 30;
  const [a, b] = step(state, [], tick).state.racers;
  assert.equal(a.at, rear.at);
  assert(b.at > front.at + .45);
  assert.equal(a.bumpCount + b.bumpCount, 0);
});
