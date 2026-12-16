// ../game-sdk/dist/storage.js
var storageChannel = "shortgame-storage-v1";
var storageQuota = 1024 * 1024;
var storageRequestLimit = 3 * storageQuota;
var encoder = new TextEncoder();
var utf8Size = (value) => encoder.encode(value).byteLength;
var stringSize = (value) => utf8Size(JSON.stringify(value));
var storageEntrySize = (key, value) => stringSize(key) + stringSize(value);
function storageToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function storageBootstrap(token, local = [], session = []) {
  return { channel: storageChannel, token, local, session };
}
function isEntry(entry) {
  return Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && typeof entry[1] === "string";
}
function parseStoragePatch(value) {
  if (!value || typeof value !== "object" || !("set" in value) || !Array.isArray(value.set) || !("remove" in value) || !Array.isArray(value.remove))
    return;
  const set = [];
  const remove = [];
  const keys = /* @__PURE__ */ new Set();
  let size = 21;
  for (const entry of value.set) {
    if (!isEntry(entry) || entry[0].length + entry[1].length > storageRequestLimit - size || keys.has(entry[0]))
      return;
    size += storageEntrySize(...entry) + 4;
    if (size > storageRequestLimit)
      return;
    keys.add(entry[0]);
    set.push(entry);
  }
  for (const key of value.remove) {
    if (typeof key !== "string" || key.length > storageRequestLimit - size || keys.has(key))
      return;
    size += stringSize(key) + 1;
    if (size > storageRequestLimit)
      return;
    keys.add(key);
    remove.push(key);
  }
  return { set, remove };
}
function readStorageMessage(event, source, token) {
  if (!source || event.source !== source || event.origin !== "null")
    return;
  const data = event.data;
  if (data?.channel !== storageChannel || data.type !== "storage" || data.token !== token)
    return;
  return parseStoragePatch(data);
}
var StorageData = class _StorageData {
  values = /* @__PURE__ */ new Map();
  sizes = /* @__PURE__ */ new Map();
  bytes = 0;
  static parse(entries) {
    if (!Array.isArray(entries))
      return;
    const data = new _StorageData();
    for (const entry of entries) {
      if (!isEntry(entry) || data.values.has(entry[0]) || !data.set(...entry))
        return;
    }
    return data;
  }
  entries() {
    return [...this.values];
  }
  matches(other) {
    if (this.values.size !== other.values.size)
      return false;
    for (const [key, value] of this.values)
      if (other.values.get(key) !== value)
        return false;
    return true;
  }
  set(key, value) {
    if (key.length + value.length > storageQuota)
      return false;
    if (this.values.get(key) === value)
      return true;
    const size = storageEntrySize(key, value);
    const bytes = this.bytes - (this.sizes.get(key) ?? 0) + size;
    if (bytes > storageQuota)
      return false;
    this.values.set(key, value);
    this.sizes.set(key, size);
    this.bytes = bytes;
    return true;
  }
  remove(key) {
    this.bytes -= this.sizes.get(key) ?? 0;
    this.sizes.delete(key);
    this.values.delete(key);
  }
  apply({ set, remove }) {
    let bytes = this.bytes;
    for (const key of remove)
      bytes -= this.sizes.get(key) ?? 0;
    const sizes = set.map(([key, value]) => {
      const size = storageEntrySize(key, value);
      bytes += size - (this.sizes.get(key) ?? 0);
      return size;
    });
    if (bytes > storageQuota)
      return false;
    this.bytes = bytes;
    for (const key of remove) {
      this.sizes.delete(key);
      this.values.delete(key);
    }
    set.forEach(([key, value], index) => {
      this.values.set(key, value);
      this.sizes.set(key, sizes[index]);
    });
    return true;
  }
};
function parseStorageSnapshot(value) {
  if (!value || typeof value !== "object" || !("account" in value) || typeof value.account !== "string" || !value.account || !("entries" in value))
    return;
  const data = StorageData.parse(value.entries);
  if (data)
    return { account: value.account, data };
}

