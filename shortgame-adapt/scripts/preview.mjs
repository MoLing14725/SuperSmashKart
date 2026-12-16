// ShortGame preview, bound to loopback by default. Untrusted game code runs in an opaque iframe.
import { createHash, createHmac, generateKeyPairSync, randomBytes, randomInt, randomUUID, sign } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parseStoragePatch, StorageData, storageRequestLimit } from "./storage.mjs";
import * as runtime from "./room-runtime.mjs";

import { previewOptions } from "./cli.mjs";

const { directory, portArg, bind, remote } = previewOptions(process.argv.slice(2));
const root = await realpath(directory);
const sdk = await readFile(new URL("./sdk.js", import.meta.url));
const host = await readFile(new URL("./preview-host.js", import.meta.url));
const read = (name, limit = Infinity) => readFile(join(root, name)).then(file => {
  if (file.length > limit) throw new Error(name + " exceeds 64 KiB.");
  return file.toString("utf8");
}, error => {
  if (error.code !== "ENOENT") throw error;
});
await read("index.html").then(html => {
  if (!html?.trim()) throw new Error("The build needs index.html at its root.");
});
const [manifest, source, scoreSource, accountSource] = await Promise.all(
  ["room.json", "room.server.js", "score.server.js", "account.server.js"].map(name => read(name, 64 * 1024)),
);
if ((manifest === undefined) !== (source === undefined)) throw new Error("Include both room.json and room.server.js.");
if (remote && !manifest) throw new Error("sg dev requires room.json and room.server.js.");
if (remote && accountSource) throw new Error("Remote guest rooms do not support account.server.js.");
const config = remote || manifest === undefined ? undefined : runtime.parseRoomConfig(JSON.parse(manifest));
const rules = config && await runtime.createRoomRuntime(source, config.mode);

const usesBots = config && runtime.hasRoomBots(config);
if (usesBots && !rules.has("bot")) throw new Error("Missing export: bot (required when room.json enables bots)");

const accountRules = accountSource && await runtime.createAccountRuntime(accountSource);
const players = new Map();
const clients = new Set();
const rooms = new Map();
const results = new Map();
const boards = new Map();
const operations = new Map();
const waiting = new Map();
const audience = "preview:" + randomUUID();
const identityKey = randomBytes(32);
const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = publicKey.export({ format: "jwk" });
const kid = createHash("sha256").update(JSON.stringify(jwk)).digest("base64url");
const message = (text, status = 400, roomId) => Object.assign(new Error(text), { status, roomId });
const inviteUrl = room => "/?invite=" + room.id;
const roomInfo = room => ({ roomId: room.id, invite: inviteUrl(room) });
const context = (opId, season) => ({ now: Date.now(), opId, ...(season == null ? {} : { season }) });
const identify = (id, guest) => {
  const account = "acct_" + createHmac("sha256", identityKey).update(audience + ":" + (guest ? "guest:" : "user:") + id).digest("base64url").slice(0, 22);
  return { id: account, account, name: (guest ? "Guest " : "Player ") + id.slice(-4).toUpperCase(), guest };
};

