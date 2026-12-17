import { runUp } from './race-rules.js';
import { routePlan } from './route-plans.js';
import { WORLD_ROUTES } from './world-routes.js';

// Distances use the horizontal driving plane in both the browser and the room.
// Heights are evaluated at arc distance so waterline and flight gates line up.
export const PALM_ITEMS = [.081, .142, .2155, .319, .41, .5075, .592, .696, .7735, .872, .9555];
export const ROUTES = {
  'sky-harbor': {
    ...routePlan('sky-harbor'),
    items: [.0345, .0945, .233, .3555, .415, .501, .567, .6705, .7315, .7725, .814, .8585, .9795],
    pads: [[.081, -4], [.081, 4], [.278, 5], [.401, -3], [.784, -5], [.791, 3]],
    heights: [[0, 0], [.065, 0], [.16, 20], [.285, 14], [.35, 3], [.54, 25], [.639, 38], [.733, 6], [.79, 3], [.845, 12], [.95, 0], [1, 0]],
  },
  'coral-reef': {
    ...routePlan('coral-reef'),
    items: [.034, .126, .209, .2925, .34, .5425, .607, .658, .709, .7525, .876, .959],
    pads: [[.145, -5], [.145, 5], [.639, 4], [.649, -3], [.699, 0], [.724, 0], [.886, -4], [.886, 4]],
    heights: [[0, 5], [.019, 5], [.046, 0], [.094, 0], [.154, -15], [.321, -13], [.42, -16], [.461, -14],
      [.5, 0], [.536, 0], [.617, 6], [.731, 4], [.812, 9], [.934, 5], [1, 5]],
  },
  ...WORLD_ROUTES,
  'rainbow-orbit': {
    // Climb a spiral over the first straight, thread the figure eight on
    // two levels, then roll through the sweeping return to the grid.
    overpass: true,
    points: [
      [0,0],[0,136],[17,215],[81,253],[153,219],[219,113],[274,56],
      [349,51],[412,94],[423,161],[390,229],[310,252],[250,229],[213,172],
      [223,99],[300,12],[416,-46],[515,7],[566,118],[632,147],[694,97],
      [680,19],[563,-106],[460,-207],[474,-290],[559,-326],[625,-278],[596,-192],
      [490,-109],[377,-112],[296,-173],[191,-259],[98,-264],[18,-201],[0,-93],
    ].map(([x,z])=>[x*.772,z*.772]),
    heights: [[0,0],[.052,0],[.14,9],[.323,62],[.36,62],[.477,22],
      [.56,5],[.622,5],[.695,34],[.765,56],[.81,52],[.923,8],[.975,0],[1,0]],
    items: [.035,.104,.167,.233,.298,.344,.399,.441,.506,.548,.621,.685,.74,.816,.889,.936],
    pads: [[.076,-4],[.217,4],[.486,-4],[.844,4]],
  },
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
