function selection(value) {
  if (!value || !['easy', 'normal', 'hard'].includes(value.difficulty) ||
      !['manual', 'assist'].includes(value.driveMode) || ![1, 3, 5].includes(value.laps) ||
      !Number.isInteger(value.characterIndex) || value.characterIndex < 0 || value.characterIndex >= 8) return null;
  const { difficulty, driveMode, laps, characterIndex } = value;
  return { difficulty, driveMode, laps, characterIndex };
}

export function act(account, name, args) {
  const next = name === 'select-race' ? selection(args) : null;
  return next ? { account: next, result: true } : { reject: 'Invalid race selection.' };
}

export function setup(accounts) {
  const { difficulty, driveMode, laps } = selection(accounts[0]) ?? { difficulty: 'normal', driveMode: 'manual', laps: 1 };
  return { setup: { difficulty, driveMode, laps, startGate: 'waiting',
    characters: accounts.map(account => selection(account)?.characterIndex ?? null) } };
}
