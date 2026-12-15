import assert from 'node:assert/strict';
import test from 'node:test';
import { differentSection, selectDeck } from '../src/overpass.js';
import { checkOverpass } from '../tools/overpass-clearance.mjs';

// A figure eight with perpendicular roads at t=0 and t=.5.
function crossing(height, slope = 0) {
  return {
    getLength: () => 1800,
    getPointAt(t) {
      const h = t * Math.PI * 2, x = 300 * Math.sin(h);
      const top = Math.max(0, Math.min(1, .5 - Math.cos(h)));
      return { x, y: top * (height + slope * x), z: 150 * Math.sin(2 * h) };
    },
    getTangentAt(t) {
      const h = t * Math.PI * 2;
      return { x: Math.cos(h), z: Math.cos(2 * h) };
    },
  };
}

test('overpass clearance includes both road edges and allows the exact minimum', () => {
  assert.doesNotThrow(() => checkOverpass('eight', crossing(11), 2000, 13.2));
  assert.throws(() => checkOverpass('eight', crossing(10.99), 2000, 13.2), /overpass clearance/);
  assert.throws(() => checkOverpass('eight', crossing(11.3, .08), 2000, 13.2), /overpass clearance/);
});

test('an unhinted point at the edge of one deck ignores the other centreline', () => {
  const curve = crossing(12);
  const points = Array.from({ length: 2000 }, (_, i) => curve.getPointAt(i / 2000));
  const arrays = ['x', 'y', 'z'].map(key => points.map(p => p[key]));
  // The upper deck's centre passes under (8,-8). A lower-road kart is
  // 11.3 metres off its own centreline. The same situation occurs in reverse.
  assert.equal(selectDeck(...arrays, 8, 1.4, -8, 992, 16), 0);
  assert.equal(selectDeck(...arrays, 8, 14.6, 8, 8, 16), 1000);
});

test('a close-range hit cannot connect distant lap sections or split the finish line', () => {
  const track = { overpass: true, length: 2000 };
  assert.equal(differentSection(track, .999, .007), false);
  assert.equal(differentSection(track, 1.002, .498), true);
  assert.equal(differentSection(track, undefined, .3), false);
  assert.equal(differentSection({ length: 2000 }, 0, .5), false);
});
