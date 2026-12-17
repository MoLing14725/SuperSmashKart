import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { createRoadYaw } from '../src/road-yaw.js';
import { projectDriver, racerTrackVelocity } from '../src/online-driving.js';
import { ROAD_BANKS, roadRoll, RACE_RULES, RACER_STATS, kartTuning, steeringRate, driftGripFor } from '../src/race-rules.js';
import { roomSourceForExport } from '../tools/room-source.mjs';

const gas = { f:1, b:0, s:0, d:false, i:false };
const tick = 1000 / RACE_RULES.physicsHz;
const dt = tick / 1000;

function enter(map, driveMode, lat=0, angle=0) {
  const room = onJoin(initial(1,0,{map,driveMode}),0,{name:'Racer'});
  room.clock = 4000;
  room.elapsed = 500;
  // Coin pickup boosts are awarded only by the room, outside driver prediction.
  room.coinReady.fill(10000);
  const [from,to] = ROAD_BANKS[map];
  const at = (from+to)*.5*room.length;
  Object.assign(room.racers[0], {at,lat,angle,speed:34});
  return room;
}

function near(actual, expected, label) {
  assert.ok(Math.abs(actual-expected)<1e-8, label+' '+actual+' vs '+expected);
}

test('a roll neither straightens the kart on release nor alters normal turning and tire grip', () => {
  for (const map of Object.keys(ROAD_BANKS)) for (const mode of ['manual','assist']) {
    // Full lock here can legitimately trigger edge assistance on a bend.
    for (const s of mode==='manual' ? [-1,0,1] : [-.25,0,.25]) {
      const run = angle => step(enter(map,mode,0,angle),[[{...gas,s}]],tick).state.racers[0];
      // Opposite starting headings have equal forward travel along the road.
      // Subtracting them cancels the actual bend, leaving any forced recentering.
      const a = run(.12), b = run(-.12);
      near(a.angle-b.angle, .24, map+' '+mode+' heading');
      for (const k of [a,b]) {
        assert.equal(k.assist,0,map);
        const yaw = s * steeringRate(k.speed,kartTuning(RACER_STATS[k.characterIndex],k.kit));
        near(k.slip,-k.speed*Math.sin(yaw*dt)*Math.exp(-driftGripFor(0)*dt),map+' slip');
      }
    }
  }
});

test('only the visible component of each bend requires steering, including inverted sections', () => {
  for (const [map,[from,to,degrees]] of Object.entries(ROAD_BANKS)) {
    const room = enter(map,'manual');
    const k = room.racers[0];
    // Measure the map bend from the distance covered a metre off centre.
    // Moving at the same speed on the inside advances farther along the lap.
    const centre = racerTrackVelocity(k,map).at;
    const offset = racerTrackVelocity({...k,lat:1},map).at;
    const bend = 1-centre/offset;
    const roll = roadRoll(map,(from+to)/2);
    const next = step(room,[[gas]],tick).state.racers[0];
    near(-next.angle/(next.speed*dt),bend*Math.cos(roll),map+' visible bend');
    if (degrees===360) {
      near(Math.cos(roll),-1,map+' inverted');
      assert.ok(next.angle*bend>0,map);
    }
  }
});

test('the road frame carries an angled view without undoing steering, including wrapped headings', () => {
  const n = 1000, first = 400, last = 600;
  const head = Float32Array.from({length:n}, (_,i) => {
    const h = Math.PI + (i-500)*.01;
    return Math.atan2(Math.sin(h),Math.cos(h));
  });
  for (const c of [1,0,-1]) {
    const cos = new Float32Array(n).fill(c);
    const turn = createRoadYaw(head,{first,last,cos});
    const delta = turn(.495,.505);
    assert.ok(Math.abs(delta - .1*(1-c))<1e-6);
    near(turn(.505,.495),-delta,'reverse');
    near(turn(.495,.4995)+turn(.4995,.505),delta,'substeps');
    for (const angle of [-.25,.25]) {
      let heading = angle;
      for (let i=0;i<12;i++) heading += turn(.495+i/1200,.495+(i+1)/1200);
      near(heading-delta,angle,'initial steering angle');
    }
    for (const [a,b] of [[.1,.11],[.9,.91],[.999,.001],[.5,.5],[.2,.65],[undefined,.5]]) {
      assert.equal(turn(a,b),0);
    }
  }
});

test('a kart coasting at an angle keeps moving across the road in either direction', () => {
  for (const map of Object.keys(ROAD_BANKS)) {
    const coast = angle => {
      let room = enter(map,'manual',0,angle);
      for (let i=0;i<8;i++) room = step(room,[[{...gas,f:0}]],50).state;
      assert.equal(room.racers[0].wallCount,0,map);
      return room.racers[0];
    };
    const left = coast(-Math.PI/12), right = coast(Math.PI/12);
    assert.ok(right.lat-left.lat>6,map+' retained lateral travel');
    assert.ok(right.angle-left.angle>.45,map+' retained angle');
  }
});

test('only smart steering intervenes when pointing out over a banked edge', () => {
  for (const map of Object.keys(ROAD_BANKS)) {
    const run = mode => step(enter(map,mode,9,.37),[[{...gas,s:1}]],tick).state.racers[0];
    const manual = run('manual'), smart = run('assist');
    assert.equal(manual.assist,0,map);
    assert.ok(smart.assist>0 && smart.angle<manual.angle,map);
  }
});

test('drifting, releasing and countersteering on a roll match client prediction', () => {
  for (const map of Object.keys(ROAD_BANKS)) for (const dir of [-1,1]) {
    let room = enter(map,'manual');
    for (let i=0;i<10;i++) {
      const input = i<4 ? {...gas,s:dir,d:true} : i<6 ? gas : {...gas,s:-dir};
      const predicted = {...room.racers[0]};
      const next = step(room,[[input]],50).state;
      projectDriver(predicted,input,50,next.elapsed,room);
      const k = next.racers[0];
      assert.equal(k.drift,i<4 ? dir : 0,map);
      for (const key of ['angle','lat','slip','speed']) near(predicted[key],k[key],map+' '+key);
      if (i===4) near(k.slip,room.racers[0].slip*Math.exp(-driftGripFor(0)*.05),map+' release');
      room = next;
    }
  }
});

test('packed ShortGame steering matches the local room on every wall and roll', async t => {
  const source = readFileSync(new URL('../room.server.js', import.meta.url),'utf8');
  const runtime = await createRoomRuntime(roomSourceForExport(source),'realtime');
  t.after(()=>runtime.dispose());
  for (const map of Object.keys(ROAD_BANKS)) {
    const state = enter(map,'assist',4,.14);
    const built = runtime.step(state,[[gas]],33,1);
    const local = step(state,[[gas]],33).state;
    for (const key of ['lat','angle','slip']) near(local.racers[0][key],built.racers[0][key],map+' '+key);
  }
});
