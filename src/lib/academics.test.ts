import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_UMAK_COR_TEXT,
  classifyUmakStanding,
  computeCumulativeGwa,
  computeSemesterGwa,
  computeTargetGradeNeeded,
  detectScheduleConflicts,
  findFreeGaps,
  formatMinutesTo12h,
  generateScheduleIcs,
  getCurrentAndNextClass,
  getWeatherAlertsForSchedule,
  parseCorText,
  parseDaysToken,
  parseTimeRange,
  summarizeAttendance,
  type AcademicCourse,
} from './academics';

test('parseDaysToken handles single, slash-separated, compact, and range day formats', () => {
  assert.deepEqual(parseDaysToken('MWF'), ['MON', 'WED', 'FRI']);
  assert.deepEqual(parseDaysToken('TTH'), ['TUE', 'THU']);
  assert.deepEqual(parseDaysToken('M/W'), ['MON', 'WED']);
  assert.deepEqual(parseDaysToken('THU'), ['THU']);
  assert.deepEqual(parseDaysToken('MON-WED'), ['MON', 'TUE', 'WED']);
});

test('parseTimeRange handles AM/PM inference and 24-hour times', () => {
  assert.deepEqual(parseTimeRange('08:00AM-09:30AM'), { start: 480, end: 570 });
  assert.deepEqual(parseTimeRange('1:00-2:30PM'), { start: 780, end: 870 });
  assert.deepEqual(parseTimeRange('13:00-14:30'), { start: 780, end: 870 });
  assert.deepEqual(parseTimeRange('TBA'), { start: null, end: null });
  assert.equal(formatMinutesTo12h(780), '1:00 PM');
});

test('parseCorText extracts metadata, courses, schedules, rooms, instructors, and units from UMak COR text', () => {
  const result = parseCorText(SAMPLE_UMAK_COR_TEXT, {
    sourceFileName: 'sample-cor.pdf',
    mode: 'student',
  });

  assert.equal(result.courses.length, 6);
  assert.equal(result.meta.schoolYear, 'AY 2026-2027');
  assert.equal(result.meta.semester, '2nd Semester');
  assert.equal(result.meta.idNumber, 'K23456789');
  assert.equal(result.meta.totalUnits, 17);

  const cs301 = result.courses.find((c) => c.code === 'CS 301');
  assert.ok(cs301);
  assert.equal(cs301.units, 3);
  assert.equal(cs301.section, 'III-BSCS');
  assert.deepEqual(cs301.slots[0].days, ['MON', 'WED']);
  assert.equal(cs301.slots[0].startMinutes, 480);
  assert.equal(cs301.slots[0].room, 'HPSB 1005');
  assert.ok(cs301.instructor.includes('Maria Santos'));
});

test('parseCorText merges continuation lab lines into the previous subject', () => {
  const text = `
IT 201 Data Structures 3 II-BSIT M 08:00AM-10:00AM HPSB 1001 Prof. Cruz
W 01:00PM-04:00PM HPSB 1010 Prof. Cruz
  `;
  const result = parseCorText(text);
  assert.equal(result.courses.length, 1);
  assert.equal(result.courses[0].slots.length, 2);
  assert.deepEqual(result.courses[0].slots[1].days, ['WED']);
  assert.equal(result.courses[0].slots[1].room, 'HPSB 1010');
});

