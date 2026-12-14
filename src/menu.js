// Title screen, character and race settings, pause menu, gamepad navigation.
import { bus } from './events.js';
import { CHARACTERS, GAME_TITLE, GAME_TITLE_LINES } from './config.js';
import { t, driveLabel, lapCount } from './i18n.js';
import { ENGINE_CLASSES } from './online-settings.js';

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const DIFFS = Object.keys(ENGINE_CLASSES);
const LAPS = [1, 3, 5];
const STAT_KEYS = [['speed', 'shortSpeed'], ['accel', 'shortAccel'], ['handling', 'shortHandling'], ['weight', 'shortWeight']];

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
const statBar = (v) => `<div class="bar">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}</div>`;

const CONTROLS_HTML = `
  <div class="ctl"><span class="kc">↑</span><span class="kc">W</span> ${t('accelerate')}</div>
  <div class="ctl"><span class="kc">↓</span><span class="kc">S</span> ${t('brake')}</div>
  <div class="ctl"><span class="kc">←→</span><span class="kc">A D</span> ${t('steer')}</div>
  <div class="ctl"><span class="kc wide">${t('space')}</span> ${t('driftControl')}</div>
  <div class="ctl"><span class="kc">E</span><span class="kc">X</span><span class="kc wide">L-SHIFT</span> ${t('useItem')}</div>
  <div class="ctl"><span class="kc">C</span> ${t('lookBack')}</div>
  <div class="ctl"><span class="kc wide">ESC</span><span class="kc">P</span> ${t('pause')}</div>
  <div class="ctl"><span class="kc">M</span> ${t('mute')}</div>`;

export class Menu {
  constructor(uiRoot, handlers = {}) {
    this.uiRoot = uiRoot;
    this.h = handlers; // { onStart({characterIndex, difficulty, laps, driveMode}), onResume, onRestart, onQuit }
    this.screen = null;
    this.portraitFn = null;
    this.charIndex = 0;
    this.diffIndex = 1;
    this.lapsIndex = 1;
    this.driveMode = 'manual';
    this.zone = 'grid';
    this.optIndex = 0;
    this.pauseIndex = 0;
    this._pad = { prev: {}, repeatT: 0, dir: null };
    this.gameState = 'title';
    try {
      const s = JSON.parse(localStorage.getItem('tkr-settings') || '{}');
      if (s.charIndex >= 0 && s.charIndex < CHARACTERS.length) this.charIndex = s.charIndex;
      if (s.diffIndex >= 0 && s.diffIndex < DIFFS.length) this.diffIndex = s.diffIndex;
      if (s.lapsIndex >= 0 && s.lapsIndex < LAPS.length) this.lapsIndex = s.lapsIndex;
      if (s.driveMode === 'assist') this.driveMode = s.driveMode;
    } catch (e) { /* storage unavailable */ }

    this._buildTitle();
    if (this.h.onOnline) this._buildModes();
    this._buildSelect();
    this._buildPause();
    this._buildLoading();

    this._onKey = (e) => this._key(e);
    window.addEventListener('keydown', this._onKey);
  }

  setPortraitProvider(fn) {
    this.portraitFn = fn;
    this._portraits = new Map();
    this.cards.forEach((c, i) => {
      const url = this.portrait(CHARACTERS[i]);
      if (url) { c.img.src = url; c.img.style.display = ''; c.initial.style.display = 'none'; }
    });
    this._refreshPreview();
  }
  portrait(ch) {
    if (!ch || !this.portraitFn) return '';
    this._portraits = this._portraits || new Map();
    if (this._portraits.has(ch.id)) return this._portraits.get(ch.id);
    let url = '';
    try { url = this.portraitFn(ch) || ''; } catch (e) { url = ''; }
    this._portraits.set(ch.id, url);
    return url;
  }

