const sdk = window.ShortGame;
const rank = document.querySelector("#rank");
const cancel = document.querySelector("#cancel");
const statusLine = document.querySelector("#status");
const shopStatus = document.querySelector("#shop-status");
const buy = document.querySelector("#buy");
const inventory = document.querySelector("#inventory");
const hand = document.querySelector("#hand");
const health = document.querySelector("#health");
const board = document.querySelector("#board");
const position = document.querySelector("#rank-position");
const ladder = { board: "duel", season: "S1" };
let previousPhase;
let boardUpdate = 0;
let renderedHand;

async function refreshAccount() {
  const { data } = await sdk.account.get();
  inventory.textContent = data.coins + " coins · " + data.cards.join(", ") + " · " + data.played + (data.played === 1 ? " duel played" : " duels played");
  buy.disabled = data.shop[0].sold;
  if (data.shop[0].sold) buy.textContent = "Ward sold out";
}

async function refreshLadder() {
  const [me, rows] = await Promise.all([sdk.leaderboard.me(ladder), sdk.leaderboard.top(ladder)]);
  if (me) position.textContent = "Your rank: " + me.rank + " · " + me.score + " points";
  board.replaceChildren(...rows.map(row => {
    const item = document.createElement("li");
    item.textContent = row.name + " · " + row.score;
    return item;
  }));
  board.hidden = rows.length === 0;
}

if (!sdk) statusLine.textContent = "Open this build in the ShortGame preview to play ranked.";
else {
  statusLine.textContent = "Find a ranked opponent.";
  rank.disabled = false;
  rank.onclick = async () => {
    rank.disabled = true;
    try {
      await sdk.player.login();
      await sdk.rooms.queue("ranked");
    } catch (error) {
      statusLine.textContent = error === "cancelled" ? "Queue cancelled." : error.message;
      if (error?.roomId) await sdk.rooms.join(error.roomId).catch(() => {});
      rank.disabled = false;
    } finally { cancel.hidden = true; }
  };
  cancel.onclick = () => void sdk.rooms.cancel();
  buy.onclick = async () => {
    buy.disabled = true;
    shopStatus.textContent = "";
    try {
      await sdk.player.login();
      const result = await sdk.account.call("buy", { slot: 1 });
      shopStatus.textContent = result.card + " added to your deck.";
    } catch (error) { shopStatus.textContent = error.message ?? "Sign-in cancelled."; }
    finally { await refreshAccount(); }
  };
  sdk.rooms.on("queue", event => {
    cancel.hidden = event.status !== "waiting";
    if (event.status === "waiting") statusLine.textContent = "Waiting for an opponent…";
  });
  sdk.rooms.on("state", state => {
    const { data, phase, seat } = state;
    const changed = phase !== previousPhase;
    previousPhase = phase;
    if (phase === "waiting") {
      statusLine.textContent = "Waiting for both seats…";
      return;
    }
    if (!data) return;
    health.hidden = false;
    health.textContent = "You: " + data.hp[seat] + " HP · Opponent: " + data.hp[1 - seat] + " HP";
    if (phase === "playing") {
      if (changed) sdk.start();
      statusLine.textContent = data.turn === seat ? "Your turn." : "Opponent’s turn.";
    } else {
      if (changed) {
        sdk.finish();
        clearInterval(boardUpdate);
        let tries = 0;
        const update = () => {
          void refreshAccount().catch(() => {});
          void refreshLadder().catch(() => {});
          if (++tries >= 8) clearInterval(boardUpdate);
        };
        boardUpdate = setInterval(update, 700);
        update();
      }
      statusLine.textContent = data.winner === null ? "Draw." : data.winner === seat ? "You won." : "Opponent won.";
      rank.disabled = false;
    }
    const nextHand = JSON.stringify([state.roomId, phase, state.frame, seat, data.hand, state.rejected]);
    if (nextHand === renderedHand) return;
    renderedHand = nextHand;
    hand.replaceChildren(...data.hand.map((card, index) => {
      const button = document.createElement("button");
      button.textContent = "Play " + card;
      button.disabled = phase !== "playing" || data.turn !== seat;
      button.onclick = () => {
        button.disabled = true;
        void sdk.rooms.send({ card: index }).catch(error => {
          statusLine.textContent = error.message;
          button.disabled = false;
        });
      };
      return button;
    }));
  });
  sdk.player.on("change", () => void refreshAccount().catch(() => {}));
  void refreshAccount().catch(error => { shopStatus.textContent = error.message; });
}