const REAL_UMAK_PIPE_COR = `
REPUBLIC OF THE PHILIPPINES
UNIVERSITY OF MAKATI
CERTIFICATE OF REGISTRATION
College  COLLEGE OF COMPUTING AND INFORMATION SCIENCES  Academic Year & Semester  2026-2027 - Second Semester
Program/Major  BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY  Year Level  Second Year
Name  CASTILLO, DARRYL JAY TUMOLAC  UMak Email  dcastillo.9628@umak.edu.ph
Address  7159 M.OCAMPO ST., PIO DEL PILAR, MAKATI CITY  Student No.  A12549628
Encoded Course(s)
A2260441 | GERPH | READINGS IN THE PHILIPPINE HISTORY | II-DINS | 3.0 | 10:30 AM-01:30 PM | S | HPSB - 1009
A2260442 | GEAH-GB | ARTS AND HUMANITIES (GREAT BOOKS) | II-DINS | 3.0 | 01:30 PM-04:30 PM | S | B3 - 415
A2260443 | MODPHY | MODERN PHYSICS | II-DINS | 3.0 | 07:30 AM-09:30 AM, 07:30 AM-10:30 AM | MTH | B3 - 413, HPSB - 906
A2260444 | APPDET | APPLICATIONS DEVELOPMENT AND EMERGING TECHNOLOGIES | II-DINS | 3.0 | 10:30 AM-12:30 PM, 10:30 AM-01:30 PM | TF | HPSB - 1004
A2260445 | GEUS | UNDERSTANDING THE SELF | II-DINS | 3.0 | 10:30 AM-12:00 PM | MTH | B3 - 414, HPSB - 1003
A2260446 | INTPT | INTEGRATIVE PROGRAMMING AND TECHNOLOGIES | II-DINS | 3.0 | 07:30 AM-10:30 AM, 07:30 AM-09:30 AM | TF | HPSB - 1016
A2260447 | NETW2 | NETWORKING 2 | II-DINS | 3.0 | 01:30 PM-04:30 PM, 01:30 PM-03:30 PM | TF | HPSB - 1006, HPSB - 1003
A2260448 | PE 4 | PHYSICAL ACTIVITIES TOWARD HEALTH AND FITNESS 4 (PATHFIT 4) : SPORTS - TEAM SPORTS | II-DINS | 2.0 | 01:00 PM-03:00 PM | TH | HPSB - Volleyball Court E
Total Units: 23.0
ASSESSMENT
Tuition Fee 46,000.00
NOTICE TO EVERY STUDENT
`;

test('parseCorText parses real UMak 8-column pipe-delimited COR with multi-time and multi-room splits', () => {
  const result = parseCorText(REAL_UMAK_PIPE_COR, {
    sourceFileName: 'umak-cor.pdf',
    mode: 'student',
  });

  assert.equal(result.courses.length, 8);
  assert.equal(result.meta.schoolYear, 'AY 2026-2027');
  assert.equal(result.meta.semester, '2nd Semester');
  assert.equal(result.meta.yearLevel, 'Second Year');
  assert.equal(result.meta.idNumber, 'A12549628');
  assert.equal(result.meta.totalUnits, 23);

  const modphy = result.courses.find((c) => c.code === 'MODPHY');
  assert.ok(modphy);
  assert.equal(modphy.slots.length, 2);
  assert.deepEqual(modphy.slots[0].days, ['MON']);
  assert.equal(modphy.slots[0].startMinutes, 450);
  assert.equal(modphy.slots[0].endMinutes, 570);
  assert.equal(modphy.slots[0].room, 'B3 - 413');
  assert.deepEqual(modphy.slots[1].days, ['THU']);
  assert.equal(modphy.slots[1].startMinutes, 450);
  assert.equal(modphy.slots[1].endMinutes, 630);
  assert.equal(modphy.slots[1].room, 'HPSB - 906');

  const appdet = result.courses.find((c) => c.code === 'APPDET');
  assert.ok(appdet);
  assert.equal(appdet.slots.length, 2);
  assert.deepEqual(appdet.slots[0].days, ['TUE']);
  assert.equal(appdet.slots[0].room, 'HPSB - 1004');
  assert.deepEqual(appdet.slots[1].days, ['FRI']);
  assert.equal(appdet.slots[1].endMinutes, 810);
  assert.equal(appdet.slots[1].room, 'HPSB - 1004');

  const geus = result.courses.find((c) => c.code === 'GEUS');
  assert.ok(geus);
  assert.equal(geus.slots.length, 2);
  assert.equal(geus.slots[0].room, 'B3 - 414');
  assert.equal(geus.slots[1].room, 'HPSB - 1003');
  assert.equal(geus.slots[0].startMinutes, 630);
  assert.equal(geus.slots[1].endMinutes, 720);

  const pe4 = result.courses.find((c) => c.code === 'PE 4');
  assert.ok(pe4);
  assert.equal(pe4.units, 2);
  assert.deepEqual(pe4.slots[0].days, ['THU']);
  assert.equal(pe4.slots[0].room, 'HPSB - Volleyball Court E');
});

