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
 * Official Digitalized University of Makati (UMak) Student ID Card
 * powered directly by the uploaded UMak ID sample template (`/umak-id-template-front.jpg`)
 * with container-query (`cqw`) percentage-locked alignment so every field stays razor-sharp
 * across thumbnail, studio preview, and full-screen ID views.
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
    className = '',
  }) => {
    const resolvedCollege = useMemo(() => {
      const explicitCode = (collegeAcronym ?? '').trim();
      if (explicitCode) {
        return resolveCollegeFromAcronym(explicitCode);
      }
      return resolveCollegeFromAcronym(collegeName);
    }, [collegeAcronym, collegeName]);

    const nameLines = useMemo(() => splitUmakIdDisplayName(fullName), [fullName]);
    const qrSvg = useMemo(() => buildScannableQrSvgData(qrPayload), [qrPayload]);

    // Preserve exact extracted degree program text cleanly (fallback to BSIT only when empty)
    const displayProgram = (program || 'BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY').trim();
    const idNumUpper = (studentNumber || 'A12549628').trim().toUpperCase();
    const acronymUpper = resolvedCollege.acronym.trim().toUpperCase();

    // Adaptive cqw font sizing so long acronyms/names never overflow or collide with the QR
    const acronymSizeClass =
      acronymUpper.length >= 6
        ? 'text-[9.5cqw]'
        : acronymUpper.length === 5
        ? 'text-[11cqw]'
        : 'text-[13.8cqw]';

    const longestNameLine = Math.max(nameLines.line1.length, nameLines.line2.length);
    const nameSizeClass =
      longestNameLine >= 18
        ? 'text-[5.2cqw]'
        : longestNameLine >= 14
        ? 'text-[5.9cqw]'
        : 'text-[6.6cqw]';

    const programSizeClass =
      displayProgram.length >= 44
        ? 'text-[3.55cqw]'
        : displayProgram.length >= 34
        ? 'text-[3.9cqw]'
        : 'text-[4.25cqw]';

    if (side === 'back') {
      return (
        <div
          data-testid="umak-id-preset-back"
          style={{ containerType: 'inline-size' }}
          className={`relative aspect-[2/3] w-full overflow-hidden rounded-[18px] bg-[#F7F9FC] text-[#1B365D] border border-slate-300/90 shadow-xl select-none flex flex-col justify-between p-[5.2cqw] ${className}`}
        >
          {/* Subtle card paper sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/75 via-transparent to-slate-200/35"
          />

          {/* Top Bordered Emergency Contact Box */}
          <div className="relative z-10 border-[0.55cqw] border-[#1B365D] bg-white/85 rounded-[1.5cqw] p-[3.8cqw] flex flex-col justify-between">
            <p className="text-center font-extrabold tracking-[0.03em] uppercase text-[#1B365D] text-[3.5cqw] leading-tight">
              IN CASE OF EMERGENCY, CONTACT
            </p>

            <div className="mt-[2.8cqw] space-y-[1.4cqw] text-[3.1cqw] leading-[1.3]">
              <div className="flex gap-[1.4cqw]">
                <span className="font-extrabold shrink-0">NAME:</span>
                <span className="font-bold uppercase truncate">
                  {emergencyName?.trim() || 'NOT SET — TAP TO ADD'}
                </span>
              </div>
              <div className="flex gap-[1.4cqw]">
                <span className="font-extrabold shrink-0">ADDRESS:</span>
                <span className="font-bold uppercase line-clamp-2">
                  {emergencyAddress?.trim() || 'CITY OF MAKATI'}
                </span>
              </div>
              <div className="flex gap-[1.4cqw] pt-[0.4cqw]">
                <span className="font-extrabold shrink-0">CONTACT NO:</span>
                <span className="font-bold font-mono tabular-nums">
                  {emergencyContact?.trim() || '—'}
                </span>
              </div>
            </div>

            {/* Student Signature Line */}
            <div className="mt-[3.5cqw] text-center">
              <p className="italic font-serif text-[#1B365D]/75 truncate text-[4.4cqw] leading-none">
                {nameLines.line2 || nameLines.line1}
              </p>
              <div className="mx-auto w-2/3 border-t border-[#1B365D]/40 mt-[0.8cqw]" />
              <p className="font-semibold text-[#1B365D] text-[2.7cqw] mt-[0.5cqw]">
                Student&apos;s Signature
              </p>
            </div>
          </div>

          {/* Middle Official Certification & Return Statement */}
          <div className="relative z-10 text-center text-[#1B365D] px-[1.5cqw] space-y-[2.6cqw] text-[3.15cqw] leading-[1.35]">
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
              className="mx-auto text-[#1B365D] h-[9cqw] w-[32cqw]"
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
            <p className="font-extrabold tracking-[0.01em] text-[#1B365D] text-[3.25cqw]">
              Prof. ELYXZUR C. RAMOS, Ph. D., CESE
            </p>
            <p className="font-semibold tracking-wider text-[#334E6F] text-[2.6cqw]">
              UNIVERSITY PRESIDENT
            </p>
          </div>

          {/* Bottom Official University Footer */}
          <div className="relative z-10 text-center space-y-[0.5cqw] pt-[1cqw]">
            <p className="font-bold tracking-[0.06em] text-[#334E6F] uppercase text-[2.2cqw]">
              REPUBLIC OF THE PHILIPPINES | CITY GOVERNMENT OF MAKATI
            </p>
            <p className="font-extrabold tracking-[0.05em] text-[#1B365D] uppercase text-[4.2cqw]">
              UNIVERSITY OF MAKATI
            </p>
            <p className="font-medium text-[#4A617A] leading-tight text-[2.15cqw]">
              JP Rizal Ext., West Rembo, City of Taguig 1644 Metro Manila, Philippines
            </p>
            <p className="font-semibold text-[#1B365D] text-[2.25cqw]">
              www.umak.edu.ph | info@umak.edu.ph
            </p>
          </div>
        </div>
      );
    }

    // FRONT FACE — Exact Official Uploaded UMak ID Template (`/umak-id-template-front.jpg`, 2:3 ratio)
    return (
      <div
        data-testid="umak-id-preset-front"
        style={{ containerType: 'inline-size' }}
        className={`relative aspect-[2/3] w-full overflow-hidden rounded-[18px] bg-white text-[#0B1324] border border-slate-300/90 shadow-xl select-none ${className}`}
      >
        {/* Base Uploaded Official UMak ID Template Image */}
        <img
          src="/umak-id-template-front.jpg"
          alt="University of Makati Official Digital ID Template"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
        />

        {/* 1. COLLEGE ACRONYM (Centered on the left half of the slate band, e.g. CCIS) */}
        <div
          data-testid="umak-id-college-acronym"
          style={{
            left: '3.5%',
            top: '34.15%',
            width: '40.5%',
            height: '12.0%',
          }}
          className="absolute z-10 flex items-center justify-center px-[1cqw]"
        >
          <span
            className={`font-black tracking-[-0.015em] text-white uppercase leading-none text-center truncate ${acronymSizeClass}`}
          >
            {acronymUpper}
          </span>
        </div>

        {/* 2. 1x1 STUDENT PORTRAIT PHOTO (Locked strictly inside the template's crisp black frame) */}
        <div
          data-testid="umak-id-portrait-slot"
          style={{
            left: '46.02%',
            top: '24.12%',
            width: '46.9%',
            height: '30.92%',
          }}
          className="absolute z-10 overflow-hidden bg-white"
        >
          {portraitPhotoUrl ? (
            <img
              src={portraitPhotoUrl}
              alt={`${fullName} 1x1 portrait`}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-100 to-slate-200 text-[#0B214F]">
              <span className="font-extrabold text-[12cqw]">
                {(fullName || 'MH').slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* 3. STUDENT NUMBER (Centered directly below the 1x1 portrait frame) */}
        <div
          data-testid="umak-id-student-number"
          style={{
            left: '45.5%',
            top: '56.1%',
            width: '47.9%',
            height: '4.8%',
          }}
          className="absolute z-10 flex items-center justify-center"
        >
          <span className="font-extrabold tracking-[0.02em] text-[#0B1324] text-[5.2cqw] leading-none tabular-nums">
            {idNumUpper}
          </span>
        </div>

        {/* 4. STUDENT FULL NAME + EXACT DEGREE PROGRAM (Bottom-Left) */}
        <div
          style={{
            left: '7.4%',
            top: '63.0%',
            width: '58.0%',
            height: '30.5%',
          }}
          className="absolute z-10 flex flex-col justify-start pr-[1.5cqw]"
        >
          <div
            data-testid="umak-id-full-name"
            className={`font-black uppercase text-[#0B1324] leading-[1.08] tracking-[-0.015em] ${nameSizeClass}`}
          >
            <p className="break-words">{nameLines.line1}</p>
            {nameLines.line2 && <p className="break-words">{nameLines.line2}</p>}
          </div>

          <p
            data-testid="umak-id-program"
            className={`mt-[2.4cqw] font-semibold text-[#1E293B] leading-[1.22] break-words line-clamp-4 ${programSizeClass}`}
          >
            {displayProgram}
          </p>
        </div>

        {/* 5. REAL ISO-SCANNABLE DARK-NAVY QR CODE (Bottom-Right) */}
        <div
          style={{
            left: '67.8%',
            top: '72.6%',
            width: '23.4%',
            height: '15.6%',
          }}
          className="absolute z-10 flex items-center justify-center bg-white"
        >
          <svg
            viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
            className="h-full w-full"
            role="img"
            aria-label={`UMak ID QR code for ${idNumUpper}`}
          >
            <rect width={qrSvg.size} height={qrSvg.size} fill="#FFFFFF" />
            <path d={qrSvg.path} fill="#0B214F" />
          </svg>
        </div>
      </div>
    );
  }
);

UmakIdPresetCard.displayName = 'UmakIdPresetCard';
