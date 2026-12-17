// Title screen, character and race settings, pause menu, gamepad navigation.
import * as THREE from 'three';
import { bus } from './events.js';
import { CHARACTERS, GAME_TITLE, GAME_TITLE_LINES } from './config.js';
import { t, language, driveLabel, lapCount } from './i18n.js';
import { CIRCUITS, ENGINE_CLASSES, rulesLabel } from './online-settings.js';
import { ROUTES, adventureCurve } from './adventure-layout.js';
import { buildBranchPaths } from './branch-paths.js';
import { bridgeSpans, courseOutline, rainbowBands, splitCourseMap } from './course-map.js';
import { paintChip, paintName, paintPicker } from './paint-picker.js';
import { EQUIPMENT, TIRES, packKit, unpackKit, PAINTS, paintPreset } from './equipment.js';
import { garageStats, RAMP_SAMPLES, courseLaps } from './race-rules.js';
import { CourseDraw } from './course-draw.js';
import { worldCardArt } from './world-cards.js';

const DIFFS = Object.keys(ENGINE_CLASSES);
const COURSES = Object.keys(CIRCUITS);
const COURSE_COLUMNS = 5;
const STATS = ['speed','accel','handling','weight'];
const SLOTS = ['cupDriver','vehicle','tires','airGear','diveGear','surfaceGear','paintColor'];
const PAINT_SLOT = 6;
const SLOT_ORDER = [0,1,PAINT_SLOT,2,3,4,5];

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
const CONTROLS_HTML = `
  <div class="ctl"><span class="kc">↑</span><span class="kc">W</span> ${t('accelerate')}</div>
  <div class="ctl"><span class="kc">↓</span><span class="kc">S</span> ${t('brake')}</div>
  <div class="ctl"><span class="kc">←→</span><span class="kc">A D</span> ${t('steer')}</div>
  <div class="ctl"><span class="kc wide">${t('space')}</span> ${t('driftControl')}</div>
  <div class="ctl"><span class="kc">E</span><span class="kc">X</span><span class="kc wide">L-SHIFT</span> ${t('useItem')}</div>
  <div class="ctl"><span class="kc">C</span> ${t('lookBack')}</div>
  <div class="ctl"><span class="kc wide">ESC</span><span class="kc">P</span> ${t('pause')}</div>
  <div class="ctl"><span class="kc">M</span> ${t('mute')}</div>
  <span class="touch-help">${t('touchSteer')}</span>
  <span class="touch-help">${t('touchGas')}</span>
  <span class="touch-help">${t('touchTrail')}</span>`;
const BACK_LABEL = `<span class="key-back">${t('selectBack')}</span><span class="touch-back">${t('back')}</span>`;

