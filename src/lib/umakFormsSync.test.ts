import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
} from '../data/forms';
import {
  buildFormDownloadActions,
  buildFormOpenUrl,
  buildGoogleAccountChooserUrl,
  buildOfflinePrintableChecklistHtml,
  buildSafeChecklistFilename,
  extractFormLinksFromHtml,
  isGoogleWorkspaceUrl,
  isSafeFormResourceUrl,
  parseSafeCustomFormLinks,
  toDirectDownloadUrl,
} from './umakFormsSync';

test('UMAK_DOWNLOADABLE_FORMS includes all Clinic, Registrar, Accounting, and CLP Internship forms', () => {
  assert.ok(UMAK_DOWNLOADABLE_FORMS.length >= 34);
  const codes = new Set(UMAK_DOWNLOADABLE_FORMS.map((f) => f.code).filter(Boolean));
  for (const requiredCode of [
    'UMak-UR-QF-16',
    'LOA-2025',
    'ERAR',
    'CLP-QF-04',
    'CLP-QF-05',
    'CLP-QF-16',
    'CLP-QF-017',
    'CLP-QF-018',
    'CLP-QF-06',
    'CLP-QF-19',
    'CLP-QF-07',
    'CLP-QF-08',
    'CLP-QF-09',
    'CLP-QF-10',
    'CLP-QF-11',
    'CLP-QF-13',
    'CLP-QF-14',
    'CLP-QF-02',
    'CLP-QF-20',
    'CLP-QF-21',
  ]) {
    assert.ok(codes.has(requiredCode), `Missing required UMak form code ${requiredCode}`);
  }
});

test('isSafeFormResourceUrl allows official UMak and Google Workspace hosts and blocks unsafe URLs', () => {
  assert.equal(isSafeFormResourceUrl('https://www.umak.edu.ph/student/forms/'), true);
  assert.equal(isSafeFormResourceUrl('https://umak.edu.ph/assets/pdf/RVForm.pdf'), true);
  assert.equal(isSafeFormResourceUrl('https://drive.google.com/file/d/abc123/view'), true);
  assert.equal(isSafeFormResourceUrl('https://docs.google.com/document/d/xyz987/edit'), true);
  assert.equal(isSafeFormResourceUrl('https://forms.gle/sample123'), true);

  assert.equal(isSafeFormResourceUrl('javascript:alert(1)'), false);
  assert.equal(isSafeFormResourceUrl('data:text/html,evil'), false);
  assert.equal(isSafeFormResourceUrl('http://127.0.0.1/secret.pdf'), false);
  assert.equal(isSafeFormResourceUrl('https://evil.example.com/fake.pdf'), false);
});

test('toDirectDownloadUrl transforms Google Drive and Docs links into instant download URLs', () => {
  assert.equal(
    toDirectDownloadUrl('https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing'),
    'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjK'
  );
  assert.equal(
    toDirectDownloadUrl('https://docs.google.com/document/d/1DocId123/edit?usp=sharing'),
    'https://docs.google.com/document/d/1DocId123/export?format=docx'
  );
  assert.equal(
    toDirectDownloadUrl('https://docs.google.com/spreadsheets/d/1SheetId/edit'),
    'https://docs.google.com/spreadsheets/d/1SheetId/export?format=xlsx'
  );
  assert.equal(
    toDirectDownloadUrl('https://umak.edu.ph/assets/pdf/RVForm.pdf'),
    'https://umak.edu.ph/assets/pdf/RVForm.pdf'
  );
});

