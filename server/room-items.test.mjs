import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { boxLane, RACE_RULES, physicsSubsteps } from '../src/race-rules.js';
import { Matchmaker } from './matchmaker.mjs';

const idle = { f: 0, b: 0, s: 0, d: false, i: false };
const useItem = { ...idle, i: true };

function race() {
  let state = onJoin(initial(2), 0, { name: 'Player 1' });
  state = onJoin(state, 1, { name: 'Player 2' });
  state.clock = 3550;
  state.elapsed = 50;
  state.racers[0].at = 90;
  state.racers[0].lat = 0;
  state.racers[1].at = 250;
  state.racers[1].lat = 0;
  return state;
}

function tick(state, a = idle, b = idle) {
  return step(state, [[a], [b]], 50).state;
}

function finishDraw(state, keepPressing = idle) {
  const steps = Math.ceil((state.racers[0].drawUntil - state.elapsed) / 50);
  for (let i = 0; i < steps; i++) state = tick(state, keepPressing);
  return state;
}

test('fills two slots in order, preserves a full inventory, and promotes the second item after use', () => {
  let state = race();
  // Three boxes in the first item row of Palm Cove Circuit.
  state.racers[0].at = 171.42;
  state.racers[0].lat = boxLane(0);
  const pickupElapsed = state.elapsed + 50 / physicsSubsteps(50);
  state = tick(state);
  assert.equal(state.racers[0].item, null, 'The box opens before the award is usable');
  assert(Math.abs(state.racers[0].drawUntil - pickupElapsed - RACE_RULES.itemDraw * 1000) < 1e-9);
  assert.equal(state.racers[0].pickupSlot, 0);
  state = finishDraw(state, useItem);
  assert.equal(state.racers[0].item, 'mushroom');
  assert.equal(state.racers[0].itemUseCount, 0);
  assert.equal(state.racers[0].awardCount, 1);
  state.racers[0].lat = boxLane(1);
  state = tick(state);
  assert.equal(state.racers[0].pickupSlot, 1);
  state.racers[0].lat = boxLane(2);
  state = tick(state);
  assert.equal(state.boxes[2], 0, 'Another box cannot replace a running draw');
  state = finishDraw(state);
  assert.deepEqual([state.racers[0].item, state.racers[0].reserveItem], ['mushroom', 'banana']);
  state = tick(state);
  assert.equal(state.boxes[2], 0, 'Driving through a box with a full inventory does not open it');
  state.racers[0].at = 215;
  state = tick(state, useItem);
  assert.deepEqual([state.racers[0].item, state.racers[0].reserveItem], ['banana', null]);
  assert.equal(state.racers[0].boostKind, 'item');
  state = tick(state, useItem);
  assert.equal(state.racers[0].item, 'banana', 'A cooldown press does not throw the next item');
  for (let i = 0; i < 6; i++) state = tick(state);
  assert.equal(state.racers[0].item, 'banana', 'A blocked press is not buffered');
  state = tick(state, useItem);
  assert.equal(state.racers[0].item, null);
  assert.equal(state.bananas.length, 1);
  assert.equal(state.bananas[0].owner, 0);
});

test('a reserved draw moves to the first slot if the held item is used mid-animation', () => {
  let state = race();
  Object.assign(state.racers[0], { item: 'mushroom', at: 171.42, lat: -4 });
  state = tick(state);
  assert.equal(state.racers[0].pickupSlot, 1);
  state.racers[0].at = 200;
  state = tick(state, useItem);
  const drawing = state.racers[0];
  assert.equal(drawing.item, null);
  assert(drawing.drawUntil > state.elapsed);
  assert.equal(drawing.pickupSlot, 0);
  state = finishDraw(state);
  assert.deepEqual([state.racers[0].item, state.racers[0].reserveItem], ['mushroom', null]);
  assert.equal(state.racers[0].awardCount, 1);
});

