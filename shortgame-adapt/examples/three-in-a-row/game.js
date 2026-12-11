// Standalone rules mirror the room rules. Online, only server state drives the board.
const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const sdk = window.ShortGame;
const statusLine = document.querySelector("#status");
const board = document.querySelector("#board");
const local = document.querySelector("#local");
const online = document.querySelector("#online");
let round;
let localRound = false;
let active = false;
let pending = false;
let roomId;

const buttons = Array.from({ length: 9 }, (_, index) => {
  const button = document.createElement("button");
  button.setAttribute("aria-label", "Cell " + (index + 1));
  button.disabled = true;
  button.onclick = async () => {
    if (localRound) {
      const { turn } = round.data;
      const marks = round.data.board.slice();
      marks[index] = turn;
      const won = lines.some(line => line.every(cell => marks[cell] === turn));
      render({ phase: won || marks.every(mark => mark !== null) ? "ended" : "playing",
        data: { board: marks, turn: 1 - turn, winner: won ? turn : null } });
    } else if (!pending) {
      pending = true;
      render(round);
      try { await sdk.rooms.send({ cell: index }); }
      catch (error) { pending = false; render(round); statusLine.textContent = error.message; }
    }
  };
  board.append(button);
  return button;
});

function render(snapshot) {
  const { data, phase, seat, rejected } = snapshot;
  round = snapshot;
  if (phase === "playing" && !active) sdk?.start();
  if (phase === "ended" && active) sdk?.finish();
  active = phase === "playing";
  const mine = localRound || seat === data.turn;
  statusLine.textContent = rejected ?? (phase === "waiting" ? "Invite a friend to take the second seat." :
    phase === "ended" ? data.winner === null ? "Draw." : localRound ? ["X won.", "O won."][data.winner] :
    data.winner === seat ? "You won!" : "Your friend won." :
    localRound ? ["X to move.", "O to move."][data.turn] : mine ? "Your turn." : "Your friend’s turn.");
  buttons.forEach((button, index) => {
    const value = data.board[index];
    button.textContent = value === null ? "" : ["X", "O"][value];
    button.disabled = pending || !active || !mine || value !== null;
  });
  local.hidden = !localRound && !!roomId;
  local.textContent = localRound ? "Play again" : "Play on this device";
}

local.onclick = () => {
  localRound = true;
  render({ phase: "playing", data: { board: Array(9).fill(null), turn: 0, winner: null } });
};
if (sdk) {
  online.hidden = false;
  online.onclick = async () => {
    online.disabled = true;
    try { await sdk.rooms.create(); }
    catch (error) { statusLine.textContent = error.message; online.disabled = false; }
  };
  sdk.rooms.on("state", state => {
    if (roomId !== state.roomId || state.ack !== round?.ack || state.rejected || state.phase !== "playing") pending = false;
    roomId = state.roomId;
    localRound = false;
    online.hidden = state.phase !== "ended";
    online.disabled = false;
    render(state);
  });
}
