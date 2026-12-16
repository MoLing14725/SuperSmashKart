// Turbo Kart Rally — bootstrap, renderer, post-processing, game state machine and main loop.
import * as THREE from 'three';
import { createRaceRenderer } from './rendering.js';
import { DEFAULT_MATERIAL_OPTIONS, loadMaterialAssets, readMaterialOptions } from './material-options.js';
import { bus } from './events.js';
import { CHARACTERS, ITEM_TRAIL_DISTANCE, ITEM_TRAIL_HEIGHT, RACE, PHYSICS } from './config.js';
import { RaceManager } from './race.js';
import { RaceCoins } from './coins.js';
import { roundLabel } from './course-draw.js';
import { HUD } from './hud.js';
import { TouchControls } from './touch-controls.js';
import { Menu } from './menu.js';
import { PAINTS } from './equipment.js';
import { garagePreview } from './garage-preview.js';
import { AudioEngine } from './audio.js';
import { OnlineRace } from './online-race.js';
import { t, language, lapCount, driveLabel } from './i18n.js';
import { CIRCUITS, ENGINE_CLASSES } from './online-settings.js';
import { botKit, CLASS_SPEED, RACE_RULES, nextCourseStage, courseLaps } from './race-rules.js';

document.documentElement.lang = language;

// ---------------------------------------------------------------------------------------------
// Error isolation: one failing subsystem must never freeze the loop. Log once per error type.
// ---------------------------------------------------------------------------------------------
const seenErrors = new Set();
function report(tag, err) {
  const key = tag + '|' + (err && err.message);
  if (seenErrors.has(key)) return;
  seenErrors.add(key);
  console.error(`[${tag}]`, err);
}
function safe(tag, fn) {
  try { return fn(); } catch (err) { report(tag, err); return undefined; }
}

// ---------------------------------------------------------------------------------------------
// Renderer / camera / post
// ---------------------------------------------------------------------------------------------
const canvas = document.getElementById('game-canvas');
const gameRoot = document.getElementById('game-root');
const uiRoot = document.getElementById('ui-root');
const { renderer, camera, fallbackScene, composer, renderPass, resize } = createRaceRenderer(canvas);
const materialOptions = readMaterialOptions() ?? DEFAULT_MATERIAL_OPTIONS;
const materialAssets = {};
const GROUND_WAIT_MS = 3000;
const RACE_ASSET_WAIT_MS = 8000;
let groundLoading = Promise.resolve();
let raceMaterialsLoading;
let pausedViewDirty = true;
let viewportWidth = 0;
let viewportPixelRatio = 0;

function onResize() {
  const { width } = gameRoot.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  if (!width || (width === viewportWidth && pixelRatio === viewportPixelRatio)) return;
  viewportWidth = width;
  viewportPixelRatio = pixelRatio;
  const scale = width / uiRoot.offsetWidth;
  uiRoot.style.setProperty('--ui-scale', scale);
  resize(width, uiRoot.offsetHeight * scale, pixelRatio);
  pausedViewDirty = true;
}
onResize();
new ResizeObserver(onResize).observe(gameRoot);
window.addEventListener('resize', onResize);
canvas.addEventListener('webglcontextrestored', () => { pausedViewDirty = true; });

// ---------------------------------------------------------------------------------------------
// Modules from other agents are loaded dynamically so a broken file degrades instead of killing the game.
// ---------------------------------------------------------------------------------------------
const mods = {};
async function loadModules() {
  const specs = {
    track: './track.js', kart: './kart.js', ai: './ai.js', input: './input.js',
    items: './items.js', effects: './effects.js', models: './models.js', camera: './camera.js',
  };
  await Promise.all(Object.entries(specs).map(async ([k, p]) => {
    try { mods[k] = await import(p); } catch (e) { console.error(`[main] failed to load ${p}`, e); }
  }));
}

// ---- fallbacks -------------------------------------------------------------------------------
function fallbackKartModel(character) {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: character ? character.color : 0xff0000 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.4), mat);
  body.position.y = 0.5; body.castShadow = true; root.add(body);
  const anchors = {};
  for (const [n, x, y, z] of [['exhaustL', 0.4, 0.5, -1.3], ['exhaustR', -0.4, 0.5, -1.3], ['wheelRL', 0.8, 0.3, -0.8], ['wheelRR', -0.8, 0.3, -0.8],
    ['wheelFL', 0.8, 0.3, 0.8], ['wheelFR', -0.8, 0.3, 0.8], ['itemHold', 0, ITEM_TRAIL_HEIGHT, -ITEM_TRAIL_DISTANCE]]) {
    const o = new THREE.Object3D(); o.position.set(x, y, z); root.add(o); anchors[n] = o;
    if (n.startsWith('exhaust')) o.rotation.y = Math.PI;
  }
  return { root, anchors, animate() {}, setShrunk(s) { root.scale.setScalar(s); }, dispose() { body.geometry.dispose(); mat.dispose(); } };
}
function makeKartModel(character, kit = 0, paint) {
  if (mods.models && mods.models.createKartModel) {
    try { return mods.models.createKartModel(character, kit, paint); } catch (e) { report('models.createKartModel', e); }
  }
  return fallbackKartModel(character);
}

