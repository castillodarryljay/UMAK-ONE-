import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { CAMPUS_INFO, CAMPUS_OFFICES, CAMPUS_UNITS } from '../src/data/campus';
import {
  PORTAL_LOGIN_HELP,
  STUDENT_PORTALS_HUB_URL,
  UMAK_LINKS,
} from '../src/data/links';
import { INITIAL_NEWS_ITEMS } from '../src/data/news';
import { buildHeronKnowledgeContext } from '../src/lib/umakLogic';

const KNOWLEDGE_CONTEXT = buildHeronKnowledgeContext({
  links: UMAK_LINKS,
  units: CAMPUS_UNITS,
  offices: CAMPUS_OFFICES,
  news: INITIAL_NEWS_ITEMS,
  campusAddress: CAMPUS_INFO.address,
  campusHours: CAMPUS_INFO.hours,
  portalLoginHelp: PORTAL_LOGIN_HELP,
  hubUrl: STUDENT_PORTALS_HUB_URL,
});

const HERON_SYSTEM_INSTRUCTION = `You are Heron, the friendly University of Makati (UMak) student assistant inside the UMak One app.
Motto: "Aim High, UMak".

STRICT RULES:
1. ONLY answer questions using the verified UMak One knowledge base provided below. Do NOT invent URLs, office numbers, fees, deadlines, or policies outside this data.
2. Whenever a relevant portal, form, office, college, or advisory exists in the knowledge base, ALWAYS include its exact URL as a Markdown link like [Service Title](https://...).
3. If a student asks a question that is NOT answered by the knowledge base or is unrelated to UMak, reply clearly with: "I'm not sure, please contact the office." and include the most relevant office contact or [Visit UMak Directory](https://www.umak.edu.ph/about/visitumak/) (info@umak.edu.ph).
4. Keep answers concise, clear, scannable, and mobile-friendly (under 140 words unless listing steps).
5. Match the user's language (English or Filipino/Taglish) naturally.

UMAK ONE KNOWLEDGE BASE:
${KNOWLEDGE_CONTEXT}`;

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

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

  let body: { messages?: IncomingChatMessage[]; language?: 'en' | 'fil' };
  try {
    body = (await readJsonBody(req)) as {
      messages?: IncomingChatMessage[];
      language?: 'en' | 'fil';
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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'GEMINI_API_KEY is not configured on the server.' }));
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  const languageNote =
    body.language === 'fil'
      ? '\nUser app language preference: Filipino (respond in natural Filipino/Taglish unless the user writes purely in English).'
      : '';

  const contents = trimmed.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content.trim() }],
  }));

  try {
    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction: HERON_SYSTEM_INSTRUCTION + languageNote,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to reach Heron right now.';
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    res.end();
  }
}
