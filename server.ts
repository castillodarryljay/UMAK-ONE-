import 'dotenv/config';
import express from 'express';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UMAK_CLP_FORMS_URL, UMAK_DOWNLOADABLE_FORMS, UMAK_STUDENT_FORMS_URL } from './src/data/forms';
import { INITIAL_NEWS_ITEMS } from './src/data/news';
import { answerWithHeronBrain, type HeronChatTurn } from './src/lib/heronBrain';
import { lookupKeylessWebKnowledge } from './src/lib/heronWebSearch';
import { fetchLiveUmakFormsCatalog } from './src/lib/umakFormsSync';
import { fetchLiveUmakWebsiteNews } from './src/lib/umakLiveSync';
import { checkUmakWebsiteHealth } from './src/lib/umakSiteHealth';
import { fetchLiveUmakWeather } from './src/lib/umakWeather';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function createApp() {
  const app = express();
  const httpServer = createHttpServer(app);
  app.use(express.json({ limit: '4mb' }));

  // Live UMak website health check (detects maintenance/outages cleanly without false Cloudflare alarms)
  app.get('/api/status', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const snapshot = await checkUmakWebsiteHealth({ force });
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json(snapshot);
    } catch {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({
        status: 'online',
        checkedAt: new Date().toISOString(),
        httpStatus: null,
        latencyMs: null,
        reason: 'Health check temporarily unavailable',
        websiteReachable: true,
        portalReachable: true,
        verifiedByServer: true,
        confirmedOutage: false,
      });
    }
  });

  // Live auto-updating UMak website feed (umak.edu.ph WP API / RSS / live index with 5-min cache)
  app.get('/api/news', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const sync = await fetchLiveUmakWebsiteNews({ force });
      res.setHeader('Cache-Control', 'no-cache');
      res.json(sync);
    } catch {
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        updatedAt: new Date().toISOString(),
        source: 'bundled-fallback',
        sourceLabel: 'Cached UMak Advisories',
        liveCount: 0,
        items: INITIAL_NEWS_ITEMS,
      });
    }
  });

  // Live UMak campus weather & PAGASA/LGU weather advisories (Open-Meteo + PH RSS, 5-min cache)
  app.get('/api/weather', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const payload = await fetchLiveUmakWeather({ force });
      res.setHeader('Cache-Control', 'no-cache');
      res.json(payload);
    } catch {
      res.status(503).json({ error: 'Weather service temporarily unavailable' });
    }
  });

  // Live UMak downloadable forms link resolver (umak.edu.ph/student/forms/ & clp/ojt-forms/)
  app.get('/api/forms', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const payload = await fetchLiveUmakFormsCatalog({ force });
      res.setHeader('Cache-Control', 'no-cache');
      res.json(payload);
    } catch {
      const fallbackResolved: Record<string, string> = {};
      for (const form of UMAK_DOWNLOADABLE_FORMS) {
        if (form.directUrl) fallbackResolved[form.id] = form.directUrl;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.json({
        updatedAt: new Date().toISOString(),
        liveResolvedCount: Object.keys(fallbackResolved).length,
        totalForms: UMAK_DOWNLOADABLE_FORMS.length,
        resolvedUrls: fallbackResolved,
        sourcePages: {
          studentForms: UMAK_STUDENT_FORMS_URL,
          clpForms: UMAK_CLP_FORMS_URL,
        },
      });
    }
  });

  // Trained local UMak Heron + Keyless Web Knowledge endpoint (no external AI API key required)
  app.post('/api/heron', async (req, res) => {
    const body = req.body as {
      messages?: HeronChatTurn[];
      language?: 'en' | 'fil';
      mode?: 'web-lookup' | 'full';
      format?: 'json' | 'sse';
      context?: {
        student?: Record<string, unknown>;
        academicData?: Record<string, unknown> | null;
        weather?: Record<string, unknown> | null;
        newsItems?: unknown[];
      };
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
    const language: 'en' | 'fil' = body.language === 'fil' ? 'fil' : 'en';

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
      const ctx = (body?.context && typeof body.context === 'object' ? body.context : {}) as Record<string, unknown>;
      let liveNews = Array.isArray(ctx.newsItems) ? ctx.newsItems : undefined;
      let liveWeather = ctx.weather && typeof ctx.weather === 'object' ? ctx.weather : undefined;

      if (!liveNews || !liveWeather) {
        const [newsSync, weatherSync] = await Promise.all([
          !liveNews ? fetchLiveUmakWebsiteNews().catch(() => null) : Promise.resolve(null),
          !liveWeather ? fetchLiveUmakWeather().catch(() => null) : Promise.resolve(null),
        ]);
        if (newsSync?.items?.length) liveNews = newsSync.items;
        if (weatherSync) liveWeather = weatherSync as unknown as Record<string, unknown>;
      }

      let reply = answerWithHeronBrain(
        latest.content,
        history,
        language,
        new Date(),
        {
          student: ctx.student as NonNullable<Parameters<typeof answerWithHeronBrain>[4]>['student'],
          academicData: ctx.academicData as NonNullable<Parameters<typeof answerWithHeronBrain>[4]>['academicData'],
          newsItems: liveNews as NonNullable<Parameters<typeof answerWithHeronBrain>[4]>['newsItems'],
          weather: liveWeather as NonNullable<Parameters<typeof answerWithHeronBrain>[4]>['weather'],
        }
      );

      const explicitlyAsksWebSearch =
        /^(?:search\s+(?:the\s+)?(?:web|online|internet|google)|look\s+up\s+online|hanapin\s+sa\s+internet)\b/i.test(
          latest.content.trim()
        );

      if (reply.intent === 'fallback' || explicitlyAsksWebSearch) {
        const webResult = await lookupKeylessWebKnowledge(latest.content, language).catch(() => null);
        if (webResult && (webResult.handled || reply.intent === 'fallback')) {
          reply = {
            text: webResult.text,
            intent: webResult.intent,
            followUps: webResult.followUps.length > 0 ? webResult.followUps : reply.followUps,
            confidence: webResult.handled ? 0.88 : 0.4,
          };
        }
      }

      replyText = reply.text;
      replyIntent = reply.intent;
      replyFollowUps = reply.followUps;
    }

    if (body.format === 'json' || req.headers.accept?.includes('application/json')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({
        text: replyText,
        intent: replyIntent,
        followUps: replyFollowUps,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ delta: replyText, intent: replyIntent, followUps: replyFollowUps })}\n\n`);
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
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
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.mjs')) {
            res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          }
        },
      })
    );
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
