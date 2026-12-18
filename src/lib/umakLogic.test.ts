import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveStudentIdentity,
  generateDeterministicQrMatrix,
  getScanToPayStatus,
  getTimeGreeting,
  isTeacherRole,
  searchGlobalResources,
  validateStudentNumber,
} from './umakLogic';
import { UMAK_LINKS } from '../data/links';
import { CAMPUS_OFFICES, CAMPUS_UNITS } from '../data/campus';
import { INITIAL_NEWS_ITEMS } from '../data/news';

test('Scan to Pay is open on weekday between 8:00 AM and 3:00 PM PHT', () => {
  // Monday 10:30 AM PHT = 02:30 UTC
  const mondayMorning = new Date('2026-12-14T02:30:00Z');
  const status = getScanToPayStatus(mondayMorning);
  assert.equal(status.isOpen, true);
  assert.match(status.detailLabel, /Closes in/);
});

test('Scan to Pay is closed on weekday after 3:00 PM PHT and on weekends', () => {
  // Monday 3:05 PM PHT = 07:05 UTC
  const mondayAfternoon = new Date('2026-12-14T07:05:00Z');
  assert.equal(getScanToPayStatus(mondayAfternoon).isOpen, false);

  // Saturday 10:00 AM PHT = 02:00 UTC
  const saturdayMorning = new Date('2026-12-12T02:00:00Z');
  const satStatus = getScanToPayStatus(saturdayMorning);
  assert.equal(satStatus.isOpen, false);
  assert.match(satStatus.detailLabel, /Weekend/);
});

test('Student number validation rejects empty input and normalizes valid IDs', () => {
  assert.equal(validateStudentNumber('   ').valid, false);
  assert.equal(validateStudentNumber('a').valid, false);
  const ok = validateStudentNumber(' k12345678 ');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'K12345678');
});

test('Greetings localize accurately for English and Filipino', () => {
  assert.equal(getTimeGreeting(9, 'en'), 'Good morning');
  assert.equal(getTimeGreeting(14, 'en'), 'Good afternoon');
  assert.equal(getTimeGreeting(20, 'en'), 'Good evening');
  assert.equal(getTimeGreeting(9, 'fil'), 'Magandang umaga');
  assert.equal(getTimeGreeting(14, 'fil'), 'Magandang hapon');
  assert.equal(getTimeGreeting(20, 'fil'), 'Magandang gabi');
});

test('Global search finds services, forms, colleges, and offices by keyword', () => {
  const oleaResults = searchGlobalResources('OLEA', {
    links: UMAK_LINKS,
    units: CAMPUS_UNITS,
    offices: CAMPUS_OFFICES,
    news: INITIAL_NEWS_ITEMS,
  });
  assert.ok(oleaResults.some((r) => r.refId === 'olea' && r.type === 'service'));

  const calResults = searchGlobalResources('cal@umak.edu.ph', {
    links: UMAK_LINKS,
    units: CAMPUS_UNITS,
    offices: CAMPUS_OFFICES,
    news: INITIAL_NEWS_ITEMS,
  });
  assert.ok(calResults.some((r) => r.refId === 'cal' && r.type === 'college'));

  const rvfResults = searchGlobalResources('Residency', {
    links: UMAK_LINKS,
    units: CAMPUS_UNITS,
    offices: CAMPUS_OFFICES,
    news: INITIAL_NEWS_ITEMS,
  });
  assert.ok(rvfResults.some((r) => r.refId === 'form-rvf'));
});

test('Deterministic QR matrix and student identity are stable across calls', () => {
  const idA = deriveStudentIdentity('K20260001');
  const idB = deriveStudentIdentity('k20260001');
  assert.deepEqual(idA, idB);

  const qr1 = generateDeterministicQrMatrix('UMAK:K20260001', 21);
  const qr2 = generateDeterministicQrMatrix('UMAK:K20260001', 21);
  assert.equal(qr1.length, 21);
  assert.deepEqual(qr1, qr2);
  // Finder pattern corner cell must be true
  assert.equal(qr1[0][0], true);
});

test('Teacher/Faculty validation, identity derivation, and role detection work cleanly', () => {
  const emptyTeacher = validateStudentNumber('  ', 'teacher');
  assert.equal(emptyTeacher.valid, false);
  assert.match(emptyTeacher.error ?? '', /faculty/i);

  const validTeacher = validateStudentNumber(' f-2026-0142 ', 'teacher');
  assert.equal(validTeacher.valid, true);
  assert.equal(validTeacher.normalized, 'F-2026-0142');

  const teacherId = deriveStudentIdentity('F-2026-0142', 'Prof. Maria Santos', 'teacher');
  assert.equal(teacherId.displayName, 'Prof. Maria Santos');
  assert.equal(teacherId.yearLevel, 'Faculty / Teacher');
  assert.equal(teacherId.status, 'Faculty · AY 2026–2027');
  assert.equal(isTeacherRole(teacherId.yearLevel), true);
  assert.equal(isTeacherRole('Full-Time Faculty'), true);
  assert.equal(isTeacherRole('3rd Year'), false);
  assert.equal(isTeacherRole(null), false);
});
