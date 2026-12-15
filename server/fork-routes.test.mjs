import assert from 'node:assert/strict';
import test from 'node:test';
import { bot, initial, onJoin, onLeave, step, view } from '../room.server.js';
import { botInputFrame } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { projectDriver, racerTrackVelocity } from '../src/online-driving.js';
import {
  FORKS, EXTRA_FORKS, FORK_PADS, flights, runUp, RACE_RULES, WORLD_EVENTS, coinLayout, courseMotion,
  eventCenters, eventState, forkLane, forkLimits, nextRailStage, SNOW_RAMP, closedCoin,
  GIZA_GATES, tombGate, QUAY, SECTORS, eventLane, nearbyCoinIds, claimDrops, scatterCoins,
} from '../src/race-rules.js';
import { ROUTES } from '../src/adventure-layout.js';
import { STEP_MS } from './matchmaker.mjs';

const alpine = 'alpine-rail';
const drive = { f: 1, b: 0, s: 0, d: false, i: false };
const forks = [...Object.entries(FORKS), ...Object.entries(EXTRA_FORKS)];

function running(map, ...drivers) {
  let state = initial(drivers.length, 7, { map, laps: 3 });
  for (const seat of drivers.keys()) state = onJoin(state, seat, { name: 'Racer ' + seat });
  state.clock = RACE_RULES.countdownMs + 1000;
  state.elapsed = 1000;
  state.coinReady.fill(30000);
  for (const [seat, { t, ...data }] of drivers.entries()) {
    Object.assign(state.racers[seat], { at: state.length * t, lap: Math.floor(t) + 1, ...data });
  }
  return state;
}

test('each branch has a reachable coin line and stays clear of full-width items, pads and events', () => {
  assert.deepEqual(Object.keys(FORKS).sort(), [alpine, 'coral-reef', 'giza-sands',
    'guilin-river', 'kenya-safari', 'marrakesh-market', 'outback-rush', 'rio-carnival', 'sky-harbor', 'venice-tide']);
  assert.deepEqual(Object.keys(EXTRA_FORKS).sort(), ['giza-sands','guilin-river','outback-rush','rio-carnival']);
  for (const [map, [start, end, divider]] of forks) {
    const { items, pads } = ROUTES[map];
    for (const [a,b] of flights(map) ?? []) assert.ok(b <= start || a-runUp(a,b) >= end, map);
    for (const t of [...items, ...pads.map(([p]) => p)]) assert.ok(t < start || t > end, map);
    for (const [i, t] of (WORLD_EVENTS[map] ? eventCenters(map) : []).entries()) {
      const { span } = eventState(WORLD_EVENTS[map][i], i, 0);
      assert.ok(t + span < start || t - span > end, map);
    }
    const sides = new Set();
    for (const { t, lat } of coinLayout(map)) {
      if (t < start || t > end) continue;
      const [min, max] = forkLimits(map, t, lat, 1);
      assert.ok(lat >= min + RACE_RULES.kartRadius && lat <= max - RACE_RULES.kartRadius, map);
      sides.add(Math.sign(lat - divider));
    }
    assert.deepEqual(sides, new Set([-1, 1]), map);
  }
});

test('each marked boost works on its own branch only, including both canal currents', () => {
  for (const [map, [start, end]] of Object.entries(FORKS)) {
    for (const [u, lat, duration] of FORK_PADS[map]) {
      const t = start + (end - start) * u;
      const motion = courseMotion(map, t, lat);
      const water = map === 'venice-tide' && lat > 0;
      assert.equal(motion.kind, map === 'coral-reef' ? 'dive' : water ? 'water' : 'fork');
      assert.equal(motion.boost, true);
      assert.equal(courseMotion(map, t, -lat).boost, false);
      const state = running(map, { t, lat, speed: 30 }, { t, lat: -lat, speed: 30 });
      const [hit, missed] = step(state, [[drive], [drive]], 100).state.racers;
      assert.equal(hit.boostCount, 1, map);
      assert.equal(hit.boostKind, 'pad');
      assert.ok(Math.abs(hit.boost-(duration ?? RACE_RULES.padBoost))<.11);
      assert.equal(missed.boostCount, 0, map);
    }
  }
  const [start, end] = FORKS['venice-tide'];
  const t = start + (end-start)*.24;
  assert.ok(courseMotion('venice-tide', t, 7).grip < courseMotion('venice-tide', t, -7).grip);
});

