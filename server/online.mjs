import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { GAME_TITLE } from '../src/config.js';
import { gameLanguage, t } from '../src/i18n.js';
import { independentRoomCode } from '../src/room-code.js';
import { Matchmaker, MatchError, STEP_MS } from './matchmaker.mjs';
import { issueSession, verifySession } from './session.mjs';

const [mode, exportPath, suppliedPort] = process.argv.slice(2);
const preview = mode === '--preview';
if (mode && !preview) throw new Error('Usage: node server/online.mjs [--preview <build-dir> [port]]');
const PORT = Number((preview ? suppliedPort : process.env.TKR_PORT) || 8094);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('Use a valid port.');
const base = `http://127.0.0.1:${PORT}`;
const root = preview ? await realpath(exportPath || '.') : null;
const secret = preview ? randomBytes(32) : Buffer.from(process.env.TKR_SESSION_KEY ?? '', 'base64url');
if (secret.length < 32) throw new Error('Set TKR_SESSION_KEY to a base64url-encoded key of at least 32 bytes.');
const issuer = preview ? 'shortgame-preview' : 'shortgame';
const races = new Matchmaker();
const tick = setInterval(() => races.tick(), STEP_MS);
tick.unref();

const LOCAL_PROFILES = ['Alex', 'Bao', 'Carmen', 'Diego', 'Emi', 'Finn', 'Gia', 'Hugo'];
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.bin': 'application/octet-stream',
};

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 4096) throw new MatchError('requestTooLarge', 413);
  }
  try { return JSON.parse(text); }
  catch { throw new MatchError('requestInvalid', 400); }
}

function profile(query) {
  const value = query.get('profile');
  if (!/^[1-8]$/.test(value ?? '')) return { id: 'preview-guest', name: 'Guest', guest: true };
  return { id: `preview-racer-${value}`, name: LOCAL_PROFILES[Number(value) - 1], guest: false };
}

async function previewPage(req, res, url) {
  if (req.headers.host !== new URL(base).host) throw new MatchError('localPreviewOnly', 403);
  if (req.method !== 'GET') throw new MatchError('methodNotAllowed', 405);
  const room = independentRoomCode(url.searchParams.get('room'));
  const who = profile(url.searchParams);
  const identity = who.guest ? 'guest' : who.id.at(-1);
  const launch = new URLSearchParams({ profile: identity });
  if (room) launch.set('room', room);
  if (url.pathname === '/') {
    const locale = gameLanguage(req.headers['accept-language']?.split(/[,;]/, 1)[0].trim());
    const label = key => t(key, undefined, locale);
    const profiles = [...LOCAL_PROFILES, label('guest')].map((name, index) => {
      const id = index < LOCAL_PROFILES.length ? index + 1 : 'guest';
      return `<a href="/?profile=${id}${room ? `&amp;room=${room}` : ''}">${name}</a>`;
    }).join('');
    res.writeHead(200, { 'Content-Type': mime['.html'] });
    return res.end(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${GAME_TITLE} · ${label('previewTitle')}</title><link rel="icon" href="data:,"><style>
      *{box-sizing:border-box}body{margin:0;height:100dvh;background:#14182d;color:#fff;font:14px system-ui;display:flex;flex-direction:column}header{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:7px 10px}a{color:#d5e4ff;text-decoration:none;padding:4px 8px;border:1px solid #626f9c;border-radius:6px}iframe{display:block;flex:1;width:100%;min-height:0;border:0}strong{margin-right:5px}
      </style></head><body><header><strong>${label('previewProfiles')} · ${who.guest ? label('guest') : who.name}</strong>${profiles}</header><iframe title="${GAME_TITLE}" sandbox="allow-scripts allow-pointer-lock" src="/game/index.html?${launch}"></iframe></body></html>`);
  }
  if (url.pathname === '/preview-session.js') {
    const token = who.guest ? null : issueSession(secret, who, issuer);
    res.writeHead(200, { 'Content-Type': mime['.js'] });
    return res.end(`window.ShortGame = Object.freeze({ player: { get: async () => (${JSON.stringify(who)}) }, start() {}, finish() {} });\nwindow.TurboKartOnline = ${JSON.stringify({ endpoint: base, token, room })};`);
  }
  if (!url.pathname.startsWith('/game/')) throw new MatchError('fileNotFound', 404);
  const path = decodeURIComponent(url.pathname.slice(6));
  if (path.includes('\\') || path.split('/').some(part => !part || part.startsWith('.'))) throw new MatchError('fileNotFound', 404);
  const file = await realpath(resolve(root, path));
  if (!file.startsWith(root + sep)) throw new MatchError('fileNotFound', 404);
  let bytes = await readFile(file);
  if (path === 'index.html' && url.searchParams.has('profile')) {
    bytes = bytes.toString().replace('<head>', `<head><script src="/preview-session.js?${launch}"></script>`);
    res.setHeader('Content-Security-Policy', 'sandbox allow-scripts allow-pointer-lock');
  }
  res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
  res.end(bytes);
}

const service = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const url = new URL(req.url, base);
    if (!url.pathname.startsWith('/api/')) {
      if (!preview) throw new MatchError('notFound', 404);
      return await previewPage(req, res, url);
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' });
      return res.end();
    }
    const player = verifySession(secret, req.headers.authorization, issuer);
    if (!player) throw new MatchError('signInRequired', 401);
    if (req.method === 'GET' && url.pathname === '/api/profile') return json(res, 200, player);
    if (req.method === 'GET' && url.pathname === '/api/match') return json(res, 200, races.status(player));
    if (req.method !== 'POST') throw new MatchError('methodNotAllowed', 405);
    const payload = await body(req);
    switch (url.pathname) {
      case '/api/queue': return json(res, 200, races.admit(player, payload?.settings, 'queue'));
      case '/api/create': return json(res, 200, races.admit(player, payload?.settings, 'create'));
      case '/api/join': return json(res, 200, races.admit(player, payload?.settings, 'join', payload?.code));
      case '/api/room-settings': return json(res, 200, races.configure(player, payload));
      case '/api/room-seat': return json(res, 200, races.changeSeat(player, payload));
      case '/api/room-start': return json(res, 200, races.startPrivate(player, payload));
      case '/api/input': races.input(player, payload?.roomId, payload?.input); return json(res, 200, null);
      case '/api/leave': races.leave(player); return json(res, 200, null);
      default: throw new MatchError('notFound', 404);
    }
  } catch (error) {
    if (error instanceof MatchError) return json(res, error.status, { code: error.code, error: error.message });
    if (['ENOENT', 'EISDIR'].includes(error.code)) return json(res, 404, { code: 'fileNotFound', error: t('fileNotFound', undefined, 'en') });
    console.error(error);
    json(res, 500, { code: 'serviceUnavailable', error: t('serviceUnavailable', undefined, 'en') });
  }
});
service.listen(PORT, '127.0.0.1', () => console.log(`${preview ? 'Multiplayer preview' : 'Race service'}: ${base}`));
