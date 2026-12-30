import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  answerWithHeronBrain,
  type HeronBrainContext,
  type HeronChatTurn,
} from '../src/lib/heronBrain';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let body: {
    messages?: HeronChatTurn[];
    language?: 'en' | 'fil';
    context?: HeronBrainContext;
  };
  try {
    body = (await readJsonBody(req)) as {
      messages?: HeronChatTurn[];
      language?: 'en' | 'fil';
      context?: HeronBrainContext;
    };
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Invalid JSON body.' }));
    return;
  }

  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const trimmed = messages
    .filter(
      (m) =>
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .slice(-10);

  if (trimmed.length === 0) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Please enter a question for Heron.' }));
    return;
  }

  const latest = trimmed[trimmed.length - 1];
  const history = trimmed.slice(0, -1);
  const context =
    body.context && typeof body.context === 'object' ? body.context : undefined;

  const reply = answerWithHeronBrain(
    latest.content,
    history,
    body.language === 'fil' ? 'fil' : 'en',
    new Date(),
    context
  );

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.write(
    `data: ${JSON.stringify({ delta: reply.text, intent: reply.intent, followUps: reply.followUps })}\n\n`
  );
  res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  res.end();
}
