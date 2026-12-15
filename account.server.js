function selection(value, stored = false) {
  if (!value || !['easy', 'normal', 'hard'].includes(value.difficulty) ||
      !['manual', 'assist'].includes(value.driveMode) ||
      !Number.isInteger(value.characterIndex) || value.characterIndex < 0 || value.characterIndex >= 8) return null;
  const { difficulty, driveMode, characterIndex, map = 'palm-cove' } = value;
  const available = ['palm-cove', 'sky-harbor', 'coral-reef', 'kyoto-bloom', 'dutch-windmills', 'giza-sands',
    'rio-carnival', 'iceland-lights', 'venice-tide', 'mexico-fiesta', 'paris-glow', 'kenya-safari',
    'alpine-rail', 'guilin-river', 'outback-rush', 'marrakesh-market'].includes(map);
  // Keep the rest of a saved selection when its course has been retired.
  if (!available && !stored) return null;
  return { difficulty, driveMode, characterIndex, map: available ? map : 'palm-cove' };
}

export function act(account, name, args) {
  const next = name === 'select-race' ? selection(args) : null;
  return next ? { account: next, result: true } : { reject: 'Invalid race selection.' };
}

export function setup(accounts) {
  const selections = accounts.map(account => selection(account, true));
  const { difficulty, driveMode, map = 'palm-cove' } = selections[0] ?? { difficulty: 'normal', driveMode: 'manual' };
  return { setup: { difficulty, driveMode, map, startGate: 'waiting',
    characters: selections.map(account => account?.characterIndex ?? null) } };
}
