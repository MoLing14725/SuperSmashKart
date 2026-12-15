import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { projectDriver } from '../src/online-driving.js';
import {
  RACE_RULES, WORLD_EVENTS, FORKS, bankEdge, bridgeRise, courseMotion, eventCenters, eventLane, eventSpeed, eventState,
} from '../src/race-rules.js';
import { WORLD_ROUTES } from '../src/world-routes.js';
import { roomSourceForExport } from '../tools/room-source.mjs';
import { STEP_MS } from './matchmaker.mjs';

const gas = { f: 1, b: 0, s: 0, d: false, i: false };

test('each world circuit has its own route and three timed sectors clear of pickups and boost pads', () => {
  const maps = Object.keys(WORLD_ROUTES);
  assert.deepEqual(Object.keys(WORLD_EVENTS).sort(), maps.sort());
  assert.equal(new Set(maps.map(map => JSON.stringify(WORLD_ROUTES[map].points))).size, maps.length);
  for (const [map, { items, pads }] of Object.entries(WORLD_ROUTES)) {
    const centers = eventCenters(map);
    assert.equal(centers.length, 3, map);
    assert.equal(WORLD_EVENTS[map].length, centers.length, map);
    assert.equal(courseMotion(map, 0, 0, 500), null);
    for (const [i, center] of centers.entries()) {
      const { span } = eventState(WORLD_EVENTS[map][i], i, 0);
      for (const t of [...items, ...pads.map(([at]) => at)]) assert.ok(Math.abs(t - center) > span + .005, map);
      assert.equal(courseMotion(map, center + span + .0001, 0, 1000), null, map);
    }
  }
});

test('bots aim at the gate on arrival, then release their steering target after passing', () => {
  // At 20 m/s the kart will reach the gate 1.5 seconds after seeing it 30 m ahead.
  const map = 'kyoto-bloom', [first] = eventCenters(map), length = 2000, at = first - 30 / length;
  for (const elapsed of [0, 3000, 6000]) {
    const lane = eventLane(map, at, length, elapsed, 20);
    const gate = eventState('gate', 0, elapsed + 1500);
    assert.ok(Math.abs(lane - gate.x) < 1e-9);
    assert.equal(courseMotion(map, first, lane, elapsed + 1500).boost, true);
    assert.equal(courseMotion(map, first, lane, elapsed).boost, false);
  }
  assert.equal(eventLane(map, first - 100 / length, length, 0, 20), null);
  assert.equal(eventLane(map, first + 15 / length, length, 0, 20), null);
  assert.equal(eventLane('palm-cove', at, length, 0, 20), null);
});

test('traffic lights and carnival beats trade lanes, but only the red light slows a kart', () => {
  for (const [map, halfPeriod, red] of [['paris-glow', 4000, true], ['rio-carnival', 1500, false]]) {
    const [first] = eventCenters(map);
    for (const [elapsed, lane] of [[500, -6], [500 + halfPeriod, 6]]) {
      const green = courseMotion(map, first, lane, elapsed);
      const other = courseMotion(map, first, -lane, elapsed);
      assert.equal(green.boost, true);
      assert.equal(other.boost, false);
      assert.equal(eventSpeed(32, green, .1), 32);
      assert.equal(eventSpeed(32, other, .1) < 32, red);
    }
  }
});

test('a long light strip boosts once per crossing even after the ordinary pad cooldown', () => {
  for (const map of ['rio-carnival', 'paris-glow']) {
    const [first] = eventCenters(map);
    let state = onJoin(initial(1, 7, { map, laps: 3 }), 0, { name: 'Racer' });
    state.clock = RACE_RULES.countdownMs + 500;
    state.elapsed = 500;
    state.coinReady.fill(30000);
    const entrance = first - eventState(WORLD_EVENTS[map][0], 0, state.elapsed).span + .0002;
    Object.assign(state.racers[0], { at: entrance * state.length, lat: -6, speed: 32 });
    const crossing = step(state, [[gas]], 400).state;
    const k = crossing.racers[0];
    assert.equal(k.padLock, 0);
    assert.equal(courseMotion(map, k.at / state.length, k.lat, crossing.elapsed).boost, true);
    assert.equal(k.boostCount, 1, map);
    state = step(crossing, [[gas]], 150).state;
    assert.equal(state.racers[0].boostCount, 1);
    // A second visit after leaving the strip should award a new boost.
    for (let i=0; i<10 && state.racers[0].onBoostLane; i++) state=step(state,[[gas]],STEP_MS).state;
    assert.ok(!state.racers[0].onBoostLane);
    assert.equal(state.racers[0].boostCount, 1);
    Object.assign(state.racers[0], { lap: 2, at: (1 + entrance) * state.length, lat: -6 });
    assert.equal(step(state, [[gas]], STEP_MS).state.racers[0].boostCount, 2, map);
  }
});

test('a rising bridge connects to the road at both ends and only boosts along its raised centre', () => {
  const [first] = eventCenters('venice-tide');
  const high = eventState('bridge', 0, 2000);
  const low = eventState('bridge', 0, 6000);
  assert.ok(bridgeRise(0, high.wave) > bridgeRise(.5, high.wave));
  assert.equal(bridgeRise(-.5, high.wave), bridgeRise(.5, high.wave));
  for (const end of [-1, 1]) assert.equal(bridgeRise(end, high.wave), 0);
  assert.equal(bridgeRise(0, low.wave), 0);
  assert.equal(courseMotion('venice-tide', first, 0, 2000).boost, true);
  assert.equal(courseMotion('venice-tide', first, 0, 6000).boost, false);
  assert.equal(courseMotion('venice-tide', first, high.width + .1, 2000).boost, false);
  assert.equal(courseMotion('venice-tide', first + high.span / 2, 0, 2000).boost, false);
});

