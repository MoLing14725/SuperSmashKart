// Items: item boxes, roulette, projectiles & hazards. See ARCHITECTURE.md §3.
import * as THREE from 'three';
import { ITEM_ROW, ONLINE_ITEM_CYCLE, RACE_RULES, kartHullHit, separated } from './race-rules.js';
import { PHYSICS, ITEMS, ITEM_TRAIL_DISTANCE, ITEM_TRAIL_HEIGHT, TRAILABLE_ITEMS } from './config.js';
import { bus } from './events.js';
import { differentSection } from './overpass.js';

// models.js is owned by another agent; load it defensively so a missing/broken module never breaks items.
let createItemModelFn = null;
try {
  const mod = await import('./models.js');
  if (typeof mod.createItemModel === 'function') createItemModelFn = mod.createItemModel;
} catch (err) {
  console.warn('[items] models.js unavailable, using fallback item meshes', err?.message || err);
}

// ---------------------------------------------------------------------------------------------
// Tuning
// ---------------------------------------------------------------------------------------------
const BOX_RESPAWN = 2.0;
const BOX_SCALE_IN = 0.4;
const ONLINE_BOX_PREDICTION_SECONDS = 0.28;
const ROULETTE_PLAYER = RACE_RULES.itemDraw;
const ROULETTE_AI_MIN = 0.45;
const ROULETTE_AI_MAX = 0.9;
const USE_COOLDOWN = RACE_RULES.itemCooldown;
const OWNER_GRACE = 0.4;

const SHELL_RADIUS = 0.75;
const SHELL_HOVER = 0.05;          // extra clearance of shell bottom above ground
const GREEN_SPEED = 62;
const GREEN_LIFE = 8;
const GREEN_BOUNCES = 5;
const RED_SPEED = 58;
const RED_LIFE = 11;
const RED_TURN = 6.5;              // rad/s steering
const RED_DIRECT_DIST = 28;
const BLUE_SPEED = 78;
const BLUE_ALT = 7;
const BLUE_LIFE = 30;
const BLUE_HOVER_TIME = 1.0;
const BLUE_RADIUS = 8;
const BANANA_RADIUS = 0.75;
const MAX_BANANAS = 24;
const MAX_SHELLS = 24;

// Weighted distribution by place (1..8). Columns follow ITEMS order:
// mushroom, triple, banana, green, red, star, lightning, blue, pouch, shield, magnet, pulse
const WEIGHTS = [
  /*1*/ [10, 0, 45, 37, 8, 0, 0, 0, 18, 12, 6, 3],
  /*2*/ [22, 4, 22, 24, 24, 2, 0, 2, 14, 12, 7, 7],
  /*3*/ [24, 10, 12, 18, 30, 3, 0, 3, 10, 11, 9, 10],
  /*4*/ [22, 18, 8, 12, 30, 6, 1, 3, 9, 10, 10, 11],
  /*5*/ [20, 26, 5, 8, 27, 10, 2, 2, 8, 9, 11, 12],
  /*6*/ [18, 30, 3, 5, 24, 14, 4, 2, 7, 8, 12, 13],
  /*7*/ [12, 34, 0, 3, 20, 22, 7, 2, 6, 7, 13, 14],
  /*8*/ [8, 36, 0, 0, 16, 28, 10, 2, 5, 6, 14, 15],
];

function rouletteDisplay(pool, seed, elapsed, duration) {
  const slowAt = Math.max(0, duration - 0.4);
  const fast = Math.floor(Math.min(elapsed, slowAt) / 0.07);
  const slow = Math.floor(Math.max(0, elapsed - slowAt) / 0.14);
  return pool[(seed + fast + slow) % pool.length];
}

function closeToItemBox(kart, box) {
  const dx = kart.position.x - box.base.x, dz = kart.position.z - box.base.z;
  const dy = kart.position.y + 0.6 - box.base.y;
  return dx * dx + dz * dz < ITEM_ROW.radius ** 2 && Math.abs(dy) < 2.25 && !differentSection(kart.track, kart.trackT, box.t);
}

function itemChassisContact(item, kart, shell) {
  const from = shell ? item.previous : item.pos;
  const x = from.x - kart.position.x, z = from.z - kart.position.z;
  const dx = item.pos.x - from.x, dz = item.pos.z - from.z;
  if (Math.abs(x) > 3 + Math.abs(dx) || Math.abs(z) > 3 + Math.abs(dz)) return Infinity;
  const heading = (kart.heading ?? 0) + (kart._bodyYaw ?? 0);
  const contact = kartHullHit(x, z, dx, dz, Math.sin(heading), Math.cos(heading), item.radius, kartRadius(kart) / RACE_RULES.kartRadius);
  if (contact === Infinity) return contact;
  const gap = kart.position.y + (kart.hopY ?? 0) + 0.4 - THREE.MathUtils.lerp(from.y, item.pos.y, contact);
  return Math.abs(gap) < 1.25 ? contact : Infinity;
}

// Model normalization targets (max dimension in meters)
const MODEL_SIZE = { item_box: 1.7, banana: 1.0, green_shell: 1.1, red_shell: 1.1, blue_shell: 1.5 };

// scratch
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _box = new THREE.Box3();

function finite(n, d = 0) { return Number.isFinite(n) ? n : d; }
function wrap01(t) { t %= 1; return t < 0 ? t + 1 : t; }
function kartForward(kart, out) {
  const h = finite(kart.heading, kart.object3D?.rotation?.y ?? 0);
  return out.set(Math.sin(h), 0, Math.cos(h));
}
function kartRadius(kart) { return finite(kart.radius, PHYSICS.kartRadius); }

