import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendGoogleAuthUser,
  buildSmartServiceUrl,
  getSignedInGoogleEmail,
  isGoogleHostedServiceUrl,
} from './googleAccountUrls';

test('getSignedInGoogleEmail returns email only for real Firebase Google sessions and ignores guest placeholders', () => {
  assert.equal(
    getSignedInGoogleEmail('firebase', 'darryl.castillo@umak.edu.ph'),
    'darryl.castillo@umak.edu.ph'
  );
  assert.equal(
    getSignedInGoogleEmail('firebase', 'castillodarryljay5@gmail.com'),
    'castillodarryljay5@gmail.com'
  );
  // Guest/offline mode derives fake k12345678@umak.edu.ph — must NEVER be treated as a real Google session
  assert.equal(getSignedInGoogleEmail('guest', 'k12345678@umak.edu.ph'), null);
  assert.equal(getSignedInGoogleEmail(null, 'student@umak.edu.ph'), null);
  assert.equal(getSignedInGoogleEmail('firebase', 'not-an-email'), null);
});

test('isGoogleHostedServiceUrl detects Google Workspace hosts and excludes non-Google domains', () => {
  assert.equal(isGoogleHostedServiceUrl('https://mail.google.com'), true);
  assert.equal(isGoogleHostedServiceUrl('https://sites.google.com/umak.edu.ph/admission'), true);
  assert.equal(isGoogleHostedServiceUrl('https://drive.google.com/file/d/abc/view'), true);
  assert.equal(isGoogleHostedServiceUrl('https://docs.google.com/document/d/abc/edit'), true);
  assert.equal(isGoogleHostedServiceUrl('https://forms.gle/xyz'), true);

  assert.equal(isGoogleHostedServiceUrl('https://tbl.umak.edu.ph/'), false);
  assert.equal(isGoogleHostedServiceUrl('https://www.umak.edu.ph/student/forms/'), false);
  assert.equal(isGoogleHostedServiceUrl('javascript:alert(1)'), false);
});

test('appendGoogleAuthUser binds Gmail, Google Sites, Drive, Docs, and forms.gle to the signed-in Google account', () => {
  const email = 'castillodarryljay5@gmail.com';

  assert.equal(
    appendGoogleAuthUser('https://mail.google.com', email),
    'https://mail.google.com/mail/u/?authuser=castillodarryljay5%40gmail.com'
  );

  assert.equal(
    appendGoogleAuthUser('https://sites.google.com/umak.edu.ph/admission', email),
    'https://sites.google.com/umak.edu.ph/admission?authuser=castillodarryljay5%40gmail.com'
  );

  assert.equal(
    appendGoogleAuthUser('https://docs.google.com/document/d/123/export?format=docx', email),
    'https://docs.google.com/document/d/123/export?format=docx&authuser=castillodarryljay5%40gmail.com'
  );

  assert.equal(
    appendGoogleAuthUser('https://drive.google.com/drive/search?q=CLP-QF-06', email),
    'https://drive.google.com/drive/search?q=CLP-QF-06&authuser=castillodarryljay5%40gmail.com'
  );

  const formsShort = new URL(appendGoogleAuthUser('https://forms.gle/abc123', email));
  assert.equal(formsShort.origin, 'https://accounts.google.com');
  assert.equal(formsShort.searchParams.get('Email'), email);
  assert.equal(formsShort.searchParams.get('continue'), 'https://forms.gle/abc123');

  // Non-Google UMak portals stay untouched
  assert.equal(buildSmartServiceUrl('https://tbl.umak.edu.ph/', email), 'https://tbl.umak.edu.ph/');
  assert.equal(buildSmartServiceUrl('https://umak.edu.ph/olea', email), 'https://umak.edu.ph/olea');

  // Without signed-in Google account, URLs stay unchanged
  assert.equal(
    appendGoogleAuthUser('https://sites.google.com/umak.edu.ph/admission', null),
    'https://sites.google.com/umak.edu.ph/admission'
  );
});