function playerToken(actor, origin) {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + 300;
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const input = encode({ alg: "ES256", kid, typ: "JWT" }) + "." + encode({
    iss: origin, aud: audience, sub: actor.player.account, guest: actor.player.guest, iat, exp, jti: randomUUID(),
  });
  return { token: input + "." + sign("sha256", Buffer.from(input), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url"), expiresAt: exp * 1000 };
}

function selectQueue(name = config.quickQueue) {
  const q = name && Object.hasOwn(config.queues, name) && config.queues[name];
  if (!q) throw message("This queue is unavailable.", 404);
  return { name, scored: q.scored ?? false, rating: q.rating ?? false,
    accounts: config.accounts === "signed-in" ? "signed-in" : q.accounts ?? (q.scored ? "signed-in" : "any") };
}

function requirePlayer(actor, accounts) {
  if (actor.player.guest && accounts === "signed-in") throw message("Sign in to play this mode.");
}

function createRoom(queue) {
  const room = {
    id: randomUUID(), queue, seed: randomInt(2 ** 32), phase: "waiting", frame: 0,
    seats: Array(config.seats).fill(null), ack: Array(config.seats).fill(0),
    inputs: Array.from({ length: config.seats }, () => []),
    botTurns: new Map(), lastBotInput: new Map(), replacements: new Map(),
    streams: new Map(),
  };
  if (!accountRules?.has("setup")) room.state = rules.initial(config.seats, room.seed, null);
  rooms.set(room.id, room);
  return room;
}

const isOnline = (room, actor) => !!actor && !actor.bot &&
  [...room.streams.values()].some(stream => stream.actor === actor);
const forScript = actor => usesBots ? { ...actor.player, bot: actor.bot === true } : actor.player;
const accountData = actor => actor?.bot ? accountRules?.init() ?? null : actor?.account.data ?? null;

function start(room) {
  if (room.phase !== "waiting" || !room.seats.every(Boolean) || !room.seats.some(actor => !actor.bot)) return;
  if ([...room.replacements.values()].some(pending => pending.until > Date.now())) return;
  if (room.state === undefined) {
    const prepared = accountRules.setup(room.seats.map(accountData), context("setup:" + room.id));
    room.setup = prepared.setup;
    room.season = prepared.season;
    room.state = rules.initial(config.seats, room.seed, room.setup);
    room.seats.forEach((actor, seat) => { room.state = rules.onJoin(room.state, seat, forScript(actor)); });
  }
  room.startedAt = Date.now();
  room.phase = "playing";
  scheduleBots(room, true);
  settle(room);
  if (config.mode === "realtime" && room.phase === "playing") {
    room.stopFrames = runtime.scheduleRoomFrames(config.stepMs, () => tick(room), () => {
      console.warn("Preview room dropped overdue ticks:", room.id);
    });
  }
}

function fillBots(room) {
  const names = new Set(room.seats.filter(Boolean).map(actor => actor.player.name));
  room.seats.forEach((actor, seat) => {
    if (actor) return;
    let name;
    do { name = "Guest-" + randomInt(65536).toString(16).padStart(4, "0").toUpperCase(); }
    while (names.has(name));
    names.add(name);
    const id = identify(randomUUID(), true).id;
    const bot = { bot: true, player: { id, account: id, name, guest: true } };
    room.seats[seat] = bot;
    if (room.state !== undefined) room.state = rules.onJoin(room.state, seat, forScript(bot));
  });
  start(room);
}

function takeSeat(room, seat, actor) {
  room.replacements.delete(seat);
  room.seats[seat] = actor;
  room.ack[seat] = 0;
  room.inputs[seat] = [];
  room.lastBotInput.delete(seat);
  room.firstConnectedAt ??= Date.now();
  if (room.state !== undefined) room.state = rules.onJoin(room.state, seat, forScript(actor));
  start(room);
  scheduleBots(room, true);
}

function enter(room, actor, { matched = false, invited = false } = {}) {
  if (!room) throw message("Room not found.", 404);
  requirePlayer(actor, room.queue?.accounts ?? config.accounts);
  let seat = room.seats.indexOf(actor);
  const reconnect = seat !== -1;
  if (!reconnect) {
    if (room.phase === "ended" || ((room.queue?.scored || room.queue?.rating) && !matched))
      throw message("This room has no available seat.", 409);
    const now = Date.now();
    const pending = [...room.replacements].find(([, reservation]) => reservation.actor === actor && reservation.until > now);
    if (pending && invited) {
      pending[1].until = now + 30_000;
      return { ...roomInfo(room), seat: pending[0], reconnect };
    }
    seat = room.phase === "waiting" || config.lateJoin ? room.seats.indexOf(null) : -1;
    if (seat < 0 && invited) {
      seat = room.seats.findIndex((occupant, index) => occupant?.bot && !(room.replacements.get(index)?.until > now));
      if (seat >= 0) {
        room.replacements.set(seat, { actor, until: now + 30_000 });
        return { ...roomInfo(room), seat, reconnect };
      }
    }
    if (seat < 0) throw message("This room has no available seat.", 409);
    if (pending) room.replacements.delete(pending[0]);
    takeSeat(room, seat, actor);
    broadcast(room);
  }
  return { ...roomInfo(room), seat, reconnect };
}

function scheduleBots(room, reset = false) {
  if (config.mode !== "turn") return;
  if (reset) room.botTurns.clear();
  const now = performance.now();
  room.seats.forEach((actor, seat) => {
    if (actor?.bot && !room.botTurns.has(seat)) room.botTurns.set(seat, {
      actor, due: now + runtime.botThinkMs(room.seed, room.frame, seat), failures: 0,
    });
  });
}

function botAction(room, seat) {
  return rules.bot(rules.view(room.state, seat), seat, room.frame, room.seed);
}

if (usesBots) setInterval(() => {
  for (const room of rooms.values()) {
    if (room.phase === "ended" || !room.seats.some(actor => isOnline(room, actor))) continue;
    try {
      if (room.phase === "waiting") {
        if (room.queue?.scored || room.queue?.rating) continue;
        const delay = runtime.botDelay(config, room.queue?.name ?? null);
        if (delay !== undefined && Date.now() - room.firstConnectedAt >= delay * 1000 &&
            room.seats.every(actor => !actor || actor.bot || isOnline(room, actor))) {
          fillBots(room);
          broadcast(room);
        }
      } else if (config.mode === "turn") {
        const now = performance.now();
        const next = [...room.botTurns].filter(([seat, turn]) => turn.actor === room.seats[seat] && turn.due <= now)
          .sort(([, a], [, b]) => a.due - b.due)[0];
        if (!next) continue;
        const [seat, turn] = next;
        let moved;
        try {
          const action = botAction(room, seat);
          if (action !== null) {
            moved = rules.update(room.state, seat, action);
            if (moved.reject) throw new Error("Action rejected");
          }
        } catch {
          turn.due = ++turn.failures >= 3 ? Infinity : now + runtime.botThinkMs(room.seed, room.frame, seat);
          continue;
        }
        turn.due = Infinity;
        if (moved && !isDeepStrictEqual(room.state, moved.state)) {
          room.state = moved.state;
          room.frame++;
          settle(room);
          scheduleBots(room, true);
          broadcast(room);
        }
      }
    } catch (error) {
      console.error("Preview room script failed:", error.message);
    }
  }
}, 25).unref();

const queuedStatus = (entry, phase, name) => ({
  status: phase ?? entry?.status ?? "cancelled", queue: entry?.queue.name ?? name,
  waitedMs: entry ? Date.now() - entry.joined : 0, ...(entry?.room && { room: entry.room }),
});

function casual(actor, queue) {
  requirePlayer(actor, queue.accounts);
  const available = [...rooms.values()].find(room => room.queue?.name === queue.name &&
    room.phase === "waiting" && room.seats.includes(null));
  return enter(available ?? createRoom(queue), actor);
}

function queueRequest(actor, operation, payload) {
  const { name, id, heartbeat } = payload ?? {};
  const queue = selectQueue(name);
  let entry = waiting.get(id);
  if (entry && entry.actor !== actor) throw message("Queue not found.", 404);
  if (operation === "rooms.queue") {
    requirePlayer(actor, queue.accounts);
    if (!queue.scored && !queue.rating) return { ...queuedStatus(undefined, "matched", name), room: casual(actor, queue) };
    const active = [...rooms.values()].find(room => room.queue?.scored && room.phase !== "ended" && room.seats.includes(actor));
    if (queue.scored && active) throw message("Already in a scored match.", 409, active.id);
    if (queue.scored && [...waiting.values()].some(item => item.actor === actor && item.queue.scored && item.status === "waiting"))
      throw message("Already in a scored match.", 409);
    const now = Date.now();
    entry = { actor, queue, status: "waiting", joined: now, heartbeat: now };
    waiting.set(id, entry);
  } else if (operation === "rooms.cancel" && entry?.status === "waiting") {
    waiting.delete(id);
    return queuedStatus(entry, "cancelled", name);
  } else if (heartbeat && entry?.status === "waiting") {
    entry.heartbeat = Date.now();
  }
  return queuedStatus(entry, undefined, name);
}

if (config) setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of waiting) {
    if (now - entry.joined > 300_000) waiting.delete(id);
    else if (entry.status === "waiting" && (now - entry.heartbeat >= 15_000 || now - entry.joined >= 120_000)) entry.status = "timeout";
  }
  for (const name of Object.keys(config.queues)) {
    const queue = selectQueue(name);
    const candidates = [...waiting.values()].filter(entry => entry.queue.name === name && entry.status === "waiting");
    if (!candidates.length) continue;
    const window = entry => Math.min(1000, 100 + 50 * Math.floor((now - entry.joined) / 5000));
    const rating = entry => entry.actor.ratings.get(name) ?? 1000;
    const compatible = start => {
      const group = [candidates[start]];
      for (const entry of candidates.slice(start + 1)) {
        if (!queue.rating || group.every(other => Math.abs(rating(other) - rating(entry)) <= Math.min(window(other), window(entry))))
          group.push(entry);
        if (group.length === config.seats) break;
      }
      return group;
    };
    let group;
    for (let first = 0; first <= candidates.length - config.seats; first++) {
      const full = compatible(first);
      if (full.length === config.seats) { group = full; break; }
    }
    if (!group) {
      const delay = runtime.botDelay(config, name);
      if (delay === undefined || now - candidates[0].joined < delay * 1000) continue;
      group = compatible(0);
    }
    const room = createRoom(queue);
    try {
      group.forEach(entry => { entry.room = enter(room, entry.actor, { matched: true }); });
      if (group.length < config.seats) fillBots(room);
      group.forEach(entry => { entry.status = "matched"; });
    } catch (error) {
      rooms.delete(room.id);
      group.forEach(entry => { entry.room = undefined; });
      console.error("Preview setup failed:", error.message);
    }
  }
}, 500).unref();

