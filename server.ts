import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Static route/stop/schedule data for the offline-first client cache.
  // Uses the same static data module as the Vercel /api/shuttle-routes
  // serverless handler, so both deployments serve identical payloads.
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

  // ILMU GLM 5.3 Flash/Heavy routing lives in the shared shuttleAiHandler
  // (also used by the Vercel /api/shuttle-ai function): body validation +
  // context whitelist, gibberish guard, per-IP rate limiting, and
  // sanitized error responses.
  const { checkRateLimit, handleShuttleAiRequest, parseAiRequestBody } = await import(
    './src/utils/shuttleAiHandler'
  );

  app.post('/api/shuttle-ai', async (req, res) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? (req.headers['x-forwarded-for'] as string).split(',')[0].trim()
        : req.ip) ?? 'unknown';

    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Too many requests — please wait a moment and try again.',
        code: 'RATE_LIMITED',
      });
      return;
    }

    const parsed = parseAiRequestBody(req.body);
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const result = await handleShuttleAiRequest(parsed);
    res.status(result.status).json(result.body);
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
