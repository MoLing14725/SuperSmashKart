import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initial, onJoin, step } from '../room.server.js';
import { CHARACTERS } from '../src/config.js';
import { CIRCUITS } from '../src/online-settings.js';
import { projectDriver } from '../src/online-driving.js';
import { PALM_ITEMS, ROUTES } from '../src/adventure-layout.js';
import { rainbowBands } from '../src/course-map.js';
import { ITEM_ROW, RAINBOW_RUNS, ROAD_BANKS, RAMP_SAMPLES, boxLane, courseMotion, courseLaps, WORLD_RAMPS, activeAt, flights, runUp,
  roadHalf, RACE_RULES, RACER_STATS } from '../src/race-rules.js';
import { STEP_MS } from './matchmaker.mjs';

const orbit = 'rainbow-orbit';
const input = {f:1,b:0,d:false,i:false,s:0};
function running(map, t, speed) {
  const room = onJoin(initial(1,93,{map,difficulty:'normal'}),0,{name:'Test'});
  room.clock = 5000;
  room.elapsed = room.clock - RACE_RULES.countdownMs;
  Object.assign(room.racers[0],{at:t*room.length,lat:0,speed,lap:1});
  return room;
}

test('each lap offers multiple ramps with enough room to bypass them and land before item boxes', () => {
  for (const map of Object.keys(CIRCUITS)) {
    const {length} = initial(1,93,{map});
    const laps = Array.from({length:courseLaps(map)},(_,i)=>i+1);
    const ramps = WORLD_RAMPS[map];
    for (const lap of laps) assert.ok(ramps.filter(r=>activeAt(r[3],lap)).length>=2, map);
    for (const [t,halfWidth,,pattern,x=128] of ramps) {
      const label = map+' ramp at '+t;
      assert.ok(laps.some(lap=>activeAt(pattern,lap)),label+' never opens');
      const width = roadHalf(map,t);
      assert.ok(Math.abs(x-128)+halfWidth <= width,label);
      assert.ok(width-halfWidth+Math.abs(x-128) >= 2*RACE_RULES.kartHalfWidth,label);
      for (const [a,b] of flights(map) ?? []) {
        assert.ok(t+60/length < a-runUp(a,b) || t-16/length > b,label+' overlaps a launch');
      }
      for (const row of ROUTES[map]?.items ?? PALM_ITEMS) {
        const distance = (row-t)*length;
        assert.ok(distance < -16 || distance > 61,label+' overlaps row '+row);
      }
    }
  }
});

test('server pickups align with all seven lanes of every rendered row', () => {
  for (const map of Object.keys(CIRCUITS)) {
    const rows = ROUTES[map]?.items ?? PALM_ITEMS;
    const room = running(map,0,0);
    assert.equal(room.boxes.length,rows.length*7,map);
    assert.ok(room.length/rows.length < 280,map);
    for (const [row,t] of rows.entries()) {
      if(row) assert.ok((t-rows[row-1])*room.length > 90,map+' adjacent rows');
      for (let lane=0;lane<ITEM_ROW.count;lane++) {
        Object.assign(room.racers[0],{at:t*room.length,lat:boxLane(lane)});
        const next = step(room,[[input]],STEP_MS).state;
        assert.equal(next.racers[0].pickupBox,7*row+lane,map+' '+t+' lane '+lane);
      }
    }
  }
});

test('overlapping pickup ranges select the closest available box on either side', () => {
  assert.equal(ITEM_ROW.count,7);
  assert.equal(ITEM_ROW.spacing,2.8);
  for (const dir of [-1,1]) {
    const room = running('palm-cove',PALM_ITEMS[0],0);
    room.racers[0].lat = dir*1.8;
    const preferred = 3+dir;
    const first = step(room,[[input]],STEP_MS).state;
    assert.equal(first.racers[0].pickupBox,preferred);
    assert.equal(first.boxes[3],0);
    room.boxes[preferred] = room.elapsed+5000;
    assert.equal(step(room,[[input]],STEP_MS).state.racers[0].pickupBox,3);
  }
});

test('rainbow road, preview, room and prediction start and end on the same samples', () => {
  const curve = { getPointAt:t=>t };
  for (const [map,[start,end]] of Object.entries(RAINBOW_RUNS)) {
    if (map===orbit) continue;
    const bands = rainbowBands(map,curve);
    assert.equal(bands[0].points[0],start);
    assert.ok(Math.abs(bands.at(-1).points.at(-1)-end)<1e-10);
    assert.equal(Math.round(start*RAMP_SAMPLES)/RAMP_SAMPLES,start);
    assert.equal(Math.round(end*RAMP_SAMPLES)/RAMP_SAMPLES,end);
    for (const edge of [start,end]) {
      let room = running(map,edge,32);
      room.racers[0].at -= 1;
      for(let i=0;i<6;i++) {
        const pose = {...room.racers[0]};
        const next = step(room,[[input]],STEP_MS).state;
        projectDriver(pose,input,next.elapsed-room.elapsed,next.elapsed,room);
        assert.ok(Math.abs(pose.speed-next.racers[0].speed)<1e-7,map);
        room=next;
      }
      assert.ok(room.racers[0].at/room.length>edge);
    }
    for (let lap=1;lap<=courseLaps(map);lap++) {
      for (let i=0;i<RAMP_SAMPLES;i++) {
        const t = i/RAMP_SAMPLES;
        const active = courseMotion(map,t,0,0,lap)?.kind==='prism';
        assert.equal(active, t>=start && t<end, map+' '+t);
      }
    }
  }
  assert.deepEqual(rainbowBands('palm-cove',curve),[]);
  assert.ok(ROUTES[orbit].overpass && ROAD_BANKS[orbit]);
});

test('Rainbow Orbit stays powered on both laps and preserves throttle and braking in prediction', () => {
  for (const stage of [1,2]) for (let i=0;i<2000;i++) {
    const motion = courseMotion(orbit,i/2000,i%17-8,0,stage);
    assert.equal(motion.kind,'prism');
    assert.equal(motion.speed,1.25);
    assert.equal(motion.accel,1.55);
  }
  function speed(map, v, controls) {
    const room = running(map,.01,v);
    const pose = {...room.racers[0]};
    const next = step(room,[[controls]],STEP_MS).state;
    projectDriver(pose,controls,next.elapsed-room.elapsed,next.elapsed,room);
    assert.ok(Math.abs(pose.speed-next.racers[0].speed)<1e-8);
    return pose.speed;
  }
  assert.ok(speed(orbit,10,input)>speed('palm-cove',10,input));
  assert.ok(speed(orbit,40,input)>40);
  assert.ok(speed(orbit,40,{...input,f:0,b:1}) < speed(orbit,40,{...input,f:0}));
  assert.equal(speed(orbit,0,{...input,f:0}),0);
});

test('the eight mascots keep stable driver slots and have baked portraits',()=>{
  assert.equal(new Set(CHARACTERS.map(c=>c.id)).size,8);
  assert.equal(new Set(CHARACTERS.map(c=>c.name)).size,8);
  CHARACTERS.forEach(({id,stats},i)=>{
    assert.equal(stats,RACER_STATS[i]);
    const img = readFileSync(new URL('../assets/drivers/'+id+'.webp',import.meta.url));
    assert.equal(img.toString('ascii',8,12),'WEBP');
  });
});
