import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CAMPUS_UNITS } from '../data/campus';
import {
  clampPhotoBox,
  matchKnownUmakCollegeAcronym,
  normalizeExtractedBackDetails,
  normalizeExtractedFrontDetails,
  parseGeminiJsonText,
  parseUmakIdBackOcrText,
  parseUmakIdFrontOcrText,
  resolveCollegeFromAcronym,
  splitUmakIdDisplayName,
  UMAK_ID_COLLEGE_OPTIONS,
} from './umakIdPreset';
import { detectUmakPortraitBox } from './umakIdPortrait';

describe('umakIdPreset pure helpers', () => {
  it('resolves known UMak college acronyms and full names accurately without confusing CCIS with CCS', () => {
    const ccis = resolveCollegeFromAcronym('ccis');
    assert.equal(ccis.acronym, 'CCIS');
    assert.equal(ccis.fullName, 'College of Computing and Information Sciences');

    const cbfs = resolveCollegeFromAcronym('College of Business and Financial Science');
    assert.equal(cbfs.acronym, 'CBFS');

    const fallback = resolveCollegeFromAcronym('');
    assert.equal(fallback.acronym, 'CCIS');

    const cos = resolveCollegeFromAcronym('COS');
    assert.equal(cos.acronym, 'COS');
    assert.equal(cos.fullName, 'College of Science');

    const sol = resolveCollegeFromAcronym('SOL');
    assert.equal(sol.acronym, 'SOL');
    assert.equal(sol.fullName, 'School of Law');

    const iad = resolveCollegeFromAcronym('IAD');
    assert.equal(iad.acronym, 'IAD');
    assert.equal(iad.fullName, 'Institute of Arts and Design');

    const idem = resolveCollegeFromAcronym('IDEM');
    assert.equal(idem.acronym, 'IDEM');
    assert.equal(idem.fullName, 'Institute for Disaster and Emergency Management');
  });

  it('includes COS, SOL, and all official UMak colleges, schools, and institutes in CAMPUS_UNITS and Digital ID options', () => {
    const expectedAcronyms = [
      'CCIS',
      'COS',
      'CBFS',
      'CITE',
      'CGPP',
      'CHK',
      'CTHM',
      'CET',
      'CLASS',
      'CAL',
      'COAHS',
      'CCAPS',
      'SOL',
      'IOA',
      'IAD',
      'ION',
      'IOP',
      'IIHS',
      'ITEST',
      'ISDNB',
      'IDEM',
      'HSU',
    ];
    const campusAcronyms = new Set(CAMPUS_UNITS.map((u) => u.acronym.toUpperCase()));
    const idAcronyms = new Set(UMAK_ID_COLLEGE_OPTIONS.map((o) => o.acronym.toUpperCase()));

    for (const code of expectedAcronyms) {
      assert.ok(campusAcronyms.has(code), `CAMPUS_UNITS missing ${code}`);
      assert.ok(idAcronyms.has(code), `UMAK_ID_COLLEGE_OPTIONS missing ${code}`);
    }

    const solUnit = CAMPUS_UNITS.find((u) => u.id === 'sol');
    assert.equal(solUnit?.type, 'School');

    // Program inference fallback when slate band is glare-obscured
    const inferredCos = parseUmakIdFrontOcrText({
      collegeText: '',
      studentNumberText: 'K12463975',
      nameProgramText: 'YVEIN CATALINE\nSUBERON\nBACHELOR OF SCIENCE IN PSYCHOLOGY',
    });
    assert.equal(inferredCos.collegeAcronym, 'COS');
    assert.equal(inferredCos.collegeFullName, 'College of Science');
  });

  it('wires all 17 official UMak college logos (including CCIS) to real files in public/college-logos/', () => {
    const unitsWithLogos = CAMPUS_UNITS.filter((u) => Boolean(u.logoUrl));
    assert.equal(unitsWithLogos.length, 17);

    for (const unit of unitsWithLogos) {
      assert.ok(
        unit.logoUrl!.startsWith('/college-logos/') && unit.logoUrl!.endsWith('.png'),
        `Invalid logoUrl format for ${unit.id}: ${unit.logoUrl}`
      );
      const diskPath = path.resolve(process.cwd(), 'public', unit.logoUrl!.slice(1));
      assert.ok(fs.existsSync(diskPath), `Missing logo file on disk for ${unit.id}: ${diskPath}`);
      assert.ok(fs.statSync(diskPath).size > 1000, `Logo file unexpectedly empty for ${unit.id}`);

      const idOption = UMAK_ID_COLLEGE_OPTIONS.find(
        (opt) => opt.acronym === unit.acronym.toUpperCase()
      );
      assert.equal(idOption?.logoUrl, unit.logoUrl);
    }
  });

  it('maps every college, school, institute, and HSU in CAMPUS_UNITS to a verified official umak.edu.ph page', () => {
    assert.equal(CAMPUS_UNITS.length, 22);

    const expectedOfficialUrls: Record<string, string> = {
      ccs: 'https://www.umak.edu.ph/academics/college/ccis/',
      cos: 'https://www.umak.edu.ph/academics/college/science/',
      cbfs: 'https://www.umak.edu.ph/academics/college/business/',
      cite: 'https://www.umak.edu.ph/academics/college/cite/',
      cgpp: 'https://www.umak.edu.ph/academics/college/cgpp/',
      chk: 'https://www.umak.edu.ph/academics/college/chk/',
      cthm: 'https://www.umak.edu.ph/academics/college/cthm/',
      cet: 'https://www.umak.edu.ph/academics/college/cet/',
      class: 'https://www.umak.edu.ph/academics/college/liberal-arts/',
      cal: 'https://www.umak.edu.ph/academics/college/iad/',
      coahs: 'https://www.umak.edu.ph/admissions/programofferings/',
      ccaps: 'https://www.umak.edu.ph/academics/college/ccaps/',
      sol: 'https://www.umak.edu.ph/academics/college/school-of-law/',
      ioa: 'https://www.umak.edu.ph/academics/college/accountancy/',
      iad: 'https://www.umak.edu.ph/academics/college/iad/',
      ion: 'https://www.umak.edu.ph/academics/college/ion/',
      iop: 'https://www.umak.edu.ph/academics/college/iop/',
      iihs: 'https://www.umak.edu.ph/academics/college/iihs/',
      itest: 'https://www.umak.edu.ph/academics/college/itest/',
      isdnb: 'https://www.umak.edu.ph/academics/college/isdnb/',
      idem: 'https://www.umak.edu.ph/academics/college/idem/',
      hsu: 'https://www.umak.edu.ph/academics/college/cite/hsu/',
    };

    for (const unit of CAMPUS_UNITS) {
      assert.ok(unit.url, `Missing official url for ${unit.id}`);
      const parsed = new URL(unit.url);
      assert.equal(parsed.protocol, 'https:');
      assert.equal(parsed.hostname, 'www.umak.edu.ph');
      assert.ok(
        !unit.url.includes('/academics/colleges/'),
        `Unit ${unit.id} still uses broken plural /academics/colleges/ URL`
      );
      assert.ok(
        !parsed.searchParams.has('p'),
        `Unit ${unit.id} still uses legacy WordPress ?p= URL: ${unit.url}`
      );
      assert.equal(
        unit.url,
        expectedOfficialUrls[unit.id],
        `Unexpected official url for ${unit.id}`
      );
    }
  });

  it('matches noisy OCR college acronyms accurately and preserves CCIS over CCS', () => {
    assert.equal(matchKnownUmakCollegeAcronym('CCIS'), 'CCIS');
    assert.equal(matchKnownUmakCollegeAcronym('CC1S'), 'CCIS');
    assert.equal(matchKnownUmakCollegeAcronym('CC|S'), 'CCIS');
    assert.equal(matchKnownUmakCollegeAcronym('  cbfs  '), 'CBFS');
    assert.equal(matchKnownUmakCollegeAcronym('COAHS'), 'COAHS');
  });

  it('clamps normalized 0..1 and 0..1000 Gemini photo bounding boxes safely', () => {
    const unitBox = clampPhotoBox({ x: 0.45, y: 0.25, width: 0.42, height: 0.3 });
    assert.ok(unitBox);
    assert.equal(unitBox.x, 0.45);
    assert.equal(unitBox.width, 0.42);

    const milliBox = clampPhotoBox({ x: 460, y: 240, width: 410, height: 300 });
    assert.ok(milliBox);
    assert.ok(Math.abs(milliBox.x - 0.46) < 0.001);
    assert.ok(Math.abs(milliBox.height - 0.3) < 0.001);

    assert.equal(clampPhotoBox({ x: 0.1, y: 0.1, width: 0.01, height: 0.01 }), null);
    assert.equal(clampPhotoBox(null), null);
  });

  it('normalizes extracted Front UMak ID details cleanly', () => {
    const front = normalizeExtractedFrontDetails({
      fullName: '  DARRYL JAY T. CASTILLO  ',
      studentNumber: 'a12549628',
      collegeAcronym: 'CCIS',
      program: 'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY',
      photoBox: { x: 0.5, y: 0.24, width: 0.38, height: 0.28 },
    });

    assert.equal(front.fullName, 'DARRYL JAY T. CASTILLO');
    assert.equal(front.studentNumber, 'A12549628');
    assert.equal(front.collegeAcronym, 'CCIS');
    assert.equal(front.collegeFullName, 'College of Computing and Information Sciences');
    assert.equal(front.program, 'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY');
    assert.ok(front.photoBox);
  });

  it('parses on-device Front UMak ID OCR text verbatim preserving CCIS, middle initial, and full program', () => {
    const parsed = parseUmakIdFrontOcrText({
      collegeText: 'CCIS',
      studentNumberText: 'A12549628',
      nameProgramText: [
        'DARRYL JAY T.',
        'CASTILLO',
        'BACHELOR OF',
        'SCIENCE IN',
        'INFORMATION',
        'TECHNOLOGY',
      ].join('\n'),
    });

    assert.equal(parsed.collegeAcronym, 'CCIS');
    assert.equal(parsed.collegeFullName, 'College of Computing and Information Sciences');
    assert.equal(parsed.studentNumber, 'A12549628');
    assert.equal(parsed.fullName, 'DARRYL JAY T. CASTILLO');
    assert.equal(parsed.program, 'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY');
  });

  it('parses on-device Back UMak ID OCR emergency contact text accurately', () => {
    const back = parseUmakIdBackOcrText(
      [
        'IN CASE OF EMERGENCY, CONTACT',
        'NAME: MARIA CASTILLO',
        'ADDRESS: 42 WEST REMBO',
        'TAGUIG CITY',
        'CONTACT NO: 0917 555 1234',
        'Students Signature',
      ].join('\n')
    );

    assert.equal(back.emergencyName, 'MARIA CASTILLO');
    assert.equal(back.emergencyAddress, '42 WEST REMBO TAGUIG CITY');
    assert.equal(back.emergencyContact, '0917 555 1234');
  });

  it('normalizes extracted Back UMak ID emergency details cleanly', () => {
    const back = normalizeExtractedBackDetails({
      emergencyName: '  JANE DOE  ',
      emergencyAddress: '  123 West Rembo, Taguig City  ',
      emergencyContact: '0917-123-4567 <script>',
    });

    assert.equal(back.emergencyName, 'JANE DOE');
    assert.equal(back.emergencyAddress, '123 West Rembo, Taguig City');
    assert.equal(back.emergencyContact, '0917-123-4567');
  });

  it('parses fenced or plain Gemini JSON responses safely', () => {
    const parsed = parseGeminiJsonText('```json\n{"fullName":"DARRYL JAY T. CASTILLO"}\n```');
    assert.equal(parsed.fullName, 'DARRYL JAY T. CASTILLO');
    assert.deepEqual(parseGeminiJsonText('not json'), {});
  });

  it('splits UMak ID full name into given names and surname lines', () => {
    assert.deepEqual(splitUmakIdDisplayName('Darryl Jay T. Castillo'), {
      line1: 'DARRYL JAY T.',
      line2: 'CASTILLO',
    });
    assert.deepEqual(splitUmakIdDisplayName('Heron'), {
      line1: 'HERON',
      line2: '',
    });
  });

  it('detects the exact dark-bordered 1x1 portrait box strictly above the student number', () => {
    const W = 540;
    const H = 856;
    const rgba = new Uint8ClampedArray(W * H * 4);
    const setPx = (x: number, y: number, r: number, g: number, b: number) => {
      if (x < 0 || x >= W || y < 0 || y >= H) return;
      const i = (y * W + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    };

    // White card background
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        setPx(x, y, 246, 248, 252);
      }
    }
    // Navy header
    for (let y = 0; y < 145; y++) {
      for (let x = 0; x < W; x++) setPx(x, y, 18, 40, 88);
    }
    // Slate middle band
    for (let y = 270; y < 385; y++) {
      for (let x = 0; x < W; x++) setPx(x, y, 98, 110, 126);
    }

    // Crisp 1x1 portrait box shifted UP (simulating lanyard holder shift): x=250..495, y=168..410
    const px1 = 250;
    const py1 = 168;
    const px2 = 495;
    const py2 = 410;
    for (let y = py1; y <= py2; y++) {
      for (let x = px1; x <= px2; x++) {
        const isBorder = x <= px1 + 2 || x >= px2 - 2 || y <= py1 + 2 || y >= py2 - 2;
        if (isBorder) {
          setPx(x, y, 22, 30, 48);
        } else {
          // White backdrop inside 1x1 photo
          setPx(x, y, 250, 250, 250);
        }
      }
    }
    // Draw darker head & shoulders in the center of the 1x1 photo box
    for (let y = py1 + 42; y <= py2 - 6; y++) {
      for (let x = px1 + 68; x <= px2 - 68; x++) {
        setPx(x, y, 130, 105, 92);
      }
    }
    // Draw student number dark marks BELOW the photo box (y = 430..448)
    for (let y = 430; y <= 448; y++) {
      for (let x = 310; x <= 440; x += 6) {
        setPx(x, y, 45, 55, 72);
      }
    }

    const res = detectUmakPortraitBox(rgba, W, H);
    assert.equal(res.detected, true);
    const detX1 = res.box.x * W;
    const detY1 = res.box.y * H;
    const detX2 = (res.box.x + res.box.width) * W;
    const detY2 = (res.box.y + res.box.height) * H;

    // Must lock strictly INSIDE the dark border (within 10px) and STOP strictly ABOVE y=430 student number
    assert.ok(detX1 >= px1 && detX1 <= px1 + 14, `detX1=${detX1}`);
    assert.ok(detY1 >= py1 && detY1 <= py1 + 14, `detY1=${detY1}`);
    assert.ok(detX2 <= px2 && detX2 >= px2 - 14, `detX2=${detX2}`);
    assert.ok(detY2 <= py2 && detY2 >= py2 - 14, `detY2=${detY2}`);
    assert.ok(detY2 < 425, `must exclude student number below y=425, got detY2=${detY2}`);
  });
});
