// RaceManager: grid, countdown, laps (with checkpoint guard), standings, finish, wrong-way detection.
import { bus } from './events.js';
import { RACE } from './config.js';
import { RACE_RULES } from './race-rules.js';

const goAt = RACE_RULES.countdownMs / 1000;
const countdownMarks = [goAt - 3, goAt - 2, goAt - 1, goAt];

export class RaceManager {
  /**
   * @param {object} o
   * @param {object} o.track
   * @param {Array} o.karts   - karts in grid order is NOT required; use placeOnGrid(slotOrder)
   * @param {object} o.player - player kart (may be null for attract mode)
   * @param {number} o.laps
   * @param {boolean} o.silent - no bus events (attract mode)
   */
  constructor({ track, karts, player = null, laps = RACE.laps, silent = false }) {
    this.track = track;
    this.karts = karts;
    this.player = player;
    this.laps = Math.max(1, laps | 0);
    this.silent = silent;
    this.phase = 'grid';           // 'grid' | 'countdown' | 'racing' | 'done'
    this.countdownTime = 0;
    this.countdownValue = null;    // 3,2,1,'GO' for HUD
    this.raceTime = 0;
    this.standings = karts.slice();
    this.playerFinished = false;
    this.ended = false;
    this.finishDeadline = null;
    this.onlineElapsed = null;
    this.results = null;
    this.wrongWay = false;
    this._wrongTimer = 0;
    this._rightTimer = 0;
    this._cdIndex = 0;
    this._finishCount = 0;
    for (const k of karts) this._initKart(k);
  }

  _emit(name, data) { if (!this.silent) bus.emit(name, data); }

  _initKart(k) {
    k.lap = 1;
    k.finished = false;
    k.finishTime = null;
    k.place = 1;
    k._lapCount = 0;          // number of times crossed the line going forward (0 = still behind the line)
    k._checkpoint = false;
    k._prevT = null;
    k._lapStart = 0;
    k.lapTimes = [];
    k.raceProgress = 0;
  }

  /** Put karts on grid slots. order[i] = kart that goes into startPositions[i]. */
  placeOnGrid(order = this.karts) {
    const sp = this.track && this.track.startPositions;
    order.forEach((k, i) => {
      const slot = sp && sp[i % sp.length];
      if (!slot) return;
      try {
        if (typeof k.reset === 'function') k.reset(slot.position.clone(), slot.heading);
        else { k.position.copy(slot.position); k.heading = slot.heading; }
      } catch (e) { console.warn('[race] reset failed', e); }
      try { k.trackT = this.track.getSurfaceInfo(k.position).t; } catch (e) { k.trackT = this._tOf(k); }
      k._prevT = k.trackT;
      // a grid slot already past the line counts as being on lap 1
      k._lapCount = k.trackT < 0.5 ? 1 : 0;
      k.controlsLocked = true;
    });
    this._updateProgress();
    this._sortPlaces();
  }

  _tOf(k) {
    if (typeof k.trackT === 'number' && isFinite(k.trackT)) return k.trackT;
    try { return this.track.getSurfaceInfo(k.position).t; } catch (e) { return 0; }
  }

  startCountdown() {
    this.phase = 'countdown';
    this.countdownTime = 0;
    this._cdIndex = 0;
    for (const k of this.karts) k.controlsLocked = true;
  }

  /** Attract mode: skip countdown entirely. */
  startImmediately() {
    this.phase = 'racing';
    for (const k of this.karts) k.controlsLocked = false;
  }

  get finishTimeRemaining() {
    return this.phase === 'racing' && this.finishDeadline !== null
      ? Math.min(RACE_RULES.finishWindowMs / 1000, Math.max(0, this.finishDeadline - (this.onlineElapsed ?? this.raceTime))) : null;
  }

  update(dt) {
    if (this.phase === 'countdown') {
      this.countdownTime += dt;
      // lead-in 0.5 s, then 3, 2, 1 at 1 s intervals, then GO
      while (this._cdIndex < countdownMarks.length && this.countdownTime >= countdownMarks[this._cdIndex]) {
        const i = this._cdIndex++;
        if (i < 3) { this.countdownValue = 3 - i; this._emit('race:countdown', { n: 3 - i }); }
        else {
          this.countdownValue = 'GO';
          this.phase = 'racing';
          this.raceTime = 0;
          for (const k of this.karts) { k.controlsLocked = false; k._lapStart = 0; }
          this._emit('race:go', {});
        }
      }
      this._updateProgress();
      this._sortPlaces();
      return;
    }
    if (this.phase === 'done') return;
    if (this.phase !== 'racing') { this._updateProgress(); this._sortPlaces(); return; }

    const previousTime = this.raceTime;
    this.raceTime = Math.min(previousTime + dt, this.finishDeadline ?? Infinity);
    for (const k of this.karts) if (!k.finished) this._updateLaps(k, previousTime);
    this._updateProgress();
    this._sortPlaces();
    this._updateRaceFeedback(dt);

    if (this.player && (this.finishTimeRemaining === 0 || this._finishCount === this.karts.length)) this._end();
  }

  // The room owns lap and finish state. The same race feedback consumes its transitions.
  presentOnlineRace(racer, dt) {
    const previous = this._onlineRacer;
    this._onlineRacer = racer;
    this.playerFinished = this.player.finished;
    if (previous && racer !== previous) {
      if (racer.lap > previous.lap) this._emitLap(this.player, (racer.lapStarted - previous.lapStarted) / 1000);
      if (racer.finish !== null && previous.finish === null) this._emitFinish(this.player);
    }
    this._updateRaceFeedback(dt);
  }