test('wind and tide reverse direction, while sand and ice affect different handling properties', () => {
  for (const [time, side] of [[2000, 1], [6000, -1]]) {
    const sample = (map, lat) => courseMotion(map, eventCenters(map)[0], lat, time);
    const wind = sample('dutch-windmills', 0);
    const tide = sample('guilin-river', 6 * side);
    assert.ok(wind.push * side > 0 && tide.push * side > 0);
    assert.ok(tide.speed < wind.speed);
    const ice = sample('iceland-lights', 6 * side);
    const sand = sample('giza-sands', 6);
    assert.ok(ice.grip < sand.grip && ice.steer < sand.steer);
    assert.ok(sand.speed < ice.speed && sand.drag > 0);
    for (const map of ['guilin-river', 'iceland-lights']) {
      assert.equal(sample(map, -6 * side), null);
    }
  }
});

test('bank effects meet the shoulder, leave the middle clear and match the visible edge', () => {
  for (const [map,i,side] of [['giza-sands',0,1],['giza-sands',2,-1],['alpine-rail',1,-1],['venice-tide',1,1]]) {
    const kind = WORLD_EVENTS[map][i], center = eventCenters(map)[i];
    const {span} = eventState(kind,i,0);
    assert.equal(bankEdge(map,i,1),side*13.2);
    assert.equal(bankEdge(map,i,-1),side*13.2);
    for (const u of [-.85,-.35,0,.54,.85]) {
      const t=center+span*u, edge=bankEdge(map,i,u);
      for (const time of [2000,6000]) {
        assert.equal(courseMotion(map,t,edge+side*.05,time)?.kind,kind);
        for (const lat of [0,edge-side*.05,-side*12]) assert.equal(courseMotion(map,t,lat,time),null);
        assert.ok(eventLane(map,t,2400,time,35)*side<0);
      }
    }
  }
});

test('crossings clear the road periodically and cannot trap slow or reversing karts', () => {
  for (const map of ['outback-rush', 'kenya-safari', 'alpine-rail', 'mexico-fiesta']) {
    const [first] = eventCenters(map);
    const blocked = courseMotion(map, first, 0, 4000);
    assert.ok(blocked.drag > 0, map);
    assert.equal(courseMotion(map, first, 0, 2000), null);
    assert.equal(eventLane(map, first, 2000, 2000, 30), null);
    const escape = eventLane(map, first, 2000, 4000, 30);
    assert.ok(Math.abs(escape) <= 10);
    assert.equal(courseMotion(map, first, escape, 4000), null);
    assert.ok(eventSpeed(38, blocked, .1) < 38);
    for (const speed of [8, 0, -5]) assert.equal(eventSpeed(speed, blocked, .1), speed);
  }
  const [, second] = eventCenters('iceland-lights');
  assert.equal(courseMotion('iceland-lights', second, 0, 3200), null);
  assert.ok(courseMotion('iceland-lights', second, 0, 1000).drag > 0);
});

// Pick an actual in-lane phase of each moving element, on lap two. The
// authoritative room alone awards coins, so isolate the motion comparison.
function eventStart(map, index) {
  const kind = WORLD_EVENTS[map][index];
  const center = eventCenters(map)[index];
  for (let ms = 500; ms < 9000; ms += 250) {
    const z = eventState(kind, index, ms);
    if (FORKS[map] && ['ice','tide','sand'].includes(kind)) z.x = Math.sign(bankEdge(map,index,0))*7;
    if (!z.active || Math.abs(z.x) > 8) continue;
    const state = onJoin(initial(1, 7, { map, laps: 3 }), 0, { name: 'Racer' });
    state.clock = RACE_RULES.countdownMs + ms;
    state.elapsed = ms;
    state.coinReady.fill(30000);
    Object.assign(state.racers[0], { lap: 2, at: (1 + center) * state.length, lat: z.x, speed: 38 });
    assert.equal(courseMotion(map, center, z.x, ms)?.kind, kind, map);
    return state;
  }
  assert.fail(map + ' has no reachable ' + kind);
}

test('all timed sectors agree in interleaved room steps, local prediction and the ShortGame export', async t => {
  const source = readFileSync(new URL('../room.server.js', import.meta.url), 'utf8');
  const runtime = await createRoomRuntime(roomSourceForExport(source), 'realtime');
  t.after(() => runtime.dispose());
  const states = Object.keys(WORLD_ROUTES).flatMap(map => eventCenters(map).map((_, i) => eventStart(map, i)));
  for (let frame = 1; frame <= 20; frame++) {
    for (const [i, state] of states.entries()) {
      const pose = { ...state.racers[0] };
      const next = step(state, [[gas]], STEP_MS).state;
      const built = runtime.step(state, [[gas]], STEP_MS, frame).racers[0];
      // Packets can contain one or two complete physics steps at 33 ms.
      projectDriver(pose, gas, next.elapsed - state.elapsed, next.elapsed, state);
      for (const key of ['at', 'lat', 'angle', 'speed', 'slip', 'boostCount']) {
        const expected = next.racers[0][key];
        const label = state.map + ' ' + key + ' frame ' + frame;
        assert.ok(Math.abs(pose[key] - expected) < 1e-9, 'prediction ' + label);
        assert.ok(Math.abs(built[key] - expected) < 1e-9, 'export ' + label);
      }
      states[i] = next;
    }
  }
});
