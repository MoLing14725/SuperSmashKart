// Arcade kart physics: heading + forward speed with lateral grip, hop-drift with 3-level mini-turbos,
// boosts, jump ramps, walls, slopes, hits, star/shrink, start-line rocket boost and Lakitu-style respawn.
import * as THREE from 'three';
import { PHYSICS } from './config.js';
import { bus } from './events.js';
import { InputController } from './input.js';
import { differentSection } from './overpass.js';
import { flightPose } from './flight-pose.js';
import { hitPose } from './hit-pose.js';
import {
  RACE_RULES, bankDriving, bankYaw, coinSpeedFactor, courseMotion, leapAngle, leapSpeed, eventSpeed, sidePush, forkLimits, rocketStart, kartTuning, roadTopSpeed, drivingSpeed, steeringRate, canStartDrift,
  driftChargeFor, driftLevelFor, driftBlendFor, driftTopSpeed, driftYawFor, driftGripFor, driftPushFor,
  assistStrength, islandAvoid, wallParallelKeep, kartContactAllowed, kartImpactImpulse, kartHullContact, kartDriftYaw, jumpVelocity,
} from './race-rules.js';

const TAU = Math.PI * 2;
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const fin = (v) => Number.isFinite(v);

// ---- Tuning (driving feel) -------------------------------------------------------------
const NORMAL_GRIP = 13;               // lateral velocity decay rate (1/s)
const DRIFT_GRIP = 2.6;               // low grip while drifting => outward slide
const AIR_GRIP = 0.4;
const SPEED_KEEP_IN_TURN = 0.85;      // fraction of speed magnitude preserved when grip kills lateral slip
const DRIFT_TURN_BASE = 0.62;         // drift yaw = dir * (base + span * steer*dir) * turnRate
const DRIFT_TURN_SPAN = 0.5;
const DRIFT_TURN_MUL = 1.08;
const DRIFT_PENDING_WINDOW = 0.28;    // after hop landing, time to pick a direction while drift held
const STAR_SPEED_BONUS = 7;
const SLOPE_GRAVITY_FACTOR = 0.35;
const SHRINK_SCALE = 0.6;
const SHRINK_SPEED_FACTOR = 0.74;
const RESPAWN_INVULN = 2.2;
const RESPAWN_HANG = 0.7;

const _n = new THREE.Vector3();
const _steeringProbe = new THREE.Vector3();

function neutralInput() {
  return { throttle: 0, brake: 0, steer: 0, drift: false, item: false, lookBack: false };
}

export class Kart {
  constructor({ scene = null, track = null, character = null, isPlayer = false, index = 0, model = null, smartSteering = false } = {}) {
    this.scene = scene;
    this.track = track;
    this.character = character || { id: 'racer', name: 'Racer', stats: {} };
    this.isPlayer = !!isPlayer;
    this.smartSteering = this.isPlayer && smartSteering;
    this.index = index | 0;
    // Scene graph: object3D (position + heading) > tiltGroup (surface pitch/roll) > bodyGroup (hop/spin/drift/squash) > model.root
    this.object3D = new THREE.Group();
    this.object3D.name = `kart-${this.index}`;
    this.object3D.userData.kart = this;
    this.tiltGroup = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.object3D.add(this.tiltGroup);
    this.tiltGroup.add(this.bodyGroup);
    this.mountModel(model);
    scene?.add?.(this.object3D);

    this.position = this.object3D.position;
    this.velocity = new THREE.Vector3();
    this._forward = new THREE.Vector3(0, 0, 1);
    this._right = new THREE.Vector3(-1, 0, 0);
    this.groundNormal = new THREE.Vector3(0, 1, 0);

    this.input = neutralInput();
    this.maxSpeedScale = 1;       // multiplier used by AI rubber-banding / difficulty
    this.time = 0;

    // race fields (maintained by RaceManager)
    this.lap = 0;
    this.place = this.index + 1;
    this.finished = false;
    this.finishTime = null;
    this.raceProgress = 0;
    this.controlsLocked = false;

    this._resetState();

    this._countdown = { oneAt: -1, holdStart: -1 };
    this._unsubs = [
      bus.on('race:countdown', (d) => this._onCountdown(d)),
      bus.on('race:go', () => this._onGo()),
    ];
  }

  // Replace only the visual assembly and tuning. The AI, velocity, track
  // progress and suspension pivots belong to the same kart throughout.
  mountModel(model, preview = false) {
    if (this.model) model?.inheritMotion?.(this.model);
    this.model?.root?.removeFromParent();
    this.model = model ?? null;
    this.preview = preview;
    this.stats = kartTuning(this.character.stats || {}, model?.kit);
    if (model?.root) {
      this.bodyGroup.add(model.root);
      model.setShrunk?.(!preview && this.shrunk ? SHRINK_SCALE : 1);
    }
  }

  // ---- public getters ---------------------------------------------------------------------
  get heading() { return this.object3D.rotation.y; }
  set heading(v) { if (fin(v)) this.object3D.rotation.y = v; }

  /** Unit forward vector (shared instance; treat as read-only). */
  get forward() {
    const h = this.heading;
    return this._forward.set(Math.sin(h), 0, Math.cos(h));
  }
  /** Unit right vector (driver's right). */
  get right() {
    const h = this.heading;
    return this._right.set(-Math.cos(h), 0, Math.sin(h));
  }
  get boosting() { return this.boostTimer > 0; }
  get launchRev() {
    return this.controlsLocked && Math.abs(this.speed) < 1 ? clamp(this.launchThrottle, 0, 1) : 0;
  }
  get shrunk() { return this.shrinkTimer > 0; }
  get spinning() { return this.spinTimer > 0; }
  get itemUseBlocked() {
    return this.controlsLocked || this.finished || this.spinTimer > 0 || this.stallTimer > 0 || this.respawnTimer > 0;
  }
  get mass() {
    let m = this.stats.mass;
    if (this.shrinkTimer > 0) m *= 0.35;
    if (this.starTimer > 0) m *= 25;
    return m;
  }
  /** Current top speed on the current surface (for HUD/camera). */
  get topSpeed() { return this._topSpeed(); }