test('extractFormLinksFromHtml parses UMak table rows and matches forms safely', () => {
  const sampleHtml = `
    <table>
      <tr>
        <td>INC Grade Completion Form (UMak-UR-QF-16)</td>
        <td><a href="https://www.umak.edu.ph/wp-content/uploads/2025/08/UMak-UR-QF-16.pdf">View | PDF</a></td>
      </tr>
      <tr>
        <td>[NEW] CLP-QF-06 Internship Endorsement and Approval Form</td>
        <td><a href="https://docs.google.com/document/d/999EndorseForm/edit">Download</a></td>
      </tr>
      <tr>
        <td>Malicious row CLP-QF-04</td>
        <td><a href="https://evil.example.com/phish.pdf">Download</a></td>
      </tr>
    </table>
  `;

  const resolved = extractFormLinksFromHtml(sampleHtml, UMAK_STUDENT_FORMS_URL);
  assert.equal(
    resolved['registrar-inc-completion'],
    'https://www.umak.edu.ph/wp-content/uploads/2025/08/UMak-UR-QF-16.pdf'
  );
  assert.equal(
    resolved['clp-qf-06'],
    'https://docs.google.com/document/d/999EndorseForm/edit'
  );
  assert.equal(resolved['clp-qf-04'], undefined);
});

test('buildFormOpenUrl uses direct links when available and #:~:text= scroll fragment fallback otherwise', () => {
  const rvf = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'accounting-rvf')!;
  assert.equal(buildFormOpenUrl(rvf), 'https://umak.edu.ph/assets/pdf/RVForm.pdf');

  // clp-qf-21 has no bundled directUrl yet -> falls back cleanly to #:~:text= scroll fragment
  const clp21 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-21')!;
  const fallback = buildFormOpenUrl(clp21, null);
  assert.ok(fallback.startsWith(`${UMAK_CLP_FORMS_URL}#:~:text=`));

  const clp06 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-06')!;
  const liveDirect = buildFormOpenUrl(
    clp06,
    'https://docs.google.com/document/d/123ABC/edit',
    true
  );
  assert.equal(liveDirect, 'https://docs.google.com/document/d/123ABC/export?format=docx');
});

test('buildOfflinePrintableChecklistHtml escapes student inputs cleanly to prevent HTML injection', () => {
  const incForm = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'registrar-inc-completion')!;
  const html = buildOfflinePrintableChecklistHtml(
    incForm,
    {
      studentName: '<script>alert(1)</script> Darryl',
      studentNumber: 'A12549628',
      college: 'CCIS',
      program: 'BS Computer Science',
    },
    UMAK_STUDENT_FORMS_URL
  );
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; Darryl'));
  assert.ok(html.includes('A12549628'));
  assert.equal(buildSafeChecklistFilename(incForm), 'umak-umak-ur-qf-16-checklist.html');
});

test('buildGoogleAccountChooserUrl wraps Google Drive/Docs links and never passes non-Google URLs to continue=', () => {
  assert.equal(isGoogleWorkspaceUrl('https://docs.google.com/document/d/abc123/edit'), true);
  assert.equal(isGoogleWorkspaceUrl('https://www.umak.edu.ph/student/forms/'), false);

  const driveChooser = buildGoogleAccountChooserUrl(
    'https://drive.google.com/uc?export=download&id=1AbCdEf',
    { emailHint: 'student@umak.edu.ph' }
  );
  const parsedDrive = new URL(driveChooser);
  assert.equal(parsedDrive.origin, 'https://accounts.google.com');
  assert.equal(parsedDrive.pathname, '/AccountChooser');
  assert.equal(parsedDrive.searchParams.get('Email'), 'student@umak.edu.ph');
  assert.equal(
    parsedDrive.searchParams.get('continue'),
    'https://drive.google.com/uc?export=download&id=1AbCdEf'
  );

  // Non-Google URL must safely fall back to Drive search so Google AccountChooser never 400s
  const portalFallback = buildGoogleAccountChooserUrl(UMAK_CLP_FORMS_URL, {
    fallbackQuery: 'CLP-QF-06 Internship Endorsement',
  });
  const parsedFallback = new URL(portalFallback);
  assert.equal(parsedFallback.origin, 'https://accounts.google.com');
  assert.ok(
    parsedFallback.searchParams
      .get('continue')
      ?.startsWith('https://drive.google.com/drive/search?q=')
  );
});

