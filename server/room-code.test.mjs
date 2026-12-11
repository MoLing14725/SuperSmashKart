import assert from 'node:assert/strict';
import { test } from 'node:test';
import { displayRoomCode, independentRoomCode, platformRoomId, platformVersionFromUrl, roomCodeFromInput } from '../src/room-code.js';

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

test('shortens production ShortGame rooms for the live game version and restores the full ID on join', () => {
  const version = '6c3829f4-d0a1-4ab1-9b36-20cc5ae62959';
  for (const suffix of ['000000000000000000000000', '0123456789abcdef02468ace', 'ffffffffffffffffffffffff']) {
    const id = `${version}-${suffix}`;
    const code = displayRoomCode(id, version);
    assert.match(code, /^SG-[A-Za-z0-9_-]{16}$/);
    assert.equal(platformRoomId(roomCodeFromInput(`  ${code}  `), version), id);
    assert.equal(platformRoomId(roomCodeFromInput(`https://shortgame.ai/g/supersmashkart?room=${id}&play=1`), version), id);
  }
});

test('gets the ShortGame version from the served module in live games and upload previews', () => {
  const version = '6c3829f4-d0a1-4ab1-9b36-20cc5ae62959';
  assert.equal(platformVersionFromUrl(`https://content.shortgame.ai/v/${version}/src/room-code.js`), version);
  assert.equal(platformVersionFromUrl(`https://content.shortgame.ai/__upload-preview/${version}.123.signature/src/room-code.js`), version);
  assert.equal(platformVersionFromUrl(`https://example.com/v/${version}/src/room-code.js`), null);
  assert.equal(platformVersionFromUrl(`https://content.shortgame.ai/v/${version}-extra/src/room-code.js`), null);
  assert.equal(platformVersionFromUrl('file:///game/src/room-code.js'), null);
});

test('preserves full production IDs when the version is unavailable or differs', () => {
  const oldVersion = '6c3829f4-d0a1-4ab1-9b36-20cc5ae62959';
  const currentVersion = '00000000-0000-4000-8000-000000000000';
  const id = `${oldVersion}-0123456789abcdef02468ace`;
  assert.equal(displayRoomCode(id, null), id);
  assert.equal(displayRoomCode(id, currentVersion), id);
  assert.equal(platformRoomId(id, currentVersion), id);
  assert.equal(platformRoomId('SG-invalid', currentVersion), 'SG-invalid');
  assert.equal(displayRoomCode('MN234Z', currentVersion), 'MN234Z');
});
