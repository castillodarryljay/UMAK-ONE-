import { CAMPUS_INFO } from '../data/campus';
import { stripHtmlToPlainText } from './umakLiveSync';

export interface WebKnowledgeSource {
  label: string;
  url: string;
}

export interface WebKnowledgeResult {
  handled: boolean;
  text: string;
  intent: string;
  followUps: string[];
  sources: WebKnowledgeSource[];
}

export interface MathOrUnitResult {
  text: string;
  intent: string;
  followUps: string[];
  confidence: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;
const webLookupCache = new Map<string, { expiresAt: number; result: WebKnowledgeResult }>();

const SAFE_USER_AGENT = 'UMakOneCompanion/1.0 (+https://umak.edu.ph)';

const UMAK_ANCHOR_REGEX =
  /\b(umak|makati|heron|herons|olea|olrog|olcmat|olfp|oltra|olca|tbl|hpsb|ab1|ab2|ab3|cor|gwa|nstp|ojt|clp|ccis|cbfs|coahs|cos|cet|cgpp|chk|cthm|cite|cal|ccaps|hsu|sol|ioa|iad|ion|iop|iihs|itest|isdnb|idem|scantopay|registrar|cashier|makatizen|west\s*rembo)\b/i;

/**
 * Validates that an external source URL is strictly public HTTPS with no private/loopback hostnames.
 */
export function isSafePublicSourceUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 600) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^127\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return host.includes('.');
  } catch {
    return false;
  }
}

/**
 * Sanitizes untrusted external text snippets so HTML, control chars, or Markdown link
 * syntax from third-party APIs can never inject broken or spoofed UI buttons.
 */
export function sanitizeExternalSnippet(raw: string | null | undefined, maxLen = 460): string {
  const plain = stripHtmlToPlainText(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*[\]]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!plain) return '';
  if (plain.length <= maxLen) return plain;
  const clipped = plain.slice(0, maxLen - 1);
  const lastSentenceEnd = Math.max(clipped.lastIndexOf('. '), clipped.lastIndexOf('! '), clipped.lastIndexOf('? '));
  if (lastSentenceEnd > maxLen * 0.55) {
    return clipped.slice(0, lastSentenceEnd + 1).trim();
  }
  const lastSpace = clipped.lastIndexOf(' ');
  return `${(lastSpace > 40 ? clipped.slice(0, lastSpace) : clipped).trim()}…`;
}

/**
 * Builds a clean Google Search URL for optional one-tap follow-up inside Ask Heron.
 */
export function buildGoogleSearchUrl(query: string): string {
  const clean = query.trim().slice(0, 220);
  return `https://www.google.com/search?q=${encodeURIComponent(clean)}`;
}

// ============================================================================
// SAFE ARITHMETIC & UNIT CONVERTER (Zero eval / Function, 100% offline-capable)
// ============================================================================

type MathToken =
  | { type: 'num'; value: number }
  | { type: 'op'; value: string }
  | { type: 'func'; value: string }
  | { type: 'paren'; value: '(' | ')' };

function tokenizeArithmetic(expr: string): MathToken[] | null {
  const tokens: MathToken[] = [];
  let i = 0;
  const s = expr.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!s || s.length > 140) return null;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(s[i + 1] ?? ''))) {
      let numStr = '';
      while (i < s.length && /[\d.]/.test(s[i])) {
        numStr += s[i++];
      }
      const num = Number(numStr);
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z]/.test(s[i])) {
        ident += s[i++].toLowerCase();
      }
      if (ident === 'pi') {
        tokens.push({ type: 'num', value: Math.PI });
      } else if (ident === 'e') {
        tokens.push({ type: 'num', value: Math.E });
      } else if (['sqrt', 'abs', 'round', 'floor', 'ceil'].includes(ident)) {
        tokens.push({ type: 'func', value: ident });
      } else {
        return null;
      }
      continue;
    }
    return null;
  }

  return tokens.length > 0 ? tokens : null;
}