test('long and short routes advance by different amounts at the same physical speed', () => {
  for (const [map, [start,end]] of forks) {
    let peak=0, lengthDifference=0;
    for(let i=0;i<100;i++) {
      const t=start+(end-start)*(i+.5)/100;
      const state=running(map,{t,lat:-7,speed:38},{t,lat:7,speed:38});
      const [left,right]=state.racers.map(r=>racerTrackVelocity(r,map).at);
      assert.ok(Math.min(left,right)>15 && Math.max(left,right)<65,map);
      peak=Math.max(peak,Math.abs(left-right));
      // Integrate physical metres per lap metre, including the nearly parallel decks.
      lengthDifference += 38*(1/left-1/right)*state.length*(end-start)/100;
    }
    assert.ok(Math.abs(lengthDifference)>5, map+' at '+start);
    if ([alpine,'venice-tide','giza-sands'].includes(map)) assert.ok(peak>10,map);
  }
});

test('pulses, magnets and scattered coins stay on the chosen road, with an open quay exception', () => {
  for(const [map,[a,b,mid]] of forks) {
    const t=a+(b-a)*.24, x=mid-2.8, y=mid+2.8;
    const state=running(map,{t,lat:x,item:'pulse'},{t,lat:y,coins:5});
    const fired=step(state,[[{...drive,i:true}]],STEP_MS).state;
    assert.equal(fired.racers[0].itemUsed,'pulse');
    assert.equal(fired.racers[1].coins,5,map);
    const at=state.length*t, drops=[];
    scatterCoins(drops,0,3,1000,at,x,state.length,map);
    for (const coin of drops) {
      const [lo,hi]=forkLimits(map,coin.at/state.length,x,1);
      assert.ok(coin.lat>lo && coin.lat<hi);
    }
    const ids=[];
    claimDrops(drops,1,1700,at,y,state.length,0,1,ids,map);
    assert.deepEqual(ids,[]);
    assert.equal(drops.length,3);
    assert.deepEqual(nearbyCoinIds([{t,lat:x}],t,y,state.length,0,1,[],map),[]);
    if(map==='venice-tide') {
      const plaza=(a+b)/2;
      assert.deepEqual(nearbyCoinIds([{t:plaza,lat:x}],plaza,y,state.length,0,1,[],map),[0]);
    }
  }
});

test('room physics and local prediction rebound from both faces of the divider without crossing it', () => {
  for (const [map, [start, end, divider]] of forks) {
    for (const side of [-1, 1]) {
      const t = start + (end-start)*(map==='venice-tide' ? .28 : .5);
      const label = map + ' side ' + side;
      let state = running(map, { t, lat: divider + side * 2.6, speed: 36, angle: -side * .63 });
      const predicted = { ...state.racers[0] };
      for (let i = 0; i < 8; i++) {
        const next = step(state, [[drive]], STEP_MS).state;
        projectDriver(predicted, drive, next.elapsed - state.elapsed, next.elapsed, state);
        const k = next.racers[0];
        assert.ok(side * (k.lat - divider) > RACE_RULES.kartHalfWidth, label);
        const { minLat, maxLat } = racerTrackVelocity(k, map);
        assert.ok(side < 0 ? maxLat < divider : minLat > divider, label);
        for (const field of ['at', 'lat', 'angle', 'speed', 'slip', 'wallCount']) {
          assert.ok(Math.abs(predicted[field] - k[field]) < 1e-8, label + ' ' + field);
        }
        state = next;
      }
      assert.ok(state.racers[0].wallCount > 0, label);
    }
  }
});

