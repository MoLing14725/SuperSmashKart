import { PAINTS, paintPreset } from './equipment.js';
import { t, language } from './i18n.js';

const hex = value => '#' + value.toString(16).padStart(6,'0');

export function paintName(value) {
  return paintPreset(value)[language === 'zh-CN' ? 2 : 1];
}

export function paintChip(value) {
  const [color,,,accent] = paintPreset(value);
  return `<i class="paint-chip" style="--swatch:${hex(color)};--trim:${hex(accent)}"></i>`;
}

export function paintPicker(parent, onSelect) {
  const panel = document.createElement('div');
  panel.className = 'paint-picker';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label',t('paintColor'));
  panel.innerHTML = `<div class="paint-swatches">${PAINTS.map(([color]) =>
    `<button type="button" title="${paintName(color)}" aria-label="${paintName(color)}">${paintChip(color)}</button>`
  ).join('')}</div>`;
  parent.append(panel);
  const chips = [...panel.querySelectorAll('button')];
  chips.forEach((button,i) => { button.onclick = () => onSelect(PAINTS[i][0]); });
  function show(value) {
    const focused = panel.contains(document.activeElement);
    chips.forEach((button,i) => {
      const selected = PAINTS[i][0] === value;
      button.setAttribute('aria-pressed', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && focused) button.focus({preventScroll:true});
    });
  }
  return { panel, show };
}
