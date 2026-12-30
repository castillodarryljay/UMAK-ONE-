import { INITIAL_NEWS_ITEMS, type NewsCategory, type NewsItem } from '../data/news';

export type LiveSyncSourceKind = 'umak-wp' | 'umak-rss' | 'umak-live-index' | 'bundled-fallback';

export interface LiveUmakSyncResult {
  updatedAt: string;
  source: LiveSyncSourceKind;
  sourceLabel: string;
  liveCount: number;
  websiteStatus?: 'online' | 'maintenance' | 'degraded';
  items: NewsItem[];
}

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'umak.edu.ph',
  'www.umak.edu.ph',
  'news.google.com',
]);

const WP_POSTS_URL =
  'https://www.umak.edu.ph/wp-json/wp/v2/posts?per_page=18&_embed=wp:term';

const DIRECT_UMAK_RSS_FEEDS: Array<{ url: string; defaultCategory: Exclude<NewsCategory, 'All'>; label: string }> = [
  {
    url: 'https://www.umak.edu.ph/category/news/feed/',
    defaultCategory: 'Campus Life',
    label: 'UMak News',
  },
  {
    url: 'https://www.umak.edu.ph/category/press-release/feed/',
    defaultCategory: 'Announcements',
    label: 'UMak Press Release',
  },
  {
    url: 'https://www.umak.edu.ph/category/announcements/feed/',
    defaultCategory: 'Announcements',
    label: 'UMak Announcements',
  },
  {
    url: 'https://www.umak.edu.ph/category/admissions-advisories/feed/',
    defaultCategory: 'Admissions',
    label: 'Admissions Advisories',
  },
  {
    url: 'https://www.umak.edu.ph/feed/',
    defaultCategory: 'Campus Life',
    label: 'UMak Official Website',
  },
];

const LIVE_UMAK_INDEX_RSS_URL =
  'https://news.google.com/rss/search?q=site:www.umak.edu.ph&hl=en-PH&gl=PH&ceid=PH:en';

const LIVE_UMAK_COVERAGE_RSS_URL =
  'https://news.google.com/rss/search?q=%22University+of+Makati%22+when:180d&hl=en-PH&gl=PH&ceid=PH:en';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FORCE_COOLDOWN_MS = 25 * 1000; // 25s rate guard on manual force-refresh
let cachedResult: LiveUmakSyncResult | null = null;
let cachedAtMs = 0;

/**
 * Validates that an external link from a fetched feed is strictly http(s) on an
 * allowlisted UMak or verified index hostname — blocking javascript:/data:/SSRF hosts.
 */
export function isSafeUmakFeedUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_EXTERNAL_HOSTS.has(host)) return true;
    if (host.endsWith('.umak.edu.ph') && !host.startsWith('.')) return true;
    return false;
  } catch {
    return false;
  }
}

function safeFromCodePoint(code: number): string {
  if (!Number.isFinite(code)) return ' ';
  if (code === 9 || code === 10 || code === 13) return ' ';
  if (code < 32 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return ' ';
  try {
    return String.fromCodePoint(code);
  } catch {
    return ' ';
  }
}

function stripLoneSurrogates(text: string): string {
  return text
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g, '')
    .replace(/(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1')
    .replace(/\uFFFD/g, '');
}

/**
 * Safely strips HTML/XML markup and decodes common/numeric/hex entities into clean plain text.
 */
export function stripHtmlToPlainText(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
  const decoded = withoutCdata
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&#39;|&apos;/gi, "'")
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#8216;|&#8217;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => safeFromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => safeFromCodePoint(Number.parseInt(dec, 10)));
  return stripLoneSurrogates(decoded)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanUmakHeadline(rawTitle: string): string {
  const plain = stripHtmlToPlainText(rawTitle)
    .replace(/\s*[-–|]\s*University of Makati(?:\s*[-–|]\s*PH)?\s*$/i, '')
    .replace(/\s*[-–|]\s*UMak\s*$/i, '')
    .trim();
  return Array.from(plain).slice(0, 150).join('');
}

export function classifyUmakNewsCategory(
  title: string,
  summary: string,
  hint?: string
): Exclude<NewsCategory, 'All'> {
  const text = `${hint ?? ''} ${title} ${summary}`.toLowerCase();
  if (
    /\b(admission|admissions|olca|applicant|applicants|apply|freshmen|transferee|shs|hsu|pre-qualifiers|entrance exam|scholarship|grant|tuition|fee|enrollment|enlistment)\b/.test(
      text
    )
  ) {
    return 'Admissions';
  }
  if (
    /\b(registrar|olrog|olf|olfp|oltra|curriculum|faculty|semester|graduation|graduate program|ched|copc|academic|calendar|grades|tbl hub|library|exam|internship|higher education|conference|research congress|lept|top-?notcher|edcom)\b/.test(
      text
    )
  ) {
    return 'Academic';
  }
  if (
    /\b(advisory|announcement|memo|memorandum|schedule|suspension|holiday|notice|reminder|scan to pay|deadline|window|policy|guidelines|press release|pahayag|statement|demands release)\b/.test(
      text
    )
  ) {
    return 'Announcements';
  }
  return 'Campus Life';
}

export function formatNewsDateLabel(dateInput: string | number | Date): { label: string; ts: number } {
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date();
    return {
      label: now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      ts: 0,
    };
  }
  return {
    label: parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    ts: parsed.getTime(),
  };
}

function estimateReadTime(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.min(6, Math.ceil(words / 45)));
  return `${mins} min read`;
}

function makeStableId(prefix: string, seed: string): string {
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0;
  }
  return `${prefix}-${hash.toString(36)}`;
}