  _resetState() {
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    this.launchThrottle = 0;
    this.radius = PHYSICS.kartRadius;
    this.coins = 0;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.item = null;
    this.itemCount = 0;
    this.trailingItem = null;
    this.reserveItem = null;
    this.reserveItemCount = 0;
    this.trackT = 0;
    this.motion = null;
    this.surface = 'road';
    this.onRoad = true;
    this.lateral = 0;
    this.groundHeight = 0;
    this.groundNormal.set(0, 1, 0);
    this.airborne = false;
    this.airTime = 0;
    this.flightPose = null;
    this._hitInAir = null;
    this._trickRoll = 0;
    this.wingFold = 0;
    this._flightAngle = null;
    this.drifting = false;
    this.driftDir = 1;
    this.driftLevel = 0;
    this.driftCharge = 0;
    this.driftTime = 0;
    this.driftEntrySpeed = 0;
    this.boostTimer = 0;
    this.boostStrength = 1;
    this.boostSource = null;
    this.starTimer = 0;
    this.shrinkTimer = 0;
    this.spinTimer = 0;
    this.spinDuration = 1;
    this.hitKind = null;
    this.invulnTimer = 0;
    this.respawnTimer = 0;
    this.respawnInvuln = 0;
    this.stallTimer = 0;
    this.squashTimer = 0;
    this.steerSmoothed = 0;
    this.steeringAssist = 0;
    this.hopY = 0;
    this.hopVel = 0;
    this.hopping = false;
    this._driftPending = 0;
    this._driftArmed = false;
    this._prevDrift = false;
    this._padCooldown = 0;
    this._onBoostLane = false;
    this._inCrossing = false;
    this._jumpCooldown = 0;
    this._wallCooldown = 0;
    this.bumpCooldown = 0;
    this._fromRamp = false;
    this._trick = false;
    this._trickTime = 0;
    this._boostKick = 0;
    this._pitch = 0;
    this._roll = 0;
    this._bodyYaw = 0;
    this._lean = 0;
    this._landSquash = 0;
    this._landSquashVel = 0;
    this._boostPitch = 0;
    this._boostDurationMax = 0;
  }

  // ---- countdown / rocket start --------------------------------------------------------
  _onCountdown(d) {
    if (d?.n === 1) this._countdown.oneAt = nowSec();
    if (d?.n >= 3) this._countdown.holdStart = -1;
  }

  _onGo() {
    if (!this.isPlayer) return;
    const c = this._countdown;
    const thr = this._rawThrottle();
    const start = thr > 0.5 && c.holdStart >= 0 ? rocketStart((nowSec() - c.holdStart) * 1000) : null;
    c.holdStart = -1;
    if (!start) return;
    const [seconds, strength] = start;
    if (strength) this.applyBoost(seconds, strength, 'start');
    else {
      // Revved too early: engine stalls with a little wobble.
      this.stallTimer = this.spinTimer = this.spinDuration = seconds;
      this.hitKind = 'stall';
      bus.emit('kart:stall', { kart: this });
    }
  }

  _rawThrottle() {
    let t = this.input?.throttle || 0;
    if (this.isPlayer) {
      try { t = Math.max(t, InputController.active?.peekThrottle?.() || 0); } catch { /* ignore */ }
    }
    return t;
  }

  // ---- public actions ------------------------------------------------------------------
  applyBoost(seconds, strength = 1, source = 'item') {
    if (!fin(seconds) || seconds <= 0) return;
    strength = fin(strength) ? strength : 1;
    if (this.boostTimer > 0) this.boostStrength = Math.max(this.boostStrength, strength);
    else this.boostStrength = strength;
    this.boostTimer = Math.max(this.boostTimer, seconds);
    this._boostDurationMax = Math.max(this.boostTimer, 0.01);
    this.boostSource = source;
    this._boostKick = Math.max(this._boostKick, RACE_RULES.boostKick * strength);
    this._boostPitch = 0.09 * strength;
    bus.emit('kart:boost', { kart: this, source, seconds, strength });
  }

  startStar(seconds = PHYSICS.starTime) {
    this.starTimer = Math.max(this.starTimer, fin(seconds) ? seconds : PHYSICS.starTime);
    if (this.shrinkTimer > 0) this._endShrink();
    if (this.spinTimer > 0 && this.hitKind !== 'stall') { this.spinTimer = 0; this.hitKind = null; }
    this._boostKick = Math.max(this._boostKick, RACE_RULES.boostKick);
    bus.emit('kart:boost', { kart: this, source: 'star', seconds: this.starTimer, strength: 1 });
  }

  collectCoins(amount, position = this.position) {
    this.coins = Math.min(RACE_RULES.coinCap, this.coins + amount);
    const top = this.stats.maxSpeed * this.maxSpeedScale * coinSpeedFactor(this.coins);
    if (this.speed >= 0 && this.speed < top) {
      const kick = Math.min(top - this.speed, RACE_RULES.coinKick * amount);
      this.velocity.addScaledVector(this.forward, kick);
      this.speed += kick;
    }
    bus.emit('coin:pickup', { kart: this, amount, position });
  }

  /** kind: 'spin' | 'tumble' | 'shrink' | 'squash'. Returns true if the hit took effect. */
  applyHit(kind = 'spin') {
    if (this.finished || this.starTimer > 0 || this.invulnTimer > 0 || this.respawnTimer > 0) return false;
    if (this.shieldTimer > 0) {
      this.shieldTimer = 0;
      this.invulnTimer = RACE_RULES.shieldGrace;
      bus.emit('shield:block', { kart: this, position: this.position });
      return false;
    }
    const amount = Math.min(this.coins, RACE_RULES.coinLoss);
    if (amount > 0) {
      this.coins -= amount;
      bus.emit('coin:loss', { kart: this, amount, position: this.position });
    }
    this._cancelDrift(false);
    this.boostTimer = 0;
    this._trick = false;
    if (kind === 'shrink') {
      this.shrinkTimer = PHYSICS.lightningShrinkTime;
      this.radius = PHYSICS.kartRadius * SHRINK_SCALE;
      try { this.model?.setShrunk?.(SHRINK_SCALE); } catch { /* ignore */ }
      this._startSpin('shrink', 0.8, 0.55);
      bus.emit('kart:hit', { kart: this, kind: 'shrink' });
      return true;
    }
    if (kind === 'tumble') {
      this._startSpin('tumble', PHYSICS.tumbleTime, 0.12);
    } else if (kind === 'squash') {
      this._startSpin('spin', PHYSICS.spinOutTime, 0.3);
      this.squashTimer = 1.4;
      bus.emit('kart:hit', { kart: this, kind: 'spin', squash: true });
      return true;
    } else {
      this._startSpin('spin', PHYSICS.spinOutTime, 0.45);
    }
    bus.emit('kart:hit', { kart: this, kind: kind === 'tumble' ? 'tumble' : 'spin' });
    return true;
  }