function trackScore(id, score) {
  if (!results.has(id) || results.get(id) < score) results.set(id, score);
}

function settle(room) {
  const result = rules.result(room.state, config.seats);
  if (!result.done || room.phase === "ended") return;
  room.phase = "ended";
  room.stopFrames?.();
  result.scores?.forEach((score, seat) => {
    const actor = room.seats[seat];
    if (actor && !actor.bot) trackScore(actor.key, score);
  });
  if (!room.queue?.scored || !accountRules?.has("settle")) return;
  const endedAt = Date.now();
  const match = {
    matchId: room.id, game: audience, version: audience, queue: room.queue.name, scored: true,
    setup: room.setup ?? null, season: room.season ?? null, preview: true,
    startedAt: room.startedAt, startedFrame: 0, endedAt, endReason: "completed",
    report: result.report ?? null, scores: result.scores ?? null,
    seats: room.seats.map((actor, seat) => ({ seat, account: actor.player.account, guest: actor.player.guest, bot: actor.bot === true,
      joinedAt: new Date(room.startedAt).toISOString(), connectedMs: actor.bot ? 0 : endedAt - room.startedAt })),
  };
  const botSeats = new Set(room.seats.flatMap((actor, seat) => actor?.bot ? [seat] : []));
  const output = accountRules.settle(room.seats.map(accountData), match, context("match:" + room.id, room.season), botSeats);
  output.accounts.forEach((data, seat) => {
    const actor = room.seats[seat];
    if (actor && !actor.bot) actor.account = { data, version: actor.account.version + 1 };
  });
  for (const { seat, board, score, mode } of output.boards) {
    const key = board + ":" + (room.season ?? "");
    const id = room.seats[seat].key;
    const points = boards.get(key) ?? new Map();
    const previous = points.get(id);
    points.set(id, mode === "max" && previous !== undefined ? Math.max(previous, score) :
      mode === "add" ? (previous ?? 0) + score : score);
    boards.set(key, points);
  }
  for (const { seat, queue, rating } of output.ratings) room.seats[seat].ratings.set(queue, rating);
}

