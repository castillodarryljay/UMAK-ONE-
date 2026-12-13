import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  normalizeExtractedBackDetails,
  normalizeExtractedFrontDetails,
  parseGeminiJsonText,
  type ExtractedBackIdDetails,
  type ExtractedFrontIdDetails,
} from './umakIdPreset';

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_BYTES = 5 * 1024 * 1024;

export interface ParsedDataUrl {
  mimeType: string;
  data: string;
}

export function parseImageDataUrl(dataUrl: string): ParsedDataUrl | null {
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

export type ServerIdExtractResult =
  | { ok: true; status: 200; side: 'front'; extracted: ExtractedFrontIdDetails }
  | { ok: true; status: 200; side: 'back'; extracted: ExtractedBackIdDetails }
  | { ok: false; status: 400 | 502 | 503; error: string };

/**
 * Shared server-side UMak Student ID extractor used by BOTH Express (`server.ts`)
 * and Vercel Serverless Functions (`api/id-extract.ts`). Never stores images.
 */
export async function extractUmakIdWithGemini(
  imageDataUrl: unknown,
  rawSide: unknown
): Promise<ServerIdExtractResult> {
  if (typeof imageDataUrl !== 'string') {
    return { ok: false, status: 400, error: 'Please provide a valid School ID image.' };
  }

  const parsed = parseImageDataUrl(imageDataUrl);
  if (!parsed) {
    return {
      ok: false,
      status: 400,
      error: 'Unsupported or oversized image format. Use JPG, PNG, or WebP.',
    };
  }

  const side = rawSide === 'back' ? 'back' : 'front';
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error: 'Cloud OCR service is unavailable — switching to on-device ID reader.',
    };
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
                'Read this University of Makati (UMak) Student ID card (front side) and transcribe EVERY printed field VERBATIM in its EXACT printed format. ' +
                'Return strictly JSON matching the schema. ' +
                '1) collegeAcronym: Read the EXACT large white acronym on the gray/slate horizontal band on the left side (for example: CCIS has 4 letters C-C-I-S — NEVER shorten CCIS to CCS! Other official acronyms include CBFS, COAHS, CAL, IOA, CTHM, CGPP, CHK, CON, ION, CITE, CLAS, COE, HSU, SCOPE, SOL). Copy the exact letters printed. ' +
                '2) studentNumber: Read the EXACT alphanumeric ID printed directly beneath the 1x1 photo box (e.g. A12549628 or K12345678). ' +
                '3) fullName: Read the EXACT full student name printed in bold navy letters above the degree program, including middle initial and period if printed (e.g. DARRYL JAY T. CASTILLO). Join the two lines with a single space, in UPPERCASE. ' +
                '4) program: Read the EXACT complete degree program printed below the student name verbatim (e.g. BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY). NEVER abbreviate "BACHELOR OF SCIENCE IN" to "BS". ' +
                '5) photoBox: Return normalized coordinates (0.0 to 1.0 relative to the full input image width and height) strictly INSIDE the dark rectangular border of the 1x1 student headshot photo. ' +
                'CRITICAL for photoBox: include the FULL top of the student head/hair plus the white margin above the hair, and STOP strictly at the bottom black border of the photo box ABOVE the printed student number (NEVER include the student number text below the photo box!). ' +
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
      return { ok: true, status: 200, side: 'front', extracted };
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          imagePart,
          {
            text:
              'Read the back of this University of Makati (UMak) Student ID card and transcribe the IN CASE OF EMERGENCY contact fields verbatim: ' +
              'emergencyName (exact name after NAME:), emergencyAddress (exact address after ADDRESS:), and emergencyContact (exact phone number after CONTACT NO:). ' +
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
    return { ok: true, status: 200, side: 'back', extracted };
  } catch (err) {
    console.error('UMak ID extraction error:', err);
    return {
      ok: false,
      status: 502,
      error: 'Cloud ID reader timed out — switching to on-device ID reader.',
    };
  }
}
