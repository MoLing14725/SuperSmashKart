import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bot, initial, onJoin, step, view } from '../room.server.js';
import { botInputFrame } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { DIFFICULTY, RACE_RULES } from '../src/race-rules.js';
import { STEP_MS } from './matchmaker.mjs';

const settings = { laps: 1, difficulty: 'normal', driveMode: 'manual' };

function startRoom(seats = 8, setup = settings) {
  let race = initial(seats, 935, setup);
  for (let seat = 0; seat < seats; seat++) race = onJoin(race, seat, { bot: true });
  return race;
}

test('room bots act on their shared engine class and use a legal rocket start window', () => {
  const race = startRoom(2);
  const waiting = view(race, 0);
  assert.equal(bot(waiting, 0).f, 0);
  assert.equal(bot({ ...waiting, clock: RACE_RULES.countdownMs - 350 }, 0).f, 1);
  assert.equal(bot({ ...waiting, clock: RACE_RULES.countdownMs - 350, difficulty: 'easy' }, 0).f, 0);

  Object.assign(race.racers[0], { at: 100, lat: 0, speed: 33 });
  race.clock = RACE_RULES.countdownMs + 400;
  const viewOnStraight = view(race, 0);
  const [easy, normal, hard] = Object.keys(DIFFICULTY).map(difficulty => bot({ ...viewOnStraight, difficulty }, 0));
  assert.ok(easy.f < normal.f && normal.f <= hard.f);
  assert.equal(hard.b, 0);
});

test('bots save a shell for opponents and can release a banana to free an occupied slot', () => {
  const race = startRoom(2);
  Object.assign(race, { clock: 4500, elapsed: 1000 });
  Object.assign(race.racers[0], { at: 100, lat: 0, speed: 32, item: 'red_shell' });
  Object.assign(race.racers[1], { at: 125, lat: 0, speed: 27 });
  assert.equal(bot(view(race, 0), 0).i, true);
  race.racers[1].at = 200;
  assert.equal(bot(view(race, 0), 0).i, false);
  Object.assign(race.racers[0], { item: 'banana', reserveItem: 'mushroom' });
  const command = bot(view(race, 0), 0);
  assert.equal(command.i, true);
  const next = step(race, [[command], []], STEP_MS).state;
  assert.equal(next.racers[0].item, 'mushroom');
  assert.equal(next.bananas.length, 1);
});

test('eight room bots complete the opening lap of Palm Cove at 100cc and 150cc at ShortGame cadence', () => {
  for (const difficulty of ['normal', 'hard']) {
    let race = startRoom(8, { ...settings, map: 'palm-cove', difficulty });
    const boosts = { start: 0, trick: 0, pad: 0 };
    for (let frame = 1; race.racers.some(k=>k.lap===1) && frame < 2500; frame++) {
      const previous = race;
      const commands = race.racers.map((racer, seat) => {
        if (racer.finish !== null || !botInputFrame(frame, seat, STEP_MS, race.racers.length)) return [];
        const command = bot(view(race, seat), seat);
        assert.equal(typeof command.i, 'boolean');
        assert.ok(Number.isFinite(command.f) && Number.isFinite(command.b) && Number.isFinite(command.s));
        return [command];
      });
      race = step(race, commands, STEP_MS).state;
      for (const [seat, racer] of race.racers.entries()) {
        if (racer.boostCount > previous.racers[seat].boostCount && Object.hasOwn(boosts, racer.boostKind)) boosts[racer.boostKind]++;
      }
    }
    assert.ok(!race.done && race.racers.every(racer => racer.lap===2 && racer.lapStarted>0), difficulty);
    assert.ok(race.racers.every(racer => racer.wallCount === 0 && racer.jumpCount === 3 && racer.landCount === 3), difficulty);
    assert.ok(race.racers.reduce((total, racer) => total + racer.itemUseCount, 0) >= 8, difficulty);
    assert.ok(boosts.start === 8 && boosts.trick >= 14 && boosts.pad >= 8, difficulty);
    const times = race.racers.map(racer => racer.lapStarted).sort((a, b) => a - b);
    assert.ok(times[3] < 62000 && times[7] - times[0] < 12000, difficulty);
  }
});