function state(room, seat) {
  return {
    type: "state", data: room.state === undefined ? null : rules.view(room.state, seat), phase: room.phase, mode: config.mode,
    stepMs: config.stepMs, frame: room.frame, ack: room.ack[seat],
    connections: room.seats.map((actor, index) => actor?.bot || isOnline(room, actor) ? index : -1).filter(index => index >= 0),
  };
}

function broadcast(room) {
  for (const [response, stream] of room.streams) {
    if (response.destroyed) continue;
    if (room.seats[stream.seat] !== stream.actor) {
      room.streams.delete(response);
      response.end();
      continue;
    }
    if (response.writableLength > 256 * 1024) {
      response.destroy();
      continue;
    }
    try {
      const event = state(room, stream.seat);
      if (stream.last?.frame === event.frame && isDeepStrictEqual(stream.last, event)) continue;
      stream.last = event;
      response.write("data: " + JSON.stringify(event) + "\n\n");
    } catch (error) {
      console.error("Preview room view failed:", error.message);
      response.destroy();
    }
  }
}

function subscribe(response, room, actor) {
  let seat = room?.seats.indexOf(actor) ?? -1;
  if (seat < 0 && room && room.phase !== "ended") {
    const pending = [...room.replacements].find(([, reservation]) => reservation.actor === actor && reservation.until > Date.now());
    if (pending) {
      seat = pending[0];
      takeSeat(room, seat, actor);
    }
  }
  if (seat < 0) throw message("Join the room first.", 403);

  response.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
  response.write("retry: 250\n\n");
  room.streams.set(response, { actor, seat });
  response.once("close", () => {
    if (room.streams.delete(response)) broadcast(room);
  });
  broadcast(room);
}

