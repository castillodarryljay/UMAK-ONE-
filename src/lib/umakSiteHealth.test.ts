import test from 'node:test';
import assert from 'node:assert/strict';
import { getLinkById } from '../data/links';
import {
  classifyUmakProbeResult,
  computeSiteStatusTransition,
  formatLastSavedTime,
  getSmartFallbackPlan,
  inferMaintenanceFromNewsSync,
  isUmakHostedUrl,
  UMAK_OFFICIAL_FACEBOOK_URL,
} from './umakSiteHealth';

test('isUmakHostedUrl identifies umak.edu.ph domains and excludes Google Workspace hosts', () => {
  assert.equal(isUmakHostedUrl('https://umak.edu.ph/olea'), true);
  assert.equal(isUmakHostedUrl('https://www.umak.edu.ph/student/onlineportals/'), true);
  assert.equal(isUmakHostedUrl('https://tbl.umak.edu.ph/'), true);
  assert.equal(isUmakHostedUrl('http://umak.edu.ph/scantopay'), true);

  assert.equal(isUmakHostedUrl('https://mail.google.com'), false);
  assert.equal(isUmakHostedUrl('https://sites.google.com/umak.edu.ph/admission'), false);
  assert.equal(isUmakHostedUrl('https://drive.google.com/file/d/abc/view'), false);
  assert.equal(isUmakHostedUrl('not-a-url'), false);
});

test('classifyUmakProbeResult detects maintenance vs Cloudflare challenge vs online cleanly', () => {
  assert.equal(
    classifyUmakProbeResult({ ok: true, status: 200, htmlSnippet: '<html><title>UMak</title></html>' }).status,
    'online'
  );

  // Cloudflare bot challenge should NOT trigger false maintenance
  assert.equal(
    classifyUmakProbeResult({
      ok: false,
      status: 403,
      htmlSnippet: '<html><title>Just a moment...</title></html>',
      cloudflareChallenge: true,
    }).status,
    'online'
  );

  // True 503 or maintenance page HTML triggers maintenance
  assert.equal(
    classifyUmakProbeResult({
      ok: false,
      status: 503,
      htmlSnippet: '<h1>Briefly unavailable for scheduled maintenance. Check back in a minute.</h1>',
    }).status,
    'maintenance'
  );

  assert.equal(
    classifyUmakProbeResult({
      ok: true,
      status: 200,
      htmlSnippet: '<div>University of Makati website is currently under maintenance.</div>',
    }).status,
    'maintenance'
  );

  assert.equal(
    classifyUmakProbeResult({ ok: false, status: null, timedOut: true }).status,
    'maintenance'
  );

  assert.equal(
    classifyUmakProbeResult({ ok: false, status: 502 }).status,
    'maintenance'
  );
});

test('inferMaintenanceFromNewsSync accurately classifies API failure and live fallback responses', () => {
  assert.equal(inferMaintenanceFromNewsSync(null, false), 'maintenance');
  assert.equal(
    inferMaintenanceFromNewsSync({ source: 'bundled-fallback', liveCount: 0 }, true),
    'maintenance'
  );
  assert.equal(
    inferMaintenanceFromNewsSync({ source: 'bundled-fallback', websiteStatus: 'maintenance', liveCount: 0 }, true),
    'maintenance'
  );
  assert.equal(
    inferMaintenanceFromNewsSync({ source: 'umak-wp', websiteStatus: 'online', liveCount: 10 }, true),
    'online'
  );
  // Google News live index returns null so /api/status remains the source of truth
  assert.equal(
    inferMaintenanceFromNewsSync({ source: 'umak-live-index', liveCount: 8 }, true),
    null
  );
});

test('computeSiteStatusTransition fires recovery only when returning from maintenance to online', () => {
  assert.deepEqual(computeSiteStatusTransition('maintenance', 'online'), {
    didRecover: true,
    didEnterMaintenance: false,
  });
  assert.deepEqual(computeSiteStatusTransition('online', 'online'), {
    didRecover: false,
    didEnterMaintenance: false,
  });
  assert.deepEqual(computeSiteStatusTransition('online', 'maintenance'), {
    didRecover: false,
    didEnterMaintenance: true,
  });
});

test('formatLastSavedTime formats same-day, yesterday, older, and empty timestamps cleanly', () => {
  const now = new Date('2026-12-14T14:30:00');
  const earlierToday = new Date('2026-12-14T09:15:00').toISOString();
  const yesterday = new Date('2026-12-13T17:45:00').toISOString();
  const older = new Date('2026-12-10T08:05:00').toISOString();

  assert.match(formatLastSavedTime(earlierToday, now), /9:15\s*AM/i);
  assert.match(formatLastSavedTime(yesterday, now), /^Yesterday,\s*5:45\s*PM$/i);
  assert.match(formatLastSavedTime(older, now), /^Dec\s+10,\s*8:05\s*AM$/i);
  assert.equal(formatLastSavedTime(null, now), 'your last session');
  assert.equal(formatLastSavedTime('invalid', now), 'your last session');
});

test('getSmartFallbackPlan returns tailored office contacts, Facebook, Hub, and Heron draft prompt', () => {
  const olea = getLinkById('olea');
  assert.ok(olea);
  const oleaPlan = getSmartFallbackPlan(olea);
  assert.equal(oleaPlan.facebookUrl, UMAK_OFFICIAL_FACEBOOK_URL);
  assert.ok(oleaPlan.hubUrl);
  assert.ok(oleaPlan.offices.some((o) => o.email === 'registrar@umak.edu.ph'));
  assert.ok(oleaPlan.offices.some((o) => o.email === 'accounting@umak.edu.ph' && o.phone === '8882-0684'));
  assert.ok(oleaPlan.offices.some((o) => o.email === 'itc_support@umak.edu.ph'));
  assert.match(oleaPlan.heronDraftPrompt, /Draft an email to Registrar/i);

  const scanToPay = getLinkById('scantopay');
  assert.ok(scanToPay);
  const scanPlan = getSmartFallbackPlan(scanToPay);
  assert.equal(scanPlan.offices[0].email, 'accounting@umak.edu.ph');
  assert.match(scanPlan.heronDraftPrompt, /Accounting/i);

  const tbl = getLinkById('tbl-hub');
  assert.ok(tbl);
  const tblPlan = getSmartFallbackPlan(tbl);
  assert.equal(tblPlan.offices[0].email, 'itc_support@umak.edu.ph');
  assert.match(tblPlan.heronDraftPrompt, /ITC/i);

  // Links already pointing to the Student Portals Hub omit duplicate hub button
  const virtualId = getLinkById('virtual-id');
  assert.ok(virtualId);
  assert.equal(getSmartFallbackPlan(virtualId).hubUrl, null);
});
