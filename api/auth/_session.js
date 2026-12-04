// Vercel Serverless Auth Session Helper — Sovereign Owner Whitelist
const OWNER_COOKIE = 'tom_os_owner_id_token';

function parseCookies(req) {
  const header = req.headers && req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function getAllowedOwnerEmails() {
  const raw = process.env.TOM_OS_OWNER_EMAILS || 'dungnv@ikameglobal.com';
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

async function verifyOwnerGoogleToken(idToken) {
  if (!idToken || typeof idToken !== 'string') return { ok: false };
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!res.ok) return { ok: false };
    const claims = await res.json();
    const email = (claims.email || '').trim().toLowerCase();
    const allowed = getAllowedOwnerEmails();
    if (!claims.email_verified || !allowed.includes(email)) {
      return { ok: false, reason: 'not_owner' };
    }
    return {
      ok: true,
      user: {
        email,
        name: claims.name || 'Tom',
        picture: claims.picture || '',
      },
    };
  } catch {
    return { ok: false };
  }
}

export { OWNER_COOKIE, parseCookies, getAllowedOwnerEmails, verifyOwnerGoogleToken };
