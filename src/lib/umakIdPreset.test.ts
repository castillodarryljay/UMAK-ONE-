import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPhotoBox,
  normalizeExtractedBackDetails,
  normalizeExtractedFrontDetails,
  parseGeminiJsonText,
  resolveCollegeFromAcronym,
  splitUmakIdDisplayName,
} from './umakIdPreset';

describe('umakIdPreset pure helpers', () => {
  it('resolves known UMak college acronyms and full names accurately', () => {
    const ccis = resolveCollegeFromAcronym('ccis');
    assert.equal(ccis.acronym, 'CCIS');
    assert.equal(ccis.fullName, 'College of Computing and Information Sciences');

    const cbfs = resolveCollegeFromAcronym('College of Business and Financial Science');
    assert.equal(cbfs.acronym, 'CBFS');

    const fallback = resolveCollegeFromAcronym('');
    assert.equal(fallback.acronym, 'CCIS');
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
});