  _startSpin(kind, duration, speedKeep) {
    this.hitKind = kind;
    this._hitInAir = this.airborne || !!this.flightPose;
    this.spinDuration = duration;
    this.spinTimer = duration;
    this.invulnTimer = Math.max(this.invulnTimer, duration + RACE_RULES.hitProtection);
    this.velocity.x *= speedKeep;
    this.velocity.z *= speedKeep;
    this.speed *= speedKeep;
    if (kind === 'tumble' && !this.airborne) {
      this.hopVel = 0; this.hopY = 0;
    }
  }

  _endShrink() {
    this.shrinkTimer = 0;
    this.radius = PHYSICS.kartRadius;
    try { this.model?.setShrunk?.(1); } catch { /* ignore */ }
  }

  /** Lakitu-style recovery onto the centerline at the current trackT. */
  respawn(t = this.trackT) {
    const track = this.track;
    if (!track) return;
    let tt = fin(t) ? t : 0;
    tt = ((tt - 0.003) % 1 + 1) % 1;
    let p, tan;
    const lane = (track.fork || track.islands) && forkLimits(track.map, tt, this.lateral, track.stage);
    const lat = lane ? (lane[0]+lane[1])*.5 : 0;
    try { p = track.getPointAt?.(tt,lat); tan = track.getTangentAt?.(tt,lat); } catch { p = null; }
    if (!p || !fin(p.x)) p = track.startPositions?.[0]?.position || new THREE.Vector3();
    const h = tan && fin(tan.x) ? Math.atan2(tan.x, tan.z) : this.heading;
    this._cancelDrift(false);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    this.heading = fin(h) ? h : 0;
    if (lane) {
      this.lateral = lat;
      p.x -= Math.cos(this.heading)*this.lateral;
      p.z += Math.sin(this.heading)*this.lateral;
    }
    if (lane || track.overpass) p.y = track.getSurfaceInfo(p, tt).height;
    this.motion = courseMotion(track.map, tt, lane ? this.lateral : 0, track.elapsedMs, track.stage);
    this.position.set(p.x, (p.y || 0) + (this.motion?.height || 0) + 2.6, p.z);
    this.airborne = true;
    this.airTime = 0;
    this._fromRamp = false;
    this._trick = false;
    this.spinTimer = 0;
    this.hitKind = null;
    this.stallTimer = 0;
    this.boostTimer = 0;
    this.respawnTimer = RESPAWN_HANG;
    this.respawnInvuln = RESPAWN_INVULN;
    this.invulnTimer = Math.max(this.invulnTimer, RESPAWN_INVULN);
    this.trackT = tt;
    bus.emit('kart:respawn', { kart: this });
  }

  reset(position, heading) {
    this._resetState();
    if (this.shrinkTimer <= 0) { try { this.model?.setShrunk?.(1); } catch { /* ignore */ } }
    if (position && fin(position.x)) this.position.copy(position);
    this.heading = fin(heading) ? heading : 0;
    this.input = neutralInput();
    this._countdown.holdStart = -1;
    const info = this._surfaceInfo(this.position, undefined);
    if (info) {
      this._applySurfaceInfo(info);
      this.position.y = this.groundHeight + (this.motion?.height ?? 0);
      this.airborne = this.motion?.kind === 'glide';
    }
    this.bodyGroup.position.set(0, 0, 0);
    this.bodyGroup.rotation.set(0, 0, 0);
    this.bodyGroup.scale.set(1, 1, 1);
    this.bodyGroup.visible = true;
    this.tiltGroup.rotation.set(0, 0, 0);
  }

  // ---- surface helpers -------------------------------------------------------------------
  _surfaceInfo(pos, hintT) {
    try {
      const info = this.track?.getSurfaceInfo?.(pos, hintT);
      if (!info || !fin(info.height)) return null;
      return info;
    } catch {
      return null;
    }
  }

  _applySurfaceInfo(info) {
    this.groundHeight = info.height;
    if (info.normal && fin(info.normal.x) && fin(info.normal.y)) this.groundNormal.copy(info.normal);
    else this.groundNormal.set(0, 1, 0);
    if (this.groundNormal.y < 0.2) this.groundNormal.set(0, 1, 0);
    this.groundNormal.normalize();
    this.surface = info.surface || (info.onRoad === false ? 'offroad' : 'road');
    this.onRoad = info.onRoad !== undefined ? !!info.onRoad : this.surface !== 'offroad';
    if (fin(info.t)) this.trackT = ((info.t % 1) + 1) % 1;
    if (fin(info.lateral)) this.lateral = info.lateral;
    this.motion = courseMotion(this.track?.map, this.trackT, this.lateral, this.track?.elapsedMs, this.track?.stage);
  }

  _topSpeed() {
    let base = this.stats.maxSpeed * (fin(this.maxSpeedScale) ? this.maxSpeedScale : 1);
    base *= coinSpeedFactor(this.coins);
    if (this.shrinkTimer > 0) base *= SHRINK_SPEED_FACTOR;
    if (this.motion) base *= this.motion.speed;
    const offroad = this.surface === 'offroad' && this.starTimer <= 0 && !this.airborne;
    if (this.starTimer > 0) base += STAR_SPEED_BONUS;
    return roadTopSpeed(base, this.boostTimer > 0 ? this.boostStrength : 0, offroad);
  }

  _cancelDrift(fireTurbo) {
    this._driftArmed = false;
    if (!this.drifting) { this.driftLevel = 0; this.driftCharge = 0; return; }
    const level = this.driftLevel;
    this.drifting = false;
    this.driftLevel = 0;
    this.driftCharge = 0;
    this.driftTime = 0;
    this.driftEntrySpeed = 0;
    bus.emit('kart:driftEnd', { kart: this, level, fired: !!(fireTurbo && level > 0) });
    if (fireTurbo && level > 0) {
      const time = PHYSICS.miniTurboTimes?.[level - 1] ?? 0.5;
      bus.emit('kart:miniTurbo', { kart: this, level });
      this.applyBoost(time, RACE_RULES.turboStrength[level - 1] ?? 1, 'miniTurbo');
    }
  }

