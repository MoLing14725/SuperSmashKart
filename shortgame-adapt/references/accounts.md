# Account data and season boards

Use `localStorage` for automatic progress and settings, `ShortGame.saves` for explicit versioned saves, and `ShortGame.account` for server-controlled data such as coins, purchases and rankings.

Read game account data with `ShortGame.account.get()` to receive `{ data, version }`. Each game and account has one JSON document up to 64 KB. For a transaction, call `ShortGame.account.call(name, args, opId?)`. The SDK generates a UUID when omitted. Keep an operation ID when retrying the same request. ShortGame keeps the outcome for 30 days and applies at most ten new actions per account per second. Give each action a fresh operation ID.

## Account script

Place `account.server.js` at the build root. The script uses the room runtime’s QuickJS limits and supports these optional synchronous named exports.

| Export | Return value |
| --- | --- |
| `init()` | Default JSON data for a new account |
| `view(account)` | JSON to show the client |
| `act(account, name, args, ctx)` | `{ account, result }` or `{ reject: "reason" }` |
| `setup(accounts, ctx)` | `{ setup, season? }` |
| `settle(accounts, match, ctx)` | `{ accounts, boards?, ratings? }` |

`setup` and `settle` receive account data by seat. The settlement match carries platform fields, `report`, `setup` and `season`. Script timestamps use Unix milliseconds. `ctx` has `now`, `opId`, an optional `season` and seeded `rng()`. Use the context for time and randomness. Handle both `completed` and `abandoned`; an abandoned match has no scores or report. Only scored matches run settlement.

Settlement can return `boards: [{ board, seat, score, mode }]` with integer scores and mode `max`, `set` or `add`, and `ratings: [{ queue, seat, rating }]` with integer ratings. ShortGame writes every board update to the season established at match start, or the empty season when omitted. The account, rating and board changes commit together once per match. Failed settlements are retried.

## Show scores and progress

- `leaderboard.top({ board: "duel", season: "S1", limit: 20 })` lists names and scores. The default limit is 20 and the maximum is 100.
- `leaderboard.me({ board: "duel", season: "S1" })` returns a one-based `rank` and `score`, or `null`.
- Omit `board` to use the original game leaderboard. The original `leaderboard.top(20)` call still works. Solo games can provide `score.server.js` with pure `validateScore(replay)`. Return the score calculated from the replay, or `null` for an invalid run. Call `leaderboard.submit(replay)` only for solo games.
- For versioned saves use `saves.get()` and `saves.set(data, version)`. Keep each save within 16 KB. On a conflict, fetch the latest version.

When a guest signs in, their data transfers if the signed-in account has no data. Ratings take the higher value. A `max` board keeps the higher score; other modes keep the signed-in score where present. The platform sends `account.merged` to a configured webhook.

[Ranked Duel](../examples/ranked-duel/index.html) uses a purchase action, locked deck snapshots, coin settlement, a season board and hidden ratings. [Server API](server.md) describes account reads, actions and administrative corrections from a backend.

## Computer seats

When a match includes a computer seat, `setup` and `settle` receive that seat's default account data from `init()`, or `null` if the script has no initializer. Seat indexes stay aligned with the room. Settlement discards account, board and rating writes for computer seats. Human writes apply as usual. Use `match.seats[].bot` if settlement needs to distinguish a computer seat, and treat a missing field in older matches as `false`.