async function handle(actor, operation, payload, origin) {
  if (operation === "player.get") return actor.player;
  if (operation === "player.token") return playerToken(actor, origin);
  if (operation === "player.login") {
    if (actor.player.guest) actor.player = identify(actor.key, false);
    return actor.player;
  }
  if (operation === "account.get") return { ...actor.account, data: accountRules ? accountRules.view(actor.account.data) : actor.account.data };
  if (operation === "account.call") {
    const { name, args, opId } = payload ?? {};
    if (!accountRules?.has("act")) throw message("This game does not define account actions.");
    if (typeof name !== "string" || args === undefined || typeof opId !== "string" || !opId || opId.startsWith("match:"))
      throw message("Invalid account action.");
    const cached = operations.get(opId);
    if (cached && cached.actor !== actor) throw message("This operation ID is already in use.", 409);
    if (cached?.reject) throw message(cached.reject);
    if (cached) return cached.result;
    const now = Date.now();
    actor.actions = actor.actions.filter(time => now - time < 1000);
    if (actor.actions.length >= 10) throw message("Account action rate limit exceeded.", 429);
    actor.actions.push(now);
    const action = accountRules.act(actor.account.data, name, args, context(opId));
    operations.set(opId, { actor, ...action });
    if (action.reject) throw message(action.reject);
    actor.account = { data: action.account, version: actor.account.version + 1 };
    return action.result;
  }
  if (operation === "game.start" || operation === "game.finish") return null;
  if (operation === "saves.get") return actor.save;
  if (operation === "saves.set") {
    if (actor.save.version !== payload?.version) throw message("The save changed.");
    if (payload.data === undefined || Buffer.byteLength(JSON.stringify(payload.data)) > 16 * 1024)
      throw message("Save data must fit within 16 KiB.");
    return actor.save = { data: payload.data, version: payload.version + 1 };
  }
  if (operation === "leaderboard.top" || operation === "leaderboard.me") {
    const { board, season = "", limit = 20 } = Number.isInteger(payload) ? { limit: payload } : payload ?? {};
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || board !== undefined && !runtime.queueName.test(board) ||
        typeof season !== "string" || [...season].length > 32) throw message("Invalid leaderboard options.");
    const scores = board ? boards.get(board + ":" + season) ?? new Map() : results;
    const rows = [...scores.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (operation === "leaderboard.me") {
      const index = rows.findIndex(row => row[0] === actor.key);
      return index < 0 ? null : { rank: index + 1, score: rows[index][1] };
    }
    return rows.slice(0, limit).map(([id, score]) => ({ name: players.get(id).player.name, score }));
  }
  if (operation === "leaderboard.submit") {
    if (rules) throw message("Scores for this game are submitted by the game server.");
    if (!scoreSource) throw message("Add score.server.js to validate replays.");
    if (!payload || !Object.hasOwn(payload, "replay")) throw message("Provide a replay.");
    const score = await runtime.verifyReplay(scoreSource, payload.replay);
    if (score === null) throw message("Invalid score replay.");
    trackScore(actor.key, score);
    return { score };
  }

  if (!rules) throw message("This build has no ShortGame room script.");
  if (operation === "rooms.create") {
    requirePlayer(actor, config.accounts);
    return enter(createRoom(null), actor);
  }
  if (operation === "rooms.quick") return casual(actor, selectQueue());
  if (["rooms.queue","rooms.queue-status","rooms.cancel"].includes(operation)) return queueRequest(actor, operation, payload);
  if (operation === "rooms.join") return enter(rooms.get(payload), actor, { invited: true });
  const room = rooms.get(payload?.room);
  const seat = room?.seats.indexOf(actor) ?? -1;
  if (seat < 0) throw message("Join the room first.");
  if (operation === "rooms.leave") {
    if (room.state !== undefined && room.phase !== "ended") room.state = rules.onLeave(room.state, seat);
    room.seats[seat] = null;
    room.inputs[seat] = [];
    room.ack[seat] = 0;
    if (!room.seats.some(occupant => occupant && !occupant.bot)) {
      rooms.delete(room.id);
      room.stopFrames?.();
    }
    else if (!usesBots && room.phase !== "ended" && !config.lateJoin) room.phase = "waiting";
    if (room.phase === "waiting") room.stopFrames?.();
    scheduleBots(room, true);
    broadcast(room);
    return null;
  }
  if (operation !== "rooms.send" || !Number.isSafeInteger(payload.seq) || payload.seq < 1 || payload.action === undefined)
    throw message("Invalid ShortGame request.");
  if (room.phase !== "playing") return { reject: "The game is not in progress." };
  if (payload.seq <= room.ack[seat]) return null;
  if (config.mode === "realtime") {
    const queue = room.inputs[seat];
    if (queue.some(item => item.seq === payload.seq)) return null;
    if (queue.length >= 32) return { reject: "Too many queued inputs." };
    queue.push({ seq: payload.seq, action: payload.action });
  } else {
    const moved = rules.update(room.state, seat, payload.action);
    if (moved.reject) return { reject: typeof moved.reject === "string" ? moved.reject : "That move is not allowed." };
    room.state = moved.state;
    room.ack[seat] = payload.seq;
    room.frame++;
    settle(room);
    scheduleBots(room, true);
    broadcast(room);
  }
  return null;
}

