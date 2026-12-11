// Shared tuning + roster. Every module reads from here; do not duplicate these values.
import { RACE_RULES, RACER_STATS } from './race-rules.js';

export const GAME_TITLE_LINES = ['SuperSmash', 'Kart'];
export const GAME_TITLE = GAME_TITLE_LINES.join('');

export const RACE = {
  laps: 3,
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
export const CHARACTERS = [
  { id: 'blaze',  name: 'Blaze',  color: 0xe53935, accent: 0xffffff, skin: 0xffcc99, hat: 'cap',     stats: RACER_STATS[0] },
  { id: 'zippy',  name: 'Zippy',  color: 0x43a047, accent: 0xffffff, skin: 0xffcc99, hat: 'cap',     stats: RACER_STATS[1] },
  { id: 'bella',  name: 'Bella',  color: 0xf06292, accent: 0xfff176, skin: 0xffe0bd, hat: 'crown',   stats: RACER_STATS[2] },
  { id: 'toadly', name: 'Toadly', color: 0x1e88e5, accent: 0xffffff, skin: 0xffe0bd, hat: 'mushroom',stats: RACER_STATS[3] },
  { id: 'rex',    name: 'Rex',    color: 0x2e7d32, accent: 0xff8f00, skin: 0x9ccc65, hat: 'horns',   stats: RACER_STATS[4] },
  { id: 'grumbo', name: 'Grumbo', color: 0xfdd835, accent: 0x6a1b9a, skin: 0xffcc99, hat: 'cap',     stats: RACER_STATS[5] },
  { id: 'koopz',  name: 'Koopz',  color: 0x00acc1, accent: 0xfff9c4, skin: 0xaed581, hat: 'shell',   stats: RACER_STATS[6] },
  { id: 'dotty',  name: 'Dotty',  color: 0x8e24aa, accent: 0xffeb3b, skin: 0xffe0bd, hat: 'bow',     stats: RACER_STATS[7] },
];

export const ITEMS = ['mushroom', 'triple_mushroom', 'banana', 'green_shell', 'red_shell', 'star', 'lightning', 'blue_shell'];

export const DIFFICULTY = {
  easy:   { aiSpeedFactor: 0.86, aiSkill: 0.55, rubberBand: 0.08 },
  normal: { aiSpeedFactor: 0.94, aiSkill: 0.75, rubberBand: 0.12 },
  hard:   { aiSpeedFactor: 1.00, aiSkill: 0.95, rubberBand: 0.16 },
};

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
