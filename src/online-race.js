import { bus } from './events.js';
import { CHARACTERS, ITEM_TRAIL_DISTANCE, ITEM_TRAIL_HEIGHT, TRAILABLE_ITEMS } from './config.js';
import { CIRCUITS, ENGINE_CLASSES, MIN_PRIVATE_SEATS, ONLINE_SEATS, onlineSettings, platformQueue, resolveCircuit, rulesLabel } from './online-settings.js';
import { t, lapCount } from './i18n.js';
import { OnlineMotion } from './online-motion.js';
import { OnlineRoster } from './online-roster.js';
import { displayRoomCode, platformRoomId, roomCodeFromInput } from './room-code.js';
import { ONLINE_ITEM_CYCLE, RACE_RULES, courseLaps, hopHeight } from './race-rules.js';
import { trackItemPosition } from './track-position.js';

const HOLD_INTERVAL = 100;
const CONTROL_EDGE_MAX_AGE = 200;
const HOP_DURATION = 2 * RACE_RULES.hopVelocity / RACE_RULES.hopGravity;
const PING_INTERVAL = 1000;
const courseLabel = map => `${t(CIRCUITS[map])} · ${lapCount(courseLaps(map))}`;
const lobbyCard = (action, title, help, map) => `
  <button class="online-choice" type="button" data-${action} aria-label="${t(title)}" aria-describedby="${action}-hint">
    <svg class="online-scene" viewBox="0 0 384 256" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#card-${map}"/></svg>
    <span class="online-choice-label">${t(title)}</span>
    <span class="online-choice-hint" id="${action}-hint">${t(help)}</span>
    <svg class="online-arrow" viewBox="0 0 36 32" aria-hidden="true"><path d="M1 2h10l10 14-10 14H1l10-14zM16 2h10l10 14-10 14H16l10-14z"/></svg>
  </button>`;
const PING_TIMEOUT = 4000;
const MATCH_ROOM_KEY = 'tkr-match-room';
const LINEUP_FLASH_MS = 950;
const ROOM_CONTROL_RETRY_MS = 750;
const NEUTRAL = { f: 0, b: 0, s: 0, d: false, h: false, l: false };
const mix = (a, b, t) => a + (b - a) * t;
const wrap = t => ((t % 1) + 1) % 1;
const timerAt = (value, age) => value > 0 ? Math.max(0, value - age) : 0;
const itemKind = item => item === true ? 'mushroom' : ONLINE_ITEM_CYCLE.includes(item) ? item : null;
const hitKind = item => !item || item === 'banana' || item === 'pulse' ? 'spin' : 'tumble';
const canUseItem = (data, seat) => {
  const racer = data?.racers?.[seat];
  return data?.elapsed > 0 && racer?.finish === null && !racer.abandoned && !!racer.item &&
    !(racer.spin > 0 || racer.respawn > 0 || racer.itemCooldown > 0);
};
const isWaiting = snapshot => snapshot?.phase === 'waiting' || snapshot?.data?.staging?.phase === 'waiting';

function serviceOrigin(bridge) {
  try {
    const url = new URL(bridge?.endpoint);
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) return url.origin;
  } catch { /* The game can still be played solo. */ }
  return null;
}

export class OnlineRace {
  constructor(root, sdk, handlers) {
    this.sdk = sdk;
    this.h = handlers;
    this.bridge = window.TurboKartOnline;
    this.origin = serviceOrigin(this.bridge);
    this.platform = this.origin && this.bridge?.token ? null : sdk.rooms;
    this.matchmaking = false;
    this.motion = new OnlineMotion();
    this.lastSent = 0;
    this.seq = 0;
    this.lastAutoStart = -Infinity;
    this.pingSequence = Math.floor(Math.random() * 2 ** 32);
    this.resetPing();
    this.itemPressedAt = null;
    this.itemReleasedAt = null;
    this.driftPressedAt = null;
    this.buildUI(root);
    this.platform?.on('state', snapshot => this.receivePlatform(snapshot));
    this.platform?.on('leave', ({ roomId }) => {
      if (roomId !== this.roomId || this.pending) return;
      const racing = !!this.raceId;
      this.clear();
      if (racing) this.h.leave(false);
      else this.h.back?.();
    });
  }