test('buildFormDownloadActions auto-binds signed-in UMak One Google account and falls back to AccountChooser in guest mode', () => {
  const rvf = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'accounting-rvf')!;
  const rvfActions = buildFormDownloadActions(rvf, {
    signedInGoogleEmail: 'darryl.castillo@umak.edu.ph',
  });
  assert.equal(rvfActions.hasDirectFile, true);
  assert.equal(rvfActions.isGoogleHosted, false);
  assert.equal(rvfActions.directDownloadUrl, 'https://umak.edu.ph/assets/pdf/RVForm.pdf');
  assert.equal(rvfActions.signedInGoogleEmail, 'darryl.castillo@umak.edu.ph');
  assert.ok(rvfActions.gmailPrimaryOpenUrl.includes('authuser=darryl.castillo%40umak.edu.ph'));
  assert.ok(rvfActions.gmailChooserOpenUrl.startsWith('https://accounts.google.com/AccountChooser'));

  // Any Google account logged into UMak One (including personal Gmail) should automatically bind via authuser=
  const clp06 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-06')!;
  const clpPinned = buildFormDownloadActions(clp06, {
    customDirectUrl: 'https://docs.google.com/document/d/999Sample/edit',
    signedInGoogleEmail: 'personal@gmail.com',
  });
  assert.equal(clpPinned.hasDirectFile, true);
  assert.equal(clpPinned.isGoogleHosted, true);
  assert.equal(
    clpPinned.directDownloadUrl,
    'https://docs.google.com/document/d/999Sample/export?format=docx&authuser=personal%40gmail.com'
  );
  assert.equal(
    clpPinned.gmailPrimaryDownloadUrl,
    'https://docs.google.com/document/d/999Sample/export?format=docx&authuser=personal%40gmail.com'
  );
  assert.equal(
    clpPinned.gmailPrimaryOpenUrl,
    'https://docs.google.com/document/d/999Sample/edit?authuser=personal%40gmail.com'
  );
  assert.equal(clpPinned.signedInGoogleEmail, 'personal@gmail.com');
  assert.ok(
    clpPinned.gmailChooserDownloadUrl.includes(
      encodeURIComponent('https://docs.google.com/document/d/999Sample/export?format=docx')
    )
  );

  // Guest / offline mode (no real Firebase Google account) falls back cleanly to AccountChooser
  const clpGuest = buildFormDownloadActions(clp06, {
    customDirectUrl: 'https://docs.google.com/document/d/999Sample/edit',
    signedInGoogleEmail: null,
  });
  assert.equal(clpGuest.signedInGoogleEmail, null);
  assert.equal(clpGuest.gmailPrimaryDownloadUrl, clpGuest.gmailChooserDownloadUrl);
  assert.ok(!clpGuest.gmailPrimaryDownloadUrl.includes('Email='));
});

test('parseSafeCustomFormLinks keeps valid official URLs and drops malicious or malformed entries', () => {
  const safe = parseSafeCustomFormLinks(
    JSON.stringify({
      'clp-qf-06': 'https://docs.google.com/document/d/ValidId/edit',
      'registrar-loa-2025': 'https://www.umak.edu.ph/wp-content/uploads/2025/08/LOA-2025.pdf',
      evil: 'javascript:alert(1)',
      phish: 'https://evil.example.com/fake.pdf',
    })
  );
  assert.deepEqual(safe, {
    'clp-qf-06': 'https://docs.google.com/document/d/ValidId/edit',
    'registrar-loa-2025': 'https://www.umak.edu.ph/wp-content/uploads/2025/08/LOA-2025.pdf',
  });
});

