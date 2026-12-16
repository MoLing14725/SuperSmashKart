// In-race HUD: DOM/CSS overlay in #ui-root plus a couple of small canvases (minimap, speedometer, item icons).
import { bus } from './events.js';
import { ITEMS, CHARACTERS, PHYSICS } from './config.js';
import { RACE_RULES } from './race-rules.js';
import { bridgeSpans, courseOutline, splitCourseMap } from './course-map.js';
import { formatTime } from './race.js';
import { t } from './i18n.js';

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const escapeHtml = value => String(value).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
export const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return s[(v - 20) % 10] || s[v] || s[0];
};
export const PLACE_COLORS = ['#ffd23f', '#e3ecf5', '#f0a162', '#8fdcff', '#8fdcff', '#8fdcff', '#ff8a8a', '#ff6b6b'];

const DRIFT_THRESHOLDS = PHYSICS.driftChargeThresholds;
const DRIFT_ARC_COLORS = ['#67c2ff', '#ffad62', '#daa6ff'];
const DRIFT_READY_LABELS = ['charging', 'miniReady', 'superReady', 'ultraReady'].map(key => t(key));
const resultRank = place => `${place}<small>${ordinal(place)}</small>`;
const SPEEDO_START = Math.PI * 0.75;
const SPEEDO_SWEEP = Math.PI * 1.5;

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}

function restartAnim(e, cls) {
  e.classList.remove(cls);
  void e.offsetWidth; // reflow to restart CSS animation
  e.classList.add(cls);
}

// ---------------------------------------------------------------------------------------------
// Item icon art (canvas, no emoji)
// ---------------------------------------------------------------------------------------------
const iconCache = new Map();
function itemArt(type) {
  if (iconCache.has(type)) return iconCache.get(type);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  // Small, immutable CPU-side sprites. Readback from a GPU canvas can block
  // behind the entire 3D frame when the roulette shows an icon for the first time.
  const g = c.getContext('2d', { willReadFrequently: true });
  g.lineJoin = 'round'; g.lineCap = 'round';
  try { drawItem(g, type); } catch (e) { /* leave blank */ }
  iconCache.set(type, c);
  return c;
}

function badgeIcon(parent, type) {
  const icon = el('canvas', '', parent);
  icon.width = icon.height = 128;
  icon.setAttribute('aria-hidden', 'true');
  icon.getContext('2d').drawImage(itemArt(type), 0, 0);
}

