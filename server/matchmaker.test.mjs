import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matchmaker, STEP_MS } from './matchmaker.mjs';
import { RACE_RULES, courseLaps } from '../src/race-rules.js';
import { CIRCUITS, DEFAULT_CIRCUIT, onlineSettings, platformQueue } from '../src/online-settings.js';
import { issueSession, verifySession } from './session.mjs';
import { bot, initial, onJoin, onLeave, step, view } from '../room.server.js';

const config = { characterIndex: 0, difficulty: 'normal', driveMode: 'manual' };
const account = n => ({ id: String(n), name: `ShortGame Racer ${n}`, guest: false });
const action = (fields = {}) => ({ f: 0, b: 0, s: 0, d: false, i: false, ...fields });

function loadRace(queue, players, roomId, start) {
  while (queue.status(players[0], start).data.staging?.phase === 'draw') {
    start += STEP_MS;
    queue.tick(start);
  }
  for (const player of players) queue.input(player, roomId, { readyForRace: true }, start);
  const ticks = Math.ceil(RACE_RULES.loadingMinMs / STEP_MS);
  for (let frame = 1; frame <= ticks; frame++) queue.tick(start + STEP_MS * frame);
  return start + STEP_MS * ticks;
}

function itemRace(position = 69) {
  let race = onJoin(onJoin(initial(2), 0, account(1)), 1, account(2));
  race = { ...race, clock: 4000, elapsed: 500, boxes: race.boxes.map(() => 90000) };
  Object.assign(race.racers[0], { at: 80, lat: 0, item: 'banana', reserveItem: 'mushroom' });
  Object.assign(race.racers[1], { at: position, lat: 0, item: 'red_shell' });
  return race;
}

test('ShortGame computer seats use race inputs and keep their state when a friend takes over', () => {
  let race = initial(2, null, { characters: [6, null], laps: 3 });
  race = onJoin(race, 0, account(1));
  race = onJoin(race, 1, { name: 'Guest', guest: true, bot: true });
  assert.deepEqual(race.racers.map(racer => racer.characterIndex), [6, 0]);
  assert.equal(race.racers[1].name, 'CPU 2');
  assert.equal(bot(view(race, 0), 0), null);

  for (let frame = 1; frame <= 120; frame++) {
    const input = frame % 2 === 1 ? bot(view(race, 1), 1) : null;
    race = step(race, [[], input ? [input] : []], 50).state;
  }
  const computer = race.racers[1];
  assert.ok(computer.at > 0);
  assert.ok(computer.speed > 0);

  race = onJoin(race, 1, account(2));
  const driver = race.racers[1];
  assert.equal(driver.bot, false);
  assert.equal(driver.name, account(2).name);
  assert.equal(driver.characterIndex, computer.characterIndex);
  assert.equal(driver.at, computer.at);
  assert.equal(driver.speed, computer.speed);
  assert.equal(driver.input.f, 0);
  assert.equal(bot(view(race, 1), 1), null);

  race = onLeave(race, 0);
  assert.equal(race.racers[0].abandoned, true);
  assert.equal(step(race, [[], []], 50).state.clock, race.clock + 50);
});

test('holds the first item behind the kart, releases it once, and promotes the reserve', () => {
  let race = step(itemRace(), [[action({ i: true, h: true })], []], 50).state;
  assert.equal(race.racers[0].trailingItem, 'banana');
  assert.equal(race.bananas.length, 0);
  race = step(race, [[action({ h: true })], []], 50).state;
  assert.equal(race.racers[0].item, 'banana');
  race = step(race, [[action({ r: true })], []], 50).state;
  assert.equal(race.bananas.length, 1);
  assert.equal(race.racers[0].trailingItem, null);
  assert.equal(race.racers[0].item, 'mushroom');
  assert.equal(race.racers[0].reserveItem, null);
  const repeated = step(race, [[action({ r: true })], []], 50).state;
  assert.equal(repeated.racers[0].item, 'mushroom');
  assert.equal(repeated.racers[0].itemUseCount, 1);
});