test('discards countdown and finishing presses and accepts a legacy Mushroom snapshot', () => {
  let state = race();
  state.clock = 3500;
  state.elapsed = 0;
  state.racers[0].item = true;
  state = tick(state, useItem);
  assert.equal(state.racers[0].item, 'mushroom');
  assert.equal(state.racers[0].itemUseCount, 0);
  state = tick(state);
  assert.equal(state.racers[0].item, 'mushroom');
  state.racers[0].finish = state.elapsed;
  state = tick(state, useItem);
  assert.equal(state.racers[0].item, 'mushroom');
  assert.equal(state.racers[0].itemUseCount, 0);
});

test('a Banana causes one stun, preserves both items, and grants separate hit protection', () => {
  let state = race();
  state.racers[0].item = 'banana';
  state.racers[1].item = 'mushroom';
  state.racers[1].reserveItem = 'banana';
  state = tick(state, useItem);
  const banana = state.bananas[0];
  state.racers[1].at = banana.at - 1.9;
  state.racers[1].lat = banana.lat;
  state.racers[1].speed = 22;
  state = tick(state);
  const hit = state.racers[1];
  assert.equal(state.bananas.length, 0);
  assert.equal(hit.hitCount, 1);
  assert.equal(hit.hitBy, 0);
  assert.equal(hit.spinDuration, RACE_RULES.spinTime);
  assert(hit.spin > 0 && hit.invuln > hit.spin);
  assert.deepEqual([hit.item, hit.reserveItem], ['mushroom', 'banana']);

  // Cars only ghost against other cars during the stun.
  Object.assign(state.racers[0], { at: 50, lat: 0, speed: 0, slip: 0 });
  Object.assign(state.racers[1], { at: 50, lat: 0, speed: 0, slip: 0 });
  state = tick(state, idle, useItem);
  assert.equal(state.racers[0].lat, state.racers[1].lat);
  assert.equal(state.racers[1].itemUseCount, 0);
  state.racers[1].lat = 50;
  state = tick(state, idle, useItem);
  assert(state.racers[1].lat < 30, 'Course walls still constrain a stunned kart');

  const recoverySteps = Math.ceil(state.racers[1].spin / 0.05);
  for (let i = 0; i < recoverySteps; i++) state = tick(state);
  assert.equal(state.racers[1].spin, 0);
  assert(state.racers[1].invuln > 0, 'Item protection continues after controls return');
  Object.assign(state.racers[1], { at: 50, lat: 0, speed: 0, slip: 0 });
  state.bananas.push({ ...banana, id: 2, at: 50, lat: 0, born: state.elapsed });
  state = tick(state, idle, useItem);
  assert.equal(state.racers[1].hitCount, 1);
  assert.equal(state.bananas.length, 1, 'Recovery immunity does not remove the trap');
  assert.equal(state.racers[1].item, 'banana');
  assert.equal(state.racers[1].itemUseCount, 1);
  assert.notEqual(state.racers[1].lat, state.racers[0].lat, 'Normal chassis contact resumes during hit protection');
});

test('solid karts receive a bounded bump and position correction never advances a lap', () => {
  let state = race();
  const a = state.racers[0], b = state.racers[1];
  a.at = 75;
  a.speed = 8;
  b.at = 77;
  state = tick(state);
  assert.equal(state.racers[0].bumpCount, 1);
  assert.equal(state.racers[0].bumpWith, 1);
  assert.equal(state.racers[0].bumpClock, state.racers[1].bumpClock);
  assert(state.racers[0].bumpClock > 0 && state.racers[0].bumpAt > 75 && state.racers[0].bumpAt < 78);
  assert(state.racers[0].speed < state.racers[1].speed * 2);
  assert(Math.abs(state.racers[1].at - state.racers[0].at) >= 2.39);
  assert.equal(state.racers[0].lap, 1);
  assert.equal(state.racers[1].lap, 1);

  Object.assign(state.racers[0], { at: state.length - 1, lat: 0, speed: 0, slip: 0 });
  Object.assign(state.racers[1], { at: state.length - 0.45, lat: 0, speed: 0, slip: 0 });
  state = tick(state);
  assert(state.racers.every(racer => racer.finish === null && racer.at < state.length));
});

