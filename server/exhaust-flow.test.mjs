import test from 'node:test';
import assert from 'node:assert/strict';
import { ExhaustFlow, FLAME_DEPTH, advanceFlame, sampleFlame } from '../src/exhaust-flow.js';

const rear = { x: 0, z: -1 };

test('flame travel matches the original 60 Hz damping at different frame rates', () => {
  for (const hz of [20, 30, 60, 90, 120, 144]) {
    const p = {
      position: { x: 2, y: .002, z: 3 },
      velocity: { x: 0, y: 0, z: -34 },
      carry: { x: 6, y: 16, z: 40 },
      scale: .51,
    };
    let z = 3, speed = 34;
    for (let i = 0; i < 15; i++) {
      z += (40 - speed * .51) / 60;
      speed = 4 + (speed - 4) * .75;
    }
    for (let i = 0; i < Math.ceil(hz / 4); i++) {
      advanceFlame(p, Math.min(1 / hz, .25 - i / hz), 4, .25);
    }
    assert.ok(Math.abs(p.position.z - z) < 1e-9);
    assert.ok(Math.abs(p.velocity.z + speed) < 1e-9);
    assert.ok(Math.abs(p.position.x - 3.5) < 1e-9);
    assert.equal(p.position.y, .002);
  }
});

test('a fresh flame stays centred and its horizontal path releases smoothly', () => {
  const spark = { x: 4, y: .003, z: 2 };
  const nozzle = { x: 3, y: 1, z: 4 };
  const point = {};
  assert.ok(sampleFlame(point, spark, 0, nozzle, rear));
  assert.equal(point.x, 3);
  assert.equal(point.z, 2);
  sampleFlame(point, spark, .0375, nozzle, rear);
  assert.equal(point.x, 3.5);
  sampleFlame(point, spark, .075, nozzle, rear);
  assert.equal(point.x, 4);
});

test('an old flame keeps its XZ path through a turn but follows the nozzle height', () => {
  const spark = { x: 2, y: .003, z: -3 };
  const nozzle = { x: 0, y: 10, z: 0 };
  const point = {};
  for (const axis of [rear, { x: .8, z: -.6 }, { x: 1, z: 0 }]) {
    assert.ok(sampleFlame(point, spark, .2, nozzle, axis));
    assert.deepEqual(point, { x: 2, y: nozzle.y + .003, z: -3 });
    nozzle.y -= 4;
  }
  assert.equal(sampleFlame(point, spark, .2, nozzle, {x: -1, z: 0}), false);
});

function corner(hz, side, verticalSpeed) {
  const flow = new ExhaustFlow();
  const position = { x:0, y:0, z:0 };
  const speed = 36;
  for (let i=0; i<=hz; i++) {
    const angle = side * i / hz;
    position.x += speed * Math.sin(angle) / hz;
    position.y += verticalSpeed / hz;
    position.z += speed * Math.cos(angle) / hz;
    flow.update(1/hz, position, {x:-Math.sin(angle), z:-Math.cos(angle)}, speed, true);
  }
  return flow;
}

test('exhaust bends behind the turn, anchored at the nozzle regardless of vertical velocity', () => {
  const right = corner(60, 1, 0);
  const left = corner(60, -1, 15);
  assert.ok(right.bend < -.1);
  assert.equal(right.bend, -left.bend);
  assert.equal(Math.abs(right.offset(0, FLAME_DEPTH)), 0);
  assert.equal(right.offset(FLAME_DEPTH, FLAME_DEPTH), 4*right.offset(FLAME_DEPTH/2, FLAME_DEPTH));
  for (const hz of [20,30,90,120]) {
    const sample = corner(hz, 1, -15);
    assert.ok(Math.abs(sample.bend - right.bend)<.025);
    assert.ok(Math.abs(sample.stretch - right.stretch)<.001);
  }
});

test('the plume settles, fades after boost and resets on a teleport', () => {
  const flow = corner(60,1,0);
  assert.ok(flow.stretch > 1);
  const position = { x:flow.x, z:flow.z };
  for (let i=0; i<60; i++) {
    position.z += .5;
    flow.update(1/60, position, rear, 30, true);
  }
  assert.ok(Math.abs(flow.bend)<.002);
  flow.update(.09, position, rear, 30, false);
  assert.ok(flow.power > .4 && flow.power < .6);
  flow.update(.1, position, rear, 30, false);
  assert.equal(flow.power, 0);
  flow.update(.02, position, rear, 30, true);
  position.x += 12;
  flow.update(.02, position, {x:1,z:0}, 30, true);
  assert.equal(flow.bend, 0);
  assert.equal(flow.stretch, 1);
});
