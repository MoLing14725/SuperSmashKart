import { t } from './i18n.js';
import { KEYS } from './config.js';

const keyboardControls = new Set([...Object.values(KEYS).flat(), 'Enter', 'KeyM']);
const steering = action => action === 'left' || action === 'right';

// Keep these shapes independent of fonts and the device's emoji set.
const icons = {
  left: '<path d="m28 7-13 13 13 13" stroke-width="7"/>',
  right: '<path d="m12 7 13 13-13 13" stroke-width="7"/>',
  accelerate: '<path d="m6 21 14-13 14 13M6 34l14-13 14 13" stroke-width="6"/>',
  brake: '<path d="m7 7 13 12L33 7M7 20l13 12 13-12" stroke-width="6"/>',
  drift: '<g transform="rotate(15 22 13)"><rect x="10" y="10" width="25" height="11" rx="4" fill="currentColor"/><path d="m13 11 3-7h13l3 7"/><path d="M15 15h2m11 0h2" stroke="#195694"/></g><path d="M14 23C1 23 1 31 11 30s11 4 6 7m11-11c-7 2 9 5 3 11"/>',
  lookBack: '<path d="M4 8h32l-3 17H7zM20 25v7m-8 0h16"/><path d="m11 20 6-6m1 6 4-4"/>',
  pause: '<path d="M13 9v22M27 9v22" stroke-width="8"/>',
  sound: '<path d="M5 15h6l10-8v26l-10-8H5z" fill="currentColor"/><path d="M27 14q5 6 0 12m5-17q10 11 0 22"/>',
  silent: '<path d="M5 15h6l10-8v26l-10-8H5z" fill="currentColor"/><path d="m27 16 9 9m0-9-9 9"/>',
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">${icons[name]}</svg>`;
}
function button(action, label) {
  return `<button type="button" data-drive="${action}" aria-label="${t(label)}">${icon(action)}${action === 'drift' ? `<span>${t('touchDrift')}</span>` : ''}</button>`;
}

function bindTool(button, activate) {
  button.addEventListener('click', activate);
  // Browsers omit the click for a second thumb while the first is driving.
  button.addEventListener('pointerup', e => {
    if (!e.isPrimary && e.pointerType === 'touch' && document.elementFromPoint(e.clientX, e.clientY) === button) activate();
  });
}

export class TouchControls {
  constructor(root, input, rack, { pause, mute }) {
    this.input = input;
    this.pointers = new Map();
    this.rack = rack;
    this.pad = document.createElement('div');
    this.pad.className = 'touch-controls';
    this.pad.hidden = true;
    this.pad.innerHTML = `
      <div class="touch-steering">${button('left', 'touchLeft')}${button('right', 'touchRight')}</div>
      ${button('brake', 'brake')}${button('drift', 'touchDrift')}${button('accelerate', 'accelerate')}
      ${button('lookBack', 'lookBack')}
      <div class="touch-tools">
        <button type="button" class="touch-mute" aria-label="${t('mute')}" aria-pressed="false">${icon('sound')}</button>
        <button type="button" class="touch-pause" aria-label="${t('pause')}">${icon('pause')}</button>
      </div>`;
    root.appendChild(this.pad);
    bindTool(this.pad.querySelector('.touch-pause'), pause);
    this.mute = this.pad.querySelector('.touch-mute');
    bindTool(this.mute, mute);
    this.buttons = new Map(Array.from(this.pad.querySelectorAll('[data-drive]'), el => [el.dataset.drive, el]));
    this.buttons.set('item', rack);
    const rotate = document.createElement('div');
    rotate.className = 'touch-rotate';
    rotate.textContent = t('touchRotate');
    document.body.appendChild(rotate);
    this.setMode(matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches));

    // Hybrid devices can switch without reacting to hover or a synthetic click.
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') this.setMode(true);
      else if (!this.pointers.size && !this.pad.contains(e.target)) this.setMode(false);
    }, true);
    window.addEventListener('keydown', e => {
      if (!this.pointers.size && keyboardControls.has(e.code) && !e.repeat && !e.target.closest?.('input,textarea,select')) this.setMode(false);
    });
    root.addEventListener('pointerdown', e => this.down(e));
    root.addEventListener('pointermove', e => this.move(e));
    root.addEventListener('pointerup', e => this.end(e, false));
    for (const event of ['pointercancel', 'lostpointercapture']) root.addEventListener(event, e => this.end(e, true));
    root.addEventListener('contextmenu', e => {
      if (!this.pad.hidden && e.target.closest('[data-drive]')) e.preventDefault();
    });
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }

  setMuted(muted) {
    this.mute.setAttribute('aria-pressed', String(muted));
    this.mute.innerHTML = icon(muted ? 'silent' : 'sound');
  }

  setMode(on) {
    if (this.enabled === on) return;
    this.enabled = on;
    document.body.classList.toggle('touch-mode', on);
    this.setActive(this.active);
  }

  setActive(active) {
    this.active = active;
    const show = !!(this.enabled && active);
    if (show === !this.pad.hidden) return;
    this.pad.hidden = !show;
    document.body.classList.toggle('touch-driving', show);
    if (show) {
      this.rack.dataset.drive = 'item';
      this.rack.setAttribute('aria-label', t('useItem'));
    } else {
      this.clear();
      delete this.rack.dataset.drive;
      this.rack.removeAttribute('aria-label');
    }
  }

  down(e) {
    if (this.pad.hidden || e.pointerType === 'mouse' || e.button !== 0) return;
    const button = e.target.closest('[data-drive]');
    if (!button) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    const action = button.dataset.drive;
    this.pointers.set(e.pointerId, { button, action, gas: action === 'accelerate' });
    this.sync();
  }

  move(e) {
    const finger = this.pointers.get(e.pointerId);
    if (!finger || finger.action === 'lookBack') return;
    // Capture keeps the original pointer target. Hit-test only during a drag,
    // retaining the last button while the thumb crosses the gap between two.
    const next = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drive]')?.dataset.drive;
    if (!next || next === finger.action || next === 'lookBack') return;
    if (steering(next) !== steering(finger.action)) return;
    if (next === 'accelerate') finger.gas = true;
    if (next === 'brake') finger.gas = false;
    finger.action = next;
    this.sync();
  }

  end(e, cancelled) {
    if (this.pointers.delete(e.pointerId)) this.sync(cancelled);
  }

  clear() {
    for (const [id, { button }] of this.pointers) {
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    }
    this.pointers.clear();
    this.sync(true);
  }

  // Merge all fingers before generating edges. Sliding from gas to drift
  // or item retains throttle only until that thumb is lifted or brakes.
  sync(cancelled = false) {
    for (const [action, button] of this.buttons) {
      let held = false;
      for (const finger of this.pointers.values()) {
        if (finger.action === action || (action === 'accelerate' && finger.gas)) { held = true; break; }
      }
      this.input.setTouch(action, held, cancelled);
      button.classList.toggle('is-held', held);
    }
  }
}