class FallbackAI {
  constructor(kart, track) { this.kart = kart; this.track = track; }
  update() {
    const k = this.kart, tr = this.track;
    const p = tr.getPointAt(((k.trackT || 0) + 25 / (tr.length || 2000)) % 1);
    const dx = p.x - k.position.x, dz = p.z - k.position.z;
    const want = Math.atan2(dx, dz);
    let d = want - k.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    k.input = { throttle: 1, brake: 0, steer: THREE.MathUtils.clamp(-d * 2, -1, 1), drift: false, item: !!k.item && Math.random() < 0.01, lookBack: false };
  }
}

class FallbackCamera {
  constructor(cam) { this.cam = cam; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); }
  snap(k) { this._target(k, this.pos, this.look); this.cam.position.copy(this.pos); this.cam.lookAt(this.look); }
  _target(k, pos, look) {
    const h = k.heading || 0;
    pos.set(k.position.x - Math.sin(h) * 9, k.position.y + 4, k.position.z - Math.cos(h) * 9);
    look.set(k.position.x + Math.sin(h) * 4, k.position.y + 1.2, k.position.z + Math.cos(h) * 4);
  }
  update(dt, k) {
    const p = new THREE.Vector3(), l = new THREE.Vector3();
    this._target(k, p, l);
    const a = 1 - Math.exp(-dt * 6);
    this.pos.lerp(p, a); this.look.lerp(l, a);
    this.cam.position.copy(this.pos); this.cam.lookAt(this.look);
  }
}

// ---------------------------------------------------------------------------------------------
// UI + audio
// ---------------------------------------------------------------------------------------------
const audio = new AudioEngine();
const hud = new HUD(uiRoot);
let touch = null;
const sdk = window.ShortGame;
const menu = new Menu(uiRoot, {
  palmTrack: () => world?.track,
  onStart: (settings) => startRace(settings),
  onResume: () => resume(),
  onRestart: () => { menu.hideAll(); startRace(lastSettings); },
  onQuit: () => goToTitle(),
  onScreen: (s) => setState(s),
  onOnline: sdk?.player?.get ? () => {
    menu.showSelect('online');
    setState('select');
  } : null,
  onOnlineStart: settings => {
    menu.hideAll();
    online.open(settings);
  },
  onlineDialog: () => online && !online.overlay.hidden ? online.overlay : null,
});
const online = sdk?.player?.get ? new OnlineRace(uiRoot, sdk, {
  onOverlay: updateTouchControls,
  chooseCourse: picker => menu.showCourses(picker),
  portrait: character => menu.portrait(character),
  start: snapshot => startOnlineRace(snapshot),
  showSeries(snapshot, clock) {
    raceLoad++;
    hud.hide(); hud.hideResults();
    hideIntroCard();
    resultsShown = false;
    audio.stopMusic();
    setState('loading');
    menu.showDraw(snapshot.data.series, clock, null, snapshot.data.staging.phase === 'break' ? snapshot : null);
  },
  leave: configure => goToTitle(configure),
  back: () => menu.showSelect('online'),
  lobby: () => {
    raceLoad++;
    finishGameplay();
    hud.hide(); hud.hideResults();
    menu.hideAll(); setState('select');
  },
}) : null;
let input = null;

// ---------------------------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------------------------
let state = 'boot';
let prevState = null;
let world = null;
let raceLoad = 0;
let lastSettings = { characterIndex: 0, difficulty: 'normal', driveMode: 'manual' };
let introTimer = 0;
let resultsShown = false;
let gameplayActive = false;
let time = 0;
const clock = new THREE.Clock();
const NEUTRAL = Object.freeze({ throttle: 0, brake: 0, steer: 0, drift: false, item: false, lookBack: false });

function setState(s) {
  if (state === s) return;
  state = s;
  document.body.dataset.state = s;
  updateTouchControls();
  bus.emit('game:state', { state: s });
}

function updateTouchControls() {
  touch?.setActive((state === 'countdown' || state === 'racing') && (!online || online.overlay.hidden));
}

function finishGameplay() {
  if (!gameplayActive) return;
  gameplayActive = false;
  window.ShortGame?.finish();
}