export interface ScoredNewsItem {
  item: NewsItem;
  ts: number;
}

export function truncateCleanly(text: string, maxLen = 240): string {
  const clean = stripLoneSurrogates(text.trim());
  const chars = Array.from(clean);
  if (chars.length <= maxLen) return clean;
  const sliced = chars.slice(0, maxLen).join('');
  const lastSpace = sliced.lastIndexOf(' ');
  const base = (lastSpace > sliced.length * 0.65 ? sliced.slice(0, lastSpace) : sliced)
    .replace(/[,;:\-–—]+$/, '')
    .trim();
  return `${stripLoneSurrogates(base)}…`;
}

/**
 * Parses official UMak WordPress REST API posts (`wp-json/wp/v2/posts`) into clean NewsItems.
 */
export function parseWordPressPostsToNews(rawJson: unknown): NewsItem[] {
  if (!Array.isArray(rawJson)) return [];
  const scored: ScoredNewsItem[] = [];

  for (const post of rawJson) {
    if (!post || typeof post !== 'object') continue;
    const p = post as {
      id?: number | string;
      date?: string;
      date_gmt?: string;
      link?: string;
      title?: { rendered?: string };
      excerpt?: { rendered?: string };
      _embedded?: { 'wp:term'?: Array<Array<{ name?: string }>> };
    };

    const url = typeof p.link === 'string' ? p.link.trim() : '';
    if (!isSafeUmakFeedUrl(url)) continue;

    const title = cleanUmakHeadline(p.title?.rendered ?? '');
    if (title.length < 4) continue;

    const termNames =
      p._embedded?.['wp:term']
        ?.flat()
        .map((t) => (typeof t?.name === 'string' ? t.name : ''))
        .filter(Boolean) ?? [];
    const termHint = termNames.join(' ');

    const rawSummary = stripHtmlToPlainText(p.excerpt?.rendered ?? '');
    const summary =
      rawSummary.length >= 15
        ? truncateCleanly(rawSummary, 240)
        : `Official update published on the University of Makati website (${title}).`;

    const { label: dateLabel, ts } = formatNewsDateLabel(p.date_gmt || p.date || '');
    const category = classifyUmakNewsCategory(title, summary, termHint);

    scored.push({
      ts,
      item: {
        id: `umak-wp-${String(p.id ?? makeStableId('wp', url))}`,
        title,
        summary,
        category,
        date: dateLabel,
        readTime: estimateReadTime(`${title} ${summary}`),
        sourceLabel: termNames[0] ? `UMak · ${stripHtmlToPlainText(termNames[0])}` : 'umak.edu.ph',
        url,
      },
    });
  }

  return finalizeLiveNewsList(scored);
}

function extractXmlTag(block: string, tag: string): string {
  const rx = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(rx);
  return match ? match[1].trim() : '';
}

function extractXmlAttr(block: string, tag: string, attr: string): string {
  const rx = new RegExp(`<${tag}[^>]*\\s${attr}=["']([^"']+)["'][^>]*>`, 'i');
  const match = block.match(rx);
  return match ? match[1].trim() : '';
}

const STATIC_DIRECTORY_TITLES = new Set([
  'student',
  'students',
  'campus map',
  'offices and centers',
  'contact us',
  'home',
  'about',
  'about us',
  'about university of makati',
  'university of makati',
  'umak organizational chart',
  'organizational chart',
  'administration',
  'colleges',
  'admission results',
  'vision and mission',
  'citizens charter',
  "citizen's charter",
  'privacy policy',
]);

