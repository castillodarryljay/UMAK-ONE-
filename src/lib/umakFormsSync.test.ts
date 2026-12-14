import test from 'node:test';
import assert from 'node:assert/strict';
import {
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
} from '../data/forms';
import {
  buildFormOpenUrl,
  buildOfflinePrintableChecklistHtml,
  buildSafeChecklistFilename,
  extractFormLinksFromHtml,
  isSafeFormResourceUrl,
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

  const clp06 = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === 'clp-qf-06')!;
  const fallback = buildFormOpenUrl(clp06, null);
  assert.ok(fallback.startsWith(`${UMAK_CLP_FORMS_URL}#:~:text=`));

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