test('a held item intercepts a rear shell once and the incoming shell stays in the previous snapshot', () => {
  let race = step(itemRace(), [[action({ i: true, h: true })], [action({ i: true })]], 50).state;
  const prior = race;
  const shell = structuredClone(prior.shells[0]);
  assert.ok(shell);
  for (let tick = 0; tick < 8; tick++) race = step(race, [[action({ h: true })], []], 50).state;
  assert.deepEqual(prior.shells[0], shell);
  assert.equal(race.shells.length, 0);
  assert.equal(race.racers[0].itemBlockCount, 1);
  assert.equal(race.racers[0].hitCount, 0);
  assert.equal(race.racers[0].trailingItem, null);
  assert.equal(race.racers[0].item, 'mushroom');
  race = step(race, [[action({ r: true })], []], 50).state;
  assert.equal(race.racers[0].item, 'mushroom');
});

test('an oncoming shell hits the front of the kart and cancelled hold stows the item', () => {
  let race = step(itemRace(91), [[action({ i: true, h: true })], [action({ i: true, l: true })]], 50).state;
  for (let tick = 0; tick < 8; tick++) race = step(race, [[action({ h: true })], []], 50).state;
  assert.equal(race.racers[0].itemBlockCount, 0);
  assert.equal(race.racers[0].hitItem, 'red_shell');
  assert.equal(race.racers[0].item, 'banana');
  assert.equal(race.racers[0].trailingItem, null);

  race = step(itemRace(), [[action({ i: true, h: true })], []], 50).state;
  race = step(race, [[action()], []], 50).state;
  assert.equal(race.racers[0].trailingItem, null);
  assert.equal(race.racers[0].item, 'banana');
  assert.equal(race.bananas.length, 0);
});

test('quick matches group by class and steering, ignoring characters and stale lap choices', () => {
  const queue = new Matchmaker();
  const a = queue.admit(account(1), config, 'queue', null, 0);
  const legacy = { ...config, characterIndex: 4, map: 'iceland-lights', laps: 5 };
  const b = queue.admit(account(2), legacy, 'queue', null, 1);
  assert.equal(a.roomId, b.roomId);
  assert.equal(b.config.map, DEFAULT_CIRCUIT);
  assert.equal(b.config.laps, courseLaps(DEFAULT_CIRCUIT));
  assert.deepEqual(onlineSettings(legacy), { ...config, characterIndex: 4 });
  assert.equal(platformQueue(legacy), platformQueue(config));
  assert.deepEqual(b.roster.map(r => r.characterIndex), [0, 4]);
  for (const [index, difference] of [{ difficulty: 'hard' }, { driveMode: 'assist' }].entries()) {
    const next = queue.admit(account(index + 3), { ...config, ...difference }, 'queue', null, 2);
    assert.notEqual(next.roomId, a.roomId);
    assert.equal(next.roster.length, 1);
  }
  assert.equal(queue.rooms.size, 3);
});

test('a private room opens on the chosen course and joining racers cannot override it', () => {
  for (const map of Object.keys(CIRCUITS)) {
    const queue = new Matchmaker();
    const host = queue.admit(account(1), { ...config, map, laps: 99 }, 'create', null, 0);
    const guest = queue.admit(account(2), { ...config, map: 'sky-harbor' }, 'join', host.roomId, 1);
    assert.equal(host.config.map, map);
    assert.equal(host.config.laps, courseLaps(map));
    assert.deepEqual(guest.config, host.config);
  }
});

test('private hosts change the course, never the lap count, for all racers and the race itself', () => {
  const queue = new Matchmaker();
  const host = account(1), guest = account(2);
  const { roomId } = queue.admit(host, { ...config, laps: 99 }, 'create', null, 0);
  queue.admit(guest, config, 'join', roomId, 1);
  for (const map of Object.keys(CIRCUITS)) {
    const configured = queue.configure(host, { roomId, map, capacity: 2, difficulty: 'normal', laps: 99 }, 2);
    assert.equal(configured.config.laps, courseLaps(map));
    assert.deepEqual(queue.status(guest, 2).config, configured.config);
  }
  const options = queue.configure(host, { roomId, map: 'iceland-lights', capacity: 2, difficulty: 'normal' }, 3);
  const room = queue.startPrivate(host, options, 4);
  assert.equal(options.config.laps, 1);
  assert.equal(room.data.laps, options.config.laps);
  assert.equal(room.data.map, options.config.map);
});