test('parseCorText parses wrapped multi-line whitespace UMak COR blocks without pipes', () => {
  const wrapped = `
Academic Year & Semester: 2026-2027 - Second Semester
Year Level: Second Year
Student No.: A12549628
Encoded Course(s)
MALE   April 06, 2003
CFN Course Code Descriptive Title Section Units Time Days Room
A2260441 GERPH READINGS IN THE PHILIPPINE HISTORY II-DINS 3.0 10:30 AM-O1:130PM S HPSB - 1009
A2260442 GEAH-GB ARTS AND HUMANITIES (GREAT BOOKS) II-DINS 3.0 01:30 PM-04:30 PM S B3 - 415
A2260443 MODPHY MODERN PHYSICS II-DINS 3.0 07:30 AM-09:30 AM,
07:30 AM-10:30 AM MTH B3 - 413, HPSB - 906
A2260444 APPDET APPLICATIONS DEVELOPMENT AND
EMERGING TECHNOLOGIES II-DINS 3.0 10:30 AM-12:30 PM, 10:30 AM-01:30 PM TF HPSB - 1004
A2260445 GEUS UNDERSTANDING THE SELF II-DINS 3.0 10:30 AM-12:00 PM MTH B3 - 414,
HPSB - 1003
A2260446 INTPT INTEGRATIVE PROGRAMMING AND
TECHNOLOGIES II-DINS 3.0 07:30 AM-10:30 AM, 07:30 AM-09:30 AM TF HPSB - 1016
A2260447 NETW2 NETWORKING 2 II-DINS 3.0 01:30 PM-04:30 PM,
01:30 PM-03:30 PM TF HPSB - 1006, HPSB - 1003
A2260448 PE 4 PHYSICAL ACTIVITIES TOWARD HEALTH AND
FITNESS 4 (PATHFIT 4) : SPORTS - TEAM SPORTS II-DINS 2.0 01:00 PM-03:00 PM TH HPSB - Volleyball Court E
Total Units: 23.0
  `;
  const result = parseCorText(wrapped);
  assert.equal(result.courses.length, 8);
  assert.equal(result.meta.totalUnits, 23);
  const netw2 = result.courses.find((c) => c.code === 'NETW2');
  assert.ok(netw2);
  assert.equal(netw2.slots.length, 2);
  assert.equal(netw2.slots[0].room, 'HPSB - 1006');
  assert.equal(netw2.slots[1].room, 'HPSB - 1003');
  const pe4 = result.courses.find((c) => c.code === 'PE 4');
  assert.ok(pe4);
  assert.equal(pe4.units, 2);
});

test('parseCorText recovers OCR-noisy UMak pipe rows with missing decimals and swapped characters', () => {
  const noisy = `
Encoded Course(s)
A2260443 | MODPHY | MODERN PHYSICS | Il-DINS | 30 | O7:30 AM-09:30 AM, 07:3O AM-10:30 AN | M7H | B3 - 413, HPSB - 906
A2260444 | APPDET | APPLICATIONS DEVELOPMENT | II-DINS | 30 | 10:30 AM-12:30 PM, 10:30 AM-01:30 PM | TE | HPSB - 1004
Total Units: 6.0
  `;
  const result = parseCorText(noisy);
  assert.equal(result.courses.length, 2);
  assert.equal(result.courses[0].units, 3);
  assert.equal(result.courses[0].section, 'II-DINS');
  assert.equal(result.courses[0].slots.length, 2);
  assert.deepEqual(result.courses[0].slots[0].days, ['MON']);
  assert.deepEqual(result.courses[0].slots[1].days, ['THU']);
  assert.deepEqual(result.courses[1].slots[0].days, ['TUE']);
  assert.deepEqual(result.courses[1].slots[1].days, ['FRI']);
});

