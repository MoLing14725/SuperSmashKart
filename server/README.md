# Online races

## ShortGame rooms

Build the export from the repository root with a local copy of the Three.js 0.170.0 npm package, then open it using the current ShortGame SDK `preview.mjs`.

```powershell
node tools/build-shortgame.mjs .local-tools/shortgame-eight-player/build .local-tools/shortgame-deps/package
node .local-tools/shortgame-native-sdk/scripts/preview.mjs .local-tools/shortgame-eight-player/build 8112
```

The export places `room.json`, `room.server.js`, and `account.server.js` beside `index.html`. Use the native `ShortGame.rooms` API and a signed-in ShortGame account. Start → Online → select a racer and race settings → create a room, enter a friend's room ID, or choose Quick Match. Quick Match uses three laps and groups racers by engine class and steering mode. After 60 seconds, ShortGame fills all remaining seats in one operation. The SDK offers a fixed delay per queue. Quick Match enters loading automatically when full. Private rooms use the host's race settings and show Start race to the host once all eight seats are filled.

## Local preview with CPU racers

From the repository root, build the game with a local copy of the Three.js 0.170.0 npm package and start the preview.

```powershell
node tools/build-shortgame.mjs .local-tools/shortgame-eight-player/build .local-tools/shortgame-deps/package
node server/online.mjs --preview .local-tools/shortgame-eight-player/build 8094
node --test server/matchmaker.test.mjs
```

Open [the preview](http://127.0.0.1:8094/) and choose a local test profile. Use a different profile in each tab. The Guest profile can play solo. The preview runs the game in an opaque sandboxed iframe and keeps its test identities and signing key local.

Select a character, engine class, driving mode and lap count before creating, joining or queuing for a race. Public matchmaking groups players by class, driving mode and lap count and starts when all eight seats are occupied. The service adds one CPU racer after a randomly selected wait of 10 to 30 seconds, then picks a new delay for the next seat. When a player joins a waiting match, they take an existing CPU seat first. Private rooms use six-character codes. The host chooses two to eight total seats, the direction of Palm Cove Circuit, the engine class and the lap count. The host can add a CPU racer to an empty seat or remove a racer from an occupied seat. A full room waits for the host to select Start race. Invited players race with the host's settings. The ShortGame interface uses a reversible 22-character form of the platform's UUID for private rooms and follows the fixed settings in `room.json`. Both interfaces accept previous invite formats. Reloading with the same profile resumes the assigned seat.

The game loads scenes behind a loading screen for at least three seconds. Online clients report when they finish loading. The server waits for all human drivers or a 15-second limit before running the shared countdown.

## Optional external service

To use gradual CPU fill in a hosted game, host `server/online.mjs` as a separate process with `TKR_SESSION_KEY` set to a base64url-encoded key of at least 32 random bytes and an optional `TKR_PORT`. Put it behind HTTPS. Keep the service on a single instance since waiting rooms and races live in memory. Set `multiplayer` and `externalMultiplayer` in the listing for the deployment that uses this service.

The bundled ShortGame declaration exposes `player.get()` for use in the iframe. To enable authenticated hosted races, the launch integration needs a ShortGame credential the identity adapter can verify on the server. Once the adapter verifies the account and its non-guest status, call `issueSession` from `session.mjs` with the shared server-side key and the verified platform ID and username. Supply the resulting short-lived bearer credential in the game iframe before loading `src/main.js`.

```js
window.TurboKartOnline = { endpoint: raceServiceHttpsOrigin, token: verifiedSessionToken };
```

The launch integration can also pass a `room` code for an invitation. It prefills the join field after racer selection. The game checks that the signed session and the SDK report the same account ID. The race service verifies the signed session on every request and uses the verified username for the race roster and standings.