function evaluateArithmeticExpression(expr: string): number | null {
  const tokens = tokenizeArithmetic(expr);
  if (!tokens) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (peek()?.type === 'op' && (peek()?.value === '+' || peek()?.value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number | null => {
    let left = parsePower();
    if (left === null) return null;
    while (
      peek()?.type === 'op' &&
      (peek()?.value === '*' || peek()?.value === '/' || peek()?.value === '%')
    ) {
      const op = consume().value;
      const right = parsePower();
      if (right === null) return null;
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) return null;
        left /= right;
      } else {
        if (right === 0) return null;
        left %= right;
      }
    }
    return left;
  };

  const parsePower = (): number | null => {
    const base = parseUnary();
    if (base === null) return null;
    if (peek()?.type === 'op' && peek()?.value === '^') {
      consume();
      const exp = parsePower();
      if (exp === null) return null;
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number | null => {
    const tok = peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      if (val === null) return null;
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number | null => {
    const tok = peek();
    if (!tok) return null;
    if (tok.type === 'num') {
      consume();
      // Support trailing % when standalone like "50%"? Keep simple: handled outside if needed.
      return tok.value;
    }
    if (tok.type === 'func') {
      consume();
      if (peek()?.type !== 'paren' || peek()?.value !== '(') return null;
      consume();
      const arg = parseExpr();
      if (arg === null) return null;
      if (peek()?.type !== 'paren' || peek()?.value !== ')') return null;
      consume();
      if (tok.value === 'sqrt') return arg < 0 ? null : Math.sqrt(arg);
      if (tok.value === 'abs') return Math.abs(arg);
      if (tok.value === 'round') return Math.round(arg);
      if (tok.value === 'floor') return Math.floor(arg);
      if (tok.value === 'ceil') return Math.ceil(arg);
      return null;
    }
    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const inner = parseExpr();
      if (inner === null) return null;
      if (peek()?.type !== 'paren' || peek()?.value !== ')') return null;
      consume();
      return inner;
    }
    return null;
  };

  const result = parseExpr();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

function formatComputedNumber(val: number): string {
  if (Number.isInteger(val)) return val.toLocaleString('en-US');
  const rounded = Math.round(val * 1000000) / 1000000;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

interface UnitSpec {
  group: 'length' | 'mass' | 'data' | 'time';
  factorToBase: number;
  label: string;
}

const UNIT_SPECS: Record<string, UnitSpec> = {
  mm: { group: 'length', factorToBase: 0.001, label: 'mm' },
  millimeter: { group: 'length', factorToBase: 0.001, label: 'mm' },
  millimeters: { group: 'length', factorToBase: 0.001, label: 'mm' },
  cm: { group: 'length', factorToBase: 0.01, label: 'cm' },
  centimeter: { group: 'length', factorToBase: 0.01, label: 'cm' },
  centimeters: { group: 'length', factorToBase: 0.01, label: 'cm' },
  m: { group: 'length', factorToBase: 1, label: 'm' },
  meter: { group: 'length', factorToBase: 1, label: 'm' },
  meters: { group: 'length', factorToBase: 1, label: 'm' },
  km: { group: 'length', factorToBase: 1000, label: 'km' },
  kilometer: { group: 'length', factorToBase: 1000, label: 'km' },
  kilometers: { group: 'length', factorToBase: 1000, label: 'km' },
  in: { group: 'length', factorToBase: 0.0254, label: 'in' },
  inch: { group: 'length', factorToBase: 0.0254, label: 'in' },
  inches: { group: 'length', factorToBase: 0.0254, label: 'in' },
  ft: { group: 'length', factorToBase: 0.3048, label: 'ft' },
  foot: { group: 'length', factorToBase: 0.3048, label: 'ft' },
  feet: { group: 'length', factorToBase: 0.3048, label: 'ft' },
  mi: { group: 'length', factorToBase: 1609.344, label: 'miles' },
  mile: { group: 'length', factorToBase: 1609.344, label: 'miles' },
  miles: { group: 'length', factorToBase: 1609.344, label: 'miles' },

  mg: { group: 'mass', factorToBase: 0.001, label: 'mg' },
  g: { group: 'mass', factorToBase: 1, label: 'g' },
  gram: { group: 'mass', factorToBase: 1, label: 'g' },
  grams: { group: 'mass', factorToBase: 1, label: 'g' },
  kg: { group: 'mass', factorToBase: 1000, label: 'kg' },
  kilogram: { group: 'mass', factorToBase: 1000, label: 'kg' },
  kilograms: { group: 'mass', factorToBase: 1000, label: 'kg' },
  lb: { group: 'mass', factorToBase: 453.59237, label: 'lbs' },
  lbs: { group: 'mass', factorToBase: 453.59237, label: 'lbs' },
  pound: { group: 'mass', factorToBase: 453.59237, label: 'lbs' },
  pounds: { group: 'mass', factorToBase: 453.59237, label: 'lbs' },
  oz: { group: 'mass', factorToBase: 28.349523125, label: 'oz' },

  kb: { group: 'data', factorToBase: 1024, label: 'KB' },
  mb: { group: 'data', factorToBase: 1024 ** 2, label: 'MB' },
  gb: { group: 'data', factorToBase: 1024 ** 3, label: 'GB' },
  tb: { group: 'data', factorToBase: 1024 ** 4, label: 'TB' },

  sec: { group: 'time', factorToBase: 1, label: 'sec' },
  secs: { group: 'time', factorToBase: 1, label: 'sec' },
  second: { group: 'time', factorToBase: 1, label: 'sec' },
  seconds: { group: 'time', factorToBase: 1, label: 'sec' },
  min: { group: 'time', factorToBase: 60, label: 'min' },
  mins: { group: 'time', factorToBase: 60, label: 'min' },
  minute: { group: 'time', factorToBase: 60, label: 'min' },
  minutes: { group: 'time', factorToBase: 60, label: 'min' },
  hr: { group: 'time', factorToBase: 3600, label: 'hr' },
  hrs: { group: 'time', factorToBase: 3600, label: 'hr' },
  hour: { group: 'time', factorToBase: 3600, label: 'hr' },
  hours: { group: 'time', factorToBase: 3600, label: 'hr' },
};

function normalizeTempUnit(raw: string): 'c' | 'f' | 'k' | null {
  const s = raw.toLowerCase().replace(/^°/, '');
  if (s === 'c' || s === 'celsius' || s === 'centigrade') return 'c';
  if (s === 'f' || s === 'fahrenheit') return 'f';
  if (s === 'k' || s === 'kelvin') return 'k';
  return null;
}

/**
 * Deterministic safe math & unit conversion solver (works 100% offline & online).
 * Never interferes with GWA calculations or UMak queries.
 */
export function trySolveMathOrUnitQuery(
  rawQuery: string,
  isFil: boolean
): MathOrUnitResult | null {
  const trimmed = rawQuery.trim();
  const lower = trimmed.toLowerCase();

  if (/\b(gwa|grade|units?|umak|room|hpsb|b[1-3]|ab[1-3]|form|qf|scantopay)\b/i.test(lower)) {
    return null;
  }

  // 1. Percentage of a number: "25% of 4800" or "ano ang 15% ng 2000"
  const pctMatch = trimmed.match(
    /(?:what\s+is|calculate|compute|solve|ano\s+ang|magkano\s+ang)?\s*(-?\d+(?:,\d{3})*(?:\.\d+)?)\s*%\s+(?:of|ng)\s+(-?\d+(?:,\d{3})*(?:\.\d+)?)\s*\??$/i
  );
  if (pctMatch) {
    const pct = Number(pctMatch[1].replace(/,/g, ''));
    const base = Number(pctMatch[2].replace(/,/g, ''));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      const value = (pct / 100) * base;
      return {
        text: isFil
          ? `**Resulta ng Kwenta:**\n- \`${pct}% ng ${formatComputedNumber(base)}\` = **\`${formatComputedNumber(value)}\`**`
          : `**Math Result:**\n- \`${pct}% of ${formatComputedNumber(base)}\` = **\`${formatComputedNumber(value)}\`**`,
        intent: 'tool:math-percent',
        followUps: ['Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)'],
        confidence: 0.99,
      };
    }
  }

  // 2. Unit / temperature conversion: "10 km to miles", "convert 38 C to F"
  const convMatch = trimmed.match(
    /(?:convert\s+|what\s+is\s+|how\s+many\s+)?(-?\d+(?:,\d{3})*(?:\.\d+)?)\s*°?\s*([a-zA-Z]+)\s+(?:to|in|into|sa)\s+°?\s*([a-zA-Z]+)\s*\??$/i
  );
  if (convMatch) {
    const num = Number(convMatch[1].replace(/,/g, ''));
    const fromRaw = convMatch[2].toLowerCase();
    const toRaw = convMatch[3].toLowerCase();

    if (Number.isFinite(num)) {
      const tFrom = normalizeTempUnit(fromRaw);
      const tTo = normalizeTempUnit(toRaw);
      if (tFrom && tTo) {
        const celsius =
          tFrom === 'c' ? num : tFrom === 'f' ? ((num - 32) * 5) / 9 : num - 273.15;
        const converted =
          tTo === 'c' ? celsius : tTo === 'f' ? (celsius * 9) / 5 + 32 : celsius + 273.15;
        const unitLabel = (u: 'c' | 'f' | 'k') => (u === 'c' ? '°C' : u === 'f' ? '°F' : 'K');
        return {
          text: `**Unit Conversion:**\n- \`${formatComputedNumber(num)} ${unitLabel(tFrom)}\` = **\`${formatComputedNumber(converted)} ${unitLabel(tTo)}\`**`,
          intent: 'tool:unit-conversion',
          followUps: ['What is the weather in UMak today?'],
          confidence: 0.99,
        };
      }

      const specFrom = UNIT_SPECS[fromRaw];
      const specTo = UNIT_SPECS[toRaw];
      if (specFrom && specTo && specFrom.group === specTo.group) {
        const converted = (num * specFrom.factorToBase) / specTo.factorToBase;
        return {
          text: `**Unit Conversion:**\n- \`${formatComputedNumber(num)} ${specFrom.label}\` = **\`${formatComputedNumber(converted)} ${specTo.label}\`**`,
          intent: 'tool:unit-conversion',
          followUps: ['What can Heron do?'],
          confidence: 0.99,
        };
      }
    }
  }

  // 3. Arithmetic expression: "what is (24 + 16) * 3 / 5?" or "sqrt(144)" or "2^10"
  const exprCandidate = trimmed
    .replace(/^(?:what\s+is|calculate|compute|solve|eval|evaluate|ano\s+ang)\s+/i, '')
    .replace(/[?=]+$/g, '')
    .trim();

  const hasMathOperator = /[+\-*/^%]|\b(?:sqrt|abs|round|floor|ceil)\s*\(/i.test(exprCandidate);
  if (hasMathOperator && /^[\d\s.,+\-*/^()%×÷a-zA-Z]+$/.test(exprCandidate)) {
    const result = evaluateArithmeticExpression(exprCandidate);
    if (result !== null) {
      return {
        text: isFil
          ? `**Resulta ng Kwenta:**\n- \`${exprCandidate}\` = **\`${formatComputedNumber(result)}\`**`
          : `**Math Result:**\n- \`${exprCandidate}\` = **\`${formatComputedNumber(result)}\`**`,
        intent: 'tool:math-calculator',
        followUps: ['Compute my GWA: 1.25 (3), 1.5 (3), 1.75 (3)'],
        confidence: 0.99,
      };
    }
  }

  return null;
}

/**
 * Identifies general factual/definition/encyclopedic/search questions that have NO UMak anchors,
 * so static campus entities don't accidentally hijack queries like "What is photosynthesis?"
 * or "Define epistemology".
 */
export function isExplicitGeneralWebQuery(rawQuery: string): boolean {
  const lower = rawQuery.trim().toLowerCase();
  if (!lower) return false;

  if (
    /^(?:search\s+(?:the\s+)?(?:web|online|internet|google)|look\s+up\s+online|google\s+)/i.test(
      lower
    )
  ) {
    return true;
  }

  if (UMAK_ANCHOR_REGEX.test(lower)) return false;

  const hasGeneralFactualStarter =
    /^(?:define|definition\s+of|meaning\s+of|what\s+does\s+.+\s+mean|synonyms?\s+of|antonyms?\s+of|who\s+(?:is|was|are|were|invented|discovered|founded|wrote)|what\s+(?:is|was|are)\s+(?:a|an|the)?\s*[a-z0-9\s'-]+|explain\s+|how\s+(?:does|do|did)\s+|why\s+(?:is|are|do|does|did)\s+|ano\s+(?:ang\s+)?ibig\s+sabihin\s+ng|sino\s+(?:si|ang)\s+)/i.test(
      lower
    );

  if (!hasGeneralFactualStarter) return false;

  // Exclude queries clearly asking about campus services, programs, policies, or personal classes
  if (
    /\b(college|colleges|institute|school|department|office|offices|portal|portals|form|forms|admission|admissions|tuition|scholarship|uniform|id|enroll|enlist|grade|grades|subject|subjects|course|courses|prof|professor|teacher|room|building|campus|schedule|deadline|absen|absence|exam|midterm|final|shifting|clearance|graduation|honors|cum\s+laude|commute|parking|canteen|weather|typhoon|bagyo|suspension)\b/i.test(
      lower
    )
  ) {
    return false;
  }

  return true;
}

/**
 * Strips conversational question prefixes to produce a crisp search topic for Wikipedia / DDG / UMak WP.
 */
export function extractSearchTopic(rawQuery: string): string {
  return rawQuery
    .trim()
    .slice(0, 220)
    .replace(/^(?:please\s+|can\s+you\s+|could\s+you\s+|paki\s+)+/i, '')
    .replace(
      /^(?:search\s+(?:the\s+)?(?:web|online|internet|google)\s+(?:for\s+)?|look\s+up\s+(?:online\s+)?(?:for\s+)?|tell\s+me\s+(?:about\s+)?|explain\s+|define\s+|definition\s+of\s+|meaning\s+of\s+)/i,
      ''
    )
    .replace(
      /^(?:what\s+is\s+(?:the\s+meaning\s+of\s+|a\s+|an\s+|the\s+)?|what\s+are\s+(?:the\s+)?|what\s+was\s+(?:the\s+)?|who\s+(?:is|was|are|were)\s+(?:the\s+)?|ano\s+ang\s+(?:ibig\s+sabihin\s+ng\s+)?|sino\s+(?:si|ang)\s+)/i,
      ''
    )
    .replace(/[?!.]+$/g, '')
    .trim();
}

function extractDictionaryTargetWord(rawQuery: string): string | null {
  const lower = rawQuery.trim().toLowerCase();
  const match = lower.match(
    /^(?:define|definition\s+of|meaning\s+of|ano\s+(?:ang\s+)?ibig\s+sabihin\s+ng|what\s+is\s+the\s+meaning\s+of)\s+["']?([a-z][a-z-]{1,30})["']?\s*\??$/i
  );
  if (match) return match[1].toLowerCase();
  const meanMatch = lower.match(/^what\s+does\s+["']?([a-z][a-z-]{1,30})["']?\s+mean\s*\??$/i);
  if (meanMatch) return meanMatch[1].toLowerCase();
  return null;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 4500,
  clientSideOnly = false
): Promise<T | null> {
  if (!isSafePublicSourceUrl(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const isBrowserRuntime = clientSideOnly || typeof window !== 'undefined';
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: isBrowserRuntime
        ? { Accept: 'application/json' }
        : {
            Accept: 'application/json',
            'User-Agent': SAFE_USER_AGENT,
          },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface UmakWpSearchHit {
  title?: string;
  url?: string;
  subtype?: string;
}

async function searchUmakWebsiteLive(
  topic: string,
  clientSideOnly = false
): Promise<Array<{ title: string; url: string }>> {
  if (!topic || topic.length < 2) return [];
  const url = `https://www.umak.edu.ph/wp-json/wp/v2/search?search=${encodeURIComponent(
    topic
  )}&per_page=4`;
  const data = await fetchJsonWithTimeout<UmakWpSearchHit[]>(url, 4000, clientSideOnly);
  if (!Array.isArray(data)) return [];
  return data
    .map((item) => ({
      title: sanitizeExternalSnippet(item.title, 140),
      url: typeof item.url === 'string' ? item.url.trim() : '',
    }))
    .filter(
      (x) =>
        x.title.length > 0 &&
        isSafePublicSourceUrl(x.url) &&
        /^https:\/\/(?:www\.)?umak\.edu\.ph\//i.test(x.url)
    );
}

interface DictionaryApiEntry {
  word?: string;
  phonetic?: string;
  meanings?: Array<{
    partOfSpeech?: string;
    definitions?: Array<{
      definition?: string;
      example?: string;
      synonyms?: string[];
    }>;
    synonyms?: string[];
  }>;
  sourceUrls?: string[];
}

async function lookupDictionaryWord(
  word: string,
  clientSideOnly = false
): Promise<{
  word: string;
  phonetic: string;
  entries: Array<{ partOfSpeech: string; definition: string; example?: string }>;
  synonyms: string[];
  sourceUrl: string;
} | null> {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  const data = await fetchJsonWithTimeout<DictionaryApiEntry[]>(url, 4000, clientSideOnly);
  if (!Array.isArray(data) || data.length === 0) return null;

  const first = data[0];
  const entries: Array<{ partOfSpeech: string; definition: string; example?: string }> = [];
  const synSet = new Set<string>();

  for (const m of first.meanings ?? []) {
    const pos = sanitizeExternalSnippet(m.partOfSpeech, 32) || 'term';
    for (const s of m.synonyms ?? []) {
      const cleanSyn = sanitizeExternalSnippet(s, 32);
      if (cleanSyn) synSet.add(cleanSyn);
    }
    for (const d of (m.definitions ?? []).slice(0, 2)) {
      const def = sanitizeExternalSnippet(d.definition, 240);
      if (def && entries.length < 3) {
        const ex = sanitizeExternalSnippet(d.example, 160);
        entries.push({
          partOfSpeech: pos,
          definition: def,
          example: ex || undefined,
        });
      }
    }
  }

  if (entries.length === 0) return null;
  const candidateUrl = first.sourceUrls?.find((u) => isSafePublicSourceUrl(u));
  return {
    word: sanitizeExternalSnippet(first.word, 40) || word,
    phonetic: sanitizeExternalSnippet(first.phonetic, 40),
    entries,
    synonyms: Array.from(synSet).slice(0, 5),
    sourceUrl: candidateUrl ?? `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`,
  };
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{ title?: string; snippet?: string }>;
    pages?: Record<
      string,
      {
        title?: string;
        index?: number;
        extract?: string;
        description?: string;
        canonicalurl?: string;
        fullurl?: string;
      }
    >;
  };
}

interface WikiRestSummary {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  content_urls?: {
    desktop?: { page?: string };
  };
}

async function lookupWikipediaInLang(
  topic: string,
  wikiLang: 'en' | 'tl',
  clientSideOnly = false
): Promise<{
  title: string;
  description: string;
  extract: string;
  url: string;
} | null> {
  // Fast 1-round-trip Wikimedia generator=search (CORS-open via origin=*)
  const generatorUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    topic
  )}&gsrlimit=4&prop=extracts|info|description&exintro=1&explaintext=1&exsentences=4&inprop=url&redirects=1&format=json&origin=*`;
  const genData = await fetchJsonWithTimeout<WikiSearchResponse>(generatorUrl, 4500, clientSideOnly);
  const pages = Object.values(genData?.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99)
  );

  for (const page of pages) {
    const title = sanitizeExternalSnippet(page.title, 120);
    const description = sanitizeExternalSnippet(page.description, 120);
    const extract = sanitizeExternalSnippet(page.extract, 480);
    if (!title || !extract) continue;
    const isDisambig =
      /disambiguation|topics referred to by the same term/i.test(description) ||
      /may refer to:/i.test(extract);
    if (isDisambig && pages.length > 1) continue;

    const rawUrl = page.canonicalurl || page.fullurl;
    const safeUrl =
      rawUrl && isSafePublicSourceUrl(rawUrl)
        ? rawUrl
        : `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;

    return {
      title,
      description,
      extract,
      url: safeUrl,
    };
  }

  // Fallback to search + REST summary if generator=search didn't yield an extract
  const searchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    topic
  )}&srlimit=3&utf8=1&format=json&origin=*`;
  const searchData = await fetchJsonWithTimeout<WikiSearchResponse>(searchUrl, 4500, clientSideOnly);
  const hits = searchData?.query?.search ?? [];
  if (hits.length === 0) return null;

  for (const hit of hits.slice(0, 2)) {
    const title = hit.title?.trim();
    if (!title) continue;
    const summaryUrl = `https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/\s+/g, '_')
    )}`;
    const summary = await fetchJsonWithTimeout<WikiRestSummary>(summaryUrl, 4000, clientSideOnly);
    if (!summary) continue;
    if (summary.type === 'disambiguation' && hits.length > 1) continue;

    const cleanExtract = sanitizeExternalSnippet(summary.extract, 480);
    if (!cleanExtract) continue;

    const pageUrl = summary.content_urls?.desktop?.page;
    const safeUrl =
      pageUrl && isSafePublicSourceUrl(pageUrl)
        ? pageUrl
        : `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`;

    return {
      title: sanitizeExternalSnippet(summary.title || title, 120),
      description: sanitizeExternalSnippet(summary.description, 120),
      extract: cleanExtract,
      url: safeUrl,
    };
  }

  const topSnippet = sanitizeExternalSnippet(hits[0]?.snippet, 300);
  const topTitle = sanitizeExternalSnippet(hits[0]?.title, 120);
  if (topTitle && topSnippet) {
    return {
      title: topTitle,
      description: '',
      extract: topSnippet,
      url: `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(topTitle.replace(/\s+/g, '_'))}`,
    };
  }

  return null;
}

interface DuckDuckGoInstantResponse {
  Heading?: string;
  AbstractText?: string;
  AbstractSource?: string;
  AbstractURL?: string;
  Answer?: string;
  Definition?: string;
  RelatedTopics?: Array<{
    Text?: string;
    FirstURL?: string;
  }>;
}

async function lookupDuckDuckGoInstant(topic: string): Promise<{
  heading: string;
  summary: string;
  sourceLabel: string;
  url: string;
} | null> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
    topic
  )}&format=json&no_html=1&skip_disambig=1`;
  const data = await fetchJsonWithTimeout<DuckDuckGoInstantResponse>(url, 4000);
  if (!data) return null;

  const answer = sanitizeExternalSnippet(data.Answer, 320);
  const abstractText = sanitizeExternalSnippet(data.AbstractText, 440);
  const defText = sanitizeExternalSnippet(data.Definition, 320);
  const related = (data.RelatedTopics ?? [])
    .filter((rt) => typeof rt.Text === 'string' && rt.Text.trim().length > 15)
    .slice(0, 2);

  const summary = answer || abstractText || defText || sanitizeExternalSnippet(related[0]?.Text, 320);
  if (!summary) return null;

  const candidateUrl =
    (data.AbstractURL && isSafePublicSourceUrl(data.AbstractURL) && data.AbstractURL) ||
    (related[0]?.FirstURL && isSafePublicSourceUrl(related[0].FirstURL) && related[0].FirstURL) ||
    `https://duckduckgo.com/?q=${encodeURIComponent(topic)}`;

  return {
    heading: sanitizeExternalSnippet(data.Heading, 120) || topic,
    summary,
    sourceLabel: sanitizeExternalSnippet(data.AbstractSource, 40) || 'Web Instant Answer',
    url: candidateUrl,
  };
}

/**
 * Queries keyless, public web knowledge sources (umak.edu.ph WP Search, Dictionary API,
 * Wikipedia REST + Search, DuckDuckGo Instant Answer, and safe local math/units) so Ask Heron
 * can answer general online questions cleanly with zero API keys or rate-limit keys.
 */
export async function lookupKeylessWebKnowledge(
  rawQuery: string,
  language: 'en' | 'fil' = 'en',
  options?: { clientSideOnly?: boolean }
): Promise<WebKnowledgeResult> {
  const cleaned = rawQuery.trim().slice(0, 300);
  const isFil = language === 'fil';
  const clientSideOnly = Boolean(options?.clientSideOnly);

  if (!cleaned) {
    return {
      handled: false,
      text: '',
      intent: 'web:empty',
      followUps: [],
      sources: [],
    };
  }

  // 0. Deterministic Math / Unit Solver
  const mathReply = trySolveMathOrUnitQuery(cleaned, isFil);
  if (mathReply) {
    return {
      handled: true,
      text: mathReply.text,
      intent: mathReply.intent,
      followUps: mathReply.followUps,
      sources: [],
    };
  }

  const cacheKey = `${clientSideOnly ? 'client' : 'server'}::${language}::${cleaned.toLowerCase()}`;
  const cached = webLookupCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const topic = extractSearchTopic(cleaned) || cleaned;
  const dictWord = extractDictionaryTargetWord(cleaned);
  const isUmakMentioned = UMAK_ANCHOR_REGEX.test(cleaned);

  const [umakHits, dictResult, wikiResult, ddgResult] = await Promise.all([
    isUmakMentioned ? searchUmakWebsiteLive(topic, clientSideOnly) : Promise.resolve([]),
    dictWord ? lookupDictionaryWord(dictWord, clientSideOnly) : Promise.resolve(null),
    lookupWikipediaInLang(topic, 'en', clientSideOnly).then(async (enRes) => {
      if (enRes) return enRes;
      return isFil ? lookupWikipediaInLang(topic, 'tl', clientSideOnly) : null;
    }),
    clientSideOnly ? Promise.resolve(null) : lookupDuckDuckGoInstant(topic),
  ]);

  const sections: string[] = [];
  const sources: WebKnowledgeSource[] = [];

  if (umakHits.length > 0) {
    const umakBullets = umakHits
      .slice(0, 3)
      .map((hit) => `- [${hit.title}](${hit.url})`)
      .join('\n');
    sections.push(
      `**${isFil ? 'Live Results mula sa umak.edu.ph:' : 'Live UMak Website Results:'}**\n${umakBullets}`
    );
    sources.push({ label: 'umak.edu.ph', url: umakHits[0].url });
  }

  if (dictResult) {
    const phoneticBadge = dictResult.phonetic ? ` *(${dictResult.phonetic})*` : '';
    const defBullets = dictResult.entries
      .map(
        (e) =>
          `- **${e.partOfSpeech}:** ${e.definition}${e.example ? ` — *"${e.example}"*` : ''}`
      )
      .join('\n');
    const synLine =
      dictResult.synonyms.length > 0 ? `\n- **Synonyms:** ${dictResult.synonyms.join(', ')}` : '';
    sections.push(`**Definition — ${dictResult.word}**${phoneticBadge}\n${defBullets}${synLine}`);
    sources.push({ label: 'Dictionary Reference', url: dictResult.sourceUrl });
  }

  // Avoid duplicating Wikipedia and DuckDuckGo if DDG simply mirrors Wikipedia
  const ddgMirrorsWiki =
    wikiResult &&
    ddgResult &&
    (ddgResult.sourceLabel.toLowerCase().includes('wikipedia') ||
      ddgResult.url.toLowerCase().includes('wikipedia.org'));

  if (wikiResult) {
    const descBadge = wikiResult.description ? ` — *${wikiResult.description}*` : '';
    sections.push(`**${wikiResult.title}**${descBadge}\n${wikiResult.extract}`);
    sources.push({ label: `Wikipedia: ${wikiResult.title}`, url: wikiResult.url });
  }

  if (ddgResult && !ddgMirrorsWiki) {
    sections.push(
      `**${wikiResult ? 'Quick Answer' : ddgResult.heading}**\n${ddgResult.summary}`
    );
    if (!ddgResult.url.startsWith('https://duckduckgo.com/?q=')) {
      sources.push({ label: ddgResult.sourceLabel, url: ddgResult.url });
    }
  }

  if (sections.length === 0) {
    const googleUrl = buildGoogleSearchUrl(cleaned);
    const notFoundResult: WebKnowledgeResult = {
      handled: false,
      text: isFil
        ? `Sinubukan kong maghanap online para sa **"${sanitizeExternalSnippet(cleaned, 120)}"**, pero walang direktang instant summary na lumabas.\n- Buksan sa [Google Search](${googleUrl}) o tingnan ang [UMak Official Website](${CAMPUS_INFO.websiteUrl}).`
        : `I checked live web knowledge sources for **"${sanitizeExternalSnippet(cleaned, 120)}"**, but didn't find a direct summary.\n- Try [Search on Google](${googleUrl}) for full web results, or ask a UMak or subject question!`,
      intent: 'web:handoff',
      followUps: ['What can Heron do?', 'Show all downloadable UMak forms'],
      sources: [{ label: 'Search on Google', url: googleUrl }],
    };
    return notFoundResult;
  }

  const googleUrl = buildGoogleSearchUrl(cleaned);
  const sourceButtons = sources.map((s) => `[${s.label}](${s.url})`).join(' · ');
  const footerLine = `\n\n- **${isFil ? 'Pinagmulan' : 'Sources'}:** ${
    sourceButtons ? `${sourceButtons} · ` : ''
  }[Search Google for more](${googleUrl})`;

  const result: WebKnowledgeResult = {
    handled: true,
    text: `${sections.join('\n\n')}${footerLine}`,
    intent: 'web:live-lookup',
    followUps: isFil
      ? ['Anong mga kaya mong gawin?', 'Ipakita lahat ng enrolled subjects ko']
      : ['What can Heron do?', 'Show all my enrolled subjects'],
    sources,
  };

  if (webLookupCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = webLookupCache.keys().next().value;
    if (oldestKey) webLookupCache.delete(oldestKey);
  }
  webLookupCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    result,
  });

  return result;
}