function isStaticDirectoryTitle(title: string): boolean {
  const lower = title.toLowerCase().trim();
  if (STATIC_DIRECTORY_TITLES.has(lower)) return true;
  if (/^(college|institute|center|office|school)\s+of\s+[a-z\s,&-]+$/i.test(lower) && lower.length < 55) {
    return true;
  }
  return false;
}

export interface ParseRssOptions {
  defaultCategory?: Exclude<NewsCategory, 'All'>;
  defaultSourceLabel?: string;
  requireUmakSource?: boolean;
  requireUmakMention?: boolean;
  skipStaticDirectoryPages?: boolean;
}

/**
 * Parses standard RSS 2.0 XML into scored NewsItems preserving exact pubDate timestamps.
 */
export function parseRssXmlToScoredNews(
  xml: string,
  options: ParseRssOptions = {}
): ScoredNewsItem[] {
  if (!xml || typeof xml !== 'string' || !/<item[\s>]/i.test(xml)) return [];

  const itemBlocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  const scored: ScoredNewsItem[] = [];

  for (const block of itemBlocks) {
    const rawTitle = extractXmlTag(block, 'title');
    const rawLink = stripHtmlToPlainText(extractXmlTag(block, 'link'));
    const rawPubDate = extractXmlTag(block, 'pubDate');
    const rawDesc = extractXmlTag(block, 'description');
    const sourceUrl = extractXmlAttr(block, 'source', 'url');
    const sourceName = stripHtmlToPlainText(extractXmlTag(block, 'source'));

    // Skip low-quality social snippets (Facebook, etc.)
    if (/^(facebook|instagram|tiktok|youtube|x|twitter|reddit)$/i.test(sourceName)) {
      continue;
    }

    // Skip non-UMak or internal draft document entries when strictly indexing umak.edu.ph
    if (options.requireUmakSource && sourceUrl) {
      if (!/^https?:\/\/([a-z0-9-]+\.)?umak\.edu\.ph(\/|$)/i.test(sourceUrl)) {
        continue;
      }
      // Exclude academic journal PDFs from main student bulletin feed
      if (/^https?:\/\/journals\.umak\.edu\.ph/i.test(sourceUrl)) {
        continue;
      }
    }

    if (!isSafeUmakFeedUrl(rawLink)) continue;

    let title = cleanUmakHeadline(rawTitle);
    // Strip trailing " - Publisher" suffix appended by Google News RSS
    if (sourceName) {
      const suffixDashIdx = title.lastIndexOf(' - ');
      if (suffixDashIdx > 16 && suffixDashIdx >= title.length - sourceName.length - 8) {
        title = title.slice(0, suffixDashIdx).trim();
      }
    }
    if (title.length < 4) continue;
    if (/\.(docx|xlsx|pptx)\b/i.test(title) || /^\(draft\)/i.test(title)) continue;

    if (options.skipStaticDirectoryPages && isStaticDirectoryTitle(title)) {
      continue;
    }

    const descPlain = stripHtmlToPlainText(rawDesc);
    if (options.requireUmakMention) {
      const combinedText = `${title} ${descPlain}`;
      if (!/(university of makati|\bumak\b)/i.test(combinedText)) {
        continue;
      }
    }

    const categoryTags = Array.from(
      block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi),
      (m) => stripHtmlToPlainText(m[1])
    ).filter(Boolean);

    const resolvedSourceLabel =
      options.defaultSourceLabel ||
      (sourceName && /umak|university of makati/i.test(sourceName)
        ? 'umak.edu.ph'
        : sourceName || 'UMak Official Website');

    let summary = descPlain;
    // Google News RSS descriptions often repeat just the title + publisher name
    const normalizedDesc = summary.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedSource = resolvedSourceLabel.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (
      summary.length < 28 ||
      normalizedDesc === normalizedTitle ||
      (normalizedTitle.length > 8 &&
        normalizedDesc.startsWith(normalizedTitle) &&
        normalizedDesc.length <= normalizedTitle.length + normalizedSource.length + 18)
    ) {
      summary = buildHelpfulUmakSummary(title, categoryTags.join(' '), resolvedSourceLabel);
    } else {
      summary = truncateCleanly(summary, 240);
    }

    const { label: dateLabel, ts } = formatNewsDateLabel(rawPubDate);
    const taggedCategory = classifyUmakNewsCategory(title, summary, categoryTags.join(' '));
    const category =
      taggedCategory === 'Campus Life' && options.defaultCategory
        ? classifyUmakNewsCategory(title, summary, options.defaultCategory)
        : taggedCategory;

    scored.push({
      ts,
      item: {
        id: makeStableId('umak-rss', `${title}|${dateLabel}`),
        title,
        summary,
        category,
        date: dateLabel,
        readTime: estimateReadTime(`${title} ${summary}`),
        sourceLabel: resolvedSourceLabel,
        url: rawLink,
      },
    });
  }

  return scored;
}

