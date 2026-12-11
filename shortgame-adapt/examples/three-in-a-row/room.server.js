const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

export function initial() {
  return { board: Array(9).fill(null), turn: 0, winner: null, done: false };
}

export function update(state, seat, action) {
  const cell = action?.cell;
  if (state.done || seat !== state.turn || !Number.isInteger(cell) || cell < 0 || cell > 8 || state.board[cell] !== null)
    return { state, reject: "Choose an empty cell on your turn." };
  const board = state.board.slice();
  board[cell] = seat;
  const won = lines.some(line => line.every(mark => board[mark] === seat));
  return { state: { board, turn: 1 - seat, winner: won ? seat : null, done: won || board.every(mark => mark !== null) } };
}

export function view(state) {
  return state;
}

export function result(state) {
  return { done: state.done };
}

export function bot(view, seat, ctx) {
  if (view.done || view.turn !== seat) return null;
  const open = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter(cell => view.board[cell] === null);
  if (!open.length) return null;
  if (ctx.rng() < 0.2) return { cell: open[Math.floor(ctx.rng() * open.length)] };
  const finishLine = player => open.find(cell =>
    lines.some(line => line.includes(cell) && line.every(mark => mark === cell || view.board[mark] === player))
  );
  return { cell: finishLine(seat) ?? finishLine(1 - seat) ?? open[0] };
}
