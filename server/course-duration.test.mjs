import assert from 'node:assert/strict';
import test from 'node:test';
import { bot, initial, onJoin, step, view } from '../room.server.js';
import { CIRCUITS } from '../src/online-settings.js';
import { courseLaps, RACE_RULES } from '../src/race-rules.js';
import { botInputFrame } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { STEP_MS } from './matchmaker.mjs';

test('courses specify race distance even for stale clients', () => {
  const single = ['iceland-lights','marrakesh-market','kenya-safari'];
  for (const map of Object.keys(CIRCUITS)) {
    const laps = single.includes(map) ? 1 : map==='mexico-fiesta' ? 3 : 2;
    assert.equal(courseLaps(map),laps);
    for (const requested of [undefined,1,2,3,5]) {
      const state = initial(1,93,{map,laps:requested});
      assert.equal(state.laps, laps, map);
      assert.ok(state.length*laps>4200 && state.length*laps<5500,map);
    }
  }
});

test('100cc fields race every full course in a comparable time at room cadence', () => {
  const winners=[];
  for (const map of Object.keys(CIRCUITS)) {
    let state = initial(8,93,{map,difficulty:'normal'});
    for (let seat=0;seat<8;seat++) state=onJoin(state,seat,{bot:true});
    for (let frame=1;!state.done && frame*STEP_MS<165000;frame++) {
      const moves=state.racers.map((r,i)=>r.finish===null && botInputFrame(frame,i,STEP_MS,8)
        ? [bot(view(state,i),i)] : []);
      state=step(state,moves,STEP_MS).state;
    }
    const first = Math.min(...state.racers.map(r=>r.finish ?? Infinity));
    assert.ok(state.done && first>=100000 && first<=140000, map+' winner '+first);
    for (const racer of state.racers) {
      if (racer.finish===null) assert.equal(state.elapsed,state.finishDeadline);
      else {
        assert.equal(racer.lap,state.laps);
        assert.ok(racer.finish<=first+RACE_RULES.finishWindowMs);
      }
    }
    winners.push(first);
  }
  assert.ok(Math.max(...winners)-Math.min(...winners)<25000);
});