  // ------------------------------------------------------------------ build
  _buildTitle() {
    const title = this.titleEl = el('div', 'screen title-screen', this.uiRoot);
    const [first, second] = GAME_TITLE_LINES;
    title.innerHTML = `
      <div class="title-vignette"></div>
      <h1 class="logo" aria-label="${GAME_TITLE}">
        <span class="logo-line l1" data-text="${first}" aria-hidden="true">${first}</span>
        <span class="logo-line l2" data-text="${second}" aria-hidden="true">${second}</span>
        <span class="logo-swoosh" aria-hidden="true"></span>
      </h1>
      <button type="button" class="btn primary title-start">${t('start')}</button>
      <div class="title-foot">
        <span>© ${GAME_TITLE} · ${t('credit')}</span>
        <span class="kc">M</span> ${t('mute')}
      </div>`;
    title.addEventListener('click', () => { if (this.screen === 'title') this._startFromTitle(); });
  }

  _buildModes() {
    const m = this.modeEl = el('div', 'screen mode-screen', this.uiRoot);
    m.innerHTML = `
      <section class="mode-panel" aria-labelledby="mode-title">
        <h2 id="mode-title">${t('mode')}</h2>
        <div class="mode-options">
          <button type="button" class="mode-option" data-mode="solo" aria-labelledby="mode-solo-label" aria-describedby="mode-solo-help"><span id="mode-solo-label">${t('solo')}</span><small id="mode-solo-help">${t('soloHelp')}</small></button>
          <button type="button" class="mode-option" data-mode="online" aria-labelledby="mode-online-label" aria-describedby="mode-online-help"><span id="mode-online-label">${t('online')}</span><small id="mode-online-help">${t('onlineHelp')}</small></button>
        </div>
        <button type="button" class="mode-back">${t('back')}</button>
      </section>`;
    this.modeButtons = [...m.querySelectorAll('[data-mode]')];
    this.modeBack = m.querySelector('.mode-back');
    this.modeButtons.forEach((button, index) => {
      button.addEventListener('focus', () => { this.modeIndex = index; });
      button.addEventListener('click', () => {
        if (this.screen !== 'mode') return;
        if (button.dataset.mode === 'solo') this._toSelect();
        else { bus.emit('ui:confirm'); this.h.onOnline(); }
      });
    });
    this.modeBack.addEventListener('click', () => this._toTitle());
  }

