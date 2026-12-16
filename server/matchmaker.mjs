import { randomBytes, randomInt } from 'node:crypto';
import { bot, initial, onJoin, onLeave, step, view } from '../room.server.js';
import { setup as matchSetup } from '../account.server.js';
import roomConfig from '../room.json' with { type: 'json' };
import { CIRCUITS, DEFAULT_CIRCUIT, MIN_PRIVATE_SEATS, ONLINE_SEATS, matchKey, onlineSettings, resolveCircuit } from '../src/online-settings.js';
import { courseLaps } from '../src/race-rules.js';
import { t } from '../src/i18n.js';
import { independentRoomCode, PRIVATE_CODE_ALPHABET } from '../src/room-code.js';

const MIN_BOT_WAIT_MS = 10_000;
const MAX_BOT_WAIT_MS = 30_000;
export const STEP_MS = roomConfig.stepMs;
// Match ShortGame's staggered bot input cadence while physics keeps its fixed step.
const BOT_INPUT_FRAMES = Math.max(Math.ceil(100 / STEP_MS), Math.ceil(ONLINE_SEATS / 3));
const WAITING_TTL = 15000;
const ENDED_TTL = 180000;

export class MatchError extends Error {
  constructor(code, status = 409) {
    super(t(code, undefined, 'en'));
    this.code = code;
    this.status = status;
  }
}

export class Matchmaker {
  rooms = new Map();
  members = new Map();

  constructor(nextBotDelay = () => randomInt(MIN_BOT_WAIT_MS, MAX_BOT_WAIT_MS + 1)) {
    this.nextBotDelay = nextBotDelay;
  }

  admit(player, config, operation, code, now = Date.now()) {
    if (player?.guest !== false || !player.id || !player.name) throw new MatchError('signInRequired', 403);
    const settings = onlineSettings(config);
    if (!settings) throw new MatchError('invalidSettings', 400);
    this.expireWaiting(now);
    if (this.members.has(player.id)) throw new MatchError('alreadyInRoom');
    const key = matchKey(settings);
    let room;
    if (operation === 'join') {
      room = this.rooms.get(independentRoomCode(code));
      if (!room) throw new MatchError('roomMissing', 404);
      if (room.phase !== 'waiting') throw new MatchError('raceStarted');
      if (!room.private) throw new MatchError('roomMissing', 404);
    } else {
      if (operation === 'queue') {
        room = [...this.rooms.values()].find(candidate => !candidate.private && candidate.phase === 'waiting' && candidate.key === key);
      }
      if (!room) {
        const host = operation === 'create';
        room = this.create(settings, key, host ? player.id : null, now, host ? resolveCircuit(config.map) : DEFAULT_CIRCUIT);
      }
    }
    const computerSeat = room.private ? -1 : room.seats.findIndex(entry => entry?.bot);
    const seat = computerSeat >= 0 ? computerSeat : room.seats.indexOf(null);
    if (seat < 0) throw new MatchError('roomFull');
    room.seats[seat] = { player, kit: settings.kit, paint: settings.paint, characterIndex: settings.characterIndex, seen: now, sequence: 0, inbox: [] };
    this.members.set(player.id, { room, seat });
    room.settingsVersion++;
    if (!room.private) this.start(room, now);
    return this.snapshot(room, seat, now);
  }

  create(settings, key, hostId, now, map = DEFAULT_CIRCUIT) {
    let id;
    do {
      id = Array.from(randomBytes(6), byte => PRIVATE_CODE_ALPHABET[byte & 31]).join('');
    } while (this.rooms.has(id));
    const { difficulty, driveMode } = settings;
    const room = { id, key, private: hostId !== null, hostId,
      config: { difficulty, driveMode, map, laps: courseLaps(map) },
      seats: Array(ONLINE_SEATS).fill(null), phase: 'waiting', nextBotAt: hostId === null ? now + this.nextBotDelay() : null,
      settingsVersion: 0, state: null, frame: 0, nextStep: 0, ended: 0 };
    this.rooms.set(id, room);
    return room;
  }

  start(room, now) {
    if (room.phase !== 'waiting' || room.seats.includes(null)) return;
    const characters = this.roomCharacters(room);
    const setup = room.private ? { ...room.config, characters, startGate: 'loading' }
      : matchSetup(characters.map(characterIndex => ({ ...room.config, characterIndex, matchmaking: true })),
        { rng: () => randomInt(2 ** 32) / 2 ** 32 }).setup;
    setup.kitSeed = randomInt(3125);
    setup.paints = room.seats.map(entry => entry.paint ?? null);
    setup.kits = room.seats.map(entry => entry.kit ?? 0);
    let state = initial(room.seats.length, undefined, setup);
    for (const [seat, entry] of room.seats.entries()) {
      state = onJoin(state, seat, entry.bot ? { bot: true } : entry.player);
    }
    room.state = state;
    room.phase = 'playing';
    room.nextStep = now + STEP_MS;
  }