function shellContact(shell, target, radius, height) {
  const x = shell.previous.x - target.x, z = shell.previous.z - target.z;
  const dx = shell.pos.x - shell.previous.x, dz = shell.pos.z - shell.previous.z;
  const c = x * x + z * z - radius * radius;
  let at = 0;
  if (c > 0) {
    const a = dx * dx + dz * dz, b = x * dx + z * dz;
    const discriminant = b * b - a * c;
    if (a === 0 || b >= 0 || discriminant < 0) return Infinity;
    at = (-b - Math.sqrt(discriminant)) / a;
  }
  return at <= 1 && Math.abs(THREE.MathUtils.lerp(shell.previous.y, shell.pos.y, at) - target.y) <= height ? at : Infinity;
}

// ---------------------------------------------------------------------------------------------
// Fallback models (used when models.js is missing or throws)
// ---------------------------------------------------------------------------------------------
let fallbackCache = null;
function getFallbackAssets() {
  if (fallbackCache) return fallbackCache;
  // "?" texture for boxes
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#ff5ca8'); grad.addColorStop(0.33, '#ffd84a');
  grad.addColorStop(0.66, '#4ae3ff'); grad.addColorStop(1, '#9b6bff');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(8, 8, 112, 112);
  g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
  g.fillStyle = '#ffffff'; g.font = 'bold 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = '#6a2fb8'; g.strokeText('?', 64, 70); g.fillText('?', 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  fallbackCache = {
    tex,
    boxGeo: new THREE.BoxGeometry(1.5, 1.5, 1.5),
    boxMat: new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.85, emissive: 0x442266, emissiveIntensity: 0.4, roughness: 0.2 }),
    shellGeo: new THREE.SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    rimGeo: new THREE.TorusGeometry(0.55, 0.14, 8, 20),
    rimMat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    green: new THREE.MeshStandardMaterial({ color: 0x2ecc40, roughness: 0.35 }),
    red: new THREE.MeshStandardMaterial({ color: 0xe8262a, roughness: 0.35 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x2f6bff, roughness: 0.3, emissive: 0x0a1a66, emissiveIntensity: 0.6 }),
    spikeGeo: new THREE.ConeGeometry(0.14, 0.4, 8),
    wingGeo: new THREE.BoxGeometry(0.9, 0.05, 0.35),
    wingMat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    bananaGeo: new THREE.TorusGeometry(0.4, 0.14, 8, 16, Math.PI * 1.1),
    bananaMat: new THREE.MeshStandardMaterial({ color: 0xffe135, roughness: 0.5 }),
    tipMat: new THREE.MeshStandardMaterial({ color: 0x5a3a12, roughness: 0.8 }),
    tipGeo: new THREE.SphereGeometry(0.08, 6, 6),
  };
  return fallbackCache;
}

function buildFallbackModel(type) {
  const a = getFallbackAssets();
  const root = new THREE.Group();
  if (type === 'item_box') {
    const m = new THREE.Mesh(a.boxGeo, a.boxMat);
    root.add(m);
  } else if (type === 'banana') {
    const m = new THREE.Mesh(a.bananaGeo, a.bananaMat);
    m.rotation.z = Math.PI * 0.95;
    m.position.y = 0.5;
    const tip = new THREE.Mesh(a.tipGeo, a.tipMat);
    tip.position.set(0.4, 0, 0);
    m.add(tip);
    root.add(m);
  } else {
    const mat = type === 'red_shell' ? a.red : type === 'blue_shell' ? a.blue : a.green;
    const dome = new THREE.Mesh(a.shellGeo, mat);
    dome.position.y = 0.15;
    const rim = new THREE.Mesh(a.rimGeo, a.rimMat);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.15;
    root.add(dome, rim);
    if (type === 'blue_shell') {
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(a.spikeGeo, a.rimMat);
        const ang = (i / 6) * Math.PI * 2;
        s.position.set(Math.cos(ang) * 0.3, 0.55, Math.sin(ang) * 0.3);
        s.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);
        root.add(s);
      }
      const w1 = new THREE.Mesh(a.wingGeo, a.wingMat); w1.position.set(0.7, 0.4, 0); w1.rotation.z = 0.4;
      const w2 = new THREE.Mesh(a.wingGeo, a.wingMat); w2.position.set(-0.7, 0.4, 0); w2.rotation.z = -0.4;
      root.add(w1, w2);
    }
  }
  root.userData.fallback = true;
  return root;
}

// Wraps a model in a holder whose origin is the model's bottom-centre (or centre for boxes),
// normalized to a sensible size.
export function buildItemVisual(type) {
  let model = null;
  if (createItemModelFn) {
    try {
      const m = createItemModelFn(type);
      if (m && m.isObject3D) model = m;
      else if (m && m.root && m.root.isObject3D) model = m.root;
    } catch (err) {
      console.warn('[items] createItemModel failed for', type, err);
    }
  }
  const isFallback = !model;
  if (!model) model = buildFallbackModel(type);
  const holder = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(model);
  holder.add(inner);
  try {
    model.updateMatrixWorld(true);
    _box.setFromObject(model);
    if (!_box.isEmpty()) {
      _box.getSize(_v1);
      const maxDim = Math.max(_v1.x, _v1.y, _v1.z);
      const target = MODEL_SIZE[type] || 1;
      let s = 1;
      if (maxDim > 0 && (maxDim > target * 1.8 || maxDim < target * 0.45)) s = target / maxDim;
      inner.scale.setScalar(s);
      _box.getCenter(_v2);
      if (type === 'item_box') model.position.sub(_v2);
      else model.position.set(model.position.x - _v2.x, model.position.y - _box.min.y, model.position.z - _v2.z);
    }
  } catch (_) { /* ignore */ }
  if (isFallback) holder.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  holder.userData.fallback = isFallback;
  holder.userData.type = type;
  holder.userData.inner = inner;
  return holder;
}

