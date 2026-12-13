import type { NormalizedBox } from './umakIdPreset';

export interface PortraitDetectionResult {
  box: NormalizedBox;
  /** True when the dark rectangular 1x1 photo border was confidently detected */
  detected: boolean;
  /** Confidence score [0..1] */
  confidence: number;
}

/**
 * Standard fallback 1x1 portrait coordinates on an upright CR80 UMak Student ID
 * (calibrated against both the official physical UMak ID and official digital template).
 */
export const DEFAULT_UMAK_PORTRAIT_BOX: NormalizedBox = {
  x: 0.455,
  y: 0.215,
  width: 0.46,
  height: 0.305,
};

/**
 * Pure, deterministic 1x1 portrait frame detector for an upright portrait UMak Student ID card.
 *
 * Locates the crisp dark-navy/black rectangular border framing the student's 1x1 photo on the
 * middle-right of the card (`x ≈ 38%..97%`, `y ≈ 11%..62%`), then insets strictly INSIDE the
 * dark border so:
 *  - The full top of the student's head/hair is preserved cleanly with breathing room.
 *  - The dark border outline and the student number printed underneath (e.g. A12549628)
 *    are NEVER included inside the cropped 1x1 portrait.
 */
export function detectUmakPortraitBox(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): PortraitDetectionResult {
  if (width < 80 || height < 120 || rgba.length < width * height * 4) {
    return { box: { ...DEFAULT_UMAK_PORTRAIT_BOX }, detected: false, confidence: 0 };
  }

  // Compute grayscale luminance buffer once
  const total = width * height;
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    lum[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
  }

  // Adaptive dark threshold anchored to card white paper brightness (handles dim indoor photos!)
  const paperSamples: number[] = [];
  const ySampleStart = Math.floor(height * 0.55);
  const ySampleEnd = Math.floor(height * 0.85);
  for (let y = ySampleStart; y < ySampleEnd; y += 4) {
    for (let x = Math.floor(width * 0.12); x < Math.floor(width * 0.55); x += 4) {
      paperSamples.push(lum[y * width + x]);
    }
  }
  paperSamples.sort((a, b) => a - b);
  const paperLum =
    paperSamples.length > 0 ? paperSamples[Math.floor(paperSamples.length * 0.82)] : 210;

  // A border pixel is noticeably darker than the surrounding white card paper
  const borderDarkThreshold = Math.max(70, Math.min(165, paperLum * 0.68));

  // Search bounds for the 1x1 portrait frame on an upright portrait UMak ID
  // (generous vertical range from 4%..64% handles plastic ID holders or header-cropped cards!)
  const xLeftMin = Math.floor(width * 0.36);
  const xLeftMax = Math.floor(width * 0.58);
  const xRightMin = Math.floor(width * 0.78);
  const xRightMax = width - 1;

  const yTopMin = Math.floor(height * 0.04);
  const yTopMax = Math.floor(height * 0.34);
  const yBotMin = Math.floor(height * 0.32);
  const yBotMax = Math.floor(height * 0.64);

  // Compute directional edge + dark-line indicator maps
  const horizDarkSegment = (y: number, x1: number, x2: number): number => {
    if (y < 2 || y >= height - 2 || x2 <= x1 + 6) return 0;
    let darkCount = 0;
    let edgeSum = 0;
    const span = x2 - x1;
    for (let x = x1; x < x2; x++) {
      const c = Math.min(lum[y * width + x], lum[(y - 1) * width + x], lum[(y + 1) * width + x]);
      const above = lum[(y - 2) * width + x];
      const below = lum[(y + 2) * width + x];
      const localContrast = Math.max(above - c, below - c);
      if (c <= borderDarkThreshold && localContrast >= 10) {
        darkCount++;
        edgeSum += Math.min(1, localContrast / 65);
      } else if (c <= borderDarkThreshold * 0.85) {
        darkCount += 0.65;
        edgeSum += 0.35;
      }
    }
    const coverage = darkCount / span;
    const strength = edgeSum / span;
    return coverage * 0.65 + strength * 0.35;
  };

  // True horizontal portrait frame borders span ALL THREE horizontal thirds (left, center, right).
  // Hair/forehead/shoulders only cover the middle third, leaving left/right corners white!
  const horizDarkScore = (y: number, x1: number, x2: number): number => {
    const span = x2 - x1;
    if (span < 24) return horizDarkSegment(y, x1, x2);
    const t1 = x1 + Math.floor(span / 3);
    const t2 = x1 + Math.floor((span * 2) / 3);
    const sL = horizDarkSegment(y, x1, t1);
    const sM = horizDarkSegment(y, t1, t2);
    const sR = horizDarkSegment(y, t2, x2);
    const mean3 = (sL + sM + sR) / 3;
    const min3 = Math.min(sL, sM, sR);
    return mean3 * 0.55 + min3 * 0.45;
  };

  const vertDarkScore = (x: number, y1: number, y2: number): number => {
    if (x < 1 || x >= width || y2 <= y1 + 10) return 0;
    const xL = Math.max(0, x - 2);
    const xR = Math.min(width - 1, x + 2);
    const xM1 = Math.max(0, x - 1);
    const xP1 = Math.min(width - 1, x + 1);
    let darkCount = 0;
    let edgeSum = 0;
    const span = y2 - y1;
    for (let y = y1; y < y2; y++) {
      const c = Math.min(lum[y * width + x], lum[y * width + xM1], lum[y * width + xP1]);
      const left = lum[y * width + xL];
      const right = lum[y * width + xR];
      const localContrast = Math.max(left - c, right - c);
      if (c <= borderDarkThreshold && localContrast >= 10) {
        darkCount++;
        edgeSum += Math.min(1, localContrast / 65);
      } else if (c <= borderDarkThreshold * 0.85) {
        darkCount += 0.65;
        edgeSum += 0.35;
      }
    }
    const coverage = darkCount / span;
    const strength = edgeSum / span;
    return coverage * 0.65 + strength * 0.35;
  };

  const meanLumRect = (x1: number, y1: number, x2: number, y2: number): number => {
    const cx1 = Math.max(0, Math.min(width - 1, Math.round(x1)));
    const cx2 = Math.max(cx1 + 1, Math.min(width, Math.round(x2)));
    const cy1 = Math.max(0, Math.min(height - 1, Math.round(y1)));
    const cy2 = Math.max(cy1 + 1, Math.min(height, Math.round(y2)));
    let sum = 0;
    let cnt = 0;
    for (let y = cy1; y < cy2; y += 2) {
      for (let x = cx1; x < cx2; x += 2) {
        sum += lum[y * width + x];
        cnt++;
      }
    }
    return cnt > 0 ? sum / cnt : 128;
  };

  // Step 1: Collect top candidate vertical borders (left & right of the 1x1 box)
  const roughY1 = Math.floor(height * 0.14);
  const roughY2 = Math.floor(height * 0.44);

  const leftCandidates: Array<{ x: number; score: number }> = [];
  for (let x = xLeftMin; x <= xLeftMax; x += 2) {
    const s = vertDarkScore(x, roughY1, roughY2);
    if (s > 0.2) leftCandidates.push({ x, score: s });
  }
  const rightCandidates: Array<{ x: number; score: number }> = [];
  for (let x = xRightMin; x <= xRightMax; x += 2) {
    const s = vertDarkScore(x, roughY1, roughY2);
    if (s > 0.2) rightCandidates.push({ x, score: s });
  }

  // Non-max suppress horizontal/vertical candidate lists to top peaks (spaced >= 12px apart)
  const pickTopPeaks = <T extends { score: number }>(
    list: T[],
    getPos: (item: T) => number,
    minGap: number,
    limit: number
  ): T[] => {
    const sorted = [...list].sort((a, b) => b.score - a.score);
    const chosen: T[] = [];
    for (const item of sorted) {
      if (chosen.every((c) => Math.abs(getPos(c) - getPos(item)) >= minGap)) {
        chosen.push(item);
        if (chosen.length >= limit) break;
      }
    }
    return chosen;
  };

  const topLefts = pickTopPeaks(leftCandidates, (c) => c.x, 12, 6);
  const topRights = pickTopPeaks(rightCandidates, (c) => c.x, 12, 6);

  // Include default/boundary horizontal anchors in case the card warp runs flush with the right photo border
  if (topLefts.length === 0) topLefts.push({ x: Math.round(width * 0.455), score: 0.15 });
  if (topRights.every((r) => r.x < width - 8)) {
    topRights.push({ x: width - 2, score: 0.32 });
  }

  // Step 2: Collect top candidate horizontal borders (top & bottom of the 1x1 box)
  const roughX1 = Math.floor(width * 0.48);
  const roughX2 = Math.floor(width * 0.94);

  const topCandidates: Array<{ y: number; score: number }> = [];
  for (let y = yTopMin; y <= yTopMax; y += 2) {
    const s = horizDarkScore(y, roughX1, roughX2);
    if (s > 0.18) topCandidates.push({ y, score: s });
  }
  const botCandidates: Array<{ y: number; score: number }> = [];
  for (let y = yBotMin; y <= yBotMax; y += 2) {
    const s = horizDarkScore(y, roughX1, roughX2);
    if (s > 0.18) botCandidates.push({ y, score: s });
  }

  const topYs = pickTopPeaks(topCandidates, (c) => c.y, 12, 9);
  const botYs = pickTopPeaks(botCandidates, (c) => c.y, 12, 8);

  if (topYs.length === 0 || botYs.length === 0) {
    return { box: { ...DEFAULT_UMAK_PORTRAIT_BOX }, detected: false, confidence: 0.1 };
  }

  // Step 3: Jointly score every valid portrait frame (x1, y1, x2, y2)
  let bestScore = -1;
  let bestFrame = {
    x1: Math.round(width * DEFAULT_UMAK_PORTRAIT_BOX.x),
    y1: Math.round(height * DEFAULT_UMAK_PORTRAIT_BOX.y),
    x2: Math.round(width * (DEFAULT_UMAK_PORTRAIT_BOX.x + DEFAULT_UMAK_PORTRAIT_BOX.width)),
    y2: Math.round(height * (DEFAULT_UMAK_PORTRAIT_BOX.y + DEFAULT_UMAK_PORTRAIT_BOX.height)),
  };

  for (const lx of topLefts) {
    for (const rx of topRights) {
      const boxW = rx.x - lx.x;
      if (boxW < width * 0.36 || boxW > width * 0.62) continue;

      for (const ty of topYs) {
        for (const by of botYs) {
          const boxH = by.y - ty.y;
          if (boxH < height * 0.22 || boxH > height * 0.44) continue;

          // Physical 1x1 box is ~1:1, but can stretch down to ~0.68 when plastic holder shifts warp height
          const aspect = boxW / boxH;
          if (aspect < 0.65 || aspect > 1.28) continue;

          // Re-evaluate exact 4-side dark border continuity on this exact rectangle
          const insetX = Math.max(4, Math.round(boxW * 0.05));
          const insetY = Math.max(4, Math.round(boxH * 0.06));
          const sTop = horizDarkScore(ty.y, lx.x + insetX, rx.x - insetX);
          const sBot = horizDarkScore(by.y, lx.x + insetX, rx.x - insetX);
          const sLeft = vertDarkScore(lx.x, ty.y + insetY, by.y - insetY);
          const rawRight = vertDarkScore(rx.x, ty.y + insetY, by.y - insetY);
          // If the card crop ran flush against the right portrait border (rx >= width - 4),
          // validate via full-span top & bottom border reach up to rx rather than requiring outer white margin
          const sRight =
            rx.x >= width - 4
              ? Math.max(rawRight, Math.min(sTop, sBot) * 0.88)
              : rawRight;

          const minSide = Math.min(sTop, sBot, sLeft, sRight);
          const meanSide = (sTop + sBot + sLeft + sRight) * 0.25;
          if (meanSide < 0.36 || sTop < 0.32 || sBot < 0.32) continue;

          // CRITICAL: True top border sits cleanly in white card paper (bright above AND bright top corners inside!)
          // This prevents EVER locking onto the dark forehead/hair or slate band mid-face!
          const aboveTopLum = meanLumRect(
            lx.x + boxW * 0.1,
            Math.max(2, ty.y - Math.max(10, boxH * 0.07)),
            rx.x - boxW * 0.1,
            Math.max(3, ty.y - 3)
          );
          const topCenterInsideLum = meanLumRect(
            lx.x + boxW * 0.28,
            ty.y + 4,
            rx.x - boxW * 0.28,
            ty.y + Math.max(12, boxH * 0.08)
          );
          const tlCornerLum = meanLumRect(
            lx.x + boxW * 0.05,
            ty.y + boxH * 0.04,
            lx.x + boxW * 0.24,
            ty.y + boxH * 0.22
          );
          const trCornerLum = meanLumRect(
            rx.x - boxW * 0.24,
            ty.y + boxH * 0.04,
            rx.x - boxW * 0.05,
            ty.y + boxH * 0.22
          );

          // Penalize heavily if the top edge cuts right across dark hair/skin!
          const topClearMarginBonus =
            aboveTopLum > paperLum * 0.72 && topCenterInsideLum > paperLum * 0.68
              ? 0.22
              : aboveTopLum > paperLum * 0.65
              ? 0.08
              : -0.22;

          const whiteBackdropBonus =
            Math.min(1, Math.max(0, (Math.min(tlCornerLum, trCornerLum) - paperLum * 0.65) / 60)) *
            0.16;

          // Student face/hair in upper-middle interior is darker than white top corners
          const faceLum = meanLumRect(
            lx.x + boxW * 0.3,
            ty.y + boxH * 0.14,
            rx.x - boxW * 0.3,
            ty.y + boxH * 0.56
          );
          const headContrastBonus =
            tlCornerLum - faceLum > 16 ? Math.min(0.12, (tlCornerLum - faceLum) / 260) : 0;

          // Strong preference for realistic 1x1 proportions (~0.88..1.05) over narrow half-crops!
          const squareBonus = Math.max(0, 1 - Math.abs(aspect - 0.94) / 0.34) * 0.14;

          // White card surface directly BELOW bottom border (separates photo bottom from A12549628!)
          const belowLum = meanLumRect(
            lx.x + boxW * 0.08,
            by.y + 4,
            rx.x - boxW * 0.08,
            Math.min(height - 2, by.y + Math.max(10, boxH * 0.11))
          );
          const belowBrightBonus = belowLum > paperLum * 0.78 ? 0.09 : 0;

          const totalScore =
            meanSide * 0.42 +
            minSide * 0.22 +
            topClearMarginBonus +
            whiteBackdropBonus +
            headContrastBonus +
            squareBonus +
            belowBrightBonus;

          if (totalScore > bestScore) {
            bestScore = totalScore;
            bestFrame = { x1: lx.x, y1: ty.y, x2: rx.x, y2: by.y };
          }
        }
      }
    }
  }

  if (bestScore < 0.45) {
    return { box: { ...DEFAULT_UMAK_PORTRAIT_BOX }, detected: false, confidence: Math.max(0, bestScore) };
  }

  // Step 4: Fine 1px refinement around bestFrame edges
  const refineEdge = (
    initial: number,
    minVal: number,
    maxVal: number,
    scorer: (pos: number) => number
  ): number => {
    let bestPos = initial;
    let bestVal = scorer(initial);
    for (let d = -4; d <= 4; d++) {
      const p = initial + d;
      if (p < minVal || p > maxVal) continue;
      const v = scorer(p);
      if (v > bestVal) {
        bestVal = v;
        bestPos = p;
      }
    }
    return bestPos;
  };

  const fW = bestFrame.x2 - bestFrame.x1;
  const fH = bestFrame.y2 - bestFrame.y1;
  const x1 = refineEdge(bestFrame.x1, xLeftMin, xLeftMax, (x) =>
    vertDarkScore(x, bestFrame.y1 + Math.round(fH * 0.08), bestFrame.y2 - Math.round(fH * 0.08))
  );
  const x2 = refineEdge(bestFrame.x2, xRightMin, xRightMax, (x) =>
    vertDarkScore(x, bestFrame.y1 + Math.round(fH * 0.08), bestFrame.y2 - Math.round(fH * 0.08))
  );
  const y1 = refineEdge(bestFrame.y1, yTopMin, yTopMax, (y) =>
    horizDarkScore(y, bestFrame.x1 + Math.round(fW * 0.08), bestFrame.x2 - Math.round(fW * 0.08))
  );
  const y2 = refineEdge(bestFrame.y2, yBotMin, yBotMax, (y) =>
    horizDarkScore(y, bestFrame.x1 + Math.round(fW * 0.08), bestFrame.x2 - Math.round(fW * 0.08))
  );

  // Inset strictly inside the dark rectangular outline (~2.2% of frame width/height, min 3px)
  // so no dark frame line or A12549628 text ever bleeds into the 1x1 portrait crop!
  const padX = Math.max(3, Math.round((x2 - x1) * 0.022));
  const padY = Math.max(3, Math.round((y2 - y1) * 0.022));

  const innerX1 = Math.min(x2 - 20, x1 + padX);
  const innerY1 = Math.min(y2 - 20, y1 + padY);
  const innerX2 = Math.max(innerX1 + 20, x2 - padX);
  const innerY2 = Math.max(innerY1 + 20, y2 - padY);

  return {
    box: {
      x: innerX1 / width,
      y: innerY1 / height,
      width: (innerX2 - innerX1) / width,
      height: (innerY2 - innerY1) / height,
    },
    detected: true,
    confidence: Math.min(1, bestScore / 0.95),
  };
}