const RACE_STATES = new Set(['intro', 'countdown', 'racing', 'finished']);

// ---------------------------------------------------------------------------------------------
// World lifecycle
// ---------------------------------------------------------------------------------------------
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

function buildWorld({ mode, characterIndex = 0, kit = 0, paint, difficulty = 'normal', driveMode = 'manual', map, room = null }) {
  if (!mods.track || !mods.track.createTrack) throw new Error('track.js unavailable');
  if (!mods.kart || !mods.kart.Kart) throw new Error('kart.js unavailable');
  const circuit = room?.data?.map ?? map;
  const laps = courseLaps(circuit);
  const w = { mode, difficulty, laps, driveMode, room, karts: [], ais: [], playerAI: null, player: null, scene: new THREE.Scene() };
  w.track = mods.track.createTrack(w.scene, renderer, circuit);
  w.track.setMaterials(materialOptions, materialAssets);

  // roster: attract mode = every character in order (kart index == character index)
  let chars;
  if (room) chars = room.data.racers.map(racer => CHARACTERS[racer.characterIndex]);
  else if (mode === 'race') {
    const others = shuffle(CHARACTERS.filter((_, i) => i !== characterIndex));
    chars = [CHARACTERS[characterIndex], ...others];
  } else chars = CHARACTERS.slice();

  const { Kart } = mods.kart;
  const seed = room ? 0 : Math.floor(Math.random() * 3125);
  let cpu = 0;
  for (let i = 0; i < (room ? chars.length : RACE.racers); i++) {
    const character = chars[i % chars.length];
    const isPlayer = mode === 'race' && i === (room?.seat ?? 0);
    const loadout = room ? room.data.racers[i].kit : isPlayer ? kit : botKit(seed,cpu++);
    const color = room ? room.data.racers[i].paint : isPlayer ? paint : null;
    const palette = ((room?.data.kitSeed ?? seed) + 3 * i) % PAINTS.length;
    const model = makeKartModel(character, loadout, color ?? PAINTS[isPlayer && !room ? 0 : palette][0]);
    if (materialOptions.paint && materialAssets.paint) model.setPaintReflection?.(materialAssets.paint);
    const kart = new Kart({ scene: w.scene, track: w.track, character, isPlayer, index: i, model, smartSteering: driveMode === 'assist' });
    if (isPlayer) kart.maxSpeedScale = CLASS_SPEED[difficulty] ?? 1;
    if (room) kart.onlineName = room.data.racers[i].name;
    w.karts.push(kart);
    if (isPlayer) w.player = kart;
  }

  // grid order: player mid-pack (slot 4 or 5), others shuffled
  const gridOrder = room ? w.karts : new Array(RACE.racers);
  if (!room) {
    const rest = shuffle(w.karts.filter((k) => k !== w.player));
    if (w.player) {
      const slot = 4 + ((Math.random() * 2) | 0);
      gridOrder[slot] = w.player;
    }
    for (let i = 0; i < gridOrder.length; i++) if (!gridOrder[i]) gridOrder[i] = rest.shift();
  }

  w.race = new RaceManager({ track: w.track, karts: w.karts, player: w.player, laps, silent: mode !== 'race' });
  w.race.placeOnGrid(gridOrder);
  w.track.attachKarts?.(w.karts);
  if (mode === 'race') w.coins = new RaceCoins(w.scene, w.track, room ? null : w.race);

  const AIClass = (mods.ai && mods.ai.AIDriver) || null;
  for (const k of room ? [] : w.karts) {
    if (k === w.player) continue;
    let ai = null;
    if (AIClass) ai = safe('ai.ctor', () => new AIClass(k, w.track, { difficulty: mode === 'race' ? difficulty : 'hard' }));
    w.ais.push(ai || new FallbackAI(k, w.track));
  }

  if (mods.items && mods.items.ItemSystem) w.items = safe('items.ctor', () => new mods.items.ItemSystem({ scene: w.scene, track: w.track, karts: room ? [] : w.karts }));
  if (mods.effects && mods.effects.Effects) w.effects = safe('effects.ctor', () => new mods.effects.Effects(w.scene, camera));
  w.chase = (mods.camera && mods.camera.ChaseCamera && safe('camera.ctor', () => new mods.camera.ChaseCamera(camera))) || new FallbackCamera(camera);
  w.ctx = { karts: w.karts, player: w.player || w.karts[0], itemSystem: w.items || null, coins: w.coins, race: w.race, time: 0 };
  if (w.player) safe('camera.snap', () => w.chase.snap(w.player));

  renderPass.scene = w.scene;
  return w;
}

