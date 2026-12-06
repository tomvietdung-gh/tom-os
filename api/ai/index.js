// Vercel Serverless AI Chief of Staff Endpoint (/api/ai)
// Calls Gemini API when GEMINI_API_KEY is present; gracefully falls back to client engine otherwise.
import { requireOwnerIfConfigured } from '../auth/_session.js';

const MAX_PROMPT_LENGTH = 4000;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireOwnerIfConfigured(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ live: false });
  }

  try {
    const { prompt, context } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    const safePrompt = prompt.trim().slice(0, MAX_PROMPT_LENGTH);
    const systemPrompt = `Bạn là Quân sư AI Chiến lược cá nhân (Chief of Staff) trên nền tảng Tom's OS của Tom (Nguyễn Việt Dũng).
Ngữ cảnh hiện tại: ${JSON.stringify(context || {}).slice(0, 4000)}.
Hãy trả lời ngắn gọn, sắc bén, ấm áp bằng tiếng Việt chuẩn mực, tập trung vào hành động đòn bẩy cao giúp Tom thành công, giàu có và hạnh phúc.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nCâu hỏi của Tom: ${safePrompt}` }] }],
        }),
      }
    );

    if (!geminiRes.ok) {
      return res.status(200).json({ live: false });
    }

    const data = await geminiRes.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply) {
      return res.status(200).json({ live: false });
    }

    return res.status(200).json({ live: true, reply });
  } catch {
    return res.status(200).json({ live: false });
  }
}
