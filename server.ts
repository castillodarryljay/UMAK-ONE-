import 'dotenv/config';
import express from 'express';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_NEWS_ITEMS } from './src/data/news';
import { answerWithHeronBrain, type HeronChatTurn } from './src/lib/heronBrain';
import { extractUmakIdWithGemini } from './src/lib/idExtractCore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function createApp() {
  const app = express();
  const httpServer = createHttpServer(app);
  app.use(express.json({ limit: '8mb' }));

  // Network-first cached News API endpoint for Workbox & Pull-to-Refresh
  app.get('/api/news', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json({
      updatedAt: new Date().toISOString(),
      items: INITIAL_NEWS_ITEMS,
    });
  });

  // Trained local UMak Heron endpoint (no external AI API key required)
  app.post('/api/heron', (req, res) => {
    const body = req.body as {
      messages?: HeronChatTurn[];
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

    const latest = trimmed[trimmed.length - 1];
    const history = trimmed.slice(0, -1);
    const reply = answerWithHeronBrain(
      latest.content,
      history,
      body.language === 'fil' ? 'fil' : 'en'
    );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ delta: reply.text })}\n\n`);
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  });

  // Transient server-side UMak Student ID OCR & Headshot Box Extractor (never persists uploaded images)
  app.post('/api/id-extract', async (req, res) => {
    const body = req.body as { imageDataUrl?: unknown; side?: unknown };
    const result = await extractUmakIdWithGemini(body?.imageDataUrl, body?.side);
    if (result.ok) {
      res.status(200).json({ ok: true, side: result.side, extracted: result.extracted });
      return;
    }
    res.status(result.status).json({ ok: false, error: result.error });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
        watch: disableHmr ? null : {},
      },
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`UMak One server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start UMak One server:', err);
  process.exit(1);
});
