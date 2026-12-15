import { routePlan } from './route-plans.js';

import { SHORT_ROUTES } from './short-routes.js';
import { GRAND_ROUTES } from './grand-routes.js';

function mapped(map, summits, items, pads) {
  return { ...routePlan(map), heights: [[0,0],[.055,0],...summits,[.955,0],[1,0]], items, pads };
}

export const WORLD_ROUTES = {
  'kyoto-bloom': mapped('kyoto-bloom',
    [[0.165,16], [0.27,11], [0.377,2], [0.55,4], [0.652,33], [0.77,34], [0.86,11]],
  [.058, .261, .382, .552, .646, .831, .937],
  [[.104, -5], [.104, 5], [.312, 4], [.352, -3], [.595, 0], [.681, -5], [.88, 4]]),

  'dutch-windmills': mapped('dutch-windmills',
    [[0.145,3], [0.305,1], [0.37,5], [0.455,25], [0.526,25], [0.62,3], [0.745,1], [0.85,1]],
  [.061, .467, .541, .669, .724, .823, .917],
  [[.105, -3], [.276, 5], [.281, -3], [.399, -4], [.623, 0], [.868, 5], [.872, -3]]),

  'giza-sands': SHORT_ROUTES['giza-sands'],

  'rio-carnival': mapped('rio-carnival',
    [[0.155,13], [0.31,47], [0.374,35], [0.445,19], [0.52,7], [0.63,2], [0.72,9], [0.806,6]],
  [.047, .232, .273, .367, .56, .653, .845],
  [[.064, -4], [.245, 4], [.319, -5], [.315, 4], [.613, 0], [.867, 5], [.867, -5]]),

  'iceland-lights': GRAND_ROUTES['iceland-lights'],

  'venice-tide': SHORT_ROUTES['venice-tide'],

  'mexico-fiesta': SHORT_ROUTES['mexico-fiesta'],

  'paris-glow': mapped('paris-glow',
    [[0.155,3], [0.258,3], [0.36,1], [0.54,1], [0.615,9], [0.704,1], [0.851,1]],
  [.064, .118, .256, .352, .548, .69, .842],
  [[.092, 0], [.298, 5], [.327, -4], [.611, -5], [.611, 5], [.635, 3], [.931, 0]]),

  'kenya-safari': GRAND_ROUTES['kenya-safari'],

  'alpine-rail': SHORT_ROUTES['alpine-rail'],

  'guilin-river': mapped('guilin-river',
    [[0.128,4], [0.2,28], [0.263,28], [0.39,1], [0.477,6], [0.546,2], [0.615,14], [0.669,26], [0.743,28], [0.804,1], [0.89,2]],
  [.062, .127, .581, .634, .775, .829, .934],
  [[.102, -4], [.089, 0], [.557, 5], [.557, -3], [.688, 4], [.88, -5], [.88, 5]]),

  'outback-rush': mapped('outback-rush',
    [[0.15,2], [0.225,4], [0.31,27], [0.401,46], [0.545,46], [0.605,38], [0.762,5], [0.88,11]],
  [.051, .119, .19, .268, .39, .631, .673, .887],
  [[.087, -4], [.255, 5], [.143, -3], [.262, 0], [.655, 4], [.87, -5], [.87, 5]]),

  'marrakesh-market': GRAND_ROUTES['marrakesh-market'],
};