  _startDrift(dir, entrySpeed) {
    this.drifting = true;
    this.driftDir = dir >= 0 ? 1 : -1;
    this.driftLevel = 0;
    this.driftCharge = 0;
    this.driftTime = 0;
    this.driftEntrySpeed = entrySpeed;
    this._driftPending = 0;
    this._driftArmed = false;
    bus.emit('kart:driftStart', { kart: this, dir: this.driftDir });
  }

  _assistSteering(yawRate, forwardSpeed, lateralSpeed, turnRate, bankAngle) {
    const track = this.track;
    const preview = this.drifting ? 0.6 : 0.5;
    if (bankAngle != null) {
      // A straight world-space probe would cut across the banked turn.
      const side = Math.sin(bankAngle)*forwardSpeed + Math.cos(bankAngle)*lateralSpeed;
      const future = this.lateral + side*preview + yawRate*forwardSpeed*preview*preview*.5;
      this.steeringAssist = assistStrength(this.lateral,future,track.halfWidthAt(this.trackT)-this.radius);
      const correction = clamp((-Math.sign(future)*.32-bankAngle)*3.5,-turnRate,turnRate);
      return THREE.MathUtils.lerp(yawRate,correction,this.steeringAssist);
    }
    const projectedHeading = this.heading - yawRate * preview * 0.5;
    const right = this.right;
    _steeringProbe.copy(this.position);
    _steeringProbe.x += (forwardSpeed * Math.sin(projectedHeading) + lateralSpeed * right.x) * preview;
    _steeringProbe.z += (forwardSpeed * Math.cos(projectedHeading) + lateralSpeed * right.z) * preview;
    const ahead = track.getSurfaceInfo(_steeringProbe, this.trackT);
    if (track.islands) {
      const avoid = islandAvoid(track.map,this.trackT,this.lateral,ahead.lateral,forwardSpeed*1.25/track.length);
      if (avoid) {
        const tangent = track.getTangentAt(ahead.t,this.lateral);
        const error = this.heading - Math.atan2(tangent.x,tangent.z) + Math.sign(avoid)*.46;
        const correction = clamp(Math.atan2(Math.sin(error),Math.cos(error))*3.5,-turnRate,turnRate);
        yawRate = THREE.MathUtils.lerp(yawRate,correction,Math.abs(avoid));
      }
    }
    const lane = (track.fork || track.islands) && forkLimits(track.map,this.trackT,this.lateral,track.stage);
    const centre = lane ? (lane[0]+lane[1])*.5 : 0;
    const half = track.halfWidthAt?.(this.trackT) ?? track.roadWidth*.5;
    const edge = (lane ? (lane[1]-lane[0])*.5 : half) - this.radius;
    this.steeringAssist = assistStrength(this.lateral-centre, ahead.lateral-centre, edge);
    if (this.steeringAssist <= 0) return yawRate;
    const tangent = track.getTangentAt(ahead.t,this.lateral);
    const heading = Math.atan2(tangent.x, tangent.z) + Math.sign(ahead.lateral-centre) * 0.32;
    const error = this.heading - heading;
    const correction = clamp(Math.atan2(Math.sin(error), Math.cos(error)) * 3.5, -turnRate, turnRate);
    return THREE.MathUtils.lerp(yawRate, correction, this.steeringAssist);
  }

