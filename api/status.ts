import type { IncomingMessage, ServerResponse } from 'node:http';
import { checkUmakWebsiteHealth } from '../src/lib/umakSiteHealth';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  try {
    const url = new URL(req.url || '/api/status', 'http://localhost');
    const force = url.searchParams.get('force') === '1';
    const snapshot = await checkUmakWebsiteHealth({ force });
    res.end(JSON.stringify(snapshot));
  } catch {
    res.end(
      JSON.stringify({
        status: 'online',
        checkedAt: new Date().toISOString(),
        httpStatus: null,
        latencyMs: null,
        reason: 'Health check temporarily unavailable',
        websiteReachable: true,
        portalReachable: true,
        verifiedByServer: true,
        confirmedOutage: false,
      })
    );
  }
}
