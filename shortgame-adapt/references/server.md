# Server integration

The ShortGame API and key set are hosted at `https://shortgame.ai`. The public key endpoint is **https://shortgame.ai/.well-known/shortgame-jwks.json**.

## Authenticate a player to your backend

With `ShortGame.player.token()`, send `token` to your backend over HTTPS. Verify it there with the published JWKS, issuer and your game’s exact ID as the audience. Studio preview audiences use `preview:<previewVersionId>`. Treat the `sub` as the player’s game-specific ID. `guest` identifies a guest and `expiresAt` in the SDK response is Unix milliseconds. Tokens last five minutes and include `iat`, `exp` and `jti`.

```js
import { createRemoteJWKSet, jwtVerify } from "jose";

const issuer = "https://shortgame.ai";
const keys = createRemoteJWKSet(new URL("/.well-known/shortgame-jwks.json", issuer));

export async function authenticate(token, gameId) {
  const { payload } = await jwtVerify(token, keys, {
    issuer, audience: gameId, algorithms: ["ES256"],
    requiredClaims: ["iat", "exp", "jti", "sub", "guest"],
  });
  if (!/^acct_[A-Za-z0-9_-]{22}$/.test(payload.sub) || typeof payload.guest !== "boolean") {
    throw new Error("Invalid player claims");
  }
  return { account: payload.sub, guest: payload.guest };
}
```

Use `player.login()` to ask the host to sign in when required. Listen for `player.on("change", listener)` to refresh account data after the guest merge.

## Call ShortGame from your server

As the game’s owner, open its edit page and expand **Server settings (optional)** at the bottom. Create a server key and save it immediately. Each game can have two active keys. Revoke an old key after rolling out its replacement. Keep keys in your backend’s secret store.

Send `Authorization: Bearer sgk_…` and JSON for writes. Each key is scoped to one game and limited to 20 requests per second.

| Method and path | Request or response |
| --- | --- |
| `PUT /v1/server/ratings` | Array of `{ queue, account, rating }` |
| `GET /v1/server/matches/:id` | Platform match fields plus the game's `report` field |
| `GET /v1/server/matches?after=&limit=` | `{ matches, nextAfter }` sorted by end time, up to 100 |
| `GET /v1/server/accounts/:account` | Full `{ data, version }` |
| `POST /v1/server/accounts/:account/actions` | `{ name, args, opId }`, same transaction as the SDK |
| `PUT /v1/server/accounts/:account` | `{ data, ifVersion }`, 409 on stale version |
| `GET /v1/server/leaderboards/:board?season=` | Names and scores in the named board and season |

## Receive webhooks

Save an HTTPS production callback URL and optionally an HTTPS Studio preview callback URL. Local development accepts HTTP. Save the `whsec_…` signing secret when shown. Use **Send test event** or **Test preview** to send a `ping`.

- `match.prepare` includes `matchId`, `queue`, `preview` and `seats` with `seat`, `account`, `guest`, `rating`. Respond with HTTP 2xx and `{ setup, season? }` within five seconds.
- `match.completed` includes the match record. Return 2xx after durable receipt. Retries use the same event ID and exact body at intervals of 10 s, 30 s, 2 min, 10 min, 1 h, 6 h and 24 h. Use the event ID to deduplicate.
- `account.merged` includes the anonymous `from` and `to` account IDs. Use those IDs to reconcile your per-game records.
- Studio room events go to the preview URL and carry `preview: true`.

Read the raw request bytes prior to JSON parsing. Use the full signing secret including its prefix. The signature covers the timestamp followed by a dot and the body.

```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhook(rawBody, signature, secret) {
  const fields = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(signature ?? "");
  if (!fields) return false;
  const [, timestamp, hex] = fields;
  if (Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300) return false;
  const actual = Buffer.from(hex, "hex");
  const expected = createHmac("sha256", secret)
    .update(timestamp + ".")
    .update(rawBody)
    .digest();
  return timingSafeEqual(actual, expected);
}
```

## Computer seats in matches

Each seat in new `match.prepare` and `match.completed` events and new records returned by the server match API has a boolean `bot` field. Older records can omit it. Computer seats have `guest: true` and an opaque account identifier with no account record. During `match.prepare`, their rating is the rounded mean of the human participants' ratings. During `match.completed`, their connected time is zero.