/**
 * Parses standard RSS 2.0 XML (from direct `umak.edu.ph/feed/` OR `site:www.umak.edu.ph` live index)
 * into clean, deduplicated, safe NewsItems.
 */
export function parseRssXmlToNews(
  xml: string,
  options: ParseRssOptions = {}
): NewsItem[] {
  return finalizeLiveNewsList(parseRssXmlToScoredNews(xml, options));
}

function buildHelpfulUmakSummary(
  title: string,
  hint: string,
  sourceLabel = 'umak.edu.ph'
): string {
  const isOfficialUmak = /umak/i.test(sourceLabel);
  if (!isOfficialUmak) {
    return `University of Makati news report via ${sourceLabel}: ${title}. Tap to read the full article.`;
  }
  const cat = classifyUmakNewsCategory(title, hint);
  if (cat === 'Admissions') {
    return `Live official update from umak.edu.ph covering ${title}. Tap to view requirements, deadlines, and complete guidelines on the UMak portal.`;
  }
  if (cat === 'Academic') {
    return `Official academic notice from the University of Makati regarding ${title}. Tap to read full student details on umak.edu.ph.`;
  }
  if (cat === 'Announcements') {
    return `Latest official advisory from umak.edu.ph: ${title}. Open the official UMak page for complete details and announcements.`;
  }
  return `Official University of Makati update on ${title}. Tap to read the complete post directly on umak.edu.ph.`;
}

function buildTopicSignature(title: string): string {
  const stopWords = new Set([
    'university',
    'makati',
    'umak',
    'student',
    'students',
    'campus',
    'inside',
    'during',
    'after',
    'the',
    'and',
    'for',
    'with',
    'in',
    'on',
    'of',
    'to',
    'at',
  ]);
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w))
    .sort();
  return Array.from(new Set(tokens)).slice(0, 4).join('|');
}

function finalizeLiveNewsList(scored: ScoredNewsItem[], limit = 16): NewsItem[] {
  // Sort newest first by exact timestamp
  scored.sort((a, b) => b.ts - a.ts);

  // Deduplicate by normalized title and collapse near-identical syndication copies
  const seen = new Set<string>();
  const topicCounts = new Map<string, number>();
  const unique: NewsItem[] = [];
  for (const entry of scored) {
    const key = entry.item.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!key || seen.has(key)) continue;

    const topicSig = buildTopicSignature(entry.item.title);
    if (topicSig && (topicCounts.get(topicSig) ?? 0) >= 1 && !/umak/i.test(entry.item.sourceLabel)) {
      continue;
    }

    seen.add(key);
    if (topicSig) {
      topicCounts.set(topicSig, (topicCounts.get(topicSig) ?? 0) + 1);
    }
    unique.push(entry.item);
    if (unique.length >= limit) break;
  }

  if (unique.length > 0) {
    unique[0] = { ...unique[0], featured: true };
  }
  return unique;
}

async function fetchTextWithTimeout(url: string, accept: string, timeoutMs = 6000): Promise<string | null> {
  if (!isSafeUmakFeedUrl(url)) return null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: accept,
        'User-Agent':
          'Mozilla/5.0 (compatible; UMakOneCompanion/2.6; +https://umakone.vercel.app)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const text = await res.text();
    // Reject Cloudflare challenge interstitials immediately
    if (/<title>\s*Just a moment/i.test(text) || /challenges\.cloudflare\.com/i.test(text)) {
      return null;
    }
    return text;
  } catch {
    return null;
  }
}

/**
 * Fetches live University of Makati announcements, admissions advisories, campus news,
 * and verified PH press coverage:
 *  1) Direct official UMak WordPress REST API (`www.umak.edu.ph/wp-json/wp/v2/posts`)
 *  2) Direct official UMak RSS feeds (`category/news`, `category/press-release`, `announcements`, `admissions-advisories`, `feed`)
 *     combined with Cloudflare-resilient live `site:www.umak.edu.ph` & recent UMak news coverage
 *  3) Bundled offline fallback (`INITIAL_NEWS_ITEMS`)
 *
 * Uses a 5-minute in-memory server cache so both Express (`server.ts`) and Vercel (`api/news.ts`)
 * stay super fast without hammering upstream servers.
 */
