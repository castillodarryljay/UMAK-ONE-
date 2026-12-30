import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyUmakNewsCategory,
  cleanUmakHeadline,
  isSafeUmakFeedUrl,
  parseRssXmlToNews,
  parseWordPressPostsToNews,
  stripHtmlToPlainText,
  truncateCleanly,
} from './umakLiveSync';

test('isSafeUmakFeedUrl allows official umak.edu.ph and Google News RSS while blocking unsafe schemes and private hosts', () => {
  assert.equal(isSafeUmakFeedUrl('https://www.umak.edu.ph/category/announcements/'), true);
  assert.equal(isSafeUmakFeedUrl('https://news.google.com/rss/articles/abc123'), true);
  assert.equal(isSafeUmakFeedUrl('https://admissions.umak.edu.ph/notice'), true);

  assert.equal(isSafeUmakFeedUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUmakFeedUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUmakFeedUrl('http://127.0.0.1/admin'), false);
  assert.equal(isSafeUmakFeedUrl('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isSafeUmakFeedUrl('https://evil-umak.edu.ph.attacker.com/x'), false);
});

test('stripHtmlToPlainText and cleanUmakHeadline sanitize HTML tags, entities, emojis, and trailing site suffixes', () => {
  assert.equal(
    stripHtmlToPlainText('<p>Online <strong>Enrollment</strong> &amp; Fees &#8211; 2026</p>'),
    'Online Enrollment & Fees – 2026'
  );
  assert.equal(
    stripHtmlToPlainText('Research Congress &#128218; Call &#x2728;'),
    'Research Congress 📚 Call ✨'
  );
  assert.equal(
    cleanUmakHeadline('College Admission Requirements - University of Makati'),
    'College Admission Requirements'
  );
});

test('truncateCleanly slices by Unicode code points without producing broken surrogate characters', () => {
  const sample = `Call for Papers for the 8th UMak Research Congress ${'📚'.repeat(12)} open to all students`;
  const truncated = truncateCleanly(sample, 55);
  assert.ok(!truncated.includes('\uFFFD'));
  assert.equal(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(truncated), false);
});

test('classifyUmakNewsCategory routes admissions, academic, announcements, and campus life accurately', () => {
  assert.equal(classifyUmakNewsCategory('College Admission Requirements & Scholarship', ''), 'Admissions');
  assert.equal(classifyUmakNewsCategory('Registrar FAQ & Graduation Schedule', ''), 'Academic');
  assert.equal(classifyUmakNewsCategory('Class Suspension Advisory Memo', ''), 'Announcements');
  assert.equal(classifyUmakNewsCategory('Herons Sports Festival Highlights', ''), 'Campus Life');
});

test('parseWordPressPostsToNews parses valid WP REST posts, skips unsafe links, and marks newest featured', () => {
  const posts = [
    {
      id: 101,
      date: '2026-04-22T07:00:00Z',
      link: 'https://www.umak.edu.ph/announcements/tuition-and-fees/',
      title: { rendered: 'Token, Tuition, and Miscellaneous Fees &#8211; University of Makati' },
      excerpt: { rendered: '<p>Updated schedule of tuition and miscellaneous fees for AY 2026.</p>' },
      _embedded: { 'wp:term': [[{ name: 'Announcements' }]] },
    },
    {
      id: 102,
      date: '2026-08-07T07:00:00Z',
      link: 'https://www.umak.edu.ph/admissions/requirements/',
      title: { rendered: 'College Admission Requirements' },
      excerpt: { rendered: '<p>Complete requirements for incoming freshmen and transferees.</p>' },
      _embedded: { 'wp:term': [[{ name: 'Admissions Advisories' }]] },
    },
    {
      id: 103,
      date: '2026-09-01T00:00:00Z',
      link: 'javascript:alert(1)',
      title: { rendered: 'Malicious Link' },
      excerpt: { rendered: 'Should be skipped' },
    },
  ];

  const parsed = parseWordPressPostsToNews(posts);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].title, 'College Admission Requirements');
  assert.equal(parsed[0].featured, true);
  assert.equal(parsed[0].category, 'Admissions');
  assert.equal(parsed[1].title, 'Token, Tuition, and Miscellaneous Fees');
});

test('parseRssXmlToNews extracts live site:www.umak.edu.ph posts cleanly and skips journal PDFs, directory pages, and .docx drafts', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item>
        <title>College Admission Requirements - University of Makati</title>
        <link>https://news.google.com/rss/articles/admission123</link>
        <pubDate>Fri, 07 Aug 2026 07:00:00 GMT</pubDate>
        <description>&lt;a href="https://news.google.com/rss/articles/admission123"&gt;College Admission Requirements&lt;/a&gt; University of Makati</description>
        <source url="https://www.umak.edu.ph">University of Makati</source>
      </item>
      <item>
        <title>Campus Map - University of Makati</title>
        <link>https://news.google.com/rss/articles/map123</link>
        <pubDate>Tue, 01 Dec 2026 18:00:00 GMT</pubDate>
        <source url="https://www.umak.edu.ph">University of Makati</source>
      </item>
      <item>
        <title>(Draft) Citizen's Charter Referral.docx - University of Makati</title>
        <link>https://news.google.com/rss/articles/draft999</link>
        <pubDate>Mon, 03 Apr 2026 00:47:29 GMT</pubDate>
        <source url="https://www.umak.edu.ph">University of Makati</source>
      </item>
      <item>
        <title>Academic Paper - University of Makati</title>
        <link>https://news.google.com/rss/articles/journal456</link>
        <pubDate>Sat, 11 Jul 2026 16:29:39 GMT</pubDate>
        <source url="https://journals.umak.edu.ph">University of Makati</source>
      </item>
    </channel></rss>`;

  const parsed = parseRssXmlToNews(sampleXml, {
    defaultSourceLabel: 'umak.edu.ph',
    requireUmakSource: true,
    skipStaticDirectoryPages: true,
  });

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'College Admission Requirements');
  assert.equal(parsed[0].category, 'Admissions');
  assert.equal(parsed[0].sourceLabel, 'umak.edu.ph');
  assert.equal(parsed[0].featured, true);
  assert.ok(parsed[0].summary.includes('umak.edu.ph'));
});

test('parseRssXmlToNews filters Facebook noise and retains verified University of Makati press coverage', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel>
      <item>
        <title>University of Makati hosts AI summit - Manila Bulletin</title>
        <link>https://news.google.com/rss/articles/mb123</link>
        <pubDate>Thu, 12 Nov 2026 08:00:00 GMT</pubDate>
        <source url="https://mb.com.ph">Manila Bulletin</source>
      </item>
      <item>
        <title>University of Makati campus post - Facebook</title>
        <link>https://news.google.com/rss/articles/fb999</link>
        <pubDate>Fri, 13 Nov 2026 08:00:00 GMT</pubDate>
        <source url="https://www.facebook.com">Facebook</source>
      </item>
    </channel></rss>`;

  const parsed = parseRssXmlToNews(xml, { requireUmakMention: true });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'University of Makati hosts AI summit');
  assert.equal(parsed[0].sourceLabel, 'Manila Bulletin');
});