// ../game-sdk/dist/storage-host.js
var loadError = "Couldn\u2019t load saved progress.";
var saveError = "Progress isn't being saved. Reconnecting\u2026";
var accountError = "You're using a different account. Reload the page to load its saved progress.";
var retryDelays = [2e3, 4e3, 8e3, 16e3, 3e4];
async function loadStorage(url, signal) {
  for (const [timeout, delay] of [[3e3, 250], [4e3, 500], [6e3, 0]]) {
    if (signal.aborted)
      throw signal.reason;
    const attempt = new AbortController();
    const cancel = () => attempt.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, timeout);
    try {
      const response = await fetch(url, { cache: "no-store", signal: attempt.signal });
      if (response.status === 404)
        return "unsupported";
      if (response.ok) {
        const result = parseStorageSnapshot(await response.json());
        if (result)
          return result;
      }
    } catch {
      if (signal.aborted)
        throw signal.reason;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
    if (delay)
      await new Promise((resolve) => setTimeout(resolve, delay));
  }
  throw new Error(loadError);
}
function patchFrom(changes) {
  const patch = { set: [], remove: [] };
  for (const [key, value] of changes) {
    if (value === void 0)
      patch.remove.push(key);
    else
      patch.set.push([key, value]);
  }
  return patch;
}
function changeSize(key, value) {
  return value === void 0 ? utf8Size(JSON.stringify(key)) + 1 : storageEntrySize(key, value) + 4;
}
function mountGameStorage(frame, url, onError) {
  const token = storageToken();
  const lifetime = new AbortController();
  const pending = /* @__PURE__ */ new Map();
  const uncertain = /* @__PURE__ */ new Set();
  let mirror = new StorageData();
  let confirmed;
  let account;
  let pendingSize = 0;
  let sent;
  let inFlight;
  let paused = false;
  let rebinding = false;
  let rebindingAccount;
  let urgent = false;
  let disposed = false;
  let failures = 0;
  let firstChange = 0;
  let retryAt = 0;
  let timer;
  function track(key) {
    if (pending.has(key))
      pendingSize -= changeSize(key, pending.get(key));
    const now = mirror.values.get(key);
    const before = sent?.has(key) ? sent.get(key) : confirmed?.values.get(key);
    if (now === before && (sent?.has(key) || !uncertain.has(key)))
      pending.delete(key);
    else {
      if (!pending.size)
        firstChange = Date.now();
      pending.set(key, now);
      pendingSize += changeSize(key, now);
    }
  }
  function schedule() {
    clearTimeout(timer);
    if (disposed || paused || !account || inFlight || !pending.size && !rebinding)
      return;
    const at = retryAt || firstChange + (pendingSize > 64 * 1024 ? 1e4 : 2e3);
    timer = setTimeout(() => {
      void send();
    }, Math.max(0, at - Date.now()));
  }
  async function rebind() {
    const result = await loadStorage(url, lifetime.signal);
    if (disposed)
      return;
    rebinding = false;
    if (result !== "unsupported" && confirmed?.matches(result.data)) {
      account = result.account;
    } else {
      account = void 0;
      pending.clear();
      uncertain.clear();
      pendingSize = 0;
      onError(accountError);
    }
  }
  function send(immediately = false) {
    clearTimeout(timer);
    if (!account || paused || !pending.size && !rebinding && !inFlight)
      return Promise.resolve(true);
    if (inFlight) {
      urgent ||= immediately;
      return inFlight;
    }
    const currentAccount = account;
    const retryingIdentity = rebinding;
    const changes = new Map(pending);
    const patch = patchFrom(changes);
    if (!retryingIdentity) {
      sent = changes;
      pending.clear();
      pendingSize = 0;
    }
    inFlight = (async () => {
      try {
        if (retryingIdentity) {
          await rebind();
        } else {
          const body = JSON.stringify({ account: currentAccount, ...patch });
          const response = await fetch(url, {
            method: "PATCH",
            body,
            headers: { "Content-Type": "application/json" },
            keepalive: immediately && utf8Size(body) <= 60 * 1024,
            signal: AbortSignal.timeout(15e3)
          });
          if (response.status === 409) {
            if (rebindingAccount === currentAccount)
              throw new Error("Storage identity did not change");
            rebindingAccount = currentAccount;
            rebinding = true;
            urgent = true;
            return false;
          }
          if (!response.ok)
            throw new Error("Storage request failed");
          confirmed?.apply(patch);
          rebindingAccount = void 0;
          for (const key of changes.keys())
            uncertain.delete(key);
        }
        if (failures >= 3 && account && !disposed)
          onError("");
        failures = 0;
        retryAt = 0;
        return true;
      } catch {
        if (!retryingIdentity)
          for (const key of changes.keys())
            uncertain.add(key);
        const delay = retryDelays[Math.min(failures, retryDelays.length - 1)];
        retryAt = Date.now() + delay;
        failures++;
        if (failures === 3 && !disposed)
          onError(saveError);
        return false;
      } finally {
        sent = void 0;
        if (account && !retryingIdentity)
          for (const key of changes.keys())
            track(key);
        inFlight = void 0;
        if (urgent) {
          urgent = false;
          if (!retryAt || disposed)
            void send(true);
          else
            schedule();
        } else
          schedule();
      }
    })();
    return inFlight;
  }
  const receive = (event) => {
    if (!account)
      return;
    const patch = readStorageMessage(event, frame()?.contentWindow ?? null, token);
    if (!patch || !mirror.apply(patch))
      return;
    for (const [key] of patch.set)
      track(key);
    for (const key of patch.remove)
      track(key);
    schedule();
  };
  const flush = () => {
    void send(true);
  };
  const onVisibility = () => {
    if (document.visibilityState === "hidden")
      flush();
  };
  window.addEventListener("message", receive);
  window.addEventListener("online", flush);
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", onVisibility);
  return {
    async bootstrap() {
      try {
        const result = await loadStorage(url, lifetime.signal);
        if (disposed)
          return;
        if (result !== "unsupported") {
          account = result.account;
          confirmed = result.data;
          mirror = StorageData.parse(confirmed.entries());
        }
      } catch {
        if (disposed)
          return;
        onError(loadError);
        return;
      }
      return JSON.stringify(storageBootstrap(token, mirror.entries()));
    },
    unsaved() {
      return JSON.stringify(storageBootstrap(token));
    },
    flush,
    async beforeLogin() {
      const save = (async () => {
        while (!paused && account && (pending.size || inFlight || rebinding)) {
          if (!await send(true))
            break;
        }
      })();
      await Promise.race([save, new Promise((resolve) => setTimeout(resolve, 500))]);
      paused = true;
      clearTimeout(timer);
    },
    async afterLogin(changed) {
      if (changed && account && !disposed)
        rebinding = true;
      paused = false;
      if (rebinding)
        await send();
      else
        schedule();
    },
    dispose() {
      disposed = true;
      paused = false;
      flush();
      lifetime.abort();
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      window.removeEventListener("online", flush);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}
export {
  mountGameStorage
};
