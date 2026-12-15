import assert from 'node:assert/strict';
import test from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { splitCourseMap } from '../src/course-map.js';
import { projectDriver, racerTrackVelocity } from '../src/online-driving.js';
import {
  ROAD_WIDTHS, ROAD_ISLANDS, FORKS, EXTRA_FORKS, RACE_RULES, WORLD_EVENTS,
  roadHalf, forkLimits, coinLayout, flights, runUp, courseMotion, eventState, eventCenters,
  sidePush, islandAvoid,
} from '../src/race-rules.js';
import { STEP_MS } from './matchmaker.mjs';

const map = 'dutch-windmills';
const { centers: beds, span: ISLAND_SPAN } = ROAD_ISLANDS[map];
const drive = { f: 1, b: 0, s: 0, d: false, i: false };
const near = (x,y) => assert.ok(Math.abs(x-y)<1e-7, x+' != '+y);

test('variable roads join smoothly, clear branch and launch geometry, and match prediction bounds', () => {
  for (const [id, rows] of Object.entries(ROAD_WIDTHS)) {
    const { length } = initial(1, 7, { map: id });
    const blocked = [FORKS[id], EXTRA_FORKS[id]].filter(Boolean);
    for (const [a,b] of flights(id) ?? []) blocked.push([a-runUp(a,b),b]);
    for (const row of rows) {
      const a = row[0], b = row.at(-2);
      for (const [start,end] of blocked) assert.ok(a>=end || b<=start, id);
      blocked.push([a,b]);
      near(roadHalf(id,a),12);
      near(roadHalf(id,b),12);
      for (let i=0; i<row.length; i+=2) {
        const t = row[i], w = row[i+1];
        assert.ok(w>=10 && w<=24 && (!i || t>row[i-2]), id);
        near(roadHalf(id,t),w);
        near(roadHalf(id,t-1e-7),w);
        near(roadHalf(id,t+1e-7),w);
        const pose = { at: t*length, angle: 0, speed: 32 };
        near(racerTrackVelocity({...pose,lat:9},id).maxLat, w+1.2-RACE_RULES.kartHalfWidth);
        near(racerTrackVelocity({...pose,lat:-9},id).minLat, -w-1.2+RACE_RULES.kartHalfWidth);
      }
    }
  }
});

test('three separate circular beds allow crossing between them and have coins on both sides', () => {
  assert.equal(beds.length,3);
  const coins = coinLayout(map);
  for (const t of beds) {
    near(forkLimits(map,t,1,1)[0],8.25);
    near(forkLimits(map,t,-1,1)[1],-8.25);
    near(forkLimits(map,t+.6*ISLAND_SPAN,1,1)[0],6.6);
    for (const side of [-1,1]) {
      assert.equal(forkLimits(map,t+side*.009,0,1),null);
      assert.ok(coins.some(c=>c.t===t && side*c.lat>10 && side*c.lat<roadHalf(map,t)-2));
      assert.ok(side*islandAvoid(map,t-.01,side*4,0,.017)>0);
      assert.equal(Math.abs(islandAvoid(map,t-.01,side*11,side*14,.017)),0);
    }
  }
});

test('map geometry includes the full road profile, the three beds and the open canal', () => {
  const { length } = initial(1, 7, { map });
  const curve = {
    getPointAt: t=>({x:t*length, z:0}),
    getTangentAt: ()=>({x:1,z:0}),
    getLength: ()=>length,
  };
  const { ribbons, islands, air, lanes } = splitCourseMap(map,curve);
  assert.equal(lanes.length,0);
  assert.equal(air.length,1);
  assert.equal(islands.length,3);
  islands.forEach(({x,radius},i)=>{
    near(x,beds[i]*length);
    assert.ok(Math.abs(radius-8.25)<.02);
  });
  assert.equal(ribbons.length,ROAD_WIDTHS[map].length);
  for (const ribbon of ribbons) for (let i=0;i<ribbon.length/2;i++) {
    const p = ribbon[i], q = ribbon.at(-1-i);
    near(p.x,q.x);
    near(q.z-p.z,2*roadHalf(map,p.x/length));
  }
});

test('median curbs, lanes, coins and map symbols share the same driving limits', () => {
  for (const [id,{centers,radius,span}] of Object.entries(ROAD_ISLANDS)) {
    const {length} = initial(1,7,{map:id});
    const coins = coinLayout(id);
    assert.ok(Math.abs(span*length-radius)<.02,id);
    const {islands} = splitCourseMap(id,{
      getPointAt:t=>({x:t*length,z:0}),getTangentAt:()=>({x:1,z:0}),getLength:()=>length,
    });
    assert.equal(islands.length,centers.length,id);
    for (const [i,t] of centers.entries()) {
      near(islands[i].radius,radius);
      near(islands[i].x,t*length);
      for (const side of [-1,1]) {
        const bounds = forkLimits(id,t,side,1);
        near(bounds[side>0?0:1],side*radius);
        assert.ok(roadHalf(id,t)-radius>8,id);
        assert.ok(coins.some(c=>c.t===t && c.lat*side>radius+2 && c.lat*side<roadHalf(id,t)-2),id);
        assert.equal(forkLimits(id,t+side*span*1.1,side,1),null,id);
        assert.ok(side*islandAvoid(id,t-.012,side*4,0,.02)>0,id);
      }
    }
  }
});

test('room and local prediction agree at flower bed impacts and on assisted approaches', () => {
  for (const driveMode of ['manual','assist']) for (const t of beds) for (const side of [-1,1]) {
    let state = onJoin(initial(1,7,{ map, laps:3, driveMode }),0,{ name:'Racer' });
    state.clock = RACE_RULES.countdownMs+1000;
    state.elapsed = 1000;
    state.coinReady.fill(30000);
    const smart = driveMode==='assist';
    Object.assign(state.racers[0], {
      at:(t-(smart ? .015 : .002))*state.length, lap:1, lat:side*(smart ? 4 : 9),
      speed:34, angle:smart ? 0 : -side*.5,
    });
    const predicted = { ...state.racers[0] };
    for (let i=0;i<(smart?44:10);i++) {
      const next = step(state,[[drive]],STEP_MS).state;
      projectDriver(predicted,drive,next.elapsed-state.elapsed,next.elapsed,state);
      const racer = next.racers[0];
      for (const key of ['at','lat','speed','angle','slip','wallCount']) near(predicted[key],racer[key]);
      assert.ok(side*racer.lat>0);
      state=next;
    }
    if (!smart) assert.ok(state.racers[0].wallCount>0);
  }
});

test('wind phase and push agree on both tracks without sliding a stationary kart', () => {
  for (const id of [map,'outback-rush']) {
    const i = WORLD_EVENTS[id].indexOf('wind');
    const t = eventCenters(id)[i];
    for (let ms=0;ms<8000;ms+=100) {
      const motion = courseMotion(id,t,0,ms,1);
      assert.equal(motion.kind,'wind');
      near(sidePush(motion,32),eventState('wind',i,ms).wave*39);
      near(sidePush(motion,0),0);
      near(sidePush(motion,6),motion.push/2);
      near(courseMotion(id,t,0,ms+4000,1).push,-motion.push);
    }
  }
});