  // ---- main update -----------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 1 / 20);
    try {
      this._update(dt);
    } catch (err) {
      if (!this._warned) { console.error('[kart] update failed', err); this._warned = true; }
      this.respawn();
    }
  }

  _update(dt) {
    this.time += dt;
    this.steeringAssist = 0;
    const P = PHYSICS;

    // --- timers
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.starTimer > 0) this.starTimer = Math.max(0, this.starTimer - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.respawnInvuln > 0) this.respawnInvuln = Math.max(0, this.respawnInvuln - dt);
    if (this.stallTimer > 0) this.stallTimer = Math.max(0, this.stallTimer - dt);
    if (this.squashTimer > 0) this.squashTimer = Math.max(0, this.squashTimer - dt);
    if (this._padCooldown > 0) this._padCooldown -= dt;
    if (this._jumpCooldown > 0) this._jumpCooldown -= dt;
    if (this._wallCooldown > 0) this._wallCooldown -= dt;
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (this._driftPending > 0) this._driftPending -= dt;
    if (this.spinTimer > 0) {
      this.spinTimer = Math.max(0, this.spinTimer - dt);
      if (this.spinTimer === 0) this.hitKind = null;
    }
    if (this.shrinkTimer > 0) {
      this.shrinkTimer = Math.max(0, this.shrinkTimer - dt);
      if (this.shrinkTimer === 0) this._endShrink();
    }

    // --- input
    const raw = this.input || neutralInput();
    const locked = this.controlsLocked && !this.finished;
    if (locked && this.isPlayer) {
      // Track throttle hold for the rocket start (main may feed neutral input while locked).
      const thr = this._rawThrottle();
      if (thr > 0.5) { if (this._countdown.holdStart < 0) this._countdown.holdStart = nowSec(); }
      else this._countdown.holdStart = -1;
    }
    const disabled = locked || this.spinTimer > 0 || this.stallTimer > 0;
    let throttle = disabled ? 0 : clamp(+raw.throttle || 0, 0, 1);
    let brake = disabled ? 0 : clamp(+raw.brake || 0, 0, 1);
    let steer = disabled ? 0 : clamp(+raw.steer || 0, -1, 1);
    if (this.track?.worldEvents) this.motion = courseMotion(this.track.map, this.trackT, this.lateral, this.track.elapsedMs, this.track.stage);
    const motion = this.motion;
    const gliding = motion?.kind === 'glide';
    const freeFall = this.airborne && !gliding;
    const driftHeld = !disabled && !gliding && !!raw.drift;
    const driftPressed = !disabled && !gliding && (raw.driftPressed || (driftHeld && !this._prevDrift));
    this._prevDrift = this.isPlayer ? !!raw.drift : driftHeld;
    if (this.respawnTimer > 0) { throttle = 0; brake = 0; }

    this.steerSmoothed = damp(this.steerSmoothed, steer, 14, dt);

    // --- respawn hang (Lakitu holds the kart, then drops it)
    if (this.respawnTimer > 0) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dt);
      this.velocity.set(0, 0, 0);
      this.speed = 0;
      this._animate(dt, steer, throttle);
      return;
    }

    const fwd = this.forward;
    const right = this.right;
    let vF = this.velocity.x * fwd.x + this.velocity.z * fwd.z;
    let vR = this.velocity.x * right.x + this.velocity.z * right.z;
    let top = this._topSpeed();
    const boosting = this.boostTimer > 0;

    // --- longitudinal
    if (this._boostKick > 0) {
      if (vF < top) vF = Math.min(top, vF + this._boostKick);
      this._boostKick = 0;
    }
    if (!freeFall) {
      if (driftHeld && this.drifting && !boosting && this.starTimer <= 0 && this.surface !== 'offroad') {
        top = driftTopSpeed(top, this.driftEntrySpeed, this.driftTime + dt);
      }
      const boostAccel = boosting ? RACE_RULES.boostAccel : this.starTimer > 0 && throttle > 0 ? this.stats.accel * 1.8 : 0;
      const spinDrag = this.spinTimer > 0 ? (this.hitKind === 'tumble' ? 30 : 22) : 0;
      vF = drivingSpeed(vF, top, this.stats.accel, throttle, brake, boostAccel, spinDrag,
        !gliding && this.surface === 'offroad' && this.starTimer <= 0, dt);
      if (this.starTimer <= 0) {
        if (motion?.impact && !this._inCrossing && vF > 12) this.crossingImpact(vF);
        vF = eventSpeed(vF, motion, dt);
      }
      this._inCrossing = !!motion?.impact;
      if (vF < -P.reverseMaxSpeed) vF = damp(vF, -P.reverseMaxSpeed, 8, dt);
      // slope: gravity along the forward direction
      const n = this.groundNormal;
      if (!motion && n.y > 0.3) {
        const dhds = -(n.x * fwd.x + n.z * fwd.z) / n.y;
        vF -= P.gravity * SLOPE_GRAVITY_FACTOR * dhds * dt;
      }
    }

    // --- hop & drift state machine
    if (this.hopping) {
      this.hopVel -= RACE_RULES.hopGravity * dt;
      this.hopY += this.hopVel * dt;
      if (this.hopY <= 0) {
        this.hopY = 0; this.hopVel = 0; this.hopping = false;
        if (!this.isPlayer && driftHeld && !this.drifting && vF > RACE_RULES.driftMinSpeed) {
          if (Math.abs(steer) > 0.25) this._startDrift(Math.sign(steer), vF);
          else this._driftPending = DRIFT_PENDING_WINDOW;
        }
      }
    }
    if (driftPressed && !this.airborne && !this.hopping && !this.drifting) {
      this.hopping = true;
      this.hopVel = RACE_RULES.hopVelocity;
      this.hopY = 0.001;
      this._driftArmed = this.isPlayer && driftHeld;
      bus.emit('kart:hop', { kart: this });
    }
    if (driftPressed && this.airborne && this._fromRamp && !this._trick) {
      this._trick = true;
      this._trickTime = 0;
      bus.emit('kart:trick', { kart: this });
    }
    if (this._driftPending > 0 && !this.drifting) {
      if (!driftHeld) this._driftPending = 0;
      else if (Math.abs(steer) > 0.3 && vF > RACE_RULES.driftMinSpeed) this._startDrift(Math.sign(steer), vF);
    }
    // Smart steering keeps a held press armed through the hop or a ramp landing.
    if (this.smartSteering && driftPressed && driftHeld && !this.drifting) this._driftArmed = true;
    if (!driftHeld || (!this.smartSteering && this.airborne)) this._driftArmed = false;
    if (this._driftArmed && !this.airborne && (!this.smartSteering || !this.hopping) && canStartDrift(vF, steer)) {
      this._startDrift(Math.sign(steer), vF);
    }
    if (this.drifting) {
      if (!driftHeld) this._cancelDrift(true);
      else if (vF < RACE_RULES.driftCancelSpeed) this._cancelDrift(false);
    }
    if (this.drifting) {
      this.driftTime += dt;
      if (!this.airborne && !this.hopping && this.surface !== 'offroad') {
        this.driftCharge = driftChargeFor(this.driftCharge, steer * this.driftDir, this.stats.driftCharge, dt);
      }
      const lvl = driftLevelFor(this.driftCharge);
      if (lvl > this.driftLevel) {
        this.driftLevel = lvl;
        bus.emit('kart:driftLevel', { kart: this, level: lvl });
      }
    }

    // --- steering / yaw
    const turnRate = steeringRate(vF, this.stats) * (motion?.steer ?? 1);
    const speedAbs = Math.abs(vF);
    const driftBlend = this.isPlayer ? driftBlendFor(this.driftTime) : 1;
    let yawRate = steer * turnRate * (vF < -0.5 ? -1 : 1); // + = turning right
    if (this.drifting) {
      if (this.isPlayer) yawRate = driftYawFor(yawRate, this.driftDir, steer, turnRate, driftBlend);
      else yawRate = this.driftDir * (DRIFT_TURN_BASE + DRIFT_TURN_SPAN * steer * this.driftDir) * turnRate * DRIFT_TURN_MUL;
    } else if (this.hopping) yawRate *= 1.15;
    if (freeFall) yawRate *= 0.4;
    if (this.spinTimer > 0) yawRate = 0;
    const banked = this.isPlayer && !this.finished && !disabled && !this.airborne && !gliding
      && this.track?.frame && bankDriving(this.track.map,this.trackT,vF,this.drifting);
    const lane = banked ? this.track.frame.readLane(this.position,this.trackT) : null;
    let bankAngle;
    if (lane) {
      const error = lane.heading - this.heading;
      bankAngle = Math.atan2(Math.sin(error),Math.cos(error));
      yawRate = bankYaw(yawRate,bankAngle);
    }
    if (this.smartSteering && this.track && !this.finished && !disabled && !this.airborne && !gliding && vF > 3) {
      yawRate = this._assistSteering(yawRate, vF, vR, turnRate, bankAngle);
      vF -= Math.min(Math.max(0, vF - 13), this.steeringAssist * P.brakeDecel * 0.5 * dt);
    }
    const h0 = this.heading;
    if (gliding) {
      const tangent = this.track.getTangentAt(this.trackT);
      const yaw = Math.atan2(tangent.x, tangent.z);
      // Smooth only the pilot's offset. Filtering the whole heading makes
      // the kart drift to the outside on tight, curved flights.
      const prior = this._flightAngle ?? Math.atan2(Math.sin(yaw-h0), Math.cos(yaw-h0));
      this._flightAngle = leapAngle(this.lateral, steer, motion.leap, prior, dt);
      this.heading = yaw - this._flightAngle;
    } else {
      this._flightAngle = null;
      this.heading = h0 - yawRate * dt;
    }

    // --- recompose velocity in the old frame, then decompose in the new frame and apply grip
    let vx = fwd.x * vF + right.x * vR;
    let vz = fwd.z * vF + right.z * vR;
    const nf = this.forward, nr = this.right;
    let nvF = vx * nf.x + vz * nf.z;
    let nvR = vx * nr.x + vz * nr.z;
    const mag0 = Math.hypot(nvF, nvR);
    let grip = this.spinTimer > 0 ? 3 : motion?.grip ?? NORMAL_GRIP;
    if (freeFall) grip = AIR_GRIP;
    else if (this.drifting) grip = this.isPlayer ? driftGripFor(driftBlend) : DRIFT_GRIP;
    nvR *= Math.exp(-grip * dt);
    if (motion?.push && this.starTimer <= 0) nvR += sidePush(motion,vF) * dt;
    // Drift pushes the kart slightly outward (arcade feel)
    if (this.drifting && !this.airborne) {
      const push = this.isPlayer ? driftPushFor(steer * this.driftDir) : 0.12;
      nvR -= this.driftDir * speedAbs * push * dt * driftBlend;
    }
    const mag1 = Math.hypot(nvF, nvR);
    if (mag1 > 1e-4 && !freeFall && nvF > 1) {
      // give most of the speed scrubbed by grip back to the forward axis (arcade: turning barely slows you)
      const target = mag1 + (mag0 - mag1) * SPEED_KEEP_IN_TURN;
      const f2 = target * target - nvR * nvR;
      if (f2 > 0) nvF = Math.max(nvF, Math.min(Math.sqrt(f2), Math.max(top, nvF)));
    }
    if (gliding) {
      // The wind turns the whole velocity vector. Projecting onto the new
      // heading each frame would bleed speed whenever the pilot steers.
      nvF = leapSpeed(vF, motion.leap);
      nvR = 0;
    }
    vx = nf.x * nvF + nr.x * nvR;
    vz = nf.z * nvF + nr.z * nvR;
    this.velocity.x = vx;
    this.velocity.z = vz;

    // --- integrate
    const pos = this.position;
    if (lane) this.track.frame.advance(this,dt,lane);
    else {
      pos.x += vx * dt;
      pos.z += vz * dt;
    }
    if (freeFall) {
      this.velocity.y -= P.gravity * dt;
      pos.y += this.velocity.y * dt;
      this.airTime += dt;
      if (this._trick) this._trickTime += dt;
    }

    // --- walls
    this._resolveWalls();

    // --- ground
    const info = this._surfaceInfo(pos, this.trackT);
    if (info) {
      const prevGround = this.groundHeight;
      this._applySurfaceInfo(info);
      const gh = info.height;
      const next = this.motion;
      if (next?.kind === 'glide') {
        if (!gliding) {
          this._cancelDrift(false);
          this._driftPending = this.hopY = this.hopVel = this.airTime = 0;
          this.hopping = this._fromRamp = this._trick = false;
          bus.emit('kart:jump', { kart: this, glide: true });
        }
        this.airborne = true;
        this.airTime += dt;
        this.velocity.y = (gh + next.height - pos.y) / dt;
        pos.y = gh + next.height;
      } else if (gliding) {
        this._land(gh);
      } else if (this.airborne) {
        if (pos.y <= gh && this.velocity.y <= 0) this._land(gh);
        else if (pos.y < gh - 0.5) this._land(gh); // pushed into terrain
      } else {
        const drop = pos.y - gh;
        const groundVy = (gh - prevGround) / dt;
        if (drop > 1.0 && groundVy < -8) {
          // drove off a crest/ledge
          this.airborne = true; this.airTime = 0; this._fromRamp = false;
          this.velocity.y = Math.max(0, this._lastGroundVy || 0);
        } else {
          pos.y = gh;
          this.velocity.y = 0;
          this._lastGroundVy = clamp(groundVy, -30, 30);
        }
      }
      // surface triggers
      if (!next?.ground || !next.boost) this._onBoostLane = false;
      if (!this.airborne || next?.boost) {
        if ((this.surface === 'boost' || (next?.boost && !disabled && !this._onBoostLane)) && (this._padCooldown <= 0 || next?.kind === 'launch')) {
          this._padCooldown = RACE_RULES.padCooldown;
          this._onBoostLane = !!(next?.ground && next.boost);
          this.applyBoost(next?.duration ?? RACE_RULES.padBoost, 1, 'pad');
        } else if (this.surface === 'jump' && !disabled && this._jumpCooldown <= 0 && nvF > RACE_RULES.rampMinSpeed) {
          this._jumpCooldown = RACE_RULES.rampCooldown;
          this.airborne = true;
          this.airTime = 0;
          this._fromRamp = true;
          this._trick = false;
          this.velocity.y = jumpVelocity(nvF);
          pos.y += 0.05;
          bus.emit('kart:jump', { kart: this });
        }
      }
    }

    // --- safety net
    this._checkValidity(info);

    this.speed = this.velocity.x * this.forward.x + this.velocity.z * this.forward.z;
    this._animate(dt, steer, throttle);
  }

  _land(gh) {
    const impact = Math.max(0, -this.velocity.y);
    this.position.y = gh;
    this.velocity.y = 0;
    const wasRamp = this._fromRamp;
    const airTime = this.airTime;
    this.airborne = false;
    this.airTime = 0;
    this._fromRamp = false;
    this._landSquashVel = -Math.min(3.5, impact * 0.12);
    if (airTime > 0.12 || wasRamp) bus.emit('kart:land', { kart: this, impact, airTime, glide: !!this.flightPose });
    if (this._trick) {
      this._trick = false;
      if (this.spinTimer <= 0) this.applyBoost(RACE_RULES.trickBoost, RACE_RULES.trickStrength, 'trick');
    }
  }

  _resolveWalls() {
    const track = this.track;
    if (!track?.resolveWall) return;
    for (let iter = 0; iter < 2; iter++) {
      let hit = null;
      try { hit = track.resolveWall(this.position, this.radius, this.heading + this._bodyYaw, this.lateral, this.trackT); } catch { hit = null; }
      if (!hit || !hit.normal || !fin(hit.depth) || hit.depth <= 0) return;
      _n.set(hit.normal.x || 0, 0, hit.normal.z || 0);
      if (_n.lengthSq() < 1e-6) return;
      _n.normalize();
      this.position.x += _n.x * hit.depth;
      this.position.z += _n.z * hit.depth;
      const vn = this.velocity.x * _n.x + this.velocity.z * _n.z;
      if (vn < 0) {
        const impact = -vn;
        // reflect normal component with restitution, damp tangential a little
        const tx = this.velocity.x - _n.x * vn;
        const tz = this.velocity.z - _n.z * vn;
        const tangKeep = wallParallelKeep(impact);
        this.velocity.x = tx * tangKeep - _n.x * vn * RACE_RULES.wallRestitution;
        this.velocity.z = tz * tangKeep - _n.z * vn * RACE_RULES.wallRestitution;
        // glancing hit: steer the nose along the wall so we don't grind
        const f = this.forward;
        const fdotn = f.x * _n.x + f.z * _n.z;
        if (fdotn < 0 && fdotn > -0.75 && Math.hypot(tx, tz) > 4) {
          const desired = Math.atan2(tx, tz);
          let d = desired - this.heading;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          this.heading = this.heading + d * 0.35;
        }
        if (impact > RACE_RULES.wallImpact && this._wallCooldown <= 0) {
          this._wallCooldown = RACE_RULES.wallCooldown;
          if (this.drifting && impact > RACE_RULES.wallDriftCancel) this._cancelDrift(false);
          bus.emit('kart:wallBump', { kart: this, intensity: clamp(impact / 25, 0, 1), impactSpeed: impact });
        }
      }
    }
  }

  _checkValidity(info) {
    const p = this.position, v = this.velocity;
    let bad = !fin(p.x) || !fin(p.y) || !fin(p.z) || !fin(v.x) || !fin(v.y) || !fin(v.z) || !fin(this.heading);
    if (!bad && info) {
      if (p.y < info.height - 25) bad = true;
      const halfW = info.halfWidth ?? (this.track?.roadWidth || 24) / 2;
      if (fin(info.lateral) && Math.abs(info.lateral) > halfW + 40) bad = true;
    }
    if (!bad && p.y < -500) bad = true;
    if (bad) {
      if (!fin(this.heading)) this.object3D.rotation.y = 0;
      this.respawn();
    }
  }

  // ---- visuals ---------------------------------------------------------------------------
  crossingImpact(speed) {
    this._boostPitch = -.14;
    this._landSquashVel = -2.6;
    bus.emit('kart:wallBump', { kart: this, intensity: Math.min(.85, speed/50), impactSpeed: speed });
  }

  _animate(dt, steer, throttle, onlineBodyYaw, flightAngle = this._flightAngle) {
    const body = this.bodyGroup;
    const tilt = this.tiltGroup;
    // Online poses arrive directly from the prediction/interpolation pipeline.
    if (onlineBodyYaw != null) this.motion = courseMotion(this.track.map, this.trackT, this.lateral, this.track.elapsedMs, this.track.stage);

    // surface alignment (pitch/roll) in kart-local frame
    const h = this.heading;
    const fx = Math.sin(h), fz = Math.cos(h);
    const lx = Math.cos(h), lz = -Math.sin(h); // local +X (driver's left)
    let targetPitch = 0, targetRoll = 0;
    const wasFlying = !!this.flightPose;
    const flight = this.flightPose = this.motion?.kind === 'glide'
      ? flightPose(this, flightAngle ?? 0, dt) : null;
    if (flight) {
      targetPitch = flight.pitch;
      targetRoll = flight.roll;
    } else if (!this.airborne) {
      const n = this.groundNormal;
      targetPitch = Math.atan2(n.x * fx + n.z * fz, n.y);
      targetRoll = Math.atan2(-(n.x * lx + n.z * lz), n.y);
    } else {
      const hs = Math.max(4, Math.abs(this.speed));
      targetPitch = clamp(-Math.atan2(this.velocity.y, hs) * 0.6, -0.4, 0.4);
    }
    this._boostPitch = damp(this._boostPitch, 0, 3, dt);
    this._pitch = damp(this._pitch, targetPitch - this._boostPitch * (flight ? .2 : 1), flight ? 9 : this.airborne ? 4 : 12, dt);
    this._roll = damp(this._roll, targetRoll, flight ? 9 : 12, dt);
    tilt.rotation.x = this._pitch;
    tilt.rotation.z = this._roll;

    // drift yaw & lean
    const driftYaw = kartDriftYaw(this.drifting ? this.driftDir : 0, steer);
    this._bodyYaw = onlineBodyYaw ?? damp(this._bodyYaw, driftYaw, 10, dt);
    const leanTarget = 0; // body roll/lean is handled by model.animate
    this._lean = damp(this._lean, leanTarget, 8, dt);

    // Latch the hit type across touchdown. Changing to a ground flip
    // halfway through a stun would put a landed kart upside down.
    let impact = null, spinPhase = 0;
    if (this.spinTimer > 0) {
      this._hitInAir ??= wasFlying || !!flight || this.airborne;
      spinPhase = clamp(1 - this.spinTimer / Math.max(.01, this.spinDuration), 0, 1);
      impact = hitPose(this.hitKind, spinPhase, this._hitInAir, this.index % 2 ? -1 : 1,
        this.position.y - this.groundHeight, reducedMotion?.matches);
    } else {
      this._hitInAir = null;
    }
    this.wingFold = impact?.fold ?? 0;
    if (this._trick && !impact) {
      this._trickRoll = Math.min(1, this._trickTime / .45) * TAU * (this.index % 2 ? 1 : -1);
    } else if (impact && this._hitInAir && this._trickRoll) {
      // A hit can cancel a trick mid-roll. Recover along the shorter arc.
      this._trickRoll = damp(Math.atan2(Math.sin(this._trickRoll), Math.cos(this._trickRoll)), 0, 13, dt);
    } else this._trickRoll = 0;

    // landing squash spring
    const k = 180, c = 14;
    this._landSquashVel += (-k * this._landSquash - c * this._landSquashVel) * dt;
    this._landSquash += this._landSquashVel * dt;
    if (Math.abs(this._landSquash) < 1e-4 && Math.abs(this._landSquashVel) < 1e-3) { this._landSquash = 0; this._landSquashVel = 0; }
    const sq = clamp(this._landSquash, -0.35, 0.35);
    let sy = 1 + sq, sxz = 1 - sq * 0.5;
    if (this.squashTimer > 0) {
      const f = Math.min(1, this.squashTimer / 0.3);
      sy *= 1 - 0.65 * f;
      sxz *= 1 + 0.35 * f;
    }

    body.position.y = this.hopY + (impact?.lift ?? 0) + (this.respawnTimer > 0 ? Math.sin(this.time * 6) * 0.1 : 0);
    body.rotation.set(impact?.pitch ?? 0, this._bodyYaw + (impact?.yaw ?? 0),
      this._lean + this._trickRoll + (impact?.roll ?? 0), 'YXZ');
    body.scale.set(sxz, sy, sxz);
    // Lakitu flicker while respawn-protected
    body.visible = this.preview || !(this.respawnInvuln > 0) || Math.floor(this.time * 16) % 2 === 0;

    const m = this.model;
    if (m?.animate) {
      try {
        m.animate({
          dt,
          speed: this.speed,
          steer: this.steerSmoothed,
          heading: this.heading,
          water: this.motion?.kind === 'water' || this.motion?.kind === 'dive',
          hit: !!impact || this.respawnTimer > 0,
          drifting: this.drifting,
          driftDir: this.driftDir,
          driftLevel: this.driftLevel,
          boosting: this.boostTimer > 0,
          airborne: this.airborne || this.hopping,
          hopping: this.hopping && !this.airborne,
          gliding: !!flight,
          spin: spinPhase,
          star: !this.preview && this.starTimer > 0,
          shrunk: !this.preview && this.shrinkTimer > 0,
          throttle,
          launchRev: this.launchRev,
          time: this.time,
        });
      } catch (err) {
        if (!this._animWarned) { console.warn('[kart] model.animate failed', err); this._animWarned = true; }
      }
    }
  }

  dispose() {
    for (const u of this._unsubs) { try { u(); } catch { /* ignore */ } }
    this._unsubs.length = 0;
    this.object3D.parent?.remove(this.object3D);
    try { this.model?.dispose?.(); } catch { /* ignore */ }
    this.model = null;
  }
}

