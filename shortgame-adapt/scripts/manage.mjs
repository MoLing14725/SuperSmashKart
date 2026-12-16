import { openAsBlob } from "node:fs";
import { mkdir, readFile, realpath, rename, stat, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

import { createHash, randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const partSize = 8 * 1024 ** 2;
const retryDelays = [1_000, 2_000, 4_000, 8_000, 16_000];
const messageLimit = 1024 ** 2;

async function writePrivateJson(destination, value) {
  const temporary = destination + "." + randomUUID();
  await writeFile(temporary, JSON.stringify(value), { mode: 0o600, flag: "wx" });
  await rename(temporary, destination);
}

async function credentialPath(origin) {
  const key = createHash("sha256").update(origin.origin + "\n" + await realpath(process.cwd())).digest("hex");
  const directory = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "shortgame", "workspaces");
  return join(directory, key + ".json");
}

async function signIn(origin, projectId) {
  const result = await fetch(new URL("/sg/agent/pairings", origin), {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId }),
  });
  if (!result.ok) throw new Error(`Could not start pairing (HTTP ${result.status}).`);
  const pairing = await result.json();
  const verification = new URL(pairing.verificationUrl);
  if (verification.origin !== origin.origin || verification.pathname !== "/create/authorize")
    throw new Error("ShortGame returned an unexpected authorization address.");
  console.log(JSON.stringify({ verificationUrl: verification.href, code: pairing.code }));
  const poll = new URL("/sg/agent/pairings/poll", origin);
  while (Date.now() < Date.parse(pairing.expiresAt)) {
    await delay(2000);
    const response = await fetch(poll, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000),
      headers: { Authorization: "Bearer " + pairing.deviceCode },
    });
    if (response.status === 202) continue;
    if (response.status === 403) throw new Error("ShortGame authorization was declined or revoked.");
    if (response.status === 410) break;
    if (!response.ok) throw new Error(`Pairing failed (HTTP ${response.status}).`);
    const { projectId: authorized, token, expiresAt } = await response.json();
    if (!uuid.test(authorized) || projectId && projectId !== authorized || !/^sgu_[\w-]{43}$/.test(token))
      throw new Error("ShortGame returned an invalid project authorization.");
    const grant = { projectId: authorized, token, expiresAt };
    const destination = await credentialPath(origin);
    await mkdir(dirname(destination), { recursive: true, mode: 0o700 });
    await writePrivateJson(destination, grant);
    console.log(JSON.stringify({ status: "authorized", projectId: authorized, expiresAt }));
    return grant;
  }
  throw new Error("The pairing code expired. Run login again.");
}

