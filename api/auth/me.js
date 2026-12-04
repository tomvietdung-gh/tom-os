import { OWNER_COOKIE, parseCookies, verifyOwnerGoogleToken } from './_session.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const cookies = parseCookies(req);
  const token = cookies[OWNER_COOKIE];
  if (!token) {
    return res.status(200).json({
      authenticated: false,
      mode: process.env.GOOGLE_CLIENT_ID ? 'oauth_ready' : 'local_sovereign',
    });
  }
  const verified = await verifyOwnerGoogleToken(token);
  if (!verified.ok) {
    return res.status(200).json({ authenticated: false });
  }
  return res.status(200).json({ authenticated: true, user: verified.user });
}