function tick(room) {
  try {
    const moves = room.inputs.map(queue => queue.splice(0).sort((a, b) => a.seq - b.seq));
    const inputs = moves.map(items => items.map(item => item.action));
    if (room.seats.some(actor => isOnline(room, actor))) room.seats.forEach((actor, seat) => {
      const now = performance.now();
      if (!actor?.bot || !runtime.botInputFrame(room.frame + 1, seat, config.stepMs, config.seats) ||
          now - (room.lastBotInput.get(seat) ?? -Infinity) < 100) return;
      room.lastBotInput.set(seat, now);
      try {
        const action = botAction(room, seat);
        if (action !== null) inputs[seat].push(action);
      } catch {
        // Failed decisions contribute no input.
      }
    });
    room.state = rules.step(room.state, inputs, config.stepMs, ++room.frame);
    moves.forEach((items, seat) => { if (items.length) room.ack[seat] = items.at(-1).seq; });
    settle(room);
  } catch (error) {
    console.error("Preview room stopped:", error.message);
    room.phase = "ended";
    room.stopFrames?.();
  }
  broadcast(room);
}

const mime = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac", ".flac": "audio/flac",
  ".mp4": "video/mp4", ".webm": "video/webm", ".ogv": "video/ogg",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
  ".wasm": "application/wasm", ".gltf": "model/gltf+json", ".glb": "model/gltf-binary", ".txt": "text/plain",
};
const wrapper = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ShortGame local preview</title>
<style>
*{box-sizing:border-box}body{margin:0;font:14px system-ui;height:100dvh;display:flex;flex-direction:column;background:#101010;color:#fff}
header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 12px}a{color:inherit}iframe{border:0;width:100%;flex:1;min-height:0}
</style></head><body><header><span>ShortGame local preview</span><a hidden id="invite">Invite a friend</a><span id="error" role="alert"></span></header>
<iframe title="Game" sandbox="allow-scripts allow-pointer-lock"></iframe><script type="module" src="/preview-host.js"></script></body></html>`;
const sandbox = "sandbox allow-scripts allow-pointer-lock";
const json = (response, status, body) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));

async function readJson(request, limit) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > limit) throw message("Preview request is too large.", 413);
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

function previewPlayer(cookie, tab) {
  if (typeof tab !== "string" || !/^[a-f0-9-]{36}$/.test(tab)) throw message("Invalid preview tab.");
  const key = cookie + tab;
  if (!players.has(key)) players.set(key, {
    key, player: identify(tab, true), account: { data: accountRules?.init() ?? null, version: 0 },
    ratings: new Map(), save: { version: 0, data: null }, storage: new StorageData(), actions: [],
  });
  return players.get(key);
}

const server = createServer(async (request, response) => {
  const origin = "http://" + bind + ":" + server.address().port;
  if (request.headers.host !== new URL(origin).host) return response.writeHead(403).end();
  const url = new URL(request.url, origin);
  const cookie = /(?:^|;\s*)sg_preview=([\w-]{24})(?:;|$)/.exec(request.headers.cookie ?? "")?.[1];

  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  try {
    if (url.pathname === "/bridge" && request.method === "POST") {
      if (!cookie || !clients.has(cookie) || request.headers.origin !== origin) return response.writeHead(403).end();
      const { operation, payload, tab } = await readJson(request, 80 * 1024);
      const actor = previewPlayer(cookie, tab);
      if (remote && operation?.startsWith("rooms."))
        return json(response, 200, await remote.ticket(actor.player.id, operation, payload));
      return json(response, 200, await handle(actor, operation, payload, origin));
    }
    if (url.pathname === "/room-events" && request.method === "GET") {
      const actor = cookie && players.get(cookie + url.searchParams.get("tab"));
      if (!actor || request.headers.origin && request.headers.origin !== origin)
        return response.writeHead(403).end();
      return subscribe(response, rooms.get(url.searchParams.get("room")), actor);
    }
    if (url.pathname === "/storage" && ["GET", "PATCH"].includes(request.method)) {
      if (!cookie || !clients.has(cookie) || request.method === "PATCH" && request.headers.origin !== origin)
        return response.writeHead(403).end();
      const actor = previewPlayer(cookie, url.searchParams.get("tab"));
      if (request.method === "GET") return json(response, 200, { account: actor.player.account, entries: actor.storage.entries() });
      const input = await readJson(request, storageRequestLimit);
      const patch = parseStoragePatch(input);
      if (!patch) return json(response, 400, { error: "Invalid storage patch." });
      if (input.account !== actor.player.account) return json(response, 409, { error: "The storage account changed." });
      if (!actor.storage.apply(patch)) return json(response, 413, { error: "Game storage must fit within 1 MiB." });
      return response.writeHead(204).end();
    }
    if (request.method !== "GET" && request.method !== "HEAD") return response.writeHead(405).end();
    if (url.pathname === "/") {
      if (!clients.has(cookie)) {
        const id = randomBytes(18).toString("base64url");
        clients.add(id);
        response.setHeader("Set-Cookie", `sg_preview=${id}; HttpOnly; SameSite=Strict; Path=/`);
      }
      const connect = remote ? "; connect-src 'self' " + new URL(remote.socket).origin : "";
      response.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'" + connect);
      return response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(wrapper);
    }
    if (url.pathname === "/.well-known/shortgame-jwks.json") return json(response, 200, { keys: [{ ...jwk, kid, alg: "ES256", use: "sig" }] });
    if (url.pathname === "/preview-host.js")
      return response.writeHead(200, { "Content-Type": "text/javascript" }).end(host);
    if (url.pathname === "/remote-rooms.mjs")
      return response.writeHead(200, { "Content-Type": "text/javascript" }).end(await readFile(new URL("./remote-rooms.mjs", import.meta.url)));
    if (url.pathname === "/storage-host.mjs")
      return response.writeHead(200, { "Content-Type": "text/javascript" }).end(await readFile(new URL("./storage-host.mjs", import.meta.url)));
    if (url.pathname === "/sdk.js")
      return response.writeHead(200, { "Content-Type": "text/javascript", "Access-Control-Allow-Origin": "*" }).end(sdk);
    const relative = decodeURIComponent(url.pathname.slice("/game/".length));
    if (!url.pathname.startsWith("/game/") || /^(room|score|account)\.server\.js$/.test(relative) ||
      relative.includes("\\") || relative.split("/").some(part => !part || part === "." || part === ".."))
      return response.writeHead(404).end();
    const resolved = await realpath(join(root, relative));
    if (!resolved.startsWith(root + sep) || remote && (resolved.split(sep).slice(root.split(sep).length).some(part => part.startsWith(".")) ||
      /(?:\.server\.js|\.env|\.pem|\.key)$/i.test(resolved))) return response.writeHead(404).end();
    const file = await readFile(resolved);
    const type = mime[extname(resolved).toLowerCase()] ?? "application/octet-stream";
    if (type === "text/html") {
      const key = url.searchParams.get("__sg_bridge");
      const html = file.toString().replace(
        /^(?:\s|<!--[\s\S]*?-->)*(?:<!doctype\b[^>]*>\s*)?(?:<html\b[^>]*>\s*)?(?:<head\b[^>]*>)?/i,
        preamble => preamble + `<script src="/sdk.js"${/^[a-f0-9]{32}$/.test(key ?? "") ? ` data-sg-bridge="${key}"` : ""}></script>`,
      );
      return response.writeHead(200, { "Content-Type": type + "; charset=utf-8", "Content-Security-Policy": sandbox }).end(html);
    }
    return response.writeHead(200, { "Content-Type": type, "Access-Control-Allow-Origin": "*" }).end(file);
  } catch (error) {
    if (["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) return response.writeHead(404).end();
    json(response, error.status ?? 400, { error: error.message, roomId: error.roomId });
  }
});
const port = portArg === undefined ? 0 : Number(portArg);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("Use a valid port number.");
server.listen(port, bind, async () => {
  const origin = "http://" + bind + ":" + server.address().port;
  try {
    if (remote) {
      await remote.upload(origin, manifest, source);
      console.log("Realtime:", remote.socket);
    }
    console.log("Preview:", origin);
  } catch (error) {
    server.close();
    console.error("Remote preview failed:", error.message);
    process.exitCode = 1;
  }
});
