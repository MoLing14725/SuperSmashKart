import { runUp } from './race-rules.js';
import { routePlan } from './route-plans.js';
import { WORLD_ROUTES } from './world-routes.js';

// Distances use the horizontal driving plane in both the browser and the room.
// Heights are evaluated at arc distance so waterline and flight gates line up.
export const ROUTES = {
  'sky-harbor': {
    ...routePlan('sky-harbor'),
    items: [.061, .252, .387, .415, .567, .723, .814],
    pads: [[.081, -4], [.081, 4], [.278, 5], [.401, -3], [.784, -5], [.791, 3]],
    heights: [[0, 0], [.065, 0], [.16, 20], [.285, 14], [.35, 3], [.54, 25], [.639, 38], [.733, 6], [.79, 3], [.845, 12], [.95, 0], [1, 0]],
  },
  'coral-reef': {
    ...routePlan('coral-reef'),
    items: [.034, .177, .247, .34, .626, .667, .756, .913],
    pads: [[.145, -5], [.145, 5], [.639, 4], [.649, -3], [.699, 0], [.724, 0], [.886, -4], [.886, 4]],
    heights: [[0, 5], [.019, 5], [.046, 0], [.094, 0], [.154, -15], [.321, -13], [.42, -16], [.461, -14],
      [.5, 0], [.536, 0], [.617, 6], [.731, 4], [.812, 9], [.934, 5], [1, 5]],
  },
  ...WORLD_ROUTES,
};
export const DECK_EDGE = 13.2;

export function adventureCurve(THREE, route, leaps) {
  const { heights } = route;
  const path = new THREE.CatmullRomCurve3(route.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
  path.arcLengthDivisions = 6000;
  path.updateArcLengths();
  const length = path.getLength();
  function elevation(t, tangent) {
    let i = 1;
    while (i < heights.length - 1 && heights[i][0] < t) i++;
    const [a, start] = heights[i - 1], [b, end] = heights[i];
    const u = (t - a) / (b - a);
    let y = tangent ? 6*u*(1-u)*(end-start)/((b-a)*length) : start + (end-start)*u*u*(3-2*u);
    // The lip rises over the whole boost panel. Fade the virtual datum
    // across the opening so the height of the flight starts at the lip.
    if (leaps) for (const [lip, landing] of leaps) {
      const board = runUp(lip,landing);
      if (t < lip-board || t >= landing) continue;
      const span = t < lip ? board : lip-landing;
      const h = 1 + (t-lip)/span;
      y += Math.min(2.4,board*length*.11)*(tangent ? 2*h/(span*length) : h*h);
    }
    return y;
  }
  return {
    getLength: () => length,
    getPointAt(t, out) { return path.getPointAt(t, out).setY(elevation(t, false)); },
    getTangentAt(t, out) { return path.getTangentAt(t, out).setY(elevation(t, true)).normalize(); },
  };
}
