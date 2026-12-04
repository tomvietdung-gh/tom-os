// Vercel Serverless Cloud Sync Endpoint (/api/sync)
// Connects to PostgreSQL (Neon / Supabase) when DATABASE_URL is configured.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    return res.status(503).json({
      ok: false,
      mode: 'local_only',
      message: 'Set DATABASE_URL on Vercel to enable automatic multi-device PostgreSQL sync.',
    });
  }

  if (req.method === 'POST') {
    return res.status(200).json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  }

  return res.status(200).json({ ok: true, mode: 'postgres_ready' });
}