test('side-by-side clearance fits the chassis and ground cars do not bump flying cars', () => {
  let state = race();
  Object.assign(state.racers[0], { at: 250, lat: 0 });
  Object.assign(state.racers[1], { at: 250, lat: 2 });
  state = tick(state);
  assert.deepEqual(state.racers.map(r => r.lat), [0, 2], 'Two meter center spacing clears the model');
  Object.assign(state.racers[1], { lat: 1.2, airHeight: 1.5 });
  state = tick(state);
  assert.deepEqual(state.racers.map(r => r.lat), [0, 1.2], 'Airborne car clears the chassis');
  Object.assign(state.racers[1], { lat: 1.2, airHeight: 0, airVy: 0 });
  state = tick(state);
  assert(state.racers[1].lat - state.racers[0].lat >= 1.69);
});

test('two fast opposing karts cannot tunnel through one another between room ticks', () => {
  let state = race();
  Object.assign(state.racers[0], { at: 250, lat: 0, speed: 50 });
  Object.assign(state.racers[1], { at: 253.1, lat: 0, angle: Math.PI, speed: 50 });
  state = step(state, [[idle], [idle]], 100).state;
  const [a, b] = state.racers;
  assert.equal(a.bumpCount, 1);
  assert(a.at + 2.5 < b.at);
  assert(a.speed < 0 && b.speed < 0, 'Both reverse direction after the impact');
});

test('Banana IDs are deterministic, owner grace applies, and inactive traps expire', () => {
  let state = race();
  for (let i = 0; i < 23; i++) {
    Object.assign(state.racers[0], { at: 90, lat: 0, item: 'banana', itemCooldown: 0 });
    state = tick(state, useItem);
  }
  assert.equal(state.bananas.length, 20);
  assert.deepEqual([state.bananas[0].id, state.bananas.at(-1).id, state.nextBananaId], [4, 23, 24]);
  // Keep only the most recent trap and place its own racer on top immediately.
  const banana = state.bananas.at(-1);
  state.bananas = [banana];
  Object.assign(state.racers[0], { at: banana.at, lat: banana.lat });
  state = tick(state);
  assert.equal(state.racers[0].hitCount, 0);
  assert.equal(state.bananas.length, 1);
  // Expired hazards are removed before collision checks, including when the room clock catches up.
  state.clock = banana.expires + 3500;
  state = tick(state);
  assert.deepEqual(state.bananas, []);
  assert.equal(state.racers[0].hitCount, 0);
});

test('server ingress drops a stale item press during countdown or stun', () => {
  const queue = new Matchmaker();
  const players = Array.from({ length: 8 }, (_, index) => ({ id: String(index), name: 'P' + index, guest: false }));
  const config = { characterIndex: 0, difficulty: 'normal', driveMode: 'manual', laps: 1 };
  for (const player of players) queue.admit(player, config, 'queue', null, 0);
  const { room, seat } = queue.members.get(players[0].id);
  room.state.staging = null;
  room.state.racers[seat].item = 'mushroom';
  queue.input(players[0], room.id, { ...useItem, seq: 1 }, 0);
  assert.equal(room.seats[seat].inbox[0].i, false);
  room.state.clock = 3550;
  room.state.elapsed = 50;
  room.state.racers[seat].spin = 0.01;
  queue.input(players[0], room.id, { ...useItem, seq: 2 }, 1);
  assert.equal(room.seats[seat].inbox[0].i, false);
  queue.tick(50);
  assert.equal(room.state.racers[seat].item, 'mushroom');
  queue.input(players[0], room.id, { ...useItem, seq: 3 }, 51);
  queue.tick(100);
  assert.equal(room.state.racers[seat].item, null);
});