test('parseCorText extracts all 8 courses, exact times, days, and clean rooms from real Tesseract OCR screenshot text', () => {
  const realOcr = `
College COLLEGE OF COMPUTING AND INFORMATION Academic Year & Semester 2026-2027 - Second Semester
SCIENCES
Program/Major BACHELOR OF SCIENCE IN INFORMATION Year Level Second Year
TECHNOLOGY UMak Email dcastillo.9628 @umak.edu.ph
Name CASTILLO, DARRYL JAY TUMOLAC Student No. A12549628
Encoded Course(s)
CFN Course Code Descriptive Title Section Units Time Days Room
A2260441 GERPH READINGS IN THE PHILIPPINE HISTORY II-DINS 3.0 10:30 AM-01:30 PM S HPSB - 1009
A2260442 GEAH-GB ARTS AND HUMANITIES (GREAT BOOKS) II-DINS 30 Ot30PM-04:30PM S B3 -415
A2260443 MODPHY MODERN PHYSICS II-DINS 3.0 07:30 AM-09:30 AM, MTH B3 - 413, HPSB - 906
07:30 AM-10:30 AM
A2260444 APPDET APPLICATIONS DEVELOPMENT AND II-DINS 3.0 10:30 AM-12230PM, TF HPSB - 1004
EMERGING TECHNOLOGIES 10:30 AM-01:30 PM
A2260445 GEUS UNDERSTANDING THE SELF II-DINS 3.0 10:30 AM-12.00 PM MTH B3 - 414, HPSB - 1003
A2260446 INTPT INTEGRATIVE PROGRAMMING AND II-DINS 3.0 07:30 AM-10:30 AM, TF HPSB - 1016
TECHNOLOGIES 07:30 AM-09:30 AM
A2260447 NETW2 NETWORKING 2 II-DINS 30 Ot30PM-04:30PM, TF HPSB - 1006, HPSB -
01:30 PM-03:30 PM 1003
A2260448 PE 4 PHYSICAL ACTIVITIES TOWARD HEALTH AND [I-DINS 20 0100 PM-03:00PM TH HPSB - Volleyball
FITNESS 4 (PATHFIT 4) : SPORTS - TEAM Court E
SPORTS
Total Units: 23.0
  `;
  const result = parseCorText(realOcr);
  assert.equal(result.courses.length, 8);
  assert.equal(result.meta.totalUnits, 23);
  assert.equal(result.meta.schoolYear, 'AY 2026-2027');
  assert.equal(result.meta.semester, '2nd Semester');
  assert.equal(result.meta.yearLevel, 'Second Year');
  assert.equal(result.meta.idNumber, 'A12549628');

  const geah = result.courses.find((c) => c.code === 'GEAH-GB');
  assert.ok(geah);
  assert.equal(geah.units, 3);
  assert.equal(geah.slots[0].startMinutes, 810); // 1:30 PM
  assert.equal(geah.slots[0].endMinutes, 990); // 4:30 PM
  assert.equal(geah.slots[0].room, 'B3 - 415');

  const modphy = result.courses.find((c) => c.code === 'MODPHY');
  assert.ok(modphy);
  assert.equal(modphy.slots.length, 2);
  assert.deepEqual(modphy.slots[0].days, ['MON']);
  assert.equal(modphy.slots[0].startMinutes, 450);
  assert.equal(modphy.slots[0].endMinutes, 570);
  assert.equal(modphy.slots[0].room, 'B3 - 413');
  assert.deepEqual(modphy.slots[1].days, ['THU']);
  assert.equal(modphy.slots[1].startMinutes, 450);
  assert.equal(modphy.slots[1].endMinutes, 630);
  assert.equal(modphy.slots[1].room, 'HPSB - 906');

  const appdet = result.courses.find((c) => c.code === 'APPDET');
  assert.ok(appdet);
  assert.equal(appdet.title, 'APPLICATIONS DEVELOPMENT AND EMERGING TECHNOLOGIES');
  assert.equal(appdet.slots.length, 2);
  assert.equal(appdet.slots[0].room, 'HPSB - 1004');
  assert.equal(appdet.slots[1].room, 'HPSB - 1004');
  assert.equal(appdet.slots[1].endMinutes, 810);

  const intpt = result.courses.find((c) => c.code === 'INTPT');
  assert.ok(intpt);
  assert.equal(intpt.title, 'INTEGRATIVE PROGRAMMING AND TECHNOLOGIES');
  assert.equal(intpt.slots.length, 2);
  assert.equal(intpt.slots[0].startMinutes, 450);
  assert.equal(intpt.slots[0].endMinutes, 630);
  assert.equal(intpt.slots[1].startMinutes, 450);
  assert.equal(intpt.slots[1].endMinutes, 570);

  const netw2 = result.courses.find((c) => c.code === 'NETW2');
  assert.ok(netw2);
  assert.equal(netw2.slots.length, 2);
  assert.equal(netw2.slots[0].room, 'HPSB - 1006');
  assert.equal(netw2.slots[1].room, 'HPSB - 1003');

  const pe4 = result.courses.find((c) => c.code === 'PE 4');
  assert.ok(pe4);
  assert.equal(
    pe4.title,
    'PHYSICAL ACTIVITIES TOWARD HEALTH AND FITNESS 4 (PATHFIT 4) : SPORTS - TEAM SPORTS'
  );
  assert.equal(pe4.section, 'II-DINS');
  assert.equal(pe4.units, 2);
  assert.equal(pe4.slots[0].startMinutes, 780);
  assert.equal(pe4.slots[0].endMinutes, 900);
  assert.equal(pe4.slots[0].room, 'HPSB - Volleyball Court E');
  assert.ok(!pe4.slots[0].room.includes('01')); // never corrupted with digits!
});

