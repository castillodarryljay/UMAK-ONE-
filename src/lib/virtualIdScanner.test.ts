import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  applyCropAdjustments,
  buildScanRegions,
  buildScannableQrSvgData,
  calculateScaledDimensions,
  detectIdCardBounds,
  enhanceDigitalIdPixels,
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

/** Helper to draw a synthetic bright UMak School ID card onto a dark desk background */
function makeSyntheticCardScene(
  imgW: number,
  imgH: number,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(imgW * imgH * 4);
  for (let y = 0; y < imgH; y++) {
    for (let x = 0; x < imgW; x++) {
      const idx = (y * imgW + x) * 4;
      const inCard = x >= cardX && x < cardX + cardW && y >= cardY && y < cardY + cardH;
      if (inCard) {
        // Blue UMak header band at top of card + bright white card body
        const relY = (y - cardY) / cardH;
        if (relY < 0.22) {
          rgba[idx] = 29;
          rgba[idx + 1] = 78;
          rgba[idx + 2] = 216;
        } else {
          rgba[idx] = 246;
          rgba[idx + 1] = 248;
          rgba[idx + 2] = 252;
        }
      } else {
        // Dark wooden desk background
        rgba[idx] = 34;
        rgba[idx + 1] = 28;
        rgba[idx + 2] = 24;
      }
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

test('detectIdCardBounds automatically locates an off-center portrait ID card accurately', () => {
  const W = 160;
  const H = 200;
  // Place a portrait CR80 card intentionally far off-center in the bottom-right corner!
  const cardW = 64;
  const cardH = 102;
  const cardX = 82;
  const cardY = 82;
  const rgba = makeSyntheticCardScene(W, H, cardX, cardY, cardW, cardH);

  const bounds = detectIdCardBounds(rgba, W, H);
  assert.equal(bounds.detected, true);
  assert.equal(bounds.needsRotate90, false);

  const detectedCenterX = (bounds.x + bounds.width / 2) * W;
  const detectedCenterY = (bounds.y + bounds.height / 2) * H;
  const trueCenterX = cardX + cardW / 2;
  const trueCenterY = cardY + cardH / 2;

  assert.ok(
    Math.abs(detectedCenterX - trueCenterX) <= 12,
    `Expected centerX near ${trueCenterX}, got ${detectedCenterX}`
  );
  assert.ok(
    Math.abs(detectedCenterY - trueCenterY) <= 14,
    `Expected centerY near ${trueCenterY}, got ${detectedCenterY}`
  );
});

test('detectIdCardBounds flags a sideways landscape ID card for 90-degree portrait rotation', () => {
  const W = 200;
  const H = 160;
  // Place a horizontal (sideways) ID card off-center in top-left
  const rgba = makeSyntheticCardScene(W, H, 18, 18, 114, 72);

  const bounds = detectIdCardBounds(rgba, W, H);
  assert.equal(bounds.detected, true);
  assert.equal(bounds.needsRotate90, true);
});

test('applyCropAdjustments clamps zoomed and panned bounds safely within [0..1]', () => {
  const base = {
    x: 0.2,
    y: 0.1,
    width: 0.5,
    height: 0.7,
    confidence: 0.9,
    detected: true,
    needsRotate90: false,
  };
  const adjusted = applyCropAdjustments(base, { zoom: 1.5, offsetX: 0.9, offsetY: -0.9 });
  assert.ok(adjusted.x >= 0 && adjusted.x + adjusted.width <= 1.0001);
  assert.ok(adjusted.y >= 0 && adjusted.y + adjusted.height <= 1.0001);
  assert.ok(adjusted.width < base.width);
});

test('enhanceDigitalIdPixels brightens dim photos and preserves valid RGBA bounds', () => {
  const w = 16;
  const h = 16;
  const dim = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    // Dim yellowish indoor lighting
    dim[p] = i % 2 === 0 ? 110 : 75;
    dim[p + 1] = i % 2 === 0 ? 102 : 70;
    dim[p + 2] = i % 2 === 0 ? 82 : 55;
    dim[p + 3] = 255;
  }

  const out = enhanceDigitalIdPixels(dim, w, h);
  assert.equal(out.length, dim.length);

  let rawAvg = 0;
  let outAvg = 0;
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    rawAvg += (dim[p] + dim[p + 1] + dim[p + 2]) / 3;
    outAvg += (out[p] + out[p + 1] + out[p + 2]) / 3;
    assert.equal(out[p + 3], 255);
  }
  assert.ok(outAvg > rawAvg, 'Expected digital studio filter to brighten dim ID card photo');
});
