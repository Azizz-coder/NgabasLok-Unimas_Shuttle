import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Secrets.',
        code: 'NO_API_KEY',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contextJson = JSON.stringify(body?.context ?? {});
      const langInstruction =
        language === 'Sarawak'
          ? 'Reply in natural Sarawak Malay dialect (Bahasa Sarawak).'
          : language === 'BM'
            ? 'Reply in natural Bahasa Melayu.'
            : language === 'AR'
              ? 'Reply in clear Modern Standard Arabic.'
              : language === 'ZH'
                ? 'Reply in clear Simplified Chinese.'
                : 'Reply in clear, friendly English.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Live UNIMAS Shuttle Context: ${contextJson}\n\nRider Question: ${question}`,
        config: {
          systemInstruction: `You are Ngabas Lok, the UNIMAS campus smart shuttle assistant at Universiti Malaysia Sarawak (Kota Samarahan). ${langInstruction} Answer in 1 to 2 concise, practical sentences using the provided live route, stop, crowd, weather, and next departure data. Never invent fake stops or times outside the provided context.`,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Empty response from shuttle assistant.' });
        return;
      }

      res.json({ answer });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upstream Gemini request failed.';
      res.status(502).json({ error: message });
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
