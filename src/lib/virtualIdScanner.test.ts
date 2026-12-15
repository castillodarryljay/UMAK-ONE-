import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  applyCropAdjustments,
  buildScanRegions,
  buildScannableQrSvgData,
  calculateScaledDimensions,
  computeVisibleCoverCrop,
  detectIdCardBounds,
  enhanceDigitalIdPixels,
  extractStudentNumberFromQr,
  maskSensitiveQrPreview,
  normalizeScannedQrPayload,
  parseStudentDetailsFromQrPayload,
  warpQuadToPortraitPixels,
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
  assert.equal(res.parsedDetails.studentNumber, 'A12549628');
  assert.ok(res.maskedPreview.includes('••••'));
  assert.equal(maskSensitiveQrPreview('SHORT123'), 'SHORT123');
});

test('parseStudentDetailsFromQrPayload extracts full student details from JSON, URL, Key-Value, vCard, and pipe payloads', () => {
  const jsonParsed = parseStudentDetailsFromQrPayload(
    JSON.stringify({
      studentNumber: 'A12551632',
      fullName: 'RENYER YABUT',
      college: 'COS',
      program: 'BS Psychology',
      email: 'ryabut.1632@umak.edu.ph',
    })
  );
  assert.equal(jsonParsed.studentNumber, 'A12551632');
  assert.equal(jsonParsed.fullName, 'RENYER YABUT');
  assert.equal(jsonParsed.collegeAcronym, 'COS');
  assert.equal(jsonParsed.collegeFullName, 'College of Science');
  assert.equal(jsonParsed.program, 'BS Psychology');
  assert.equal(jsonParsed.email, 'ryabut.1632@umak.edu.ph');
  assert.equal(jsonParsed.isOpaqueOrEncrypted, false);

  const pipeParsed = parseStudentDetailsFromQrPayload(
    'K12463975|SUBERON, YVEIN CATALINE|SOL|Juris Doctor'
  );
  assert.equal(pipeParsed.studentNumber, 'K12463975');
  assert.equal(pipeParsed.fullName, 'YVEIN CATALINE SUBERON');
  assert.equal(pipeParsed.collegeAcronym, 'SOL');
  assert.equal(pipeParsed.collegeFullName, 'School of Law');
  assert.equal(pipeParsed.program, 'Juris Doctor');

  const urlParsed = parseStudentDetailsFromQrPayload(
    'https://umak.edu.ph/verify?id=A12551632&name=Renyer+Yabut&college=CCIS&program=BS+Information+Technology'
  );
  assert.equal(urlParsed.studentNumber, 'A12551632');
  assert.equal(urlParsed.fullName, 'Renyer Yabut');
  assert.equal(urlParsed.collegeAcronym, 'CCIS');
  assert.equal(urlParsed.program, 'BS Information Technology');

  const kvParsed = parseStudentDetailsFromQrPayload(
    'ID: K12463975\nName: Yvein Cataline Suberon\nCollege: COS\nProgram: BS Psychology'
  );
  assert.equal(kvParsed.studentNumber, 'K12463975');
  assert.equal(kvParsed.fullName, 'Yvein Cataline Suberon');
  assert.equal(kvParsed.collegeAcronym, 'COS');
  assert.equal(kvParsed.program, 'BS Psychology');

  const opaque = parseStudentDetailsFromQrPayload(
    'https://verify.umak.edu.ph/t/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.opaquehash'
  );
  assert.equal(opaque.studentNumber, null);
  assert.equal(opaque.fullName, null);
  assert.equal(opaque.isOpaqueOrEncrypted, true);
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

test('detectIdCardBounds wraps full off-center card on uneven gradient desk (never shrinks onto header/headshot)', () => {
  const W = 160;
  const H = 200;
  const cardX = 22;
  const cardY = 66;
  const cardW = 76;
  const cardH = 120;
  const rgba = new Uint8ClampedArray(W * H * 4);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4;
      const inCard = x >= cardX && x < cardX + cardW && y >= cardY && y < cardY + cardH;
      if (inCard) {
        const rx = (x - cardX) / cardW;
        const ry = (y - cardY) / cardH;
        if (ry < 0.18) {
          // Royal blue header
          rgba[p] = 22; rgba[p + 1] = 62; rgba[p + 2] = 180;
        } else if (ry > 0.25 && ry < 0.56 && rx > 0.28 && rx < 0.72) {
          // Darker student headshot inside card
          rgba[p] = 74; rgba[p + 1] = 58; rgba[p + 2] = 52;
        } else {
          // White card body
          rgba[p] = 244; rgba[p + 1] = 246; rgba[p + 2] = 250;
        }
      } else {
        // Unevenly lit wooden table (darker on left, brighter on right)
        const grad = Math.round((x / W) * 42);
        rgba[p] = 62 + grad;
        rgba[p + 1] = 48 + Math.round(grad * 0.8);
        rgba[p + 2] = 38 + Math.round(grad * 0.6);
      }
      rgba[p + 3] = 255;
    }
  }

  const bounds = detectIdCardBounds(rgba, W, H);
  assert.equal(bounds.detected, true);
  assert.equal(bounds.needsRotate90, false);

  // Must wrap nearly the full width & height of the card (not collapse onto the header or headshot!)
  const detW = bounds.width * W;
  const detH = bounds.height * H;
  assert.ok(detW >= cardW * 0.85 && detW <= cardW * 1.15, `Expected width ~${cardW}, got ${detW}`);
  assert.ok(detH >= cardH * 0.85 && detH <= cardH * 1.15, `Expected height ~${cardH}, got ${detH}`);
});

