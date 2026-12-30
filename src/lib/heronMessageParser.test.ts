import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFriendlyUrlLabel,
  splitHeronRevealUnits,
  tokenizeHeronInline,
} from './heronMessageParser';

test('tokenizeHeronInline parses bold-wrapped markdown links cleanly without exposing raw URLs', () => {
  const input =
    '**[LOA-2025 — Leave of Absence (LOA) Form (2025)](https://drive.google.com/file/d/1mGW9hQtRRKzl2JmDHq03_0Ir7sp9Hdwa/view?usp=drivesdk)** (PDF)';
  const tokens = tokenizeHeronInline(input, 'dcastillo.9628@umak.edu.ph');
  const linkToken = tokens.find((t) => t.type === 'link');
  assert.ok(linkToken && linkToken.type === 'link');
  assert.equal(linkToken.label, 'LOA-2025 — Leave of Absence (LOA) Form (2025)');
  assert.match(linkToken.href, /drive\.google\.com\/file\/d\/1mGW9hQtRRKzl2JmDHq03_0Ir7sp9Hdwa/);
  assert.match(linkToken.href, /authuser=dcastillo\.9628%40umak\.edu\.ph/);
  assert.equal(linkToken.isGoogle, true);
  assert.equal(linkToken.isDownload, true);
  // Ensure no raw markdown brackets or URL leaked into plain text tokens
  const textTokens = tokens.filter((t) => t.type === 'text').map((t) => t.value).join('');
  assert.doesNotMatch(textTokens, /drive\.google\.com|\[LOA-2025/);
});

test('tokenizeHeronInline turns standard links and bare URLs into clean button tokens', () => {
  const input =
    'Book via [Registrar OLTRA](https://umak.edu.ph/appointment) or visit https://drive.google.com/file/d/1Wu5XXqwRYR9oaxTVLdOSQTgPPF12LCJN/view.';
  const tokens = tokenizeHeronInline(input, 'student@umak.edu.ph');
  const links = tokens.filter((t) => t.type === 'link');
  assert.equal(links.length, 2);
  if (links[0].type === 'link') {
    assert.equal(links[0].label, 'Registrar OLTRA');
    assert.equal(links[0].href, 'https://umak.edu.ph/appointment');
    assert.equal(links[0].isGoogle, false);
  }
  if (links[1].type === 'link') {
    assert.equal(links[1].label, 'Open in Google Drive');
    assert.match(links[1].href, /authuser=student%40umak\.edu\.ph/);
    assert.equal(links[1].isGoogle, true);
  }
  const trailing = tokens[tokens.length - 1];
  assert.deepEqual(trailing, { type: 'text', value: '.' });
});

test('getFriendlyUrlLabel returns concise readable labels for Google and UMak URLs', () => {
  assert.equal(
    getFriendlyUrlLabel('https://drive.google.com/file/d/abc/view'),
    'Open in Google Drive'
  );
  assert.equal(
    getFriendlyUrlLabel('https://docs.google.com/document/d/abc/edit'),
    'Open Google Doc'
  );
  assert.equal(
    getFriendlyUrlLabel('https://docs.google.com/forms/d/e/abc/viewform'),
    'Open Google Form'
  );
  assert.equal(
    getFriendlyUrlLabel('https://umak.edu.ph/assets/pdf/RVForm.pdf'),
    'Download PDF'
  );
});

test('splitHeronRevealUnits keeps markdown links atomic during streaming', () => {
  const text = 'Download [Medical and Dental Form](https://drive.google.com/file/d/123/view) now.';
  const units = splitHeronRevealUnits(text);
  assert.ok(units.includes('[Medical and Dental Form](https://drive.google.com/file/d/123/view)'));
  assert.equal(units.join(''), text);
});

test('tokenizeHeronInline and splitHeronRevealUnits preserve balanced parentheses in Wikipedia URLs', () => {
  const input =
    '- **Sources:** [Wikipedia: Java (programming language)](https://en.wikipedia.org/wiki/Java_(programming_language)) · [Search Google for more](https://www.google.com/search?q=java)';
  const tokens = tokenizeHeronInline(input);
  const links = tokens.filter((t) => t.type === 'link');
  assert.equal(links.length, 2);
  if (links[0].type === 'link') {
    assert.equal(links[0].label, 'Wikipedia: Java (programming language)');
    assert.equal(links[0].href, 'https://en.wikipedia.org/wiki/Java_(programming_language)');
  }
  const leftovers = tokens.filter((t) => t.type === 'text').map((t) => t.value).join('');
  assert.doesNotMatch(leftovers, /\)/);

  const units = splitHeronRevealUnits(input);
  assert.ok(
    units.includes('[Wikipedia: Java (programming language)](https://en.wikipedia.org/wiki/Java_(programming_language))')
  );
});

