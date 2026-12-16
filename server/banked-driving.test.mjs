import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initial, onJoin, step } from '../room.server.js';
import { createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { projectDriver } from '../src/online-driving.js';
import { ROAD_BANKS, bankDriving } from '../src/race-rules.js';
import { roomSourceForExport } from '../tools/room-source.mjs';

const gas = { f:1, b:0, s:0, d:false, i:false };

function enter(map, driveMode, lat) {
  const room = onJoin(initial(1,0,{map,driveMode}),0,{name:'Racer'});
  room.clock = 4000;
  room.elapsed = 500;
  const at = ROAD_BANKS[map][0]*room.length + .1;
  Object.assign(room.racers[0], {at,lat,speed:34});
  return room;
}

test('throttle alone holds the chosen lane throughout every wall and full roll', () => {
  for (const [map,[from,to]] of Object.entries(ROAD_BANKS)) {
    assert.ok(!bankDriving(map,from-.001,34,0));
    assert.ok(!bankDriving(map,to,34,0));
    assert.ok(!bankDriving(map,from,-5,0));
    assert.ok(!bankDriving(map,from,34,1));
    for (const mode of ['manual','assist']) for (const lat of [-6,0,6]) {
      let state = enter(map,mode,lat);
      const exit = to*state.length;
      for (let i=0; i<600 && state.racers[0].at<exit; i++) {
        state = step(state,[[gas]],50).state;
        const k = state.racers[0];
        if (k.at>=exit) break;
        assert.equal(k.lat,lat,map);
        assert.equal(k.wallCount,0,map);
        assert.equal(k.assist,0,map);
      }
      assert.ok(state.racers[0].at>=exit,map);
    }
  }
});

test('steering on the wall changes lanes and settles without pulling back to the centre', () => {
  for (const dir of [-1,1]) {
    let room = enter('rio-carnival','manual',0);
    let settled;
    for (let i=0; i<46; i++) {
      const input = i<8 ? {...gas,s:dir} : gas;
      const predicted = {...room.racers[0]};
      const next = step(room,[[input]],50).state;
      projectDriver(predicted,input,50,next.elapsed,room);
      room = next;
      const racer = room.racers[0];
      for (const key of ['angle','lat','slip']) assert.equal(predicted[key],racer[key],key);
      if (i===30) settled = racer.lat;
    }
    assert.ok(dir*settled>2);
    assert.ok(Math.abs(room.racers[0].lat-settled)<.01);
  }
});

test('packed ShortGame bank ranges match the local room for every course', async t => {
  const source = readFileSync(new URL('../room.server.js', import.meta.url),'utf8');
  const runtime = await createRoomRuntime(roomSourceForExport(source),'realtime');
  t.after(()=>runtime.dispose());
  for (const map of Object.keys(ROAD_BANKS)) {
    const state = enter(map,'assist',4);
    state.racers[0].angle = .14;
    const built = runtime.step(state,[[gas]],33,1);
    const local = step(state,[[gas]],33).state;
    for (const key of ['lat','angle','slip']) {
      assert.ok(Math.abs(local.racers[0][key]-built.racers[0][key])<1e-8,map+' '+key);
    }
  }
});
