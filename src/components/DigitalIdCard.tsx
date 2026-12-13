import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowsClockwise, SealCheck, ShieldCheck } from '@phosphor-icons/react';
import { deriveStudentIdentity, generateDeterministicQrMatrix } from '../lib/umakLogic';
import { HeronBadgeSvg } from './ServiceIcon';

interface DigitalIdCardProps {
  studentNumber: string;
  studentName: string;
  college?: string;
  program?: string;
  yearLevel?: string;
  email?: string | null;
  photoURL?: string;
  isUmakAccount?: boolean;
  tapToFlipLabel: string;
  tapToFrontLabel: string;
  compact?: boolean;
}

export const DigitalIdCard: React.FC<DigitalIdCardProps> = React.memo(({
  studentNumber,
  studentName,
  college,
  program,
  yearLevel,
  email,
  photoURL,
  isUmakAccount = false,
  tapToFlipLabel,
  tapToFrontLabel,
  compact = false,
}) => {
  const [flipped, setFlipped] = useState(false);

  const identity = useMemo(() => {
    const base = deriveStudentIdentity(studentNumber, studentName);
    return {
      ...base,
      college: college?.trim() || base.college,
      program: program?.trim() || base.program,
      yearLevel: yearLevel?.trim() || base.yearLevel,
      email: email?.trim() || base.email,
    };
  }, [studentNumber, studentName, college, program, yearLevel, email]);

  const qrPath = useMemo(() => {
    const matrix = generateDeterministicQrMatrix(
      `UMAK-ONE:${identity.studentNumber}:${identity.email}`,
      21
    );
    const cmds: string[] = [];
    for (let r = 0; r < matrix.length; r++) {
      const row = matrix[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c]) {
          cmds.push(`M${c},${r}h1v1h-1z`);
        }
      }
    }
    return cmds.join('');
  }, [identity.studentNumber, identity.email]);

  const heightClass = compact ? 'h-[218px]' : 'h-[232px] sm:h-[244px]';

  return (
    <div className="perspective-1000 w-full">
      <button
        type="button"
        onClick={() => setFlipped((prev) => !prev)}
        aria-pressed={flipped}
        aria-label={
          flipped
            ? `UMak Digital ID back showing QR code for ${identity.studentNumber}. ${tapToFrontLabel}`
            : `UMak Digital ID front for ${identity.displayName}, ${identity.studentNumber}. ${tapToFlipLabel}`
        }
        className={`relative block w-full ${heightClass} text-left rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] active:scale-[0.985] transition-transform cursor-pointer`}
      >
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 340, damping: 28 }}
          className="preserve-3d relative h-full w-full transform-gpu"
        >
          {/* FRONT FACE */}
          <div
            className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl p-4 sm:p-5 text-white shadow-[0_18px_40px_-14px_rgba(11,31,75,0.55)] border border-white/15"
            style={{
              background:
                'radial-gradient(circle at 86% 14%, rgba(250, 204, 21, 0.28), transparent 44%), linear-gradient(135deg, #0B1F4B 0%, #163787 52%, #1D4ED8 100%)',
            }}
          >
            {/* Top Row */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <HeronBadgeSvg className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 shadow-md rounded-xl" />
                <div className="min-w-0">
                  <p className="text-[10.5px] sm:text-[11px] font-semibold tracking-wider text-[#FEF08A] uppercase truncate">
                    University of Makati
                  </p>
                  <p className="text-[11px] sm:text-xs text-blue-100/85 truncate">
                    Aim High, UMak · Student Pass
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-100/90 shrink-0">
                <ArrowsClockwise className="h-3.5 w-3.5 text-[#FACC15]" weight="bold" aria-hidden="true" />
                QR
              </span>
            </div>

            {/* Middle Student Info */}
            <div className="flex items-center justify-between gap-3 my-1">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                    {identity.displayName}
                  </p>
                  {isUmakAccount && (
                    <SealCheck
                      className="h-4.5 w-4.5 shrink-0 text-[#FACC15]"
                      weight="fill"
                      aria-label="Verified @umak.edu.ph Google account"
                    />
                  )}
                </div>
                <p className="mt-0.5 text-sm font-semibold text-[#FACC15] font-mono tabular-nums tracking-wide">
                  {identity.studentNumber}
                </p>
                <p className="mt-1 text-xs text-blue-100/90 truncate">
                  {identity.program} · {identity.yearLevel}
                </p>
              </div>
              {photoURL && (
                <img
                  src={photoURL}
                  alt={identity.displayName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-2xl object-cover border-2 border-[#FACC15]/60 shadow-md"
                />
              )}
            </div>

            {/* Bottom Strip */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px] text-blue-100/85">
              <span className="truncate">{identity.college}</span>
              <span className="shrink-0 font-medium text-white">
                {isUmakAccount ? '@umak.edu.ph' : identity.status}
              </span>
            </div>
          </div>

          {/* BACK FACE (QR CODE) */}
          <div
            className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl p-4 sm:p-5 text-white shadow-[0_18px_40px_-14px_rgba(11,31,75,0.55)] border border-[#FACC15]/25"
            style={{
              background:
                'radial-gradient(circle at 18% 85%, rgba(29, 78, 216, 0.4), transparent 55%), linear-gradient(145deg, #071433 0%, #0B1F4B 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10.5px] sm:text-[11px] font-semibold tracking-wider text-[#FACC15] uppercase">
                  Digital Verification QR
                </p>
                <p className="text-xs text-slate-300 font-mono tabular-nums truncate">
                  {identity.studentNumber}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-300 shrink-0">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" weight="duotone" aria-hidden="true" />
                Offline Ready
              </span>
            </div>

            <div className="flex items-center gap-3.5 my-1">
              <div className="rounded-2xl bg-white p-2 shadow-inner shrink-0">
                <svg
                  viewBox="0 0 21 21"
                  className="h-20 w-20 sm:h-24 sm:w-24"
                  role="img"
                  aria-label={`QR code for student number ${identity.studentNumber}`}
                >
                  <rect width="21" height="21" fill="#FFFFFF" />
                  <path d={qrPath} fill="#0B1F4B" />
                </svg>
              </div>
              <div className="min-w-0 space-y-1 text-xs">
                <p className="font-semibold text-white truncate">{identity.email}</p>
                <p className="text-slate-300 leading-snug line-clamp-2">
                  J. P. Rizal Extension, West Rembo, Taguig
                </p>
                <p className="text-[11px] text-[#FEF08A]/90 line-clamp-2">
                  Companion pass · Official Virtual ID in Student Portals
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 pt-1.5 border-t border-white/10">
              <span className="truncate">UMak One Companion</span>
              <span className="text-[#FACC15] font-medium shrink-0">{tapToFrontLabel}</span>
            </div>
          </div>
        </motion.div>
      </button>
    </div>
  );
});

DigitalIdCard.displayName = 'DigitalIdCard';
