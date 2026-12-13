import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import express from 'express';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_NEWS_ITEMS } from './src/data/news';
import { answerWithHeronBrain, type HeronChatTurn } from './src/lib/heronBrain';
import {
  normalizeExtractedBackDetails,
  normalizeExtractedFrontDetails,
  parseGeminiJsonText,
} from './src/lib/umakIdPreset';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_BYTES = 5 * 1024 * 1024;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseImageDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const rawMime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(rawMime)) return null;
  const base64 = match[2];
  if (base64.length === 0 || base64.length > MAX_IMAGE_BASE64_BYTES * 1.4) return null;
  return { mimeType: rawMime, data: base64 };
}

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
    if (typeof body?.imageDataUrl !== 'string') {
      res.status(400).json({ error: 'Please provide a valid School ID image.' });
      return;
    }

    const parsed = parseImageDataUrl(body.imageDataUrl);
    if (!parsed) {
      res
        .status(400)
        .json({ error: 'Unsupported or oversized image format. Use JPG, PNG, or WebP.' });
      return;
    }

    const side = body.side === 'back' ? 'back' : 'front';
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Smart OCR service is unavailable right now. You can still enter or edit your UMak ID details below.',
      });
      return;
    }

    try {
      const imagePart = {
        inlineData: {
          mimeType: parsed.mimeType,
          data: parsed.data,
        },
      };

      if (side === 'front') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              imagePart,
              {
                text:
                  'Read this University of Makati (UMak) Student ID card (front side) and extract the exact printed student details. ' +
                  'Return strictly JSON matching the schema. ' +
                  'For collegeAcronym, read the large white acronym on the slate band (e.g. CCIS, CBFS, COAHS, CAL, IOA, CTHM, CHK, CON, HSU). ' +
                  'For studentNumber, read the alphanumeric ID below the student photo (e.g. A12549628 or K12345678). ' +
                  'For fullName, read the student full name in uppercase (e.g. DARRYL JAY T. CASTILLO). ' +
                  'For program, read the full degree program printed below the name (e.g. BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY). ' +
                  'For photoBox, return normalized coordinates (0.0 to 1.0 relative to the full input image width/height) tightly framing ONLY the square/portrait 1x1 student headshot photo box inside the ID card (exclude the outer card border). ' +
                  'Leave any unreadable string field empty.',
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                fullName: { type: Type.STRING },
                studentNumber: { type: Type.STRING },
                collegeAcronym: { type: Type.STRING },
                program: { type: Type.STRING },
                photoBox: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    width: { type: Type.NUMBER },
                    height: { type: Type.NUMBER },
                  },
                },
              },
            },
          },
        });

        const rawJson = parseGeminiJsonText(response.text);
        const extracted = normalizeExtractedFrontDetails(rawJson);
        res.json({ ok: true, side: 'front', extracted });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            imagePart,
            {
              text:
                'Read the back of this University of Makati (UMak) Student ID card and extract the IN CASE OF EMERGENCY contact fields: ' +
                'emergencyName (after NAME:), emergencyAddress (after ADDRESS:), and emergencyContact (phone number after CONTACT NO:). ' +
                'Leave any unreadable field empty.',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              emergencyName: { type: Type.STRING },
              emergencyAddress: { type: Type.STRING },
              emergencyContact: { type: Type.STRING },
            },
          },
        },
      });

      const rawJson = parseGeminiJsonText(response.text);
      const extracted = normalizeExtractedBackDetails(rawJson);
      res.json({ ok: true, side: 'back', extracted });
    } catch (err) {
      console.error('UMak ID extraction error:', err);
      res.status(502).json({
        error:
          'Could not read the ID text automatically. You can review or edit the fields manually below.',
      });
    }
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
