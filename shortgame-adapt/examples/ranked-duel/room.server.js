export function initial(seats, rng, setup) {
  return {
    hp: Array(seats).fill(9), shields: Array(seats).fill(0), turn: 0, moves: 0, winner: null, done: false,
    decks: setup?.decks ?? Array.from({ length: seats }, () => ["Spark"]),
  };
}

export function update(state, seat, action) {
  if (!Number.isInteger(action?.card) || seat !== state.turn || state.done) return { state, reject: "Wait for your turn." };
  const card = state.decks[seat]?.[action.card];
  if (!card) return { state, reject: "Choose one of your cards." };
  const hp = state.hp.slice();
  const shields = state.shields.slice();
  const other = 1 - seat;
  if (card === "Ward") shields[seat] = 2;
  const power = card === "Ward" ? 2 : 4;
  hp[other] = Math.max(0, hp[other] - Math.max(0, power - shields[other]));
  shields[other] = 0;
  const moves = state.moves + 1;
  const done = hp[other] === 0 || moves === 8;
  const winner = done ? hp[0] === hp[1] ? null : Number(hp[1] > hp[0]) : null;
  return { state: { ...state, hp, shields, moves, turn: other, winner, done } };
}

export function view(state, seat) {
  const { hp, turn, moves, winner, done } = state;
  return { hp, turn, moves, winner, done, hand: state.decks[seat] };
}

export function result(state) {
  if (!state.done) return { done: false };
  return {
    done: true, scores: state.hp.map((_, seat) => Number(state.winner === seat)),
    report: { winner: state.winner, moves: state.moves },
  };
}

export function bot(view, seat, ctx) {
  if (view.done || view.turn !== seat || !view.hand.length) return null;
  const spark = view.hand.indexOf("Spark");
  return { card: spark >= 0 && ctx.rng() < 0.8 ? spark : Math.floor(ctx.rng() * view.hand.length) };
}
