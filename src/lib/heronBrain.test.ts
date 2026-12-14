import test from 'node:test';
import assert from 'node:assert/strict';
import { answerWithHeronBrain } from './heronBrain.ts';

test('Scan to Pay hours returns live PHT status, schedule, and official link', () => {
  const weekdayMorningUtc = new Date('2026-12-09T02:00:00.000Z'); // Wed 10:00 AM PHT
  const reply = answerWithHeronBrain('What are Scan to Pay hours?', [], 'en', weekdayMorningUtc);
  assert.equal(reply.intent, 'scantopay');
  assert.match(reply.text, /Currently Open/i);
  assert.match(reply.text, /http:\/\/umak\.edu\.ph\/scantopay/);
  assert.match(reply.text, /8:00 AM–3:00 PM/);
});

test('OLEA login help answers in Filipino when asked in Filipino', () => {
  const reply = answerWithHeronBrain('Paano mag-login sa OLEA?', [], 'fil');
  assert.equal(reply.intent, 'olea-login');
  assert.match(reply.text, /OLROG/);
  assert.match(reply.text, /https:\/\/umak\.edu\.ph\/olea/);
  assert.match(reply.text, /Paano mag-login/i);
});

test('Typo tolerance resolves misspellings like scantopai and medcal form', () => {
  const payReply = answerWithHeronBrain('scantopai hours');
  assert.equal(payReply.intent, 'scantopay');

  const medReply = answerWithHeronBrain('where to send medcal form');
  assert.ok(medReply.intent === 'medical-form' || medReply.intent === 'link:form-medical');
  assert.match(medReply.text, /medical\.requirements@umak\.edu\.ph/);
  assert.match(medReply.text, /DISCLOSURE-OF-MEDICAL-CONDITION\.pdf/);
});

test('Specific college acronym and program queries return accurate UMak unit details', () => {
  const ccsReply = answerWithHeronBrain('Tell me about CCS');
  assert.equal(ccsReply.intent, 'unit:ccs');
  assert.match(ccsReply.text, /College of Computer Science/);
  assert.match(ccsReply.text, /BS Computer Science/);

  const nursingReply = answerWithHeronBrain('Do you have nursing?');
  assert.equal(nursingReply.intent, 'unit:ion');
  assert.match(nursingReply.text, /Institute of Nursing/);
});