test('boats can cross the entire Venice quay and rejoin either road without a wall hit', () => {
  const map='venice-tide', [a,b]=FORKS[map], at=u=>a+(b-a)*u;
  for (const [stage,sign] of [[2,-1],[3,1]]) {
    for (const u of [.43,.5,.56]) {
      for (const x of [-8,0,8]) {
        assert.deepEqual(forkLimits(map,at(u),x,stage),[-13.2,13.2]);
        assert.equal(courseMotion(map,at(u),x,0,stage).kind,'fork');
      }
      assert.equal(Math.sign(forkLane(map,at(u),-sign*7,1,stage)),sign);
    }
    for (const u of [QUAY[0]-.03,QUAY[1]+.03]) {
      assert.ok(forkLimits(map,at(u),-4,stage)[1]<0);
      assert.equal(courseMotion(map,at(u),6,0,stage).kind,'water');
    }
    let state=running(map,{t:stage-1+at(.465),angle:sign*.49,lat:-sign*2,speed:34,stage});
    state.stage=stage;
    const predicted={...state.racers[0]};
    for(let i=0;i<10;i++) {
      const next=step(state,[[drive]],STEP_MS).state;
      projectDriver(predicted,drive,next.elapsed-state.elapsed,next.elapsed,state);
      assert.ok(Math.abs(predicted.lat-next.racers[0].lat)<1e-8);
      state=next;
    }
    assert.ok(predicted.lat*sign>0);
    assert.equal(predicted.wallCount,0);
  }
});

test('Giza splits before the straight without copying the tomb gates or their pads', () => {
  const map = 'giza-sands';
  const [start,end,mid] = EXTRA_FORKS[map];
  assert.ok(end < FORKS[map][0]);
  assert.ok(forkLane(map,start-.02,0,0,1) < mid);
  assert.ok(forkLane(map,start-.02,0,1,1) > mid);
  assert.ok(forkLane(map,start+.02,mid+.5,0,1) > mid);
  for (const [u,x] of [...FORK_PADS[map], [GIZA_GATES[0],tombGate(0,0,2).x]]) {
    const motion = courseMotion(map,start+(end-start)*u,x,0,2);
    assert.equal(motion.kind,'fork');
    assert.ok(!motion.impact && !motion.boost);
  }
});

test('Giza gates alternate, mirror on the final lap and always leave one path through', () => {
  const map='giza-sands', [a,b]=FORKS[map];
  for(const [i,u] of GIZA_GATES.entries()) {
    const t=a+(b-a)*u;
    assert.equal(tombGate(i,0,2).shut,i===0);
    assert.notEqual(tombGate(i,0,2).x,tombGate(i,0,3).x);
    for (let stage=1;stage<=3;stage++) for (let ms=0;ms<6000;ms+=75) {
      const {x,shut}=tombGate(i,ms,stage);
      if (stage===1 && i===1) assert.equal(shut,false);
      const actual=courseMotion(map,t,x,ms,stage);
      assert.equal(!!actual.impact,shut);
      const lane=forkLane(map,t,x,2,stage,ms,2270,32);
      assert.ok(!courseMotion(map,t,lane,ms,stage).impact);
      assert.ok(!courseMotion(map,t,7,ms,stage).impact);
    }
  }
});

test('the downhill run adds one scoring gate each lap and rewards the indicated side only', () => {
  const map='alpine-rail';
  for(const [stage,line] of [[1,'LR'],[2,'RLR'],[3,'LRLR']]) {
    for(const [i,[t]] of SECTORS[map][1].entries()) {
      const lane=line[i]==='L' ? -5.8 : 5.8;
      const hit=courseMotion(map,t,lane,0,stage);
      assert.equal(hit.boost,i<line.length);
      assert.equal(courseMotion(map,t,-lane,0,stage).boost,false);
      if (i<line.length) assert.equal(eventLane(map,t-.008,2461,0,40,stage),lane);
    }
  }
});

