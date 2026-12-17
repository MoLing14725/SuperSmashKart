import { bus } from './events.js';
import { CIRCUITS } from './online-settings.js';
import { lapCount, t } from './i18n.js';
import { courseLaps, RACE_RULES } from './race-rules.js';

const courses = Object.keys(CIRCUITS);
const art = map => `<svg viewBox="0 0 384 256" aria-hidden="true"><use href="#card-${map}"/></svg>`;
const nameOf = map => t(CIRCUITS[map]);
const ordinal = n => String(n).padStart(2, '0');
const strides = [5, 7, 11]; // coprime with the number of available tracks

export function roundLabel(data) {
  if (!data?.series) return '';
  const n = data.series.indexOf(data.map) + 1;
  return t('roundN', { n: n + '/' + data.series.length });
}

// The server sends the winners, not a stream of frames. Reconstruct the same
// strip and scroll position even if a client joins halfway through the draw.
export function reelAt(map, column, elapsed) {
  const duration = 2070 + column * 730;
  const u = Math.max(0, Math.min(1, (elapsed - 170) / duration));
  const steps = 17 + column * 5;
  const distance = steps * (1 - u) ** 2;
  const remaining = Math.ceil(distance);
  const index = courses.indexOf(map) - remaining * strides[column];
  const at = i => courses[(i % courses.length + courses.length) % courses.length];
  return { current: at(index), next: at(index + strides[column]), offset: remaining - distance, locked: u === 1 };
}

export function seriesStandings(data) {
  return data.racers.map((r, seat) => ({
    seat, name: r.name, scores: data.rounds.map(row => row[seat]),
    total: data.rounds.reduce((sum, row) => sum + row[seat], 0),
  })).sort((a,b) => b.total - a.total || a.seat - b.seat);
}

export function pointsTable(data, localSeat) {
  const table = document.createElement('table');
  table.className = 'cup-table';
  const head = table.createTHead().insertRow();
  for (const label of ['#', t('cupDriver'), ...data.series.map(nameOf), t('cupPoints')]) {
    const th = document.createElement('th');
    th.textContent = label;
    head.append(th);
  }
  const body = table.createTBody();
  let rank = 0, previous;
  seriesStandings(data).forEach(({seat, name, scores, total}, i) => {
    const row = body.insertRow();
    if (seat === localSeat) row.className = 'me';
    if (previous !== total) rank = i + 1;
    previous = total;
    const cells = [rank, name, ...data.series.map((_,j) => scores[j] === 0 ? 'DNF' : scores[j] ?? '–'), total];
    for (const value of cells) row.insertCell().textContent = value;
  });
  return table;
}

export class CourseDraw {
  constructor(root) {
    this.el = document.createElement('section');
    this.el.className = 'screen track-draw';
    this.el.setAttribute('aria-live', 'polite');
    root.append(this.el);
  }

  show(maps, clock, done) {
    this.time = -1;
    this.clock = clock;
    this.done = done;
    this.lastTick = 0;
    this.duration = maps.length === 1 ? 3420 : RACE_RULES.drawMs;
    this.el.classList.toggle('single', maps.length === 1);
    this.el.innerHTML = `
      <div class="draw-head"><span>${t(maps.length === 1 ? 'solo' : 'quick')}</span>
        <h2>${t('trackDraw')}</h2></div>
      <div class="draw-bank">${maps.map((map,i) => `
        <div class="draw-reel">
          <div class="draw-index">${maps.length === 1 ? '?' : t('roundN', {n: ordinal(i+1)})}</div>
          <div class="draw-window"><div class="draw-strip">${art(map)}${art(map)}</div></div>
          <div class="draw-caption"><span>?</span><small></small></div>
        </div>`).join('')}
      </div>
      <div class="draw-progress"><i></i></div>`;
    this.reels = Array.from(this.el.querySelectorAll('.draw-reel'), (el, i) => ({
      map: maps[i], el, strip: el.querySelector('.draw-strip'), icons: el.querySelectorAll('use'),
    }));
    this.progress = this.el.querySelector('.draw-progress i');
    this.reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.update();
  }

  standings({ data, seat }, clock) {
    this.clock = clock;
    this.reels = null;
    this.done = null;
    this.time = -1;
    this.duration = RACE_RULES.intermissionMs;
    this.el.classList.remove('single');
    this.el.innerHTML = `
      <div class="draw-head"><span>${t('roundN',{n:ordinal(data.rounds.length)})}</span><h2>${t('cupStandings')}</h2></div>
      <div class="cup-stage"><aside>${art(data.map)}
        <span>${t('upNext')}</span><b>${nameOf(data.map)}</b><small>${lapCount(data.laps)}</small></aside></div>
      <div class="draw-progress"><i></i></div>`;
    this.el.querySelector('.cup-stage').prepend(pointsTable(data, seat));
    this.progress = this.el.querySelector('.draw-progress i');
    this.update();
  }

  update() {
    const ms = Math.max(this.time, this.clock());
    if (ms === this.time) return;
    this.time = ms;
    this.progress.style.transform = `scaleX(${Math.min(1, ms / this.duration)})`;
    this.reels?.forEach((reel, i) => {
      if (reel.locked) return;
      const { current, next, offset, locked } = reelAt(reel.map, i, ms);
      if (this.reduceMotion && !locked) return;
      if (current !== reel.current) {
        if (!locked && ms - this.lastTick >= 110 && !document.hidden) {
          bus.emit('ui:move');
          this.lastTick = ms;
        }
        reel.current = current;
        reel.icons[0].setAttribute('href', '#card-' + current);
        reel.icons[1].setAttribute('href', '#card-' + next);
      }
      reel.strip.style.transform = `translateY(${-offset * 100}%)`;
      if (locked) {
        reel.locked = true;
        reel.el.classList.add('locked');
        if (this.reels.length === 1) reel.el.querySelector('.draw-index').textContent = t('randomTrack');
        reel.el.querySelector('.draw-caption span').textContent = nameOf(reel.map);
        reel.el.querySelector('small').textContent = lapCount(courseLaps(reel.map));
        if (!document.hidden) bus.emit('ui:confirm');
      }
    });
    if (ms >= this.duration && this.done) {
      const done = this.done;
      this.done = null;
      done();
    }
  }
}