async function checkSkill(origin) {
  const { version: current } = JSON.parse(await readFile(new URL("../version.json", import.meta.url), "utf8"));
  const response = await fetch(new URL("/sg/adapt-skill.json", origin), {
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`ShortGame returned HTTP ${response.status}.`);
  const { version: latest, download } = await response.json();
  if (!/^[0-9a-f]{16}$/.test(latest) || download !== "/sg/adapt-skill.zip?v=" + latest)
    throw new Error("ShortGame returned an invalid Skill version.");
  return { current, latest, updateAvailable: current !== latest, download: new URL(download, origin).href };
}

async function warnIfOutdated(origin) {
  const skill = await checkSkill(origin).catch(() => undefined);
  if (skill?.updateAvailable)
    console.error(`A newer ShortGame Adapt Skill is available: ${skill.download} Update it before the next change. Continuing with this version.`);
}

export function versionNotesEdit(version, { notes, clear }) {
  if (/^[1-9]\d*$/.test(version) && Number(version) <= 2147483647) version = Number(version);
  else if (!uuid.test(version)) throw new Error("Choose a positive version number or the exact version UUID.");
  if (clear ? notes !== undefined : !notes?.trim())
    throw new Error("Provide nonempty --notes TEXT or use --clear to remove the public notes.");
  const text = clear ? "" : notes.trim();
  if (text.length > 1000) throw new Error("Version notes cannot exceed 1000 characters.");
  return { version, notes: text };
}

export function parseVersionNotes([version, ...args]) {
  const { values } = parseArgs({ args, options: { notes: { type: "string" }, clear: { type: "boolean" } } });
  return versionNotesEdit(version, values);
}

const tagUsage = "tags <origin> <project-id> [--set TAG... | --add TAG... | --remove TAG... | --clear]";
function parseTagEdit([flag, ...playTags]) {
  if (flag === undefined) return;
  if (flag === "--clear" && !playTags.length) return { operation: "clear", playTags: [] };
  if (!["--set", "--add", "--remove"].includes(flag) || !playTags.length || playTags.some(tag => tag.startsWith("--")))
    throw new Error("Use " + tagUsage);
  return { operation: flag.slice(2), playTags };
}

async function main() {
  const [command, address, ...args] = process.argv.slice(2);
  if (!["check", "login", "upload", "publish", "versions", "version-notes", "tags"].includes(command) || !address)
    throw new Error("Usage: manage.mjs check <origin> | login <origin> [project-id] [--upload listing.json] | upload <origin> <listing.json> | publish <origin> <project-id> <version-id> | versions <origin> <project-id> | version-notes <origin> <project-id> <number|uuid> (--notes TEXT | --clear) | " + tagUsage);
  const origin = new URL(address);
  if (origin.href !== origin.origin + "/" || (origin.protocol !== "https:" &&
    !(origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname))))
    throw new Error("Use a trusted ShortGame HTTPS origin or a local loopback origin.");

  if (command === "check") {
    if (args.length) throw new Error("Use check <origin>.");
    console.log(JSON.stringify(await checkSkill(origin).catch(error => ({ updateAvailable: false, checkFailed: error.message }))));
    return;
  }
  if (command === "login") {
    const project = args[0] && args[0] !== "--upload" ? args.shift() : undefined;
    if (project && !uuid.test(project) || args.length && (args[0] !== "--upload" || args.length !== 2))
      throw new Error("Use login <origin> [project-id] [--upload listing.json].");
    const grant = await signIn(origin, project);
    if (args[1]) await release(origin, grant, "upload", args[1]);
    return;
  }
  if (command === "upload" && args.length !== 1) throw new Error("Provide the listing JSON path.");
  if (command === "publish" && args.length !== 2) throw new Error("Provide the project ID and staged version ID.");
  if (command === "versions" && args.length !== 1) throw new Error("Use versions <origin> <project-id>.");
  const grant = await readFile(await credentialPath(origin), "utf8").then(JSON.parse, error => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!grant || Date.parse(grant.expiresAt) <= Date.now())
    throw new Error("Run login from this game directory to authorize ShortGame access.");
  if (command !== "upload" && (!uuid.test(args[0]) || grant.projectId !== args[0]))
    throw new Error("Authorize the exact project before continuing.");
  if (command === "tags") {
    const edit = parseTagEdit(args.slice(1));
    console.log(JSON.stringify(await jsonRequest(origin, grant.token, `/sg/agent/games/${grant.projectId}/tags`, edit)));
    return;
  }
  if (command === "versions" || command === "version-notes") {
    const edit = command === "version-notes" ? parseVersionNotes(args.slice(1)) : undefined;
    const path = `/sg/agent/games/${grant.projectId}/versions` + (edit ? "/notes" : "");
    console.log(JSON.stringify(await jsonRequest(origin, grant.token, path, edit)));
    return;
  }
  await release(origin, grant, command, args.at(-1));
}

async function release(origin, { projectId: project, token }, command, input) {
  if (command === "upload") {
    await warnIfOutdated(origin);
    console.log(JSON.stringify(await uploadRelease(origin, project, token, input), null, 2));
    return;
  }
  let path = `/sg/agent/games/${project}/versions`;
  if (!uuid.test(input)) throw new Error("Provide the exact staged version ID to publish.");
  path += `/${input}/publish`;
  const result = await fetch(new URL(path, origin), {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(240_000),
    headers: { Authorization: "Bearer " + token },
  });
  const response = await result.json().catch(() => null);
  if (!result.ok) throw new Error(response?.error ?? `ShortGame returned HTTP ${result.status}.`);
  console.log(JSON.stringify(response, null, 2));
}

class ApiError extends Error {
  constructor(status, message) {
    super(message ?? `ShortGame returned HTTP ${status}.`);
    this.status = status;
  }
}

async function jsonRequest(origin, token, path, data, timeout = 30_000) {
  const body = data === undefined ? undefined : JSON.stringify(data);
  if (body && Buffer.byteLength(body) > messageLimit) throw new Error("ShortGame request exceeds 1 MB.");
  const response = await fetch(new URL(path, origin), {
    method: body === undefined ? "GET" : "POST", body, redirect: "error", signal: AbortSignal.timeout(timeout),
    headers: { Authorization: "Bearer " + token, ...(body && { "Content-Type": "application/json" }) },
  });
  const value = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, value?.error);
  if (!value) throw new Error("ShortGame returned an invalid upload response.");
  return value;
}

