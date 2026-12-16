# Rooms and matchmaking

ShortGame injects `window.ShortGame` before game code. See [SDK declarations](shortgame.d.ts) for JS and TS signatures. Call `start()` when gameplay starts and `finish()` when a round ends.

## Build files

Put `room.json` and `room.server.js` at the root. Choose `turn` for discrete moves or `realtime` for simultaneous controls. Use 2–16 seats, optional `lateJoin` (default false) and `stepMs` of 16, 33, 50 or 100 (default 50). Use 16 ms only for action-heavy realtime games with up to 8 seats. It increases bandwidth and server load. Optionally include legal object actions in `actions` for sample gameplay checks.

```json
{
  "mode": "turn",
  "seats": 2,
  "actions": [{ "cell": 0 }, { "cell": 4 }],
  "accounts": "any",
  "queues": {
    "quick": {},
    "ranked": { "scored": true, "rating": true }
  }
}
```

A room or queue may require `accounts: "signed-in"`. Scored queues require signed-in players by default. Queue names match `^[a-z][a-z0-9-]{0,23}$`. Declare up to eight queues. Leaving out `queues` gives a single `quick` queue.

- `rooms.quick()` chooses the first unscored and unrated queue. Those queues fill the earliest available waiting room.
- `rooms.queue(name)` resolves when the player joins a room. Listen to `rooms.on("queue", listener)` for `waiting`, `matched`, `cancelled` and `timeout` with `queue` and `waitedMs`. Scored or rated queues allocate a room when all seats are filled. Rated pairing starts within ±100 and widens by 50 every five seconds up to ±1000. Both players must qualify. The host sends a heartbeat every five seconds and times out after two minutes. A missing heartbeat ends the queue entry after 15 seconds.
- `rooms.cancel()` removes a waiting entry. If the match is ready, the original `queue()` promise resolves to the room.
- `rooms.create()` opens a private room and `rooms.join(roomId)` joins an existing room. Your game can show the returned `invite` URL for that room. The listing’s **Invite friends** action creates and shares its own room. The local preview shows its active invite above the game.
- When an account already occupies a scored seat, the 409 error includes `roomId`. Use `rooms.join(roomId)` to reconnect. Signed-out players see “Sign in to play this mode.” Call `ShortGame.player.login()` from a user action.

## Managing a private lobby

The player who creates a private room can manage it before it starts. Existing rooms created before lobby controls were introduced have no host controls. Read `state.lobby` from `rooms.on("state", listener)` when the room is waiting. It gives you `seatLimit`, `isHost`, and the reserved seats with their types. Seat numbers start at zero. A scheduled bot has `kind: "scheduled-bot"` and a Unix-millisecond `joinAt`.

- `rooms.setSeatLimit(seats)` changes the seat limit for this room. The game script must initialize for the requested number of seats. Limits are 2–16, or 2–8 with `stepMs: 16`. Remove occupants and scheduled bots in the seats you plan to drop before shrinking.
- `rooms.addBot(seat, { delayMs: 1000 })` reserves an empty seat for a bot that joins after the requested delay. Use `{ randomDelayMs: { min: 500, max: 2500 } }` for a random delay per bot, or omit the timing for 500–1500 ms. Delays are whole milliseconds from 0 to 600,000. The promise returns `{ seat, joinAt }` when the schedule is accepted. Enable bots in `room.json` and export `bot()`. Use `bots.privateAfterSeconds: false` for host-controlled fill only.
- `rooms.kick(seat)` removes a player or bot, or cancels a scheduled bot. A removed player cannot rejoin that room. Use `rooms.leave()` to leave your own seat.

The room starts when its seats are filled by connected players and bots. The server rejects lobby commands from other players with status 403 and closes lobby management once the room starts. Test these controls in a hosted private room or Studio's connected preview.

## Authoritative room script

Use synchronous named functions, immutable module constants and JSON state. QuickJS gives the script 16 MiB of memory and 50 ms per call. Serialized room state and per-seat views are each limited to 64 KB.

- `initial(seats, rng, setup)` receives the durable start-of-match setup. Use `rng()` for seeded randomness. Optional `onJoin(state, seat, player)` and `onLeave(state, seat)` return state. The player has `name`, `account`, `guest` and the `id` alias of `account`.
- `view(state, seat)` returns data visible to that seat. Keep secrets in `state.private[seat]` and expose only the caller’s private fields.
- `update(state, seat, action)` returns `{ state }` for a turn. For an invalid move, return unchanged state and `reject`.
- `step(state, inputs, dtMs, frame)` handles an ordered control array for each seat. Ignore invalid inputs. For client prediction use `rooms.connect({ predict })`; its return value provides `predict()` and `sample()`. Connecting from inside a room uses the current room.
- Export `result(state)` and return `{ done }` with optional integer `scores` by seat and optional JSON `report` up to 16 KB. For open-ended play, return `{ done: false }`. A completed match stores the report alongside separately generated platform fields. A started match with no connected seats for 60 seconds ends as `abandoned`.