function disposeWorld() {
  const w = world;
  world = null;
  renderPass.scene = fallbackScene;
  if (!w) return;
  w.garage?.dispose();
  safe('dispose.items', () => w.items && w.items.dispose && w.items.dispose());
  safe('dispose.coins', () => w.coins?.dispose());
  safe('dispose.effects', () => w.effects && w.effects.dispose && w.effects.dispose());
  for (const k of w.karts) safe('dispose.kart', () => k.dispose && k.dispose());
  safe('dispose.track', () => w.track && w.track.dispose && w.track.dispose());
  safe('dispose.race', () => w.race && w.race.dispose());
  safe('dispose.ai', () => { for (const a of [...w.ais, w.playerAI]) a && a.dispose && a.dispose(); });
  safe('dispose.chase', () => w.chase && w.chase.dispose && w.chase.dispose());
  // sweep anything left in the scene graph
  safe('dispose.scene', () => {
    const seen = new Set();
    const dispTex = (m) => {
      for (const key in m) {
        const v = m[key];
        if (v && v.isTexture && !seen.has(v)) { seen.add(v); v.dispose(); }
      }
    };
    w.scene.traverse((o) => {
      if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) if (!seen.has(m)) { seen.add(m); dispTex(m); m.dispose(); }
      if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose();
    });
    if (w.scene.background && w.scene.background.isTexture) w.scene.background.dispose();
    if (w.scene.environment && w.scene.environment.isTexture) w.scene.environment.dispose();
    w.scene.clear();
  });
  renderer.renderLists.dispose();
}

// ---------------------------------------------------------------------------------------------
// Flow
// ---------------------------------------------------------------------------------------------
function buildAttract() {
  disposeWorld();
  try {
    world = buildWorld({ mode: 'attract' });
    world.race.startImmediately();
    // stagger: let them drive for a few seconds instantly so the title shows a spread-out pack
    attractCam.targetIndex = 0; attractCam.switchT = 0;
    uiRoot.classList.remove('no-world');
  } catch (e) {
    report('attract', e);
    disposeWorld();
    uiRoot.classList.add('no-world');
  }
}

function goToTitle(configure = false) {
  const load = ++raceLoad;
  finishGameplay();
  hud.hide(); hud.hideResults();
  audio.setPaused(false);
  audio.setGameplayActive(false);
  resultsShown = false;
  menu.showLoading();
  setState('loading');
  setTimeout(() => {
    if (load !== raceLoad) return;
    buildAttract();
    if (configure === true) {
      menu.showSelect('online');
      setState('select');
    } else {
      menu.showTitle();
      setState('title');
    }
    audio.playMusic('menu');
  }, 30);
}

async function warmupItemEffects(w, deadline) {
  const vfx = w.effects?.unityVfx;
  if (vfx) {
    await Promise.race([vfx.ready.catch(error => report('effects.load', error)), deadline]);
    if (world !== w) return;
    vfx.finishLoading();
  }
  // The regular render loop has already queued its next frame. Reuse that
  // pass so the shader variants match the actual race render target.
  const restorePickups = w.effects?.warmupPickup();
  const restoreCoins = w.coins.visuals.warmup();
  try {
    await new Promise(resolve => requestAnimationFrame(resolve));
  } finally {
    restorePickups?.();
    restoreCoins();
  }
}

async function prepareRace(load, label, settings, stillCurrent) {
  hud.hide(); hud.hideResults();
  hideIntroCard();
  menu.showLoading(label);
  audio.setPaused(false);
  audio.stopMusic();
  setState('loading');
  // Let the overlay paint before creating the scene. The render loop prewarms it behind the overlay.
  await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
  if (load !== raceLoad || !stillCurrent()) return false;
  const minimum = new Promise(resolve => setTimeout(resolve, RACE_RULES.loadingMinMs));
  let assetTimeout;
  try {
    const assetDeadline = new Promise(resolve => { assetTimeout = setTimeout(resolve, RACE_ASSET_WAIT_MS); });
    const raceMaterials = loadRaceMaterials();
    hud.prepareItems();
    disposeWorld();
    const raceWorld = buildWorld({ mode: 'race', ...settings });
    world = raceWorld;
    const primaryAssets = Promise.all([groundLoading, raceMaterials]);
    await Promise.all([
      minimum,
      warmupItemEffects(raceWorld, assetDeadline),
      Promise.race([primaryAssets, assetDeadline]),
    ]);
    raceWorld.materialsLocked = true;
  } finally { clearTimeout(assetTimeout); }
  return load === raceLoad && stillCurrent();
}

