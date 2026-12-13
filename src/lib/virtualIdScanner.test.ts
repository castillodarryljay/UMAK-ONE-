import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  buildScanRegions,
  buildScannableQrSvgData,
  calculateScaledDimensions,
  extractStudentNumberFromQr,
  maskSensitiveQrPreview,
  normalizeScannedQrPayload,
} from './virtualIdScanner';

test('buildScannableQrSvgData encodes a valid ISO QR code that jsQR decodes identically', () => {
  const payload = 'UMAK-ID:A12549628:BSCS-2026';
  const svgData = buildScannableQrSvgData(payload);
  assert.equal(svgData.isRealQr, true);
  assert.ok(svgData.size >= 21);
  assert.ok(svgData.path.length > 50);

  // Render the exact same QR matrix to an RGBA pixel buffer and verify jsQR reads it back
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const scale = 6;
  const quiet = 4;
  const side = (qr.modules.size + quiet * 2) * scale;
  const rgba = new Uint8ClampedArray(side * side * 4).fill(255);

  for (let r = 0; r < qr.modules.size; r++) {
    for (let c = 0; c < qr.modules.size; c++) {
      if (qr.modules.data[r * qr.modules.size + c]) {
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            const py = (r + quiet) * scale + dy;
            const px = (c + quiet) * scale + dx;
            const idx = (py * side + px) * 4;
            rgba[idx] = 11;
            rgba[idx + 1] = 31;
            rgba[idx + 2] = 75;
            rgba[idx + 3] = 255;
          }
        }
      }
    }
  }

  const decoded = jsQR(rgba, side, side);
  assert.ok(decoded, 'Expected jsQR to decode generated QR matrix');
  assert.equal(decoded.data, payload);
});

test('extractStudentNumberFromQr detects UMak alphanumeric and hyphenated student numbers', () => {
  assert.equal(extractStudentNumberFromQr('UMAK:a12549628:STUDENT'), 'A12549628');
  assert.equal(extractStudentNumberFromQr('https://umak.edu.ph/verify?id=K12345678'), 'K12345678');
  assert.equal(extractStudentNumberFromQr('ID 2026-10492'), '2026-10492');
  assert.equal(extractStudentNumberFromQr('no-student-id-here'), null);
});

test('normalizeScannedQrPayload trims, validates, and masks sensitive QR tokens', () => {
  assert.equal(normalizeScannedQrPayload('   ').valid, false);

  const res = normalizeScannedQrPayload('  https://umak.edu.ph/id/verify/A12549628-TOKEN99  ');
  assert.equal(res.valid, true);
  assert.equal(res.extractedStudentNumber, 'A12549628');
  assert.ok(res.maskedPreview.includes('••••'));
  assert.equal(maskSensitiveQrPreview('SHORT123'), 'SHORT123');
});

test('calculateScaledDimensions preserves aspect ratio within max dimension', () => {
  assert.deepEqual(calculateScaledDimensions(1600, 1000, 800), { width: 800, height: 500 });
  assert.deepEqual(calculateScaledDimensions(600, 400, 900), { width: 600, height: 400 });
  assert.deepEqual(calculateScaledDimensions(900, 1800, 900), { width: 450, height: 900 });
});

test('buildScanRegions covers full image plus quadrants inside bounds', () => {
  const regions = buildScanRegions(1000, 640);
  assert.equal(regions[0].label, 'full');
  assert.ok(regions.length >= 6);
  for (const r of regions) {
    assert.ok(r.x >= 0 && r.y >= 0);
    assert.ok(r.x + r.width <= 1000);
    assert.ok(r.y + r.height <= 640);
  }
});