At match formation for scored or rated queues, or when a regular room first starts, ShortGame runs the account script’s `setup` export when provided. Otherwise it sends a synchronous `match.prepare` webhook when configured. The response is `{ setup, season? }`. Setup has a 32 KB limit and season has a 32-character limit. The value is persisted for all clients and across realtime restarts. Webhook preparation has a five-second attempt limit and two retries. An unsuccessful queue attempt returns players to waiting. Without a setup provider the snapshot contains `null`.

Listen to `rooms.on("state", listener)` before joining. Read state from the server, including on reconnect. A room preparing setup can emit `data: null` while waiting. Send actions only during `playing` and keep at most 32 unacknowledged actions. Run the bundled `room-check` and test the intended gameplay with two tabs before publishing. Staging a Skill upload and publishing a hosted room check configuration, script exports, resource limits and room behavior in a short smoke test. The local checker also reports warnings when randomized play fails to finish or computer players stall or submit rejected actions.

## Rendering realtime games

Keep the latest state in the listener and draw from `requestAnimationFrame`. Sample buffered server frames for other players and use prediction for your own controls. `predictLocalStep` applies the same movement rules as the server to the local seat.

```js
const { rooms } = ShortGame;
let state;
rooms.on("state", next => { state = next; });
const live = await rooms.connect({
  predict: (data, controls, dt, frame) =>
    predictLocalStep(data, state.seat, controls, dt, frame),
});
function render() {
  requestAnimationFrame(render);
  const sample = live.sample();
  const predicted = live.predict();
  if (!sample?.from.data || !sample.to.data || !predicted) return;
  const { from, to, alpha } = sample;
  clearArena();
  to.data.dots.forEach((next, seat) => {
    if (seat === state.seat) drawDot(predicted.dots[seat]);
    else drawDot({
      x: from.data.dots[seat].x + (next.x - from.data.dots[seat].x) * alpha,
      y: from.data.dots[seat].y + (next.y - from.data.dots[seat].y) * alpha,
    });
  });
}
requestAnimationFrame(render);
```

Arena Dots uses this pattern and caps the visual correction after a missed browser frame. To try it with three or four players, change `seats` in its `room.json` and open the preview in that many browser contexts.

## Existing external multiplayer

An external game continues to use its own backend, room UI and invitations. Enable `multiplayer` and `externalMultiplayer` in the listing. Test HTTPS/WSS and reconnect inside the opaque-origin iframe. For credentials that authenticate a ShortGame player to your backend, use the [server integration](server.md).

## Filling seats with computer players

Set `"bots": { "afterSeconds": 10, "privateAfterSeconds": 30 }` in `room.json`. Queue delays are integers from 0 to 100 seconds. Private rooms default to 30 seconds, accept integers from 0 to 600, and can opt out with `"privateAfterSeconds": false`. Newly created private rooms stagger automatic bot arrivals after that wait. Each named queue can set its own `"bots": { "afterSeconds": 20 }` or use `"bots": false`. Scored and rated queues prefer a full group of compatible people. In casual rooms, a friend using an invitation can take an empty seat or reserve the lowest-numbered available computer seat, even after the match starts. The computer keeps playing until the friend connects. At connection time the seat keeps its state and the room calls `onJoin`.

Export a synchronous `bot(view, seat, { frame, rng })` from `room.server.js`. It receives the same seat-specific view used by the client. Return a normal action object or `null` to wait. Use the seeded `rng()` for repeatable decisions, including occasional mistakes. Turn-based seats think for 600–1500 ms per state change. Realtime decisions are staggered and capped at one per seat per 100 ms. Larger rooms spread decisions over more frames to leave time for simulation and client views. Keep each decision small enough to share the room's CPU budget with the game script. Computers pause when everyone disconnects.

In `onJoin`, room scripts can read `player.bot`. Computer players also have `player.guest === true`. The platform sends clients the usual connected seat numbers without a computer flag. The room script controls the contents of `view`.

Start with `stepMs: 50` for large realtime rooms with computer players. Check frame time with your own script before choosing a shorter step.
