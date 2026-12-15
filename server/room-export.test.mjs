import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as room from '../room.server.js';
import { ROUTES } from '../src/adventure-layout.js';
import { createRoomRuntime } from '../shortgame-adapt/scripts/room-runtime.mjs';
import { roomSourceForExport } from '../tools/room-source.mjs';

test('room export preserves literals, automatic semicolons and distinct operators', async t => {
  const source = [
    '// dev only',
    'function newline() { return',
    '  100; }',
    'export function initial(n) {',
    '  const packed = "abc//def A = B / C";',
    "  const text = 'a,  b + c';",
    '  const name = `Seat ${n + 1} //  A`;',
    '  const lines = `a',
    '//b',
    '`;',
    '  const continued = "a\\',
    'b";',
    '  const regex = /a + b/;',
    '  let a = 7, b = "10", c = 4, d = 3, e = 5;',
    '  const ratio = a / b; // divide',
    '  const value = n ? .5 : 2;',
    '  return { packed, text, name, lines, continued, matches: regex.test("a  b"), ratio, value,',
    '    returned: newline() === undefined, sum: a + +b - --c, more: d ++ + e };',
    '}',
    'export function view(state) { return state; }',
    'export function step(state) { return { state }; }',
  ].join('\r\n');
  const compact = roomSourceForExport(source);
  assert.equal(roomSourceForExport(source), compact);
  for (const code of [compact, roomSourceForExport(compact)]) {
    const runtime = await createRoomRuntime(code, 'realtime');
    t.after(() => runtime.dispose());
    assert.deepEqual(runtime.initial(2, 0), {
      packed: 'abc//def A = B / C', text: 'a,  b + c', name: 'Seat 3 //  A',
      lines: 'a\n//b\n', continued: 'ab', matches: true, ratio: .7, value: .5,
      returned: true, sum: 14, more: 8,
    });
  }
});

test('room export checks UTF-8 bytes after packing', () => {
  const limit = 64 * 1024;
  assert.equal(Buffer.byteLength(roomSourceForExport(' '.repeat(20) + 'a'.repeat(limit - 1))), limit);
  assert.throws(() => roomSourceForExport('界'.repeat(Math.ceil(limit / 3))), /64 KiB/);
});

test('QuickJS retains the room API and both seat views at each turbo level', async t => {
  const source = readFileSync(new URL('../room.server.js', import.meta.url), 'utf8');
  const runtime = await createRoomRuntime(roomSourceForExport(source), 'realtime');
  t.after(() => runtime.dispose());
  for (const name of Object.keys(room)) assert.ok(runtime.has(name), name);
  const release = [[{ f: 1, b: 0, s: 0, d: false, i: false }], []];
  for (const level of [1, 2, 3]) {
    const host = room.onJoin(room.initial(2, 0), 0, { name: 'Guest' });
    const state = room.onJoin(host, 1, { bot: true });
    state.clock = 4000;
    state.elapsed = 500;
    Object.assign(state.racers[0], { drift: 1, level, speed: 25, driftHeld: true });
    const built = runtime.step(state, release, 33, 1);
    const local = room.step(state, release, 33).state;
    assert.equal(built.racers[0].boostKind, 'miniTurbo');
    assert.deepEqual(built, local);
    for (const seat of [0, 1]) assert.deepEqual(runtime.view(built, seat), room.view(local, seat));
    assert.deepEqual(runtime.onLeave(built, 1), room.onLeave(local, 1));
    assert.deepEqual(runtime.result({ ...built, done: true }, 2), room.result({ ...local, done: true }));
  }
});

test('ShortGame executes the same opening item exchange as the development room on each course', async t => {
  const source = readFileSync(new URL('../room.server.js', import.meta.url), 'utf8');
  const runtime = await createRoomRuntime(roomSourceForExport(source), 'realtime');
  t.after(() => runtime.dispose());
  const inputs = [[{ f: 1, b: 0, s: 0, d: false, i: true }], []];
  for (const map of ['palm-cove', ...Object.keys(ROUTES)]) {
    let local = room.initial(2, 0, { map });
    let built = runtime.initial(2, 0, { map });
    assert.equal(built.map, map);
    for (const seat of [0, 1]) {
      const player = { bot: seat === 1 };
      local = room.onJoin(local, seat, player);
      built = runtime.onJoin(built, seat, player);
    }
    assert.deepEqual(built, local);
    for (const state of [local, built]) {
      state.clock = 4000;
      state.elapsed = 500;
      state.racers[0].item = 'pulse';
      state.racers[1].coins = 3;
    }
    const snapshot = runtime.step(built, inputs, 33, 1);
    assert.equal(snapshot.racers[1].coins, 0);
    assert.deepEqual(snapshot, room.step(local, inputs, 33).state, map);
  }
});