test('parseCorText recovers noisy compressed mobile COR OCR glitches (O0730AM, PEA, 83-415, HPSE, Volieyball)', () => {
  const compressedOcr = `
Academic Year & Semester: 2026-2027 - Second Semester
Encoded Course(s)
CFN Course Code Descriptive Title Section Units Time Days Room
A2260442 GEAH-GB ARTS AND HUMANITIES (GREAT BOOKS) II-DINS 30 01:30 PM-04:30 PM S 83-415
A2260443 MODPHY MODERN PHYSICS II-DINS 30 O0730AM-09:30 AM, MTH B3 - 413, HPSB - 906
07:30 AM-10:30 AM
A2260444 APPDET APPLICATIONS DEVELOPMENT AND II-DINS 30 10:30 AM-12:30 PM, TF HPSE - 1004
EMERGING TECHNOLOGIES 10:30 AM-01:30 PM
A2260448 PEA PHYSICAL ACTIVITIES TOWARD HEALTH AND |I-DINS 20 0100 PM-03.00PM TH HPSB - Volieyball
FITNESS 4 (PATHFIT 4) : SPORTS - TEAM Court E
SPORTS
Total Units: 11.0
  `;
  const result = parseCorText(compressedOcr);
  assert.equal(result.courses.length, 4);
  assert.equal(result.meta.totalUnits, 11);

  const geah = result.courses.find((c) => c.code === 'GEAH-GB');
  assert.ok(geah);
  assert.equal(geah.slots[0].room, 'B3 - 415');

  const modphy = result.courses.find((c) => c.code === 'MODPHY');
  assert.ok(modphy);
  assert.equal(modphy.slots.length, 2);
  assert.deepEqual(modphy.slots[0].days, ['MON']);
  assert.equal(modphy.slots[0].startMinutes, 450);
  assert.equal(modphy.slots[0].endMinutes, 570);
  assert.deepEqual(modphy.slots[1].days, ['THU']);
  assert.equal(modphy.slots[1].endMinutes, 630);

  const appdet = result.courses.find((c) => c.code === 'APPDET');
  assert.ok(appdet);
  assert.equal(appdet.title, 'APPLICATIONS DEVELOPMENT AND EMERGING TECHNOLOGIES');
  assert.equal(appdet.slots[0].room, 'HPSB - 1004');

  const pe4 = result.courses.find((c) => c.code === 'PE 4');
  assert.ok(pe4);
  assert.equal(pe4.section, 'II-DINS');
  assert.equal(pe4.units, 2);
  assert.equal(pe4.slots[0].startMinutes, 780);
  assert.equal(pe4.slots[0].endMinutes, 900);
  assert.equal(pe4.slots[0].room, 'HPSB - Volleyball Court E');
});