  _buildSelect() {
    const s = this.selectEl = el('div', 'screen select-screen', this.uiRoot);
    s.innerHTML = `
      <div class="sel-header"><div class="sel-title">${t('selectRacer')}</div><div class="sel-back">${t('selectBack')}</div></div>
      <div class="sel-body">
        <div class="sel-grid"></div>
        <div class="sel-side">
          <div class="preview">
            <div class="pv-portrait"><img alt=""><span class="pv-initial"></span></div>
            <div class="pv-info">
              <div class="pv-name"></div>
              <div class="pv-kart"><span class="swatch"></span><span class="pv-kart-lbl"></span></div>
              <div class="pv-stats"></div>
            </div>
          </div>
          <div class="opts">
            <div class="opt" data-i="0"><span class="opt-lbl">${t('raceClass')}</span><span class="opt-arrow l">◀</span><span class="opt-val"></span><span class="opt-arrow r">▶</span></div>
            <div class="opt" data-i="1"><span class="opt-lbl">${t('laps')}</span><span class="opt-arrow l">◀</span><span class="opt-val"></span><span class="opt-arrow r">▶</span></div>
            <div class="opt" data-i="2"><span class="opt-lbl">${t('drive')}</span><span class="opt-arrow l">◀</span><span class="opt-val" aria-live="polite"></span><span class="opt-arrow r">▶</span></div>
            <button class="btn primary race-btn" data-i="3">${t('race')}</button>
          </div>
        </div>
      </div>
      <div class="controls-help">${CONTROLS_HTML}</div>`;
    const grid = s.querySelector('.sel-grid');
    this.cards = CHARACTERS.map((ch, i) => {
      const card = el('div', 'card', grid);
      card.style.setProperty('--kc', hex(ch.color));
      card.style.setProperty('--ka', hex(ch.accent));
      card.innerHTML = `
        <div class="card-portrait"><img alt="" style="display:none"><span class="initial">${ch.name[0]}</span></div>
        <div class="card-name">${ch.name}</div>
        <div class="card-stats">${STAT_KEYS.map(([key, short]) => `<div class="st"><span>${t(short)}</span>${statBar(ch.stats[key])}</div>`).join('')}</div>`;
      card.addEventListener('click', () => { if (this.screen === 'select') { this._setChar(i, true); this._confirmChar(); } });
      card.addEventListener('dblclick', () => { if (this.screen === 'select') this._start(); });
      return { card, img: card.querySelector('img'), initial: card.querySelector('.initial') };
    });
    this.pv = {
      img: s.querySelector('.pv-portrait img'),
      initial: s.querySelector('.pv-initial'),
      portrait: s.querySelector('.pv-portrait'),
      name: s.querySelector('.pv-name'),
      swatch: s.querySelector('.swatch'),
      kartLbl: s.querySelector('.pv-kart-lbl'),
      stats: s.querySelector('.pv-stats'),
    };
    this.optEls = [...s.querySelectorAll('.opts [data-i]')];
    this.raceIndex = this.optEls.length - 1;
    this.optEls.forEach((o, i) => {
      if (i < this.raceIndex) {
        o.querySelector('.l').addEventListener('click', (e) => { e.stopPropagation(); this.zone = 'opts'; this.optIndex = i; this._changeOpt(-1); });
        o.querySelector('.r').addEventListener('click', (e) => { e.stopPropagation(); this.zone = 'opts'; this.optIndex = i; this._changeOpt(1); });
        o.querySelector('.opt-val').addEventListener('click', () => { this.zone = 'opts'; this.optIndex = i; this._changeOpt(1); });
      } else {
        o.addEventListener('click', () => this._start());
      }
    });
    s.querySelector('.sel-back').addEventListener('click', () => this._backFromSelect());
    this._refreshPreview();
    this._refreshOpts();
  }

  _buildPause() {
    const p = this.pauseEl = el('div', 'screen pause-screen', this.uiRoot);
    p.innerHTML = `
      <div class="pause-panel">
        <div class="pause-title">${t('paused')}</div>
        <button class="btn" data-a="resume">${t('resume')}</button>
        <button class="btn" data-a="restart">${t('restart')}</button>
        <button class="btn" data-a="quit">${t('quit')}</button>
        <div class="controls-help compact">${CONTROLS_HTML}</div>
      </div>`;
    this.pauseBtns = [...p.querySelectorAll('.btn')];
    this.pauseBtns.forEach(b => {
      b.addEventListener('click', () => this._pauseAct(b.dataset.a));
    });
  }

  _buildLoading() {
    this.loadingEl = el('div', 'screen loading-screen', this.uiRoot, '<div class="spinner" aria-hidden="true"></div><div class="loading-text" role="status"></div>');
  }

