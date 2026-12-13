import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractUmakIdWithGemini } from '../src/lib/idExtractCore';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

const MAX_BODY_BYTES = 8 * 1024 * 1024;

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Invalid or oversized JSON body.' }));
    return;
  }

  const result = await extractUmakIdWithGemini(body.imageDataUrl, body.side);
  res.statusCode = result.status;
  if (result.ok) {
    res.end(JSON.stringify({ ok: true, side: result.side, extracted: result.extracted }));
  } else {
    res.end(JSON.stringify({ ok: false, error: result.error }));
  }
}