test('Alpine closures wait for slower traffic in both approaches, ignoring departed racers', () => {
  const [start, end] = FORKS[alpine];
  for (const stage of [1, 2]) {
    for (const t of [start - .015, (start + end) / 2, end + .015]) {
      const local = [{ lap: stage + 1, trackT: .1 }, { lap: stage, trackT: t }];
      assert.equal(nextRailStage(stage, local), stage);
      local[1].trackT = .8;
      assert.equal(nextRailStage(stage, local), stage, 'the descent is still occupied');
      local[1].trackT = .95;
      assert.equal(nextRailStage(stage, local), stage + 1);
      const state = running(alpine, { t: stage + .1, lat: 0 }, { t: stage - 1 + t, lat: 7 });
      state.stage = stage;
      const occupied = step(state, [[], []], STEP_MS).state;
      assert.equal(occupied.stage, stage);
      const clear = step(onLeave(occupied, 1), [[], []], STEP_MS).state;
      assert.equal(clear.stage, stage + 1);
      assert.equal(clear.racers[0].stage, clear.stage);
    }
  }
});

test('an Alpine driver approaching the closed lane is guided into the open one in room and prediction', () => {
  const [start] = FORKS[alpine];
  for (const [stage, open] of [[2, 1], [3, -1]]) {
    const t = stage - 1 + start - .021;
    let state = running(alpine, { t, lat: -7 * open, speed: 40, stage });
    state.stage = stage;
    const predicted = { ...state.racers[0] };
    for (let frame = 0; frame < 60; frame++) {
      const next = step(state, [[drive]], STEP_MS).state;
      projectDriver(predicted, drive, next.elapsed - state.elapsed, next.elapsed, state);
      assert.ok(Math.abs(predicted.lat - next.racers[0].lat) < 1e-8);
      state = next;
    }
    assert.ok(predicted.at / state.length > stage - 1 + start);
    assert.ok(predicted.lat * open > RACE_RULES.kartHalfWidth);
  }
});

test('the snowy descent changes grip, hides the closed coin trail and unlocks the trick ramp', () => {
  assert.ok(courseMotion(alpine,.6,-7,0,3).grip < courseMotion(alpine,.6,-7,0,1).grip);
  assert.equal(closedCoin({t:.52,lat:7},3),true);
  assert.equal(closedCoin({t:.52,lat:-7},3),false);
  assert.equal(closedCoin({t:.52,lat:-7},2),true);
  for (const stage of [1,2,3]) {
    const t = stage-1 + SNOW_RAMP[0][0] - .0002;
    let state = running(alpine,{t,stage,speed:36,lat:0});
    state.stage = stage;
    const pose = {...state.racers[0]};
    for (let i=0;i<35;i++) {
      const input = i===3 ? {...drive,p:true} : drive;
      const next = step(state,[[input]],STEP_MS).state;
      const expected = next.racers[0];
      projectDriver(pose, input, next.elapsed-state.elapsed, next.elapsed, state);
      assert.ok(Math.abs(pose.airHeight-expected.airHeight)<1e-7);
      state=next;
    }
    const r = state.racers[0];
    assert.equal(r.jumpCount, stage === 3 ? 1 : 0);
    assert.equal(r.landCount, r.jumpCount);
    if (stage===3) assert.equal(r.boostKind,'trick');
  }
});

test('Alpine Express starts with both lanes and switches to the railway lane on the last lap', () => {
  const [start, end] = FORKS[alpine];
  let state = initial(8, 93, { map: alpine, laps: 3 });
  assert.equal(state.laps,2);
  for (let i = 0; i < 8; i++) state = onJoin(state, i, { bot: true });
  const paths = [new Set(), new Set()];
  for (let frame = 1; !state.done && frame < 8500; frame++) {
    const commands = state.racers.map((k, i) => k.finish === null && botInputFrame(frame, i, STEP_MS, 8)
      ? [bot(view(state, i), i)] : []);
    state = step(state, commands, STEP_MS).state;
    for (const [seat, k] of state.racers.entries()) {
      const t = (k.at / state.length) % 1;
      if (t <= start + .015 || t >= end - .015) continue;
      assert.equal(k.stage, state.stage);
      assert.equal(Math.sign(forkLane(alpine, t, k.lat, seat, k.stage)), Math.sign(k.lat));
      paths[k.lap - 1].add(Math.sign(k.lat));
    }
  }
  assert.ok(state.done && state.racers.some(k => k.finish !== null));
  assert.deepEqual(paths, [new Set([-1, 1]), new Set([1])]);
  assert.ok(state.racers.every(k => k.wallCount === 0));
});
