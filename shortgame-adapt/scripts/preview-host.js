import { mountGameStorage } from "./storage-host.mjs";
import { remoteRoom } from "./remote-rooms.mjs";

const channel = "shortgame-sdk-v1";
const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
const placeholder = document.querySelector("iframe");
let frame;
const invite = document.querySelector("#invite");
const errorLine = document.querySelector("#error");
let port;
let room;
let stream;
let opening;
let queued;
let player;
const tab = sessionStorage.getItem("sg-preview-tab") ?? crypto.randomUUID?.() ?? key.replace(/^(........)(....)(....)(....)(.*)$/, "$1-$2-$3-$4-$5");
sessionStorage.setItem("sg-preview-tab", tab);
const storage = mountGameStorage(() => frame ?? null, "/storage?tab=" + encodeURIComponent(tab), message => { errorLine.textContent = message; });
let documentReady = false;
const page = new URL(location.href);
const firstRoom = page.searchParams.get("room") || page.searchParams.get("invite");

async function call(operation, payload) {
  const response = await fetch("/bridge", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation, payload, tab }),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status, roomId: result.roomId });
  return result;
}

function post(message) { port?.postMessage({ channel, ...message }); }
function emit(event) { post({ type: "room", event }); }
function subscribe({ roomId, seat }) {
  const source = new EventSource("/room-events?" + new URLSearchParams({ room: roomId, tab }));
  stream = source;
  let received = false;
  let reconnecting = false;
  source.onmessage = ({ data }) => {
    if (stream !== source) return;
    if (reconnecting) emit({ type: "reconnect", roomId, seat });
    reconnecting = false;
    received = true;
    emit(JSON.parse(data));
  };
  source.onerror = () => {
    if (stream !== source) return;
    reconnecting = received;
    emit({ type: "offline" });
    if (source.readyState === EventSource.CLOSED) errorLine.textContent = "The preview room is unavailable.";
  };
}
function setRoom(value) {
  stream?.close();
  stream = undefined;
  room = value;
  if (value) {
    page.searchParams.set("room", value.roomId);
    invite.href = value.invite;
    errorLine.textContent = "";
  } else page.searchParams.delete("room");
  page.searchParams.delete("invite");
  history.replaceState(null, "", page);
  invite.hidden = !value;
}

async function adopt(result) {
  if (room?.roomId === result.roomId) return room;
  if (room) await handle("rooms.leave");
  setRoom({ roomId: result.roomId, invite: result.invite });
  if (result.realtime) {
    stream = remoteRoom(result, () => call("rooms.join", result.roomId), emit, text => { errorLine.textContent = text; });
    try { await stream.ready; }
    catch (error) { setRoom(undefined); throw error; }
    return room;
  }
  emit({ type: result.reconnect ? "reconnect" : "join", roomId: result.roomId, seat: result.seat });
  subscribe(result);
  return room;
}

async function queue(name) {
  if (queued) throw new Error("Already waiting for a match.");
  const job = { name, id: crypto.randomUUID() };
  job.initial = call("rooms.queue", { name, id: job.id });
  queued = job;
  let nextHeartbeat = Date.now() + 5000;
  try {
    let status = await job.initial;
    emit({ type: "queue", status: status.status, queue: name, waitedMs: status.waitedMs });
    while (status.status === "waiting") {
      await new Promise(resolve => setTimeout(resolve, 150));
      const heartbeat = Date.now() >= nextHeartbeat;
      if (heartbeat) nextHeartbeat = Date.now() + 5000;
      status = await (job.cancelled ?? call("rooms.queue-status", { name, id: job.id, heartbeat }));
      if (status.status !== "waiting") emit({ type: "queue", status: status.status, queue: name, waitedMs: status.waitedMs });
    }
    if (status.room) return adopt(status.room);
    throw new Error(status.status === "timeout" ? "Queue timed out." : "cancelled");
  } finally {
    if (queued === job) queued = undefined;
  }
}

async function enter(operation, payload) {
  if (opening) await opening;
  if (room && (operation === "rooms.quick" || operation === "rooms.join" && payload === room.roomId)) return room;
  const pending = call(operation, payload).then(adopt);
  opening = pending;
  try {
    return await pending;
  } finally {
    if (opening === pending) opening = undefined;
  }
}

async function handle(operation, payload) {
  if (["rooms.create", "rooms.quick", "rooms.join"].includes(operation)) return enter(operation, payload);
  if (operation === "rooms.connect") return room ?? enter(firstRoom ? "rooms.join" : "rooms.quick", firstRoom);
  if (operation === "rooms.queue") return queue(payload);
  if (operation === "rooms.cancel") {
    const job = queued;
    if (job) {
      job.cancelled ??= job.initial.then(result => result.room ? result : call("rooms.cancel", { name: job.name, id: job.id }));
      const result = await job.cancelled;
      if (result.room) await adopt(result.room);
    }
    return null;
  }
  if (operation === "player.get") return player = await call(operation);
  if (operation === "player.login") {
    player ??= await call("player.get");
    if (!player.guest) return player;
    await storage.beforeLogin();
    try {
      player = await call(operation);
    } finally {
      await storage.afterLogin(!player.guest);
    }
    post({ type: "player", player });
    return player;
  }
  if (operation === "rooms.leave") {
    if (room) {
      if (!stream?.send) await call(operation, { room: room.roomId });
      emit({ type: "leave", roomId: room.roomId });
      setRoom(undefined);
    }
    return null;
  }
  if (operation === "rooms.send") {
    if (stream?.send) {
      stream.send(payload);
      return null;
    }
    const active = room;
    const result = await call(operation, { ...payload, room: active?.roomId });
    if (room === active && result?.reject) emit({ type: "reject", reason: result.reject, seq: payload.seq });
    return null;
  }
  return call(operation, payload);
}

addEventListener("message", event => {
  if (port || event.source !== frame?.contentWindow || event.origin !== "null" ||
    event.data?.channel !== channel || event.data.type !== "ready" || event.data.key !== key) return;
  const connection = new MessageChannel();
  port = connection.port1;
  port.onmessage = async ({ data }) => {
    if (data?.channel !== channel) return;
    if (!documentReady) {
      if (data.type !== "confirm" || data.key !== key) return;
      documentReady = true;
      post({ type: "ready" });
      if (firstRoom && !room) void enter("rooms.join", firstRoom).catch(error => { errorLine.textContent = error.message; });
      return;
    }
    if (data.type !== "request" || !Number.isSafeInteger(data.id)) return;
    try {
      post({ type: "reply", id: data.id, value: await handle(data.op, data.payload) });
    } catch (error) { post({ type: "reply", id: data.id, error: error.message, status: error.status, roomId: error.roomId }); }
  };
  frame.contentWindow.postMessage({ channel, type: "connect" }, "*", [connection.port2]);
});
const name = await storage.bootstrap();
frame = placeholder.cloneNode();
frame.name = name ?? storage.unsaved();
placeholder.replaceWith(frame);
frame.src = "/game/index.html?__sg_bridge=" + key;
