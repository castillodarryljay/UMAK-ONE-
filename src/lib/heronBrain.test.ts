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