function activatePreparedRace() {
  resultsShown = false;
  introTimer = 0;
  seenErrors.clear();
  hud.reset({ player: world.player, track: world.track, laps: world.laps, roomData: world.room?.data });
  hud.show();
  menu.hideAll();
  audio.setGameplayActive(true);
  uiRoot.classList.remove('no-world');
}

async function startRace(settings) {
  finishGameplay();
  lastSettings = { ...lastSettings, ...settings };
  const load = ++raceLoad;
  try {
    if (!await prepareRace(load, t('getReady'), lastSettings, () => true)) return;
    activatePreparedRace();
    setState('intro');
    showIntroCard();
  } catch (e) {
    if (load !== raceLoad) return;
    report('buildWorld', e);
    menu.showLoading(t('loadFailed'));
    setTimeout(() => { if (load === raceLoad) goToTitle(); }, 2500);
  }
}

async function startOnlineRace(snapshot) {
  const load = ++raceLoad;
  const current = () => online.raceId === snapshot.roomId && online.current?.data?.map === snapshot.data.map;
  const { series, map } = snapshot.data;
  const label = series ? roundLabel(snapshot.data) + ' · ' + t(CIRCUITS[map]) : t('joiningRace');
  try {
    if (!await prepareRace(load, label, { room: snapshot, ...snapshot.config }, current)) return;
    if (online.current.data.staging) {
      menu.showLoading(t('waitingForLoadedRacers'));
      if (!await online.waitUntilLoaded(snapshot.roomId, map) || load !== raceLoad) return;
    }
    world.boostCounts = [];
    world.flightSnapshots = [];
    activatePreparedRace();
    setState('countdown');
    online.apply(world, 0);
    world.chase.snap(world.player);
  } catch (error) {
    if (load !== raceLoad || !current()) return;
    report('online.buildWorld', error);
    menu.hideAll();
    setState('select');
    online.open();
    online.say(t('onlineLoadFailed'));
  }
}

let introCard = null;
function showIntroCard() {
  if (!introCard) introCard = Object.assign(document.createElement('div'), { className: 'intro-card' });
  uiRoot.appendChild(introCard);
  const name = world.track?.name || t('grandCircuit');
  const d = ENGINE_CLASSES[world.difficulty];
  const assistLabel = world.driveMode === 'assist' ? ` · ${driveLabel(world.driveMode).toUpperCase()}` : '';
  introCard.innerHTML = `<div class="ic-sub">${d} · ${lapCount(world.laps).toUpperCase()}${assistLabel}</div><div class="ic-name">${name}</div><div class="ic-skip">${t(touch?.enabled ? 'touchSkip' : 'skipIntro')}</div>`;
  introCard.classList.remove('show'); void introCard.offsetWidth; introCard.classList.add('show');
}
function hideIntroCard() { if (introCard) introCard.classList.remove('show'); }

function beginCountdown() {
  if (state !== 'intro' || !world) return;
  hideIntroCard();
  world.race.startCountdown();
  setState('countdown');
  safe('camera.snap', () => world.chase.snap(world.player));
}

function pause() {
  if (world?.room) { if (!resultsShown) online.open(); return; }
  if (!RACE_STATES.has(state) || resultsShown) return;
  if (world?.player?.trailingItem) world.items?.syncTrailingItem(world.player, null);
  prevState = state;
  pausedViewDirty = true;
  setState('paused');
  menu.showPause();
  audio.setPaused(true);
}
function resume() {
  if (state !== 'paused') return;
  menu.hideAll();
  setState(prevState || 'racing');
  audio.setPaused(false);
  hud.resetFrameSample();
  clock.getDelta();
}

bus.on('race:go', () => {
  if (state === 'countdown' || (state === 'paused' && prevState === 'countdown')) {
    if (state === 'paused') prevState = 'racing'; else setState('racing');
    if (!gameplayActive) window.ShortGame?.start();
    gameplayActive = true;
    audio.playMusic('race');
  }
});
bus.on('race:finish', (d) => {
  if (!world || world.room || !d?.kart?.isPlayer) return;
  setState('finished');
  // hand the player's kart to an AI so it keeps cruising during the finish camera
  const AIClass = mods.ai && mods.ai.AIDriver;
  world.playerAI = (AIClass && safe('ai.player', () => new AIClass(world.player, world.track, { difficulty: 'easy' }))) || new FallbackAI(world.player, world.track);
});
bus.on('race:end', (d) => {
  if (!world || world.mode !== 'race' || world.room || resultsShown) return;
  if (state === 'paused') resume();
  finishGameplay();
  setState('finished');
  resultsShown = true;
  const results = (d && d.results) || world.race.computeResults();
  audio.playMusic('menu');
  hud.showResults(results, {
    laps: world.race.laps,
    onRestart: () => startRace(lastSettings),
    onMenu: () => goToTitle(),
  });
});

