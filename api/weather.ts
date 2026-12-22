import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchLiveUmakWeather } from '../src/lib/umakWeather';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  try {
    const url = new URL(req.url || '/api/weather', 'http://localhost');
    const force = url.searchParams.get('force') === '1';
    const payload = await fetchLiveUmakWeather({ force });
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: 'Weather service temporarily unavailable' }));
  }
}