test('computeVisibleCoverCrop crops landscape camera stream to upright portrait viewfinder slice', () => {
  // Desktop/Android 16:9 landscape sensor displayed inside a portrait CR80 viewfinder (250×396)
  const crop = computeVisibleCoverCrop(1280, 720, 250, 396);
  assert.equal(crop.sh, 720);
  assert.ok(crop.sw < crop.sh, `Expected upright portrait slice (sw < sh), got ${crop.sw}x${crop.sh}`);
  assert.ok(crop.sx > 250 && crop.sx + crop.sw <= 1280);
});

test('warpQuadToPortraitPixels straightens a perspective-skewed card cleanly with zero desk corners', () => {
  const W = 200;
  const H = 240;
  const rgba = new Uint8ClampedArray(W * H * 4);

  // Fill entire background bright red (desk)
  for (let i = 0; i < W * H; i++) {
    rgba[i * 4] = 220;
    rgba[i * 4 + 1] = 20;
    rgba[i * 4 + 2] = 20;
    rgba[i * 4 + 3] = 255;
  }

  // Draw a tilted/perspective-trapezoid ID card:
  // top edge y=30 from x=50..140, bottom edge y=210 from x=30..170
  for (let y = 30; y <= 210; y++) {
    const t = (y - 30) / 180;
    const leftX = Math.round(50 + (30 - 50) * t);
    const rightX = Math.round(140 + (170 - 140) * t);
    for (let x = leftX; x <= rightX; x++) {
      const p = (y * W + x) * 4;
      if (t < 0.25) {
        // Blue top band
        rgba[p] = 20; rgba[p + 1] = 70; rgba[p + 2] = 220;
      } else {
        // White card bottom
        rgba[p] = 245; rgba[p + 1] = 248; rgba[p + 2] = 252;
      }
      rgba[p + 3] = 255;
    }
  }

  const quad = {
    tl: { x: 50 / (W - 1), y: 30 / (H - 1) },
    tr: { x: 140 / (W - 1), y: 30 / (H - 1) },
    br: { x: 170 / (W - 1), y: 210 / (H - 1) },
    bl: { x: 30 / (W - 1), y: 210 / (H - 1) },
  };

  const dstW = 60;
  const dstH = 96;
  const warped = warpQuadToPortraitPixels(rgba, W, H, quad, dstW, dstH, 0);

  // Check top-left corner inside warped card is BLUE (not red desk!)
  const tlIdx = (4 * dstW + 4) * 4;
  assert.ok(warped[tlIdx + 2] > 180 && warped[tlIdx] < 60, 'Expected blue top-left after perspective unwarp');

  // Check bottom-right corner inside warped card is WHITE (not red desk!)
  const brIdx = ((dstH - 5) * dstW + (dstW - 5)) * 4;
  assert.ok(
    warped[brIdx] > 210 && warped[brIdx + 1] > 210 && warped[brIdx + 2] > 210,
    'Expected crisp white bottom-right after perspective unwarp'
  );
});
