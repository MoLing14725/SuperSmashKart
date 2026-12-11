import assert from 'node:assert/strict';
import { test } from 'node:test';
import { displayRoomCode, independentRoomCode, platformRoomId, roomCodeFromInput } from '../src/room-code.js';

test('uses shorter ShortGame codes without changing the underlying room identifiers', () => {
  for (const id of ['00000000-0000-4000-8000-000000000000', 'ffffffff-ffff-4fff-bfff-ffffffffffff', '61e434ed-0fab-44b3-99af-0fbdedab6ca1']) {
    const code = displayRoomCode(id);
    assert.match(code, /^[A-Za-z0-9_-]{22}$/);
    assert.equal(platformRoomId(roomCodeFromInput(`  ${code}  `)), id);
    assert.equal(platformRoomId(roomCodeFromInput(`https://example.com/play?invite=${id}`)), id);
    assert.equal(platformRoomId(roomCodeFromInput(id.toUpperCase())), id);
  }
});

test('accepts six-character independent codes and earlier hexadecimal invitations', () => {
  assert.equal(independentRoomCode('mn234z'), 'MN234Z');
  assert.equal(independentRoomCode('71Ad005Edf'), '71AD005EDF');
  assert.equal(independentRoomCode('0O1I23'), '');
  assert.equal(roomCodeFromInput('https://example.com/play'), '');
});
