import { validPaint } from './equipment.js';
import { CHARACTERS } from './config.js';
import { driveLabel } from './i18n.js';

export const ENGINE_CLASSES = Object.freeze({ easy: '50cc', normal: '100cc', hard: '150cc' });
export const CIRCUITS = Object.freeze({
  'palm-cove': 'track',
  'sky-harbor': 'trackSky',
  'coral-reef': 'trackReef',
  'kyoto-bloom': 'kyoto-bloom',
  'dutch-windmills': 'dutch-windmills',
  'giza-sands': 'giza-sands',
  'rio-carnival': 'rio-carnival',
  'iceland-lights': 'iceland-lights',
  'venice-tide': 'venice-tide',
  'mexico-fiesta': 'mexico-fiesta',
  'paris-glow': 'paris-glow',
  'kenya-safari': 'kenya-safari',
  'alpine-rail': 'alpine-rail',
  'guilin-river': 'guilin-river',
  'outback-rush': 'outback-rush',
  'marrakesh-market': 'marrakesh-market',
  'rainbow-orbit': 'rainbow-orbit',
});
export const DEFAULT_CIRCUIT = 'palm-cove';
export const ONLINE_SEATS = 8;
export const MIN_PRIVATE_SEATS = 2;

export function resolveCircuit(map) {
  return Object.hasOwn(CIRCUITS, map) ? map : DEFAULT_CIRCUIT;
}

export function onlineSettings(value) {
  if (!value || !Object.hasOwn(ENGINE_CLASSES, value.difficulty) ||
      !['manual', 'assist'].includes(value.driveMode) ||
      !Number.isInteger(value.characterIndex) || !CHARACTERS[value.characterIndex]) return null;
  const { difficulty, driveMode, characterIndex } = value;
  return { difficulty, driveMode, characterIndex,
    ...(validPaint(value.paint) ? { paint: value.paint } : {}),
    ...(Number.isInteger(value.kit) && value.kit > 0 && value.kit < 3125 ? { kit: value.kit } : {}) };
}

export function matchKey(settings) {
  return `${settings.difficulty}/${settings.driveMode}`;
}

export function platformQueue(settings) {
  if (settings.driveMode === 'manual' && settings.difficulty === 'normal') return 'quick';
  return `${settings.driveMode}-${ENGINE_CLASSES[settings.difficulty].toLowerCase()}`;
}

export function rulesLabel({ difficulty, driveMode }) {
  return `${ENGINE_CLASSES[difficulty]} · ${driveLabel(driveMode)}`;
}