async function progressUpload(api, base, file) {
  const { local, kind, size, mtime, fingerprint, statePath } = file;
  let uploadId = await readFile(statePath, "utf8").then(contents => JSON.parse(contents).uploadId, error => {
    if (error.code !== "ENOENT") throw error;
  });
  let status = uploadId && await api(`${base}/${uploadId}`);
  const parts = new Map();
  const partCount = Math.ceil(size / partSize);
  const bytesFor = part => Math.min(partSize, size - (part - 1) * partSize);
  let lastPercent = -10;
  let lastLog = 0;
  function report(bytes, force = false) {
    const percent = Math.floor(bytes / size * 100);
    const now = Date.now();
    if (force || percent === 100 || percent - lastPercent >= 10 || now - lastLog >= 10_000) {
      const mb = count => (count / 1024 ** 2).toFixed(1);
      console.error(`${kind} ${percent}% (${mb(bytes)}/${mb(size)} MB)`);
      lastPercent = percent;
      lastLog = now;
    }
  }

  if (status?.status === "ready") {
    report(size);
    return uploadId;
  }
  if (status?.status !== "uploading") {
    const created = await api(base, { kind, name: basename(local), size, lastModified: Math.trunc(mtime), fingerprint });
    if (!uuid.test(created.uploadId) || created.partSize !== partSize || created.partCount !== partCount)
      throw new Error("ShortGame returned an invalid multipart upload.");
    uploadId = created.uploadId;
    await writePrivateJson(statePath, { uploadId });
    status = await api(`${base}/${uploadId}`);
  }
  if (status.status === "ready") {
    report(size);
    return uploadId;
  }
  if (status.status !== "uploading") throw new Error(status.error ?? `Could not start the ${kind} upload.`);
  for (const { partNumber, etag } of status.uploadedParts) parts.set(partNumber, etag);
  const pending = Array.from({ length: partCount }, (_, index) => index + 1).filter(part => !parts.has(part));
  let sent = [...parts.keys()].reduce((total, part) => total + bytesFor(part), 0);
  report(sent, true);
  if (pending.length) {
    const blob = await openAsBlob(local);
    let failure;
    async function transfer() {
      while (pending.length && !failure) {
        const part = pending.shift();
        try {
          const etag = await transferPart(api, `${base}/${uploadId}/parts`, blob, part);
          parts.set(part, etag);
          sent += bytesFor(part);
          report(sent);
        } catch (error) { failure ??= error; }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, pending.length) }, transfer));
    if (failure) throw failure;
  }
  const { status: merged } = await api(`${base}/${uploadId}/complete`, {
    parts: [...parts].map(([partNumber, etag]) => ({ partNumber, etag })),
  });
  if (merged !== "ready") throw new Error(`Could not merge the ${kind} upload.`);
  console.error(`${kind} merged`);
  return uploadId;
}

async function transferPart(api, path, blob, part) {
  const body = blob.slice((part - 1) * partSize, part * partSize);
  for (let attempt = 0; ; attempt++) {
    try {
      const { parts } = await api(path, { parts: [part] });
      const sign = parts.find(entry => entry.partNumber === part);
      if (!sign) throw new Error("ShortGame did not sign the requested part.");
      const response = await fetch(sign.url, {
        method: "PUT", body, redirect: "error", signal: AbortSignal.timeout(120_000),
      });
      await response.body?.cancel();
      const etag = response.headers.get("etag");
      if (response.ok && etag) return etag;
      throw new Error(`Storage returned HTTP ${response.status}${response.ok ? " without an ETag" : ""}.`);
    } catch (error) {
      if (error instanceof ApiError && error.status < 500 && error.status !== 429 ||
          error instanceof ApiError && error.status === 501) throw error;
      if (attempt === retryDelays.length) throw new Error(`Part ${part}: ${error.message}`, { cause: error });
      await delay(retryDelays[attempt]);
    }
  }
}

async function pollStaging(api, path, stagingId) {
  if (!uuid.test(stagingId)) throw new Error("ShortGame returned an invalid staging ID.");
  const deadline = Date.now() + 15 * 60_000;
  let nextLog = Date.now();
  while (Date.now() < deadline) {
    if (Date.now() >= nextLog) {
      console.error("staging processing");
      nextLog = Date.now() + 10_000;
    }
    await delay(Math.min(3_000, deadline - Date.now()));
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const state = await api(`${path}/${stagingId}`, undefined, Math.min(30_000, remaining)).catch(error => {
      if (error instanceof ApiError && (error.status === 429 || error.status >= 500 && error.status !== 501) ||
          error.name === "TimeoutError" || error instanceof TypeError) return { status: "processing" };
      throw error;
    });
    if (state.status === "staged" || state.status === "needs_review") return state;
    if (state.status === "failed") throw new Error(state.error);
    if (state.status !== "processing") throw new Error("ShortGame returned an invalid staging status.");
  }
  throw new Error("Staging is still processing. Run the same upload command to check again.");
}