export async function fetchLiveUmakWebsiteNews(options?: { force?: boolean }): Promise<LiveUmakSyncResult> {
  const now = Date.now();
  const force = Boolean(options?.force);

  if (cachedResult) {
    const age = now - cachedAtMs;
    if (!force && age < CACHE_TTL_MS) {
      return cachedResult;
    }
    if (force && age < FORCE_COOLDOWN_MS) {
      return cachedResult;
    }
  }

  // Tier 1: Direct official UMak WordPress REST API
  const wpText = await fetchTextWithTimeout(WP_POSTS_URL, 'application/json, text/plain', 4500);
  if (wpText) {
    try {
      const json = JSON.parse(wpText) as unknown;
      const wpItems = parseWordPressPostsToNews(json);
      if (wpItems.length > 0) {
        const result: LiveUmakSyncResult = {
          updatedAt: new Date().toISOString(),
          source: 'umak-wp',
          sourceLabel: 'Live · umak.edu.ph',
          liveCount: wpItems.length,
          websiteStatus: 'online',
          items: wpItems,
        };
        cachedResult = result;
        cachedAtMs = now;
        return result;
      }
    } catch {
      // Fall through to RSS
    }
  }

  // Tier 2 + Tier 3: Fetch all official UMak RSS feeds + Cloudflare-resilient live news/index in parallel
  const [rssTexts, indexXml, coverageXml] = await Promise.all([
    Promise.all(
      DIRECT_UMAK_RSS_FEEDS.map((feed) =>
        fetchTextWithTimeout(feed.url, 'application/rss+xml, application/xml, text/xml', 5000).then(
          (xml) => ({ feed, xml })
        )
      )
    ),
    fetchTextWithTimeout(
      LIVE_UMAK_INDEX_RSS_URL,
      'application/rss+xml, application/xml, text/xml',
      6000
    ),
    fetchTextWithTimeout(
      LIVE_UMAK_COVERAGE_RSS_URL,
      'application/rss+xml, application/xml, text/xml',
      6000
    ),
  ]);

  const directScored: ScoredNewsItem[] = [];
  for (const { feed, xml } of rssTexts) {
    if (!xml) continue;
    const items = parseRssXmlToScoredNews(xml, {
      defaultCategory: feed.defaultCategory,
      defaultSourceLabel: feed.label,
    });
    directScored.push(...items);
  }

  const indexScored = indexXml
    ? parseRssXmlToScoredNews(indexXml, {
        defaultSourceLabel: 'umak.edu.ph',
        requireUmakSource: true,
        skipStaticDirectoryPages: true,
      })
    : [];

  const coverageScored = coverageXml
    ? parseRssXmlToScoredNews(coverageXml, {
        requireUmakMention: true,
      })
    : [];

  const allScored = [...directScored, ...indexScored, ...coverageScored];
  const mergedLive = finalizeLiveNewsList(allScored, 18);

  if (mergedLive.length > 0) {
    // Ensure key evergreen student guides stay accessible if live feed has < 18 items
    const combined: NewsItem[] = [...mergedLive];
    const seenTitles = new Set(
      combined.map((i) => i.title.toLowerCase().replace(/[^a-z0-9]+/g, ''))
    );
    if (combined.length < 18) {
      for (const fallback of INITIAL_NEWS_ITEMS) {
        if (combined.length >= 18) break;
        const key = fallback.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
        if (!seenTitles.has(key)) {
          seenTitles.add(key);
          combined.push({ ...fallback, featured: false });
        }
      }
    }

    const hasDirectUmak = directScored.length > 0;
    const result: LiveUmakSyncResult = {
      updatedAt: new Date().toISOString(),
      source: hasDirectUmak ? 'umak-rss' : 'umak-live-index',
      sourceLabel: hasDirectUmak ? 'Live · umak.edu.ph' : 'Live · UMak News Index',
      liveCount: mergedLive.length,
      websiteStatus: hasDirectUmak ? 'online' : undefined,
      items: combined,
    };
    cachedResult = result;
    cachedAtMs = now;
    return result;
  }

  // Tier 4: Offline/unreachable fallback (retain previous live cache if available)
  if (cachedResult) {
    return cachedResult;
  }

  return {
    updatedAt: new Date().toISOString(),
    source: 'bundled-fallback',
    sourceLabel: 'Cached UMak Advisories',
    liveCount: 0,
    items: INITIAL_NEWS_ITEMS,
  };
}