test('a full quick match loads automatically and shares its countdown across all eight humans', () => {
  const queue = new Matchmaker();
  let race;
  for (let i = 0; i < 8; i++) {
    race = queue.admit(account(i + 1), { ...config, characterIndex: i }, 'queue', null, i * 200);
    assert.equal(race.phase, i === 7 ? 'playing' : 'waiting');
  }
  assert.deepEqual(race.data.racers.map(r => [r.name, r.characterIndex, r.bot]),
    Array.from({ length: 8 }, (_, i) => [account(i + 1).name, i, false]));
  assert.equal(race.data.clock, 0);
  assert.equal(race.stepMs, 33);
  assert.equal(race.data.staging.phase, 'draw');
  assert.equal(new Set(race.data.series).size, 3);
  assert.equal(race.config.map, race.data.series[0]);
  queue.tick(1400 + STEP_MS - 1);
  assert.equal(queue.status(account(1), 1400 + STEP_MS - 1).frame, 0);
  queue.tick(1400 + STEP_MS);
  for (let i = 0; i < 8; i++) {
    const snapshot = queue.status(account(i + 1), 1400 + STEP_MS);
    assert.equal(snapshot.roomId, race.roomId);
    assert.equal(snapshot.seat, i);
    assert.equal(snapshot.frame, 1);
    assert.deepEqual(snapshot.data.series, race.data.series);
    assert.equal(snapshot.data.clock, 0);
    assert.equal(snapshot.data.staging.ms, STEP_MS);
  }
  const players = Array.from({ length: 8 }, (_, index) => account(index + 1));
  const drawEnd = Math.ceil(RACE_RULES.drawMs / STEP_MS);
  for (let frame = 2; frame <= drawEnd; frame++) queue.tick(1400 + STEP_MS * frame);
  const start = 1400 + STEP_MS * drawEnd;
  const loading = queue.status(players[0], start).data.staging;
  assert.equal(loading.phase, 'loading');
  assert.equal(loading.ms, 0);
  for (const player of players) queue.input(player, race.roomId, { readyForRace: true }, start);
  const last = Math.ceil(RACE_RULES.loadingMinMs / STEP_MS);
  for (let frame = 1; frame < last; frame++) queue.tick(start + STEP_MS * frame);
  assert.equal(queue.status(players[0]).data.staging.phase, 'loading');
  queue.tick(start + STEP_MS * last);
  assert.equal(queue.status(players[0]).data.staging, null);
  queue.tick(start + STEP_MS * (last + 1));
  for (const player of players) assert.equal(queue.status(player).data.clock, 1000 / RACE_RULES.physicsHz);
});

test('echoes the latest ping probe even when another input replaces its driving controls', () => {
  const queue = new Matchmaker();
  const players = Array.from({ length: 8 }, (_, index) => account(index + 1));
  for (const player of players) queue.admit(player, config, 'queue', null, 0);
  const [driver, other] = players;
  const { roomId } = queue.status(driver, 0);
  const start = loadRace(queue, players, roomId, 0);
  queue.input(driver, roomId, action({ seq: 1, ping: 41 }), 10);
  queue.input(driver, roomId, action({ seq: 2, f: 1 }), 20);
  queue.input(other, roomId, action({ seq: 1, ping: 42 }), 20);
  const queued = queue.status(driver, 20);
  assert.equal(queued.ack, 2);
  assert.equal(queued.data.racers[0].inputAck, 0);
  queue.tick(start + 50);
  let { data } = queue.status(driver, 50);
  assert.equal(data.racers[0].inputAck, 2);
  assert(data.racers[0].inputClock <= data.clock);
  assert.equal(data.racers[0].ping, 41);
  assert.equal(data.racers[0].input.f, 1);
  assert.equal(data.racers[1].ping, 42);
  assert.throws(() => queue.input(driver, roomId, action({ seq: 3, ping: -1 }), 60));
  queue.input(driver, roomId, action({ seq: 3 }), 70);
  queue.tick(start + 100);
  ({ data } = queue.status(driver, 100));
  assert.equal(data.racers[0].ping, 41);
  assert.equal(data.racers[0].input.f, 0);
});