test('all 8 Clinic and Registrar forms have verified direct Google Drive URLs with automatic authuser binding', () => {
  const expectedDriveIds: Record<string, string> = {
    'clinic-medical-dental-form': '1Wu5XXqwRYR9oaxTVLdOSQTgPPF12LCJN',
    'clinic-referral-grade11': '14_o_jsUWJBDJESZj1Uv9CYSTHXlUiXv0',
    'clinic-referral-firstyear': '14Hz4Nvm1FyCsPY2tT1efV2MIn8d2E2A1',
    'clinic-referral-law': '15LevWoll7SvHP4QdSRc_CX4esVOUuJhq',
    'clinic-referral-allied-health': '14_VdnYSASuCsE2bCAUf1wNnwhiehkU9V',
    'registrar-inc-completion': '1hacT6axnciK6SrckEi39qEPHuASwkRfh',
    'registrar-loa-2025': '1mGW9hQtRRKzl2JmDHq03_0Ir7sp9Hdwa',
    'registrar-erar': '17SWqyw5jJh3MgpLJW4IPhtabw5Y3mvrw',
  };

  for (const [formId, driveId] of Object.entries(expectedDriveIds)) {
    const form = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === formId);
    assert.ok(form, `Missing form ${formId}`);
    assert.equal(
      form.directUrl,
      `https://drive.google.com/file/d/${driveId}/view?usp=drivesdk`
    );

    const signedIn = buildFormDownloadActions(form, {
      signedInGoogleEmail: 'darryljaycastillo06@gmail.com',
    });
    assert.equal(signedIn.hasDirectFile, true);
    assert.equal(signedIn.isGoogleHosted, true);
    assert.equal(
      signedIn.directOpenUrl,
      `https://drive.google.com/file/d/${driveId}/view?usp=drivesdk&authuser=darryljaycastillo06%40gmail.com`
    );

    const guest = buildFormDownloadActions(form, { signedInGoogleEmail: null });
    assert.equal(
      guest.directOpenUrl,
      `https://drive.google.com/file/d/${driveId}/view?usp=drivesdk`
    );
  }
});

test('all 19 verified CLP forms have live Google Drive/Docs/Drawings/Forms URLs with authuser binding', () => {
  const verifiedClpIds = [
    'clp-flowchart-templated-moa',
    'clp-flowchart-non-internship',
    'clp-qf-04',
    'clp-qf-05',
    'clp-qf-16',
    'clp-qf-017',
    'clp-qf-018',
    'clp-qf-06',
    'clp-qf-19',
    'clp-qf-07',
    'clp-qf-08',
    'clp-qf-09',
    'clp-nda-inhouse',
    'clp-qf-10',
    'clp-tally-sheet',
    'clp-qf-13',
    'clp-qf-14',
    'clp-qf-02',
    'clp-qf-20',
  ];

  for (const id of verifiedClpIds) {
    const form = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === id);
    assert.ok(form && form.directUrl, `Missing directUrl on ${id}`);
    assert.equal(isSafeFormResourceUrl(form.directUrl), true, `Unsafe URL on ${id}`);
    assert.equal(isGoogleWorkspaceUrl(form.directUrl), true, `Expected Google Workspace URL on ${id}`);

    const actions = buildFormDownloadActions(form, {
      signedInGoogleEmail: 'student@umak.edu.ph',
    });
    assert.equal(actions.hasDirectFile, true);
    assert.equal(actions.isGoogleHosted, true);
    assert.ok(
      actions.directOpenUrl.includes('authuser=student%40umak.edu.ph'),
      `Expected authuser binding on ${id}: ${actions.directOpenUrl}`
    );
  }

  // Google Drawings flowchart exports cleanly to PDF
  assert.equal(
    toDirectDownloadUrl(
      'https://docs.google.com/drawings/d/1yIezN-vZOEzlz-W_bUYjgmkqhJvu890Up51d9FcpySc/edit?usp=sharing'
    ),
    'https://docs.google.com/drawings/d/1yIezN-vZOEzlz-W_bUYjgmkqhJvu890Up51d9FcpySc/export/pdf'
  );
});