  buildUI(root) {
    const overlay = document.createElement('div');
    overlay.className = 'online-overlay';
    overlay.hidden = true;
    overlay.innerHTML = `<section class="online-panel" role="dialog" aria-modal="true" aria-labelledby="online-title">
      <header class="online-heading">
        <h2 id="online-title">${t('online')}</h2>
        <p class="online-rules"></p>
      </header>
      <div class="online-actions">
        ${lobbyCard('quick', 'quick', 'quickHelp', 'sky-harbor')}
        ${lobbyCard('private', 'privateRaceRoom', 'privateHelp', 'kyoto-bloom')}
      </div>
      ${lobbyCard('create', 'create', 'createHelp', 'palm-cove')}
      <div class="online-form" hidden>
        <label class="online-label" for="online-join-code">${t('roomInput')}</label>
        <input class="online-field" id="online-join-code" name="room" maxlength="400" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button class="btn" type="button" data-join>${t('join')}</button>
      </div>
      <ol class="online-roster" aria-label="${t('racerSeats')}" hidden></ol>
      <div class="online-code" hidden>
        <label class="online-label" for="online-share-code">${t('shareCode')}</label>
        <input id="online-share-code" class="online-field" readonly>
        <button class="btn" type="button" data-copy>${t('copyCode')}</button>
        <p class="online-copy-status" role="status" hidden></p>
      </div>
      <footer class="online-footer">
        <p class="online-status" role="status" aria-live="polite"></p>
        <div class="online-footer-actions">
          ${this.platform && this.sdk.player.login ? `<button class="btn primary" type="button" data-sign-in hidden>${t('platformSignIn')}</button>` : ''}
          <button class="btn primary" type="button" data-retry hidden>${t('retryConnection')}</button>
          <button class="btn primary" type="button" data-start-race hidden>${t('startRoomRace')}</button>
          <button class="btn primary" type="button" data-resume-race hidden>${t('resume')}</button>
          <button class="btn online-back" type="button">${t('back')}</button>
        </div>
      </footer>
      <fieldset class="online-room-options" aria-label="${t('roomOptions')}" hidden>
        <label><span>${t('roomCapacity')}</span><select name="capacity">
          ${Array.from({ length: ONLINE_SEATS - MIN_PRIVATE_SEATS + 1 }, (_, index) => {
            const capacity = index + MIN_PRIVATE_SEATS;
            return `<option value="${capacity}">${capacity}</option>`;
          }).join('')}
        </select></label>
        <div class="online-change-track"><span>${t('roomCircuit')}</span><button type="button" data-change-track></button></div>
        <label><span>${t('roomEngineClass')}</span><select name="difficulty">
          ${Object.entries(ENGINE_CLASSES).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
        </select></label>
        <p class="online-options-error" role="status" hidden></p>
      </fieldset>
    </section>`;
    root.appendChild(overlay);
    this.overlay = overlay;
    this.panel = overlay.querySelector('.online-panel');
    this.rosterList = overlay.querySelector('.online-roster');
    this.roster = new OnlineRoster(this.rosterList, this.h.portrait);
    this.rosterList.addEventListener('click', event => {
      const control = event.target.closest('[data-seat-action]');
      if (!control) return;
      void this.updateHostedRoom('room-seat', {
        seat: Number(control.dataset.seat),
        action: control.dataset.seatAction,
        settingsVersion: this.current?.settingsVersion,
      });
    });
    this.title = overlay.querySelector('#online-title');
    this.status = overlay.querySelector('.online-status');
    this.rules = overlay.querySelector('.online-rules');
    this.retryButton = overlay.querySelector('[data-retry]');
    this.retryButton.addEventListener('click', () => void this.checkAccount());
    this.signInButton = overlay.querySelector('[data-sign-in]');
    this.form = overlay.querySelector('.online-form');
    this.actions = overlay.querySelector('.online-actions');
    this.roomOptions = overlay.querySelector('.online-room-options');
    this.capacity = this.roomOptions.querySelector('[name="capacity"]');
    this.roomMap = this.roomOptions.querySelector('[data-change-track]');
    this.roomMap.addEventListener('click', () => this.chooseCourse(true));
    this.roomDifficulty = this.roomOptions.querySelector('[name="difficulty"]');
    this.roomOptionsError = this.roomOptions.querySelector('.online-options-error');
    this.roomOptions.addEventListener('change', () => void this.updateRoomOptions());
    this.roomCode = overlay.querySelector('.online-code');
    this.roomField = this.roomCode.querySelector('input');
    this.copyStatus = this.roomCode.querySelector('.online-copy-status');
    this.back = overlay.querySelector('.online-back');
    this.resumeButton = overlay.querySelector('[data-resume-race]');
    this.resumeButton.addEventListener('click', () => this.hide());
    this.startButton = overlay.querySelector('[data-start-race]');
    this.startButton.addEventListener('click', () => void this.startHostedRace());
    this.createButton = overlay.querySelector('[data-create]');
    this.quickButton = overlay.querySelector('[data-quick]');
    this.privateButton = overlay.querySelector('[data-private]');
    const join = overlay.querySelector('[data-join]');
    this.buttons = [this.createButton, this.quickButton, join];
    this.signInButton?.addEventListener('click', () => void this.signIn());
    this.privateButton.addEventListener('click', () => this.showEntry(true));
    this.createButton.addEventListener('click', () => this.chooseCourse(false));
    this.quickButton.addEventListener('click', () => void this.enter('queue'));
    const joinField = this.joinField = this.form.querySelector('input');
    if (this.bridge?.room) joinField.value = this.bridge.room;
    const joinRoom = () => {
      const code = roomCodeFromInput(joinField.value);
      if (code) void this.enter('join', code);
      else this.say(t('codeInvalid'));
    };
    join.addEventListener('click', joinRoom);
    joinField.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.repeat) {
        event.preventDefault();
        joinRoom();
      }
    });
    this.roomCode.querySelector('[data-copy]').addEventListener('click', event => void this.copyRoomCode(event.currentTarget));
    this.back.addEventListener('click', () => {
      if (this.privateEntry && !this.roomId && !this.matchmaking) this.showEntry(false);
      else void this.leave();
    });
    overlay.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.defaultPrevented || event.isComposing) return;
      const code = event.code;
      const typing = event.target === joinField;
      if (code === 'Escape' || (code === 'Backspace' && !typing)) {
        event.preventDefault();
        if (event.repeat) return;
        if (this.raceId) this.hide();
        else this.back.click();
      } else if (code === 'Enter' && event.target === overlay) {
        if (document.activeElement === joinField) joinRoom();
        else if (overlay.contains(document.activeElement)) document.activeElement.click();
      } else if (code === 'Tab' || (!typing && event.target.tagName !== 'SELECT' && code.startsWith('Arrow'))) {
        const controls = [...overlay.querySelectorAll('button:enabled, input:enabled, select:enabled')]
          .filter(node => node.getClientRects().length);
        if (!controls.length) return;
        event.preventDefault();
        const index = controls.indexOf(document.activeElement);
        const prev = event.shiftKey || code === 'ArrowLeft' || code === 'ArrowUp';
        controls[(index + (prev ? -1 : 1) + controls.length) % controls.length].focus();
        bus.emit('ui:move');
      }
    });
    overlay.addEventListener('keyup', event => event.stopPropagation());
  }

  say(text) { this.status.textContent = text; }

  showEntry(isPrivate) {
    this.privateEntry = isPrivate;
    bus.emit(isPrivate ? 'ui:confirm' : 'ui:back');
    this.renderLobby();
    if (this.identity) this.say(t('signedIn', this.identity));
    if (isPrivate) this.focusEntry();
    else this.privateButton.focus();
  }

  focusEntry() {
    if (this.overlay.hidden || this.pending) return;
    if (this.raceId) this.resumeButton.focus();
    else if (this.roomId || this.matchmaking) this.back.focus();
    else if (this.identity) (this.privateEntry ? this.createButton : this.quickButton).focus();
    else if (this.signInButton && !this.signInButton.hidden) this.signInButton.focus();
    else if (!this.retryButton.hidden) this.retryButton.focus();
    else this.back.focus();
  }

  chooseCourse(editRoom) {
    if (this.pending || this.choosingCourse) return;
    const roomId = this.roomId;
    this.choosingCourse = true;
    this.hide();
    this.h.chooseCourse({
      action: editRoom ? 'confirmTrack' : 'create',
      summary: `${CHARACTERS[this.settings.characterIndex].name} · ${rulesLabel(this.settings)}`,
      done: map => {
        if (!this.choosingCourse || roomId !== this.roomId) return;
        this.choosingCourse = false;
        this.open();
        if (editRoom) this.roomMap.focus();
        if (!map) return;
        if (editRoom) void this.updateRoomOptions(map);
        else void this.enter('create', undefined, map);
      },
    });
  }

  async copyRoomCode(button) {
    const code = this.roomField.value;
    if (!code) return;

    let copied = false;
    const policy = document.permissionsPolicy ?? document.featurePolicy;
    if (navigator.clipboard?.writeText && policy?.allowsFeature?.('clipboard-write') !== false) {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch { /* Try copying from the selected field if the browser rejects clipboard access. */ }
    }
    if (this.roomField.value !== code || this.roomCode.hidden || this.overlay.hidden) return;

    if (!copied) {
      // The ShortGame iframe may restrict the asynchronous API. Copy the selected field in this click.
      this.roomField.focus({ preventScroll: true });
      this.roomField.select();
      try { copied = document.execCommand('copy'); } catch { /* Leave the code selected for manual copy. */ }
      if (copied) button.focus({ preventScroll: true });
    }
    this.copyStatus.hidden = false;
    this.copyStatus.textContent = t(copied ? 'copied' : 'copyManually');
  }

  get canStartRoom() {
    const room = this.current;
    return this.platform ? room?.phase === 'playing' && room.data?.staging?.phase === 'waiting' &&
      room.data.hostSeat === room.seat && room.data.racers.every(racer => !racer.abandoned && racer.name !== null) : room?.canStart === true;
  }

  waitingLabel() {
    if (this.matchmaking) return t('finding');
    const racers = this.current?.data?.staging?.phase === 'waiting'
      ? this.current.data.racers.filter(racer => racer.name !== null && !racer.abandoned).length
      : this.platform ? this.current?.connections?.length ?? 0 : this.current?.roster.length ?? 0;
    const total = this.current?.capacity ?? ONLINE_SEATS;
    if (racers >= total) return t(this.canStartRoom ? 'roomReadyHost' : 'roomReadyGuest');
    return t('privateWaiting', { racers, total });
  }

  renderLobby() {
    const waitingForMatch = this.matchmaking && (!this.raceId || !!this.lineupTimer);
    const waitingInRoom = !!this.roomId && !this.raceId && !waitingForMatch;
    const entry = !this.roomId && !waitingForMatch && !this.raceId;
    const privateEntry = entry && this.privateEntry;
    this.title.textContent = t(waitingForMatch ? 'quick' : waitingInRoom || privateEntry ? 'privateRaceRoom' : 'online');
    this.panel.dataset.lobby = waitingForMatch ? 'match' : waitingInRoom ? 'private' : privateEntry ? 'rooms' : entry ? 'menu' : 'race';
    this.roomOptions.hidden = !waitingInRoom || this.platform || !this.current?.canConfigure;
    if (!this.roomOptions.hidden) {
      this.roomOptions.disabled = !!this.pending;
      if (!this.pending) {
        this.capacity.value = this.current.capacity;
        this.roomMap.textContent = courseLabel(resolveCircuit(this.current.config.map));
        this.roomDifficulty.value = this.current.config.difficulty;
        const humans = this.current.roster.filter(racer => !racer.bot).length;
        for (const option of this.capacity.options) option.disabled = Number(option.value) < humans;
      }
    }
    this.rosterList.hidden = !waitingForMatch && !waitingInRoom;
    if (!this.rosterList.hidden) {
      this.roster.render(this.current, {
        settings: this.settings, player: this.identity, matchmaking: waitingForMatch,
        manageSeats: !this.roomOptions.hidden, pending: this.pending,
      });
    }
    this.actions.hidden = !entry || privateEntry;
    this.form.hidden = this.createButton.hidden = !privateEntry;
    this.joinField.disabled = !!this.pending;
    this.rules.hidden = waitingForMatch;
    this.roomCode.hidden = !this.roomId || !!this.raceId || this.matchmaking;
    const code = this.roomCode.hidden ? '' : displayRoomCode(this.roomId);
    if (this.roomField.value !== code) {
      this.roomField.value = code;
      this.copyStatus.textContent = '';
      this.copyStatus.hidden = true;
    }
    this.back.textContent = t(waitingForMatch ? 'cancelMatch' : this.roomId ? 'leave' : 'back');
    this.back.hidden = !!this.lineupTimer;
    this.resumeButton.hidden = !this.raceId || !!this.lineupTimer;
    this.back.disabled = !!this.pending;
    this.startButton.hidden = !waitingInRoom || (this.platform ? !this.canStartRoom : !this.current?.canConfigure);
    this.startButton.disabled = !!this.pending || !this.canStartRoom;
    for (const button of this.buttons) button.disabled = !!this.pending || !this.identity || !this.settings;
    this.privateButton.disabled = !!this.pending;
    this.retryButton.hidden = !entry || !this.accountError || !!this.checkingAccount;
    if (this.signInButton) {
      this.signInButton.hidden = !entry || !this.isGuest || !!this.checkingAccount;
      this.signInButton.disabled = !!this.pending;
    }
    const map = this.current?.config?.map ?? this.hostedMap;
    this.rules.textContent = this.settings
      ? `${CHARACTERS[this.settings.characterIndex].name} · ${rulesLabel(this.settings)}${waitingInRoom && map ? ` · ${courseLabel(resolveCircuit(map))}` : ''}`
      : t('onlineTrack');
  }

  async request(path, payload) {
    const response = await fetch(`${this.origin}/api/${path}`, {
      method: payload === undefined ? 'GET' : 'POST', credentials: 'omit', cache: 'no-store',
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${this.bridge.token}`, 'Content-Type': 'application/json' },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    }).catch(() => { throw new Error(t('connectFailed')); });
    const data = await response.json().catch(() => undefined);
    if (!response.ok || data === undefined) throw new Error(t(data?.code) ?? t('serviceUnavailable'));
    return data;
  }

  updateRoomOptions(map = this.current?.config?.map) {
    return this.updateHostedRoom('room-settings', {
      capacity: Number(this.capacity.value), map,
      difficulty: this.roomDifficulty.value,
    });
  }

  async updateHostedRoom(path, options) {
    if (this.pending || this.roomOptions.hidden || !this.current?.canConfigure) return;
    const roomId = this.roomId;
    this.pending = true;
    this.roomOptionsError.hidden = true;
    this.renderLobby();
    try {
      const snapshot = await this.request(path, { ...options, roomId });
      if (this.roomId === roomId) this.receive(snapshot);
    } catch (error) {
      this.roomOptionsError.textContent = error.message;
      this.roomOptionsError.hidden = false;
    } finally {
      this.pending = false;
      this.renderLobby();
    }
  }

  async startHostedRace() {
    if (this.pending || this.matchmaking || !this.canStartRoom) return;
    if (!this.platform) return this.updateHostedRoom('room-start', { settingsVersion: this.current.settingsVersion });
    this.pending = true;
    this.renderLobby();
    try { await this.platform.send({ startRace: true }); }
    catch (error) { this.say(error?.message || t('connectFailed')); }
    finally { this.pending = false; this.renderLobby(); }
  }

  async authenticate() {
    const player = await this.sdk.player.get().catch(() => { throw new Error(t('connectFailed')); });
    this.isGuest = player?.guest === true;
    if (player?.guest !== false || !player.id || !player.name) throw new Error(t('guestSolo'));
    if (this.platform) return player;
    if (!this.origin || !this.bridge?.token) throw new Error(t('verifiedSession'));
    const verified = await this.request('profile');
    if (verified?.id !== player.id) throw new Error(t('accountMismatch'));
    return verified;
  }

  open(settings) {
    if (settings) {
      this.settings = onlineSettings(settings);
      this.privateEntry = !!this.bridge?.room;
    }
    if (this.lineupTimer) this.hide();
    this.overlay.hidden = false;
    this.h.onOverlay?.();
    this.renderLobby();
    this.say(this.raceId ? t('onlineLive') : this.roomId ? this.waitingLabel() : this.matchmaking ? t('finding') :
      this.identity ? t('signedIn', this.identity) : t('checkingAccount'));
    this.focusEntry();
    if (!this.identity) void this.checkAccount();
  }

  async checkAccount() {
    if (this.checkingAccount) return;
    this.checkingAccount = true;
    this.accountError = this.isGuest = false;
    this.say(t('checkingAccount'));
    this.renderLobby();
    try {
      this.identity = await this.authenticate();
      if (!this.roomId && !this.matchmaking) this.say(t('signedIn', this.identity));
    } catch (error) {
      this.identity = null;
      this.accountError = !this.isGuest || !this.signInButton;
      this.say(error.message);
    } finally {
      this.checkingAccount = false;
      this.renderLobby();
      if (!this.roomId) this.focusEntry();
    }
  }

  async signIn() {
    if (this.pending) return;
    this.pending = true;
    this.renderLobby();
    try {
      await this.sdk.player.login();
      await this.checkAccount();
    } catch {
      this.say(t('guestSolo'));
    } finally {
      this.pending = false;
      this.renderLobby();
      if (!this.roomId) this.focusEntry();
    }
  }

  hide() {
    clearTimeout(this.lineupTimer);
    this.lineupTimer = null;
    this.overlay.inert = false;
    if (this.overlay.contains(document.activeElement)) document.activeElement.blur();
    this.overlay.hidden = true;
    this.h.onOverlay?.();
  }

  async enter(operation, code, map) {
    if (this.pending || !this.identity || !this.settings) return;
    this.matchmaking = operation === 'queue';
    this.pending = true;
    this.renderLobby();
    this.say(t(operation === 'queue' ? 'finding' : operation === 'create' ? 'creatingRoom' : 'joiningRoom'));
    try {
      // Only the host sends a course. Joining and Quick Match use the server's choice.
      this.hostedMap = operation === 'create' ? resolveCircuit(map) : null;
      const settings = this.hostedMap ? { ...this.settings, map: this.hostedMap } : this.settings;
      if (this.platform) {
        await this.sdk.account.call('select-race', { ...settings, matchmaking: this.matchmaking });
        const room = operation === 'queue' ? await this.platform.queue(platformQueue(settings))
          : operation === 'create' ? await this.platform.create() : await this.platform.join(platformRoomId(code));
        this.roomId ||= room.roomId;
        if (this.matchmaking) {
          try { localStorage.setItem(MATCH_ROOM_KEY, room.roomId); } catch { /* Storage is optional in the iframe. */ }
        }
      } else {
        const snapshot = await this.request(operation, { settings, code });
        this.receive(snapshot);
        this.schedulePoll();
      }
    } catch (error) {
      if (!this.roomId) this.matchmaking = false;
      this.say(error?.message || t('connectFailed'));
    } finally {
      this.pending = false;
      this.renderLobby();
      if (!this.roomId && operation === 'join') this.joinField.focus();
      else this.focusEntry();
    }
  }

  async leave(rematch = false) {
    if (this.pending) return;
    const returnToEntry = !!this.roomId && !this.raceId;
    this.pending = true;
    this.renderLobby();
    try {
      if (this.roomId) {
        if (this.platform) await this.platform.leave();
        else await this.request('leave', {});
      }
      const racing = !!this.raceId;
      this.clear();
      if (racing) this.h.leave(rematch);
      else if (returnToEntry && this.settings) this.open();
      else this.h.back?.();
    } catch (error) {
      this.say(error?.message || t('leaveFailed'));
      return;
    } finally {
      this.pending = false;
      this.renderLobby();
      if (returnToEntry) this.focusEntry();
    }
  }

  clear() {
    clearTimeout(this.poll);
    if (this.platform && this.roomId) {
      try {
        if (localStorage.getItem(MATCH_ROOM_KEY) === this.roomId) localStorage.removeItem(MATCH_ROOM_KEY);
      } catch { /* Storage is optional in the iframe. */ }
    }
    this.roomId = this.raceId = this.current = this.presentation = null;
    this.hostedMap = null;
    this.choosingCourse = false;
    this.lastAutoStart = -Infinity;
    this.roomOptionsError.hidden = true;
    this.matchmaking = false;
    this.motion.reset();
    this.outgoing = null;
    this.itemPressedAt = null;
    this.itemReleasedAt = null;
    this.driftPressedAt = null;
    this.resetPing();
    this.hide();
  }

  resetPing() {
    this.pingProbe = null;
    this.pingMs = null;
    this.lastPingSent = -Infinity;
    this.lastPingReceived = -Infinity;
  }

  get ping() {
    return this.current?.phase === 'playing' && performance.now() - this.lastPingReceived <= PING_TIMEOUT
      ? Math.round(this.pingMs) : null;
  }

  schedulePoll(startedAt) {
    const id = this.roomId;
    clearTimeout(this.poll);
    if (!id) return;
    const stepMs = this.current?.stepMs;
    const interval = this.current?.phase === 'playing' && stepMs > 0 ? stepMs : 400;
    const delay = Math.max(0, interval - (startedAt == null ? 0 : performance.now() - startedAt));
    this.poll = setTimeout(async () => {
      const requestStart = performance.now();
      try {
        const snapshot = await this.request('match');
        if (id !== this.roomId) return;
        if (!snapshot) {
          const racing = !!this.raceId;
          this.clear();
          if (racing) this.h.leave(false);
          else this.h.back?.();
          return;
        }
        this.receive(snapshot);
      } catch {
        if (id === this.roomId && this.current?.phase === 'waiting') this.say(t('reconnecting'));
      } finally {
        if (id === this.roomId) this.schedulePoll(requestStart);
      }
    }, delay);
  }

  receivePlatform(snapshot) {
    const data = snapshot?.data;
    if (!snapshot || (snapshot.phase !== 'waiting' && data?.racers?.length !== ONLINE_SEATS)) return;
    const roster = data?.racers?.flatMap((racer, seat) => racer.name === null ? [] :
      [{ seat, name: racer.name, characterIndex: racer.characterIndex, kit: racer.kit, paint: racer.paint, bot: racer.bot }]) ?? [];
    const config = data && { difficulty: data.difficulty, driveMode: data.driveMode, laps: data.laps,
      map: resolveCircuit(data.map) };
    this.receive({ ...snapshot, config, roster });
  }

  receive(snapshot) {
    if (typeof snapshot?.roomId !== 'string') return;
    if (this.current?.roomId === snapshot.roomId && snapshot.settingsVersion < this.current.settingsVersion) return;
    if (this.roomId !== snapshot.roomId || this.current?.seat !== snapshot.seat || isWaiting(this.current)) {
      this.resetPing();
    }
    if (this.roomId !== snapshot.roomId || this.current?.seat !== snapshot.seat || isWaiting(this.current)) {
      this.motion.reset();
      this.outgoing = null;
    }
    if (this.roomId !== snapshot.roomId) {
      this.seq = 0;
      this.lastAutoStart = -Infinity;
      if (this.platform) {
        try {
          this.matchmaking ||= localStorage.getItem(MATCH_ROOM_KEY) === snapshot.roomId;
          if (this.matchmaking) localStorage.setItem(MATCH_ROOM_KEY, snapshot.roomId);
        }
        catch { /* Storage is optional in the iframe. */ }
      }
    }
    if (typeof snapshot.private === 'boolean') this.matchmaking = !snapshot.private;
    this.roomId = snapshot.roomId;
    this.seq = Math.max(this.seq, snapshot.ack ?? 0, snapshot.data?.racers?.[snapshot.seat]?.inputAck ?? 0);
    this.lastReceived = performance.now();
    if (this.current?.roomId === snapshot.roomId && snapshot.frame < this.current.frame && snapshot.phase !== 'waiting') return;
    if (snapshot.data?.series) {
      this.matchmaking = true;
      if (snapshot.data.map !== this.current?.data?.map) {
        // Map switches reset the race clock, never blend poses across tracks.
        this.motion.reset();
        this.outgoing = null;
        this.itemPressedAt = this.itemReleasedAt = this.driftPressedAt = null;
        this.resetPing();
      }
    }
    this.current = snapshot;
    const probe = this.pingProbe;
    if (probe && snapshot.data?.racers?.[snapshot.seat]?.ping === probe.id) {
      const elapsed = this.lastReceived - probe.sentAt;
      this.pingProbe = null;
      if (!document.hidden && elapsed <= PING_TIMEOUT) {
        this.pingMs = this.lastReceived - this.lastPingReceived > PING_TIMEOUT
          ? elapsed : mix(this.pingMs, elapsed, 0.35);
        this.lastPingReceived = this.lastReceived;
      }
    }
    const member = snapshot.roster.find(racer => racer.seat === snapshot.seat);
    if (member && (!this.platform || snapshot.phase !== 'waiting')) {
      this.settings = onlineSettings({ ...snapshot.config, characterIndex: member.characterIndex, kit: member.kit, paint: member.paint });
    }
    if (!snapshot.data?.staging) this.motion.receive(snapshot.data, this.lastReceived, snapshot.seat);
    if (isWaiting(snapshot) && this.booted) {
      const alreadyOpen = !this.overlay.hidden;
      if (this.platform && (this.raceId || !alreadyOpen)) {
        this.raceId = null;
        this.h.lobby?.();
      }
      if (!alreadyOpen && !this.choosingCourse) this.open();
      this.renderLobby();
      const label = this.waitingLabel();
      if (this.status.textContent !== label) this.say(label);
      if (this.platform && this.matchmaking && this.canStartRoom && this.lastReceived - this.lastAutoStart >= ROOM_CONTROL_RETRY_MS) {
        this.lastAutoStart = this.lastReceived;
        void this.platform.send({ startRace: true }).catch(() => {});
      }
    } else {
      this.begin();
    }
  }

  async ready() {
    this.booted = true;
    if (this.platform) {
      if (this.current) this.receive(this.current);
      return;
    }
    if (!this.bridge?.token) return;
    try {
      this.identity = await this.authenticate();
      const snapshot = await this.request('match');
      if (snapshot) {
        if (snapshot.phase === 'waiting') this.h.lobby?.();
        this.receive(snapshot);
        this.schedulePoll();
      }
    } catch { /* The account and current status are checked again when the lobby opens. */ }
  }

  begin() {
    if (!this.booted || !this.current?.data || isWaiting(this.current)) return;
    const { data } = this.current;
    const stage = data.staging?.phase;
    const interlude = stage === 'draw' || stage === 'break';
    const presentation = data.series ? data.map + (interlude ? ':' + stage : '') : 'race';
    if (this.raceId === this.roomId && this.presentation === presentation) return;
    this.raceId = this.roomId;
    this.presentation = presentation;
    if (interlude) {
      this.hide();
      this.h.showSeries(this.current, () => (this.current?.data?.staging?.ms ?? 0) +
        Math.min(150, performance.now() - this.lastReceived));
      return;
    }
    this.itemVisuals ??= import('./items.js').then(module => {
      this.buildItemVisual = module.buildItemVisual;
    }).catch(() => { /* The race remains playable if item visuals fail to load. */ });
    const launch = () => { this.hide(); this.h.start(this.current); };
    if (this.matchmaking && !data.series && !this.overlay.hidden && stage === 'loading') {
      this.lineupTimer = setTimeout(launch, LINEUP_FLASH_MS);
      this.overlay.inert = true;
      this.renderLobby();
      this.say(t('racersReady'));
    } else launch();
  }

  async waitUntilLoaded(roomId, map) {
    let lastReady = -Infinity;
    while (this.raceId === roomId && this.current?.roomId === roomId && this.current.data?.map === map) {
      const { data, seat } = this.current;
      if (!data?.staging) return true;
      if (!data.staging.ready[seat] && performance.now() - lastReady >= ROOM_CONTROL_RETRY_MS) {
        lastReady = performance.now();
        const action = { readyForRace: true };
        const send = this.platform ? this.platform.send(action) : this.request('input', { roomId, input: action });
        void send.catch(() => {});
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return false;
  }

  send(raw) {
    if (this.current?.phase !== 'playing' || this.current.data?.staging) return;
    const now = performance.now();
    const active = (this.overlay.hidden || !!this.lineupTimer) && !document.hidden;
    const itemReady = active && canUseItem(this.current.data, this.current.seat);
    const next = active ? { f: raw.throttle, b: raw.brake, s: raw.steer, d: raw.drift,
      h: itemReady && !!raw.itemHeld, l: !!raw.lookBack } : NEUTRAL;
    this.motion.recordControls(next, now);
    const canDrift = active && this.current.data?.elapsed > 0;
    if (canDrift && raw.driftPressed) this.driftPressedAt = now;
    else if (!canDrift || this.driftPressedAt !== null && now - this.driftPressedAt > CONTROL_EDGE_MAX_AGE) this.driftPressedAt = null;
    if (itemReady && raw.item) this.itemPressedAt = now;
    else if (!itemReady || (this.itemPressedAt !== null && now - this.itemPressedAt > CONTROL_EDGE_MAX_AGE)) this.itemPressedAt = null;
    if (itemReady && raw.itemReleased) this.itemReleasedAt = now;
    else if (!itemReady || (this.itemReleasedAt !== null && now - this.itemReleasedAt > CONTROL_EDGE_MAX_AGE)) this.itemReleasedAt = null;
    if (this.sending) return;
    const itemPressed = this.itemPressedAt !== null;
    const itemReleased = this.itemReleasedAt !== null;
    const driftPressed = this.driftPressedAt !== null;
    const prior = this.outgoing;
    const changed = !prior || next.f !== prior.f || next.b !== prior.b || next.d !== prior.d ||
      next.h !== prior.h || next.l !== prior.l || Math.abs(next.s - prior.s) > 0.08;
    if (!changed && !itemPressed && !itemReleased && !driftPressed && now - this.lastSent < HOLD_INTERVAL) return;
    const sequence = ++this.seq;
    const action = { ...next, i: itemPressed, r: itemReleased, p: driftPressed, q: sequence };
    let probe;
    // Measure the race server's echo through an existing controls packet.
    if (active && now - this.lastPingSent >= PING_INTERVAL &&
        (!this.pingProbe || now - this.pingProbe.sentAt > PING_TIMEOUT)) {
      probe = { id: ++this.pingSequence, sentAt: now };
      this.pingProbe = probe;
      this.lastPingSent = now;
      action.ping = probe.id;
    }
    this.itemPressedAt = this.itemReleasedAt = this.driftPressedAt = null;
    this.lastSent = now;
    this.outgoing = action;
    const id = this.roomId;
    this.sending = true;
    this.motion.recordSent(sequence, now);
    const sent = this.platform ? this.platform.send(action)
      : this.request('input', { roomId: id, input: { ...action, seq: sequence } });
    void sent
      .catch(() => {
        if (probe && this.pingProbe === probe) this.pingProbe = null;
        // A lost item press must not fire after recovery.
      })
      .finally(() => { this.sending = false; });
  }

  syncBananas(world, data) {
    const bananas = data.bananas;
    if (!this.buildItemVisual || (!bananas?.length && !world.onlineBananas)) return;
    if (world.onlineBananaState === bananas && !world.track.bridgeHeight) return;
    world.onlineBananaState = bananas;
    const current = world.onlineBananas ??= new Map();
    const visible = new Set();
    for (const banana of bananas ?? []) {
      visible.add(banana.id);
      if (current.has(banana.id)) {
        if (world.track.onBridge?.(banana.at/data.length)) {
          current.get(banana.id).position.copy(trackItemPosition(world.track, data.length, banana.at, banana.lat));
        }
        continue;
      }
      const model = this.buildItemVisual('banana');
      model.name = 'onlineBanana';
      model.position.copy(trackItemPosition(world.track, data.length, banana.at, banana.lat));
      model.rotation.y = banana.id * 1.7;
      world.scene.add(model);
      current.set(banana.id, model);
    }
    for (const [id, model] of current) {
      if (visible.has(id)) continue;
      model.removeFromParent();
      current.delete(id);
    }
  }

  syncShells(world, data, sample, visualTime) {
    if (!this.buildItemVisual || (!data.shells?.length && !world.onlineShells)) return;
    const models = world.onlineShells ??= new Map();
    const shells = data.shells ?? [];
    for (const shell of shells) {
      let model = models.get(shell.id);
      if (!model) {
        model = this.buildItemVisual(shell.type);
        model.name = 'onlineShell';
        models.set(shell.id, model);
        world.scene.add(model);
      }
      const from = sample?.from.shells?.find(item => item.id === shell.id) ?? shell;
      const to = sample?.to.shells?.find(item => item.id === shell.id) ?? shell;
      const extra = from !== to && from.bounces === to.bounces ? sample?.extra ?? 0 : 0;
      const blend = (sample?.alpha ?? 1) + extra;
      const offset = (wrap((to.at - from.at) / data.length + 0.5) - 0.5) * data.length;
      model.position.copy(trackItemPosition(world.track, data.length, from.at + offset * blend, mix(from.lat, to.lat, blend)));
      model.position.y += 0.05;
      model.rotation.y = visualTime * 16 + shell.id;
    }
    for (const [id, model] of models) {
      if (shells.some(shell => shell.id === id)) continue;
      model.removeFromParent();
      models.delete(id);
    }
  }

  playItemAndContactEvents(world, data, presentedRacers, localSeat) {
    const prior = world.onlineEventRacers ??= [];
    const bumpCounts = world.onlineBumpCounts ??= [];
    for (const [seat, kart] of world.karts.entries()) {
      const live = data.racers[seat];
      const racer = presentedRacers[seat];
      const before = prior[seat];
      prior[seat] = racer;
      const contact = live.bumpWith === localSeat ? live : racer;
      if (contact.bumpCount > (bumpCounts[seat] ?? contact.bumpCount)) {
        const impact = contact.bumpImpact;
        const position = Number.isFinite(contact.bumpAt) && Number.isFinite(contact.bumpLat)
          ? trackItemPosition(world.track, data.length, contact.bumpAt, contact.bumpLat) : null;
        if (position) position.y += 0.6 + (contact.bumpHeight ?? 0);
        bus.emit('kart:bump', { a: kart, b: world.karts[contact.bumpWith], position, intensity: Math.min(1, impact / 20), impactSpeed: impact });
      }
      bumpCounts[seat] = Math.max(bumpCounts[seat] ?? 0, contact.bumpCount ?? 0);
      if (racer === before) continue;
      if (racer.drawUntil > 0 && racer.pickupCount !== before?.pickupCount) {
        bus.emit('item:roulette', { kart, slot: racer.pickupSlot });
      }
      if (!before) continue;
      if (racer.coinPickups > before.coinPickups) {
        const position = world.coins?.positions[racer.lastCoinId]
          ?? world.coins?.landings?.get(racer.lastCoinId)?.position ?? kart.position;
        bus.emit('coin:pickup', { kart, position, amount: racer.coinPickups - before.coinPickups });
      }
      if (racer.coinLosses > before.coinLosses) {
        bus.emit('coin:loss', { kart, position: kart.position, amount: racer.coinLosses - before.coinLosses });
      }
      if (racer.shieldBlocks > before.shieldBlocks) bus.emit('shield:block', { kart, position: kart.position });
      if (racer.awardCount > (before.awardCount ?? 0)) {
        bus.emit('item:got', { kart, slot: racer.pickupSlot, item: racer.awardItem });
      }
      if (racer.itemUseCount > (before.itemUseCount ?? 0)) bus.emit('item:use', { kart, item: racer.itemUsed });
      if (racer.itemBlockCount > (before.itemBlockCount ?? 0)) {
        const position = trackItemPosition(world.track, data.length, racer.blockAt, racer.blockLat);
        position.y += ITEM_TRAIL_HEIGHT;
        bus.emit('item:block', { kart, position });
      }
      if (racer.hitCount > (before.hitCount ?? 0)) {
        const item = racer.hitItem ?? 'banana';
        bus.emit('kart:hit', { kart, kind: hitKind(item) });
        bus.emit('item:hit', { kart, item, by: world.karts[racer.hitBy] });
      }
      if (racer.crossingHits > (before.crossingHits ?? 0)) kart.crossingImpact(racer.crossingSpeed);
      if (racer.wallCount > (before.wallCount ?? 0)) {
        const impact = racer.wallImpact;
        bus.emit('kart:wallBump', { kart, intensity: Math.min(1, impact / 25), impactSpeed: impact });
      }
    }
  }

  apply(world, dt, localThrottle = 0) {
    const { data, seat: localSeat, phase } = this.current;
    const countdown = phase === 'playing' && data.elapsed <= 0;
    const launchInput = (this.overlay.hidden || this.lineupTimer) && !document.hidden ? localThrottle : 0;
    const renderAt = performance.now();
    const visualTime = renderAt / 1000;
    const sample = data.done ? null : this.motion.sampleRemote(renderAt);
    const displayState = sample?.state ?? data;
    const localAge = countdown ? 0 : ((sample?.localClock ?? data.clock) - data.clock) / 1000;
    world.track.elapsedMs = Math.max(0, data.elapsed + localAge * 1000);
    world.track.stage = data.stage ?? 1;
    const ownPose = data.done ? data.racers[localSeat] : this.motion.localPose(localSeat, renderAt, dt);
    const presentedRacers = world.onlinePresentedRacers ??= [];
    for (const [seat, kart] of world.karts.entries()) {
      const now = data.racers[seat];
      kart.onlineName = now.name;
      const local = seat === localSeat;
      const remote = !local && sample ? this.motion.remotePose(seat, sample, dt, localSeat) : null;
      const pair = remote?.sample;
      const state = pair?.state ?? data;
      const presented = state.racers[seat];
      presentedRacers[seat] = presented;
      const timerAge = local ? localAge : state.elapsed <= 0 ? 0 : ((pair?.clock ?? data.clock) - state.clock) / 1000;
      const pose = local ? ownPose ?? now : remote?.pose ?? now;
      const from = pair?.from.racers[seat] ?? pose;
      const to = pair?.to.racers[seat] ?? pose;
      const poseAlpha = pair?.alpha ?? 1;
      const distance = pose.at;
      const lateral = pose.lat;
      const t = wrap(distance / data.length);
      const point = world.track.getPointAt(t,lateral), tangent = world.track.getTangentAt(t,lateral);
      point.x -= tangent.z * lateral / Math.hypot(tangent.x, tangent.z);
      point.z += tangent.x * lateral / Math.hypot(tangent.x, tangent.z);
      const ground = world.track.getSurfaceInfo(point, t);
      const angle = pose.angle;
      const height = pose.airHeight ?? 0;
      kart.position.set(point.x, Math.max(ground.height, ground.baseHeight + height), point.z);
      kart.heading = Math.atan2(tangent.x, tangent.z) - angle;
      kart.speed = mix(from.speed, to.speed, poseAlpha);
      // Drift and grip recovery can leave the nose and the direction of
      // travel apart. Preserve the same velocity the chase view sees offline.
      const slip = local ? pose.slip ?? 0 : mix(from.slip ?? 0, to.slip ?? 0, poseAlpha);
      kart.velocity.copy(kart.forward).multiplyScalar(kart.speed).addScaledVector(kart.right, slip);
      kart.velocity.y = pose.airVy ?? 0;
      kart.groundHeight = ground.height;
      kart.groundNormal.copy(ground.normal);
      const previousAirTime = kart.airTime;
      kart.airborne = kart.position.y > ground.height + 0.005;
      kart.airTime = kart.airborne ? previousAirTime + dt : 0;
      const trickTime = local ? ownPose?.trickTime : presented.trickTime;
      kart._trick = kart.airborne && trickTime != null;
      kart._trickTime = kart._trick ? Math.max(0, trickTime + (local ? 0 : timerAge)) : 0;
      kart.surface = ground.surface;
      kart.trackT = t;
      kart.lateral = ground.lateral;
      const previousLevel = kart.driftLevel;
      const previousDrift = kart.drifting;
      const steer = mix(from.steer, to.steer, poseAlpha);
      kart.steerSmoothed = steer;
      kart.drifting = !!presented.drift;
      kart.driftDir = presented.drift || kart.driftDir;
      kart.driftCharge = from.drift === to.drift && to.drift === presented.drift
        ? mix(from.charge, to.charge, poseAlpha) : presented.charge;
      kart.driftLevel = presented.level;
      const hop = Math.min(HOP_DURATION, timerAt(presented.hop, timerAge));
      kart.hopY = hopHeight(hop);
      kart.hopping = hop > 0;
      kart.boostTimer = timerAt(presented.boost, timerAge);
      kart.boostStrength = presented.boostStrength ?? 1;
      kart.boostSource = presented.boostKind;
      kart.coins = presented.coins ?? 0;
      kart.shieldTimer = timerAt(presented.shieldTimer, timerAge);
      kart.magnetTimer = timerAt(presented.magnetTimer, timerAge);
      kart.steeringAssist = presented.assist;
      kart.item = itemKind(presented.item);
      kart.itemCount = kart.item ? 1 : 0;
      kart.reserveItem = itemKind(presented.reserveItem);
      kart.reserveItemCount = kart.reserveItem ? 1 : 0;
      kart.spinDuration = presented.spinDuration ?? 0;
      kart.spinTimer = Math.min(kart.spinDuration, timerAt(presented.spin, timerAge));
      kart.stallTimer = presented.stall ? kart.spinTimer : 0;
      kart.hitKind = kart.spinTimer > 0 ? (presented.stall ? 'stall' : hitKind(presented.hitItem)) : null;
      kart.invulnTimer = timerAt(presented.invuln, timerAge);
      kart.respawnTimer = timerAt(presented.respawn, timerAge);
      kart.controlsLocked = data.elapsed <= 0;
      kart.launchThrottle = countdown ? (local ? launchInput : presented.input?.f ?? 0) : 0;
      kart.time = visualTime;
      kart.raceProgress = Math.max(0, now.at) / data.length;
      kart.lap = now.lap;
      kart.finished = now.finish !== null;
      kart.finishTime = kart.finished ? now.finish / 1000 : null;
      if (kart.drifting && !previousDrift) bus.emit('kart:driftStart', { kart, dir: kart.driftDir });
      if (presented.level > previousLevel) bus.emit('kart:driftLevel', { kart, level: presented.level });
      const count = world.boostCounts[seat];
      const boosted = count !== undefined && presented.boostCount > count;
      if (!kart.drifting && previousDrift) bus.emit('kart:driftEnd', { kart, level: previousLevel, fired: boosted && presented.boostKind === 'miniTurbo' });
      if (boosted) {
        if (presented.boostKind === 'miniTurbo') bus.emit('kart:miniTurbo', { kart, level: previousLevel || 1 });
        bus.emit('kart:boost', { kart, source: presented.boostKind, seconds: kart.boostTimer, strength: kart.boostStrength });
      }
      world.boostCounts[seat] = presented.boostCount;
      const priorFlight = world.flightSnapshots[seat];
      if (priorFlight && presented !== priorFlight) {
        if (presented.jumpCount > priorFlight.jumpCount) bus.emit('kart:jump', { kart, glide: !!world.track.itemLift?.(t) });
        if (presented.landCount > priorFlight.landCount) {
          const impact = presented.landImpact;
          kart._landSquashVel = -Math.min(3.5, impact * 0.12);
          bus.emit('kart:land', { kart, impact, airTime: previousAirTime, glide: !!kart.flightPose || !!world.track.itemLift?.(priorFlight.at % data.length / data.length) });
        }
      }
      world.flightSnapshots[seat] = presented;
      kart._animate(dt, steer, mix(from.throttle, to.throttle, poseAlpha), mix(from.bodyYaw ?? 0, to.bodyYaw ?? 0, poseAlpha), angle);
      const held = TRAILABLE_ITEMS.includes(presented.trailingItem) ? presented.trailingItem : null;
      if (held) {
        const trail = trackItemPosition(world.track, data.length, distance - Math.cos(angle) * ITEM_TRAIL_DISTANCE,
          lateral - Math.sin(angle) * ITEM_TRAIL_DISTANCE);
        trail.y += ITEM_TRAIL_HEIGHT + kart.hopY + (world.track.itemLift?.(t) ? 0 : kart.position.y - ground.height);
        world.items?.syncTrailingItem(kart, held, trail);
      } else if (kart.trailingItem) world.items?.syncTrailingItem(kart, null);
    }
    this.syncBananas(world, displayState);
    this.syncShells(world, displayState, sample, visualTime);
    this.playItemAndContactEvents(world, data, presentedRacers, localSeat);
    world.items?.syncOnlineRoulette(world.karts[localSeat], data.racers[localSeat], data.elapsed + localAge * 1000);
    world.race.raceTime = Math.max(0, data.elapsed / 1000 + localAge);
    world.race.onlineElapsed = data.elapsed / 1000;
    world.race.finishDeadline = data.finishDeadline == null ? null : data.finishDeadline / 1000;
    world.race.phase = data.done || phase === 'ended' ? 'done' : data.elapsed > 0 ? 'racing' : 'countdown';
    const standings = world.race.standings;
    standings.sort((a, b) => Number(data.racers[a.index].abandoned) - Number(data.racers[b.index].abandoned) ||
      (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity) || b.raceProgress - a.raceProgress || a.index - b.index);
    standings.forEach((kart, place) => { kart.place = place + 1; });
    world.race.presentOnlineRace(data.racers[localSeat], dt);
    world.items?.update(dt, visualTime, data, world.karts[localSeat]);
  }
}
