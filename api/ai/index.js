// Vercel Serverless AI Chief of Staff Endpoint (/api/ai)
// Calls Gemini API when GEMINI_API_KEY is present; gracefully falls back to client engine otherwise.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({ live: false });
  }

  try {
    const { prompt, context } = req.body || {};
    const systemPrompt = `Bạn là Quân sư AI Chiến lược cá nhân (Chief of Staff) trên nền tảng Tom's OS của Tom (Nguyễn Việt Dũng).
Ngữ cảnh hiện tại: ${JSON.stringify(context || {})}.
Hãy trả lời ngắn gọn, sắc bén, ấm áp bằng tiếng Việt chuẩn mực, tập trung vào hành động đòn bẩy cao giúp Tom thành công, giàu có và hạnh phúc.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nCâu hỏi của Tom: ${prompt}` }] }],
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