// ---------------------------------------------------------------------------------------------
// Global controls
// ---------------------------------------------------------------------------------------------
function toggleMute() {
  const muted = audio.toggleMute();
  touch?.setMuted(muted);
  hud.toast(t(muted ? 'soundOff' : 'soundOn'));
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) {
    toggleMute();
    return;
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
    if (world?.room && !online.overlay.hidden) online.hide();
    else if (state === 'paused') { if (e.code === 'Escape' || e.code === 'KeyP') { bus.emit('ui:back'); resume(); } }
    else if (RACE_STATES.has(state)) pause();
    return;
  }
  if (state === 'intro' && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') && !e.repeat) {
    beginCountdown();
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && state !== 'boot') e.preventDefault();
});
canvas.addEventListener('click', () => { if (state === 'intro') beginCountdown(); });
document.addEventListener('visibilitychange', () => {
  hud.resetFrameSample();
  if (document.hidden && !world?.room && (state === 'racing' || state === 'countdown' || gameplayActive)) pause();
  if (!document.hidden) {
    pausedViewDirty = true;
    clock.getDelta();
  }
});

// ---------------------------------------------------------------------------------------------
// Attract-mode camera (title / select): cinematic orbit around a kart, or around the track centre
// ---------------------------------------------------------------------------------------------
const attractCam = {
  targetIndex: 0, switchT: 0, angle: 0,
  pos: new THREE.Vector3(0, 40, 80), look: new THREE.Vector3(), init: false,
  _p: new THREE.Vector3(), _l: new THREE.Vector3(),
};
function updateAttractCamera(dt) {
  const w = world;
  const ac = attractCam;
  ac.angle += dt * (state === 'select' ? 0.28 : 0.16);
  let target = null;
  if (w && w.karts.length) {
    if (state === 'select') target = w.karts[menu.charIndex] || w.karts[0];
    else {
      ac.switchT -= dt;
      if (ac.switchT <= 0) {
        ac.switchT = 9;
        const st = w.race.standings;
        const pick = st[(Math.random() * Math.min(4, st.length)) | 0];
        ac.targetIndex = w.karts.indexOf(pick);
      }
      target = w.karts[ac.targetIndex] || w.karts[0];
    }
  }
  if (target) {
    const close = state === 'select';
    const r = close ? 7.5 : 14 + Math.sin(ac.angle * 0.7) * 3;
    const h = target.heading || 0;
    const a = h + (close ? Math.PI * 0.75 + Math.sin(ac.angle) * 0.5 : ac.angle);
    ac._p.set(target.position.x + Math.sin(a) * r, target.position.y + (close ? 2.6 : 5 + Math.sin(ac.angle * 0.5) * 2), target.position.z + Math.cos(a) * r);
    ac._l.set(target.position.x, target.position.y + (close ? 1.1 : 1.5), target.position.z);
    // lead by velocity so the exponential smoothing below has no steady-state lag behind a moving kart
    const v = target.velocity;
    if (v) { const lead = 1 / 2.5; ac._p.addScaledVector(v, lead); ac._l.addScaledVector(v, lead); }
  } else {
    let cx = 0, cz = 0, span = 200;
    const mm = w && w.track && w.track.minimap && w.track.minimap.bounds;
    if (mm) { cx = (mm.minX + mm.maxX) / 2; cz = (mm.minZ + mm.maxZ) / 2; span = Math.max(mm.maxX - mm.minX, mm.maxZ - mm.minZ); }
    ac._p.set(cx + Math.cos(ac.angle) * span * 0.6, span * 0.3, cz + Math.sin(ac.angle) * span * 0.6);
    ac._l.set(cx, 0, cz);
  }
  const k = ac.init ? 1 - Math.exp(-dt * 2.5) : 1;
  ac.init = true;
  ac.pos.lerp(ac._p, k); ac.look.lerp(ac._l, k);
  camera.position.copy(ac.pos);
  camera.lookAt(ac.look);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------------------------
let playerInput = null;
const debug = { autopilot: false };

function simulateOnline(w, dt) {
  if (online.current?.roomId !== w.room.roomId) return;
  const { data, phase } = online.current;
  if (phase === 'waiting' || data.staging || data.map !== w.room.data.map) return;
  playerInput = input?.getInput() || NEUTRAL;
  online.send(playerInput);
  online.apply(w, dt, playerInput.throttle);
  time += dt;
  w.coins.update(dt, time, w.karts, w.race, camera, data);
  w.track.update?.(dt, time, camera);
  w.track.setShadowFocus?.(w.player.position);
  w.effects?.update(dt, w.karts);
  if (state === 'countdown' && !data.done) {
    if (data.elapsed > 0) bus.emit('race:go', {});
    else {
      const count = Math.max(1, Math.min(3, Math.ceil((RACE_RULES.countdownMs - data.clock) / 1000)));
      if (count !== w.onlineCountdown) {
        w.onlineCountdown = count;
        bus.emit('race:countdown', { n: count });
      }
    }
  }
  if ((phase === 'ended' || data.done) && !resultsShown) {
    finishGameplay();
    setState('finished');
    resultsShown = true;
    audio.playMusic('menu');
    online.hide();
    hud.showResults(w.race.standings.map(kart => ({
      character: kart.character, name: kart.onlineName, isPlayer: kart === w.player,
      place: kart.place, bestLap: (data.racers[kart.index].bestLap ?? 0) / 1000, time: kart.finishTime,
      dnf: !kart.finished,
    })), { laps: w.laps, cup: data.series ? data : null, seat: w.room.seat, onRestart: () => void online.leave(true), onMenu: () => void online.leave() });
  }
}

function simulate(w, dt, rawDt) {
  const racing = w.mode === 'race';
  const raceDt = racing && w.race.phase === 'racing' ? rawDt : dt;
  const remaining = w.race.finishTimeRemaining;
  // Keep the finish clock accurate on slow frames and stop motion at the deadline.
  if (remaining !== null && raceDt > remaining) dt *= remaining / raceDt;
  time += dt;
  w.ctx.time = time;
  w.track.elapsedMs = 1000 * (w.race.raceTime + (w.race.phase === 'racing' ? raceDt : 0));
  w.track.stage = nextCourseStage(w.track.map,w.track.stage,w.karts);
  const player = w.player;

  // player input (always drain the controller so edge-triggered presses don't queue up)
  if (racing && player) {
    let raw = null;
    if (input) raw = safe('input.getInput', () => input.getInput());
    if (input) safe('input.pause', () => input.consumePressed && input.consumePressed('pause'));
    playerInput = raw || NEUTRAL;
    player.launchThrottle = w.race.phase === 'countdown' ? playerInput.throttle : 0;
    if (debug.autopilot && !w.playerAI && !player.controlsLocked) {
      const AIClass = mods.ai && mods.ai.AIDriver;
      w.playerAI = (AIClass && safe('ai.player', () => new AIClass(player, w.track, { difficulty: 'hard' }))) || new FallbackAI(player, w.track);
    }
    if ((player.finished || debug.autopilot) && w.playerAI) {
      safe('ai.player', () => w.playerAI.update(dt, w.ctx));
    } else if (player.controlsLocked) {
      player.input = { ...NEUTRAL };
    } else {
      player.input = raw || { ...NEUTRAL };
    }
  }

  for (let i = 0; i < w.ais.length; i++) {
    const ai = w.ais[i];
    try { ai.update(dt, w.ctx); } catch (e) { report('ai.update', e); }
  }
  for (let i = 0; i < w.karts.length; i++) {
    try { w.karts[i].update(dt); } catch (e) { report('kart.update', e); }
  }
  if (mods.kart && mods.kart.resolveKartCollisions) safe('resolveKartCollisions', () => mods.kart.resolveKartCollisions(w.karts));
  if (w.coins) safe('coins.update', () => w.coins.update(dt, time, w.karts, w.race, camera));
  if (w.garage) safe('garage.update', () => w.garage.update(dt, menu));
  else if (w.items) safe('items.update', () => w.items.update(dt, time));
  safe('race.update', () => w.race.update(raceDt));
  safe('track.update', () => w.track.update && w.track.update(dt, time, camera));
  if (w.effects) safe('effects.update', () => w.effects.update(dt, w.karts));
  // keep the sun's shadow frustum centred on whatever the camera is following
  const focus = racing ? player : (w.karts[attractCam.targetIndex] || w.karts[0]);
  if (focus && w.track.setShadowFocus) safe('track.setShadowFocus', () => w.track.setShadowFocus(focus.position));

  if (racing && state === 'intro') {
    introTimer += dt;
    if (introTimer > 4.0) beginCountdown();
  }
}

function makeDisplayKart(index, kit, paint) {
  const model = makeKartModel(CHARACTERS[index],kit,paint);
  if (materialOptions.paint && materialAssets.paint) model.setPaintReflection?.(materialAssets.paint);
  return model;
}

function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 1 / 30);
  safe('menu.update', () => menu.update(rawDt, resultsShown ? 'results' : state));
  if (state === 'paused' && !pausedViewDirty) return;

  const w = world;
  if (w) {
    const customizing = w.mode === 'attract' && menu.screen === 'select';
    if (customizing) {
      w.garage ??= garagePreview(w, camera);
      attractCam.targetIndex = menu.charIndex;
      safe('garage.sync', () => w.garage.sync(menu, makeDisplayKart));
    } else if (w.garage) {
      w.garage.dispose();
      w.garage = null;
      attractCam.init = false;
    }
    const running = state !== 'paused' && state !== 'loading' && state !== 'boot';
    if (running) {
      if (w.room) safe('online.update', () => simulateOnline(w, dt));
      else simulate(w, dt, rawDt);
    }

    if (w.mode === 'race' && w.player) {
      if (state !== 'paused') {
        const mode = state === 'intro' ? 'intro' : state === 'countdown' ? 'countdown' : state === 'finished' ? 'finish' : 'race';
        const lookBack = !!(state === 'racing' && playerInput && playerInput.lookBack);
        safe('camera.update', () => w.chase.update(dt, w.player, { lookBack, mode }));
      }
      safe('hud.update', () => hud.update(dt, { player: w.player, karts: w.karts, race: w.race, itemSystem: w.items, track: w.track, time, paused: state === 'paused' }));
    } else if (!customizing) {
      updateAttractCamera(dt);
    }
    safe('audio.update', () => audio.update(dt, { player: w.player, karts: w.karts, camera }));
  } else {
    updateAttractCamera(dt);
    safe('audio.update', () => audio.update(dt, { camera }));
  }

  try {
    if (w?.track.frame) w.track.frame.render(w,camera,composer,dt);
    else composer.render(dt);
    pausedViewDirty = false;
    if (w?.mode === 'race' && hud.active && state !== 'paused' && !document.hidden) {
      hud.recordFrame(rawDt, w.room ? online.ping : null);
    }
  } catch (e) { report('render', e); }
}

