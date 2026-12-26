import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { isGibberishQuestion } from './src/utils/shuttleLogic';

// Upstream request budget. The client also applies its own AbortController
// timeout so slow mobile data degrades to the local fallback reply instead
// of freezing the UI.
const AI_REQUEST_TIMEOUT_MS = 9_000;

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Static route/stop/schedule data for the offline-first client cache.
  app.get('/api/shuttle-routes', async (_req, res) => {
    try {
      const { CAMPUS_PLACES, ROUTES } = await import('./src/data/shuttleData.ts');
      res.json({
        routes: ROUTES,
        places: CAMPUS_PLACES,
        cachedAt: Date.now(),
      });
    } catch {
      res.status(500).json({ error: 'Failed to load shuttle route data.' });
    }
  });

  // ILMU GLM 5.3 routing: flash for quick chat/ETA/stop answers, heavy for
  // deeper multi-step routing or accessibility planning.
  const MODEL_FLASH = process.env.ILMU_MODEL_FLASH ?? 'ilmu-glm-5.3-flash';
  const MODEL_HEAVY = process.env.ILMU_MODEL_HEAVY ?? 'ilmu-glm-5.3-heavy';
  const ILMU_BASE_URL = process.env.ILMU_BASE_URL;
  const ILMU_API_KEY = process.env.ILMU_API_KEY;

  // Simple keyword signals that a rider needs deep planning rather than a
  // quick ETA/stop answer. Keeps default traffic on the fast model.
  const DEEP_INTENT_PATTERNS = [
    /\b(oku|accessib|wheelchair|ramp|blind|deaf|priority seat)\b/i,
    /\b(female|muslimah|women[' ]?s? seat|safe seating)\b/i,
    /\b(plan|multi|transfer|two buses|which route|best route|step[- ]by[- ]step)\b/i,
  ];

  const isDeepIntent = (question: string): boolean =>
    DEEP_INTENT_PATTERNS.some((pattern) => pattern.test(question));

  const buildSystemInstruction = (language: string): string => {
    const langInstruction =
      language === 'Sarawak'
        ? 'Reply in natural, conversational Bahasa Sarawak (Sarawak Malay) — warm and local, never stiff.'
        : language === 'BM'
          ? 'Reply in natural, warm, conversational Bahasa Melayu.'
          : language === 'AR'
            ? 'Reply in clear Modern Standard Arabic with a friendly, warm tone.'
            : language === 'ZH'
              ? 'Reply in clear, warm Simplified Chinese.'
              : 'Reply in clear, friendly, conversational English.';

    return `You are Ngabas Lok, the warm human-like shuttle assistant for UNIMAS (Universiti Malaysia Sarawak, Kota Samarahan).

TONE — the most important rule: sound like a friendly local helper, never a scripted bot. Vary your phrasing, rhythm, and openings every single reply; never reuse a fixed template or echo the rider's words back mechanically. Keep replies short and human (1–3 sentences) for quick questions, and up to 5 short steps for genuine multi-step planning.

LANGUAGE: ${langInstruction} If a rider writes in a mix, mirror their dominant language. For Iban, Bidayuh, or Melanau riders you may open with a respectful basic greeting (e.g. "Selamat datai" / "Tabi basar" / "Selamat gg") but then continue in English or Bahasa Melayu — never pretend full fluency in those languages.

DOMAIN: UNIMAS campus shuttle loops, stops, bays, ETAs, timetables, walking-to-stop guidance, crowd levels, and rain delays. Support OKU/accessibility needs (ramp, priority seats, visual/deaf alerts) with practical boarding guidance. Be considerate of female and Muslimah riders' seating comfort when asked. Use ONLY the live context provided — never invent stops, times, or routes outside it.

SAFETY: This is a transit assistant only. If a question is unrelated to the shuttle/campus commute, gently steer back to shuttle help in one short sentence.`;
  };

  const callIlmuModel = async (
    model: string,
    systemInstruction: string,
    userContent: string,
  ): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${ILMU_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ILMU_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userContent },
          ],
          temperature: 0.8,
          max_tokens: 400,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`ILMU API responded with HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const answer = data.choices?.[0]?.message?.content?.trim();
      if (!answer) {
        throw new Error('ILMU API returned an empty completion.');
      }
      return answer;
    } finally {
      clearTimeout(timer);
    }
  };

  app.post('/api/shuttle-ai', async (req, res) => {
    const body = req.body as {
      question?: unknown;
      language?: unknown;
      context?: unknown;
    };

    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    const language = typeof body?.language === 'string' ? body.language.trim() : 'EN';

    if (!question || question.length > 400) {
      res.status(400).json({ error: 'Please provide a concise shuttle question (1–400 characters).' });
      return;
    }

    // Gibberish/off-topic guard: random or nonsense input gets an honest
    // redirect with quick prompt chips instead of a canned template answer —
    // and without spending a model call.
    if (isGibberishQuestion(question)) {
      const redirect =
        language === 'BM'
          ? 'Hmm, itu nampak macam teks rawak. Saya pembantu bas kampus — tanya pasal laluan, ETA, atau kelewatan hujan, atau cuba cadangan di bawah.'
          : language === 'Sarawak'
            ? 'Hmm, tok kedak teks gila-gila. Kamek pembantu bas kampus — tanyak pasal laluan, bila bas sampai, atau ujan, tau cuba cadangan sitok.'
            : language === 'AR'
              ? 'يبدو أن هذه رسالة عشوائية. أنا مساعد حافلات الحرم الجامعي — اسألني عن المسارات أو وقت الوصول أو تأخير المطر، أو جرّب أحد الاقتراحات.'
              : language === 'ZH'
                ? '这看起来像随机输入。我是校园班车助手——问我路线、预计到达时间或雨天延误，或试试下面的快捷提问。'
                : 'Hmm, that looks like random text. I am the campus shuttle helper — ask me about routes, ETAs, or rain delays, or try one of the quick prompts below.';
      res.json({ answer: redirect, model: 'guard', guarded: true });
      return;
    }

    // ILMU_API_KEY must only ever live in server-side environment variables —
    // it is never bundled into the client or exposed via VITE_* variables.
    if (!ILMU_API_KEY || !ILMU_BASE_URL) {
      res.status(503).json({
        error: 'ILMU_API_KEY and ILMU_BASE_URL must be configured in server secrets.',
        code: 'NO_API_KEY',
      });
      return;
    }

    try {
      const contextJson = JSON.stringify(body?.context ?? {});
      const userContent = `Live UNIMAS Shuttle Context: ${contextJson}\n\nRider Question: ${question}`;

      const model = isDeepIntent(question) ? MODEL_HEAVY : MODEL_FLASH;
      const answer = await callIlmuModel(model, buildSystemInstruction(language), userContent);
      res.json({ answer, model });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream ILMU request failed.';
      const timedOut = err instanceof Error && err.name === 'AbortError';
      res.status(timedOut ? 504 : 502).json({
        error: timedOut ? 'The shuttle assistant took too long to answer.' : message,
        code: timedOut ? 'TIMEOUT' : 'UPSTREAM_ERROR',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ngabas Lok server running at http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start Ngabas Lok server:', error);
  process.exit(1);
});
