import { CHARACTERS } from './config.js';
import { driveLabel, lapCount } from './i18n.js';

export const ENGINE_CLASSES = Object.freeze({ easy: '50cc', normal: '100cc', hard: '150cc' });
export const CIRCUITS = Object.freeze({ 'palm-cove': 'track', 'palm-cove-reverse': 'trackReverse' });
export const DEFAULT_CIRCUIT = 'palm-cove';
export const ONLINE_SEATS = 8;
export const MIN_PRIVATE_SEATS = 2;
export const PLATFORM_MATCH_LAPS = 3;

export function onlineSettings(value) {
  if (!value || !Object.hasOwn(ENGINE_CLASSES, value.difficulty) ||
      !['manual', 'assist'].includes(value.driveMode) || ![1, 3, 5].includes(value.laps) ||
      !Number.isInteger(value.characterIndex) || !CHARACTERS[value.characterIndex]) return null;
  const { difficulty, driveMode, laps, characterIndex } = value;
  return { difficulty, driveMode, laps, characterIndex };
}

export function matchKey(settings) {
  return `${settings.difficulty}/${settings.driveMode}/${settings.laps}`;
}

export function platformQueue(settings) {
  if (settings.driveMode === 'manual' && settings.difficulty === 'normal') return 'quick';
  return `${settings.driveMode}-${ENGINE_CLASSES[settings.difficulty].toLowerCase()}`;
}

export function rulesLabel({ difficulty, driveMode, laps }) {
  return `${ENGINE_CLASSES[difficulty]} · ${driveLabel(driveMode)} · ${lapCount(laps)}`;
}
