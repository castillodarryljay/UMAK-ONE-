import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleSearchUrl,
  extractSearchTopic,
  isExplicitGeneralWebQuery,
  isSafePublicSourceUrl,
  lookupKeylessWebKnowledge,
  sanitizeExternalSnippet,
  trySolveMathOrUnitQuery,
} from './heronWebSearch.ts';

test('trySolveMathOrUnitQuery solves arithmetic, percentages, and unit/temp conversions without touching GWA or rooms', () => {
  const arith = trySolveMathOrUnitQuery('What is (24 + 16) * 3 / 5?', false);
  assert.ok(arith);
  assert.equal(arith.intent, 'tool:math-calculator');
  assert.match(arith.text, /`24`/);

  const pow = trySolveMathOrUnitQuery('2^10 + sqrt(144)', false);
  assert.ok(pow);
  assert.equal(pow.intent, 'tool:math-calculator');
  assert.match(pow.text, /1,036/);

  const divZero = trySolveMathOrUnitQuery('10 / 0', false);
  assert.equal(divZero, null);

  const pct = trySolveMathOrUnitQuery('What is 25% of 4800?', false);
  assert.ok(pct);
  assert.equal(pct.intent, 'tool:math-percent');
  assert.match(pct.text, /1,200/);

  const dist = trySolveMathOrUnitQuery('Convert 10 km to miles', false);
  assert.ok(dist);
  assert.equal(dist.intent, 'tool:unit-conversion');
  assert.match(dist.text, /6\.213712 miles/);

  const temp = trySolveMathOrUnitQuery('38 C to F', false);
  assert.ok(temp);
  assert.equal(temp.intent, 'tool:unit-conversion');
  assert.match(temp.text, /100\.4 °F/);

  const data = trySolveMathOrUnitQuery('512 mb to gb', false);
  assert.ok(data);
  assert.match(data.text, /0\.5 GB/);

  // Must never hijack UMak GWA or room numbers
  assert.equal(trySolveMathOrUnitQuery('Compute my GWA: 1.25 (3), 1.5 (3)', false), null);
  assert.equal(trySolveMathOrUnitQuery('Where is HPSB 1016?', false), null);
});

test('isSafePublicSourceUrl allows public HTTPS links and blocks unsafe schemes and private/loopback hosts', () => {
  assert.equal(isSafePublicSourceUrl('https://en.wikipedia.org/wiki/Photosynthesis'), true);
  assert.equal(isSafePublicSourceUrl('https://www.umak.edu.ph/admissions/'), true);

  assert.equal(isSafePublicSourceUrl('http://en.wikipedia.org/wiki/Photosynthesis'), false);
  assert.equal(isSafePublicSourceUrl('javascript:alert(1)'), false);
  assert.equal(isSafePublicSourceUrl('https://localhost:3000/api'), false);
  assert.equal(isSafePublicSourceUrl('https://127.0.0.1/admin'), false);
  assert.equal(isSafePublicSourceUrl('https://192.168.1.1/login'), false);
  assert.equal(isSafePublicSourceUrl('https://10.0.0.5/internal'), false);
  assert.equal(isSafePublicSourceUrl('https://169.254.169.254/latest/meta-data'), false);
});

