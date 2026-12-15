import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { roomSourceForExport } from '../tools/room-source.mjs';
import { projectDriver } from '../src/online-driving.js';
import { CIRCUITS } from '../src/online-settings.js';
import { WORLD_ROUTES } from '../src/world-routes.js';
import {
  COURSE_ZONES, RACE_RULES, WORLD_EVENTS, SECTORS, FORKS, WORLD_RAMPS, activeAt, closedCoin,
  courseMotion, coinLayout, eventCenters, eventLane, eventState, nextCourseStage, zoneLane,
} from '../src/race-rules.js';
import { STEP_MS } from './matchmaker.mjs';

const firstRings = COURSE_ZONES.glides.map(([a,b])=>a+COURSE_ZONES.rings[0][0]*(b-a));

test('the field changes stage together and never switches under a racer', () => {
  for (const map of Object.keys(CIRCUITS)) {
    const protectedPoints = [
      ...(FORKS[map]?.slice(0,2) ?? []),
      ...(SECTORS[map]?.[1] ?? []).map(([t])=>t),
      ...(WORLD_RAMPS[map] ?? []).filter(r=>r[3]).map(([t])=>t),
    ];
    if (map === 'sky-harbor') protectedPoints.push(firstRings[1],COURSE_ZONES.glides[1][1]-.005);
    if (map === 'coral-reef') protectedPoints.push(.28,.42);
    assert.ok(protectedPoints.length, map);
    for (let lap=2; lap<=5; lap++) {
      const current=1+(lap-2)%3, next=1+(lap-1)%3;
      for (const t of protectedPoints) {
        const leader = {lap,trackT:.02}, tail = {lap:lap-1,trackT:t};
        assert.equal(nextCourseStage(map,current,[leader,tail]),current,map);
        const racers = [leader,tail].map(k=>({...k,at:(k.lap-1+k.trackT)*2000}));
        assert.equal(nextCourseStage(map,current,racers,2000),current,map);
        racers[1].abandoned=true;
        assert.equal(nextCourseStage(map,current,racers,2000),next,map);
        tail.trackT=.98;
        assert.equal(nextCourseStage(map,current,[leader,tail]),next,map);
      }
    }
  }
});

test('each circuit has a distinct coin line and linked events clear the permanent sectors and pickups', () => {
  const maps = Object.keys(CIRCUITS);
  assert.equal(new Set(maps.map(m=>JSON.stringify(coinLayout(m)))).size,maps.length);
  const all=Object.keys(WORLD_EVENTS);
  assert.equal(new Set(all.map(m=>JSON.stringify(eventCenters(m)))).size,all.length);
  for (const [map,[centres,links]] of Object.entries(SECTORS)) {
    const {items,pads} = WORLD_ROUTES[map];
    for (const stage of [1,2,3]) {
      const events = centres.map((t,i)=>[t,WORLD_EVENTS[map][i]]);
      events.push(...links.filter(link=>activeAt(link[2],stage)));
      let previous=0;
      for (const [t,kind] of events.sort((a,b)=>a[0]-b[0])) {
        const {span} = eventState(kind,0,0);
        assert.ok(t-span>previous,map+' '+kind);
        previous=t+span;
        for (const pickup of [...items,...pads.map(p=>p[0])]) {
          assert.ok(Math.abs(t-pickup)>span+.005,map+' '+kind+' '+pickup);
        }
      }
    }
  }
});

test('Paris rewards the signed slalom line and bots see the next opening', () => {
  const map='paris-glow';
  for (const [stage,lines] of [[1,[0,0,0]],[2,[-1,0,1]],[3,[1,-1,1]]]) {
    for (const [i,t] of [.455,.493,.535].entries()) {
      const lane=lines[i]*5.8;
      const pass=courseMotion(map,t,lane,0,stage);
      if (!lane) { assert.equal(pass,null); continue; }
      assert.equal(pass.boost,true);
      assert.equal(pass.impact,false);
      const miss=courseMotion(map,t,-lane,0,stage);
      assert.ok(miss.impact && miss.drag>0 && miss.push*lane>0 && !miss.boost);
      assert.equal(eventLane(map,t-.012,1762,0,35,stage),lane);
    }
  }
});