export class Menu {
  constructor(uiRoot, handlers = {}) {
    this.uiRoot = uiRoot;
    this.h = handlers; // { onStart({characterIndex, difficulty, laps, driveMode, map}), onResume, onRestart, onQuit }
    this.screen = null;
    this.portraitFn = null;
    this.charIndex = 0;
    this.category = 0;
    this.turn = .65;
    this.parts = unpackKit(0);
    this.paint = PAINTS[0][0];
    this.diffIndex = 1;
    this.driveMode = 'manual';
    this.zone = 'grid';
    this.optIndex = 0;
    this.pauseIndex = 0;
    this._pad = { prev: {}, repeatT: 0, dir: null };
    this.gameState = 'title';
    try {
      const s = JSON.parse(localStorage.getItem('tkr-settings') || '{}');
      this.parts = unpackKit(s.kit);
      this.paint = paintPreset(s.paint)[0];
      if (Number.isInteger(s.charIndex) && s.charIndex >= 0 && s.charIndex < CHARACTERS.length) this.charIndex = s.charIndex;
      if (s.diffIndex >= 0 && s.diffIndex < DIFFS.length) this.diffIndex = s.diffIndex;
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
    delete this.slots[0].dataset.part;
    delete this.rack.dataset.slot;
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
        <span class="kc key-mute">M</span><span class="key-mute">${t('mute')}</span>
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
    const arrows = (label, content) => `
      <button type="button" class="shift l" aria-label="${label} · ${t('previousPart')}"></button>
      ${content}
      <button type="button" class="shift r" aria-label="${label} · ${t('nextPart')}"></button>`;
    s.innerHTML = `
      <div class="garage-board">
        <h2 class="garage-title"><i aria-hidden="true"></i>${t('garage')}</h2>
        <div class="garage-slots">${SLOT_ORDER.map(i => `
          <div class="garage-slot" data-slot="${i}">
            ${arrows(t(SLOTS[i]),`<button type="button" class="part-button">
              <span class="slot-art"></span>
              <span><small>${t(SLOTS[i])}</small><b></b></span>
            </button>`)}
          </div>`).join('')}
        </div>
      </div>
      <div class="garage-specs">${STATS.map(key=>`
        <div><span>${t(key)}</span><div class="meter" role="meter" aria-label="${t(key)}" aria-valuemin="0" aria-valuemax="5"><i></i></div></div>`).join('')}
      </div>
      <button type="button" class="sel-back">${BACK_LABEL}</button>
      <div class="garage-turn">
        <button type="button" title="${t('rotateKart')}" aria-label="${t('rotateKart')}">
          <svg viewBox="0 0 44 32" aria-hidden="true"><path d="M14 9C-6 12 0 26 22 26S50 12 30 9M10 3l7 6-6 7M23 20l-6 6 6 5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <div class="garage-rack"></div>
      <div class="opts">
        ${['raceClass','drive'].map((key,i)=>`<div class="opt" data-i="${i}">
          ${arrows(t(key),`<button type="button" class="option-button"><small>${t(key)}</small><span class="opt-val"></span></button>`)}
        </div>`).join('')}
        <button type="button" class="race-btn" data-i="2">${t('selectCircuit')}</button>
      </div>`;
    this.slots = SLOTS.map((_,i) => s.querySelector('[data-slot="'+i+'"]'));
    this.picker = paintPicker(s,value => {
      bus.emit('ui:move');
      this.paint = value;
      this._refreshPreview();
      this._saveSettings();
    });
    this.rack = s.querySelector('.garage-rack');
    this.rack.setAttribute('role','group');
    this.meters = [...s.querySelectorAll('.meter')];
    this.slots.forEach((slot,i) => {
      slot.querySelector('.part-button').onclick = () => this._pickSlot(i);
      for (const d of [-1,1]) slot.querySelector(d<0?'.l':'.r').onclick = () => this._pickSlot(i,d);
    });
    this.optEls = [...s.querySelectorAll('.opts [data-i]')];
    this.raceIndex = this.optEls.length - 1;
    this.optEls.forEach((o, i) => {
      if (i === this.raceIndex) { o.onclick = () => this._confirmSettings(); return; }
      o.onclick = e => {
        this.zone = 'opts'; this.optIndex = i;
        this._changeOpt(e.target.closest('.l') ? -1 : 1);
      };
    });
    s.querySelector('.sel-back').onclick = () => this._backFromSelect();
    const turn = s.querySelector('.garage-turn');
    let grip;
    turn.onpointerdown = e => {
      if (e.button || grip || e.target.closest('button')) return;
      grip = { id:e.pointerId, x:e.clientX, angle:this.turn, width:turn.getBoundingClientRect().width };
      turn.setPointerCapture(e.pointerId);
    };
    turn.onpointermove = e => {
      if (grip?.id === e.pointerId) this.turn = grip.angle + 6*(e.clientX-grip.x)/grip.width;
    };
    turn.onlostpointercapture = () => { grip=null; };
    turn.querySelector('button').onclick = () => { this.turn += Math.PI/4; };
    this._refreshOpts();
  }

  _ensureCourseArt() {
    if (this.courseArt) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs>' + COURSES.map(map => '<g id="card-' + map + '">' + courseArt(map) + '</g>').join('') + '</defs>';
    this.uiRoot.append(svg);
    this.courseArt = svg;
  }

  showDraw(maps, clock, done, intermission) {
    this._ensureCourseArt();
    this.draw ??= new CourseDraw(this.uiRoot);
    this.screen = 'draw';
    this._showOnly(this.draw.el);
    if (intermission) this.draw.standings(intermission, clock);
    else this.draw.show(maps, clock, done);
  }

  _randomRace() {
    if (this.screen !== 'course') return;
    const map = COURSES[Math.floor(Math.random() * COURSES.length)];
    if (this.coursePicker) {
      const start = performance.now();
      this.showDraw([map], () => performance.now() - start, () => this._finishCoursePicker(map));
      return;
    }
    const settings = { ...this.settings, map, laps: courseLaps(map) };
    this._saveSettings();
    this.h.onScreen?.('loading');
    const start = performance.now();
    this.showDraw([map], () => performance.now() - start, () => this.h.onStart(settings));
  }

  _buildCourses() {
    this._ensureCourseArt();
    const panel = this.courseEl = el('section', 'screen course-screen');
    this.uiRoot.insertBefore(panel, this.loadingEl);
    panel.setAttribute('aria-labelledby', 'course-title');
    panel.style.setProperty('--course-columns', COURSE_COLUMNS);
    panel.innerHTML = `
      <header class="sel-header">
        <div class="sel-title" id="course-title">${t('selectCircuit')}</div>
        <div class="course-summary"></div>
        <button type="button" class="sel-back">${BACK_LABEL}</button>
      </header>
      <div class="course-grid">
        <button type="button" class="course-card course-random" data-map="random">
          <b aria-hidden="true">?</b>
          <span class="course-label"><span class="course-name">${t('randomTrack')}</span></span>
        </button>
        ${COURSES.map((map, i) => `
          <button type="button" class="course-card" data-map="${map}">
            <svg viewBox="0 0 384 256" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <use href="#card-${map}"/>
            </svg>
            <span class="course-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
            <span class="course-label">
              <span class="course-name">${t(CIRCUITS[map])}</span>
            </span>
          </button>`).join('')}
      </div>
      <footer class="course-footer">
        <div class="course-preview course-mystery" aria-hidden="true"><b>?</b></div>
        <svg class="course-preview" viewBox="0 0 384 192" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><use/></svg>
        <div class="course-details">
          <div class="course-meta">
            <span class="course-style" id="course-style"></span>
            <span id="course-distance"><span id="course-length"></span><strong id="course-laps"></strong></span>
          </div>
          <div class="course-title"></div>
          <svg class="course-plan" viewBox="0 0 280 124" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
            <path id="course-shape"/>
            <path id="course-branches"/>
            <path id="course-widths"/>
            <path id="course-air" stroke="#77eaff" stroke-width="3.5" stroke-dasharray="2 5"/>
            <use href="#course-shape" stroke="#09152e" stroke-width="11"/>
            <use href="#course-widths" fill="#09152e" stroke="#09152e" stroke-width="7"/>
            <use href="#course-branches" stroke="#09152e" stroke-width="6.5"/>
            <use href="#course-shape" stroke="white" stroke-width="8"/>
            <use href="#course-widths" fill="#fff" stroke="#fff" stroke-width="4"/>
            <use href="#course-branches" stroke="white" stroke-width="4.5"/>
            <use href="#course-shape" stroke="#425998" stroke-width="4"/>
            <use href="#course-widths" fill="#425998" stroke="#425998" stroke-width="0"/>
            <use href="#course-branches" stroke="#425998" stroke-width="2.2"/>
            <g id="course-rainbow" stroke-width="4.5" stroke-linecap="butt"></g>
            <g stroke-linecap="butt">
              <path id="course-bridges"/>
              <use href="#course-bridges" stroke="#08142d" stroke-width="14"/>
              <use href="#course-bridges" stroke="white" stroke-width="8"/>
              <use href="#course-bridges" stroke="#628ac6" stroke-width="4"/>
              <path id="course-branch-bridges"/>
              <use href="#course-branch-bridges" stroke="#08142d" stroke-width="7"/>
              <use href="#course-branch-bridges" stroke="white" stroke-width="4.5"/>
              <use href="#course-branch-bridges" stroke="#628ac6" stroke-width="2.2"/>
            </g>
            <path id="course-islands" fill="#09152e" stroke="white" stroke-width=".45"/>
            <circle r="5" fill="#ffd23f" stroke="#101937" stroke-width="2"/>
          </svg>
        </div>
        <button type="button" class="btn primary course-go">${t('race')}</button>
      </footer>`;
    this.coursePlans = new Map();
    this.courseCards = [...panel.querySelectorAll('.course-grid .course-card')];
    this.randomCard = panel.querySelector('.course-random');
    for (const button of this.courseCards) {
      button.addEventListener('click', () => {
        if (button === this.randomCard) this._randomRace();
        else this._selectCourse(button);
      });
    }
    this.courseBack = panel.querySelector('.sel-back');
    this.courseBack.addEventListener('click', () => this._backFromCourses());
    panel.querySelector('.course-go').addEventListener('click', () => this._start());
  }

  _selectCourse(card, silent = false) {
    if (!silent && card !== this.selectedCourse) bus.emit('ui:move');
    this.selectedCourse = card;
    const random = card === this.randomCard;
    const panel = this.courseEl;
    for (const option of this.courseCards) {
      const selected = option === card;
      option.tabIndex = selected ? 0 : -1;
      option.setAttribute('aria-pressed', String(selected));
      if (selected) option.setAttribute('aria-describedby', random ? 'course-style' : 'course-style course-distance');
      else option.removeAttribute('aria-describedby');
    }
    panel.querySelector('.course-footer').classList.toggle('is-random', random);
    if (random) {
      panel.querySelector('.course-title').textContent = t('randomTrack');
      panel.querySelector('.course-style').textContent = t('randomPool', { n: COURSES.length });
      panel.querySelector('#course-length').textContent = '';
      panel.querySelector('#course-laps').textContent = '';
      panel.querySelector('.course-preview use').removeAttribute('href');
    } else this._previewCourse(card.dataset.map);
    card.focus({ preventScroll: true });
  }

  _previewCourse(map) {
    const panel = this.courseEl;
    panel.querySelector('.course-preview use').setAttribute('href', '#card-' + map);
    panel.querySelector('.course-title').textContent = t(CIRCUITS[map]);
    panel.querySelector('.course-style').textContent = t(CIRCUITS[map] + 'Style');
    if (!this.coursePlans.has(map)) {
      this.coursePlans.set(map, coursePlan(map, this.h.palmTrack?.()));
    }
    const plan = this.coursePlans.get(map);
    panel.querySelector('.course-plan').style.visibility = plan ? 'visible' : 'hidden';
    panel.querySelector('#course-length').textContent = plan?.length ?? '';
    panel.querySelector('#course-laps').textContent = lapCount(courseLaps(map));
    if (plan) {
      panel.querySelector('.course-plan').setAttribute('viewBox', plan.viewBox);
      panel.querySelector('#course-shape').setAttribute('d', plan.path);
      panel.querySelector('#course-widths').setAttribute('d', plan.widths);
      panel.querySelector('#course-islands').setAttribute('d', plan.islands);
      panel.querySelector('.course-plan').setAttribute('stroke-linecap', plan.air || plan.widths ? 'butt' : 'round');
      panel.querySelector('#course-branches').setAttribute('d', plan.lanes);
      panel.querySelector('#course-air').setAttribute('d', plan.air);
      panel.querySelector('#course-rainbow').innerHTML = plan.rainbow;
      panel.querySelector('#course-bridges').setAttribute('d', plan.bridges);
      panel.querySelector('#course-branch-bridges').setAttribute('d', plan.branchBridges);
      const marker = panel.querySelector('.course-plan circle');
      marker.setAttribute('cx', plan.start[0]);
      marker.setAttribute('cy', plan.start[1]);
    }
  }

  _backFromCourses() {
    bus.emit('ui:back');
    if (this.coursePicker) return this._finishCoursePicker(null);
    this.showSelect();
    this.zone = 'opts';
    this.optIndex = this.raceIndex;
    this._refreshFocus(true);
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
    if (elm !== this.courseEl && elm !== this.draw?.el) this.coursePicker = null;
    for (const screen of [this.titleEl, this.modeEl, this.selectEl, this.courseEl, this.pauseEl, this.loadingEl, this.draw?.el]) {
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
    this.category = 0; this.turn = .52;
    this.optEls[this.raceIndex].textContent = t(kind === 'online' ? 'continueOnline' : 'selectCircuit');
    this._showOnly(this.selectEl);
    this._pickSlot(0,0,true);
    this._refreshFocus(true);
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
    return { characterIndex: this.charIndex, kit: this.kit, paint: this.paint, difficulty: DIFFS[this.diffIndex], driveMode: this.driveMode };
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

  get kit() { return packKit(this.parts); }
  _pickSlot(category, delta = 0, silent = false) {
    if (this.screen !== 'select') return;
    const changed = this.category !== category;
    this.zone = 'grid';
    this.category = category;
    if (category === PAINT_SLOT) {
      if (delta) {
        const prev = PAINTS.findIndex(([color]) => color === this.paint);
        this.paint = PAINTS[(prev + delta + PAINTS.length) % PAINTS.length][0];
      }
    } else {
      const rows = category ? EQUIPMENT[category-1] : CHARACTERS;
      const prev = category ? this.parts[category-1] : this.charIndex;
      const value = (prev + delta + rows.length) % rows.length;
      if (category) this.parts[category-1] = value;
      else this.charIndex = value;
    }
    if (!silent && (changed || delta)) bus.emit('ui:move');
    if (changed) this.turn = [.52,.90,1.14,2.95,2.35,2.23,.78][category];
    this._refreshPreview();
    this._refreshFocus();
    if (delta) this._saveSettings();
  }
  _partName(slot, index) {
    if (slot === PAINT_SLOT) return paintName(index);
    return slot ? EQUIPMENT[slot-1][index][language === 'zh-CN' ? 1 : 0] : CHARACTERS[index].name;
  }
  _partArt(slot, index) {
    if (slot === PAINT_SLOT) return paintChip(index);
    if (slot) return `<i class="part-art" style="background-position:${index*25}% ${(slot-1)*25}%"></i>`;
    const src=this.portrait(CHARACTERS[index]);
    return src ? `<img alt="" src="${src}">` : CHARACTERS[index].name[0];
  }
  _refreshPreview() {
    if (this.screen !== 'select') return;
    const current = [this.charIndex,...this.parts,this.paint];
    this.slots.forEach((el,i) => {
      const value = current[i];
      if (el.dataset.part !== String(value)) {
        el.dataset.part = value;
        el.querySelector('.slot-art').innerHTML = this._partArt(i,value);
        el.querySelector('b').textContent = this._partName(i,value);
      }
      el.classList.toggle('current',i===this.category);
      el.querySelector('.part-button').setAttribute('aria-pressed', String(i===this.category));
    });
    const slot=this.category;
    this.rack.hidden = slot === PAINT_SLOT;
    this.picker.panel.hidden = !this.rack.hidden;
    if (slot === PAINT_SLOT) this.picker.show(this.paint);
    else this._showParts(slot, current);
    const stats=garageStats(CHARACTERS[this.charIndex].stats,this.kit);
    this.meters.forEach((meter,i)=>{
      const value=Math.min(5,Math.max(1,stats[STATS[i]]));
      meter.style.setProperty('--fill',value*20+'%');
      meter.setAttribute('aria-valuenow',value);
    });
  }
  _showParts(slot, current) {
    if (this.rack.dataset.slot !== String(slot)) {
      this.rack.dataset.slot=slot;
      this.rack.setAttribute('aria-label',t(SLOTS[slot]));
      this.rack.replaceChildren();
      const rows = slot ? EQUIPMENT[slot-1] : CHARACTERS;
      rows.forEach((_,i)=>{
        const button=el('button','part-card',this.rack,
          this._partArt(slot,i)+'<span>'+this._partName(slot,i)+'</span>');
        button.type='button';
        if (slot === 2) {
          const { size, lift } = TIRES[i];
          button.querySelector('.part-art').style.transform = 'scale('+(.88 + lift / .33)+')';
          el('strong','tire-size',button,size);
        }
        button.onclick=()=>this._pickSlot(slot, i - (slot ? this.parts[slot-1] : this.charIndex));
      });
    }
    Array.from(this.rack.children).forEach((item,i)=>{
      item.setAttribute('aria-pressed',String(current[slot]===i));
      item.tabIndex = current[slot]===i ? 0 : -1;
    });
  }
  _refreshOpts() {
    if (!this.optEls) return;
    const difficulty = DIFFS[this.diffIndex];
    this.optEls[0].querySelector('.opt-val').textContent = `${ENGINE_CLASSES[difficulty]} · ${t(difficulty)}`;
    this.optEls[1].querySelector('.opt-val').textContent = driveLabel(this.driveMode).toUpperCase();
  }
  _refreshFocus(focus = false) {
    this.optEls.forEach((o,j) => o.classList.toggle('focus',this.zone==='opts' && j===this.optIndex));
    if (focus) {
      const target = this.zone === 'grid' ? this.slots[this.category].querySelector('.part-button')
        : this.optEls[this.optIndex].querySelector('.option-button') ?? this.optEls[this.optIndex];
      target.focus({preventScroll:true});
    }
  }
  _changeOpt(d) {
    if (this.optIndex === 0) this.diffIndex = (this.diffIndex + d + DIFFS.length) % DIFFS.length;
    else if (this.optIndex === 1) this.driveMode = this.driveMode === 'manual' ? 'assist' : 'manual';
    else return;
    bus.emit('ui:move');
    this._refreshOpts(); this._refreshFocus();
    const v = this.optEls[this.optIndex].querySelector('.opt-val');
    v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump');
  }
  _confirmSettings() {
    if (this.screen !== 'select') return;
    if (this.selectionKind === 'online') return this._start();
    this.showCourses();
  }

  showCourses(picker = null) {
    if (!this.courseEl) this._buildCourses();
    bus.emit('ui:confirm');
    this.coursePicker = picker;
    this.screen = 'course';
    this._showOnly(this.courseEl);
    this.courseEl.querySelector('.course-go').textContent = t(picker?.action ?? 'race');
    this.courseEl.querySelector('.course-summary').textContent = picker?.summary ?? `${CHARACTERS[this.charIndex].name} · ${rulesLabel(this.settings)}`;
    // Opening the picker never draws a course or restores the last race.
    this._selectCourse(this.randomCard, true);
  }

  _finishCoursePicker(map) {
    const picker = this.coursePicker;
    this.hideAll();
    picker.done(map);
  }
  _saveSettings() {
    try {
      localStorage.setItem('tkr-settings', JSON.stringify({
        charIndex: this.charIndex, diffIndex: this.diffIndex, driveMode: this.driveMode, kit: this.kit, paint: this.paint,
      }));
    } catch (e) { /* ignore */ }
  }
  _start() {
    if (this.screen !== 'course' && !(this.screen === 'select' && this.selectionKind === 'online')) return;
    if (this.screen === 'course' && this.selectedCourse === this.randomCard) return this._randomRace();
    if (this.coursePicker) {
      bus.emit('ui:confirm');
      return this._finishCoursePicker(this.selectedCourse.dataset.map);
    }
    this._saveSettings();
    bus.emit('ui:confirm');
    if (this.selectionKind === 'online') {
      this._ensureCourseArt();
      this.h.onOnlineStart?.(this.settings);
    } else {
      const map = this.selectedCourse.dataset.map;
      this.h.onStart?.({ ...this.settings, map, laps: courseLaps(map) });
    }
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
      const dx = c === 'ArrowLeft' || c === 'KeyA' ? -1 : c === 'ArrowRight' || c === 'KeyD' ? 1 : 0;
      const dy = c === 'ArrowUp' || c === 'KeyW' ? -1 : c === 'ArrowDown' || c === 'KeyS' ? 1 : 0;
      if (dx || dy || isEnter || c==='Escape' || c==='Backspace') e.preventDefault();
      if (c === 'Escape' || c === 'Backspace') {
        if (!e.repeat) this._backFromSelect();
      } else if (c === 'KeyQ' || c === 'KeyE') {
        this.turn += (c === 'KeyQ' ? -1 : 1)*Math.PI/8;
      } else if (isEnter && !e.repeat) {
        const active = document.activeElement;
        if (this.selectEl.contains(active) && active.matches('.sel-back,.garage-turn button,.shift,.option-button,.race-btn,.paint-swatches button,.part-button[aria-pressed="false"]')) {
          active.click();
        } else if (this.zone === 'grid') {
          this.zone = 'opts'; this.optIndex = this.raceIndex; this._refreshFocus(true);
        } else if (this.optIndex === this.raceIndex) this._confirmSettings();
        else this._changeOpt(1);
      } else if (this.zone === 'grid') {
        const next = SLOT_ORDER[SLOT_ORDER.indexOf(this.category)+dy];
        if (dy && next === undefined) {
          this.zone = 'opts'; this.optIndex = dy>0 ? 0 : this.raceIndex;
        } else if (dx || dy) this._pickSlot(next,dx);
        if (dx || dy) this._refreshFocus(true);
      } else if (dy) {
        this._pickSlot(dy>0 ? 0 : SLOT_ORDER.at(-1));
        this._refreshFocus(true);
      } else if (dx) {
        this.optIndex = (this.optIndex + dx + this.optEls.length) % this.optEls.length;
        bus.emit('ui:move'); this._refreshFocus(true);
      }
      return;
    }
    if (this.screen === 'course') {
      const dx = c === 'ArrowLeft' || c === 'KeyA' ? -1 : c === 'ArrowRight' || c === 'KeyD' ? 1 : 0;
      const dy = c === 'ArrowUp' || c === 'KeyW' ? -1 : c === 'ArrowDown' || c === 'KeyS' ? 1 : 0;
      if (dx || dy) {
        e.preventDefault();
        const cards = this.courseCards;
        const index = cards.indexOf(this.selectedCourse);
        const rows = Math.ceil(cards.length / COURSE_COLUMNS);
        const row = (Math.floor(index / COURSE_COLUMNS) + dy + rows) % rows;
        const cols = Math.min(COURSE_COLUMNS, cards.length - row * COURSE_COLUMNS);
        const col = index % COURSE_COLUMNS;
        const nextCol = dy ? Math.min(col, cols - 1) : (col + dx + cols) % cols;
        this._selectCourse(cards[row * COURSE_COLUMNS + nextCol]);
      } else if (isEnter) {
        e.preventDefault();
        if (!e.repeat) {
          if (document.activeElement === this.courseBack) this._backFromCourses();
          else this._start();
        }
      } else if (c === 'Escape' || c === 'Backspace') {
        e.preventDefault();
        if (!e.repeat) this._backFromCourses();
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
    if (this.screen === 'draw') this.draw.update();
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
    const dialog = this.h.onlineDialog?.();
    const inMenu = dialog || this.screen === 'title' || this.screen === 'mode' || this.screen === 'select' || this.screen === 'course' || this.screen === 'pause' || gameState === 'results';
    const fire = (code) => (dialog ?? window).dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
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
    for (const s of [this.titleEl, this.modeEl, this.selectEl, this.courseEl, this.pauseEl, this.loadingEl]) s?.remove();
  }
}

// Use the same spline and orientation as the race minimap. Cache only the tiny
// SVG path, not the scene or its curve, when switching between tracks.
function coursePlan(map, palm) {
  const route = ROUTES[map];
  const curve = route ? adventureCurve(THREE, route) : palm?.map === map && palm.curve;
  if (!curve) return null;
  const split = splitCourseMap(map, curve, buildBranchPaths(map, curve, RAMP_SAMPLES));
  const points = split?.points ?? courseOutline(curve, route?.overpass);
  const xs = points.map(p => p.x), zs = points.map(p => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  // Use finer strokes on tall or stacked layouts without rotating the map,
  // stretching the route or changing the card's footprint.
  const compact = !split?.lanes.length && (route?.overpass || maxZ - minZ > 1.25 * (maxX - minX));
  const [w, h] = compact ? [350, 155] : [280, 124];
  const scale = Math.min((w - 20) / (maxX - minX), (h - 20) / (maxZ - minZ));
  const project = ({ x, z }) => [
    (w/2 + (x - (minX + maxX) / 2) * scale).toFixed(1),
    (h/2 + (z - (minZ + maxZ) / 2) * scale).toFixed(1),
  ];
  const trace = lines => lines.map(line => 'M' + line.map(project).join('L')).join('');
  const bridges = route?.overpass && bridgeSpans(courseOutline(curve,true), scale, 8, split);
  return {
    viewBox: `0 0 ${w} ${h}`,
    path: split ? trace(split.road) : trace([points]) + 'Z',
    widths: split?.ribbons.map(p=>trace([p])+'Z').join('') ?? '',
    islands: split?.islands.map(p=>{
      const [x,y]=project(p), r=Math.max(1.45, p.radius*scale);
      return 'M'+x+' '+y+'m-'+r+' 0a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0';
    }).join('') ?? '',
    lanes: split ? trace(split.lanes) : '',
    air: split?.air ? trace(split.air) : '',
    rainbow: rainbowBands(map, curve).map(band =>
      `<path d="${trace([band.points])}" stroke="${band.color}"/>`).join(''),
    bridges: bridges ? trace(bridges.road) : '',
    branchBridges: bridges ? trace(bridges.lanes) : '',
    start: project(points[0]),
    length: (curve.getLength() / 1000).toFixed(2) + ' km',
  };
}

// Vector postcards stay crisp at any UI scale without loading a second race scene.
function courseArt(map) {
  const world = worldCardArt(map);
  if (world) return world;
  const sky = map === 'sky-harbor', reef = map === 'coral-reef';
  const stops = reef ? ['#68f9f7', '#0479bc', '#082062'] : sky ? ['#405be7', '#faa4b2', '#ffe7af']
    : ['#1675e8', '#85ecff', '#fff8be'];
  const gradient = (id, colors) => `<linearGradient id="${map}-${id}" x2="0" y2="1">${colors.map((color, i) =>
    `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('')}</linearGradient>`;
  const road = `<g>
    <path fill="#fff1cd" d="M-8 223Q11 176 158 163C232 157 258 147 138 142C257 138 310 153 244 169Q201 184 315 218Z"/>
    <path fill="url(#${map}-road)" d="M12 223Q33 178 159 165C236 158 262 147 149 142C254 140 293 153 228 169Q177 185 287 218Z"/>
    <path fill="none" stroke="#ffe899" stroke-width="3" stroke-dasharray="14 9" d="M110 219Q95 187 195 167C265 154 263 143 158 142"/>
    <path fill="#ff4860" d="M36 193l10-5 17 1-11 6zm28-11 12-4 15 1-12 5zm40-11 13-2 10 2-13 2zm122 4 11-6 14-1-10 6zm-2 8 13-1 6 5-15 2zm23-22 9-4 9 1-7 4z"/>
  </g>`;
  const cloud = '<path d="M0 0Q-13-19 11-16C15-48 63-54 68-22Q90-32 96-12Q118-13 108 0Z"/>';
  const skyBackdrop = `<circle cx="303" cy="55" r="33" fill="#ffefab"/>
    <g fill="#fff" opacity=".85"><g transform="translate(-18 85) scale(1.08)">${cloud}</g>
    <g transform="translate(297 89) scale(.9)">${cloud}</g><g transform="translate(140 48) scale(.48)">${cloud}</g></g>`;
  const palm = `<path fill="#ba6740" d="M-4 0Q18 50-19 136H9Q27 31 0 0Z"/>
    <path fill="#0a9773" d="M0 0Q-53-39-74 25Q-44 0-7 6Q-45 14-34 60Q-22 22 3 11Q38 21 45 60Q62 17 6 2Q49-2 75 24Q59-31 0 0Z"/>
    <path fill="#75df52" d="M0 1Q-61-21-49-50Q-13-45 0-4Q13-56 57-36Q33-35 25-14L14-11 17-5ZM0 4Q44-33 69 16Q42-2 0 4"/>
    <g fill="#ffa721"><circle r="9"/><circle cx="10" cy="7" r="7"/></g>`;
  const cove = `<path fill="#44a6ba" d="M0 116Q47 51 111 111Q150 88 173 117Q220 86 257 118Q320 58 384 102V158H0Z"/>
    <path fill="#0bc8cf" d="M0 121H384V215H0Z"/>
    <path fill="#a5fff8" d="M16 128h48l-27 3zm252 7h103l-45 4zm-224 3h100l-76 4zm85-13h65l-46 3z"/>
    <path fill="#ffe7a6" d="M0 161Q46 148 122 153L161 142Q110 142 143 140H234L384 150V211H0Z"/>
    <path fill="#a1dc42" d="M0 162Q89 152 216 151Q333 159 384 144V216H0Z"/>`;
  const pier = `<g transform="translate(235 84) rotate(-10) scale(.78)">
    <g fill="none" stroke="#fffcde"><circle r="66" stroke-width="5"/><circle r="55" stroke="#ff6c68" stroke-width="4"/>
    ${Array.from({length: 12}, (_, i) => `<g transform="rotate(${30 * i})"><path d="M0 0V-66" stroke-width="2"/>
      <circle cy="-66" r="8" stroke-width="3" fill="${['#e9394d', '#ffab23', '#14b2bf'][i % 3]}"/></g>`).join('')}</g>
    <path d="M-42 91L0 0 17 99" fill="none" stroke="#fff1cf" stroke-width="9"/><circle r="14" fill="#f73753" stroke="#ffe486" stroke-width="5"/>
    </g><g transform="translate(86 74) rotate(-10) scale(.92)">${palm}</g>
    <g transform="translate(357 119) rotate(10) scale(.58)">${palm}</g>
    <g transform="translate(21 124) rotate(-6) scale(.5)">${palm}</g>`;
  const harbor = `<g transform="translate(159 68) rotate(-12) scale(.79)">
    <path fill="#f85345" stroke="#8d334f" stroke-width="3" d="M51 2L89-36H104L97 0L106 34H90Z"/>
    <path stroke="#633866" stroke-width="4" d="M-38 29L-26 58M26 29L13 58"/>
    <rect x="-38" y="47" width="59" height="20" rx="8" fill="#843643"/>
    <path d="M-30 56H16" stroke="#fff2bc" stroke-dasharray="7 4" stroke-width="6"/>
    <ellipse rx="87" ry="48" fill="url(#${map}-gold)" stroke="#ffe28a" stroke-width="3"/>
    <path fill="#ff6140" d="M-64-32Q-44-45-22-46Q-72-7-28 46Q-48 42-64 32Q-83-6-64-32M5-48Q29-46 41-42Q-2-6 38 43Q17 48 6 48Q-32 6 5-48"/>
    <path d="M-57-21Q-39-37 9-34" fill="none" stroke="#fff9d5" stroke-width="8" opacity=".8" stroke-linecap="round"/>
    <path fill="#d73d40" d="M47 7L101 0 76 17Z"/>
    </g>
    <g fill="#fff4e9"><g transform="translate(-23 176) scale(1.5)">${cloud}</g><g transform="translate(108 187)">${cloud}</g>
    <g transform="translate(258 170) scale(1.35)">${cloud}</g></g>
    <g transform="translate(30 -33) scale(.84)">
    <path fill="#f8bc77" d="M-13 200Q30 156 81 200L40 267 -8 250Z"/><ellipse cx="32" cy="199" rx="52" ry="12" fill="#a5dd4b"/>
    <path fill="#fff9cf" d="M25 198L33 148H49L57 198Z"/><path fill="#e24341" d="M22 151L41 130 60 151Z"/>
    <g transform="translate(41 158) rotate(24)">${[0,90,180,270].map(a=>`<path transform="rotate(${a})" fill="#fffbed" stroke="#bc5d42" stroke-width="2" d="M0 0V-32H10L5-9Z"/>`).join('')}<circle r="6" fill="#ff603b"/></g>
    </g>
    <g fill="none" stroke="url(#${map}-gold)">
      <circle cx="312" cy="111" r="15" stroke-width="5"/><circle cx="270" cy="127" r="26" stroke-width="8"/>
      <circle cx="207" cy="156" r="43" stroke-width="10"/>
    </g>
    <path d="M48 224L171 162H232L363 224" fill="#f66e41" stroke="#fff4bd" stroke-width="5"/>
    <path d="M151 193L202 177 253 193M175 175L202 166 229 175" fill="none" stroke="#fff6aa" stroke-width="6"/>`;
  const fish = `<path fill="#ffb51e" d="M-24 0Q-9-20 12-3L24-11 21 0 25 12 12 4Q-10 20-24 0Z"/>
    <path fill="#fff3d2" d="M-9-9Q-5-11-2-10Q-5 0-2 10L-9 9Q-13 0-9-9"/><circle cx="-16" cy="-1" r="2.5" fill="#14285a"/>`;
  const coral = `<path fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"
    d="M0 85V36Q0 29-13 22T-27 0V-22M-14 21Q-40 25-43 8V-3M0 52Q30 47 30 22V5M28 31Q49 32 49 14M-7 26Q5 23 5-10"/> `;
  const ocean = `<path fill="#a0ffff" opacity=".22" d="M92 0H123L54 195H-23ZM134 0H145L121 199H98ZM240 0H290L330 206H266Z"/>
    <path fill="none" stroke="#a6fff8" stroke-width="4" d="M0 14Q40 32 107 12T214 13T342 7T392 6M58 34H106M175 21H211M258 28H303"/>
    <path fill="#285b97" d="M0 204V92L63 138 111 116 193 178 291 142 384 69V212Z"/>
    <path d="M167 198V151A64 64 0 0 1 295 151V197" fill="none" stroke="#38619a" stroke-width="31"/>
    <path d="M167 190V148A64 64 0 0 1 295 148V190" fill="none" stroke="#77cddd" stroke-width="23" stroke-dasharray="32 3"/>
    <path fill="#e6c481" d="M0 164Q166 136 384 156V224H0Z"/>
    <path fill="#349db7" d="M77 211L210 145H250L332 211"/>
    <path fill="none" stroke="#afffff" stroke-width="6" d="M175 181L222 164 267 181M197 161L226 151 252 161"/>
    <g transform="translate(43 138) rotate(-10) scale(1.14)" color="#ff6373">${coral}</g>
    <g transform="translate(348 113) rotate(13)" color="#fc834e">${coral}</g>
    <g transform="translate(112 160) scale(.7)" color="#de4caa">${coral}</g>
    <g transform="translate(120 72) rotate(-9) scale(1.5)">${fish}</g>
    <g transform="translate(192 51) rotate(8)">${fish}</g>
    <g transform="translate(148 100) rotate(-4) scale(.72)">${fish}</g>
    <g fill="#9afaff" fill-opacity=".18" stroke="#abfcff" stroke-width="2">
      <circle cx="74" cy="89" r="8"/><circle cx="59" cy="69" r="5"/><circle cx="77" cy="53" r="3"/>
      <circle cx="305" cy="98" r="5"/><circle cx="319" cy="74" r="8"/><circle cx="308" cy="57" r="3"/>
    </g>`;
  return `
    <defs>${gradient('sky', stops)}${gradient('road', ['#9e99a0', '#595a78'])}${gradient('gold', ['#fff9ac', '#ffc630', '#e17830'])}</defs>
    <rect width="384" height="256" fill="url(#${map}-sky)"/>
    ${reef ? ocean : skyBackdrop + (sky ? harbor : cove + pier + road)}`;
}
