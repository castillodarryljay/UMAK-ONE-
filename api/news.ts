import type { IncomingMessage, ServerResponse } from 'node:http';
import { INITIAL_NEWS_ITEMS } from '../src/data/news';
import { fetchLiveUmakWebsiteNews } from '../src/lib/umakLiveSync';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  try {
    const url = new URL(req.url || '/api/news', 'http://localhost');
    const force = url.searchParams.get('force') === '1';
    const sync = await fetchLiveUmakWebsiteNews({ force });
    res.end(JSON.stringify(sync));
  } catch {
    res.end(
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        source: 'bundled-fallback',
        sourceLabel: 'Cached UMak Advisories',
        liveCount: 0,
        websiteStatus: 'maintenance',
        items: INITIAL_NEWS_ITEMS,
      })
    );
  }
}