  _updateRaceFeedback(dt) {
    if (this.player && !this.player.finished && this.phase === 'racing') this._updateWrongWay(dt);
    else if (this.wrongWay) this._setWrongWay(false);
  }

  _emitLap(kart, lapTime) {
    this._emit('race:lap', { kart, lap: kart.lap, lapTime });
    if (kart === this.player && kart.lap === this.laps && this.laps > 1) this._emit('race:finalLap', {});
  }

  _emitFinish(kart) {
    this._emit('race:finish', { kart, place: kart.place, time: kart.finishTime });
  }

  _updateLaps(k, previousTime) {
    const t = this._tOf(k);
    const prev = k._prevT == null ? t : k._prevT;
    k._prevT = t;
    if (t > 0.4 && t < 0.62) k._checkpoint = true;
    const d = t - prev;
    if (d < -0.5) {
      // crossed the line going forward
      if (k._lapCount === 0 || k._checkpoint) {
        k._lapCount++;
        k._checkpoint = false;
        if (k._lapCount >= 2) {
          const crossedAt = this.raceTime - (this.raceTime - previousTime) * t / Math.max(1e-8, 1 + d);
          const lapTime = crossedAt - k._lapStart;
          k.lapTimes.push(lapTime);
          k._lapStart = crossedAt;
          if (k._lapCount > this.laps) { this._finish(k, crossedAt); return; }
          k.lap = k._lapCount;
          this._emitLap(k, lapTime);
        }
      }
    } else if (d > 0.5) {
      // crossed the line going backwards: undo
      if (!k.finished) {
        k._lapCount--;
        k._checkpoint = true;
      }
    }
    if (!k.finished) k.lap = Math.max(1, Math.min(this.laps, k._lapCount));
  }

  _finish(k, crossedAt = this.raceTime) {
    if (k.finished || this.ended || this.finishDeadline !== null && crossedAt > this.finishDeadline) return;
    k.finished = true;
    k.finishTime = crossedAt;
    k.lap = this.laps;
    this._finishCount++;
    if (this.player) this.finishDeadline = Math.min(this.finishDeadline ?? Infinity, crossedAt + RACE_RULES.finishWindowMs / 1000);
    if (k === this.player) {
      this.playerFinished = true;
      this._setWrongWay(false);
    }
    this._sortPlaces();
    this._emitFinish(k);
  }

  _updateProgress() {
    for (const k of this.karts) {
      if (k.finished) { k.raceProgress = this.laps + 1; continue; }
      const t = this._tOf(k);
      // behind the line on the grid -> t close to 1, lapCount 0 -> progress just below 1
      k.raceProgress = k._lapCount + t;
    }
  }

  _sortPlaces() {
    const s = this.standings;
    s.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.raceProgress - a.raceProgress;
    });
    for (let i = 0; i < s.length; i++) s[i].place = i + 1;
  }

  _updateWrongWay(dt) {
    const k = this.player;
    if (!this.track || typeof this.track.getTangentAt !== 'function') return;
    let tan;
    try { tan = this.track.getTangentAt(this._tOf(k)); } catch (e) { return; }
    if (!tan) return;
    const tl = Math.hypot(tan.x, tan.z) || 1;
    const dot = (Math.sin(k.heading || 0) * tan.x + Math.cos(k.heading || 0) * tan.z) / tl;
    // moving backwards along the track also counts (e.g. reversing wrong way)
    const vx = k.velocity ? k.velocity.x : 0, vz = k.velocity ? k.velocity.z : 0;
    const vdot = (vx * tan.x + vz * tan.z) / tl;
    const moving = Math.abs(k.speed || 0) > 3;
    const wrong = moving && dot < -0.25 && vdot < -2;
    if (wrong) { this._wrongTimer += dt; this._rightTimer = 0; }
    else { this._rightTimer += dt; this._wrongTimer = 0; }
    if (!this.wrongWay && this._wrongTimer > 1) this._setWrongWay(true);
    else if (this.wrongWay && this._rightTimer > 0.4) this._setWrongWay(false);
  }

  _setWrongWay(v) {
    if (this.wrongWay === v) return;
    this.wrongWay = v;
    this._emit('race:wrongWay', { active: v });
  }

  _end() {
    this.ended = true;
    this.phase = 'done';
    this._setWrongWay(false);
    for (const kart of this.karts) if (!kart.finished) kart.controlsLocked = true;
    this.results = this.computeResults();
    this._emit('race:end', { results: this.results });
  }

  /** Keep the progress order for racers who did not finish. Only finishers have a time. */
  computeResults() {
    this._sortPlaces();
    return this.standings.map((kart, i) => ({
      place: i + 1,
      kart,
      character: kart.character,
      name: kart.onlineName ?? kart.character?.name ?? `Racer ${i + 1}`,
      isPlayer: !!kart.isPlayer,
      time: kart.finishTime,
      dnf: !kart.finished,
      bestLap: kart.lapTimes.length ? Math.min(...kart.lapTimes) : null,
    }));
  }

  /** Debug: jump a kart to just before the finish of its current / final lap. */
  debugSetLap(k, lapCount) {
    k._lapCount = lapCount;
    k._checkpoint = true;
    k.lap = Math.max(1, Math.min(this.laps, lapCount));
  }

  dispose() {
    this.karts = [];
    this.standings = [];
    this.player = null;
  }
}

export function formatTime(t) {
  if (t == null || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  const ss = Math.floor(s);
  const cs = Math.floor((s - ss) * 100);
  return `${m}:${String(ss).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
