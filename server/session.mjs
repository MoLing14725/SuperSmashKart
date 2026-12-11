import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNATURE_BYTES = 32;
const AUDIENCE = 'turbo-kart-rally';

function signature(secret, data) {
  return createHmac('sha256', secret).update(data).digest();
}

// Called by a trusted identity adapter after checking the ShortGame login. Never run in the browser.
export function issueSession(secret, player, issuer = 'shortgame', now = Date.now()) {
  if (player.guest !== false) throw new Error('Guest sessions cannot be issued.');
  const claims = { issuer, audience: AUDIENCE, id: player.id, name: player.name, guest: false, expires: now + 6 * 3600000 };
  const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `${body}.${signature(secret, body).toString('base64url')}`;
}

export function verifySession(secret, authorization, issuer = 'shortgame', now = Date.now()) {
  const match = /^Bearer ([A-Za-z0-9_-]{1,3000})\.([A-Za-z0-9_-]{43})$/i.exec(authorization ?? '');
  if (!match) return null;
  const given = Buffer.from(match[2], 'base64url');
  if (given.length !== SIGNATURE_BYTES || !timingSafeEqual(given, signature(secret, match[1]))) return null;
  try {
    const data = JSON.parse(Buffer.from(match[1], 'base64url'));
    if (data.issuer !== issuer || data.audience !== AUDIENCE || data.guest !== false ||
        !Number.isSafeInteger(data.expires) || data.expires <= now ||
        typeof data.id !== 'string' || !data.id.trim() || data.id.length > 128 ||
        typeof data.name !== 'string' || !data.name.trim() || data.name.length > 128) return null;
    return { id: data.id, name: data.name.trim().slice(0, 30), guest: false };
  } catch { return null; }
}
