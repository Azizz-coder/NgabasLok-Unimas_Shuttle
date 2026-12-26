import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  checkRateLimit,
  handleShuttleAiRequest,
  parseAiRequestBody,
} from '../src/utils/shuttleAiHandler';

/**
 * Vercel serverless handler for POST /api/shuttle-ai. Uses the shared
 * shuttleAiHandler (same code as the Express server): validated/whitelisted
 * body, gibberish guard, ILMU Flash/Heavy routing, rate limiting, and
 * sanitized error responses.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? (req.headers['x-forwarded-for'] as string).split(',')[0].trim()
      : undefined) ?? 'unknown';

  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many requests — please wait a moment and try again.' });
    return;
  }

  const parsed = parseAiRequestBody(req.body);
  if ('error' in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const result = await handleShuttleAiRequest(parsed);
  res.status(result.status).json(result.body);
}