  waitingHost(player, roomId, denied = 'roomSettingsHost') {
    const member = this.members.get(player.id);
    const room = member?.room;
    if (!room || room.id !== roomId || !room.private || room.hostId !== player.id) {
      throw new MatchError(denied, 403);
    }
    if (room.phase !== 'waiting') throw new MatchError('raceStarted');
    return member;
  }

  startPrivate(player, options, now = Date.now()) {
    this.expireWaiting(now);
    const { room, seat } = this.waitingHost(player, options?.roomId, 'roomStartHost');
    if (room.seats.includes(null)) throw new MatchError('roomNotFull');
    if (room.settingsVersion !== options.settingsVersion) throw new MatchError('roomSeatsChanged');
    room.settingsVersion++;
    this.start(room, now);
    return this.snapshot(room, seat, now);
  }

  configure(player, options, now = Date.now()) {
    const member = this.waitingHost(player, options?.roomId);
    const { room } = member;
    const { capacity, difficulty, map } = options;
    if (!Number.isInteger(capacity) || capacity < MIN_PRIVATE_SEATS || capacity > ONLINE_SEATS ||
        typeof map !== 'string' || !Object.hasOwn(CIRCUITS, map) || typeof difficulty !== 'string' ||
        !onlineSettings({ difficulty, driveMode: room.config.driveMode, characterIndex: 0 })) {
      throw new MatchError('invalidRoomSettings', 400);
    }
    if (room.seats.filter(entry => entry && !entry.bot).length > capacity) throw new MatchError('roomCapacityTooSmall');

    const seats = Array.from({ length: capacity }, (_, seat) => room.seats[seat] ?? null);
    for (const entry of room.seats.slice(capacity)) {
      if (!entry || entry.bot) continue;
      const seat = seats.findIndex(occupant => !occupant || occupant.bot);
      seats[seat] = entry;
      this.members.get(entry.player.id).seat = seat;
    }
    room.seats = seats;
    room.config = { ...room.config, difficulty, map, laps: courseLaps(map) };
    room.settingsVersion++;
    seats[member.seat].seen = now;
    return this.snapshot(room, member.seat, now);
  }

  changeSeat(player, options, now = Date.now()) {
    const member = this.waitingHost(player, options?.roomId);
    const { room } = member;
    const { seat, action, settingsVersion } = options;
    if (action === 'remove' && room.settingsVersion !== settingsVersion) throw new MatchError('roomSeatsChanged');
    if (!Number.isInteger(seat) || seat < 0 || seat >= room.seats.length || seat === member.seat) {
      throw new MatchError('invalidRoomSeat', 400);
    }
    const occupant = room.seats[seat];
    if (action === 'add-bot' && !occupant) room.seats[seat] = { bot: true };
    else if (action === 'remove' && occupant) {
      if (!occupant.bot) this.members.delete(occupant.player.id);
      room.seats[seat] = null;
    } else throw new MatchError('invalidRoomSeat', 400);
    room.settingsVersion++;
    room.seats[member.seat].seen = now;
    return this.snapshot(room, member.seat, now);
  }

  roomCharacters(room) {
    const characters = room.seats.map(entry => entry?.characterIndex ?? null);
    const unused = Array.from({ length: ONLINE_SEATS }, (_, index) => index)
      .filter(index => !characters.includes(index));
    return characters.map((characterIndex, seat) => room.seats[seat]?.bot ? unused.shift() : characterIndex);
  }

  snapshot(room, seat, now) {
    const characters = room.state?.racers.map(racer => racer.characterIndex) ?? this.roomCharacters(room);
    const roster = room.seats.flatMap((entry, index) => entry ? [{
      seat: index,
      name: entry.bot ? `CPU ${index + 1}` : entry.player.name,
      characterIndex: characters[index],
      ...(entry.paint != null ? { paint: entry.paint } : {}),
      ...(entry.kit ? { kit: entry.kit } : {}),
      bot: entry.bot === true,
    }] : []);
    return { roomId: room.id, seat, phase: room.phase, frame: room.frame, stepMs: STEP_MS,
      data: room.state, config: room.state?.series
        ? { ...room.config, map: room.state.map, laps: room.state.laps } : room.config, roster, private: room.private, ack: room.seats[seat]?.sequence ?? 0,
      capacity: room.seats.length, settingsVersion: room.settingsVersion,
      canConfigure: room.private && room.phase === 'waiting' && room.seats[seat]?.player?.id === room.hostId,
      canStart: room.private && room.phase === 'waiting' && room.seats[seat]?.player?.id === room.hostId && !room.seats.includes(null),
      remainingMs: room.phase === 'waiting' && room.nextBotAt !== null ? Math.max(0, room.nextBotAt - now) : 0 };
  }