test('TBL Hub and ITC password reset give actionable @umak.edu.ph guidance', () => {
  const tbl = answerWithHeronBrain('How do I access TBL Hub?');
  assert.equal(tbl.intent, 'tbl-hub');
  assert.match(tbl.text, /https:\/\/tbl\.umak\.edu\.ph\//);
  assert.match(tbl.text, /@umak\.edu\.ph/);

  const itc = answerWithHeronBrain('I forgot my umak gmail password');
  assert.equal(itc.intent, 'umak-email-itc');
  assert.match(itc.text, /itc_support@umak\.edu\.ph/);
});

test('Follow-up context carries over previous topic and unknown queries use grounded office fallback', () => {
  const followUp = answerWithHeronBrain('steps?', [
    { role: 'user', content: 'How do I request a TOR?' },
    { role: 'assistant', content: 'Book via OLTRA.' },
  ]);
  assert.equal(followUp.intent, 'oltra-tor');
  assert.match(followUp.text, /https:\/\/umak\.edu\.ph\/appointment/);

  const unknown = answerWithHeronBrain('What is the recipe for pepperoni pizza on Mars?');
  assert.equal(unknown.intent, 'fallback');
  assert.match(unknown.text, /I'm not sure, please contact the office\./);
  assert.match(unknown.text, /info@umak\.edu\.ph/);
});

test('Newly trained UMak intents answer shifting, commute, Good Moral, GWA/honors, lost ID, NSTP, and class suspension', () => {
  const shift = answerWithHeronBrain('Paano mag-shift ng course sa UMak?');
  assert.equal(shift.intent, 'shifting-course');
  assert.match(shift.text, /OLROG/);

  const commute = answerWithHeronBrain('Paano pumunta sa UMak galing Guadalupe?');
  assert.equal(commute.intent, 'commute-directions');
  assert.match(commute.text, /Guadalupe/i);
  assert.match(commute.text, /J\.P\. Rizal/i);

  const gmc = answerWithHeronBrain('How do I get a Good Moral Certificate?');
  assert.equal(gmc.intent, 'good-moral-clearance');
  assert.match(gmc.text, /CSFD/);

  const gwa = answerWithHeronBrain('How do I compute GWA and qualify for Cum Laude?');
  assert.equal(gwa.intent, 'grades-gwa-honors');
  assert.match(gwa.text, /GWA/);

  const lostId = answerWithHeronBrain('What should I do if I lost my student ID?');
  assert.equal(lostId.intent, 'uniform-id-policy');
  assert.match(lostId.text, /Affidavit of Loss/i);

  const nstp = answerWithHeronBrain('How do NSTP and OJT work?');
  assert.equal(nstp.intent, 'nstp-ojt');
  assert.match(nstp.text, /CWTS/);

  const suspension = answerWithHeronBrain('Walang pasok ba dahil sa bagyo?');
  assert.equal(suspension.intent, 'class-suspension');
  assert.match(suspension.text, /Announcements/i);
});

test('Expanded Ask Heron training answers Virtual ID Studio, HPSB buildings, Makatizen/non-Makati, grading scale, CHED scholarships, parking, irregular enrollment, and SHIRO privacy', () => {
  const idScan = answerWithHeronBrain('Paano i-scan ang school id at auto crop?');
  assert.equal(idScan.intent, 'virtual-id-studio');
  assert.match(idScan.text, /portrait/i);
  assert.match(idScan.text, /device/i);

  const nonMakati = answerWithHeronBrain('Pwede ba non makati student sa UMak?');
  assert.equal(nonMakati.intent, 'makatizen-non-makati');
  assert.match(nonMakati.text, /Non-Makati/i);

  const hpsb = answerWithHeronBrain('Saan ang HPSB building sa UMak?');
  assert.equal(hpsb.intent, 'campus-buildings');
  assert.match(hpsb.text, /HPSB/);

  const grading = answerWithHeronBrain('Ano ang passing grade o tres at singko sa UMak?');
  assert.equal(grading.intent, 'grading-scale-retention');
  assert.match(grading.text, /3\.00/);
  assert.match(grading.text, /5\.00/);

  const ched = answerWithHeronBrain('How to apply for CHED UniFAST or DOST scholarship?');
  assert.equal(ched.intent, 'scholarships-deep');
  assert.match(ched.text, /CAS/);

  const parking = answerWithHeronBrain('May parking ba at canteen sa UMak?');
  assert.equal(parking.intent, 'campus-facilities-canteen-parking');
  assert.match(parking.text, /UFMO/);

  const irreg = answerWithHeronBrain('Paano mag-enroll ang irregular student sa UMak?');
  assert.equal(irreg.intent, 'irregular-summer-prereq');
  assert.match(irreg.text, /OLEA/);

  const shiro = answerWithHeronBrain('Who created UMak One and is my data safe?');
  assert.equal(shiro.intent, 'creator-privacy');
  assert.match(shiro.text, /SHIRO/);
});

test('Ask Heron resolves all UMak downloadable forms directly with signed-in Google authuser binding', () => {
  const ctx = {
    student: {
      studentName: 'Juan Dela Cruz',
      studentNumber: 'K12345678',
      college: 'College of Computing and Information Sciences',
      program: 'BS Computer Science',
      yearLevel: '3rd Year',
      signedInGoogleEmail: 'jdelacruz.k12345678@umak.edu.ph',
    },
  };

  const qf06 = answerWithHeronBrain('Give me CLP-QF-06 form', [], 'en', new Date(), ctx);
  assert.equal(qf06.intent, 'form:clp-qf-06');
  assert.match(qf06.text, /docs\.google\.com\/document\/d\/11sZkx7-bvBlMZ5J9zxsg_O2aPucJO64T/);
  assert.match(qf06.text, /authuser=jdelacruz\.k12345678%40umak\.edu\.ph/);

  const medDental = answerWithHeronBrain('Give me the Medical and Dental Form link', [], 'en', new Date(), ctx);
  assert.equal(medDental.intent, 'form:clinic-medical-dental-form');
  assert.match(medDental.text, /drive\.google\.com\/file\/d\/1Wu5XXqwRYR9oaxTVLdOSQTgPPF12LCJN/);
  assert.match(medDental.text, /authuser=jdelacruz\.k12345678%40umak\.edu\.ph/);

  const erar = answerWithHeronBrain('Where is the ERAR form?', [], 'en', new Date(), ctx);
  assert.equal(erar.intent, 'form:registrar-erar');
  assert.match(erar.text, /drive\.google\.com\/file\/d\/17SWqyw5jJh3MgpLJW4IPhtabw5Y3mvrw/);

  const incForm = answerWithHeronBrain('Download UMak-UR-QF-16', [], 'en', new Date(), ctx);
  assert.equal(incForm.intent, 'form:registrar-inc-completion');
  assert.match(incForm.text, /drive\.google\.com\/file\/d\/1hacT6axnciK6SrckEi39qEPHuASwkRfh/);

  const clinicAll = answerWithHeronBrain('Show all Clinic forms', [], 'en', new Date(), ctx);
  assert.equal(clinicAll.intent, 'forms:clinic');
  assert.match(clinicAll.text, /Medical and Dental Form/);
  assert.match(clinicAll.text, /Grade 11/);

  const clpAll = answerWithHeronBrain('Show all CLP forms', [], 'en', new Date(), ctx);
  assert.equal(clpAll.intent, 'forms:clp');
  assert.match(clpAll.text, /clp@umak\.edu\.ph/);
});

test('Ask Heron computes weighted and unweighted UMak GWA accurately', () => {
  const weighted = answerWithHeronBrain('Compute my GWA: 1.25 (3 units), 1.5 (3 units), 1.75 (3 units)');
  assert.equal(weighted.intent, 'tool:gwa-calculator');
  assert.match(weighted.text, /`1\.50`/);
  assert.match(weighted.text, /9 total units/);
  assert.match(weighted.text, /Cum Laude/i);

  const unequal = answerWithHeronBrain('Calculate GWA: 1.0 (3), 2.0 (3), 1.5 (2)');
  assert.equal(unequal.intent, 'tool:gwa-calculator');
  // (3.0 + 6.0 + 3.0) / 8 = 1.50
  assert.match(unequal.text, /`1\.50`/);
  assert.match(unequal.text, /8 total units/);

  const plainTaglish = answerWithHeronBrain('Paki kwenta GWA ko: 1.25, 1.50, 1.25, 1.00');
  assert.equal(plainTaglish.intent, 'tool:gwa-calculator');
  assert.match(plainTaglish.text, /`1\.25`/);
});

test('Ask Heron drafts personalized UMak emails and request letters pre-filled with student context', () => {
  const ctx = {
    student: {
      studentName: 'Maria Santos',
      studentNumber: 'K20240011',
      college: 'College of Computing and Information Sciences',
      program: 'BS Information Technology',
      yearLevel: '2nd Year',
      signedInGoogleEmail: 'msantos.k20240011@umak.edu.ph',
    },
  };

  const itcDraft = answerWithHeronBrain('Draft an email to ITC for password reset', [], 'en', new Date(), ctx);
  assert.equal(itcDraft.intent, 'tool:draft-email-itc');
  assert.match(itcDraft.text, /itc_support@umak\.edu\.ph/);
  assert.match(itcDraft.text, /Maria Santos/);
  assert.match(itcDraft.text, /K20240011/);

  const excuseDraft = answerWithHeronBrain('Gawan mo ko ng excuse letter for absence', [], 'en', new Date(), ctx);
  assert.equal(excuseDraft.intent, 'tool:draft-excuse-letter');
  assert.match(excuseDraft.text, /Maria Santos/);
  assert.match(excuseDraft.text, /K20240011/);

  const promiDraft = answerWithHeronBrain('Draft a promissory note request letter', [], 'en', new Date(), ctx);
  assert.equal(promiDraft.intent, 'tool:draft-promissory-letter');
  assert.match(promiDraft.text, /accounting@umak\.edu\.ph/);
  assert.match(promiDraft.text, /Maria Santos/);

  const profile = answerWithHeronBrain('What is my student number?', [], 'en', new Date(), ctx);
  assert.equal(profile.intent, 'tool:my-profile');
  assert.match(profile.text, /K20240011/);
  assert.match(profile.text, /msantos\.k20240011@umak\.edu\.ph/);
});

test('Ask Heron knows CCIS, School of Law, UMak history/vision/mission, checklists, and live synced news', () => {
  const ccis = answerWithHeronBrain('Tell me about CCIS in UMak');
  assert.equal(ccis.intent, 'college-ccis');
  assert.match(ccis.text, /College of Computing and Information Sciences/);

  const law = answerWithHeronBrain('Does UMak have School of Law?');
  assert.equal(law.intent, 'college-extended-directory');
  assert.match(law.text, /Juris Doctor/);

  const history = answerWithHeronBrain('When was UMak founded?');
  assert.equal(history.intent, 'umak-history-identity');
  assert.match(history.text, /1972/);
  assert.match(history.text, /Herons/);

  const vision = answerWithHeronBrain("What is UMak's vision and mission?");
  assert.equal(vision.intent, 'umak-vision-mission');
  assert.match(vision.text, /Vision/i);
  assert.match(vision.text, /Mission/i);

  const checklist = answerWithHeronBrain('Give me an OJT pre-deployment checklist');
  assert.equal(checklist.intent, 'checklists-guide');
  assert.match(checklist.text, /CLP-QF-06/);

  const liveNews = [
    {
      id: 'umak-wp-9999',
      title: 'UMak Foundation Week Grand Heron Festival 2026',
      date: 'Dec 14, 2026',
      category: 'Campus Life' as const,
      summary: 'All colleges are invited to join the annual Foundation Week celebrations at the UMak Track Oval.',
      url: 'https://www.umak.edu.ph/foundation-week-2026/',
      sourceLabel: 'umak.edu.ph',
      readTime: '2 min read',
    },
  ];
  const latest = answerWithHeronBrain('What is the latest UMak news?', [], 'en', new Date(), {
    newsItems: liveNews,
  });
  assert.equal(latest.intent, 'news-advisories');
  assert.match(latest.text, /UMak Foundation Week Grand Heron Festival 2026/);

  const specificLive = answerWithHeronBrain('Grand Heron Festival 2026', [], 'en', new Date(), {
    newsItems: liveNews,
  });
  assert.equal(specificLive.intent, 'news:umak-wp-9999');
  assert.match(specificLive.text, /Track Oval/);
});

