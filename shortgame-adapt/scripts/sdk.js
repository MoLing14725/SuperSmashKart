"use strict";
(() => {
  // src/storage.ts
  var storageChannel = "shortgame-storage-v1";
  var storageQuota = 1024 * 1024;
  var storageRequestLimit = 3 * storageQuota;
  var encoder = new TextEncoder();
  var utf8Size = (value) => encoder.encode(value).byteLength;
  var stringSize = (value) => utf8Size(JSON.stringify(value));
  var storageEntrySize = (key2, value) => stringSize(key2) + stringSize(value);
  function storageBootstrap(token, local = [], session = []) {
    return { channel: storageChannel, token, local, session };
  }
  function isEntry(entry) {
    return Array.isArray(entry) && entry.length === 2 && typeof entry[0] === "string" && typeof entry[1] === "string";
  }
  var StorageData = class _StorageData {
    values = /* @__PURE__ */ new Map();
    sizes = /* @__PURE__ */ new Map();
    bytes = 0;
    static parse(entries) {
      if (!Array.isArray(entries)) return;
      const data = new _StorageData();
      for (const entry of entries) {
        if (!isEntry(entry) || data.values.has(entry[0]) || !data.set(...entry)) return;
      }
      return data;
    }
    entries() {
      return [...this.values];
    }
    matches(other) {
      if (this.values.size !== other.values.size) return false;
      for (const [key2, value] of this.values) if (other.values.get(key2) !== value) return false;
      return true;
    }
    set(key2, value) {
      if (key2.length + value.length > storageQuota) return false;
      if (this.values.get(key2) === value) return true;
      const size = storageEntrySize(key2, value);
      const bytes = this.bytes - (this.sizes.get(key2) ?? 0) + size;
      if (bytes > storageQuota) return false;
      this.values.set(key2, value);
      this.sizes.set(key2, size);
      this.bytes = bytes;
      return true;
    }
    remove(key2) {
      this.bytes -= this.sizes.get(key2) ?? 0;
      this.sizes.delete(key2);
      this.values.delete(key2);
    }
    apply({ set, remove }) {
      let bytes = this.bytes;
      for (const key2 of remove) bytes -= this.sizes.get(key2) ?? 0;
      const sizes = set.map(([key2, value]) => {
        const size = storageEntrySize(key2, value);
        bytes += size - (this.sizes.get(key2) ?? 0);
        return size;
      });
      if (bytes > storageQuota) return false;
      this.bytes = bytes;
      for (const key2 of remove) {
        this.sizes.delete(key2);
        this.values.delete(key2);
      }
      set.forEach(([key2, value], index) => {
        this.values.set(key2, value);
        this.sizes.set(key2, sizes[index]);
      });
      return true;
    }
  };

  // src/browser-storage.ts
  function createStorage(data, changed, commit) {
    const native = Storage.prototype;
    const target = Object.create(native);
    const methods = {
      getItem(key2) {
        required(arguments.length, 1);
        return data.values.get(`${key2}`) ?? null;
      },
      setItem(key2, value) {
        required(arguments.length, 2);
        key2 = `${key2}`;
        value = `${value}`;
        const previous = data.values.get(key2);
        if (previous === value) return;
        if (!data.set(key2, value)) throw new DOMException("Storage quota exceeded", "QuotaExceededError");
        changed?.(key2, previous);
        commit?.();
      },
      removeItem(key2) {
        required(arguments.length, 1);
        key2 = `${key2}`;
        const previous = data.values.get(key2);
        if (previous === void 0) return;
        data.remove(key2);
        changed?.(key2, previous);
        commit?.();
      },
      clear() {
        for (const [key2, previous] of data.values) {
          data.remove(key2);
          changed?.(key2, previous);
        }
        commit?.();
      },
      key(index) {
        required(arguments.length, 1);
        return [...data.values.keys()][index >>> 0] ?? null;
      }
    };
    function required(actual, count) {
      if (actual < count) throw new TypeError("Not enough arguments");
    }
    const named = (key2) => typeof key2 === "string" && !(key2 in native);
    const method = new Map(Object.keys(methods).map((name) => [name, function(...args) {
      if (this !== proxy) throw new TypeError("Illegal invocation");
      return Reflect.apply(Reflect.get(methods, name), methods, args);
    }]));
    const proxy = new Proxy(target, {
      get(_, key2) {
        if (key2 === "length") return data.values.size;
        if (typeof key2 === "string" && method.has(key2)) return method.get(key2);
        return named(key2) && data.values.has(key2) ? data.values.get(key2) : Reflect.get(target, key2, proxy);
      },
      set(_, key2, value) {
        if (typeof key2 !== "string") return Reflect.set(target, key2, value);
        methods.setItem(key2, value);
        return true;
      },
      deleteProperty(_, key2) {
        if (typeof key2 !== "string") return Reflect.deleteProperty(target, key2);
        methods.removeItem(key2);
        return true;
      },
      has(_, key2) {
        return Reflect.has(target, key2) || typeof key2 === "string" && data.values.has(key2);
      },
      ownKeys() {
        return [...[...data.values.keys()].filter(named), ...Reflect.ownKeys(target)];
      },
      getOwnPropertyDescriptor(_, key2) {
        if (named(key2) && data.values.has(key2)) {
          return { value: data.values.get(key2), configurable: true, enumerable: true, writable: true };
        }
        return Reflect.getOwnPropertyDescriptor(target, key2);
      },
      defineProperty(_, key2, descriptor) {
        if (typeof key2 !== "string") return Reflect.defineProperty(target, key2, descriptor);
        if (!("value" in descriptor)) return false;
        methods.setItem(key2, descriptor.value);
        return true;
      },
      preventExtensions() {
        return false;
      }
    });
    return proxy;
  }
  var bootstrapLimit = 6 * 1024 * 1024;
  var journalLimit = 64 * 1024;
  var memoryToken = "00000000000000000000000000000000";
  function replay(changes, local, session) {
    if (changes === void 0) return true;
    if (!Array.isArray(changes)) return false;
    for (const entry of changes) {
      if (!Array.isArray(entry) || entry.length !== 3) return false;
      const [area, key2, value] = entry;
      if (area !== "local" && area !== "session" || typeof key2 !== "string" || value !== null && typeof value !== "string") return false;
      const data = area === "local" ? local : session;
      if (value === null) data.remove(key2);
      else if (!data.set(key2, value)) return false;
    }
    return true;
  }
  function installGameStorage() {
    let local = new StorageData();
    let session = new StorageData();
    let token = memoryToken;
    const name = window.name;
    try {
      if (name && name.length <= bootstrapLimit && utf8Size(name) <= bootstrapLimit) {
        const input = JSON.parse(name);
        if (input?.channel === storageChannel && typeof input.token === "string" && /^[a-f0-9]{32}$/.test(input.token)) {
          const initial = StorageData.parse(input.local);
          const transient = StorageData.parse(input.session);
          if (initial && transient && replay(input.changes, initial, transient)) {
            local = initial;
            session = transient;
            token = input.token;
          }
        }
      }
    } catch {
    }
    window.name = "";
    const encode = () => JSON.stringify(storageBootstrap(token, local.entries(), session.entries()));
    let base = encode();
    let journal = "";
    function checkpoint() {
      if (journal.length > journalLimit) {
        base = encode();
        journal = "";
      }
      window.name = journal ? base.slice(0, -1) + ',"changes":[' + journal + "]}" : base;
    }
    const original = /* @__PURE__ */ new Map();
    function flush() {
      if (token === memoryToken || parent === window || !original.size) return;
      const patch = { set: [], remove: [] };
      for (const [key2, previous] of original) {
        const value = local.values.get(key2);
        if (value === previous) continue;
        if (value === void 0) patch.remove.push(key2);
        else patch.set.push([key2, value]);
      }
      original.clear();
      if (patch.set.length || patch.remove.length) parent.postMessage({
        channel: storageChannel,
        type: "storage",
        token,
        ...patch
      }, "*");
    }
    function changed(area, store) {
      return (key2, previous) => {
        if (journal.length <= journalLimit)
          journal += (journal ? "," : "") + JSON.stringify([area, key2, store.values.get(key2) ?? null]);
        if (area !== "local" || token === memoryToken || parent === window) return;
        if (!original.size) queueMicrotask(flush);
        if (!original.has(key2)) original.set(key2, previous);
      };
    }
    Object.defineProperty(window, "localStorage", {
      value: createStorage(local, changed("local", local), checkpoint),
      configurable: true,
      enumerable: true
    });
    Object.defineProperty(window, "sessionStorage", {
      value: createStorage(session, changed("session", session), checkpoint),
      configurable: true,
      enumerable: true
    });
    window.addEventListener("DOMContentLoaded", checkpoint, { once: true });
    window.addEventListener("pagehide", () => {
      flush();
      checkpoint();
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) checkpoint();
    });
    return flush;
  }

  // src/index.ts
  var SDK_CHANNEL = "shortgame-sdk-v1";
  var SDK_DOCUMENT_KEY = "__sg_bridge";
  var validDocumentKey = (value) => typeof value === "string" && /^[a-f0-9]{32}$/.test(value);
  function applyRoomDelta(previous, changes) {
    let result = structuredClone(previous);
    for (const { path, value } of changes) {
      if (!path.length) {
        if (value !== void 0) result = value;
        continue;
      }
      let at = result;
      for (const key3 of path.slice(0, -1)) {
        at = at && typeof at === "object" && !Array.isArray(at) && Object.hasOwn(at, key3) ? at[key3] : void 0;
      }
      if (!at || typeof at !== "object" || Array.isArray(at)) continue;
      const key2 = path.at(-1);
      if (value === void 0) delete at[key2];
      else
        Object.defineProperty(at, key2, {
          value,
          enumerable: true,
          writable: true,
          configurable: true
        });
    }
    return result;
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/util.js
  function resolveUrl(url, baseUrl) {
    if (url.match(/^[a-z]+:\/\//i)) {
      return url;
    }
    if (url.match(/^\/\//)) {
      return window.location.protocol + url;
    }
    if (url.match(/^[a-z]+:/i)) {
      return url;
    }
    const doc = document.implementation.createHTMLDocument();
    const base = doc.createElement("base");
    const a = doc.createElement("a");
    doc.head.appendChild(base);
    doc.body.appendChild(a);
    if (baseUrl) {
      base.href = baseUrl;
    }
    a.href = url;
    return a.href;
  }
  var uuid = /* @__PURE__ */ (() => {
    let counter = 0;
    const random = () => (
      // eslint-disable-next-line no-bitwise
      `0000${(Math.random() * 36 ** 4 << 0).toString(36)}`.slice(-4)
    );
    return () => {
      counter += 1;
      return `u${random()}${counter}`;
    };
  })();
  function toArray(arrayLike) {
    const arr = [];
    for (let i = 0, l = arrayLike.length; i < l; i++) {
      arr.push(arrayLike[i]);
    }
    return arr;
  }
  var styleProps = null;
  function getStyleProperties(options = {}) {
    if (styleProps) {
      return styleProps;
    }
    if (options.includeStyleProperties) {
      styleProps = options.includeStyleProperties;
      return styleProps;
    }
    styleProps = toArray(window.getComputedStyle(document.documentElement));
    return styleProps;
  }
  function px(node, styleProperty) {
    const win = node.ownerDocument.defaultView || window;
    const val = win.getComputedStyle(node).getPropertyValue(styleProperty);
    return val ? parseFloat(val.replace("px", "")) : 0;
  }
  function getNodeWidth(node) {
    const leftBorder = px(node, "border-left-width");
    const rightBorder = px(node, "border-right-width");
    return node.clientWidth + leftBorder + rightBorder;
  }
  function getNodeHeight(node) {
    const topBorder = px(node, "border-top-width");
    const bottomBorder = px(node, "border-bottom-width");
    return node.clientHeight + topBorder + bottomBorder;
  }
  function getImageSize(targetNode, options = {}) {
    const width = options.width || getNodeWidth(targetNode);
    const height = options.height || getNodeHeight(targetNode);
    return { width, height };
  }
  function getPixelRatio() {
    let ratio;
    let FINAL_PROCESS;
    try {
      FINAL_PROCESS = process;
    } catch (e) {
    }
    const val = FINAL_PROCESS && FINAL_PROCESS.env ? FINAL_PROCESS.env.devicePixelRatio : null;
    if (val) {
      ratio = parseInt(val, 10);
      if (Number.isNaN(ratio)) {
        ratio = 1;
      }
    }
    return ratio || window.devicePixelRatio || 1;
  }
  var canvasDimensionLimit = 16384;
  function checkCanvasDimensions(canvas) {
    if (canvas.width > canvasDimensionLimit || canvas.height > canvasDimensionLimit) {
      if (canvas.width > canvasDimensionLimit && canvas.height > canvasDimensionLimit) {
        if (canvas.width > canvas.height) {
          canvas.height *= canvasDimensionLimit / canvas.width;
          canvas.width = canvasDimensionLimit;
        } else {
          canvas.width *= canvasDimensionLimit / canvas.height;
          canvas.height = canvasDimensionLimit;
        }
      } else if (canvas.width > canvasDimensionLimit) {
        canvas.height *= canvasDimensionLimit / canvas.width;
        canvas.width = canvasDimensionLimit;
      } else {
        canvas.width *= canvasDimensionLimit / canvas.height;
        canvas.height = canvasDimensionLimit;
      }
    }
  }
  function createImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        img.decode().then(() => {
          resolve(img);
        });
      };
      img.onerror = reject;
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.src = url;
    });
  }
  async function svgToDataURL(svg) {
    return Promise.resolve().then(() => new XMLSerializer().serializeToString(svg)).then(encodeURIComponent).then((html) => `data:image/svg+xml;charset=utf-8,${html}`);
  }
  async function nodeToDataURL(node, width, height) {
    const xmlns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(xmlns, "svg");
    const foreignObject = document.createElementNS(xmlns, "foreignObject");
    svg.setAttribute("width", `${width}`);
    svg.setAttribute("height", `${height}`);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    foreignObject.setAttribute("width", "100%");
    foreignObject.setAttribute("height", "100%");
    foreignObject.setAttribute("x", "0");
    foreignObject.setAttribute("y", "0");
    foreignObject.setAttribute("externalResourcesRequired", "true");
    svg.appendChild(foreignObject);
    foreignObject.appendChild(node);
    return svgToDataURL(svg);
  }
  var isInstanceOfElement = (node, instance) => {
    if (node instanceof instance)
      return true;
    const nodePrototype = Object.getPrototypeOf(node);
    if (nodePrototype === null)
      return false;
    return nodePrototype.constructor.name === instance.name || isInstanceOfElement(nodePrototype, instance);
  };

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/clone-pseudos.js
  function formatCSSText(style) {
    const content = style.getPropertyValue("content");
    return `${style.cssText} content: '${content.replace(/'|"/g, "")}';`;
  }
  function formatCSSProperties(style, options) {
    return getStyleProperties(options).map((name) => {
      const value = style.getPropertyValue(name);
      const priority = style.getPropertyPriority(name);
      return `${name}: ${value}${priority ? " !important" : ""};`;
    }).join(" ");
  }
  function getPseudoElementStyle(className, pseudo, style, options) {
    const selector = `.${className}:${pseudo}`;
    const cssText = style.cssText ? formatCSSText(style) : formatCSSProperties(style, options);
    return document.createTextNode(`${selector}{${cssText}}`);
  }
  function clonePseudoElement(nativeNode, clonedNode, pseudo, options) {
    const style = window.getComputedStyle(nativeNode, pseudo);
    const content = style.getPropertyValue("content");
    if (content === "" || content === "none") {
      return;
    }
    const className = uuid();
    try {
      clonedNode.className = `${clonedNode.className} ${className}`;
    } catch (err) {
      return;
    }
    const styleElement = document.createElement("style");
    styleElement.appendChild(getPseudoElementStyle(className, pseudo, style, options));
    clonedNode.appendChild(styleElement);
  }
  function clonePseudoElements(nativeNode, clonedNode, options) {
    clonePseudoElement(nativeNode, clonedNode, ":before", options);
    clonePseudoElement(nativeNode, clonedNode, ":after", options);
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/mimes.js
  var WOFF = "application/font-woff";
  var JPEG = "image/jpeg";
  var mimes = {
    woff: WOFF,
    woff2: WOFF,
    ttf: "application/font-truetype",
    eot: "application/vnd.ms-fontobject",
    png: "image/png",
    jpg: JPEG,
    jpeg: JPEG,
    gif: "image/gif",
    tiff: "image/tiff",
    svg: "image/svg+xml",
    webp: "image/webp"
  };
  function getExtension(url) {
    const match = /\.([^./]*?)$/g.exec(url);
    return match ? match[1] : "";
  }
  function getMimeType(url) {
    const extension = getExtension(url).toLowerCase();
    return mimes[extension] || "";
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/dataurl.js
  function getContentFromDataUrl(dataURL) {
    return dataURL.split(/,/)[1];
  }
  function isDataUrl(url) {
    return url.search(/^(data:)/) !== -1;
  }
  function makeDataUrl(content, mimeType) {
    return `data:${mimeType};base64,${content}`;
  }
  async function fetchAsDataURL(url, init, process2) {
    const res = await fetch(url, init);
    if (res.status === 404) {
      throw new Error(`Resource "${res.url}" not found`);
    }
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onloadend = () => {
        try {
          resolve(process2({ res, result: reader.result }));
        } catch (error) {
          reject(error);
        }
      };
      reader.readAsDataURL(blob);
    });
  }
  var cache = {};
  function getCacheKey(url, contentType, includeQueryParams) {
    let key2 = url.replace(/\?.*/, "");
    if (includeQueryParams) {
      key2 = url;
    }
    if (/ttf|otf|eot|woff2?/i.test(key2)) {
      key2 = key2.replace(/.*\//, "");
    }
    return contentType ? `[${contentType}]${key2}` : key2;
  }
  async function resourceToDataURL(resourceUrl, contentType, options) {
    const cacheKey = getCacheKey(resourceUrl, contentType, options.includeQueryParams);
    if (cache[cacheKey] != null) {
      return cache[cacheKey];
    }
    if (options.cacheBust) {
      resourceUrl += (/\?/.test(resourceUrl) ? "&" : "?") + (/* @__PURE__ */ new Date()).getTime();
    }
    let dataURL;
    try {
      const content = await fetchAsDataURL(resourceUrl, options.fetchRequestInit, ({ res, result }) => {
        if (!contentType) {
          contentType = res.headers.get("Content-Type") || "";
        }
        return getContentFromDataUrl(result);
      });
      dataURL = makeDataUrl(content, contentType);
    } catch (error) {
      dataURL = options.imagePlaceholder || "";
      let msg = `Failed to fetch resource: ${resourceUrl}`;
      if (error) {
        msg = typeof error === "string" ? error : error.message;
      }
      if (msg) {
        console.warn(msg);
      }
    }
    cache[cacheKey] = dataURL;
    return dataURL;
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/clone-node.js
  function cloneCanvasElement(canvas, options) {
    const dataURL = options.canvasData?.get(canvas) ?? canvas.toDataURL();
    if (dataURL === "data:,") {
      return canvas.cloneNode(false);
    }
    const img = new Image();
    img.src = dataURL;
    return img;
  }
  async function cloneVideoElement(video, options) {
    if (video.currentSrc) {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = video.clientWidth;
      canvas.height = video.clientHeight;
      ctx === null || ctx === void 0 ? void 0 : ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataURL2 = canvas.toDataURL();
      return createImage(dataURL2);
    }
    const poster = video.poster;
    const contentType = getMimeType(poster);
    const dataURL = await resourceToDataURL(poster, contentType, options);
    return createImage(dataURL);
  }
  async function cloneIFrameElement(iframe, options) {
    var _a;
    try {
      if ((_a = iframe === null || iframe === void 0 ? void 0 : iframe.contentDocument) === null || _a === void 0 ? void 0 : _a.body) {
        return await cloneNode(iframe.contentDocument.body, options, true);
      }
    } catch (_b) {
    }
    return iframe.cloneNode(false);
  }
  async function cloneSingleNode(node, options) {
    if (isInstanceOfElement(node, HTMLCanvasElement)) {
      return cloneCanvasElement(node, options);
    }
    if (isInstanceOfElement(node, HTMLVideoElement)) {
      return cloneVideoElement(node, options);
    }
    if (isInstanceOfElement(node, HTMLIFrameElement)) {
      return cloneIFrameElement(node, options);
    }
    return node.cloneNode(isSVGElement(node));
  }
  var isSlotElement = (node) => node.tagName != null && node.tagName.toUpperCase() === "SLOT";
  var isSVGElement = (node) => node.tagName != null && node.tagName.toUpperCase() === "SVG";
  async function cloneChildren(nativeNode, clonedNode, options) {
    var _a, _b;
    if (isSVGElement(clonedNode)) {
      return clonedNode;
    }
    let children = [];
    if (isSlotElement(nativeNode) && nativeNode.assignedNodes) {
      children = toArray(nativeNode.assignedNodes());
    } else if (isInstanceOfElement(nativeNode, HTMLIFrameElement) && ((_a = nativeNode.contentDocument) === null || _a === void 0 ? void 0 : _a.body)) {
      children = toArray(nativeNode.contentDocument.body.childNodes);
    } else {
      children = toArray(((_b = nativeNode.shadowRoot) !== null && _b !== void 0 ? _b : nativeNode).childNodes);
    }
    if (children.length === 0 || isInstanceOfElement(nativeNode, HTMLVideoElement)) {
      return clonedNode;
    }
    await children.reduce((deferred, child) => deferred.then(() => cloneNode(child, options)).then((clonedChild) => {
      if (clonedChild) {
        clonedNode.appendChild(clonedChild);
      }
    }), Promise.resolve());
    return clonedNode;
  }
  function cloneCSSStyle(nativeNode, clonedNode, options) {
    const targetStyle = clonedNode.style;
    if (!targetStyle) {
      return;
    }
    const sourceStyle = window.getComputedStyle(nativeNode);
    if (sourceStyle.cssText) {
      targetStyle.cssText = sourceStyle.cssText;
      targetStyle.transformOrigin = sourceStyle.transformOrigin;
    } else {
      getStyleProperties(options).forEach((name) => {
        let value = sourceStyle.getPropertyValue(name);
        if (isInstanceOfElement(nativeNode, HTMLIFrameElement) && name === "display" && value === "inline") {
          value = "block";
        }
        if (name === "d" && clonedNode.getAttribute("d")) {
          value = `path(${clonedNode.getAttribute("d")})`;
        }
        targetStyle.setProperty(name, value, sourceStyle.getPropertyPriority(name));
      });
    }
  }
  function cloneInputValue(nativeNode, clonedNode) {
    if (isInstanceOfElement(nativeNode, HTMLTextAreaElement)) {
      clonedNode.innerHTML = nativeNode.value;
    }
    if (isInstanceOfElement(nativeNode, HTMLInputElement)) {
      clonedNode.setAttribute("value", nativeNode.value);
    }
  }
  function cloneSelectValue(nativeNode, clonedNode) {
    if (isInstanceOfElement(nativeNode, HTMLSelectElement)) {
      const clonedSelect = clonedNode;
      const selectedOption = Array.from(clonedSelect.children).find((child) => nativeNode.value === child.getAttribute("value"));
      if (selectedOption) {
        selectedOption.setAttribute("selected", "");
      }
    }
  }
  function decorate(nativeNode, clonedNode, options) {
    if (isInstanceOfElement(clonedNode, Element)) {
      cloneCSSStyle(nativeNode, clonedNode, options);
      clonePseudoElements(nativeNode, clonedNode, options);
      cloneInputValue(nativeNode, clonedNode);
      cloneSelectValue(nativeNode, clonedNode);
    }
    return clonedNode;
  }
  async function ensureSVGSymbols(clone, options) {
    const uses = clone.querySelectorAll ? clone.querySelectorAll("use") : [];
    if (uses.length === 0) {
      return clone;
    }
    const processedDefs = {};
    for (let i = 0; i < uses.length; i++) {
      const use = uses[i];
      const id = use.getAttribute("xlink:href");
      if (id) {
        const exist = clone.querySelector(id);
        const definition = document.querySelector(id);
        if (!exist && definition && !processedDefs[id]) {
          processedDefs[id] = await cloneNode(definition, options, true);
        }
      }
    }
    const nodes = Object.values(processedDefs);
    if (nodes.length) {
      const ns = "http://www.w3.org/1999/xhtml";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("xmlns", ns);
      svg.style.position = "absolute";
      svg.style.width = "0";
      svg.style.height = "0";
      svg.style.overflow = "hidden";
      svg.style.display = "none";
      const defs = document.createElementNS(ns, "defs");
      svg.appendChild(defs);
      for (let i = 0; i < nodes.length; i++) {
        defs.appendChild(nodes[i]);
      }
      clone.appendChild(svg);
    }
    return clone;
  }
  async function cloneNode(node, options, isRoot) {
    if (!isRoot && options.filter && !options.filter(node)) {
      return null;
    }
    return Promise.resolve(node).then((clonedNode) => cloneSingleNode(clonedNode, options)).then((clonedNode) => cloneChildren(node, clonedNode, options)).then((clonedNode) => decorate(node, clonedNode, options)).then((clonedNode) => ensureSVGSymbols(clonedNode, options));
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/embed-resources.js
  var URL_REGEX = /url\((['"]?)([^'"]+?)\1\)/g;
  var URL_WITH_FORMAT_REGEX = /url\([^)]+\)\s*format\((["']?)([^"']+)\1\)/g;
  var FONT_SRC_REGEX = /src:\s*(?:url\([^)]+\)\s*format\([^)]+\)[,;]\s*)+/g;
  function toRegex(url) {
    const escaped = url.replace(/([.*+?^${}()|\[\]\/\\])/g, "\\$1");
    return new RegExp(`(url\\(['"]?)(${escaped})(['"]?\\))`, "g");
  }
  function parseURLs(cssText) {
    const urls = [];
    cssText.replace(URL_REGEX, (raw, quotation, url) => {
      urls.push(url);
      return raw;
    });
    return urls.filter((url) => !isDataUrl(url));
  }
  async function embed(cssText, resourceURL, baseURL, options, getContentFromUrl) {
    try {
      const resolvedURL = baseURL ? resolveUrl(resourceURL, baseURL) : resourceURL;
      const contentType = getMimeType(resourceURL);
      let dataURL;
      if (getContentFromUrl) {
        const content = await getContentFromUrl(resolvedURL);
        dataURL = makeDataUrl(content, contentType);
      } else {
        dataURL = await resourceToDataURL(resolvedURL, contentType, options);
      }
      return cssText.replace(toRegex(resourceURL), `$1${dataURL}$3`);
    } catch (error) {
    }
    return cssText;
  }
  function filterPreferredFontFormat(str, { preferredFontFormat }) {
    return !preferredFontFormat ? str : str.replace(FONT_SRC_REGEX, (match) => {
      while (true) {
        const [src, , format] = URL_WITH_FORMAT_REGEX.exec(match) || [];
        if (!format) {
          return "";
        }
        if (format === preferredFontFormat) {
          return `src: ${src};`;
        }
      }
    });
  }
  function shouldEmbed(url) {
    return url.search(URL_REGEX) !== -1;
  }
  async function embedResources(cssText, baseUrl, options) {
    if (!shouldEmbed(cssText)) {
      return cssText;
    }
    const filteredCSSText = filterPreferredFontFormat(cssText, options);
    const urls = parseURLs(filteredCSSText);
    return urls.reduce((deferred, url) => deferred.then((css) => embed(css, url, baseUrl, options)), Promise.resolve(filteredCSSText));
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/embed-images.js
  async function embedProp(propName, node, options) {
    var _a;
    const propValue = (_a = node.style) === null || _a === void 0 ? void 0 : _a.getPropertyValue(propName);
    if (propValue) {
      const cssString = await embedResources(propValue, null, options);
      node.style.setProperty(propName, cssString, node.style.getPropertyPriority(propName));
      return true;
    }
    return false;
  }
  async function embedBackground(clonedNode, options) {
    ;
    await embedProp("background", clonedNode, options) || await embedProp("background-image", clonedNode, options);
    await embedProp("mask", clonedNode, options) || await embedProp("-webkit-mask", clonedNode, options) || await embedProp("mask-image", clonedNode, options) || await embedProp("-webkit-mask-image", clonedNode, options);
  }
  async function embedImageNode(clonedNode, options) {
    const isImageElement = isInstanceOfElement(clonedNode, HTMLImageElement);
    if (!(isImageElement && !isDataUrl(clonedNode.src)) && !(isInstanceOfElement(clonedNode, SVGImageElement) && !isDataUrl(clonedNode.href.baseVal))) {
      return;
    }
    const url = isImageElement ? clonedNode.src : clonedNode.href.baseVal;
    const dataURL = await resourceToDataURL(url, getMimeType(url), options);
    await new Promise((resolve, reject) => {
      clonedNode.onload = resolve;
      clonedNode.onerror = options.onImageErrorHandler ? (...attributes) => {
        try {
          resolve(options.onImageErrorHandler(...attributes));
        } catch (error) {
          reject(error);
        }
      } : reject;
      const image = clonedNode;
      if (image.decode) {
        image.decode = resolve;
      }
      if (image.loading === "lazy") {
        image.loading = "eager";
      }
      if (isImageElement) {
        clonedNode.srcset = "";
        clonedNode.src = dataURL;
      } else {
        clonedNode.href.baseVal = dataURL;
      }
    });
  }
  async function embedChildren(clonedNode, options) {
    const children = toArray(clonedNode.childNodes);
    const deferreds = children.map((child) => embedImages(child, options));
    await Promise.all(deferreds).then(() => clonedNode);
  }
  async function embedImages(clonedNode, options) {
    if (isInstanceOfElement(clonedNode, Element)) {
      await embedBackground(clonedNode, options);
      await embedImageNode(clonedNode, options);
      await embedChildren(clonedNode, options);
    }
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/apply-style.js
  function applyStyle(node, options) {
    const { style } = node;
    if (options.backgroundColor) {
      style.backgroundColor = options.backgroundColor;
    }
    if (options.width) {
      style.width = `${options.width}px`;
    }
    if (options.height) {
      style.height = `${options.height}px`;
    }
    const manual = options.style;
    if (manual != null) {
      Object.keys(manual).forEach((key2) => {
        style[key2] = manual[key2];
      });
    }
    return node;
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/embed-webfonts.js
  var cssFetchCache = {};
  async function fetchCSS(url) {
    let cache2 = cssFetchCache[url];
    if (cache2 != null) {
      return cache2;
    }
    const res = await fetch(url);
    const cssText = await res.text();
    cache2 = { url, cssText };
    cssFetchCache[url] = cache2;
    return cache2;
  }
  async function embedFonts(data, options) {
    let cssText = data.cssText;
    const regexUrl = /url\(["']?([^"')]+)["']?\)/g;
    const fontLocs = cssText.match(/url\([^)]+\)/g) || [];
    const loadFonts = fontLocs.map(async (loc) => {
      let url = loc.replace(regexUrl, "$1");
      if (!url.startsWith("https://")) {
        url = new URL(url, data.url).href;
      }
      return fetchAsDataURL(url, options.fetchRequestInit, ({ result }) => {
        cssText = cssText.replace(loc, `url(${result})`);
        return [loc, result];
      });
    });
    return Promise.all(loadFonts).then(() => cssText);
  }
  function parseCSS(source) {
    if (source == null) {
      return [];
    }
    const result = [];
    const commentsRegex = /(\/\*[\s\S]*?\*\/)/gi;
    let cssText = source.replace(commentsRegex, "");
    const keyframesRegex = new RegExp("((@.*?keyframes [\\s\\S]*?){([\\s\\S]*?}\\s*?)})", "gi");
    while (true) {
      const matches = keyframesRegex.exec(cssText);
      if (matches === null) {
        break;
      }
      result.push(matches[0]);
    }
    cssText = cssText.replace(keyframesRegex, "");
    const importRegex = /@import[\s\S]*?url\([^)]*\)[\s\S]*?;/gi;
    const combinedCSSRegex = "((\\s*?(?:\\/\\*[\\s\\S]*?\\*\\/)?\\s*?@media[\\s\\S]*?){([\\s\\S]*?)}\\s*?})|(([\\s\\S]*?){([\\s\\S]*?)})";
    const unifiedRegex = new RegExp(combinedCSSRegex, "gi");
    while (true) {
      let matches = importRegex.exec(cssText);
      if (matches === null) {
        matches = unifiedRegex.exec(cssText);
        if (matches === null) {
          break;
        } else {
          importRegex.lastIndex = unifiedRegex.lastIndex;
        }
      } else {
        unifiedRegex.lastIndex = importRegex.lastIndex;
      }
      result.push(matches[0]);
    }
    return result;
  }
  async function getCSSRules(styleSheets, options) {
    const ret = [];
    const deferreds = [];
    styleSheets.forEach((sheet) => {
      if ("cssRules" in sheet) {
        try {
          toArray(sheet.cssRules || []).forEach((item, index) => {
            if (item.type === CSSRule.IMPORT_RULE) {
              let importIndex = index + 1;
              const url = item.href;
              const deferred = fetchCSS(url).then((metadata) => embedFonts(metadata, options)).then((cssText) => parseCSS(cssText).forEach((rule) => {
                try {
                  sheet.insertRule(rule, rule.startsWith("@import") ? importIndex += 1 : sheet.cssRules.length);
                } catch (error) {
                  console.error("Error inserting rule from remote css", {
                    rule,
                    error
                  });
                }
              })).catch((e) => {
                console.error("Error loading remote css", e.toString());
              });
              deferreds.push(deferred);
            }
          });
        } catch (e) {
          const inline = styleSheets.find((a) => a.href == null) || document.styleSheets[0];
          if (sheet.href != null) {
            deferreds.push(fetchCSS(sheet.href).then((metadata) => embedFonts(metadata, options)).then((cssText) => parseCSS(cssText).forEach((rule) => {
              inline.insertRule(rule, inline.cssRules.length);
            })).catch((err) => {
              console.error("Error loading remote stylesheet", err);
            }));
          }
          console.error("Error inlining remote css file", e);
        }
      }
    });
    return Promise.all(deferreds).then(() => {
      styleSheets.forEach((sheet) => {
        if ("cssRules" in sheet) {
          try {
            toArray(sheet.cssRules || []).forEach((item) => {
              ret.push(item);
            });
          } catch (e) {
            console.error(`Error while reading CSS rules from ${sheet.href}`, e);
          }
        }
      });
      return ret;
    });
  }
  function getWebFontRules(cssRules) {
    return cssRules.filter((rule) => rule.type === CSSRule.FONT_FACE_RULE).filter((rule) => shouldEmbed(rule.style.getPropertyValue("src")));
  }
  async function parseWebFontRules(node, options) {
    if (node.ownerDocument == null) {
      throw new Error("Provided element is not within a Document");
    }
    const styleSheets = toArray(node.ownerDocument.styleSheets);
    const cssRules = await getCSSRules(styleSheets, options);
    return getWebFontRules(cssRules);
  }
  function normalizeFontFamily(font) {
    return font.trim().replace(/["']/g, "");
  }
  function getUsedFonts(node) {
    const fonts = /* @__PURE__ */ new Set();
    function traverse(node2) {
      const fontFamily = node2.style.fontFamily || getComputedStyle(node2).fontFamily;
      fontFamily.split(",").forEach((font) => {
        fonts.add(normalizeFontFamily(font));
      });
      Array.from(node2.children).forEach((child) => {
        if (child instanceof HTMLElement) {
          traverse(child);
        }
      });
    }
    traverse(node);
    return fonts;
  }
  async function getWebFontCSS(node, options) {
    const rules = await parseWebFontRules(node, options);
    const usedFonts = getUsedFonts(node);
    const cssTexts = await Promise.all(rules.filter((rule) => usedFonts.has(normalizeFontFamily(rule.style.fontFamily))).map((rule) => {
      const baseUrl = rule.parentStyleSheet ? rule.parentStyleSheet.href : null;
      return embedResources(rule.cssText, baseUrl, options);
    }));
    return cssTexts.join("\n");
  }
  async function embedWebFonts(clonedNode, options) {
    const cssText = options.fontEmbedCSS != null ? options.fontEmbedCSS : options.skipFonts ? null : await getWebFontCSS(clonedNode, options);
    if (cssText) {
      const styleNode = document.createElement("style");
      const sytleContent = document.createTextNode(cssText);
      styleNode.appendChild(sytleContent);
      if (clonedNode.firstChild) {
        clonedNode.insertBefore(styleNode, clonedNode.firstChild);
      } else {
        clonedNode.appendChild(styleNode);
      }
    }
  }

  // ../../../node_modules/.pnpm/html-to-image@1.11.13_patch_hash=684b642cd7888efa265d0047e2af0a5663822343c6c1b606a9ba40d1d22614dd/node_modules/html-to-image/es/index.js
  async function toSvg(node, options = {}) {
    const { width, height } = getImageSize(node, options);
    const clonedNode = await cloneNode(node, options, true);
    await embedWebFonts(clonedNode, options);
    await embedImages(clonedNode, options);
    applyStyle(clonedNode, options);
    const datauri = await nodeToDataURL(clonedNode, width, height);
    return datauri;
  }
  async function toCanvas(node, options = {}) {
    const { width, height } = getImageSize(node, options);
    const svg = await toSvg(node, options);
    const img = await createImage(svg);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const ratio = options.pixelRatio || getPixelRatio();
    const canvasWidth = options.canvasWidth || width;
    const canvasHeight = options.canvasHeight || height;
    canvas.width = canvasWidth * ratio;
    canvas.height = canvasHeight * ratio;
    if (!options.skipAutoScale) {
      checkCanvasDimensions(canvas);
    }
    canvas.style.width = `${canvasWidth}`;
    canvas.style.height = `${canvasHeight}`;
    if (options.backgroundColor) {
      context.fillStyle = options.backgroundColor;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  // ../../platform/protocol/dist/preview-capture.js
  async function captureFrame(width, height, backgroundColor) {
    const canvasData = /* @__PURE__ */ new Map();
    for (const canvas of document.querySelectorAll("canvas")) {
      const bounds = canvas.getBoundingClientRect();
      canvasData.set(canvas, bounds.width && bounds.height ? canvas.toDataURL() : "data:,");
    }
    const frame = await toCanvas(document.documentElement, {
      width,
      height,
      canvasData,
      pixelRatio: 1,
      skipAutoScale: true,
      filter: (node) => !(node instanceof Element) || !node.matches("head, script, style, link, iframe")
    });
    const context = frame.getContext("2d");
    if (backgroundColor && context) {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = backgroundColor;
      context.fillRect(0, 0, width, height);
    }
    return frame;
  }
  function createPreviewCapture() {
    let recording;
    return async function capturePreview2({ id, op, background }, send) {
      if (typeof id !== "string")
        return;
      if (op === "stop") {
        if (recording?.id === id) {
          if (recording.recorder?.state === "recording")
            recording.recorder.stop();
          recording = void 0;
        }
        return;
      }
      const reply = (status, blob) => send({ id, status, blob });
      const width = innerWidth, height = innerHeight;
      const backgroundColor = typeof background === "string" && background.length < 64 ? background : void 0;
      if (op === "screenshot") {
        try {
          const frame = await captureFrame(width, height, backgroundColor);
          frame.toBlob((blob) => reply(blob ? "screenshot" : "unsupported", blob ?? void 0), "image/png");
        } catch {
          reply("unsupported");
        }
        return;
      }
      if (op !== "start")
        return;
      const mimeType = typeof MediaRecorder !== "undefined" && ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      if (recording || !mimeType || typeof HTMLCanvasElement.prototype.captureStream !== "function") {
        reply("unsupported");
        return;
      }
      const output = document.createElement("canvas");
      output.width = width;
      output.height = height;
      const drawing = output.getContext("2d");
      if (!drawing) {
        reply("unsupported");
        return;
      }
      const context = drawing;
      let stream;
      let timeout2;
      let nextFrame;
      let failed = false;
      function cleanup() {
        clearTimeout(timeout2);
        clearTimeout(nextFrame);
        stream?.getTracks().forEach((track) => {
          track.stop();
        });
        if (recording?.id === id)
          recording = void 0;
      }
      recording = { id };
      try {
        let paint2 = function(frame) {
          context.clearRect(0, 0, width, height);
          context.drawImage(frame, 0, 0);
          track.requestFrame();
        }, schedule2 = function(delay) {
          nextFrame = setTimeout(async () => {
            const start = performance.now();
            try {
              const frame = await captureFrame(width, height, backgroundColor);
              if (recorder.state !== "recording")
                return;
              paint2(frame);
              schedule2(Math.max(0, 100 - (performance.now() - start)));
            } catch {
              if (recorder.state !== "recording")
                return;
              failed = true;
              stop();
              reply("unsupported");
            }
          }, delay);
        };
        var paint = paint2, schedule = schedule2;
        const first = await captureFrame(width, height, backgroundColor);
        if (recording?.id !== id)
          return;
        context.drawImage(first, 0, 0);
        stream = output.captureStream(0);
        const track = stream.getVideoTracks()[0];
        const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 25e5 });
        const chunks = [];
        const stop = () => {
          if (recorder.state === "recording")
            recorder.stop();
        };
        recorder.ondataavailable = (event) => {
          if (event.data.size)
            chunks.push(event.data);
        };
        recorder.onerror = () => {
          failed = true;
          cleanup();
          reply("unsupported");
        };
        recorder.onstop = () => {
          cleanup();
          if (failed)
            return;
          const blob = new Blob(chunks, { type: recorder.mimeType.split(";")[0] });
          reply(blob.size ? "recorded" : "unsupported", blob.size ? blob : void 0);
        };
        recorder.start(500);
        recording = { id, recorder };
        paint2(first);
        timeout2 = setTimeout(stop, 59500);
        schedule2(100);
        reply("recording");
      } catch {
        failed = true;
        if (recording?.id === id && recording.recorder?.state === "recording")
          recording.recorder.stop();
        cleanup();
        reply("unsupported");
      }
    };
  }

  // src/preview-capture.ts
  var capturePreview = createPreviewCapture();

  // src/browser.ts
  var flushStorage = installGameStorage();
  var pending = /* @__PURE__ */ new Map();
  var listeners = /* @__PURE__ */ new Map();
  var commands = [];
  var frames = [];
  var requestId = 0;
  var seq = 0;
  var latency = 0;
  var online = false;
  var port;
  var disconnected = false;
  var room;
  var latest;
  function post(message) {
    port?.postMessage({ channel: SDK_CHANNEL, ...message });
  }
  function documentKey() {
    const injected = document.currentScript?.dataset.sgBridge;
    if (injected) return injected;
    const prefix = "#" + SDK_DOCUMENT_KEY + "=";
    if (!location.hash.startsWith(prefix)) return;
    const value = location.hash.slice(prefix.length);
    try {
      history.replaceState(history.state, "", location.pathname + location.search);
    } catch {
    }
    return value;
  }
  var key = documentKey();
  var resolveReady;
  var rejectReady;
  var ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  var interval;
  var timeout;
  function revoke() {
    if (disconnected) return;
    disconnected = true;
    clearInterval(interval);
    clearTimeout(timeout);
    port?.close();
    port = void 0;
    online = false;
    const error = new Error("The game document changed");
    rejectReady(error);
    for (const reply of pending.values()) {
      clearTimeout(reply.timer);
      reply.reject(error);
    }
    pending.clear();
  }
  function startHandshake() {
    if (!validDocumentKey(key) || parent === window) return;
    const hello = () => parent.postMessage({ channel: SDK_CHANNEL, type: "ready", key }, "*");
    hello();
    interval = window.setInterval(hello, 100);
  }
  function connect(event) {
    if (disconnected || port || !validDocumentKey(key) || event.source !== parent || event.source === window || event.data?.channel !== SDK_CHANNEL || event.data?.type !== "connect" || event.ports.length !== 1) return;
    port = event.ports[0];
    port.onmessage = ({ data }) => receive(data);
    port.addEventListener("close", revoke);
    post({ type: "confirm", key });
  }
  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted || event.key !== "Escape" || event.repeat || document.pointerLockElement || document.fullscreenElement) return;
    window.setTimeout(() => {
      if (!event.defaultPrevented) post({ type: "escape" });
    });
  });
  window.addEventListener("message", connect);
  window.addEventListener("pagehide", revoke, { once: true });
  if (document.readyState === "complete") window.setTimeout(startHandshake);
  else window.addEventListener("load", () => window.setTimeout(startHandshake), { once: true });
  timeout = window.setTimeout(() => {
    clearInterval(interval);
    rejectReady(new Error("ShortGame hosting is unavailable in this preview."));
  }, 1e4);
  void ready.catch(() => {
  });
  async function request(op, payload) {
    await ready;
    if (disconnected) throw new Error("The game document changed");
    const id = ++requestId;
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pending.delete(id);
        reject(new Error("ShortGame request timed out"));
      }, op === "player.login" ? 6e5 : op === "rooms.queue" ? 15e4 : 2e4);
      pending.set(id, { resolve: (value) => resolve(value), reject, timer });
      post({ type: "request", id, op, payload });
    });
  }
  function emit(event, value) {
    for (const listener of listeners.get(event) ?? [])
      listener(structuredClone(value));
  }
  function accept(event) {
    switch (event.type) {
      case "queue": {
        const { status, queue, waitedMs } = event;
        emit("queue", { status, queue, waitedMs });
        break;
      }
      case "offline":
        online = false;
        break;
      case "leave":
        room = void 0;
        latest = void 0;
        online = false;
        frames.length = 0;
        commands.length = 0;
        seq = 0;
        emit("leave", event);
        break;
      case "join":
      case "reconnect":
        if (room && (room.roomId !== event.roomId || room.seat !== event.seat)) {
          frames.length = 0;
          commands.length = 0;
          seq = 0;
          latest = void 0;
        }
        room = { roomId: event.roomId, seat: event.seat };
        online = false;
        emit(event.type, room);
        break;
      case "reject":
        if (event.seq !== void 0) {
          const index = commands.findIndex(({ seq: seq2 }) => seq2 === event.seq);
          if (index !== -1) commands.splice(index, 1);
        }
        if (latest) emit("state", { ...latest, rejected: event.reason });
        break;
      case "state": {
        if (!room) break;
        const { phase, mode, stepMs, frame, ack, connections, lobby } = event;
        const data = "data" in event ? event.data : applyRoomDelta(latest?.data ?? null, event.changes);
        latest = { ...room, data, phase, mode, stepMs, frame, ack, connections, ...lobby && { lobby } };
        if (frames.at(-1) && frames.at(-1).state.frame > frame)
          frames.length = 0;
        frames.push({ at: performance.now(), state: latest });
        if (frames.length > 32) frames.shift();
        seq = Math.max(seq, ack);
        const now = performance.now();
        let lastAcknowledged;
        while (commands[0] && commands[0].seq <= ack)
          lastAcknowledged = commands.shift()?.at;
        if (online && lastAcknowledged !== void 0)
          latency = latency * 0.7 + (now - lastAcknowledged) * 0.3;
        if (!online && phase === "playing")
          for (const cmd of commands)
            void request("rooms.send", cmd).catch(() => {
            });
        online = true;
        emit("state", latest);
        break;
      }
    }
  }
  var playerListeners = /* @__PURE__ */ new Set();
  function receive(data) {
    if (data?.channel !== SDK_CHANNEL) return;
    if (data.type === "ready") {
      clearInterval(interval);
      clearTimeout(timeout);
      window.removeEventListener("message", connect);
      resolveReady();
    } else if (data.type === "revoked") revoke();
    else if (data.type === "player") for (const listener of playerListeners) listener(structuredClone(data.player));
    else if (data.type === "room") accept(data.event);
    else if (data.type === "capture") capturePreview(data, (result) => post({ type: "capture-result", ...result }));
    else if (data.type === "reply") {
      const reply = pending.get(data.id);
      if (!reply) return;
      pending.delete(data.id);
      clearTimeout(reply.timer);
      if (typeof data.error === "string") reply.reject(data.error === "cancelled" ? "cancelled" : Object.assign(
        new Error(data.error),
        { ...data.status && { status: data.status }, ...data.roomId && { roomId: data.roomId } }
      ));
      else reply.resolve(data.value);
    }
  }
  function operationId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = bytes[6] & 15 | 64;
    bytes[8] = bytes[8] & 63 | 128;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }
  var playing = false;
  var sdk = {
    start() {
      if (playing) return;
      playing = true;
      if (validDocumentKey(key)) void request("game.start").catch(() => {
      });
    },
    finish() {
      if (!playing) return;
      playing = false;
      if (validDocumentKey(key)) void request("game.finish").catch(() => {
      });
    },
    player: Object.freeze({
      get: () => request("player.get"),
      token: () => request("player.token"),
      login: () => {
        flushStorage();
        return request("player.login");
      },
      on(_event, listener) {
        playerListeners.add(listener);
        return () => {
          playerListeners.delete(listener);
        };
      }
    }),
    rooms: Object.freeze({
      quick: () => request("rooms.quick"),
      queue: (name) => request("rooms.queue", name),
      cancel: () => request("rooms.cancel").then(() => {
      }),
      create: () => request("rooms.create"),
      join: (id) => request("rooms.join", id),
      leave: () => request("rooms.leave"),
      setSeatLimit: (seats) => request("rooms.setSeatLimit", { seats }),
      addBot: (seat, timing) => request("rooms.addBot", { seat, timing }),
      kick: (seat) => request("rooms.kick", { seat }),
      on(event, listener) {
        const callbacks = listeners.get(event) ?? /* @__PURE__ */ new Set();
        listeners.set(event, callbacks);
        callbacks.add(listener);
        if (event === "state" && latest)
          listener(structuredClone(latest));
        return () => {
          callbacks.delete(listener);
        };
      },
      async send(action) {
        if (!online || latest?.phase !== "playing")
          throw new Error("The game is not in progress");
        if (commands.length >= 32)
          throw new Error("Too many unacknowledged actions");
        const command = {
          seq: ++seq,
          action: structuredClone(action),
          at: performance.now()
        };
        commands.push(command);
        return request("rooms.send", command);
      },
      async connect(options) {
        await request("rooms.connect");
        return {
          predict() {
            if (!latest) return;
            let data = structuredClone(latest.data);
            const receivedAt = frames.at(-1).at;
            if (!online || latest.phase !== "playing" || latest.mode !== "realtime" || !options?.predict)
              return data;
            const dt = latest.stepMs;
            const lead = Math.max(
              0,
              Math.min(200, performance.now() - receivedAt + latency / 2)
            );
            const steps = Math.max(commands.length ? 1 : 0, Math.ceil(lead / dt));
            let index = 0;
            for (let step = 1; step <= steps; step++) {
              const controls = [];
              while (commands[index] && commands[index].at <= receivedAt + step * dt)
                controls.push(structuredClone(commands[index++].action));
              data = options.predict(data, controls, dt, latest.frame + step);
            }
            return data;
          },
          sample(delayMs = (latest?.stepMs ?? 50) * 2) {
            if (!latest) return;
            const target = performance.now() - Math.max(0, delayMs);
            const end = frames.findIndex(({ at }) => at >= target);
            const to = frames[end] ?? frames.at(-1);
            const from = frames[end - 1] ?? to;
            const alpha = from === to ? 1 : Math.min(1, (target - from.at) / Math.max(1, to.at - from.at));
            return structuredClone({
              from: from.state,
              to: to.state,
              alpha
            });
          }
        };
      }
    }),
    saves: Object.freeze({
      get: () => request("saves.get"),
      set: (data, version) => request("saves.set", { data, version })
    }),
    account: Object.freeze({
      get: () => request("account.get"),
      call: (name, args, opId = operationId()) => request("account.call", { name, args, opId })
    }),
    leaderboard: Object.freeze({
      top: (options) => request("leaderboard.top", options),
      me: (options) => request("leaderboard.me", options),
      submit: (replay2) => request("leaderboard.submit", { replay: replay2 })
    })
  };
  Object.defineProperty(window, "ShortGame", {
    value: Object.freeze(sdk),
    enumerable: true
  });
})();
