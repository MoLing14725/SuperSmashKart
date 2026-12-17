import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bot, initial, onJoin, step, view } from '../room.server.js';
import { botInputFrame, createAccountRuntime, createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { ROUTES } from '../src/adventure-layout.js';
import { OnlineMotion } from '../src/online-motion.js';
import { CIRCUITS, resolveCircuit } from '../src/online-settings.js';
import { projectDriver } from '../src/online-driving.js';
import { ITEM_ROW, COURSE_ZONES, FORKS, LAUNCH_RUN, RACE_RULES, WORLD_EVENTS, WORLD_RAMPS, activeAt, courseMotion, courseLaps, flights, runUp } from '../src/race-rules.js';
import { STEP_MS } from './matchmaker.mjs';
import { roomSourceForExport } from '../tools/room-source.mjs';

const drive = { f: 1, b: 0, s: 0, d: false, i: false };
const maps = Object.keys(ROUTES);
const retiredMap = 'palm-cove-reverse';
const [[skyStart, skyEnd]] = COURSE_ZONES.glides;
const skyPeak = (skyStart + skyEnd) / 2;
function running(map, t, lat = 0, laps = 1) {
  const state = onJoin(initial(1, 0, { map, laps }), 0, { name: 'Racer' });
  state.clock = 4000;
  state.elapsed = state.clock - RACE_RULES.countdownMs;
  Object.assign(state.racers[0], { at: t * state.length, lat, speed: 38, lap: Math.floor(t) + 1 });
  return state;
}

test('the client offers only current courses and restores stale selections to Palm Cove', () => {
  assert.deepEqual(Object.keys(CIRCUITS).sort(), ['palm-cove', ...maps].sort());
  for (const map of Object.keys(CIRCUITS)) assert.equal(resolveCircuit(map), map);
  for (const invalid of [undefined, retiredMap, 'constructor']) assert.equal(resolveCircuit(invalid), 'palm-cove');
});

test('ShortGame runs both scripts and honours only the host’s circuit for private rooms', async () => {
  const source = file => readFileSync(new URL(file, import.meta.url), 'utf8');
  const account = await createAccountRuntime(source('../account.server.js'));
  const room = await createRoomRuntime(roomSourceForExport(source('../room.server.js')), 'realtime');
  const ctx = { opId: 'test:select-race' };
  const select = map => account.act(null, 'select-race',
    { difficulty: 'normal', laps: 1, driveMode: 'manual', characterIndex: 0, map }, ctx);
  try {
    assert.ok(select('constructor').reject);
    assert.equal(select().account.map, 'palm-cove');
    // Retired courses cannot be selected, but existing hosts keep their other settings.
    const legacy = { map: retiredMap, difficulty: 'hard', laps: 5, driveMode: 'assist', characterIndex: 6 };
    assert.ok(select(legacy.map).reject);
    const restored = account.setup([legacy, select().account], ctx).setup;
    assert.equal(restored.map, 'palm-cove');
    assert.ok(!Object.hasOwn(restored,'laps'));
    assert.equal(room.initial(2,3,restored).laps, courseLaps('palm-cove'));
    assert.equal(restored.difficulty, legacy.difficulty);
    assert.equal(restored.driveMode, legacy.driveMode);
    assert.deepEqual(restored.characters, [legacy.characterIndex, 0]);
    assert.deepEqual(room.initial(2, 3, legacy), room.initial(2, 3, { ...legacy, map: 'palm-cove' }));
    for (const map of maps) {
      const { setup } = account.setup([select(map).account, select().account], ctx);
      let state = room.initial(2, 3, setup);
      assert.equal(state.map, map);
      assert.equal(state.laps, courseLaps(map));
      assert.equal(room.initial(2,3,{...setup,laps:5}).laps,state.laps);
      assert.equal(state.boxes.length, ROUTES[map].items.length * ITEM_ROW.count);
      state = room.onJoin(state, 0, { name: 'Host' });
      state = room.onJoin(state, 1, { bot: true });
      state = room.step(state, [[{ startRace: true }], []], STEP_MS, 1);
      state = room.step(state, [[{ readyForRace: true }], []], RACE_RULES.loadingMinMs, 2);
      assert.equal(state.staging, null);
      assert.equal(room.view(state, 1).map, map);
      const command = room.bot(room.view(state, 1), 1, 3, 3);
      assert.equal(typeof command.f, 'number');
      assert.equal(room.step(state, [[drive], [command]], STEP_MS, 3).map, map);
    }
  } finally {
    room.dispose();
    account.dispose();
  }
});

test('the room awards every ordinary pad at its authored track position and lane', () => {
  for (const [map, route] of Object.entries(ROUTES)) {
    for (const [t, lat] of route.pads) {
      const state = running(map, t, lat);
      state.racers[0].at += 2; // Inside the strip even after road-sample rounding.
      const k = step(state, [[drive]], STEP_MS).state.racers[0];
      assert.equal(k.boostKind, 'pad', `${map} at ${t}, lane ${lat}`);
    }
  }
});

test('passing one sky gate boosts once, cancels drifting and does not trigger a trick', () => {
  for (const [a, b] of COURSE_ZONES.glides) {
    for (const [u, offset] of COURSE_ZONES.rings) {
      const t = a + u * (b - a);
      const state = running('sky-harbor', t - 0.001, offset);
      const outside = running('sky-harbor', t, offset + 5);
      assert.equal(step(outside, [[drive]], 50).state.racers[0].boostCount, 0);
      Object.assign(state.racers[0], { drift: 1, level: 3, charge: 4 });
      const straight = step(state, [[drive]], 100).state.racers[0];
      const k = step(state, [[{ ...drive, d: true, s: 0.25 }]], 100).state.racers[0];
      assert.equal(k.drift, 0);
      assert.equal(k.trickTime, null);
      assert.ok(k.airHeight > 8 && k.speed > 38 && k.lat > straight.lat);
      assert.equal(k.boostCount, 1);
      assert.equal(k.boostKind, 'pad');
    }
    const landing = running('sky-harbor', b - 0.001);
    const height = courseMotion(landing.map, b - 0.001).height;
    Object.assign(landing.racers[0], { airHeight: height, airVy: -4 });
    const k = step(landing, [[drive]], 150).state.racers[0];
    assert.equal(k.landCount, 1);
    assert.equal(k.airHeight, 0);
  }
});

test('items in the air stream hit at glider height', () => {
  const state = running('sky-harbor', skyPeak);
  const kart = state.racers[0];
  kart.airHeight = courseMotion(state.map, skyPeak).height;
  assert.ok(kart.airHeight > 10);
  state.bananas.push({ id: 1, owner: 1, at: kart.at + 1, lat: 0, born: 0, expires: 15000 });
  const result = step(state, [[drive]], STEP_MS).state;
  assert.equal(result.racers[0].hitCount, 1);
  assert.equal(result.bananas.length, 0);
});

test('current boosts respect lane width, and water drag and drifting work outside the current', () => {
  for (const [a, b, x] of COURSE_ZONES.currents) {
    const t = (a + b) / 2;
    assert.equal(courseMotion('coral-reef', t, x).boost, true);
    assert.equal(courseMotion('coral-reef', t, x - 3.1).boost, false);
    const k = step(running('coral-reef', t, x), [[drive]], 50).state.racers[0];
    assert.equal(k.boostCount, 1);
    assert.ok(k.speed > 38);
  }
  const water = step(running('coral-reef', COURSE_ZONES.water[0][1]-.01), [[drive]], 200).state.racers[0];
  const dive = step(running('coral-reef', 0.23), [[drive]], 200).state.racers[0];
  assert.ok(dive.speed < water.speed && water.speed < 38);
  const drifting = step(running('coral-reef', 0.23), [[{ ...drive, d: true, s: -1 }]], 50).state.racers[0];
  assert.equal(drifting.drift, -1);
  assert.equal(drifting.airHeight, 0);
});

test('interleaved rooms and prediction use their own roads, heights and boosts on a second lap', () => {
  const states = [
    running('sky-harbor', 1 + skyStart + .4*(skyEnd-skyStart), 3, 3),
    running('coral-reef', 1.274, 4, 3),
    running('palm-cove', 1.224, 3, 3),
  ];
  assert.equal(new Set(states.map(s => s.length)).size, 3);
  // Holding this line now crosses the +3m coin row. Pickups are authoritative
  // only, so keep them out of the substep-for-substep prediction comparison.
  states[0].coinReady.fill(30000);
  let peakHeight = 0;
  for (let tick = 0; tick < 20; tick++) {
    for (const [index, state] of states.entries()) {
      const predicted = { ...state.racers[0] };
      const next = step(state, [[drive]], 50).state;
      projectDriver(predicted, drive, 50, next.elapsed, state);
      for (const key of ['at', 'lat', 'angle', 'airHeight', 'airVy', 'speed', 'boostCount']) {
        assert.equal(next.racers[0][key], predicted[key], state.map + ' ' + key);
      }
      states[index] = next;
    }
    const sky = states[0], kart = sky.racers[0];
    const u = (kart.at/sky.length-1-skyStart)/(skyEnd-skyStart);
    assert.ok(u>0 && u<1);
    const flare = u > .84 ? 1-.82*((u-.84)/.16)**3 : 1;
    assert.ok(Math.abs(kart.airHeight-12*Math.sin(Math.PI*u)*flare)<1e-8);
    peakHeight = Math.max(peakHeight,kart.airHeight);
  }
  assert.ok(peakHeight>11.9);
  assert.ok(states[1].racers[0].boostCount > 0);
  assert.equal(states[2].racers[0].boostCount, 0);
});

test('remote gliders still follow the lift profile during missing snapshots', () => {
  const motion = new OnlineMotion();
  const state = running('sky-harbor', skyPeak);
  state.racers[0].airHeight = 12;
  motion.receive(state, 100);
  const pose = motion.interpolateRacer(0, motion.bracket(state.clock + 80, state.clock + 80), {});
  assert.equal(pose.airHeight, courseMotion(state.map, pose.at / state.length).height);
});

test('remote Outback karts follow both the short jump and canyon arc, preserving ordinary jumps', () => {
  const map = 'outback-rush';
  function project(t, height, vy) {
    const state = running(map,t), motion = new OnlineMotion();
    Object.assign(state.racers[0], {airHeight:height,airVy:vy});
    motion.receive(state,100);
    const at = state.clock+80;
    return motion.interpolateRacer(0,motion.bracket(at,at),{});
  }
  for (const [start,end] of flights(map)) {
    const middle = (start+end)/2;
    const flight = project(middle,courseMotion(map,middle).height,0);
    assert.equal(flight.airHeight,courseMotion(map,flight.at/running(map,middle).length).height);
    assert.equal(project(end-.0002,.17,-14).airHeight,0);
  }
  assert.ok(project(.425,4,8).airHeight>4);
});

test('full-width launch panels carry slow karts over long and short gaps through a hit and sustained braking', () => {
  let long = 0, short = 0;
  for (const map of maps) for (const [start,end] of flights(map) ?? []) {
    const approach = runUp(start,end);
    const large = approach === LAUNCH_RUN;
    if (large) long++;
    else short++;
    const peak = courseMotion(map,(start+end)/2).height;
    assert.notEqual(courseMotion(map,start-approach-.0001)?.kind,'launch',map);
    for (const side of [-10,0,10]) {
      const lip = courseMotion(map, start-.5*approach, side);
      assert.equal(lip.kind, 'launch');
      assert.ok(lip.ground && lip.boost);
      assert.ok(courseMotion(map,(start+end)/2,side).height > (large ? 8 : 1.8), map);
      assert.equal(courseMotion(map,end,side),null);
    }
    if (map === 'sky-harbor') continue;
    for (const lat of [-9,9]) {
      let state = running(map,start-approach,lat);
      state.racers[0].speed = 1;
      const input = {...drive,f:0,b:1,s:Math.sign(lat)};
      let hit = false;
      const maxTicks = Math.ceil(1000*(3+(end-start)*state.length/40)/STEP_MS);
      for (let i=0; i<maxTicks && !state.racers[0].landCount; i++) {
        const k=state.racers[0];
        if (!hit && k.airHeight>Math.min(5,peak/2)) {
          hit=true;
          Object.assign(k, {spin:.8, speed:3, slip:9});
        }
        const prediction = {...k};
        const cmd = k.airHeight > 0 ? input : drive;
        const before=state;
        state=step(before,[[cmd]],STEP_MS).state;
        projectDriver(prediction,cmd,state.clock-before.clock,state.elapsed,before);
        const kart=state.racers[0];
        const t = kart.at/state.length;
        assert.equal(kart.airHeight>0,t>start && t<end,map+' at '+t);
        for (const key of ['at','lat','speed','airHeight','jumpCount','landCount']) {
          assert.ok(Math.abs(kart[key]-prediction[key])<1e-6,map+' '+key);
        }
      }
      const k=state.racers[0];
      assert.ok(hit && k.at/state.length >= end, map);
      assert.deepEqual([k.boostCount,k.jumpCount,k.landCount,k.wallCount,k.airHeight],[1,1,1,0,0],map);
    }
  }
  assert.deepEqual([long,short],[17,17]);
});

test('consecutive short jumps refresh the boost on each panel and land between gaps', async t => {
  const source = readFileSync(new URL('../room.server.js',import.meta.url),'utf8');
  const room = await createRoomRuntime(roomSourceForExport(source),'realtime');
  t.after(()=>room.dispose());
  for (const [map,index,count] of [['rio-carnival',0,2],['rio-carnival',2,3],['paris-glow',2,2]]) {
    const chain = flights(map).slice(index,index+count);
    const [a,b] = chain[0];
    let state = running(map,a-runUp(a,b)-.001);
    state.racers[0].speed = 55;
    state.coinReady.fill(30000);
    for (let frame=1; frame<=120 && state.racers[0].landCount<count; frame++) {
      const previous = state.racers[0];
      const predicted = {...previous};
      const next = step(state,[[drive]],STEP_MS).state;
      const built = room.step(state,[[drive]],STEP_MS,frame).racers[0];
      projectDriver(predicted,drive,next.clock-state.clock,next.elapsed,state);
      state = next;
      const k = state.racers[0], at = k.at/state.length;
      const label = map+' at '+at;
      for (const key of ['at','speed','airHeight','jumpCount','landCount','boostCount','boost']) {
        assert.ok(Math.abs(predicted[key]-k[key])<1e-8,label+' prediction '+key);
        assert.ok(Math.abs(built[key]-k[key])<1e-8,label+' export '+key);
      }
      assert.equal(k.boostCount,chain.filter(([a,b])=>at>=a-runUp(a,b)).length,label);
      assert.equal(k.jumpCount,chain.filter(([a])=>at>a).length,label);
      assert.equal(k.landCount,chain.filter(([,b])=>at>=b).length,label);
      assert.equal(k.airHeight>0,chain.some(([a,b])=>at>a && at<b),label);
      if (k.boostCount) assert.ok(k.boost>0,label);
      if (k.boostCount>previous.boostCount) assert.ok(k.boost>previous.boost,label);
    }
    const k = state.racers[0];
    assert.deepEqual([k.boostCount,k.jumpCount,k.landCount,k.wallCount,k.airHeight],[count,count,count,0,0],map);
  }
});

test('contact that pushes a kart past a landing ends the flight immediately in both room builds', async t => {
  const source = readFileSync(new URL('../room.server.js',import.meta.url),'utf8');
  const room = await createRoomRuntime(roomSourceForExport(source),'realtime');
  t.after(()=>room.dispose());
  const map = 'rio-carnival', [,end] = flights(map)[1];
  const speed = 43, tick = Math.ceil(1000/RACE_RULES.physicsHz);
  let state = onJoin(initial(2,0,{map,laps:1}),0,{name:'Lead'});
  state = onJoin(state,1,{name:'Chaser'});
  state.clock = 4000;
  state.elapsed = state.clock-RACE_RULES.countdownMs;
  const line = end*state.length;
  for (const [i,k] of state.racers.entries()) {
    // Without contact the leader would still be 10 cm short after one physics tick.
    const at = line-speed/RACE_RULES.physicsHz-.1-i*2.1;
    const airHeight = courseMotion(map,at/state.length).height;
    Object.assign(k,{at,lat:0,speed,airHeight,airVy:-15,jumpCount:1});
  }
  const solo = running(map,end);
  Object.assign(solo.racers[0],state.racers[0]);
  const free = step(solo,[[drive]],tick).state.racers[0];
  assert.ok(free.at<line && free.airHeight>0);

  for (const advance of [
    (s,dt)=>step(s,[[drive],[drive]],dt).state,
    (s,dt,frame)=>room.step(s,[[drive],[drive]],dt,frame),
  ]) {
    let result = advance(state,tick,1);
    const [lead,chaser] = result.racers;
    assert.ok(lead.at>line && chaser.at<line && chaser.airHeight>0);
    assert.deepEqual([lead.airHeight,lead.airVy,lead.landCount,chaser.landCount],[0,0,1,0]);
    for (let frame=2; frame<=5; frame++) result=advance(result,STEP_MS,frame);
    for (const k of result.racers) {
      assert.ok(k.at>line);
      assert.deepEqual([k.jumpCount,k.landCount,k.airHeight,k.airVy],[1,1,0,0]);
    }
  }
});

test('side ramps launch once, leave a ground lane and agree with prediction through touchdown', () => {
  for (const [map,ramps] of Object.entries(WORLD_RAMPS)) {
    for (const [start,hw,,pattern,x=128] of ramps) {
      if (pattern || x===128) continue;
      const offset = x-128;
      assert.ok(Math.abs(offset)>hw+RACE_RULES.kartHalfWidth,map);
      for (const lat of [offset,0,-offset]) {
        let state = running(map,start-1/initial(1,0,{map}).length,lat);
        state.coinReady.fill(30000);
        const pose = {...state.racers[0]};
        const jump = Number(lat===offset);
        for (let i=0;i<50;i++) {
          const next = step(state,[[drive]],STEP_MS).state;
          projectDriver(pose,drive,next.elapsed-state.elapsed,next.elapsed,state);
          const racer = next.racers[0];
          for (const key of ['at','lat','airHeight','airVy','jumpCount','landCount']) {
            assert.ok(Math.abs(pose[key]-racer[key])<1e-7,map+' '+key);
          }
          state=next;
          if (racer.landCount || (!jump && racer.at>start*state.length+15)) break;
        }
        const k = state.racers[0];
        assert.deepEqual([k.jumpCount,k.landCount,k.wallCount],[jump,jump,0],map+' '+lat);
      }
    }
  }
});

test('eight bots race a full lap on each adventure and world circuit at platform cadence', () => {
  for (const map of maps) {
    let state = initial(8, 93, { map });
    assert.equal(state.map, map);
    // Isolate stage one for the pad/route coverage checks. Full race durations
    // and the finish window on each production layout are checked separately.
    state.laps = 1;
    for (let i = 0; i < 8; i++) state = onJoin(state, i, { bot: true });
    const used = new Set();
    const rampJumps = state.racers.map(()=>new Set());
    for (let frame = 1; frame < 4800 && !state.done; frame++) {
      const commands = state.racers.map((k, seat) => k.finish === null && botInputFrame(frame, seat, STEP_MS, 8)
        ? [bot(view(state, seat), seat)] : []);
      const previous = state;
      state = step(state, commands, STEP_MS).state;
      for (const [index, k] of state.racers.entries()) {
        if (k.jumpCount > previous.racers[index].jumpCount) {
          const ramp = WORLD_RAMPS[map]?.find(([a,hw,,pattern,x=128])=>activeAt(pattern,1)
            && k.at>=a*state.length && k.at-a*state.length<14 && Math.abs(k.lat-x+128)<hw+1);
          if (ramp) rampJumps[index].add(ramp);
        }
        if (k.boostCount !== previous.racers[index].boostCount && k.boostKind === 'pad') {
          const zone = courseMotion(map, k.at / state.length, k.lat, state.elapsed);
          if (zone?.boost) used.add(zone.kind);
        }
      }
    }
    assert.ok(state.done && state.racers.some(k => k.finish !== null), map);
    assert.ok(state.racers.every(k => k.finish !== null || state.elapsed === state.finishDeadline && k.at > state.length * 0.8), map);
    const spans = flights(map) ?? [];
    const jumps = spans.length;
    for (const [index,k] of state.racers.entries()) {
      // Optional ramps add a launch and landing only on the chosen side.
      const optional = rampJumps[index].size;
      // A racer can still be in flight when the 10 s deadline expires.
      const progress = k.finish === null ? k.at/state.length : 1;
      assert.equal(k.jumpCount,optional+spans.filter(([a])=>progress>a).length,map);
      const crossingGap = spans.some(([a,b])=>progress>a && progress<b);
      const airborneOnRamp = k.finish===null && k.airHeight>0 && !crossingGap;
      assert.equal(k.landCount,optional-Number(airborneOnRamp)+spans.filter(([,b])=>progress>=b).length,map);
    }
    if (map === 'sky-harbor') assert.deepEqual(used, new Set(['fork','launch','glide']));
    else if (map === 'rainbow-orbit') {
      assert.ok(state.racers.every(k => k.wallCount === 0 && k.jumpCount >= 3), map);
      assert.ok(state.racers.some(k => k.itemUseCount && k.coinPickups), map);
    }
    else if (map === 'coral-reef') assert.deepEqual(used, new Set(['water', 'dive','launch']));
    else {
      assert.ok(state.racers.every(k => k.wallCount === 0), map);
      assert.ok(state.racers.some(k => k.itemUseCount > 0 && k.coinPickups > 0), map);
      const boosts = WORLD_EVENTS[map].filter(kind => ['gate', 'beat', 'bridge', 'signal'].includes(kind));
      if (map === 'marrakesh-market') boosts.push('chicane');
      if (jumps) boosts.push('launch');
      if (FORKS[map]) boosts.push('fork');
      if (map === 'venice-tide') boosts.push('water');
      if (map === 'alpine-rail') boosts.push('ski');
      assert.deepEqual(used, new Set(boosts), map);
    }
  }
});
