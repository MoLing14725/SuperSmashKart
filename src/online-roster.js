import { CHARACTERS } from './config.js';
import { t } from './i18n.js';
import { ONLINE_SEATS } from './online-settings.js';

export class OnlineRoster {
  constructor(list, portrait) {
    this.portrait = portrait;
    this.list = list;
    list.innerHTML = `
      <li class="online-seat">
        <div class="online-seat-avatar" aria-hidden="true">
          <span class="online-seat-symbol"></span>
          <img alt="" hidden>
        </div>
        <span class="online-seat-name"></span>
        <button type="button" class="online-seat-action" hidden></button>
      </li>`.repeat(ONLINE_SEATS);
    this.rows = Array.from(list.children, node => ({
      node, image: node.querySelector('img'), name: node.querySelector('.online-seat-name'),
      action: node.querySelector('.online-seat-action'),
    }));
  }

  render(snapshot, { settings, player, matchmaking, manageSeats, pending }) {
    const localSeat = snapshot?.seat ?? 0;
    const capacity = snapshot?.capacity ?? ONLINE_SEATS;
    const entries = new Map(snapshot?.roster.map(racer => [racer.seat, racer]));
    const connected = new Set(snapshot?.connections);
    this.list.style.setProperty('--room-columns', Math.min(capacity, 4));

    for (const [index, row] of this.rows.entries()) {
      row.node.hidden = index >= capacity;
      if (row.node.hidden) continue;
      const seat = matchmaking ? (localSeat + index) % capacity : index;
      const racer = entries.get(seat);
      const local = seat === localSeat;
      const occupied = local || connected.has(seat) || !!racer;
      const characterIndex = racer?.characterIndex ?? (local ? settings?.characterIndex : undefined);
      const name = racer?.name || (local ? player?.name || t('you') : occupied ? t('connectedRacer') : '');
      const computer = racer?.bot === true;
      const action = manageSeats && !local ? occupied ? 'remove' : 'add-bot' : '';
      row.action.hidden = !action;
      row.action.disabled = !!pending;
      if (action) {
        const removing = action === 'remove';
        row.action.dataset.seat = seat;
        row.action.dataset.seatAction = action;
        const label = removing ? t('removeSeatRacer', { name }) : t('addSeatBot');
        if (row.action.getAttribute('aria-label') !== label) {
          row.action.setAttribute('aria-label', label);
          row.action.title = label;
          row.action.textContent = removing ? t('seatExit') : '+';
        }
      }
      if (row.occupied === occupied && row.local === local && row.computer === computer &&
          row.characterIndex === characterIndex && row.name.textContent === name) continue;

      row.occupied = occupied;
      row.local = local;
      row.computer = computer;
      row.characterIndex = characterIndex;
      row.node.toggleAttribute('data-occupied', occupied);
      row.node.toggleAttribute('data-self', local);
      row.node.toggleAttribute('data-computer', computer);
      row.node.setAttribute('aria-label', occupied ? name : t('openRacerSeat'));
      row.node.title = name;
      row.name.textContent = name;

      const character = CHARACTERS[characterIndex];
      const image = character ? this.portrait(character) : '';
      if (image && row.image.getAttribute('src') !== image) row.image.src = image;
      row.image.hidden = !image;
    }
  }
}
