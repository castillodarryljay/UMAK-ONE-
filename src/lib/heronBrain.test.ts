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