test('detectScheduleConflicts and findFreeGaps identify overlaps and breaks accurately', () => {
  const parsed = parseCorText(`
CS 101 Intro 3 I-A M 08:00AM-10:00AM RM 101
CS 102 Logic 3 I-A M 09:30AM-11:00AM RM 102
CS 103 Math 3 I-A M 01:00PM-02:30PM RM 103
  `);
  const conflicts = detectScheduleConflicts(parsed.courses);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].overlapStart, 570);
  assert.equal(conflicts[0].overlapEnd, 600);

  const gaps = findFreeGaps(parsed.courses, 'MON', 45);
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].durationMinutes, 120);
});

test('getCurrentAndNextClass detects ongoing and upcoming classes in Asia/Manila time', () => {
  const courses: AcademicCourse[] = [
    {
      id: 'c1',
      code: 'CS 301',
      title: 'Software Engineering',
      units: 3,
      section: 'III-A',
      instructor: 'Prof. Santos',
      colorId: 'royal',
      slots: [{ id: 's1', days: ['MON'], startMinutes: 480, endMinutes: 570, room: 'HPSB 1005' }],
      grade: '',
      maxAbsences: 3,
    },
    {
      id: 'c2',
      code: 'CS 302',
      title: 'Operating Systems',
      units: 3,
      section: 'III-A',
      instructor: 'Prof. Reyes',
      colorId: 'gold',
      slots: [{ id: 's2', days: ['MON'], startMinutes: 600, endMinutes: 690, room: 'HPSB 1008' }],
      grade: '',
      maxAbsences: 3,
    },
  ];
  // 2026-12-21T00:30:00Z = Monday 08:30 AM PHT
  const now = new Date('2026-12-21T00:30:00Z');
  const { current, next } = getCurrentAndNextClass(courses, now);
  assert.equal(current?.course.code, 'CS 301');
  assert.equal(current?.minutesDelta, 60);
  assert.equal(next?.course.code, 'CS 302');
  assert.equal(next?.status, 'upcoming-today');
  assert.equal(next?.minutesDelta, 90);
});

test('GWA, cumulative GWA, standing classification, and target simulator work accurately', () => {
  const courses: AcademicCourse[] = [
    { id: '1', code: 'A', title: 'A', units: 3, section: '', instructor: '', colorId: 'royal', slots: [], grade: '1.25', maxAbsences: 3 },
    { id: '2', code: 'B', title: 'B', units: 3, section: '', instructor: '', colorId: 'gold', slots: [], grade: '1.50', maxAbsences: 3 },
    { id: '3', code: 'C', title: 'C', units: 3, section: '', instructor: '', colorId: 'emerald', slots: [], grade: 'INC', maxAbsences: 3 },
  ];
  const sem = computeSemesterGwa(courses);
  assert.equal(sem.totalUnits, 9);
  assert.equal(sem.gradedUnits, 6);
  assert.equal(sem.ungradedUnits, 3);
  assert.equal(sem.gwa, 1.375);
  assert.equal(classifyUmakStanding(sem.gwa).standingTone, 'emerald');

  const cum = computeCumulativeGwa(30, 1.6, sem);
  assert.ok(cum !== null && cum < 1.6 && cum > 1.5);

  const target = computeTargetGradeNeeded(sem.weightedSum, sem.gradedUnits, sem.ungradedUnits, 1.5);
  assert.equal(target.status, 'achievable');
  assert.equal(target.requiredAvg, 1.75);
});

