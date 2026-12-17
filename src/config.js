// Shared tuning + roster. Every module reads from here; do not duplicate these values.
import { DIFFICULTY, RACE_RULES, RACER_STATS } from './race-rules.js';

export const GAME_TITLE_LINES = ['SuperSmash', 'Kart'];
export const GAME_TITLE = GAME_TITLE_LINES.join('');

export const RACE = {
  racers: 8,
  countdownSeconds: 3,
};

// World scale: 1 unit = 1 meter. Y is up. Track lies roughly in the XZ plane.
export const PHYSICS = {
  gravity: RACE_RULES.gravity,
  kartRadius: RACE_RULES.kartRadius,
  maxSpeed: RACE_RULES.maxSpeed,
  reverseMaxSpeed: RACE_RULES.reverseSpeed,
  accel: RACE_RULES.accel,
  brakeDecel: RACE_RULES.brake,
  coastDecel: RACE_RULES.coast,
  offroadMaxSpeedFactor: RACE_RULES.offroadSpeed,
  boostSpeedBonus: RACE_RULES.boostSpeed,
  miniTurboTimes: RACE_RULES.turboTimes,
  driftChargeThresholds: RACE_RULES.driftThresholds,
  mushroomBoostTime: RACE_RULES.mushroomBoost,
  starTime: 7.5,
  spinOutTime: RACE_RULES.spinTime,
  tumbleTime: RACE_RULES.tumbleTime,
  lightningShrinkTime: 5,
};

// stats are 1..5. speed -> top speed, accel -> acceleration, handling -> turn rate/drift,
// weight -> bump resolution (heavier pushes lighter).
// Keep the stat slots stable across saved kits and network racer indices.
export const CHARACTERS = [
  { id: 'fox',     name: 'Pip',     color: 0xe53548, accent: 0xffe790, skin: 0xff872b, stats: RACER_STATS[0] },
  { id: 'panda',   name: 'Mochi',   color: 0x009b88, accent: 0xd3ff67, skin: 0xfff6e7, stats: RACER_STATS[1] },
  { id: 'rabbit',  name: 'Luma',    color: 0xf0458e, accent: 0xffe569, skin: 0xffbbce, stats: RACER_STATS[2] },
  { id: 'penguin', name: 'Skipper', color: 0x366bfa, accent: 0xffbd24, skin: 0x25449c, stats: RACER_STATS[3] },
  { id: 'frog',    name: 'Sprout',  color: 0x64b72a, accent: 0xffdf44, skin: 0x8be04e, stats: RACER_STATS[4] },
  { id: 'tiger',   name: 'Mango',   color: 0xfa8a18, accent: 0x383274, skin: 0xffb523, stats: RACER_STATS[5] },
  { id: 'shark',   name: 'Tide',    color: 0x04b6d2, accent: 0xff6554, skin: 0x60c9f5, stats: RACER_STATS[6] },
  { id: 'bat',     name: 'Nova',    color: 0x8340db, accent: 0x69ffe9, skin: 0x9c80ea, stats: RACER_STATS[7] },
];

export const ITEMS = [
  'mushroom', 'triple_mushroom', 'banana', 'green_shell', 'red_shell', 'star', 'lightning', 'blue_shell',
  'coin_pouch', 'shield', 'magnet', 'pulse',
];

export { DIFFICULTY };

export const ITEM_TRAIL_DISTANCE = 2.45;
export const ITEM_TRAIL_HEIGHT = 0.34;
export const TRAILABLE_ITEMS = ['banana', 'green_shell', 'red_shell'];

export const KEYS = {
  accelerate: ['ArrowUp', 'KeyW'],
  brake: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  drift: ['Space', 'ShiftRight'],
  item: ['KeyE', 'ShiftLeft', 'KeyX'],
  lookBack: ['KeyC'],
  pause: ['Escape', 'KeyP'],
};
