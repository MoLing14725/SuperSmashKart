import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InputController } from '../src/input.js';

function setup(t) {
  const target = new EventTarget();
  const controller = new InputController({ target });
  t.after(() => controller.dispose());
  return controller;
}

test('touch throttle survives the start and a drift press is sampled just once', t => {
  const controller = setup(t);
  controller.setTouch('accelerate', true);
  assert.equal(controller.peekThrottle(), 1);
  controller.setTouch('left', true);
  controller.setTouch('drift', true);
  const first = controller.getInput();
  assert.ok(first.throttle && first.drift && first.driftPressed);
  controller.setTouch('drift', true);
  assert.equal(controller.getInput().driftPressed, false);
  controller.setTouch('drift', false);
  assert.equal(controller.getInput().drift, false);
  assert.equal(controller.peekThrottle(), 1);
  controller.setTouch('drift', true);
  controller.setTouch('drift', false);
  const tap = controller.getInput();
  assert.ok(tap.driftPressed && !tap.drift);
});

test('short taps, holds and releases generate the item edges for solo and online races', t => {
  const controller = setup(t);
  const sample = () => {
    const { item, itemHeld, itemReleased } = controller.getInput();
    return [item, itemHeld, itemReleased];
  };
  controller.setTouch('item', true);
  controller.setTouch('item', false);
  assert.deepEqual(sample(), [true, false, true]);
  assert.deepEqual(sample(), [false, false, false]);
  controller.setTouch('item', true);
  assert.deepEqual(sample(), [true, true, false]);
  assert.deepEqual(sample(), [false, true, false]);
  controller.setTouch('item', false);
  assert.deepEqual(sample(), [false, false, true]);
  assert.deepEqual(sample(), [false, false, false]);
});

test('cancel and blur discard pending touch actions without throwing an item', t => {
  const controller = setup(t);
  for (const action of ['drift', 'item', 'accelerate', 'lookBack']) {
    controller.setTouch(action, true);
    controller.setTouch(action, false, true);
  }
  assert.ok(Object.values(controller.getInput()).every(value => !value));
  for (const action of ['brake', 'right', 'item', 'drift']) controller.setTouch(action, true);
  controller.target.dispatchEvent(new Event('blur'));
  assert.ok(Object.values(controller.getInput()).every(value => !value));
});

test('switching from touch to a held keyboard button does not throw or double-use', t => {
  const controller = setup(t);
  controller.setTouch('item', true);
  assert.equal(controller.getInput().item, true);
  const key = type => controller.target.dispatchEvent(Object.assign(new Event(type), { code: 'KeyE' }));
  key('keydown');
  controller.setTouch('item', false);
  const overlapping = controller.getInput();
  assert.ok(!overlapping.item && overlapping.itemHeld && !overlapping.itemReleased);
  key('keyup');
  assert.equal(controller.getInput().itemReleased, true);
});
