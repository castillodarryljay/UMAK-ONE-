import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { CAMPUS_INFO, CAMPUS_OFFICES, CAMPUS_UNITS } from './src/data/campus';
import {
  PORTAL_LOGIN_HELP,
  STUDENT_PORTALS_HUB_URL,
  UMAK_LINKS,
} from './src/data/links';
import { INITIAL_NEWS_ITEMS } from './src/data/news';
import { buildHeronKnowledgeContext } from './src/lib/umakLogic';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Network-first cached News API endpoint for Workbox & Pull-to-Refresh
  app.get('/api/news', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      updatedAt: new Date().toISOString(),
      items: INITIAL_NEWS_ITEMS,
    });
  });

  // Streaming Gemini AI endpoint for "Ask Heron"
  app.post('/api/heron', async (req, res) => {
    const body = req.body as {
      messages?: IncomingChatMessage[];
      language?: 'en' | 'fil';
    };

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
      res.status(400).json({ error: 'Please enter a question for Heron.' });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI service unavailable.';
      res.status(503).json({ error: msg });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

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
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UMak One server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start UMak One server:', err);
  process.exit(1);
});