test('adds one CPU per interval and gives a waiting CPU seat to a matching player', () => {
  const delays = [10_000, 30_000];
  const queue = new Matchmaker(() => delays.shift() ?? 14_000);
  const host = account(1), newcomer = account(2);
  const a = queue.admit(host, config, 'queue', null, 0);
  const humans = [host];
  let now = 0;
  const advance = target => {
    while (now < target) {
      now = Math.min(now + 1000, target);
      for (const player of humans) queue.status(player, now);
      queue.tick(now);
    }
    return queue.status(host, now);
  };
  assert.equal(advance(9_999).roster.length, 1);
  const firstCpu = advance(10_000);
  assert.equal(firstCpu.phase, 'waiting');
  assert.equal(firstCpu.remainingMs, 30_000);
  assert.deepEqual(firstCpu.roster.map(racer => racer.bot), [false, true]);

  const b = queue.admit(newcomer, { ...config, characterIndex: 5 }, 'queue', null, 10_001);
  humans.push(newcomer);
  assert.equal(b.roomId, a.roomId);
  assert.equal(b.seat, firstCpu.roster[1].seat);
  assert.deepEqual(b.roster.map(racer => racer.name), [host.name, newcomer.name]);
  assert.equal(advance(39_999).roster.filter(racer => racer.bot).length, 0);

  let filled;
  for (let count = 1; count <= 6; count++) {
    filled = advance(40_000 + (count - 1) * 14_000);
    assert.equal(filled.roster.filter(racer => racer.bot).length, count);
    assert.equal(filled.phase, count < 6 ? 'waiting' : 'playing');
  }
  assert.equal(filled.phase, 'playing');
  assert.equal(filled.data.racers.length, 8);
  assert.equal(filled.data.racers.filter(r => r.bot).length, 6);
  assert.equal(new Set(filled.data.racers.map(r => r.characterIndex)).size, 8);
  assert.throws(() => queue.admit(account(3), config, 'join', a.roomId, now + 1), /already started/);
  assert.equal(queue.status(newcomer, now + 1).seat, 1);
  const finishBy = now + 230_000 * filled.data.series.length;
  while (now < finishBy && queue.status(host, now).phase === 'playing') {
    now += 50;
    queue.tick(now);
  }
  const results = queue.status(host, now);
  assert.equal(results.phase, 'ended');
  assert.equal(results.data.rounds.length, 3);
  assert.ok(results.data.rounds.every(row => row.includes(8)));
  assert.equal(results.config.map, filled.data.series[2]);
  assert(results.data.racers.some(r => r.bot && r.finish !== null));
  assert(results.data.racers.every(r => !r.bot || r.at > 0));
});

test('a delayed tick adds just one CPU and bots cannot keep an empty room alive', () => {
  const queue = new Matchmaker(() => 10_000);
  const host = account(1);
  const { roomId } = queue.admit(host, config, 'queue', null, 0);
  queue.status(host, 45_000);
  queue.tick(45_000);
  const state = queue.status(host, 45_000);
  assert.equal(state.roster.filter(racer => racer.bot).length, 1);
  assert.equal(state.remainingMs, 10_000);
  queue.tick(60_000);
  assert.equal(queue.status(host, 60_000), null);
  assert.equal(queue.rooms.has(roomId), false);
});

test('tracks the best lap separately from the total time in multicircuit races', () => {
  const queue = new Matchmaker(() => 10_000);
  const host = account(1);
  const { roomId } = queue.admit(host, { ...config, difficulty: 'easy', driveMode: 'assist' }, 'create', null, 0);
  for (let seat = 1; seat < 8; seat++) queue.changeSeat(host, { roomId, seat, action: 'add-bot' }, 0);
  const race = queue.startPrivate(host, queue.status(host, 0), 0);
  assert.equal(race.data.series, undefined);
  for (let now = 50; now <= 273500; now += 50) queue.tick(now);
  const results = queue.status(host, 273501);
  assert.equal(results.phase, 'ended');
  assert.equal(results.data.laps, courseLaps(DEFAULT_CIRCUIT));
  assert.ok(results.data.laps > 1);
  const fastestCpu = results.data.racers.find(r => r.bot && r.finish !== null);
  assert.equal(fastestCpu.lap, results.data.laps);
  assert(fastestCpu.bestLap > 0 && fastestCpu.bestLap < fastestCpu.finish);
});

