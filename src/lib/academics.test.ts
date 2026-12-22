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