test('sanitizeExternalSnippet strips HTML, markdown link injection, and backticks', () => {
  const dirty =
    '<p>Hello <b>world</b>! [Click me](https://evil.test) `code` *bold* [bracket]</p>';
  const cleaned = sanitizeExternalSnippet(dirty, 200);
  assert.doesNotMatch(cleaned, /<|>|`|\[|\]|\*/);
  assert.match(cleaned, /Hello world\s*! Click me code bold bracket/);
});

test('isExplicitGeneralWebQuery and extractSearchTopic distinguish general web questions from UMak campus queries', () => {
  assert.equal(isExplicitGeneralWebQuery('What is photosynthesis?'), true);
  assert.equal(isExplicitGeneralWebQuery('Who is Jose Rizal?'), true);
  assert.equal(isExplicitGeneralWebQuery('Define epistemology'), true);
  assert.equal(isExplicitGeneralWebQuery('Search the web for Pomodoro technique'), true);

  assert.equal(isExplicitGeneralWebQuery('Tell me about CCS'), false);
  assert.equal(isExplicitGeneralWebQuery('What are the colleges in UMak?'), false);
  assert.equal(isExplicitGeneralWebQuery('Who teaches MODPHY?'), false);
  assert.equal(isExplicitGeneralWebQuery('What is the tuition fee?'), false);

  assert.equal(extractSearchTopic('Search the web for Pomodoro technique?'), 'Pomodoro technique');
  assert.equal(extractSearchTopic('What is photosynthesis?'), 'photosynthesis');
  assert.equal(extractSearchTopic('what is the java language'), 'java language');
  assert.equal(extractSearchTopic('Can you tell me what is the java language?'), 'java language');
  assert.match(buildGoogleSearchUrl('photosynthesis'), /^https:\/\/www\.google\.com\/search\?q=photosynthesis$/);
});

test('lookupKeylessWebKnowledge formats dictionary, deduplicated Wikipedia + DDG, UMak WP search, clientSideOnly mode, and graceful handoff', async (t) => {
  const originalFetch = globalThis.fetch;
  const seenHeaders: Array<Record<string, string>> = [];
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (init?.headers && typeof init.headers === 'object' && !Array.isArray(init.headers)) {
      seenHeaders.push(init.headers as Record<string, string>);
    }

    if (url.includes('api.dictionaryapi.dev/api/v2/entries/en/epistemology')) {
      return new Response(
        JSON.stringify([
          {
            word: 'epistemology',
            phonetic: '/ɪˌpɪstɪˈmɒlədʒi/',
            meanings: [
              {
                partOfSpeech: 'noun',
                definitions: [
                  {
                    definition: 'The branch of philosophy that studies the nature and scope of knowledge.',
                    example: 'Epistemology asks how justified belief differs from opinion.',
                  },
                ],
                synonyms: ['theory of knowledge'],
              },
            ],
            sourceUrls: ['https://en.wiktionary.org/wiki/epistemology'],
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('generator=search') && url.includes('epistemology')) {
      return new Response(
        JSON.stringify({
          query: {
            pages: {
              '100': {
                title: 'Epistemology',
                index: 1,
                description: 'Branch of philosophy concerned with knowledge',
                extract: 'Epistemology is the branch of philosophy that examines the nature, origin, and limits of human knowledge.',
                canonicalurl: 'https://en.wikipedia.org/wiki/Epistemology',
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('generator=search') && url.includes('java%20language')) {
      return new Response(
        JSON.stringify({
          query: {
            pages: {
              '15881': {
                title: 'Java (programming language)',
                index: 1,
                description: 'Object-oriented programming language',
                extract: 'Java is a high-level, general-purpose, memory-safe, object-oriented programming language.',
                canonicalurl: 'https://en.wikipedia.org/wiki/Java_(programming_language)',
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('api.duckduckgo.com') && url.includes('epistemology')) {
      // Mirrors Wikipedia — should be deduplicated automatically
      return new Response(
        JSON.stringify({
          Heading: 'Epistemology',
          AbstractText: 'Duplicate Wikipedia mirror summary.',
          AbstractSource: 'Wikipedia',
          AbstractURL: 'https://en.wikipedia.org/wiki/Epistemology',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('umak.edu.ph/wp-json/wp/v2/search')) {
      return new Response(
        JSON.stringify([
          {
            title: 'UMak <b>Academic</b> Calendar Advisory',
            url: 'https://www.umak.edu.ph/academic-calendar-advisory/',
          },
          {
            // Unsafe internal URL must be filtered out
            title: 'Internal Hook',
            url: 'https://127.0.0.1/secret',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({}), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const dictAndWiki = await lookupKeylessWebKnowledge('Define epistemology', 'en');
  assert.equal(dictAndWiki.handled, true);
  assert.equal(dictAndWiki.intent, 'web:live-lookup');
  assert.match(dictAndWiki.text, /Definition — epistemology/);
  assert.match(dictAndWiki.text, /Epistemology is the branch of philosophy/);
  assert.doesNotMatch(dictAndWiki.text, /Duplicate Wikipedia mirror summary/);
  assert.match(dictAndWiki.text, /https:\/\/en\.wiktionary\.org\/wiki\/epistemology/);
  assert.match(dictAndWiki.text, /https:\/\/en\.wikipedia\.org\/wiki\/Epistemology/);
  assert.match(dictAndWiki.text, /https:\/\/www\.google\.com\/search\?q=Define%20epistemology/);

  seenHeaders.length = 0;
  const javaClientOnly = await lookupKeylessWebKnowledge('what is the java language', 'en', {
    clientSideOnly: true,
  });
  assert.equal(javaClientOnly.handled, true);
  assert.match(javaClientOnly.text, /Java \(programming language\)/);
  assert.match(javaClientOnly.text, /object-oriented programming language/);
  // Must NOT send forbidden browser User-Agent header in clientSideOnly mode
  assert.ok(seenHeaders.length > 0);
  assert.equal(seenHeaders.some((h) => 'User-Agent' in h), false);

  const umakLive = await lookupKeylessWebKnowledge('Search web for umak calendar advisory', 'en');
  assert.equal(umakLive.handled, true);
  assert.match(umakLive.text, /Live UMak Website Results/);
  assert.match(umakLive.text, /https:\/\/www\.umak\.edu\.ph\/academic-calendar-advisory\//);
  assert.doesNotMatch(umakLive.text, /127\.0\.0\.1/);

  const handoff = await lookupKeylessWebKnowledge('What is xyzzy-nonexistent-topic-991?', 'en');
  assert.equal(handoff.handled, false);
  assert.equal(handoff.intent, 'web:handoff');
  assert.match(handoff.text, /Search on Google/);
  assert.match(handoff.text, /https:\/\/www\.google\.com\/search/);
});
