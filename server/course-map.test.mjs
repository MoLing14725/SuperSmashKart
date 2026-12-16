import assert from 'node:assert/strict';
import test from 'node:test';
import { bridgeSpans, splitCourseMap } from '../src/course-map.js';

// The second diagonal of this figure eight is the upper deck.
const crossing = [
  {x:-10,y:0,z:-10}, {x:10,y:0,z:10},
  {x:-10,y:12,z:10}, {x:10,y:12,z:-10},
];

test('only the upper road is highlighted and jumping over a road makes no bridge', () => {
  const {road, lanes} = bridgeSpans(crossing, 1, 4, null);
  assert.equal(road.length, 1);
  assert.deepEqual(road[0].slice(1,3), crossing.slice(2));
  assert.equal(lanes.length, 0);
  const gap = {cuts:[[.49,.76]], lanes:[]};
  assert.deepEqual(bridgeSpans(crossing, 1, 4, gap), {road:[], lanes:[]});
});

test('a split overpass traces both elevated lanes without drawing a third road', () => {
  const lanes = [
    [{x:-10,y:12,z:8}, {x:8,y:12,z:-10}],
    [{x:-8,y:12,z:10}, {x:10,y:12,z:-8}],
  ];
  const split = {cuts:[[.49,.76]], lanes};
  assert.deepEqual(bridgeSpans(crossing, 1, 4, split), {road:[], lanes});
});

test('Windmill Fields keeps its variable-width bridge in the driving line', () => {
  const curve = {
    getPointAt: t => ({x:t*1000, y:0, z:0}),
    getTangentAt: () => ({x:1, z:0}),
  };
  const {cuts, ribbons} = splitCourseMap('dutch-windmills', curve, null);
  assert.ok(ribbons.length > 0);
  const cut = t => cuts.some(([a,b]) => t >= a && t <= b);
  assert.ok(cut(.36), 'flight');
  assert.ok(!cut(.484), 'bridge');
});