// ---------------------------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------------------------
function applyMaterial(key, asset) {
  materialAssets[key] = asset;
  const w = world;
  if (!w || w.materialsLocked) return;
  safe('materials.apply', () => {
    if (key === 'paint') {
      for (const kart of w.karts) kart.model?.setPaintReflection?.(asset);
    } else {
      w.track.setMaterials(materialOptions, materialAssets);
    }
    pausedViewDirty = true;
  });
}

function loadRaceMaterials() {
  return raceMaterialsLoading ??= loadMaterialAssets(renderer, {
    paint: materialOptions.paint && !materialAssets.paint,
    asphalt: materialOptions.asphalt && !materialAssets.asphalt,
  }, applyMaterial).finally(() => { raceMaterialsLoading = undefined; });
}

async function boot() {
  document.body.dataset.state = 'boot';
  menu.showLoading();
  requestAnimationFrame(frame);
  let groundTimeout;
  const ground = loadMaterialAssets(renderer, { ground: materialOptions.ground }, applyMaterial);
  groundLoading = ground;
  const groundBudget = new Promise(resolve => { groundTimeout = setTimeout(resolve, GROUND_WAIT_MS); });
  await Promise.all([loadModules(), Promise.race([ground, groundBudget])]);
  clearTimeout(groundTimeout);
  if (mods.input && mods.input.InputController) input = safe('input.ctor', () => new mods.input.InputController());
  if (input) touch = new TouchControls(uiRoot, input, hud.itemWrap.querySelector('.item-rack'), { pause, mute: toggleMute });
  if (mods.models && mods.models.createCharacterPortrait) {
    const fn = (c) => mods.models.createCharacterPortrait(c);
    safe('portraits', () => menu.setPortraitProvider(fn));
    hud.setPortraitProvider(fn);
  }
  buildAttract();
  menu.showTitle();
  setState('title');
  audio.playMusic('menu');
  online?.ready();
}
boot();

// ---------------------------------------------------------------------------------------------
// Debug / test hook
// ---------------------------------------------------------------------------------------------
window.__game = {
  get state() { return state; },
  get world() { return world; },
  get mods() { return mods; },
  audio, hud, menu, renderer, camera, bus,
  startRace: (s = {}) => startRace({ ...lastSettings, ...s }),
  goToTitle,
  skipIntro: () => beginCountdown(),
  errors: () => [...seenErrors],
  /** Put the player on its final lap just behind the line; drive on to finish. */
  toFinalLap() {
    const w = world; if (!w || !w.player) return;
    w.race.debugSetLap(w.player, w.race.laps);
    if (w.race.laps > 1) bus.emit('race:finalLap', {});
  },
  /** Instantly finish the player's race in the current place. */
  finishPlayer() {
    const w = world; if (!w || !w.player) return;
    w.race.debugSetLap(w.player, w.race.laps + 1);
    w.race._finish(w.player);
  },
  PHYSICS,
  debug,
};
