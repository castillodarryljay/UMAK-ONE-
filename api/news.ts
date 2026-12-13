import type { IncomingMessage, ServerResponse } from 'node:http';
import { INITIAL_NEWS_ITEMS } from '../src/data/news';

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.end(
    JSON.stringify({
      updatedAt: new Date().toISOString(),
      items: INITIAL_NEWS_ITEMS,
    })
  );
}
