import type { VercelRequest, VercelResponse } from '@vercel/node';
import { CAMPUS_PLACES, ROUTES } from '../src/data/shuttleData';

/**
 * Vercel serverless handler for GET /api/shuttle-routes: serves the static
 * route/stop/schedule data (same payload as the Express server) so the
 * offline-first client cache works on Vercel instead of 404ing.
 */
export default async function handler(_req: VercelRequest, res: VercelResponse) {
  if (_req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  try {
    res.status(200).json({
      routes: ROUTES,
      places: CAMPUS_PLACES,
      cachedAt: Date.now(),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load shuttle route data.' });
  }
}
