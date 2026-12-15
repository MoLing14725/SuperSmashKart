import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RaceManager } from '../src/race.js';
import { RACE_RULES } from '../src/race-rules.js';
import { initial, onJoin, result, step } from '../room.server.js';

const waitSeconds = RACE_RULES.finishWindowMs / 1000;

function soloRace() {
  const karts = [0, 1, 2].map(i => ({ character: { name: `Racer ${i}` }, isPlayer: i === 0, trackT: 0.45 }));
  const race = new RaceManager({ track: {}, karts, player: karts[0], laps: 1, silent: true });
  race.startImmediately();
  for (const kart of karts) race.debugSetLap(kart, 1);
  race.update(55);
  return { race, karts };
}

function crossNextFrame(kart) {
  kart._prevT = 0.99;
  kart.trackT = 0.01;
  kart._checkpoint = true;
}

test('first CPU crossing starts the solo finish clock and leaves the player racing until the deadline', () => {
  const { race, karts: [player, leader, other] } = soloRace();
  assert.equal(race.finishTimeRemaining, null);
  crossNextFrame(leader);
  race.update(0.02);
  assert.ok(Math.abs(leader.finishTime - 55.01) < 1e-8);
  assert.equal(race.finishDeadline, leader.finishTime + waitSeconds);
  assert.equal(Math.ceil(race.finishTimeRemaining), 10);
  assert.equal(player.controlsLocked, false);
  race.update(8.99);
  crossNextFrame(other);
  race.update(0.2);
  assert.equal(other.finished, true);
  assert.equal(race.phase, 'racing');
  race.update(2);
  assert.equal(race.raceTime, race.finishDeadline);
  assert.equal(race.phase, 'done');
  assert.equal(race.finishTimeRemaining, null);
  assert.equal(player.controlsLocked, true);
  assert.deepEqual(race.results.map(row => row.dnf), [false, false, true]);
  assert.equal(race.results[2].time, null);
  crossNextFrame(player);
  race.update(1);
  assert.equal(player.finished, false);
});

test('solo ends early when everyone finishes and a new race starts with no countdown', () => {
  const { race, karts } = soloRace();
  for (const kart of karts) crossNextFrame(kart);
  race.update(0.02);
  assert.equal(race.phase, 'done');
  assert.ok(race.results.every(row => !row.dnf));
  assert.equal(soloRace().race.finishTimeRemaining, null);
});

function roomRace(elapsed = 89000) {
  let state = initial(3, 77, { map:'iceland-lights' });
  for (let i = 0; i < 3; i++) state = onJoin(state, i, { name: `Racer ${i}` });
  state.elapsed = elapsed;
  state.clock = RACE_RULES.countdownMs + elapsed;
  state.networkClock = state.clock;
  Object.assign(state.racers[0], { at: state.length - 0.1, speed: 30 });
  for (const [i, racer] of state.racers.entries()) racer.lat = (i - 1) * 5;
  return state;
}

test('room deadline is based on the crossing timestamp and gives the full window even near the old time limit', () => {
  let race = step(roomRace(), [[], [], []], 33).state;
  const first = race.racers[0].finish;
  assert.ok(first >= 89000 && first < 89017);
  assert.equal(race.finishDeadline, first + RACE_RULES.finishWindowMs);
  race = step(race, [[], [], []], 9000).state;
  assert.equal(race.done, false);
  Object.assign(race.racers[1], { at: race.length - 0.1, speed: 30 });
  race = step(race, [[], [], []], 33).state;
  assert.ok(race.racers[1].finish > first);
  assert.equal(race.finishDeadline, first + RACE_RULES.finishWindowMs);
  race = step(race, [[], [], []], 1500).state;
  assert.equal(race.elapsed, race.finishDeadline);
  assert.equal(race.racers[2].finish, null);
  const finish = result(race);
  assert.equal(finish.done, true);
  assert.deepEqual(finish.report.dnf, [false, false, true]);
  assert.ok(finish.scores[0] > finish.scores[1] && finish.scores[1] > finish.scores[2]);
});

test('room counts the last legal crossing and rejects a crossing after the final partial physics step', () => {
  const race = roomRace(60000);
  race.racers[0].finish = 50005;
  race.finishDeadline = 60005;
  Object.assign(race.racers[1], { at: race.length - 0.05, speed: 30 });
  Object.assign(race.racers[2], { at: race.length - 0.25, speed: 30 });
  const final = step(race, [[], [], []], 5).state;
  assert.equal(final.elapsed, 60005);
  assert.equal(final.done, true);
  assert.ok(final.racers[1].finish > 60000 && final.racers[1].finish <= final.elapsed);
  assert.equal(final.racers[2].finish, null);
  assert.deepEqual(result(final).report.dnf, [false, false, true]);
  assert.strictEqual(step(final, [[], [], []], 33).state, final);
});