async function uploadRelease(origin, project, token, input) {
  const { zip, cover, video, screenshots, analysis = {}, ...authored } = JSON.parse(await readFile(input, "utf8"));
  const details = { title: "", tagline: "", description: "", devices: [], orientation: null, multiplayer: null,
    ...authored, analysis };
  if (!zip) throw new Error("Add a zip path to listing.json.");
  const shots = [];
  if (screenshots !== undefined) {
    if (!Array.isArray(screenshots) || screenshots.length > 6 || screenshots.some(item => typeof item !== "string" || !item)) {
      throw new Error("Provide up to 6 non-empty screenshot paths in listing.json.");
    }
    for (const shot of screenshots) {
      const shotPath = await realpath(resolve(dirname(input), shot));
      const shotInfo = await stat(shotPath);
      if (shotInfo.size > 16 * 1024 ** 2) throw new Error("Screenshot exceeds 16 MB.");
      shots.push(shotPath);
      if (!shotInfo.isFile() || !shotInfo.size) throw new Error(`Choose a non-empty screenshot file: ${shot}.`);
    }
  }
  const directory = dirname(await credentialPath(origin));
  const files = [];
  for (const [kind, file] of [["zip", zip], ["cover", cover], ["video", video]]) {
    if (file === undefined) continue;
    const local = await realpath(resolve(dirname(input), file));
    const info = await stat(local);
    if (!info.isFile() || !info.size) throw new Error(`Choose a non-empty ${kind} file.`);
    const fingerprint = createHash("sha256").update(JSON.stringify([origin.origin, project, local, info.size, info.mtimeMs])).digest("hex");
    files.push({ kind, local, size: info.size, mtime: info.mtimeMs, fingerprint, statePath: join(directory, `${fingerprint}.${kind}.upload.json`) });
  }
  if (Buffer.byteLength(JSON.stringify({ details })) + 256 > messageLimit) throw new Error("ShortGame listing exceeds 1 MB.");
  const api = (path, data, timeout) => jsonRequest(origin, token, path, data, timeout);
  const path = `/sg/agent/games/${project}`;
  if (screenshots !== undefined) {
    details.screenshots = [];
    for (const shot of shots) {
      const response = await fetch(new URL(`/sg/games/${project}/screenshots`, origin), {
        method: "POST", body: await openAsBlob(shot), redirect: "error", signal: AbortSignal.timeout(120_000),
        headers: { Authorization: "Bearer " + token },
      });
      const image = await response.json().catch(() => null);
      if (!response.ok || !image?.url?.startsWith(`/sg/screenshots/${project}/`))
        throw new ApiError(response.status, image?.error ?? "Screenshot upload failed.");
      details.screenshots.push(image.url);
    }
  }
  let result;
  try {
    const staging = { details };
    for (const file of files) staging[`${file.kind}Upload`] = await progressUpload(api, `/sg/games/${project}/uploads`, file);
    const { stagingId } = await api(path + "/stagings", staging);
    result = await pollStaging(api, path + "/stagings", stagingId);
  } catch (error) {
    if (!(error instanceof ApiError) || ![404, 501].includes(error.status)) throw error;
    console.error("Direct uploads unavailable. Uploading with the legacy endpoint.");
    const body = new FormData();
    body.set("details", JSON.stringify(details));
    for (const { kind, local } of files)
      body.set(kind === "zip" ? "file" : kind, await openAsBlob(local, { type: "application/octet-stream" }), basename(local));
    const response = await fetch(new URL(path + "/versions", origin), {
      method: "POST", body, redirect: "error", signal: AbortSignal.timeout(240_000),
      headers: { Authorization: "Bearer " + token },
    });
    result = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, result?.error);
  }
  if (result?.status === "needs_review") return result;
  await Promise.all(files.map(({ statePath }) => unlink(statePath).catch(error => {
    if (error.code !== "ENOENT") throw error;
  })));
  return result;
}

export { progressUpload, writePrivateJson, jsonRequest };

if (import.meta.main) try { await main(); }
catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