  // ------------------------------------------------------------------ screens
  _showOnly(elm) {
    for (const screen of [this.titleEl, this.modeEl, this.selectEl, this.pauseEl, this.loadingEl]) {
      if (!screen) continue;
      screen.inert = screen !== elm;
      screen.classList.toggle('active', screen === elm);
    }
  }
  showTitle() { this.screen = 'title'; this._showOnly(this.titleEl); }
  showModes(mode = 'solo') {
    this.screen = 'mode';
    this._showOnly(this.modeEl);
    this.modeIndex = mode === 'online' ? 1 : 0;
    this.modeButtons[this.modeIndex].focus();
    this.h.onScreen?.('mode');
  }
  showSelect(kind = 'solo') {
    this.screen = 'select'; this.zone = 'grid';
    this.selectionKind = kind;
    this.selectEl.querySelector('.sel-title').textContent = t(kind === 'online' ? 'selectOnlineRacer' : 'selectRacer');
    this.optEls[this.raceIndex].textContent = t(kind === 'online' ? 'continueOnline' : 'race');
    this._showOnly(this.selectEl);
    this._setChar(this.charIndex, true);
    this._refreshOpts();
  }
  showPause() { this.screen = 'pause'; this.pauseIndex = 0; this._refreshPause(); this._showOnly(this.pauseEl); }
  showLoading(text = t('loading')) {
    this.screen = 'loading';
    this.loadingEl.querySelector('.loading-text').textContent = text;
    this._showOnly(this.loadingEl);
  }
  hideAll() { this.screen = null; this._showOnly(null); }
  get settings() {
    return { characterIndex: this.charIndex, difficulty: DIFFS[this.diffIndex], laps: LAPS[this.lapsIndex], driveMode: this.driveMode };
  }

  _startFromTitle() {
    if (!this.modeEl) { this._toSelect(); return; }
    bus.emit('ui:confirm');
    this.showModes();
  }
  _backFromSelect() {
    if (!this.modeEl) { this._toTitle(); return; }
    bus.emit('ui:back');
    this.showModes(this.selectionKind);
  }
  _toSelect() { bus.emit('ui:confirm'); this.showSelect(); this.h.onScreen?.('select'); }
  _toTitle() {
    bus.emit('ui:back');
    this.showTitle();
    this.titleEl.querySelector('.title-start').focus();
    this.h.onScreen?.('title');
  }

  _setChar(i, silent) {
    i = (i + CHARACTERS.length) % CHARACTERS.length;
    if (i !== this.charIndex && !silent) bus.emit('ui:move');
    this.charIndex = i;
    this.cards.forEach((c, j) => c.card.classList.toggle('selected', j === i));
    this._refreshPreview();
    this._refreshFocus();
  }
  _confirmChar() {
    bus.emit('ui:confirm');
    this.zone = 'opts'; this.optIndex = this.raceIndex;
    const c = this.cards[this.charIndex].card;
    c.classList.remove('picked'); void c.offsetWidth; c.classList.add('picked');
    this._refreshFocus();
  }
  _refreshPreview() {
    if (!this.pv) return;
    const ch = CHARACTERS[this.charIndex];
    const url = this.portrait(ch);
    if (url) { this.pv.img.src = url; this.pv.img.style.display = ''; this.pv.initial.style.display = 'none'; }
    else { this.pv.img.style.display = 'none'; this.pv.initial.style.display = ''; this.pv.initial.textContent = ch.name[0]; }
    this.pv.portrait.style.setProperty('--kc', hex(ch.color));
    this.pv.name.textContent = ch.name;
    this.pv.swatch.style.background = `linear-gradient(135deg, ${hex(ch.color)} 60%, ${hex(ch.accent)} 60%)`;
    this.pv.kartLbl.textContent = t(ch.hat + 'Kart');
    this.pv.stats.innerHTML = STAT_KEYS.map(([key]) => `<div class="st big"><span>${t(key)}</span>${statBar(ch.stats[key])}</div>`).join('');
    this.pv.portrait.classList.remove('pop'); void this.pv.portrait.offsetWidth; this.pv.portrait.classList.add('pop');
  }
  _refreshOpts() {
    if (!this.optEls) return;
    const difficulty = DIFFS[this.diffIndex];
    this.optEls[0].querySelector('.opt-val').textContent = `${ENGINE_CLASSES[difficulty]} · ${t(difficulty)}`;
    this.optEls[1].querySelector('.opt-val').textContent = lapCount(LAPS[this.lapsIndex]).toUpperCase();
    this.optEls[2].querySelector('.opt-val').textContent = driveLabel(this.driveMode).toUpperCase();
  }
  _refreshFocus() {
    this.cards.forEach((c, j) => c.card.classList.toggle('focus', this.zone === 'grid' && j === this.charIndex));
    this.optEls.forEach((o, j) => o.classList.toggle('focus', this.zone === 'opts' && j === this.optIndex));
  }
  _changeOpt(d) {
    if (this.optIndex === 0) this.diffIndex = (this.diffIndex + d + DIFFS.length) % DIFFS.length;
    else if (this.optIndex === 1) this.lapsIndex = (this.lapsIndex + d + LAPS.length) % LAPS.length;
    else if (this.optIndex === 2) this.driveMode = this.driveMode === 'manual' ? 'assist' : 'manual';
    else return;
    bus.emit('ui:move');
    this._refreshOpts(); this._refreshFocus();
    const v = this.optEls[this.optIndex].querySelector('.opt-val');
    v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump');
  }
  _start() {
    if (this.screen !== 'select') return;
    try {
      localStorage.setItem('tkr-settings', JSON.stringify({
        charIndex: this.charIndex, diffIndex: this.diffIndex, lapsIndex: this.lapsIndex, driveMode: this.driveMode,
      }));
    } catch (e) { /* ignore */ }
    bus.emit('ui:confirm');
    if (this.selectionKind === 'online') this.h.onOnlineStart?.(this.settings);
    else this.h.onStart?.(this.settings);
  }
  _gridCols() {
    try {
      const g = this.selectEl.querySelector('.sel-grid');
      const n = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length;
      return n >= 1 && n <= 8 ? n : 2;
    } catch (e) { return 2; }
  }
  _refreshPause() { this.pauseBtns.forEach((b, i) => b.classList.toggle('focus', i === this.pauseIndex)); }
  _pauseAct(a) {
    if (this.screen !== 'pause') return;
    bus.emit('ui:confirm');
    if (a === 'resume') this.h.onResume && this.h.onResume();
    else if (a === 'restart') this.h.onRestart && this.h.onRestart();
    else if (a === 'quit') this.h.onQuit && this.h.onQuit();
  }