function mushroom(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  // stem
  g.fillStyle = '#fbe7c6'; g.strokeStyle = '#3a2410'; g.lineWidth = 5;
  g.beginPath(); g.roundRect(-22, 0, 44, 36, 12); g.fill(); g.stroke();
  g.fillStyle = '#231a12';
  g.beginPath(); g.ellipse(-8, 14, 4, 8, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(8, 14, 4, 8, 0, 0, Math.PI * 2); g.fill();
  // cap
  const grd = g.createRadialGradient(-12, -26, 4, 0, -10, 50);
  grd.addColorStop(0, '#ff6b6b'); grd.addColorStop(1, '#c71f1f');
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(-44, 4); g.bezierCurveTo(-46, -46, 46, -46, 44, 4); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(0, -24, 11, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(-30, -8, 8, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(30, -8, 8, 0, Math.PI * 2); g.fill();
  g.restore();
}

function shell(g, color, dark) {
  g.save(); g.translate(64, 70);
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 5;
  // rim
  g.fillStyle = '#fffbea';
  g.beginPath(); g.ellipse(0, 14, 46, 16, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  // dome
  const grd = g.createRadialGradient(-14, -24, 4, 0, -6, 56);
  grd.addColorStop(0, color); grd.addColorStop(1, dark);
  g.fillStyle = grd;
  g.beginPath(); g.moveTo(-42, 10); g.bezierCurveTo(-44, -50, 44, -50, 42, 10); g.closePath(); g.fill(); g.stroke();
  // hex plates
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const px = Math.cos(a) * 13, py = -14 + Math.sin(a) * 11;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(-13, -14); g.lineTo(-34, -6); g.moveTo(13, -14); g.lineTo(34, -6);
  g.moveTo(-6, -24); g.lineTo(-12, -38); g.moveTo(6, -24); g.lineTo(12, -38); g.stroke();
  // shine
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.ellipse(-18, -26, 9, 5, -0.6, 0, Math.PI * 2); g.fill();
  g.restore();
}

function starPath(g, cx, cy, r1, r2) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? r1 : r2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
}

// The small and large slots share the same cached, high-contrast silhouettes.
function enamel(g, ...colors) {
  const paint = g.createLinearGradient(42, 12, 80, 116);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

function shape(g, path, fill, stroke, width = 5) {
  const p = new Path2D(path);
  g.fillStyle = fill;
  g.fill(p);
  if (stroke) {
    g.lineWidth = width;
    g.strokeStyle = stroke;
    g.stroke(p);
  }
}

function drawCoin(g) {
  g.translate(64, 64);
  g.rotate(0.18);
  g.translate(-64, -64);
  const disc = (x, r, fill, stroke, width) => {
    g.beginPath();
    g.ellipse(x, 64, r * 0.86, r, 0, 0, 2 * Math.PI);
    g.fillStyle = fill; g.fill();
    g.strokeStyle = stroke; g.lineWidth = width; g.stroke();
  };
  disc(70, 55, enamel(g, '#ffbd18', '#fff9a3', '#e67302', '#ffb324'), '#592915', 6);
  disc(59, 55, enamel(g, '#fffde2', '#fff35d', '#ffaf0c', '#fff975'), '#802f06', 4);
  disc(59, 42, enamel(g, '#f98906', '#ffd015', '#ffac0b'), '#c46000', 5);
  shape(g, 'M63 28L35 69H53L46 99L83 56H65L77 28Z', '#fffde4', '#cb6600', 4);
  shape(g, 'M24 16L28 28L40 32L28 36L24 49L20 36L8 32L20 28Z', '#fff');
}

function drawItem(g, type) {
  switch (type) {
    case 'coin': drawCoin(g); break;
    case 'coin_pouch': {
      shape(g, 'M48 36L35 15Q49 4 64 15Q81 4 93 15L80 36C124 71 120 116 81 116H47C8 116 4 71 48 36Z',
        enamel(g, '#ffcc66', '#fff49c', '#ffad31', '#bf490d'), '#572215');
      shape(g, 'M46 31H82C91 31 91 45 82 45H46C37 45 37 31 46 31Z', '#fe4151', '#682228');
      g.translate(30, 43); g.scale(0.54, 0.54);
      drawCoin(g);
      break;
    }
    case 'shield': {
      shape(g, 'M64 7L112 25Q115 93 64 120Q13 93 16 25Z',
        enamel(g, '#fff', '#98fcff', '#569dee'), '#142c62');
      shape(g, 'M64 21L99 34Q99 81 64 104Q29 81 29 34Z',
        enamel(g, '#3eeaff', '#108bff', '#14239e'), '#1845a1', 4);
      shape(g, 'M64 24V99Q33 79 33 36Z', '#bdfaff66');
      shape(g, 'M64 32L71 52L88 59L71 66L64 87L57 66L40 59L57 52Z', '#fff');
      break;
    }
    case 'magnet': {
      g.translate(64, 64); g.rotate(0.55); g.translate(-64, -64);
      shape(g, 'M19 20H47V73A17 17 0 0 0 81 73V20H109V73A45 45 0 0 1 19 73Z',
        enamel(g, '#ff9b76', '#ff394e', '#ba073e'), '#501936');
      for (const x of [19, 81]) {
        g.translate(x, 0);
        shape(g, 'M0 20H28V42H0Z', enamel(g, '#fff', '#a9e5ff', '#398ad5'), '#272756', 4);
        g.translate(-x, 0);
      }
      shape(g, 'M26 48H32V78L26 70ZM88 48H94V71L88 78Z', '#ffb3b0');
      shape(g, 'M64 6L51 33H62L57 55L77 26H66L72 6Z', '#ffed4a', '#7e4311', 3);
      break;
    }
    case 'pulse': {
      g.translate(64, 64); g.rotate(-0.32);
      for (const r of [52, 33]) {
        g.beginPath(); g.ellipse(0, 0, r, r * 0.63, 0, 0, Math.PI * 2);
        g.strokeStyle = '#5124b9'; g.lineWidth = 15; g.stroke();
        g.strokeStyle = r === 52 ? '#ff95ef' : '#ecdcff'; g.lineWidth = 8; g.stroke();
      }
      shape(g, 'M0 -55L10 -12L39 0L10 12L0 55L-10 12L-39 0L-10 -12Z', '#fff8c9', '#ac28f0', 5);
      break;
    }
    case 'mushroom': mushroom(g, 64, 62, 1.05); break;
    case 'triple_mushroom':
      mushroom(g, 64, 42, 0.6); mushroom(g, 34, 86, 0.6); mushroom(g, 94, 86, 0.6); break;
    case 'banana': {
      g.save(); g.translate(64, 64);
      g.strokeStyle = '#3a2a05'; g.lineWidth = 5;
      const grd = g.createLinearGradient(-40, -40, 40, 40);
      grd.addColorStop(0, '#fff176'); grd.addColorStop(1, '#f9a825');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(-38, -34);
      g.bezierCurveTo(-52, 20, 0, 52, 44, 30);
      g.bezierCurveTo(10, 30, -22, 10, -24, -36);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#5d4037';
      g.beginPath(); g.roundRect(-40, -48, 14, 16, 4); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-36, -14); g.quadraticCurveTo(-30, 18, 0, 32); g.stroke();
      g.restore(); break;
    }
    case 'green_shell': shell(g, '#66e06a', '#1b8a2a'); break;
    case 'red_shell': shell(g, '#ff6b6b', '#b71c1c'); break;
    case 'blue_shell': {
      // wings
      g.save(); g.fillStyle = '#ffffff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 4;
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(64 + s * 30, 58);
        g.bezierCurveTo(64 + s * 70, 30, 64 + s * 66, 70, 64 + s * 40, 78);
        g.closePath(); g.fill(); g.stroke();
      }
      g.restore();
      shell(g, '#64b5ff', '#0d47a1');
      // spikes
      g.fillStyle = '#fff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 3;
      for (const [x, y] of [[44, 44], [64, 34], [84, 44]]) {
        g.beginPath(); g.moveTo(x - 7, y + 8); g.lineTo(x, y - 10); g.lineTo(x + 7, y + 8); g.closePath(); g.fill(); g.stroke();
      }
      break;
    }
    case 'star': {
      const grd = g.createRadialGradient(56, 50, 6, 64, 66, 60);
      grd.addColorStop(0, '#fffde7'); grd.addColorStop(0.5, '#ffeb3b'); grd.addColorStop(1, '#ffa000');
      g.fillStyle = grd; g.strokeStyle = '#8a4b00'; g.lineWidth = 5;
      starPath(g, 64, 68, 56, 24); g.fill(); g.stroke();
      g.fillStyle = '#1b1b1b';
      g.beginPath(); g.ellipse(55, 64, 5, 10, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(73, 64, 5, 10, 0, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'lightning': {
      const grd = g.createLinearGradient(40, 10, 90, 120);
      grd.addColorStop(0, '#fffde7'); grd.addColorStop(0.5, '#ffe54a'); grd.addColorStop(1, '#ffb300');
      g.fillStyle = grd; g.strokeStyle = '#7a4a00'; g.lineWidth = 5;
      g.beginPath();
      g.moveTo(74, 8); g.lineTo(30, 70); g.lineTo(60, 70); g.lineTo(46, 120); g.lineTo(98, 50); g.lineTo(68, 50); g.lineTo(84, 8);
      g.closePath(); g.fill(); g.stroke();
      break;
    }
    default: {
      g.fillStyle = '#fff'; g.font = 'bold 80px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', 64, 68);
    }
  }
}

// ---------------------------------------------------------------------------------------------
export class HUD {
  constructor(uiRoot) {
    this.uiRoot = uiRoot;
    this.root = el('div', 'hud hidden', uiRoot);
    this.portraitFn = null;
    this.player = null;
    this.track = null;
    this._offs = [];
    this._last = {};
    this._rouletteTimer = 0;
    this._rouletteIdx = 0;
    this._standKey = '';
    this.active = false;

    const r = this.root;
    // top-left: performance + lap + timer + splits
    this.tl = el('div', 'hud-tl', r);
    this.performanceEl = el('div', 'hud-performance', this.tl,
      '<span>FPS <b class="hud-fps">—</b></span><span>Ping <b class="hud-ping">—</b></span>');
    this.fpsEl = this.performanceEl.querySelector('.hud-fps');
    this.pingEl = this.performanceEl.querySelector('.hud-ping');
    this.resetFrameSample();
    this.lapEl = el('div', 'hud-lap', this.tl, `<span class="lbl">${t('lap')}</span><span class="val">1</span><span class="of"></span>`);
    this.lapVal = this.lapEl.querySelector('.val');
    this.lapOf = this.lapEl.querySelector('.of');
    this.timerEl = el('div', 'hud-timer', this.tl, '0:00.00');
    this.splitsEl = el('div', 'hud-splits', this.tl);

    // top-right item slots
    this.itemWrap = el('div', 'hud-item', r);
    const rack = el('div', 'item-rack', this.itemWrap);
    this.itemSlots = ['activeItem', 'reserveItem'].map((label, i) => {
      const slot = el('div', i === 0 ? 'item-slot' : 'item-slot reserve', rack);
      slot.setAttribute('role', 'group');
      slot.setAttribute('aria-label', t(label));
      const image = el('canvas', 'item-img', slot);
      image.width = image.height = 128;
      image.setAttribute('role', 'img');
      image.style.visibility = 'hidden';
      const count = el('span', 'item-count', slot);
      return { slot, image, ctx: image.getContext('2d'), count };
    });
    this.itemHint = el('div', 'item-hint', this.itemWrap, t('itemHint'));
    const effects = el('div', 'hud-powers', this.itemWrap);
    const powerTimer = (name, duration) => {
      const dial = el('div', 'power-timer ' + name, effects);
      dial.hidden = true;
      dial.setAttribute('role', 'meter');
      dial.setAttribute('aria-label', t(name));
      dial.setAttribute('aria-valuemin', '0');
      dial.setAttribute('aria-valuemax', '100');
      // A single arc avoids rasterizing a new conic gradient at every tick.
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 42 42');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = '<circle cx="21" cy="21" r="19" pathLength="100" transform="rotate(-90 21 21)"/>';
      dial.appendChild(svg);
      badgeIcon(dial, name);
      return { dial, ring: svg.firstElementChild, duration, percent: 0 };
    };
    this.shieldDial = powerTimer('shield', RACE_RULES.shieldTime);
    this.magnetDial = powerTimer('magnet', RACE_RULES.magnetTime);

    // standings sit between the lap timer and the minimap
    this.standEl = el('div', 'hud-standings', this.tl);
    this.standRows = [];
    for (let i = 0; i < 8; i++) {
      const row = el('div', 'st-row', this.standEl, '<span class="st-pos"></span><span class="st-chip"></span><span class="st-name"></span>');
      this.standRows.push({ row, pos: row.querySelector('.st-pos'), chip: row.querySelector('.st-chip'), name: row.querySelector('.st-name') });
    }

    // bottom-left minimap
    this.mapWrap = el('div', 'hud-minimap', r);
    this.mapCanvas = el('canvas', '', this.mapWrap);
    this.mapCanvas.width = this.mapCanvas.height = 440;
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.mapBg = null;

    // bottom-right: speedo + place
    this.br = el('div', 'hud-br', r);
    this.coinMeter = el('div', 'hud-coins', this.br);
    this.coinMeter.setAttribute('role', 'meter');
    this.coinMeter.setAttribute('aria-label', t('coins'));
    this.coinMeter.setAttribute('aria-valuemin', '0');
    this.coinMeter.setAttribute('aria-valuemax', String(RACE_RULES.coinCap));
    badgeIcon(this.coinMeter, 'coin');
    this.coinValue = el('span', '', this.coinMeter);
    el('small', '', this.coinMeter, '/' + RACE_RULES.coinCap);
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.speedo = el('div', 'hud-speedo', this.br);
    this.speedCanvas = el('canvas', '', this.speedo);
    this.speedCanvas.width = this.speedCanvas.height = 320;
    this.speedCtx = this.speedCanvas.getContext('2d');
    this._buildSpeedo();
    this.speedText = el('div', 'speed-val', this.speedo, '0');
    el('div', 'speed-unit', this.speedo, t('speedUnit'));
    this.steeringLamp = el('span', 'steering-lamp', this.speedo);
    this.steeringLamp.hidden = true;
    this.steeringLamp.setAttribute('role', 'img');
    this.steeringLamp.setAttribute('aria-label', t('smartEnabled'));
    this.placeEl = el('div', 'hud-place', this.br, `<span class="num">1</span><span class="suf">${ordinal(1)}</span>`);
    this.placeNum = this.placeEl.querySelector('.num');
    this.placeSuf = this.placeEl.querySelector('.suf');

    this.driftMeter = el('div', 'drift-sr-meter', this.speedo);
    this.driftMeter.hidden = true;
    this.driftMeter.setAttribute('role', 'meter');
    this.driftMeter.setAttribute('aria-label', t('driftCharge'));
    this.driftMeter.setAttribute('aria-valuemin', '0');
    this.driftMeter.setAttribute('aria-valuemax', '100');
    this.driftMeter.setAttribute('aria-valuenow', '0');

    // overlays
    this.countEl = el('div', 'hud-countdown', r);
    this.finishClock = el('div', 'hud-finish-clock', r, `<span>${t('finishCountdown')}</span><strong></strong>`);
    this.finishClock.hidden = true;
    this.finishClock.setAttribute('role', 'timer');
    this.finishClockValue = this.finishClock.querySelector('strong');
    this.bannerEl = el('div', 'hud-banner', r);
    this.wrongEl = el('div', 'hud-wrongway', r, `<div class="ww-arrow"></div><div class="ww-text">${t('wrongWay')}</div>`);
    this.flashEl = el('div', 'hud-flash', uiRoot);
    this.finishEl = el('div', 'hud-finish', r);
    this.lapPop = el('div', 'hud-lappop', r);

    // results (outside .hud so it stays visible independently)
    this.resultsEl = el('div', 'results hidden', uiRoot);
    this._resultsKey = null;

    this.toastEl = el('div', 'toast', uiRoot);

    this._subscribe();
  }

  setPortraitProvider(fn) { this.portraitFn = fn; }
  portrait(character) {
    if (!character) return '';
    const key = character.id;
    this._portraits = this._portraits || new Map();
    if (this._portraits.has(key)) return this._portraits.get(key);
    let url = '';
    try { if (this.portraitFn) url = this.portraitFn(character) || ''; } catch (e) { url = ''; }
    this._portraits.set(key, url);
    return url;
  }

  _subscribe() {
    const on = (n, f) => this._offs.push(bus.on(n, (d) => { if (this.active) f(d || {}); }));
    on('race:countdown', (d) => this.showCount(String(d.n), 'n' + d.n));
    on('race:go', () => { this.showCount('GO!', 'go'); clearTimeout(this._cdT); this._cdT = setTimeout(() => this.countEl.classList.remove('show'), 1100); });
    on('race:finalLap', () => this.banner(t('finalLap'), 'final'));
    on('race:lap', (d) => {
      if (d.kart && d.kart.isPlayer) {
        restartAnim(this.lapEl, 'pulse');
        if (d.lapTime != null) { this.lapPop.textContent = formatTime(d.lapTime); restartAnim(this.lapPop, 'show'); }
      }
    });
    on('race:wrongWay', (d) => this.wrongEl.classList.toggle('show', !!d.active));
    on('item:lightning', (d) => { if (!(d.by && d.by.isPlayer)) restartAnim(this.flashEl, 'flash'); else restartAnim(this.flashEl, 'flash-soft'); });
    on('race:finish', (d) => {
      if (d.kart && d.kart.isPlayer) {
        this.driftMeter.hidden = true;
        const p = d.place || 1;
        this.finishEl.innerHTML = `<div class="fin-title">FINISH!</div><div class="fin-place" style="color:${PLACE_COLORS[p - 1] || '#fff'}">${resultRank(p)}</div>`;
        restartAnim(this.finishEl, 'show');
        this.wrongEl.classList.remove('show');
      }
    });
    on('item:got', ({ kart, slot }) => {
      if (kart !== this.player || this.reduceMotion.matches) return;
      const view = this.itemSlots[slot === 1 ? 1 : 0];
      view.pop?.cancel();
      view.pop = view.image.animate([
        { transform: 'scale(.7)' }, { transform: 'scale(1.18)', offset: .6 }, { transform: 'scale(1)' },
      ], { duration: 400, easing: 'cubic-bezier(.3,1.8,.5,1)' });
    });
    on('kart:hit', (d) => { if (d.kart && d.kart.isPlayer) restartAnim(this.root, 'shake'); });
    on('kart:driftStart', ({ kart }) => {
      if (kart !== this.player || kart.finished) return;
      this._setDriftLevel(0);
      this._updateDriftCharge(0);
      this.driftMeter.hidden = false;
    });
    on('kart:driftLevel', ({ kart, level }) => {
      if (kart === this.player && !this.driftMeter.hidden) this._setDriftLevel(level);
    });
    on('kart:driftEnd', ({ kart }) => {
      if (kart === this.player) this.driftMeter.hidden = true;
    });
  }

  _setDriftLevel(level) {
    this.driftMeter.setAttribute('aria-valuetext', DRIFT_READY_LABELS[level]);
  }

  _updateDriftCharge(charge) {
    const max = DRIFT_THRESHOLDS.at(-1);
    const value = Math.min(max, Math.max(0, charge));
    const percent = Math.round(value / max * 100);
    if (percent !== this._last.driftPercent) {
      this._last.driftPercent = percent;
      this.driftMeter.setAttribute('aria-valuenow', percent);
    }
    return value;
  }

  // ------------------------------------------------------------------ lifecycle
  show() { this.active = true; this.root.classList.remove('hidden'); }
  hide() { this.active = false; this.driftMeter.hidden = true; this.root.classList.add('hidden'); }

  resetFrameSample() {
    this.frameSampleSeconds = 0;
    this.frameSampleCount = 0;
  }

  recordFrame(seconds, ping) {
    this.frameSampleSeconds += seconds;
    this.frameSampleCount++;
    if (this.frameSampleSeconds < 0.5) return;

    const fps = Math.round(this.frameSampleCount / this.frameSampleSeconds);
    if (fps !== this._last.fps) {
      this._last.fps = fps;
      this.fpsEl.textContent = String(fps);
    }
    if (ping !== this._last.ping) {
      this._last.ping = ping;
      this.pingEl.textContent = ping === null ? '—' : `${ping} ms`;
    }
    this.resetFrameSample();
  }

  prepareItems() {
    for (const type of ITEMS) itemArt(type);
    // Warm the gradient stroke while hidden. A coin pouch can be the first
    // boost, even before a normal speed arc has been painted.
    this._drawSpeedo(35, true, null);
  }

  reset({ player, track, laps }) {
    this.player = player;
    this.track = track;
    this.laps = laps;
    this._last = {};
    this.resetFrameSample();
    this.fpsEl.textContent = this.pingEl.textContent = '—';
    this.driftMeter.hidden = true;
    this.steeringLamp.hidden = !player?.smartSteering;
    this.steeringLamp.classList.remove('correcting');
    this._standKey = '';
    this._rouletteTimer = 0;
    for (const item of this.itemSlots) {
      item.pop?.cancel();
      item.slot.classList.remove('trailing');
      this._drawItemSlot(item, null, 0, false);
    }
    this.itemHint.style.opacity = 0;
    this.itemWrap.classList.remove('blocked');
    this.coinAnim?.cancel();
    this._updateCoins(player?.coins || 0);
    this._updatePower(this.shieldDial, 0);
    this._updatePower(this.magnetDial, 0);
    this.splitsEl.innerHTML = '';
    this.countEl.className = 'hud-countdown';
    this.setFinishClock(null);
    this.bannerEl.className = 'hud-banner';
    this.wrongEl.classList.remove('show');
    this.finishEl.className = 'hud-finish';
    this.lapPop.className = 'hud-lappop';
    this.hideResults();
    this._buildMinimap(track);
  }

  toast(msg) {
    this.toastEl.textContent = msg;
    restartAnim(this.toastEl, 'show');
  }

  showCount(text, cls) {
    this.countEl.textContent = text;
    this.countEl.className = 'hud-countdown';
    void this.countEl.offsetWidth;
    this.countEl.className = `hud-countdown show ${cls}`;
  }

  setFinishClock(seconds) {
    if (this._last.finishSeconds === seconds) return;
    this._last.finishSeconds = seconds;
    this.finishClock.hidden = seconds === null;
    this.finishClock.classList.toggle('urgent', seconds !== null && seconds <= 3);
    if (seconds !== null) this.finishClockValue.textContent = String(seconds);
  }

  banner(text, cls = '') {
    this.bannerEl.textContent = text;
    this.bannerEl.className = 'hud-banner';
    void this.bannerEl.offsetWidth;
    this.bannerEl.className = `hud-banner show ${cls}`;
  }

  // ------------------------------------------------------------------ minimap
  _buildMinimap(track) {
    this.mapBg = null;
    this.mapGuide = null;
    const mm = track && track.minimap;
    if (!mm || !mm.points || mm.points.length < 2) { this.mapWrap.style.display = 'none'; return; }
    this.mapWrap.style.display = '';
    const W = this.mapCanvas.width, pad = 34;
    const split = splitCourseMap(track.map, track.curve, track.branches);
    const points = track.overpass ? courseOutline(track.curve, true) : mm.points;
    const b = split ? this._bounds(split.points) : mm.bounds || this._bounds(points);
    const spanX = Math.max(1, b.maxX - b.minX), spanZ = Math.max(1, b.maxZ - b.minZ);
    const scale = (W - pad * 2) / Math.max(spanX, spanZ);
    const ox = (W - spanX * scale) / 2, oz = (W - spanZ * scale) / 2;
    this._map = { minX: b.minX, minZ: b.minZ, scale, ox, oz };
    const c = document.createElement('canvas'); c.width = c.height = W;
    const g = c.getContext('2d');
    const trace = (lines, closed = false) => {
      const path = new Path2D();
      for (const line of lines) line.forEach((p, i) => {
        const [x, y] = this._mp(p.x, p.z);
        if (i === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      });
      if (closed) path.closePath();
      return path;
    };
    g.lineJoin = 'round'; g.lineCap = 'round';
    const rw = Math.max(10, (track.roadWidth || 24) * scale);
    const road = trace(split?.road ?? [points], !split);
    const lanes = split?.lanes.length && trace(split.lanes);
    const ribbons = split?.ribbons.length && trace(split.ribbons.map(p=>[...p,p[0]]));
    if (split?.air.length) {
      g.save();
      g.setLineDash([5,12]);
      g.lineWidth = 7;
      g.strokeStyle = '#83f5ff';
      g.shadowColor = '#101b48';
      g.shadowBlur = 5;
      g.stroke(trace(split.air));
      g.restore();
    }
    // Keep the two lips apart even when a short gap is narrower than the
    // road stroke. The dashed guidance underneath remains visible.
    if (split?.air.length || ribbons) g.lineCap = 'butt';
    // Paint each outline across the junction before filling either road.
    for (const [color, edge] of [['rgba(0,0,0,0.55)', 16], ['#ffffff', 6], ['#5b6b86', 0]]) {
      g.strokeStyle = color;
      g.lineWidth = rw + edge;
      g.stroke(road);
      if (ribbons) {
        g.fillStyle = color;
        g.fill(ribbons);
        if (edge) { g.lineWidth=edge; g.stroke(ribbons); }
      }
      if (lanes) {
        g.lineWidth = Math.max(6, rw / 2) + edge * .6;
        g.stroke(lanes);
      }
    }
    if (track.overpass) {
      const spans = bridgeSpans(points, scale, rw + 6, split);
      const decks = trace(spans.road), forks = trace(spans.lanes);
      g.lineCap = 'butt';
      for (const [color, edge] of [['#0c1830', 16], ['#fff', 6], ['#7994bc', 0]]) {
        g.strokeStyle = color;
        g.lineWidth = rw + edge;
        g.stroke(decks);
        g.lineWidth = Math.max(6, rw / 2) + edge * .6;
        g.stroke(forks);
      }
      // Cache the actual lap order. A nearest-XZ lookup here would lead
      // drivers onto a different deck at exactly the ambiguous junctions.
      this.mapGuide = points.map((p,i) => {
        const t = i/points.length;
        if (split?.cuts.some(([a,b])=>t>=a && t<=b)) return null;
        if (split?.islands.some(island=>Math.hypot(p.x-island.x,p.z-island.z)<island.radius+12)) return null;
        return this._mp(p.x,p.z);
      });
    }
    for (const p of split?.islands ?? []) {
      const [x,y] = this._mp(p.x,p.z);
      g.beginPath(); g.arc(x,y,Math.max(3.5,p.radius*scale),0,2*Math.PI);
      g.fillStyle='#0c1830'; g.fill(); g.lineWidth=1.5; g.strokeStyle='#fff'; g.stroke();
    }
    // start line
    const p0 = points[0], p1 = points[1];
    const [x0, y0] = this._mp(p0.x, p0.z), [x1, y1] = this._mp(p1.x, p1.z);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    g.save(); g.translate(x0, y0); g.rotate(ang);
    for (let i = -3; i < 3; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 === 0 ? '#fff' : '#111';
      g.fillRect(j * 5 - 5, i * (rw / 6), 5, rw / 6);
    }
    g.restore();
    g.fillStyle = 'rgba(255,215,64,0.85)';
    for (const p of track.itemBoxPositions || []) {
      const [x, y] = this._mp(p.x, p.z);
      g.fillRect(x - 3, y - 3, 6, 6);
    }
    this.mapBg = c;
  }
  _bounds(pts) {
    const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const p of pts) { b.minX = Math.min(b.minX, p.x); b.maxX = Math.max(b.maxX, p.x); b.minZ = Math.min(b.minZ, p.z); b.maxZ = Math.max(b.maxZ, p.z); }
    return b;
  }
  _mp(x, z) {
    const m = this._map;
    return [m.ox + (x - m.minX) * m.scale, m.oz + (z - m.minZ) * m.scale];
  }

  _drawMapGuide(g, t) {
    const path = this.mapGuide;
    if (!path || !Number.isFinite(t)) return;
    const n = path.length, s = (t%1+1)%1*n, first = Math.floor(s);
    const a = path[first], b = path[(first+1)%n];
    if (!a || !b) return;
    let x = a[0]+(b[0]-a[0])*(s-first), y = a[1]+(b[1]-a[1])*(s-first);
    let left = 73, angle = 0;
    g.beginPath();
    g.moveTo(x,y);
    for (let j=1; j<n && left>0; j++) {
      const next = path[(first+j)%n];
      if (!next) break;
      const dx = next[0]-x, dy = next[1]-y, d = Math.hypot(dx,dy);
      if (d<.001) continue;
      const k = Math.min(1,left/d);
      x += dx*k; y += dy*k;
      angle = Math.atan2(dy,dx);
      g.lineTo(x,y);
      left -= d;
    }
    // Stop at the lip or split. Never draw a shortcut across open air.
    if (left>37) return;
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.globalAlpha = Math.min(1,(37-left)/18);
    g.translate(x,y);
    g.rotate(angle);
    g.moveTo(-8,-6); g.lineTo(0,0); g.lineTo(-8,6);
    g.lineWidth = 9; g.strokeStyle = '#16213c'; g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#ffdc63'; g.stroke();
    g.restore();
  }

  _drawMinimap(karts, player, time, itemSystem) {
    if (!this.mapBg) return;
    const g = this.mapCtx, W = this.mapCanvas.width;
    g.clearRect(0, 0, W, W);
    g.drawImage(this.mapBg, 0, 0);
    this._drawMapGuide(g,player?.trackT);
    if (itemSystem && typeof itemSystem.getHazards === 'function') {
      let hz = null;
      try { hz = itemSystem.getHazards(); } catch (e) { hz = null; }
      if (hz) {
        for (const h of hz) {
          if (!h || !h.position) continue;
          const [x, y] = this._mp(h.position.x, h.position.z);
          g.fillStyle = h.type === 'banana' ? '#ffe44d' : h.type && h.type.includes('red') ? '#ff5252' : h.type && h.type.includes('blue') ? '#448aff' : '#69f06e';
          g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
        }
      }
    }
    // opponents first (back to front by place), then player on top
    for (let i = karts.length - 1; i >= 0; i--) {
      const k = karts[i];
      if (k === player || !k.position) continue;
      const [x, y] = this._mp(k.position.x, k.position.z);
      g.fillStyle = k.character ? hex(k.character.color) : '#ccc';
      g.strokeStyle = '#111'; g.lineWidth = 4;
      g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (player && player.position) {
      const [x, y] = this._mp(player.position.x, player.position.z);
      const pulse = 1 + Math.sin(time * 6) * 0.15;
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(x, y, 24 * pulse, 0, Math.PI * 2); g.fill();
      // heading arrow
      const h = player.heading || 0;
      const dx = Math.sin(h), dz = Math.cos(h);
      g.save(); g.translate(x, y); g.rotate(Math.atan2(dz, dx));
      g.fillStyle = player.character ? hex(player.character.color) : '#f33';
      g.strokeStyle = '#fff'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(20, 0); g.lineTo(-12, 13); g.lineTo(-6, 0); g.lineTo(-12, -13); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
  }

  // ------------------------------------------------------------------ speedometer
  _buildSpeedo() {
    const g = this.speedCtx, W = this.speedCanvas.width, center = W / 2, radius = W * 0.4;
    this.speedTrack = new Path2D();
    this.speedTrack.arc(center, center, radius, SPEEDO_START, SPEEDO_START + SPEEDO_SWEEP);
    this.speedTicks = new Path2D();
    for (let i = 0; i <= 10; i++) {
      const angle = SPEEDO_START + SPEEDO_SWEEP * i / 10;
      const x = Math.cos(angle), y = Math.sin(angle);
      const inner = radius - (i % 5 === 0 ? 44 : 36);
      this.speedTicks.moveTo(center + x * (radius - 26), center + y * (radius - 26));
      this.speedTicks.lineTo(center + x * inner, center + y * inner);
    }
    this.speedGradient = g.createLinearGradient(0, W, W, 0);
    this.speedGradient.addColorStop(0, '#40c4ff');
    this.speedGradient.addColorStop(0.7, '#69f0ae');
    this.speedGradient.addColorStop(1, '#eeff41');
    this.boostGradient = g.createLinearGradient(0, W, W, 0);
    this.boostGradient.addColorStop(0, '#ff9100');
    this.boostGradient.addColorStop(1, '#ffea00');
  }

  _drawSpeedo(speed, boosting, driftCharge) {
    const g = this.speedCtx, W = this.speedCanvas.width, cx = W / 2, cy = W / 2, r = W * 0.4;
    g.clearRect(0, 0, W, W);
    g.lineCap = 'round';
    g.lineWidth = 26; g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.stroke(this.speedTrack);
    const f = Math.min(1, Math.abs(speed) / 60);
    g.strokeStyle = boosting ? this.boostGradient : this.speedGradient;
    g.lineWidth = 18;
    if (f > 0.005) { g.beginPath(); g.arc(cx, cy, r, SPEEDO_START, SPEEDO_START + SPEEDO_SWEEP * f); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 4;
    g.stroke(this.speedTicks);
    // The charging track follows the same sweep and centre as the speed gauge.
    if (driftCharge !== null) {
      const thresholds = DRIFT_THRESHOLDS;
      const outer = W * 0.466;
      const gap = 0.115;
      const sweep = SPEEDO_SWEEP - gap * (thresholds.length - 1);
      const max = thresholds.at(-1);
      g.lineWidth = 10;
      for (const [i, threshold] of thresholds.entries()) {
        const lower = thresholds[i - 1] ?? 0;
        const start = SPEEDO_START + (lower / max) * sweep + gap * i;
        const span = ((threshold - lower) / max) * sweep;
        g.strokeStyle = '#111a31a8';
        g.beginPath(); g.arc(cx, cy, outer, start, start + span); g.stroke();
        const fill = Math.min(driftCharge, threshold) - lower;
        if (fill > 0) {
          g.strokeStyle = DRIFT_ARC_COLORS[i];
          g.beginPath(); g.arc(cx, cy, outer, start, start + (fill / max) * sweep); g.stroke();
        }
      }
    }
  }

  _updateCoins(coins) {
    const previous = this._last.coins;
    if (previous === coins) return;
    this._last.coins = coins;
    this.coinValue.textContent = coins;
    this.coinMeter.setAttribute('aria-valuenow', String(coins));
    this.coinMeter.classList.toggle('full', coins === RACE_RULES.coinCap);
    if (previous === undefined || this.reduceMotion.matches) return;
    this.coinAnim?.cancel();
    const lost = coins < previous;
    this.coinAnim = this.coinValue.animate([
      { transform: 'none' },
      { transform: lost ? 'translate(-5px,4px) rotate(-5deg)' : 'translateY(-6px) scale(1.14)',
        color: lost ? '#ff6675' : '#fff186', offset: 0.28 },
      { transform: lost ? 'translateX(4px)' : 'translateY(1px) scale(0.98)', offset: 0.65 },
      { transform: 'none' },
    ], { duration: 300, easing: 'ease-out' });
  }

  _updatePower(view, time) {
    const percent = time > 0 ? Math.min(100, Math.ceil(time * 100 / view.duration)) : 0;
    if (percent === view.percent) return;
    if (!percent || !view.percent) view.dial.hidden = !percent;
    view.percent = percent;
    view.ring.setAttribute('stroke-dasharray', percent + ' 100');
    view.dial.setAttribute('aria-valuenow', String(percent));
  }

  _drawItemSlot(view, item, count, spinning) {
    if (view.item === item && view.countValue === count && view.spinning === spinning) return;
    if (item && view.item !== item) {
      view.ctx.clearRect(0, 0, 128, 128);
      view.ctx.drawImage(itemArt(item), 0, 0);
    }
    const rolling = view.spinning && spinning && !!view.item && !!item;
    view.item = item;
    view.countValue = count;
    view.spinning = spinning;
    if (rolling) return;
    if (!item || spinning) view.pop?.cancel();
    view.image.setAttribute('aria-label', item && !spinning ? t(item) ?? '' : '');
    view.image.style.visibility = item ? 'visible' : 'hidden';
    view.count.textContent = item && !spinning && count > 1 ? '×' + count : '';
    view.slot.classList.toggle('spinning', spinning);
    view.slot.classList.toggle('filled', !!item && !spinning);
  }

  _updateItems(dt, player, itemSystem) {
    const roulette = itemSystem?.rouletteState?.(player);
    const spinningSlot = roulette?.spinning ? roulette.slot ?? 0 : -1;
    let rollingItem = null;
    if (spinningSlot !== -1) {
      this._rouletteTimer -= dt;
      if (this._rouletteTimer <= 0) {
        this._rouletteTimer = 0.07;
        this._rouletteIdx = (this._rouletteIdx + 1) % ITEMS.length;
      }
      rollingItem = ITEMS.includes(roulette.displayItem) ? roulette.displayItem : ITEMS[this._rouletteIdx];
    }
    this._drawItemSlot(this.itemSlots[0], spinningSlot === 0 ? rollingItem : player.item, player.itemCount ?? 0, spinningSlot === 0);
    this._drawItemSlot(this.itemSlots[1], spinningSlot === 1 ? rollingItem : player.reserveItem, player.reserveItemCount ?? 0, spinningSlot === 1);
    const trailing = !!player.trailingItem;
    if (trailing !== this._last.trailingItem) {
      this._last.trailingItem = trailing;
      this.itemSlots[0].slot.classList.toggle('trailing', trailing);
    }
    const hint = player.item && spinningSlot !== 0 ? (player.itemUseBlocked ? 0.42 : 1) : 0;
    if (hint !== this._last.itemHint) {
      this._last.itemHint = hint;
      this.itemHint.style.opacity = hint;
      this.itemWrap.classList.toggle('blocked', hint === 0.42);
    }
  }

  // ------------------------------------------------------------------ per-frame
  update(dt, { player, karts, race, itemSystem, time = 0, paused = false } = {}) {
    if (!this.active || !player) return;
    const L = this._last;

    // lap
    const laps = race?.laps ?? this.laps;
    const lap = Math.max(1, Math.min(laps, player.lap || 1));
    if (L.lap !== lap || L.laps !== laps) {
      if (L.lap != null && lap > L.lap) restartAnim(this.lapEl, 'pulse');
      L.lap = lap; L.laps = laps;
      this.lapVal.textContent = lap; this.lapOf.textContent = '/' + laps;
      this.lapEl.classList.toggle('final', lap === laps && laps > 1);
    }

    // timer
    const rt = race ? (race.phase === 'racing' || race.phase === 'done' ? (player.finished ? player.finishTime : race.raceTime) : 0) : 0;
    const ts = formatTime(rt);
    if (L.ts !== ts) { L.ts = ts; this.timerEl.textContent = ts; }
    const remaining = race?.finishTimeRemaining;
    this.setFinishClock(remaining > 0 ? Math.ceil(remaining) : null);

    // splits
    const lt = player.lapTimes || [];
    if (L.splits !== lt.length) {
      L.splits = lt.length;
      const best = lt.length ? Math.min(...lt) : 0;
      this.splitsEl.innerHTML = lt.map((time, i) => `<div class="split${time === best && lt.length > 1 ? ' best' : ''}"><span>${t('splitLap', { n: i + 1 })}</span>${formatTime(time)}</div>`).join('');
    }

    // place
    const place = player.place || 1;
    if (L.place !== place) {
      L.place = place;
      this.placeNum.textContent = place;
      this.placeSuf.textContent = ordinal(place);
      this.placeEl.style.setProperty('--pc', PLACE_COLORS[place - 1] || '#fff');
      restartAnim(this.placeEl, 'bump');
    }

    this._updateItems(dt, player, itemSystem);
    this._updateCoins(player.coins || 0);
    this._updatePower(this.shieldDial, player.shieldTimer);
    this._updatePower(this.magnetDial, player.magnetTimer);

    // speedometer (km/h-ish: units/s * 3.6)
    const sp = Math.abs(player.speed || 0);
    const boosting = player.boostTimer > 0 || player.starTimer > 0;
    const charge = this.driftMeter.hidden || paused ? null : this._updateDriftCharge(player.driftCharge);
    if (L.gaugeSpeed !== sp || L.boost !== boosting || L.gaugeCharge !== charge) {
      this._drawSpeedo(sp, boosting, charge);
      L.gaugeSpeed = sp;
      L.gaugeCharge = charge;
    }
    const correcting = !!player.steeringAssist && !paused;
    if (L.correcting !== correcting) {
      L.correcting = correcting;
      this.steeringLamp.classList.toggle('correcting', correcting);
    }
    const kmh = Math.round(sp * 3.6);
    if (L.kmh !== kmh) { L.kmh = kmh; this.speedText.textContent = kmh; }
    if (L.boost !== boosting) { L.boost = boosting; this.speedo.classList.toggle('boost', boosting); }

    // standings
    const standings = (race && race.standings) || karts || [];
    const sk = JSON.stringify(standings.map((k) => [k.index, k.onlineName]));
    if (sk !== this._standKey) {
      this._standKey = sk;
      for (let i = 0; i < this.standRows.length; i++) {
        const row = this.standRows[i], k = standings[i];
        if (!k) { row.row.style.display = 'none'; continue; }
        row.row.style.display = '';
        row.pos.textContent = i + 1;
        row.chip.style.background = k.character ? hex(k.character.color) : '#888';
        row.name.textContent = k.onlineName ?? k.character?.name ?? '?';
        row.row.classList.toggle('me', k === player);
      }
    }

    this._drawMinimap(standings, player, time, itemSystem);
  }

  // ------------------------------------------------------------------ results
  showResults(results, { onRestart, onMenu, laps } = {}) {
    this.setFinishClock(null);
    const R = this.resultsEl;
    const rows = results.map((r, i) => {
      const img = this.portrait(r.character);
      const col = r.character ? hex(r.character.color) : '#888';
      const pc = PLACE_COLORS[r.place - 1] || '#fff';
      return `<div class="res-row${r.isPlayer ? ' me' : ''}" style="--d:${0.25 + i * 0.07}s">
        <div class="res-place" style="color:${pc}">${resultRank(r.place)}</div>
        <div class="res-portrait" style="--kc:${col}">${img ? `<img src="${img}" alt="">` : `<span>${escapeHtml((r.name || '?')[0])}</span>`}</div>
        <div class="res-name">${escapeHtml(r.name)}${r.isPlayer ? ` <em>${t('you')}</em>` : ''}</div>
        <div class="res-best">${r.bestLap ? t('best', { time: formatTime(r.bestLap) }) : ''}</div>
        <div class="res-time${r.dnf ? ' res-dnf' : ''}">${r.dnf ? t('didNotFinish') : formatTime(r.time)}</div>
      </div>`;
    }).join('');
    const me = results.find((r) => r.isPlayer);
    const title = t(me ? (me.dnf ? 'complete' : me.place === 1 ? 'victory' : me.place <= 3 ? 'podium' : 'complete') : 'results');
    R.innerHTML = `
      <div class="res-panel">
        <div class="res-title">${title}</div>
        <div class="res-sub">${laps ? t('finalStandings', { n: laps }) : t('results')}</div>
        <div class="res-table"><div class="res-rows">${rows}</div></div>
        <div class="res-buttons">
          <button class="btn primary" data-act="restart">${t('raceAgain')}</button>
          <button class="btn" data-act="menu">${t('mainMenu')}</button>
        </div>
      </div>`;
    R.classList.remove('hidden');
    requestAnimationFrame(() => R.classList.add('show'));
    const btns = [...R.querySelectorAll('.btn')];
    let sel = 0;
    const focus = () => btns.forEach((b, i) => b.classList.toggle('focus', i === sel));
    focus();
    const act = (a) => {
      this.hideResults();
      bus.emit('ui:confirm');
      if (a === 'restart') onRestart && onRestart(); else onMenu && onMenu();
    };
    btns.forEach(b => {
      b.addEventListener('click', () => act(b.dataset.act));
    });
    this._resKey = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD'].includes(e.code)) {
        sel = (sel + 1) % btns.length; focus(); bus.emit('ui:move'); e.preventDefault();
      } else if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') && !e.repeat) {
        e.preventDefault(); act(btns[sel].dataset.act);
      }
    };
    // defer so the keypress that ended the race doesn't trigger a button
    setTimeout(() => { if (this._resKey) window.addEventListener('keydown', this._resKey); }, 400);
  }

  hideResults() {
    if (this._resKey) { window.removeEventListener('keydown', this._resKey); this._resKey = null; }
    this.resultsEl.classList.remove('show');
    this.resultsEl.classList.add('hidden');
    this.resultsEl.innerHTML = '';
  }

  get resultsVisible() { return !!this._resKey || this.resultsEl.classList.contains('show'); }

  dispose() {
    for (const off of this._offs) off();
    this._offs = [];
    this.hideResults();
    this.root.remove(); this.flashEl.remove(); this.resultsEl.remove(); this.toastEl.remove();
  }
}

export { CHARACTERS };
