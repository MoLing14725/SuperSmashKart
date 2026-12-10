import { bus } from './events.js';

const HOLD_INTERVAL = 100;
const NEUTRAL = { f: 0, b: 0, s: 0, d: false, i: false };
const mix = (a, b, t) => a + (b - a) * t;
const turnDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const wrap = t => ((t % 1) + 1) % 1;

function getRoomCode(text) {
  const code = text.trim();
  if (/^[\w-]{4,128}$/.test(code)) return code;
  try {
    const url = new URL(code);
    const id = url.searchParams.get('invite') || url.searchParams.get('room');
    if (id && /^[\w-]{4,128}$/.test(id)) return id;
  } catch { /* A code may be entered without a URL. */ }
  return '';
}

export class OnlineRace {
  constructor(root, title, sdk, handlers) {
    this.sdk = sdk;
    this.h = handlers;
    this.history = [];
    this.lastSent = 0;
    this.itemPressed = false;
    this.buildUI(root, title);
    sdk.rooms.on('state', snapshot => this.receive(snapshot));
    sdk.rooms.on('leave', room => {
      if (room.roomId === this.roomId && !this.pending) this.clear();
    });
  }

  buildUI(root, title) {
    const launch = document.createElement('button');
    launch.className = 'btn online-entry';
    launch.type = 'button';
    launch.textContent = 'ONLINE RACE';
    launch.addEventListener('keydown', event => event.stopPropagation());
    launch.addEventListener('click', event => { event.stopPropagation(); this.open(); });
    title.appendChild(launch);
    this.launch = launch;

    const overlay = document.createElement('div');
    overlay.className = 'online-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `<section class="online-panel" role="dialog" aria-modal="true" aria-labelledby="online-title">
      <h2 id="online-title">ONLINE RACE</h2>
      <p>Two racers. One lap of Palm Cove Circuit.</p>
      <div class="online-actions">
        <button class="btn primary" type="button" data-create>Create room</button>
        <button class="btn" type="button" data-quick>Quick match</button>
      </div>
      <div class="online-form">
        <label><span class="online-label">Room code or invite link</span><input class="online-field" name="room" maxlength="400" autocomplete="off" spellcheck="false"></label>
        <button class="btn" type="button" data-join>Join room</button>
      </div>
      <div class="online-code" hidden>
        <label><span class="online-label">Share this room code</span><input class="online-field" readonly></label>
        <button class="btn" type="button" data-copy>Copy code</button>
      </div>
      <p class="online-status" role="status" aria-live="polite"></p>
      <button class="btn online-back" type="button">Back</button>
    </section>`;
    root.appendChild(overlay);
    this.overlay = overlay;
    this.status = overlay.querySelector('.online-status');
    this.form = overlay.querySelector('.online-form');
    this.actions = overlay.querySelector('.online-actions');
    this.roomCode = overlay.querySelector('.online-code');
    this.roomField = this.roomCode.querySelector('input');
    this.back = overlay.querySelector('.online-back');
    const create = overlay.querySelector('[data-create]');
    const quick = overlay.querySelector('[data-quick]');
    const join = overlay.querySelector('[data-join]');
    this.buttons = [create, quick, join];
    create.addEventListener('click', () => void this.enter('create'));
    quick.addEventListener('click', () => void this.enter('quick'));
    const joinField = this.form.querySelector('input');
    const joinRoom = () => {
      const code = getRoomCode(joinField.value);
      if (code) void this.enter('join', code);
      else this.say('Enter a valid room code or invitation link.');
    };
    join.addEventListener('click', joinRoom);
    joinField.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.repeat) {
        event.preventDefault();
        joinRoom();
      }
    });
    overlay.querySelector('[data-copy]').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.roomId);
        this.say('Room code copied.');
      } catch {
        this.roomField.select();
        this.say('Press Ctrl+C or Cmd+C to copy the selected code.');
      }
    });
    this.back.addEventListener('click', () => void this.leave());
    overlay.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.code === 'Escape' && !event.repeat) {
        event.preventDefault();
        if (this.raceId) this.hide();
        else void this.leave();
      }
    });
    overlay.addEventListener('keyup', event => event.stopPropagation());
  }

  say(text) { this.status.textContent = text; }

  renderLobby() {
    this.form.hidden = this.actions.hidden = !!this.roomId;
    this.roomCode.hidden = !this.roomId || !!this.raceId;
    this.roomField.value = this.roomId || '';
    this.back.textContent = this.roomId ? 'Leave room' : 'Back';
    this.back.disabled = !!this.pending;
    for (const button of this.buttons) button.disabled = !!this.pending;
  }

  open() {
    this.overlay.hidden = false;
    this.renderLobby();
    this.say(this.raceId ? 'The race is live. Press Escape to return to driving, or leave the room.' :
      this.roomId ? 'Waiting for a second racer…' : 'Create a private room, join by code, or find another racer.');
    (this.roomId ? this.back : this.buttons[0]).focus();
  }

  hide() {
    if (this.overlay.contains(document.activeElement)) document.activeElement.blur();
    this.overlay.hidden = true;
  }

  async enter(operation, code) {
    if (this.pending) return;
    this.pending = true;
    this.renderLobby();
    this.say(operation === 'quick' ? 'Finding a racer…' : operation === 'create' ? 'Creating room…' : 'Joining room…');
    try {
      const room = await this.sdk.rooms[operation](code);
      this.roomId ||= room.roomId;
      if (!this.raceId && !this.current) this.say('Waiting for a second racer…');
    } catch (error) {
      this.say(error?.message || 'Unable to connect. Try again.');
    } finally {
      this.pending = false;
      this.renderLobby();
    }
  }

  async leave(rematch = false) {
    if (this.pending) return;
    this.pending = true;
    this.renderLobby();
    try {
      if (this.roomId) await this.sdk.rooms.leave();
      this.clear();
    } catch (error) {
      this.say(error?.message || 'Unable to leave. Try again.');
      return;
    } finally {
      this.pending = false;
      this.renderLobby();
    }
    if (rematch) {
      this.open();
      await this.enter('quick');
    } else if (this.launch.closest('.screen')?.classList.contains('active')) this.launch.focus();
  }

  clear() {
    if (this.raceId) this.h.leave();
    this.roomId = this.raceId = this.current = null;
    this.history.length = 0;
    this.outgoing = null;
    this.itemPressed = false;
    this.hide();
  }

  receive(snapshot) {
    if (!snapshot?.data?.racers || typeof snapshot.roomId !== 'string') return;
    if (this.roomId !== snapshot.roomId || this.current?.phase === 'waiting') {
      this.history.length = 0;
      this.outgoing = null;
    }
    this.roomId = snapshot.roomId;
    this.lastReceived = performance.now();
    if (this.current?.roomId === snapshot.roomId && snapshot.frame < this.current.frame && snapshot.phase !== 'waiting') return;
    this.current = snapshot;
    if (snapshot.frame !== this.history.at(-1)?.snapshot.frame) {
      this.history.push({ snapshot, at: this.lastReceived });
      if (this.history.length > 8) this.history.shift();
    }
    if (snapshot.phase === 'waiting') {
      if (this.raceId) { this.raceId = null; this.h.leave(); }
      const alreadyOpen = !this.overlay.hidden;
      if (!alreadyOpen) this.open();
      this.renderLobby();
      this.say('Waiting for a second racer…');
    } else this.begin();
  }

  ready() { this.booted = true; this.begin(); }

  begin() {
    if (!this.booted || !this.current || this.current.phase === 'waiting' || this.raceId === this.roomId) return;
    this.raceId = this.roomId;
    this.hide();
    this.h.start(this.current);
  }

  send(raw) {
    if (this.current?.phase !== 'playing') return;
    const active = this.overlay.hidden && !document.hidden;
    const next = active ? { f: raw.throttle, b: raw.brake, s: raw.steer, d: raw.drift, i: false } : NEUTRAL;
    this.itemPressed ||= active && !!raw.item;
    const now = performance.now();
    const prior = this.outgoing;
    const changed = !prior || next.f !== prior.f || next.b !== prior.b || next.d !== prior.d || Math.abs(next.s - prior.s) > 0.08;
    if (!changed && !this.itemPressed && now - this.lastSent < HOLD_INTERVAL) return;
    const action = { ...next, i: this.itemPressed };
    this.itemPressed = false;
    this.lastSent = now;
    this.outgoing = action;
    const id = this.roomId;
    void this.sdk.rooms.send(action).catch(() => {
      if (id !== this.roomId) return;
      this.outgoing = null;
      this.itemPressed ||= action.i;
    });
  }

  sample() {
    const time = performance.now() - 90;
    const frames = this.history;
    const index = frames.findIndex(frame => frame.at >= time);
    const to = frames[index] ?? frames.at(-1);
    const from = frames[index - 1] ?? to;
    if (!from || !to) return null;
    const alpha = from === to ? 1 : Math.max(0, Math.min(1, (time - from.at) / (to.at - from.at)));
    return { from: from.snapshot.data, to: to.snapshot.data, alpha };
  }

  apply(world, dt) {
    const { data } = this.current;
    const sample = this.sample();
    for (const [seat, kart] of world.karts.entries()) {
      const now = data.racers[seat];
      const from = sample?.from.racers[seat] ?? now;
      const to = sample?.to.racers[seat] ?? now;
      const blend = sample?.alpha ?? 1;
      const distance = mix(from.at, to.at, blend);
      const lateral = mix(from.lat, to.lat, blend);
      const t = wrap(distance / data.length);
      const point = world.track.getPointAt(t), tangent = world.track.getTangentAt(t);
      point.x -= tangent.z * lateral / Math.hypot(tangent.x, tangent.z);
      point.z += tangent.x * lateral / Math.hypot(tangent.x, tangent.z);
      const ground = world.track.getSurfaceInfo(point, t);
      const angle = from.angle + turnDelta(from.angle, to.angle) * blend;
      kart.position.set(point.x, ground.height, point.z);
      kart.heading = Math.atan2(tangent.x, tangent.z) - angle;
      kart.speed = mix(from.speed, to.speed, blend);
      kart.velocity.copy(kart.forward).multiplyScalar(kart.speed);
      kart.groundNormal.copy(ground.normal);
      kart.surface = ground.surface;
      kart.trackT = t;
      const previousLevel = kart.driftLevel;
      const previousDrift = kart.drifting;
      kart.steerSmoothed = now.steer;
      kart.drifting = !!now.drift;
      kart.driftDir = now.drift || kart.driftDir;
      kart.driftCharge = now.charge;
      kart.driftLevel = now.level;
      kart.hopY = 0.28 * Math.sin((1 - now.hop / 0.23) * Math.PI);
      kart.hopping = now.hop > 0;
      kart.boostTimer = now.boost;
      kart.steeringAssist = now.assist;
      kart.item = now.item ? 'mushroom' : null;
      kart.itemCount = now.item ? 1 : 0;
      kart.time = data.clock / 1000;
      kart.raceProgress = Math.max(0, now.at) / data.length;
      kart.finished = now.finish !== null;
      kart.finishTime = kart.finished ? now.finish / 1000 : null;
      if (kart.drifting && !previousDrift) bus.emit('kart:driftStart', { kart, dir: kart.driftDir });
      if (now.level > previousLevel) bus.emit('kart:driftLevel', { kart, level: now.level });
      if (!kart.drifting && previousDrift) bus.emit('kart:driftEnd', { kart, level: previousLevel, fired: now.boostKind === 'miniTurbo' });
      const count = world.boostCounts[seat];
      if (count !== undefined && now.boostCount > count) {
        if (now.boostKind === 'miniTurbo') bus.emit('kart:miniTurbo', { kart, level: previousLevel || 1 });
        bus.emit('kart:boost', { kart, source: now.boostKind, seconds: now.boost, strength: 0.8 });
      }
      world.boostCounts[seat] = now.boostCount;
      kart._animate(dt, now.steer, now.throttle);
    }
    world.race.raceTime = data.elapsed / 1000;
    world.race.phase = data.done ? 'done' : data.elapsed > 0 ? 'racing' : 'countdown';
    const standings = world.race.standings;
    standings.sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity) || b.raceProgress - a.raceProgress || a.index - b.index);
    standings.forEach((kart, place) => { kart.place = place + 1; });
    if (world.items) {
      world.items.update(dt, data.clock / 1000);
      for (const [i, box] of world.items.boxes.entries()) box.holder.visible = data.boxes[i] <= data.elapsed;
    }
  }
}