test('keeps private rooms separate and applies the host rules to invited racers', () => {
  const queue = new Matchmaker(() => 10_000);
  const a = queue.admit(account(1), config, 'create', null, 0);
  const b = queue.admit(account(2), config, 'queue', null, 1000);
  assert.match(a.roomId, /^[2-9A-HJ-NP-Z]{6}$/);
  assert.notEqual(a.roomId, b.roomId);
  assert.throws(() => queue.admit(account(4), config, 'join', b.roomId, 1001), { code: 'roomMissing' });
  const joined = queue.admit(account(3), { ...config, difficulty: 'hard', driveMode: 'assist', laps: 5 },
    'join', a.roomId.toLowerCase(), 1002);
  assert.equal(joined.roomId, a.roomId);
  assert.deepEqual(joined.config, { difficulty: 'normal', driveMode: 'manual', laps: courseLaps(DEFAULT_CIRCUIT), map: DEFAULT_CIRCUIT });
  queue.leave(account(1), 1003);
  assert.equal(queue.status(account(1), 1004), null);
  for (let now = 10_000; now <= 240_000; now += 10_000) {
    queue.status(account(3), now);
    queue.tick(now);
  }
  const waiting = queue.status(account(3), 240_000);
  assert.equal(waiting.phase, 'waiting');
  assert.equal(waiting.canConfigure, true);
  assert.deepEqual(waiting.roster.map(racer => racer.name), [account(3).name]);
});

test('the private room host can kick racers and add a CPU to a chosen seat', () => {
  const queue = new Matchmaker(() => 10_000);
  const host = account(1), guest = account(2);
  const { roomId, canConfigure } = queue.admit(host, config, 'create', null, 0);
  assert.equal(canConfigure, true);
  const options = { roomId, capacity: 3, map: 'coral-reef', difficulty: 'hard' };
  assert.throws(() => queue.configure(host, { ...options, capacity: 1 }, 0), { code: 'invalidRoomSettings' });
  assert.throws(() => queue.configure(host, { ...options, map: 'palm-cove-reverse' }, 0), { code: 'invalidRoomSettings' });
  const configured = queue.configure(host, options, 10);
  assert.equal(configured.capacity, 3);
  queue.tick(10_010);
  assert.equal(queue.status(host, 10_010).roster.length, 1);
  const joined = queue.admit(guest, { ...config, characterIndex: 4 }, 'join', roomId, 10_012);
  assert.equal(joined.canConfigure, false);
  assert.equal(joined.config.map, options.map);
  assert.throws(() => queue.configure(guest, options, 10_012), { code: 'roomSettingsHost' });
  const kick = { roomId, seat: joined.seat, action: 'remove', settingsVersion: joined.settingsVersion };
  assert.throws(() => queue.changeSeat(guest, kick, 10_012), { code: 'roomSettingsHost' });
  assert.throws(() => queue.changeSeat(host, { ...kick, seat: 0 }, 10_012), { code: 'invalidRoomSeat' });
  const afterKick = queue.changeSeat(host, kick, 10_013);
  assert.equal(queue.status(guest, 10_013), null);
  assert.equal(afterKick.roster.length, 1);
  const cpuSeat = queue.changeSeat(host, {
    roomId, seat: 2, action: 'add-bot', settingsVersion: afterKick.settingsVersion,
  }, 10_014);
  assert.equal(cpuSeat.phase, 'waiting');
  assert.deepEqual(cpuSeat.roster.filter(racer => racer.bot).map(racer => racer.seat), [2]);
  assert.throws(() => queue.changeSeat(host, kick, 10_014), { code: 'roomSeatsChanged' });
  const guestAgain = queue.admit(guest, { ...config, characterIndex: 4 }, 'join', roomId, 10_015);
  assert.equal(guestAgain.seat, 1);
  assert.equal(guestAgain.phase, 'waiting');
  assert.equal(guestAgain.canStart, false);
  assert.equal(queue.status(host, 10_015).canStart, true);
  const launch = { roomId, settingsVersion: guestAgain.settingsVersion };
  assert.throws(() => queue.startPrivate(guest, launch, 10_015), { code: 'roomStartHost' });
  assert.throws(() => queue.startPrivate(host, { ...launch, settingsVersion: -1 }, 10_015), { code: 'roomSeatsChanged' });
  assert.equal(queue.startPrivate(host, launch, 10_015).data.staging.phase, 'loading');
  const started = queue.status(guest, 10_015);
  assert.equal(started.phase, 'playing');
  assert.equal(started.data.map, options.map);
  assert.equal(started.data.difficulty, 'hard');
  assert.equal(started.data.racers.length, 3);
  assert.equal(started.data.racers.filter(racer => racer.bot).length, 1);
  assert.equal(started.data.racers[started.seat].name, guest.name);
  assert.throws(() => queue.configure(host, options, 10_016), { code: 'raceStarted' });
  assert.throws(() => queue.changeSeat(host, { ...kick, settingsVersion: started.settingsVersion }, 10_016), { code: 'raceStarted' });
  const start = loadRace(queue, [host, guest], roomId, 10_015);
  const finishBy = start + 90_000 * started.data.laps;
  for (let now = start + 50; now <= finishBy && queue.status(host, now).phase === 'playing'; now += 50) queue.tick(now);
  const results = queue.status(host, finishBy);
  assert.equal(results.phase, 'ended');
  assert.ok(results.data.racers.find(racer => racer.bot)?.finish > 0);
});