test('the rewarded branch rotates at the Venice quay and between Giza laps without hiding coins', () => {
  for (const [map,side] of [['venice-tide',-1],['giza-sands',1]]) {
    const [a,b]=FORKS[map];
    const strips=map==='venice-tide' ? [[.135,-7],[.23,5],[.74,-7],[.68,9],[.873,5]] : [[.3,-9],[.57,6]];
    for(const stage of [2,3]) {
      for(const [u,x] of strips) {
        const motion=courseMotion(map,a+u*(b-a),x,0,stage);
        const target = map==='venice-tide' && u<.5 ? -side : side;
        assert.equal(motion.boost,Math.sign(x)===(stage===2 ? target : -target));
      }
      assert.ok(coinLayout(map).every(c=>!closedCoin(c,stage,map)));
    }
  }
});

test('the second flight and underwater current move without shifting their approaches', () => {
  // Sky's opening glide overlaps the reef's dive in normalized track distance.
  for (const [index,[start]] of COURSE_ZONES.glides.entries()) {
    if (index === 1) continue;
    for (const [,x] of COURSE_ZONES.rings) for (const stage of [2,3]) {
      assert.equal(zoneLane(start,x,stage),x,'fixed flight '+index+' stage '+stage);
    }
  }
  for(const [map,t,lanes,fixed,x] of [
    ['sky-harbor',firstRings[1],[-3,4,-6],firstRings[0],-3],
    ['coral-reef',.28,[4,-4,6],COURSE_ZONES.currents[0][0]+.005,-3],
  ]) for(const [i,lane] of lanes.entries()) {
    assert.equal(courseMotion(map,t,lane,0,i+1).boost,true);
    assert.equal(courseMotion(map,t,-lane,0,i+1).boost,false);
    assert.equal(courseMotion(map,fixed,x,0,i+1).boost,true);
  }
});

test('staged jumps, chicanes, rings and currents match room export and browser prediction', async t => {
  const runtime = await createRoomRuntime(roomSourceForExport(readFileSync(new URL('../room.server.js',import.meta.url),'utf8')),'realtime');
  t.after(()=>runtime.dispose());
  const drive = { f:1, b:0, s:0, d:false, i:false };
  const cases=[['paris-glow',.454,5.8],['sky-harbor',firstRings[1]-.001,4],['coral-reef',.2745,-4]];
  for(const [map,ramps] of Object.entries(WORLD_RAMPS)) {
    for (const [at,,,pattern,x=128] of ramps) if (pattern) cases.push([map,at-.0002,x-128,pattern]);
  }
  for (const [map,at,lat,pattern] of cases) for (const stage of [1,2,3]) {
    let state=onJoin(initial(1,93,{map,laps:3}),0,{name:'Racer'});
    state.clock=RACE_RULES.countdownMs+1000;
    state.elapsed=1000;
    state.stage=stage;
    state.coinReady.fill(30000);
    Object.assign(state.racers[0],{at:(stage-1+at)*state.length,lat,speed:32,lap:stage,stage});
    for (let frame=1;frame<=10;frame++) {
      const pose={...state.racers[0]};
      const next=step(state,[[drive]],STEP_MS).state;
      const built=runtime.step(state,[[drive]],STEP_MS,frame).racers[0];
      projectDriver(pose,drive,next.elapsed-state.elapsed,next.elapsed,state);
      for(const key of ['at','lat','speed','airHeight','jumpCount','boostCount']) {
        assert.ok(Math.abs(pose[key]-next.racers[0][key])<1e-8,map+' '+key);
        // The JavaScript engines can round sine at the last bit of a glide.
        assert.ok(Math.abs(built[key]-next.racers[0][key])<1e-9,map+' '+key);
      }
      state=next;
    }
    if (pattern) assert.equal(state.racers[0].jumpCount,Number(activeAt(pattern,stage)),map+' '+stage);
  }
});