  // ------------------------------------------------------------------ input
  _key(e) {
    const c = e.code;
    const isEnter = c === 'Enter' || c === 'NumpadEnter' || c === 'Space';
    if (this.screen === 'title') {
      if ((isEnter || c === 'KeyE') && !e.repeat) { e.preventDefault(); this._startFromTitle(); }
      return;
    }
    if (this.screen === 'mode') {
      const previous = c === 'ArrowLeft' || c === 'ArrowUp' || c === 'KeyA' || c === 'KeyW';
      const next = c === 'ArrowRight' || c === 'ArrowDown' || c === 'KeyD' || c === 'KeyS';
      if (previous || next) {
        e.preventDefault();
        const count = this.modeButtons.length;
        this.modeButtons[(this.modeIndex + (next ? 1 : count - 1)) % count].focus();
        bus.emit('ui:move');
      } else if (isEnter && !e.repeat) {
        e.preventDefault();
        const button = document.activeElement === this.modeBack ? this.modeBack : this.modeButtons[this.modeIndex];
        button.click();
      } else if (c === 'Escape' || c === 'Backspace') {
        e.preventDefault();
        this._toTitle();
      }
      return;
    }
    if (this.screen === 'select') {
      const up = c === 'ArrowUp' || c === 'KeyW', down = c === 'ArrowDown' || c === 'KeyS';
      const left = c === 'ArrowLeft' || c === 'KeyA', right = c === 'ArrowRight' || c === 'KeyD';
      if (up || down || left || right || isEnter) e.preventDefault();
      if (c === 'Escape' || c === 'Backspace') {
        if (this.zone === 'opts') { this.zone = 'grid'; this._refreshFocus(); bus.emit('ui:back'); }
        else this._backFromSelect();
        return;
      }
      if (this.zone === 'grid') {
        const cols = this._gridCols(), i = this.charIndex, col = i % cols, row = Math.floor(i / cols), rows = Math.ceil(CHARACTERS.length / cols);
        if (left) this._setChar(col === 0 ? i + cols - 1 : i - 1);
        else if (right) {
          if (col === cols - 1) { this.zone = 'opts'; this.optIndex = 0; bus.emit('ui:move'); this._refreshFocus(); }
          else this._setChar(i + 1);
        } else if (up) this._setChar(((row - 1 + rows) % rows) * cols + col);
        else if (down) this._setChar(((row + 1) % rows) * cols + col);
        else if (isEnter && !e.repeat) this._confirmChar();
      } else {
        if (up) {
          if (this.optIndex === 0) { this.zone = 'grid'; } else this.optIndex--;
          bus.emit('ui:move'); this._refreshFocus();
        } else if (down) { this.optIndex = Math.min(this.raceIndex, this.optIndex + 1); bus.emit('ui:move'); this._refreshFocus(); }
        else if (left) {
          if (this.optIndex === this.raceIndex) { this.zone = 'grid'; bus.emit('ui:move'); this._refreshFocus(); } else this._changeOpt(-1);
        } else if (right) { if (this.optIndex < this.raceIndex) this._changeOpt(1); }
        else if (isEnter && !e.repeat) { if (this.optIndex === this.raceIndex) this._start(); else this._changeOpt(1); }
      }
      return;
    }
    if (this.screen === 'pause') {
      if (c === 'ArrowUp' || c === 'KeyW') { this.pauseIndex = (this.pauseIndex + 2) % 3; this._refreshPause(); bus.emit('ui:move'); e.preventDefault(); }
      else if (c === 'ArrowDown' || c === 'KeyS') { this.pauseIndex = (this.pauseIndex + 1) % 3; this._refreshPause(); bus.emit('ui:move'); e.preventDefault(); }
      else if (isEnter && !e.repeat) { e.preventDefault(); this._pauseAct(this.pauseBtns[this.pauseIndex].dataset.a); }
    }
  }