// ---------------------------------------------------------------------------------------------
// ItemSystem
// ---------------------------------------------------------------------------------------------
export class ItemSystem {
  constructor({ scene, track, karts }) {
    this.scene = scene;
    this.track = track;
    this.karts = karts || [];
    this.group = new THREE.Group();
    this.group.name = 'ItemSystem';
    scene?.add(this.group);
    this.time = 0;

    this.boxes = [];
    this.onlineBoxesReady = false;
    this.entities = [];   // active projectiles/hazards
    this.pulses = [];
    this.pools = new Map(); // type -> holder[]
    this.trailing = new Map(); // kart -> held item mesh
    this.roulettes = new Map(); // kart -> { slot, timer, duration, seed, final }
    this._onlineRoulette = { kart: null, slot: null, timer: 0, duration: ROULETTE_PLAYER, seed: 0 };
    this._predictedBox = null;
    this._rejectedBox = null;
    this.kartState = new Map(); // kart -> { prevItem, cooldown }
    this._hazards = [];
    this._rouletteOut = { spinning: false, displayItem: null, slot: null, count: 0 };

    const positions = track?.itemBoxPositions || [];
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      if (!p) continue;
      const base = new THREE.Vector3(finite(p.x), finite(p.y), finite(p.z));
      let t;
      try {
        const info = track.getSurfaceInfo?.(base);
        t = info?.t;
        if (info && Number.isFinite(info.height) && base.y < info.height + 1.1) base.y = info.height + 1.3;
      } catch (_) { /* ignore */ }
      const holder = buildItemVisual('item_box');
      holder.position.copy(base);
      this.group.add(holder);
      this.boxes.push({ index: i, base, t, holder, active: true, timer: 0, scaleT: 1, phase: i * 0.7 });
    }
  }

  // ------------------------------------------------------------------ public API
  update(dt, time, onlineRace = null, onlinePlayer = null) {
    if (!(dt > 0) && !onlineRace) return;
    dt = THREE.MathUtils.clamp(dt, 0, 0.1);
    this.time = Number.isFinite(time) ? time : this.time + dt;
    try { this._updateBoxes(dt, onlineRace, onlinePlayer); } catch (err) { console.error('[items] boxes', err); }
    if (!dt) return;
    try { this._updateRoulettes(dt); } catch (err) { console.error('[items] roulette', err); }
    try { this._updateUse(dt); } catch (err) { console.error('[items] use', err); }
    try { this._updateEntities(dt); } catch (err) { console.error('[items] entities', err); }
  }

  getHazards() {
    const out = this._hazards;
    out.length = 0;
    for (const e of this.entities) {
      if (e.dead || !e.hazard) continue;
      if (e.type === 'blue_shell') continue;
      if (e.type === 'banana' && e.flying) continue;
      if (this.track?.overpass) { e.hazard.t = e.t; e.hazard.lateral = e.lat; }
      out.push(e.hazard);
    }
    return out;
  }

  rouletteState(kart) {
    const o = this._rouletteOut;
    const remoteDraw = kart && this._onlineRoulette.kart === kart;
    const r = remoteDraw ? this._onlineRoulette : this.roulettes.get(kart);
    o.spinning = !!r;
    o.slot = r?.slot ?? null;
    o.displayItem = r ? rouletteDisplay(remoteDraw ? ONLINE_ITEM_CYCLE : ITEMS, r.seed, r.timer, r.duration) : kart?.item ?? null;
    o.count = kart?.itemCount ?? 0;
    return o;
  }

  syncOnlineRoulette(kart, racer, elapsed) {
    const r = this._onlineRoulette;
    const active = racer.drawUntil > 0 && !kart.finished;
    r.kart = active ? kart : null;
    if (!active) return;
    r.slot = racer.pickupSlot;
    r.seed = racer.pickupCount ?? 0;
    r.timer = THREE.MathUtils.clamp(r.duration - (racer.drawUntil - elapsed) / 1000, 0, r.duration);
  }

  syncTrailingItem(kart, item, position) {
    let held = this.trailing.get(kart);
    if (held && held.userData.type !== item) {
      this._release(held);
      this.trailing.delete(kart);
      held = null;
    }
    kart.trailingItem = item;
    if (!item) return;
    if (!held) {
      held = this._acquire(item);
      held.name = 'trailing-item';
      held.scale.setScalar(0.78);
      this.trailing.set(kart, held);
    }
    const anchor = kart.model?.anchors?.itemHold;
    if (position) held.position.copy(position);
    else if (anchor) anchor.getWorldPosition(held.position);
    else {
      held.position.copy(kart.position).addScaledVector(kartForward(kart, _v1), -ITEM_TRAIL_DISTANCE);
      held.position.y += ITEM_TRAIL_HEIGHT;
    }
    held.rotation.y = kart.heading;
  }

  dispose() {
    for (const e of this.entities) this._release(e.holder);
    for (const kart of this.trailing.keys()) this.syncTrailingItem(kart, null);
    this.entities.length = 0;
    this.roulettes.clear();
    this.kartState.clear();
    this.scene?.remove(this.group);
    const seen = new Set();
    const disposeOnce = (obj) => {
      obj.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose?.(); }
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) if (!seen.has(m)) { seen.add(m); m.map?.dispose?.(); m.dispose?.(); }
      });
    };
    // models.js caches/shares geometry & materials between instances, so only dispose our own fallbacks
    for (const b of this.boxes) if (b.holder.userData.fallback) disposeOnce(b.holder);
    for (const list of this.pools.values()) for (const h of list) if (h.userData.fallback) disposeOnce(h);
    this.boxes.length = 0;
    this.pools.clear();
    if (fallbackCache) {
      // shared fallback assets: dispose & rebuild lazily next race
      Object.values(fallbackCache).forEach((x) => x?.dispose?.());
      fallbackCache = null;
    }
  }

  // ------------------------------------------------------------------ boxes
  // Several boxes can overlap one kart. Test row centres first and resolve
  // overlaps by distance, including during speculative online pickup.
  _nearestBox(kart, race) {
    const { position } = kart;
    const middle = Math.floor(ITEM_ROW.count / 2);
    const reach = middle * ITEM_ROW.spacing + ITEM_ROW.radius;
    let best = ITEM_ROW.radius ** 2, found = null;
    for (let first=0; first<this.boxes.length; first+=ITEM_ROW.count) {
      const center = this.boxes[first+middle];
      const dx = position.x-center.base.x, dz = position.z-center.base.z;
      if (dx*dx+dz*dz >= reach*reach || Math.abs(position.y+.6-center.base.y)>=2.25 ||
          differentSection(this.track, kart.trackT, center.t)) continue;
      for (let j=0;j<ITEM_ROW.count;j++) {
        const b = this.boxes[first+j];
        if (race ? b===this._rejectedBox || race.boxes[b.index]>race.elapsed : !b.active || b.scaleT<.5) continue;
        const d = (position.x-b.base.x)**2 + (position.z-b.base.z)**2;
        if (d < best) { best=d; found=b; }
      }
    }
    return found;
  }

  predictOnlineBox(race, kart) {
    const racer = race?.racers?.[kart?.index];
    const eligible = racer && race.elapsed > 0 && !race.done && !kart.itemUseBlocked && !racer.reserveItem && !racer.drawUntil;
    const previous = this._predictedBox;
    if (previous) {
      const { box, until } = previous;
      if (race.boxes[box.index] <= race.elapsed) {
        if (eligible && this.time < until) return box;
        this._rejectedBox = box;
        box.scaleT = 0.24;
      }
      this._predictedBox = null;
    }
    if (!eligible) return null;
    if (this._rejectedBox && !closeToItemBox(kart, this._rejectedBox)) this._rejectedBox = null;
    const box = this._nearestBox(kart, race);
    if (box) this._predictedBox = { box, until: this.time + ONLINE_BOX_PREDICTION_SECONDS };
    return box;
  }

  _updateBoxes(dt, onlineRace, onlinePlayer) {
    const t = this.time;
    const predicted = onlinePlayer ? this.predictOnlineBox(onlineRace, onlinePlayer) : null;
    const focus = (onlinePlayer || this.karts.find(k => k?.isPlayer))?.position;
    for (const b of this.boxes) {
      const h = b.holder;
      if (onlineRace) {
        const available = onlineRace.boxes[b.index] <= onlineRace.elapsed;
        if (available !== b.active && this.onlineBoxesReady) {
          if (available) b.scaleT = 0;
          else bus.emit('item:pickup', { position: b.base });
        }
        b.active = available;
        h.visible = available && b !== predicted;
        if (!h.visible) continue;
      } else if (!b.active) {
        b.timer -= dt;
        if (b.timer <= 0) { b.active = true; b.scaleT = 0; h.visible = true; }
        else continue;
      }
      if (b.scaleT < 1) b.scaleT = Math.min(1, b.scaleT + dt / BOX_SCALE_IN);
      // Cull only presentation. Off-camera racers still collect boxes and start respawn timers.
      h.visible = !focus || b.base.distanceToSquared(focus) < 270 * 270;
      if (h.visible) {
        const remaining = 1 - b.scaleT;
        const s = Math.max(0.001, 1 + remaining * remaining * (1.65 - 2.65 * remaining));
        h.scale.setScalar(s);
        h.position.set(b.base.x, b.base.y - remaining * remaining * 0.35 + Math.sin(t * 2.4 + b.phase) * 0.17, b.base.z);
        h.rotation.set(Math.sin(t * 1.3 + b.phase) * 0.27, t * 1.6 + b.phase, Math.cos(t * 1.1 + b.phase) * 0.19);
      }
    }
    if (onlineRace) this.onlineBoxesReady = true;
    else for (const k of this.karts) {
      if (!k?.position || k.itemUseBlocked || k.reserveItem != null || this.roulettes.has(k)) continue;
      const b = this._nearestBox(k);
      if (b) this._pickupBox(b,k);
    }
  }

  _pickupBox(b, kart) {
    const slot = kart.item == null ? 0 : 1;
    const final = this._rollItem(kart);
    const duration = kart.isPlayer ? ROULETTE_PLAYER : ROULETTE_AI_MIN + Math.random() * (ROULETTE_AI_MAX - ROULETTE_AI_MIN);
    this.roulettes.set(kart, { slot, timer: 0, duration, final, seed: (Math.random() * ITEMS.length) | 0 });
    b.active = false;
    b.timer = BOX_RESPAWN;
    b.holder.visible = false;
    bus.emit('item:pickup', { kart, position: b.base });
    bus.emit('item:roulette', { kart, slot });
    return true;
  }

  _rollItem(kart) {
    const n = Math.max(1, this.karts.length);
    let place = finite(kart.place, Math.ceil(n / 2));
    place = Math.min(Math.max(place, 1), n);
    // map place onto the 8-row table
    const row = n <= 1 ? 3 : Math.round(((place - 1) / (n - 1)) * 7);
    const weights = WEIGHTS[Math.min(7, Math.max(0, row))];
    const blueActive = this.entities.some((e) => e.type === 'blue_shell' && !e.dead)
      || this.karts.some(k => k && (k.item === 'blue_shell' || k.reserveItem === 'blue_shell' ||
        this.roulettes.get(k)?.final === 'blue_shell'));
    let total = 0;
    for (let i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i] === 'blue_shell' && (blueActive || place === 1)) continue;
      total += weights[i];
    }
    let r = Math.random() * total;
    for (let i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i] === 'blue_shell' && (blueActive || place === 1)) continue;
      r -= weights[i];
      if (r < 0) return ITEMS[i];
    }
    return 'banana';
  }

  _updateRoulettes(dt) {
    for (const [kart, r] of this.roulettes) {
      r.timer += dt;
      if (r.timer >= r.duration) {
        this.roulettes.delete(kart);
        const count = r.final === 'triple_mushroom' ? 3 : 1;
        if (r.slot === 0) {
          kart.item = r.final;
          kart.itemCount = count;
          const state = this._getState(kart);
          state.cooldown = Math.max(state.cooldown, RACE_RULES.itemDrawRecovery);
        } else {
          kart.reserveItem = r.final;
          kart.reserveItemCount = count;
        }
        bus.emit('item:got', { kart, item: r.final, slot: r.slot });
      }
    }
  }

  _getState(kart) {
    let s = this.kartState.get(kart);
    if (!s) { s = { prevItem: false, cooldown: 0 }; this.kartState.set(kart, s); }
    return s;
  }

  // ------------------------------------------------------------------ using items
  _updateUse(dt) {
    this.pulses.length = 0;
    for (const kart of this.karts) {
      if (!kart) continue;
      const s = this._getState(kart);
      s.cooldown = Math.max(0, s.cooldown - dt);
      const pressed = !!kart.input?.item;
      const edge = pressed && !s.prevItem;
      s.prevItem = pressed;
      const usable = kart.item != null && !kart.itemUseBlocked && s.cooldown <= 0;
      if (kart.trailingItem) {
        const sameItem = usable && kart.trailingItem === kart.item;
        if (sameItem && kart.input?.itemHeld) this.syncTrailingItem(kart, kart.item);
        else {
          this.syncTrailingItem(kart, null);
          if (sameItem && kart.input?.itemReleased) this._useItem(kart);
        }
        continue;
      }
      if (!edge || !usable) continue;
      if (kart.input?.itemHeld && TRAILABLE_ITEMS.includes(kart.item)) {
        this.syncTrailingItem(kart, kart.item);
        continue;
      }
      this._useItem(kart);
    }
    // Resolve after all inputs so a shield used this frame can block the wave
    // regardless of grid order, just as in a room.
    for (const source of this.pulses) {
      for (const target of this.karts) {
        if (!target || target === source || target.finished) continue;
        if (target.position.distanceToSquared(source.position) <= RACE_RULES.pulseRadius ** 2 &&
            !differentSection(this.track, source.trackT, target.trackT) &&
            !separated(this.track?.map,source.trackT,source.lateral,target.lateral)) {
          this._hitKart(target, 'spin', 'pulse', source);
        }
      }
    }
  }

  _useItem(kart) {
    const item = kart.item;
    try {
      switch (item) {
        case 'mushroom':
        case 'triple_mushroom':
          kart.applyBoost?.(PHYSICS.mushroomBoostTime, 1);
          break;
        case 'banana': this._spawnBanana(kart); break;
        case 'green_shell': this._spawnShell(kart, 'green_shell'); break;
        case 'red_shell': this._spawnShell(kart, 'red_shell'); break;
        case 'blue_shell': this._spawnBlue(kart); break;
        case 'star': kart.startStar?.(PHYSICS.starTime); break;
        case 'lightning': this._lightning(kart); break;
        case 'coin_pouch':
          kart.collectCoins(2);
          kart.applyBoost(RACE_RULES.pouchBoost);
          break;
        case 'shield': kart.shieldTimer = RACE_RULES.shieldTime; break;
        case 'magnet': kart.magnetTimer = RACE_RULES.magnetTime; break;
        case 'pulse': this.pulses.push(kart); break;
        default: return;
      }
    } catch (err) {
      console.error('[items] use failed', item, err);
      return;
    }
    this._consumeSlot(kart);
    bus.emit('item:use', { kart, item: item === 'triple_mushroom' ? 'mushroom' : item });
  }

  _consumeSlot(kart) {
    this._getState(kart).cooldown = USE_COOLDOWN;
    if (kart.item === 'triple_mushroom' && kart.itemCount > 1) {
      kart.itemCount--;
    } else {
      kart.item = kart.reserveItem ?? null;
      kart.itemCount = kart.reserveItemCount ?? 0;
      kart.reserveItem = null;
      kart.reserveItemCount = 0;
      const pending = this.roulettes.get(kart);
      if (pending?.slot === 1) pending.slot = 0;
    }
  }

  _lightning(by) {
    bus.emit('item:lightning', { by });
    for (const k of this.karts) {
      if (!k || k === by) continue;
      if (!k.applyHit?.('shrink')) continue;
      if (k.trailingItem) this.syncTrailingItem(k, null);
      k.item = null; k.itemCount = 0;
      k.reserveItem = null; k.reserveItemCount = 0;
      this.roulettes.delete(k);
      bus.emit('item:hit', { kart: k, item: 'lightning', by });
    }
  }

  // ------------------------------------------------------------------ pools
  _acquire(type) {
    const list = this.pools.get(type);
    let h = list && list.length ? list.pop() : null;
    if (!h) h = buildItemVisual(type);
    h.visible = true;
    h.name = '';
    h.scale.setScalar(1);
    h.rotation.set(0, 0, 0);
    this.group.add(h);
    return h;
  }

  _release(holder) {
    if (!holder) return;
    this.group.remove(holder);
    const type = holder.userData.type;
    if (!this.pools.has(type)) this.pools.set(type, []);
    this.pools.get(type).push(holder);
  }

  _groundHeight(pos, e) {
    const tr = this.track;
    if (!tr?.getSurfaceInfo) return pos.y;
    try {
      const info = tr.getSurfaceInfo(pos, e ? e.t : undefined);
      if (info) {
        if (e && Number.isFinite(info.t)) { e.t = info.t; e.lat = info.lateral; e.surface = info.surface; }
        if (Number.isFinite(info.height)) return info.height + (tr.itemLift?.(info.t) ?? 0);
      }
    } catch (_) { /* ignore */ }
    return pos.y;
  }

  _makeEntity(type, owner, pos) {
    const e = {
      type, owner, dead: false, age: 0,
      pos: pos.clone(), previous: pos.clone(), vel: new THREE.Vector3(),
      t: Number.isFinite(owner?.trackT) ? owner.trackT : undefined, lat: owner?.lateral,
      bounces: 0, life: 0, flying: false,
      holder: this._acquire(type),
      target: null, phase: 'travel', hoverTimer: 0, spin: Math.random() * 6,
      radius: type === 'banana' ? BANANA_RADIUS : SHELL_RADIUS,
    };
    e.hazard = { position: e.pos, radius: e.radius, type, velocity: e.vel, owner };
    e.holder.position.copy(e.pos);
    this.entities.push(e);
    this._enforceCaps(type);
    return e;
  }

  _enforceCaps(type) {
    const cap = type === 'banana' ? MAX_BANANAS : MAX_SHELLS;
    let count = 0;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.dead) continue;
      const isBanana = e.type === 'banana';
      if ((type === 'banana') !== isBanana) continue;
      count++;
      if (count > cap) this._kill(e, true);
    }
  }

  _spawnBanana(kart) {
    const fwd = kartForward(kart, _v1);
    const throwForward = !!kart.input?.throwForward;
    const r = kartRadius(kart);
    if (throwForward) {
      _v2.copy(kart.position).addScaledVector(fwd, r + 1.2);
      _v2.y += 1.2;
      const e = this._makeEntity('banana', kart, _v2);
      e.flying = true;
      e.vel.copy(fwd).multiplyScalar(Math.max(0, finite(kart.speed)) + 24);
      e.vel.y = 11;
    } else {
      _v2.copy(kart.position).addScaledVector(fwd, -(r + 1.1));
      const e = this._makeEntity('banana', kart, _v2);
      e.pos.y = this._groundHeight(e.pos, e);
      e.holder.rotation.y = Math.random() * Math.PI * 2;
    }
  }

  _spawnShell(kart, type) {
    const fwd = kartForward(kart, _v1);
    const back = !!kart.input?.lookBack;
    const dir = back ? -1 : 1;
    const r = kartRadius(kart);
    _v2.copy(kart.position).addScaledVector(fwd, dir * (r + SHELL_RADIUS + 0.6));
    const e = this._makeEntity(type, kart, _v2);
    e.pos.y = this._groundHeight(e.pos, e) + SHELL_HOVER;
    const base = Math.max(0, finite(kart.speed) * (back ? 0 : 1));
    const speed = (type === 'red_shell' ? RED_SPEED : GREEN_SPEED) + base * 0.35;
    e.vel.copy(fwd).multiplyScalar(dir * speed);
    e.speed = speed;
    if (type === 'red_shell') {
      e.target = back ? null : this._kartAhead(kart);
      e.homing = !back;
    }
  }

  _spawnBlue(kart) {
    _v2.copy(kart.position);
    _v2.y += 2.5;
    const e = this._makeEntity('blue_shell', kart, _v2);
    if (!Number.isFinite(e.t)) {
      try { e.t = this.track.getSurfaceInfo(kart.position)?.t ?? 0; } catch (_) { e.t = 0; }
    }
    e.phase = 'rise';
    e.alt = 2.5;
    e.target = this._leader(kart);
  }

  _leader(owner) {
    let best = null, bestScore = -Infinity;
    for (const k of this.karts) {
      if (!k || k === owner || k.finished) continue;
      let score;
      if (Number.isFinite(k.place)) score = -k.place * 1000;
      else if (Number.isFinite(k.raceProgress)) score = k.raceProgress;
      else score = finite(k.trackT);
      if (score > bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  _kartAhead(kart) {
    if (Number.isFinite(kart.place) && kart.place > 1) {
      for (const k of this.karts) if (k && k !== kart && k.place === kart.place - 1) return k;
    }
    if (Number.isFinite(kart.place) && kart.place === 1) return null;
    // fallback: nearest kart in front
    const fwd = kartForward(kart, _v3);
    let best = null, bestD = Infinity;
    for (const k of this.karts) {
      if (!k || k === kart || !k.position || differentSection(this.track, kart.trackT, k.trackT)) continue;
      _v2.subVectors(k.position, kart.position);
      if (_v2.dot(fwd) <= 0) continue;
      const d = _v2.lengthSq();
      if (d < bestD) { bestD = d; best = k; }
    }
    return best;
  }

  // ------------------------------------------------------------------ simulation
  _updateEntities(dt) {
    const ents = this.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.dead) continue;
      e.previous.copy(e.pos);
      e.age += dt;
      switch (e.type) {
        case 'banana': this._simBanana(e, dt); break;
        case 'green_shell': this._simShell(e, dt, false); break;
        case 'red_shell': this._simShell(e, dt, true); break;
        case 'blue_shell': this._simBlue(e, dt); break;
        default: break;
      }
    }
    this._collide();
    // compact
    let w = 0;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.dead) this._release(e.holder);
      else ents[w++] = e;
    }
    ents.length = w;
  }

  _simBanana(e, dt) {
    if (e.flying) {
      e.vel.y -= PHYSICS.gravity * 0.8 * dt;
      e.pos.addScaledVector(e.vel, dt);
      const wall = this._wall(e);
      if (wall) {
        _v1.copy(wall.normal); _v1.y = 0; _v1.normalize();
        e.pos.addScaledVector(_v1, wall.depth);
        const vn = e.vel.dot(_v1);
        if (vn < 0) e.vel.addScaledVector(_v1, -1.6 * vn);
      }
      const g = this._groundHeight(e.pos, e);
      if (e.pos.y <= g && e.vel.y < 0) { e.pos.y = g; e.flying = false; e.vel.set(0, 0, 0); }
      e.holder.rotation.x += dt * 9;
    } else {
      // Dropped peels stay on the moving deck after they have settled.
      if (this.track?.onBridge?.(e.t)) e.pos.y = this._groundHeight(e.pos, e);
      e.holder.rotation.x *= Math.max(0, 1 - dt * 12);
      // settle wobble right after dropping
      if (e.age < 0.6) e.holder.scale.setScalar(1 + Math.sin(e.age * 18) * 0.15 * (1 - e.age / 0.6));
      else e.holder.scale.setScalar(1);
    }
    e.holder.position.copy(e.pos);
  }

  _wall(e) {
    const tr = this.track;
    if (!tr?.resolveWall) return null;
    try {
      const w = tr.overpass ? tr.resolveWall(e.pos, e.radius, undefined, e.lat, e.t) : tr.resolveWall(e.pos, e.radius);
      if (w && w.normal && Number.isFinite(w.depth)) return w;
    } catch (_) { /* ignore */ }
    return null;
  }

  _simShell(e, dt, isRed) {
    e.life += dt;
    const maxLife = isRed ? RED_LIFE : GREEN_LIFE;
    if (e.life > maxLife) { this._kill(e, true); return; }

    if (isRed && e.homing && e.age > 0.18) this._steerRed(e, dt);

    const steps = Math.max(1, Math.ceil((e.vel.length() * dt) / 1.2));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      e.pos.x += e.vel.x * sdt;
      e.pos.z += e.vel.z * sdt;
      const wall = this._wall(e);
      if (wall) {
        _v1.copy(wall.normal); _v1.y = 0;
        if (_v1.lengthSq() < 1e-6) continue;
        _v1.normalize();
        e.pos.addScaledVector(_v1, wall.depth + 0.02);
        const vn = e.vel.x * _v1.x + e.vel.z * _v1.z;
        if (vn < 0) {
          e.vel.x -= 2 * vn * _v1.x;
          e.vel.z -= 2 * vn * _v1.z;
          e.bounces++;
          if (!isRed && e.bounces > GREEN_BOUNCES) { this._kill(e, true); return; }
          if (isRed && !e.homing) { this._kill(e, true); return; }
        }
      }
    }
    const canFall = !this.track?.overpass || e.surface === 'jump' || e.vel.y < 0;
    const g = this._groundHeight(e.pos, e) + SHELL_HOVER;
    // Follow descending decks. A shell launched from a ramp may still fall.
    if (canFall && !this.track?.itemLift?.(e.t) && e.pos.y > g + 0.05) { e.vel.y -= PHYSICS.gravity * dt; e.pos.y += e.vel.y * dt; if (e.pos.y < g) { e.pos.y = g; e.vel.y = 0; } }
    else { e.pos.y = g; e.vel.y = 0; }
    e.spin += dt * 16;
    const h = e.holder;
    h.position.copy(e.pos);
    h.rotation.set(0, e.spin, 0);
  }

  _projectileLine(track,t,lat) {
    if (!track.onFork?.(t)) return track.getPointAt(t);
    const side = lat<track.branches.mid ? -1 : 1;
    return track.getLanePoint(t, (track.branches.mid+side*13.2)*.5);
  }

  _steerRed(e, dt) {
    const tr = this.track;
    let tgt = e.target;
    if (tgt && (tgt.finished && tgt.place == null)) tgt = null;
    const desired = _v1;
    let direct = false;
    if (tgt && tgt.position) {
      _v2.subVectors(tgt.position, e.pos); _v2.y = 0;
      const d = _v2.length();
      if (d < RED_DIRECT_DIST && !differentSection(tr, e.t, tgt.trackT)) { desired.copy(_v2); direct = true; }
    }
    if (!direct) {
      if (tr?.getPointAt && Number.isFinite(e.t) && Number.isFinite(tr.length) && tr.length > 0) {
        const la = 14 / tr.length;
        try {
          const t=wrap01(e.t + la);
          const p = this._projectileLine(tr,t,e.lat ?? tgt?.lateral);
          if (p) desired.set(p.x - e.pos.x, 0, p.z - e.pos.z);
          else desired.copy(e.vel);
        } catch (_) { desired.copy(e.vel); }
      } else if (tgt && tgt.position) {
        desired.subVectors(tgt.position, e.pos); desired.y = 0;
      } else desired.copy(e.vel);
    }
    desired.y = 0;
    if (desired.lengthSq() < 1e-6) return;
    const cur = Math.atan2(e.vel.x, e.vel.z);
    const want = Math.atan2(desired.x, desired.z);
    let diff = want - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = (direct ? RED_TURN * 1.6 : RED_TURN) * dt;
    const na = cur + Math.max(-turn, Math.min(turn, diff));
    const sp = e.speed || RED_SPEED;
    e.vel.x = Math.sin(na) * sp;
    e.vel.z = Math.cos(na) * sp;
  }

  _simBlue(e, dt) {
    e.life += dt;
    const tr = this.track;
    // The launcher may overtake the target while the shell is in flight.
    const tgt = this._leader(e.owner);
    if (!tgt?.position) { e.dead = true; return; }
    if (tgt !== e.target && e.phase === 'hover') e.phase = 'seek';
    e.target = tgt;
    e.spin += dt * 10;
    if (e.life > BLUE_LIFE) { this._explodeBlue(e); return; }

    if ((e.phase === 'seek' || e.phase === 'hover') && differentSection(tr, e.t, tgt.trackT)) e.phase = 'travel';
    if (e.phase === 'rise') {
      e.alt = Math.min(BLUE_ALT, e.alt + dt * 12);
      if (e.alt >= BLUE_ALT - 0.01) e.phase = 'travel';
    }
    if (e.phase === 'rise' || e.phase === 'travel') {
      _v2.subVectors(tgt.position, e.pos); _v2.y = 0;
      const dist = _v2.length();
      if (dist < 22 && !differentSection(tr, e.t, tgt.trackT)) { e.phase = 'seek'; }
      else if (tr?.getPointAt && Number.isFinite(tr.length) && tr.length > 0) {
        e.t = wrap01(finite(e.t) + (BLUE_SPEED * dt) / tr.length);
        let p = null;
        try { p = this._projectileLine(tr,e.t,tgt.lateral); } catch (_) { p = null; }
        if (p) {
          // blend toward centerline point (smooth)
          const k = Math.min(1, dt * 8);
          e.pos.x += (p.x - e.pos.x) * k;
          e.pos.z += (p.z - e.pos.z) * k;
          const lift = (tr.bridgeHeight?.(e.t) ?? 0) + (tr.itemLift?.(e.t) ?? 0);
          e.pos.y += (p.y + lift + e.alt - e.pos.y) * k;
        }
      } else {
        _v2.normalize();
        e.pos.addScaledVector(_v2, BLUE_SPEED * dt);
      }
    }
    if (e.phase === 'seek') {
      e.t = finite(tgt.trackT, e.t);
      _v2.subVectors(tgt.position, e.pos); _v2.y = 0;
      const dist = _v2.length();
      const step = Math.min(dist, (BLUE_SPEED * 0.9 + finite(tgt.speed) * 0.5) * dt);
      if (dist > 1e-3) e.pos.addScaledVector(_v2.normalize(), step);
      e.pos.y += (tgt.position.y + BLUE_ALT - e.pos.y) * Math.min(1, dt * 5);
      if (dist < 2.0) { e.phase = 'hover'; e.hoverTimer = 0; }
    }
    if (e.phase === 'hover') {
      e.t = finite(tgt.trackT, e.t);
      e.hoverTimer += dt;
      const f = e.hoverTimer / BLUE_HOVER_TIME;
      const ang = e.hoverTimer * 9;
      const rad = 1.4 * (1 - f);
      e.pos.x = tgt.position.x + Math.cos(ang) * rad;
      e.pos.z = tgt.position.z + Math.sin(ang) * rad;
      const alt = BLUE_ALT * (1 - f) + 1.6 * f + Math.sin(e.hoverTimer * 20) * 0.1;
      e.pos.y = tgt.position.y + alt;
      e.spin += dt * 20 * f;
      if (f >= 1) { this._explodeBlue(e); return; }
    }
    const h = e.holder;
    h.position.copy(e.pos);
    h.rotation.set(Math.sin(e.life * 6) * 0.2, e.spin, Math.cos(e.life * 5) * 0.2);
  }

  _explodeBlue(e) {
    // On target after hovering, or at the current position on timeout.
    const pos = (e.phase === 'hover' && e.target?.position) ? _v3.copy(e.target.position) : _v3.copy(e.pos);
    if (e.phase !== 'hover') pos.y = this._groundHeight(pos, this.track?.overpass ? e : null);
    bus.emit('item:explode', { position: pos.clone(), radius: BLUE_RADIUS, kind: 'blue_shell', owner: e.owner });
    for (const k of this.karts) {
      if (!k?.position || k === e.owner || k.finished) continue;
      const dx = k.position.x - pos.x, dz = k.position.z - pos.z, dy = k.position.y - pos.y;
      if (dx * dx + dz * dz < BLUE_RADIUS * BLUE_RADIUS && Math.abs(dy) < 6 &&
          !differentSection(this.track, e.t, k.trackT)) this._hitKart(k, 'tumble', 'blue_shell', e.owner);
    }
    e.dead = true;
  }

  _hitKart(kart, kind, item, by) {
    // A blocked projectile is spent, but must not trigger the hit effects.
    const shield = kart.shieldTimer;
    if (!kart.applyHit?.(kind)) return shield > 0 && kart.shieldTimer === 0;
    bus.emit('item:hit', { kart, item, by });
    return true;
  }

  _kill(e, fx) {
    if (e.dead) return;
    e.dead = true;
    if (fx && e.type !== 'banana') bus.emit('item:explode', { position: e.pos.clone(), radius: 1.6, kind: 'small' });
  }

  _collide() {
    const ents = this.entities;
    const karts = this.karts;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.dead || e.type === 'blue_shell') continue;
      if (e.type === 'banana' && e.flying && e.vel.y > 0) continue;
      const shell = e.type === 'green_shell' || e.type === 'red_shell';
      // vs karts
      for (const k of karts) {
        if (!k || !k.position || k.respawnTimer > 0) continue;
        if (k === e.owner && e.age < OWNER_GRACE) continue;
        if (differentSection(this.track, e.t, k.trackT)) continue;
        const chassisHit = itemChassisContact(e, k, shell);
        if (shell && k !== e.owner && !k.itemUseBlocked) {
          const held = this.trailing.get(k);
          if (held) {
            const guardHit = shellContact(e, held.position, e.radius + 0.65, 1.3);
            if (guardHit < Infinity && guardHit <= chassisHit) {
              _v3.copy(held.position);
              this.syncTrailingItem(k, null);
              this._consumeSlot(k);
              this._kill(e, false);
              bus.emit('item:block', { kart: k, position: _v3 });
              break;
            }
          }
        }
        if (chassisHit === Infinity) continue;
        if (finite(k.starTimer) > 0) {
          // starred karts smash items
          e.dead = true;
          bus.emit('item:explode', { position: e.pos.clone(), radius: 1.4, kind: 'small' });
          break;
        }
        if (!this._hitKart(k, e.type === 'banana' ? 'spin' : 'tumble', e.type, e.owner)) continue;
        this._kill(e, true);
        break;
      }
      if (e.dead) continue;
      // shells vs other items
      if (e.type === 'banana') continue;
      for (let j = 0; j < ents.length; j++) {
        if (j === i) continue;
        const o = ents[j];
        if (o.dead || o.type === 'blue_shell') continue;
        if (o.type === 'banana' && o.flying) continue;
        if (e.age < 0.1 && o.owner === e.owner && o.type !== 'banana') continue;
        const r = e.radius + o.radius;
        const dx = o.pos.x - e.pos.x, dz = o.pos.z - e.pos.z, dy = o.pos.y - e.pos.y;
        if (dx * dx + dz * dz < r * r && Math.abs(dy) < 1.5 && !differentSection(this.track, e.t, o.t)) {
          this._kill(e, true);
          o.dead = true;
          break;
        }
      }
    }
  }
}