test('summarizeAttendance accounts for 3 lates = 1 absence equivalent', () => {
  const sum = summarizeAttendance(
    [
      { id: '1', courseId: 'c1', date: '2026-12-01', status: 'present', note: '' },
      { id: '2', courseId: 'c1', date: '2026-12-02', status: 'late', note: '' },
      { id: '3', courseId: 'c1', date: '2026-12-03', status: 'late', note: '' },
      { id: '4', courseId: 'c1', date: '2026-12-04', status: 'late', note: '' },
      { id: '5', courseId: 'c1', date: '2026-12-05', status: 'absent', note: '' },
    ],
    3
  );
  assert.equal(sum.equivalentAbsences, 2);
  assert.equal(sum.remaining, 1);
  assert.equal(sum.riskLevel, 'caution');
});

test('generateScheduleIcs emits valid RFC 5545 recurring events with 15-min reminders', () => {
  const parsed = parseCorText(SAMPLE_UMAK_COR_TEXT);
  const ics = generateScheduleIcs(parsed.courses, parsed.meta, new Date('2026-12-21T00:00:00Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE'));
  assert.ok(ics.includes('TRIGGER:-PT15M'));
  assert.ok(ics.endsWith('END:VCALENDAR'));
});

test('getWeatherAlertsForSchedule flags high rain chance around today classes', () => {
  const courses: AcademicCourse[] = [
    {
      id: 'c1',
      code: 'PE 304',
      title: 'Team Sports',
      units: 2,
      section: 'III-A',
      instructor: 'Prof. V',
      colorId: 'emerald',
      slots: [{ id: 's1', days: ['MON'], startMinutes: 600, endMinutes: 720, room: 'GYM' }],
      grade: '',
      maxAbsences: 3,
    },
  ];
  const now = new Date('2026-12-21T00:00:00Z'); // Monday 08:00 AM PHT
  const alerts = getWeatherAlertsForSchedule(courses, {
    updatedAt: now.toISOString(),
    source: 'open-meteo-live',
    sourceLabel: 'Open-Meteo',
    locationLabel: 'UMak',
    current: {
      time: '2026-12-21T08:00',
      temperatureC: 28,
      heatIndexC: 35,
      humidityPct: 80,
      precipitationMm: 0,
      rainMm: 0,
      weatherCode: 2,
      conditionLabel: 'Partly Cloudy',
      conditionLabelFil: 'Bahagyang Maulap',
      iconKind: 'partly-cloudy',
      cloudCoverPct: 50,
      windSpeedKmh: 8,
      windGustsKmh: 14,
      isDay: true,
    },
    hourly: [
      { time: '2026-12-21T08:00', hourLabel: 'Now', temperatureC: 28, heatIndexC: 35, precipitationProbPct: 20, precipitationMm: 0, weatherCode: 2, conditionLabel: 'Partly Cloudy', iconKind: 'partly-cloudy' },
      { time: '2026-12-21T09:00', hourLabel: '9 AM', temperatureC: 29, heatIndexC: 35, precipitationProbPct: 30, precipitationMm: 0, weatherCode: 2, conditionLabel: 'Partly Cloudy', iconKind: 'partly-cloudy' },
      { time: '2026-12-21T10:00', hourLabel: '10 AM', temperatureC: 27, heatIndexC: 33, precipitationProbPct: 80, precipitationMm: 4, weatherCode: 63, conditionLabel: 'Moderate Rain', iconKind: 'rain' },
    ],
    daily: [],
    advisory: {
      severity: 'caution',
      title: 'Rain',
      titleFil: 'Ulan',
      message: '',
      messageFil: '',
      tip: '',
      tipFil: '',
      badgeLabel: 'Rain',
      badgeLabelFil: 'Ulan',
      heatLevel: 'extreme-caution',
      heatLabel: 'Extreme Caution',
      heatLabelFil: 'Matinding Init',
    },
    advisories: [],
    advisoriesUpdatedAt: null,
  }, now);

  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].severity, 'warning');
  assert.ok(alerts[0].message.includes('80%'));
});