  /** Poll gamepads; translate to synthetic key presses for menus (and Start -> Escape for pause). */
  update(dt, gameState) {
    this.gameState = gameState;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads || []) if (p && p.connected) { gp = p; break; }
    if (!gp) return;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const now = {
      up: b(12) || ay < -0.6, down: b(13) || ay > 0.6, left: b(14) || ax < -0.6, right: b(15) || ax > 0.6,
      a: b(0), b: b(1), start: b(9),
    };
    const prev = this._pad.prev;
    const inMenu = this.screen === 'title' || this.screen === 'mode' || this.screen === 'select' || this.screen === 'pause' || gameState === 'results';
    const fire = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
    if (inMenu) {
      const dirs = [['up', 'ArrowUp'], ['down', 'ArrowDown'], ['left', 'ArrowLeft'], ['right', 'ArrowRight']];
      let held = null;
      for (const [k, code] of dirs) {
        if (now[k] && !prev[k]) { fire(code); this._pad.repeatT = 0.4; }
        if (now[k]) held = code;
      }
      if (held) { this._pad.repeatT -= dt; if (this._pad.repeatT <= 0) { fire(held); this._pad.repeatT = 0.14; } }
      if (now.a && !prev.a) fire('Enter');
      if (now.b && !prev.b) fire(this.screen === 'pause' ? 'Escape' : 'Backspace');
    }
    if (now.start && !prev.start) fire(this.screen === 'title' ? 'Enter' : 'Escape');
    if (gameState === 'intro' && now.a && !prev.a) fire('Enter');
    this._pad.prev = now;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKey);
    for (const s of [this.titleEl, this.modeEl, this.selectEl, this.pauseEl, this.loadingEl]) s?.remove();
  }
}