function nowSec() {
  return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
}

// ---- Kart vs kart -------------------------------------------------------------------------
function hasKartContact(kart) {
  return !!kart && kartContactAllowed(kart.spinTimer, kart.hitKind === 'stall', kart.respawnTimer);
}

export function resolveKartCollisions(karts) {
  if (!Array.isArray(karts)) return;
  const n = karts.length;
  for (let i = 0; i < n; i++) {
    const a = karts[i];
    if (!hasKartContact(a)) continue;
    for (let j = i + 1; j < n; j++) {
      const b = karts[j];
      if (!hasKartContact(b)) continue;
      const dx = b.position.x - a.position.x;
      const dz = b.position.z - a.position.z;
      const dy = b.position.y + b.hopY - a.position.y - a.hopY;
      if (Math.abs(dy) > RACE_RULES.kartContactHeight) continue;
      if (dx * dx + dz * dz >= 4 * (RACE_RULES.kartHalfLength ** 2 + RACE_RULES.kartHalfWidth ** 2)) continue;
      if (differentSection(a.track, a.trackT, b.trackT)) continue;
      const ah = a.heading + a._bodyYaw, bh = b.heading + b._bodyYaw;
      const contact = kartHullContact(dx, dz, Math.sin(ah), Math.cos(ah), Math.sin(bh), Math.cos(bh),
        a.radius / RACE_RULES.kartRadius, b.radius / RACE_RULES.kartRadius);
      if (!contact) continue;
      const { nx, ny: nz, depth: overlap } = contact;

      const aStar = a.starTimer > 0, bStar = b.starTimer > 0;
      const relVn = (a.velocity.x - b.velocity.x) * nx + (a.velocity.z - b.velocity.z) * nz; // >0: approaching
      // Star karts flatten everyone else
      if (aStar && !bStar) b.applyHit('spin');
      else if (bStar && !aStar) a.applyHit('spin');
      else if (!aStar && !bStar) {
        // Full-size kart runs over a shrunk one
        const aSh = a.shrinkTimer > 0, bSh = b.shrinkTimer > 0;
        if (aSh && !bSh) a.applyHit('squash');
        else if (bSh && !aSh) b.applyHit('squash');
      }

      const ma = a.mass || 1, mb = b.mass || 1;
      const inv = 1 / (ma + mb);
      // positional separation weighted by mass
      a.position.x -= nx * overlap * mb * inv;
      a.position.z -= nz * overlap * mb * inv;
      b.position.x += nx * overlap * ma * inv;
      b.position.z += nz * overlap * ma * inv;

      if (relVn > 0) {
        const jImp = kartImpactImpulse(relVn, ma, mb);
        a.velocity.x -= (jImp / ma) * nx;
        a.velocity.z -= (jImp / ma) * nz;
        b.velocity.x += (jImp / mb) * nx;
        b.velocity.z += (jImp / mb) * nz;
      }
      // a little extra side-shove so bumping feels punchy even at low closing speed
      const shove = Math.min(6, overlap * 6);
      a.velocity.x -= nx * shove * mb * inv;
      a.velocity.z -= nz * shove * mb * inv;
      b.velocity.x += nx * shove * ma * inv;
      b.velocity.z += nz * shove * ma * inv;

      const impact = Math.max(0, relVn);
      if (impact > RACE_RULES.bumpImpact && (a.bumpCooldown || 0) <= 0 && (b.bumpCooldown || 0) <= 0) {
        a.bumpCooldown = b.bumpCooldown = RACE_RULES.bumpCooldown;
        bus.emit('kart:bump', { a, b, intensity: clamp(impact / 20, 0, 1), impactSpeed: impact });
      }
      if (!hasKartContact(a)) break;
    }
  }
}