test('shrinking a private room keeps all humans and updates any moved seat', () => {
  const queue = new Matchmaker();
  const host = account(1), departed = account(2), retained = account(3), moved = account(4);
  const { roomId } = queue.admit(host, config, 'create', null, 0);
  for (const player of [departed, retained, moved]) queue.admit(player, config, 'join', roomId, 0);
  const options = { roomId, capacity: 3, map: 'palm-cove', difficulty: 'normal' };
  assert.throws(() => queue.configure(host, options, 0), { code: 'roomCapacityTooSmall' });
  assert.equal(queue.status(host, 0).capacity, 8);
  queue.leave(departed);
  assert.throws(() => queue.startPrivate(host, queue.status(host, 9), 9), { code: 'roomNotFull' });
  const full = queue.configure(host, options, 10);
  assert.equal(full.phase, 'waiting');
  const started = queue.startPrivate(host, full, 10);
  assert.deepEqual(started.data.racers.map(racer => racer.name), [host.name, moved.name, retained.name]);
  assert.equal(queue.status(moved, 10).seat, 1);
  const now = loadRace(queue, [host, moved, retained], roomId, 10);
  queue.input(moved, roomId, action({ seq: 1, f: 1 }), now + 10);
  queue.tick(now + 50);
  assert.equal(queue.status(moved, now + 50).data.racers[1].input.f, 1);
});

test('rejects guests, missing credentials, and altered identities', () => {
  const queue = new Matchmaker();
  const guest = { ...account(1), guest: true };
  const secret = Buffer.alloc(32, 42);
  assert.throws(() => queue.admit(guest, config, 'queue', null, 0), { status: 403 });
  assert.throws(() => issueSession(secret, guest), /Guest/);
  assert.equal(verifySession(secret, ''), null);
  const token = issueSession(secret, account(1), 'shortgame', 0);
  assert.deepEqual(verifySession(secret, `Bearer ${token}`, 'shortgame', 1), account(1));
  assert.equal(verifySession(secret, `Bearer ${token}`, 'shortgame', 22_000_000), null);
  assert.equal(verifySession(secret, `Bearer ${token}`, 'shortgame-preview', 1), null);
  const [claims, signature] = token.split('.');
  const stolen = JSON.parse(Buffer.from(claims, 'base64url'));
  stolen.name = 'Different name';
  const altered = Buffer.from(JSON.stringify(stolen)).toString('base64url');
  assert.equal(verifySession(secret, `Bearer ${altered}.${signature}`, 'shortgame', 1), null);
});
