import React, { useMemo } from 'react';
import {
  resolveCollegeFromAcronym,
  splitUmakIdDisplayName,
} from '../lib/umakIdPreset';
import { buildScannableQrSvgData } from '../lib/virtualIdScanner';

export interface UmakIdPresetCardProps {
  side?: 'front' | 'back';
  fullName: string;
  studentNumber: string;
  collegeAcronym?: string | null;
  collegeName?: string | null;
  program: string;
  portraitPhotoUrl?: string | null;
  qrPayload: string;
  emergencyName?: string;
  emergencyAddress?: string;
  emergencyContact?: string;
  /** Compact thumbnail scale (e.g. inside dashboard card) vs full showcase size */
  size?: 'thumb' | 'preview' | 'full';
  className?: string;
}

/**
 * High-fidelity Digitalized University of Makati (UMak) Student ID Preset
 * matching the official vertical CR80 UMak Student ID layout (Front & Back).
 */
export const UmakIdPresetCard: React.FC<UmakIdPresetCardProps> = React.memo(
  ({
    side = 'front',
    fullName,
    studentNumber,
    collegeAcronym,
    collegeName,
    program,
    portraitPhotoUrl,
    qrPayload,
    emergencyName,
    emergencyAddress,
    emergencyContact,
    size = 'preview',
    className = '',
  }) => {
    const resolvedCollege = useMemo(
      () => resolveCollegeFromAcronym(collegeAcronym || collegeName),
      [collegeAcronym, collegeName]
    );

    const nameLines = useMemo(() => splitUmakIdDisplayName(fullName), [fullName]);
    const qrSvg = useMemo(() => buildScannableQrSvgData(qrPayload), [qrPayload]);

    const programUpper = (program || 'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY')
      .trim()
      .toUpperCase();
    const idNumUpper = (studentNumber || 'A12549628').trim().toUpperCase();

    // Scale typography cleanly across thumb / preview / full card widths
    const isThumb = size === 'thumb';
    const isFull = size === 'full';

    if (side === 'back') {
      return (
        <div
          data-testid="umak-id-preset-back"
          className={`relative aspect-[54/85.6] w-full overflow-hidden rounded-[18px] bg-[#F7F9FC] text-[#1B365D] border border-slate-300/90 shadow-xl select-none flex flex-col justify-between ${
            isThumb ? 'p-2' : isFull ? 'p-4' : 'p-3'
          } ${className}`}
        >
          {/* Subtle micro-paper texture sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/70 via-transparent to-slate-200/35"
          />

          {/* Top Bordered Emergency Contact Box */}
          <div
            className={`relative z-10 border-[1.5px] border-[#1B365D] bg-white/80 flex flex-col justify-between ${
              isThumb ? 'p-1.5 rounded-[3px]' : isFull ? 'p-3 rounded-[4px]' : 'p-2.5 rounded-[4px]'
            }`}
          >
            <p
              className={`text-center font-extrabold tracking-[0.03em] uppercase text-[#1B365D] ${
                isThumb ? 'text-[5.5px]' : isFull ? 'text-[10px]' : 'text-[8.5px]'
              }`}
            >
              IN CASE OF EMERGENCY, CONTACT
            </p>

            <div
              className={`${
                isThumb
                  ? 'mt-1 space-y-0.5 text-[5px] leading-tight'
                  : isFull
                  ? 'mt-2.5 space-y-1.5 text-[9.5px] leading-snug'
                  : 'mt-2 space-y-1 text-[8px] leading-snug'
              }`}
            >
              <div className="flex gap-1">
                <span className="font-extrabold shrink-0">NAME:</span>
                <span className="font-bold uppercase truncate">
                  {emergencyName?.trim() || 'NOT SET — TAP TO ADD'}
                </span>
              </div>
              <div className="flex gap-1">
                <span className="font-extrabold shrink-0">ADDRESS:</span>
                <span className="font-bold uppercase line-clamp-2">
                  {emergencyAddress?.trim() || 'CITY OF MAKATI'}
                </span>
              </div>
              <div className="flex gap-1 pt-0.5">
                <span className="font-extrabold shrink-0">CONTACT NO:</span>
                <span className="font-bold font-mono tabular-nums">
                  {emergencyContact?.trim() || '—'}
                </span>
              </div>
            </div>

            {/* Student Signature Line */}
            <div className={isThumb ? 'mt-1.5 text-center' : 'mt-3 text-center'}>
              <p
                className={`italic font-serif text-[#1B365D]/75 truncate ${
                  isThumb ? 'text-[6px]' : isFull ? 'text-[13px]' : 'text-[11px]'
                }`}
              >
                {nameLines.line2 || nameLines.line1}
              </p>
              <div className="mx-auto w-2/3 border-t border-[#1B365D]/40 mt-0.5" />
              <p
                className={`font-semibold text-[#1B365D] ${
                  isThumb ? 'text-[4.5px]' : isFull ? 'text-[8.5px]' : 'text-[7px]'
                }`}
              >
                Students Signature
              </p>
            </div>
          </div>

          {/* Middle Official Certification & Return Statement */}
          <div
            className={`relative z-10 text-center text-[#1B365D] px-1 ${
              isThumb
                ? 'space-y-1 text-[4.5px] leading-tight'
                : isFull
                ? 'space-y-2.5 text-[9.2px] leading-snug'
                : 'space-y-2 text-[7.8px] leading-snug'
            }`}
          >
            <p className="font-medium">
              This is to certify that the person whose picture and signature appear herein is a
              student of the University of Makati.
            </p>
            <p className="font-medium">
              If found, please return to the
              <br />
              University of Makati Administrative Office.
            </p>
          </div>

          {/* University President Signatory */}
          <div className="relative z-10 text-center">
            <svg
              viewBox="0 0 120 34"
              aria-hidden="true"
              className={`mx-auto text-[#1B365D] ${
                isThumb ? 'h-3 w-10' : isFull ? 'h-8 w-24' : 'h-6 w-20'
              }`}
              fill="none"
            >
              <path
                d="M28 28 C30 10, 42 3, 52 7 C57 10, 45 20, 35 20 C48 20, 62 18, 72 19 C78 19, 86 15, 96 10"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p
              className={`font-extrabold tracking-[0.01em] text-[#1B365D] ${
                isThumb ? 'text-[4.8px]' : isFull ? 'text-[9.5px]' : 'text-[8px]'
              }`}
            >
              Prof. ELYXZUR C. RAMOS, Ph. D., CESE
            </p>
            <p
              className={`font-semibold tracking-wider text-[#334E6F] ${
                isThumb ? 'text-[4.2px]' : isFull ? 'text-[8px]' : 'text-[6.8px]'
              }`}
            >
              UNIVERSITY PRESIDENT
            </p>
          </div>

          {/* Bottom Official University Footer */}
          <div className="relative z-10 text-center space-y-0.5 pt-1">
            <p
              className={`font-bold tracking-[0.06em] text-[#334E6F] uppercase ${
                isThumb ? 'text-[3.5px]' : isFull ? 'text-[6.5px]' : 'text-[5.5px]'
              }`}
            >
              REPUBLIC OF THE PHILIPPINES | CITY GOVERNMENT OF MAKATI
            </p>
            <p
              className={`font-extrabold tracking-[0.05em] text-[#1B365D] uppercase ${
                isThumb ? 'text-[6px]' : isFull ? 'text-[12.5px]' : 'text-[10.5px]'
              }`}
            >
              UNIVERSITY OF MAKATI
            </p>
            <p
              className={`font-medium text-[#4A617A] leading-tight ${
                isThumb ? 'text-[3.2px]' : isFull ? 'text-[6.2px]' : 'text-[5.2px]'
              }`}
            >
              JP Rizal Ext., Extension, West Rembo, City of Taguig 1644 Metro Manila, Philippines
            </p>
            <p
              className={`font-semibold text-[#1B365D] ${
                isThumb ? 'text-[3.4px]' : isFull ? 'text-[6.5px]' : 'text-[5.5px]'
              }`}
            >
              www.umak.edu.ph | info@umak.edu.ph
            </p>
          </div>
        </div>
      );
    }

    // FRONT FACE — Official Vertical UMak Student ID Layout
    return (
      <div
        data-testid="umak-id-preset-front"
        className={`relative aspect-[54/85.6] w-full overflow-hidden rounded-[18px] bg-[#F4F7FB] text-[#1B365D] border border-slate-300/90 shadow-xl select-none flex flex-col ${className}`}
      >
        {/* 1. TOP UMAK NAVY HEADER BANNER + YELLOW ACCENT LINE */}
        <div
          className={`relative z-20 flex items-center bg-[#1B365D] border-b-[3px] border-[#FACC15] ${
            isThumb ? 'gap-1.5 px-2 py-1.5' : isFull ? 'gap-2.5 px-3.5 py-3' : 'gap-2 px-2.5 py-2.5'
          }`}
        >
          <img
            src="/umak-logo.png"
            alt="University of Makati official seal"
            className={`shrink-0 rounded-full bg-white/5 object-contain ${
              isThumb ? 'h-5 w-5' : isFull ? 'h-10 w-10' : 'h-8 w-8'
            }`}
          />
          <span
            className={`font-medium text-white uppercase leading-none truncate ${
              isThumb
                ? 'text-[5.5px] tracking-[0.03em]'
                : isFull
                ? 'text-[13.5px] tracking-[0.07em]'
                : 'text-[11px] tracking-[0.07em]'
            }`}
          >
            UNIVERSITY OF MAKATI
          </span>
        </div>

        {/* 2. BODY SURFACE WITH SUBTLE UMAK BUILDING WATERMARK */}
        <div className="relative flex-1 flex flex-col justify-between overflow-hidden">
          {/* Subtle architectural blueprint watermark (HPSB / Admin Building silhouette) */}
          <svg
            viewBox="0 0 260 220"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1 w-full h-[58%] text-[#B9CCE0]/45"
            fill="none"
          >
            <g stroke="currentColor" strokeWidth="1.2">
              <path d="M10 135 L115 72 L250 112" />
              <path d="M18 148 L115 88 L242 125" />
              <path d="M26 164 L115 106 L235 140" />
              <rect x="98" y="34" width="38" height="22" rx="11" />
              <circle cx="117" cy="45" r="6" />
              <line x1="42" y1="115" x2="42" y2="178" />
              <line x1="64" y1="102" x2="64" y2="178" />
              <line x1="86" y1="89" x2="86" y2="178" />
              <line x1="115" y1="56" x2="115" y2="178" />
              <line x1="148" y1="84" x2="148" y2="178" />
              <line x1="178" y1="93" x2="178" y2="178" />
              <line x1="208" y1="102" x2="208" y2="178" />
            </g>
          </svg>

          {/* 3. MIDDLE SLATE-NAVY BAND + COLLEGE ACRONYM + 1x1 STUDENT PHOTO */}
          <div className={`relative z-10 ${isThumb ? 'mt-2.5' : isFull ? 'mt-5' : 'mt-4'}`}>
            {/* Full-width slate horizontal band behind acronym & photo */}
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-1/2 -translate-y-1/2 bg-[#4B617A] ${
                isThumb ? 'h-7' : isFull ? 'h-16' : 'h-12'
              }`}
            />

            <div
              className={`relative z-10 flex items-center justify-between ${
                isThumb ? 'px-2 gap-1.5' : isFull ? 'px-4 gap-3' : 'px-3 gap-2'
              }`}
            >
              {/* College Acronym on left side of slate band */}
              <div className="min-w-0 flex-1 flex items-center">
                <span
                  className={`font-black tracking-[-0.02em] text-white uppercase leading-none ${
                    isThumb
                      ? 'text-[14px]'
                      : isFull
                      ? 'text-[34px]'
                      : 'text-[26px]'
                  }`}
                >
                  {resolvedCollege.acronym}
                </span>
              </div>

              {/* Crisp 1x1 Student Portrait Frame */}
              <div
                className={`shrink-0 overflow-hidden bg-white border-[1.5px] border-[#263C5A] shadow-sm ${
                  isThumb
                    ? 'h-[52px] w-[48px]'
                    : isFull
                    ? 'h-[126px] w-[116px]'
                    : 'h-[98px] w-[90px]'
                }`}
              >
                {portraitPhotoUrl ? (
                  <img
                    src={portraitPhotoUrl}
                    alt={`${fullName} portrait`}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-100 to-slate-200 text-[#1B365D]">
                    <span
                      className={`font-extrabold ${
                        isThumb ? 'text-xs' : isFull ? 'text-3xl' : 'text-2xl'
                      }`}
                    >
                      {(fullName || 'MH').slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Student Number centered directly under the 1x1 portrait frame */}
            <div
              className={`flex justify-end ${
                isThumb ? 'px-2 mt-0.5' : isFull ? 'px-4 mt-1.5' : 'px-3 mt-1'
              }`}
            >
              <p
                className={`text-center font-semibold tracking-[0.04em] text-[#355070] font-mono tabular-nums ${
                  isThumb
                    ? 'w-[48px] text-[5.5px]'
                    : isFull
                    ? 'w-[116px] text-[12px]'
                    : 'w-[90px] text-[9.5px]'
                }`}
              >
                {idNumUpper}
              </p>
            </div>
          </div>

          {/* 4. BOTTOM ROW: NAME + DEGREE PROGRAM (LEFT) & REAL SCANNABLE QR (RIGHT) */}
          <div
            className={`relative z-10 flex items-end justify-between ${
              isThumb ? 'gap-1.5 px-2 pb-2' : isFull ? 'gap-3 px-4 pb-4' : 'gap-2.5 px-3 pb-3'
            }`}
          >
            {/* Student Full Name + Program */}
            <div className="min-w-0 flex-1 space-y-1">
              <div
                className={`font-extrabold uppercase text-[#1B365D] leading-[1.12] tracking-[-0.01em] ${
                  isThumb
                    ? 'text-[6.2px]'
                    : isFull
                    ? 'text-[13.5px]'
                    : 'text-[10.8px]'
                }`}
              >
                <p className="break-words">{nameLines.line1}</p>
                {nameLines.line2 && <p className="break-words">{nameLines.line2}</p>}
              </div>

              <p
                className={`font-semibold uppercase text-[#5C7085] leading-[1.18] ${
                  isThumb
                    ? 'text-[4.6px] line-clamp-3'
                    : isFull
                    ? 'text-[9.8px] line-clamp-4'
                    : 'text-[7.8px] line-clamp-4'
                }`}
              >
                {programUpper}
              </p>
            </div>

            {/* Real ISO-Scannable Dark-Navy QR Code */}
            <div
              className={`shrink-0 bg-white/95 rounded-[4px] ${
                isThumb ? 'p-0.5' : isFull ? 'p-1.5' : 'p-1'
              }`}
            >
              <svg
                viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
                className={
                  isThumb
                    ? 'h-[36px] w-[36px]'
                    : isFull
                    ? 'h-[86px] w-[86px]'
                    : 'h-[66px] w-[66px]'
                }
                role="img"
                aria-label={`UMak ID QR code for ${idNumUpper}`}
              >
                <rect width={qrSvg.size} height={qrSvg.size} fill="#FFFFFF" />
                <path d={qrSvg.path} fill="#1B365D" />
              </svg>
            </div>
          </div>

          {/* Subtle glossy studio card highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/25"
          />
        </div>
      </div>
    );
  }
);

UmakIdPresetCard.displayName = 'UmakIdPresetCard';
