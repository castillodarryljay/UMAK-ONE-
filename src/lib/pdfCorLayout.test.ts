import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPdfExtractionVariants, type TextItemLike } from './pdfCorLayout.ts';
import { parseCorText } from './academics.ts';

function item(str: string, x: number, y: number, width?: number): TextItemLike {
  return {
    str,
    transform: [1, 0, 0, 1, x, y],
    width: width ?? Math.max(4, str.length * 4.5),
  };
}

describe('pdfCorLayout', () => {
  it('reconstructs UMak 8-column COR with split/centered headers and wrapped rows into all 8 courses (23 units)', () => {
    const items: TextItemLike[] = [
      // Metadata above table
      item('UNIVERSITY OF MAKATI', 120, 760, 150),
      item('Academic Year & Semester', 300, 720, 110),
      item('2026-2027 - Second Semester', 420, 720, 130),
      item('Student No.', 300, 706, 55),
      item('A12549628', 420, 706, 55),
      item('Year Level', 300, 692, 50),
      item('Second Year', 420, 692, 60),
      item('Name', 40, 692, 30),
      item('CASTILLO, DARRYL JAY TUMOLAC', 100, 692, 160),
      item('Encoded Course(s)', 40, 668, 90),

      // Split & slightly centered column headers (e.g. "Course" + "Code", "Descriptive" + "Title", centered "Units"/"Days")
      item('CFN', 40, 650, 20),
      item('Course', 90, 650, 30),
      item('Code', 124, 650, 22),
      item('Descriptive', 162, 650, 48),
      item('Title', 214, 650, 20),
      item('Section', 304, 650, 34),
      item('Units', 362, 650, 22), // centered slightly right of "3.0" at x=354
      item('Time', 396, 650, 22),
      item('Days', 476, 650, 22), // centered slightly right of "S" at x=470
      item('Room', 514, 650, 26),

      // Row 1: GERPH
      item('A2260441', 40, 632, 42),
      item('GERPH', 90, 632, 32),
      item('READINGS IN THE PHILIPPINE HISTORY', 162, 632, 130),
      item('II-DINS', 302, 632, 32),
      item('3.0', 354, 632, 14),
      item('10:30 AM-01:30 PM', 394, 632, 70),
      item('S', 470, 632, 8),
      item('HPSB - 1009', 510, 632, 50),

      // Row 2: GEAH-GB
      item('A2260442', 40, 616, 42),
      item('GEAH-GB', 90, 616, 42),
      item('ARTS AND HUMANITIES (GREAT BOOKS)', 162, 616, 132),
      item('II-DINS', 302, 616, 32),
      item('3.0', 354, 616, 14),
      item('01:30 PM-04:30 PM', 394, 616, 70),
      item('S', 470, 616, 8),
      item('B3 - 415', 510, 616, 36),

      // Row 3: MODPHY (multi-time, multi-room wrapped line)
      item('A2260443', 40, 600, 42),
      item('MODPHY', 90, 600, 40),
      item('MODERN PHYSICS', 162, 600, 80),
      item('II-DINS', 302, 600, 32),
      item('3.0', 354, 600, 14),
      item('07:30 AM-09:30 AM,', 394, 600, 72),
      item('MTH', 470, 600, 20),
      item('B3 - 413, HPSB - 906', 510, 600, 78),
      item('07:30 AM-10:30 AM', 394, 589, 70),

      // Row 4: APPDET (wrapped title & time)
      item('A2260444', 40, 574, 42),
      item('APPDET', 90, 574, 38),
      item('APPLICATIONS DEVELOPMENT AND', 162, 574, 128),
      item('II-DINS', 302, 574, 32),
      item('3.0', 354, 574, 14),
      item('10:30 AM-12:30 PM,', 394, 574, 72),
      item('TF', 470, 574, 14),
      item('HPSB - 1004', 510, 574, 50),
      item('EMERGING TECHNOLOGIES', 162, 563, 110),
      item('10:30 AM-01:30 PM', 394, 563, 70),

      // Row 5: GEUS
      item('A2260445', 40, 548, 42),
      item('GEUS', 90, 548, 28),
      item('UNDERSTANDING THE SELF', 162, 548, 110),
      item('II-DINS', 302, 548, 32),
      item('3.0', 354, 548, 14),
      item('10:30 AM-12:00 PM', 394, 548, 70),
      item('MTH', 470, 548, 20),
      item('B3 - 414, HPSB - 1003', 510, 548, 82),

      // Row 6: INTPT (wrapped title & time)
      item('A2260446', 40, 532, 42),
      item('INTPT', 90, 532, 30),
      item('INTEGRATIVE PROGRAMMING AND', 162, 532, 130),
      item('II-DINS', 302, 532, 32),
      item('3.0', 354, 532, 14),
      item('07:30 AM-10:30 AM,', 394, 532, 72),
      item('TF', 470, 532, 14),
      item('HPSB - 1016', 510, 532, 50),
      item('TECHNOLOGIES', 162, 521, 70),
      item('07:30 AM-09:30 AM', 394, 521, 70),

      // Row 7: NETW2 (wrapped time & room)
      item('A2260447', 40, 506, 42),
      item('NETW2', 90, 506, 36),
      item('NETWORKING 2', 162, 506, 70),
      item('II-DINS', 302, 506, 32),
      item('3.0', 354, 506, 14),
      item('01:30 PM-04:30 PM,', 394, 506, 72),
      item('TF', 470, 506, 14),
      item('HPSB - 1006, HPSB -', 510, 506, 78),
      item('01:30 PM-03:30 PM', 394, 495, 70),
      item('1003', 510, 495, 22),

      // Row 8: PE 4 (3-line wrapped title & 2-line wrapped room)
      item('A2260448', 40, 480, 42),
      item('PE 4', 90, 480, 22),
      item('PHYSICAL ACTIVITIES TOWARD HEALTH AND', 162, 480, 134),
      item('II-DINS', 302, 480, 32),
      item('2.0', 354, 480, 14),
      item('01:00 PM-03:00 PM', 394, 480, 70),
      item('TH', 470, 480, 14),
      item('HPSB - Volleyball', 510, 480, 70),
      item('FITNESS 4 (PATHFIT 4) : SPORTS - TEAM', 162, 469, 130),
      item('Court E', 510, 469, 32),
      item('SPORTS', 162, 458, 36),

      // Footer
      item('Total Units:', 40, 438, 52),
      item('23.0', 354, 438, 20),
      item('NOTICE TO EVERY STUDENT', 320, 400, 120),
    ];

    const { structured } = buildPdfExtractionVariants(items);
    const lines = structured.split('\n');

    // "Encoded Course(s)" must appear only once (no duplicate heading)
    const encodedCount = lines.filter((ln) => /^Encoded Course\(s\)$/i.test(ln.trim())).length;
    assert.equal(encodedCount, 1);

    // "Total Units:" must come AFTER all course rows
    const pe4Idx = lines.findIndex((ln) => ln.includes('PE 4'));
    const totalIdx = lines.findIndex((ln) => ln.startsWith('Total Units:'));
    assert.ok(pe4Idx >= 0, 'Expected PE 4 row');
    assert.ok(totalIdx > pe4Idx, 'Expected Total Units footer after last course row');

    const parsed = parseCorText(structured);
    assert.equal(parsed.courses.length, 8);
    assert.equal(
      parsed.courses.reduce((sum, c) => sum + c.units, 0),
      23
    );
    assert.equal(parsed.meta.idNumber, 'A12549628');
    assert.equal(parsed.meta.schoolYear, 'AY 2026-2027');
    assert.equal(parsed.meta.semester, '2nd Semester');

    const modphy = parsed.courses.find((c) => c.code === 'MODPHY');
    assert.ok(modphy);
    assert.equal(modphy.slots.length, 2);
    assert.equal(modphy.slots[0].room, 'B3 - 413');
    assert.equal(modphy.slots[1].room, 'HPSB - 906');

    const netw2 = parsed.courses.find((c) => c.code === 'NETW2');
    assert.ok(netw2);
    assert.equal(netw2.slots.length, 2);
    assert.equal(netw2.slots[0].room, 'HPSB - 1006');
    assert.equal(netw2.slots[1].room, 'HPSB - 1003');

    const pe4 = parsed.courses.find((c) => c.code === 'PE 4');
    assert.ok(pe4);
    assert.equal(pe4.units, 2);
    assert.match(pe4.slots[0].room, /Volleyball Court E/i);
  });

  it('keeps headerless non-standard PDFs parseable via the plain row-by-row variant', () => {
    const items: TextItemLike[] = [
      item('UNIVERSITY OF MAKATI', 40, 760, 120),
      item('CS 301', 40, 700, 34),
      item('Software Engineering', 90, 700, 95),
      item('3', 200, 700, 8),
      item('III-BSCS', 225, 700, 42),
      item('M/W', 285, 700, 22),
      item('08:00AM-09:30AM', 320, 700, 75),
      item('HPSB 1005', 410, 700, 48),
      item('GE 108', 40, 682, 34),
      item('Ethics', 90, 682, 32),
      item('3', 200, 682, 8),
      item('III-BSCS', 225, 682, 42),
      item('F', 285, 682, 8),
      item('08:00AM-11:00AM', 320, 682, 75),
      item('ACAD 403', 410, 682, 45),
    ];

    const { plain } = buildPdfExtractionVariants(items);
    const parsed = parseCorText(plain);
    assert.equal(parsed.courses.length, 2);
    assert.equal(parsed.courses[0].code, 'CS 301');
    assert.equal(parsed.courses[1].code, 'GE 108');
  });
});
