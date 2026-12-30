import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  answerWithHeronBrain,
  type HeronBrainContext,
  type HeronChatTurn,
} from '../src/lib/heronBrain';
import { lookupKeylessWebKnowledge } from '../src/lib/heronWebSearch';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    return trimmed ? (JSON.parse(trimmed) as Record<string, unknown>) : {};
  }
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (Buffer.isBuffer(req.body)) {
    const rawBuf = req.body.toString('utf8').trim();
    return rawBuf ? (JSON.parse(rawBuf) as Record<string, unknown>) : {};
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  try {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    let body: {
      messages?: HeronChatTurn[];
      language?: 'en' | 'fil';
      mode?: 'web-lookup' | 'full';
      format?: 'json' | 'sse';
      context?: HeronBrainContext;
    };
    try {
      body = (await readJsonBody(req)) as typeof body;
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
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
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Please enter a question for Heron.' }));
      return;
    }

    const latest = trimmed[trimmed.length - 1];
    const history = trimmed.slice(0, -1);
    const language: 'en' | 'fil' = body.language === 'fil' ? 'fil' : 'en';
    const context =
      body.context && typeof body.context === 'object' ? body.context : undefined;

    let replyText = '';
    let replyIntent = 'fallback';
    let replyFollowUps: string[] = [];

    if (body.mode === 'web-lookup') {
      const webResult = await lookupKeylessWebKnowledge(latest.content, language).catch(() => null);
      if (webResult) {
        replyText = webResult.text;
        replyIntent = webResult.intent;
        replyFollowUps = webResult.followUps;
      }
    } else {
      const reply = answerWithHeronBrain(
        latest.content,
        history,
        language,
        new Date(),
        context
      );
      replyText = reply.text;
      replyIntent = reply.intent;
      replyFollowUps = reply.followUps;

      const explicitlyAsksWebSearch =
        /^(?:search\s+(?:the\s+)?(?:web|online|internet|google)|look\s+up\s+online|hanapin\s+sa\s+internet)\b/i.test(
          latest.content.trim()
        );

      if (reply.intent === 'fallback' || explicitlyAsksWebSearch) {
        const webResult = await lookupKeylessWebKnowledge(latest.content, language).catch(() => null);
        if (webResult && (webResult.handled || reply.intent === 'fallback')) {
          replyText = webResult.text;
          replyIntent = webResult.intent;
          replyFollowUps =
            webResult.followUps.length > 0 ? webResult.followUps : reply.followUps;
        }
      }
    }

    if (body.format === 'json' || req.headers.accept?.includes('application/json')) {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.end(
        JSON.stringify({
          text: replyText,
          intent: replyIntent,
          followUps: replyFollowUps,
        })
      );
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.write(
      `data: ${JSON.stringify({ delta: replyText, intent: replyIntent, followUps: replyFollowUps })}\n\n`
    );
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Live lookup temporarily unavailable' }));
  }
}
