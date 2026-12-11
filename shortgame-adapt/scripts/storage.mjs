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
export {
  StorageData,
  parseStoragePatch,
  parseStorageSnapshot,
  readStorageMessage,
  storageBootstrap,
  storageChannel,
  storageEntrySize,
  storageQuota,
  storageRequestLimit,
  storageToken,
  utf8Size
};