  status(player, now = Date.now()) {
    const member = this.members.get(player.id);
    if (!member) return null;
    const { room, seat } = member;
    room.seats[seat].seen = now;
    return this.snapshot(room, seat, now);
  }

  input(player, roomId, packet, now = Date.now()) {
    const member = this.members.get(player.id);
    if (!member || member.room.id !== roomId || member.room.phase === 'waiting') throw new MatchError('noActiveRace');
    if (member.room.phase === 'ended') return;
    const entry = member.room.seats[member.seat];
    if (packet?.readyForRace === true) {
      entry.seen = now;
      if (member.room.state.staging?.phase === 'loading') entry.inbox = [{ readyForRace: true }];
      return;
    }
    if (member.room.state.staging) return;
    const { seq, f, b, s, d, i, p = false, h = false, r = false, l = false, ping } = packet ?? {};
    if (!Number.isSafeInteger(seq) || seq < 1 || !Number.isFinite(f) || !Number.isFinite(b) || !Number.isFinite(s) ||
        f < 0 || f > 1 || b < 0 || b > 1 || Math.abs(s) > 1 ||
        ![d, i, p, h, r, l].every(value => typeof value === 'boolean') ||
        (ping !== undefined && (!Number.isSafeInteger(ping) || ping < 1))) {
      throw new MatchError('invalidDrivingInput', 400);
    }
    entry.seen = now;
    if (seq <= entry.sequence) return;
    const { state } = member.room;
    const racer = state.racers[member.seat];
    const itemReady = state.elapsed > 0 && racer.finish === null && !racer.abandoned &&
      !!racer.item && !(racer.spin > 0 || racer.respawn > 0 || racer.itemCooldown > 0);
    const itemPressed = itemReady && (i || entry.inbox.some(action => action.i));
    const itemReleased = itemReady && (r || entry.inbox.some(action => action.r));
    const previous = entry.inbox[0];
    const driftPressed = p || previous?.p === true || d && !(previous?.d ?? racer.input.d);
    entry.sequence = seq;
    entry.inbox = [{ f, b, s, d, q: seq, p: driftPressed, i: itemPressed, h: itemReady && h, r: itemReleased, l, ping: ping ?? previous?.ping }];
  }

  leave(player) {
    const member = this.members.get(player.id);
    if (!member) return;
    const { room, seat } = member;
    this.members.delete(player.id);
    room.seats[seat] = null;
    room.settingsVersion++;
    if (room.phase === 'playing') {
      if (room.state.racers[seat].finish === null) room.state = onLeave(room.state, seat);
    }
    this.updateHost(room);
  }

  updateHost(room) {
    const nextHost = room.seats.find(entry => entry && !entry.bot);
    if (!nextHost) this.rooms.delete(room.id);
    else if (room.private && !room.seats.some(entry => entry?.player?.id === room.hostId)) {
      room.hostId = nextHost.player.id;
    }
  }

  expireWaiting(now) {
    for (const room of this.rooms.values()) {
      if (room.phase !== 'waiting') continue;
      for (const [seat, entry] of room.seats.entries()) {
        if (entry && !entry.bot && now - entry.seen >= WAITING_TTL) {
          this.members.delete(entry.player.id);
          room.seats[seat] = null;
          room.settingsVersion++;
        }
      }
      this.updateHost(room);
    }
  }

  tick(now = Date.now()) {
    this.expireWaiting(now);
    for (const room of this.rooms.values()) {
      if (room.phase === 'waiting' && room.nextBotAt !== null && now >= room.nextBotAt) {
        const seat = room.seats.indexOf(null);
        room.seats[seat] = { bot: true };
        room.settingsVersion++;
        room.nextBotAt = now + this.nextBotDelay();
        this.start(room, now);
      }
      if (room.phase === 'ended' && now - room.ended >= ENDED_TTL) {
        for (const entry of room.seats) {
          if (entry && !entry.bot) this.members.delete(entry.player.id);
        }
        this.rooms.delete(room.id);
      }
      if (room.phase !== 'playing') continue;
      // Bound catch-up after a suspended or busy server without sending a burst of stale frames.
      room.nextStep = Math.max(room.nextStep, now - STEP_MS * 3);
      while (room.nextStep <= now && room.phase === 'playing') {
        const frame = ++room.frame;
        const inputs = room.seats.map((entry, seat) => {
          if (!entry?.bot) return entry?.inbox.splice(0) ?? [];
          if (frame % BOT_INPUT_FRAMES !== seat % BOT_INPUT_FRAMES) return [];
          const action = bot(view(room.state, seat), seat);
          return action ? [action] : [];
        });
        room.state = step(room.state, inputs, STEP_MS, frame).state;
        room.nextStep += STEP_MS;
        if (room.state.done) { room.phase = 'ended'; room.ended = now; }
      }
    }
  }
}
