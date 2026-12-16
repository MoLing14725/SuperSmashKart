import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { act, setup } from '../account.server.js';
import { CIRCUITS } from '../src/online-settings.js';
import { botKit, courseLaps, RACE_RULES } from '../src/race-rules.js';
import { reelAt, seriesStandings } from '../src/course-draw.js';
import { createAccountRuntime, createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { roomSourceForExport } from '../tools/room-source.mjs';

const courses = Object.keys(CIRCUITS);
const selection = { map: 'kyoto-bloom', driveMode: 'manual', difficulty: 'hard', characterIndex: 7 };
const queued = { ...selection, matchmaking: true };

test('only quick matches draw three different courses, even if every random number is the same', () => {
  const account = act(null, 'select-race', queued).account;
  for (let i = 0; i < courses.length; i++) {
    const { setup: race } = setup([account, null], { rng: () => i / courses.length });
    assert.equal(race.map, courses[i]);
    assert.equal(race.startGate, 'draw');
    assert.equal(race.series.length, 3);
    assert.equal(new Set(race.series).size, 3);
    assert.ok(race.series.every(map => courses.includes(map)));
  }
  const host = act(account, 'select-race', selection).account;
  const privateRace = setup([host, account]).setup;
  assert.equal(privateRace.startGate, 'waiting');
  assert.equal(privateRace.map, selection.map);
  assert.equal(privateRace.series, undefined);
});

test('reels can seek directly to a shared time and lock in race order', () => {
  const ms = [2500, 3250, 4000];
  for (const map of courses) {
    for (let i = 0; i < 3; i++) {
      const frame = reelAt(map, i, 1350);
      assert.ok(frame.offset >= 0 && frame.offset < 1);
      assert.notEqual(frame.current, frame.next);
      assert.deepEqual(reelAt(map, i, 1350), frame);
      assert.deepEqual(ms.map(t => reelAt(map, i, t).locked), ms.map((_, j) => j >= i));
      const final = reelAt(map, i, RACE_RULES.drawMs);
      assert.equal(final.current, map);
      assert.equal(final.offset, 0);
    }
  }
});

test('ShortGame keeps seats, resets race state and settles once after all three tracks', async t => {
  const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const account = await createAccountRuntime(read('account.server.js'));
  const room = await createRoomRuntime(roomSourceForExport(read('room.server.js')), 'realtime');
  t.after(() => { account.dispose(); room.dispose(); });
  const ctx = { opId: 'setup:cup-42', now: 12345 };
  const member = account.act(null, 'select-race', { ...queued, kit: 1186, paint: 0x057af3 }, ctx).account;
  const seats = [member, null, { ...member, characterIndex: 3, kit: 3124, paint: 0 }];
  const { setup: match } = account.setup(seats, ctx);
  assert.deepEqual(account.setup(seats, ctx).setup.series, match.series);
  assert.equal(new Set(match.series).size, 3);
  let state = room.initial(3, 42, match);
  const players = [{ name: 'Alice' }, { bot: true }, { name: 'Bob' }];
  players.forEach((p, i) => { state = room.onJoin(state, i, p); });
  assert.ok(Number.isInteger(match.kitSeed));
  assert.deepEqual(state.racers.map(r => r.kit), [1186, botKit(match.kitSeed, 0), 3124]);
  assert.deepEqual(state.racers.map(r => r.paint), [0x057af3, null, 0]);
  const lineup = s => s.racers.map(({ name, characterIndex, bot, kit, paint }) => [name, characterIndex, bot, kit, paint]);
  const original = lineup(state);
  const ready = [[{ readyForRace: true }], [], [{ readyForRace: true }]];
  let frame = 0;
  const step = (ms, inputs = [[],[],[]]) => { state = room.step(state, inputs, ms, ++frame); };
  for (let n = 0; n < 3; n++) {
    assert.equal(room.result(state, 3).done, false);
    assert.equal(state.staging.phase, n ? 'break' : 'draw');
    assert.deepEqual(lineup(state), original);
    assert.equal(state.rounds.length, n);
    assert.equal(state.map, match.series[n]);
    assert.equal(state.laps, courseLaps(state.map));
    assert.equal(state.difficulty, queued.difficulty);
    assert.equal(state.clock, 0);
    assert.ok(state.racers.every(r => !r.item && !r.coins && !r.finish));
    assert.deepEqual(room.view(state,0).series, room.view(state,2).series);
    const duration = n ? RACE_RULES.intermissionMs : RACE_RULES.drawMs;
    step(duration - 1, ready);
    assert.equal(state.staging.phase, n ? 'break' : 'draw');
    step(1);
    assert.equal(state.staging.phase, 'loading');
    assert.ok(state.staging.ready.every(v => !v));
    step(RACE_RULES.loadingMinMs - 1, ready);
    assert.equal(state.staging.phase, 'loading');
    step(1);
    assert.equal(state.staging, null);
    if (n === 1) {
      state = room.onLeave(state, 0);
      state = room.onJoin(state, 0, players[0]);
      assert.deepEqual(state.rounds, [[3, 2, 0]]);
    }
    // Advance to the last physics tick of the ten-second finish window.
    const winner = n % 2;
    state.racers[winner].finish = 100000;
    state.racers[1-winner].finish = 102000;
    state.racers[2].coins = 6;
    state.racers[2].item = 'banana';
    state.finishDeadline = 110000;
    state.clock = RACE_RULES.countdownMs + state.finishDeadline - 10;
    state.elapsed = state.finishDeadline - 10;
    step(33);
  }
  const result = room.result(state, 3);
  assert.equal(result.done, true);
  assert.deepEqual(result.scores, [8, 7, 0]);
  assert.deepEqual(result.report.rounds, [[3,2,0], [2,3,0], [3,2,0]]);
  assert.deepEqual(seriesStandings(state).map(row => row.total), result.scores);
  step(33);
  assert.deepEqual(room.result(state, 3), result);
});
