const COURSES = ['palm-cove', 'sky-harbor', 'coral-reef', 'kyoto-bloom', 'dutch-windmills', 'giza-sands',
    'rio-carnival', 'iceland-lights', 'venice-tide', 'mexico-fiesta', 'paris-glow', 'kenya-safari',
    'alpine-rail', 'guilin-river', 'outback-rush', 'marrakesh-market', 'rainbow-orbit'];

function selection(value, stored = false) {
  if (!value || !['easy', 'normal', 'hard'].includes(value.difficulty) ||
      !['manual', 'assist'].includes(value.driveMode) ||
      !Number.isInteger(value.characterIndex) || value.characterIndex < 0 || value.characterIndex >= 8) return null;
  const { difficulty, driveMode, characterIndex, map = 'palm-cove' } = value;
  const available = COURSES.includes(map);
  // Keep the rest of a saved selection when its course has been retired.
  if (!available && !stored) return null;
  return { difficulty, driveMode, characterIndex,
    ...(Number.isInteger(value.paint) && value.paint >= 0 && value.paint <= 16777215 ? { paint: value.paint } : {}),
    ...(Number.isInteger(value.kit) && value.kit > 0 && value.kit < 3125 ? { kit: value.kit } : {}),
    map: available ? map : 'palm-cove',
    ...(value.matchmaking === true ? { matchmaking: true } : {}) };
}

export function act(account, name, args) {
  const next = name === 'select-race' ? selection(args) : null;
  return next ? { account: next, result: true } : { reject: 'Invalid race selection.' };
}

export function setup(accounts, ctx) {
  const selections = accounts.map(account => selection(account, true));
  const { difficulty, driveMode, map = 'palm-cove' } = selections[0] ?? { difficulty: 'normal', driveMode: 'manual' };
  // Draw once when the match is formed. The platform persists this setup
  // for all seats and replays, including reconnects during the reveal.
  const gate = { map, startGate: 'waiting' };
  if (selections[0]?.matchmaking) {
    const pool = COURSES.slice();
    gate.series = Array.from({ length: 3 }, () => pool.splice(Math.floor(ctx.rng() * pool.length), 1)[0]);
    gate.map = gate.series[0];
    gate.startGate = 'draw';
  }
  // The same seed is replayed on every client, including reconnects.
  if (ctx?.rng && selections.includes(null)) gate.kitSeed = Math.floor(ctx.rng() * 3125);
  return { setup: { difficulty, driveMode, ...gate,
    ...(selections.some(s => s?.paint != null) ? { paints: selections.map(s => s?.paint ?? null) } : {}),
    ...(selections.some(s => s?.kit) ? { kits: selections.map(s => s?.kit ?? 0) } : {}),
    characters: selections.map(account => account?.characterIndex ?? null) } };
}
