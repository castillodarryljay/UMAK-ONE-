import React, { useMemo, useState } from 'react';
import {
  ArrowsClockwise,
  ArrowsOutSimple,
  Camera,
  IdentificationCard,
  LockKey,
  QrCode,
  SealCheck,
  ShieldCheck,
} from '@phosphor-icons/react';
import { deriveStudentIdentity } from '../lib/umakLogic';
import {
  buildScannableQrSvgData,
  maskSensitiveQrPreview,
} from '../lib/virtualIdScanner';
import { BottomSheet } from './BottomSheet';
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
  customIdFrontImage?: string | null;
  customQrPayload?: string | null;
  usePhotoIdAsFront?: boolean;
  onTogglePhotoMode?: () => void;
  onOpenIdStudio?: () => void;
  tapToFlipLabel: string;
  tapToFrontLabel: string;
  compact?: boolean;
}

export const DigitalIdCard: React.FC<DigitalIdCardProps> = React.memo(
  ({
    studentNumber,
    studentName,
    college,
    program,
    yearLevel,
    email,
    photoURL,
    isUmakAccount = false,
    customIdFrontImage = null,
    customQrPayload = null,
    usePhotoIdAsFront = true,
    onTogglePhotoMode,
    onOpenIdStudio,
    tapToFlipLabel,
    tapToFrontLabel,
    compact = false,
  }) => {
    const [flipped, setFlipped] = useState(false);
    const [fullIdOpen, setFullIdOpen] = useState(false);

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

    const hasCustomQr = Boolean(customQrPayload && customQrPayload.trim().length > 0);
    const activeQrPayload = hasCustomQr
      ? customQrPayload!.trim()
      : `UMAK-ONE:${identity.studentNumber}:${identity.email}`;

    const qrSvg = useMemo(
      () => buildScannableQrSvgData(activeQrPayload),
      [activeQrPayload]
    );

    const showUploadedPhotoFront = Boolean(customIdFrontImage && usePhotoIdAsFront);
    const heightClass = compact ? 'h-[222px]' : 'h-[236px] sm:h-[248px]';

    return (
      <div className="space-y-2.5 w-full">
        <div className="perspective-1000 w-full">
          <button
            type="button"
            onClick={() => setFlipped((prev) => !prev)}
            aria-pressed={flipped}
            aria-label={
              flipped
                ? `UMak Digital ID back showing ${hasCustomQr ? 'your scanned School ID QR code' : 'account QR code'} for ${identity.studentNumber}. ${tapToFrontLabel}`
                : `UMak Digital ID front for ${identity.displayName}, ${identity.studentNumber}. ${tapToFlipLabel}`
            }
            className={`relative block w-full ${heightClass} text-left rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] active:scale-[0.985] transition-transform cursor-pointer`}
          >
            {/* Pure CSS GPU 3D flip (zero JS frame loop, silky 60fps on mobile) */}
            <div
              style={{
                transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="preserve-3d relative h-full w-full transform-gpu"
            >
              {/* FRONT FACE */}
              {showUploadedPhotoFront ? (
                <div
                  className="backface-hidden absolute inset-0 flex items-center gap-3.5 overflow-hidden rounded-3xl p-3.5 sm:p-4 text-white shadow-[0_16px_36px_-14px_rgba(11,31,75,0.5)] border border-white/15"
                  style={{
                    background:
                      'radial-gradient(circle at 86% 14%, rgba(250, 204, 21, 0.22), transparent 46%), linear-gradient(135deg, #071433 0%, #0E2761 55%, #1D4ED8 100%)',
                  }}
                >
                  {/* Crisp Upright Portrait Digitized School ID (zero overlapping badges!) */}
                  <div className="relative h-full aspect-[54/85.6] shrink-0 overflow-hidden rounded-2xl bg-[#060E21] ring-1 ring-white/25 shadow-lg">
                    <img
                      src={customIdFrontImage!}
                      alt={`${identity.displayName} Portrait Virtual School ID`}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  {/* Clean Right-Hand Student Metadata & Flip Prompt */}
                  <div className="min-w-0 flex-1 h-full flex flex-col justify-between py-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <LockKey className="h-2.5 w-2.5 shrink-0" weight="fill" aria-hidden="true" />
                          Digitized · Private
                        </span>
                        <p className="mt-2 text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                          {identity.displayName}
                        </p>
                        <p className="text-xs sm:text-sm font-bold text-[#FACC15] font-mono tabular-nums tracking-wide">
                          {identity.studentNumber}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-blue-100 shrink-0">
                        <ArrowsClockwise className="h-3.5 w-3.5 text-[#FACC15]" weight="bold" aria-hidden="true" />
                        {hasCustomQr ? 'ID QR' : 'QR'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[11.5px] text-blue-100/90 truncate">
                        {identity.program} · {identity.yearLevel}
                      </p>
                      <p className="text-[10.5px] text-blue-200/80 truncate">
                        {identity.college}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/15 text-[10.5px]">
                      <span className="font-semibold text-[#FEF08A] truncate">
                        University of Makati
                      </span>
                      <span className="text-blue-100/90 shrink-0">
                        {tapToFlipLabel}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl p-4 sm:p-5 text-white shadow-[0_16px_36px_-14px_rgba(11,31,75,0.5)] border border-white/15"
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
                      {hasCustomQr ? 'ID QR' : 'QR'}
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
              )}

              {/* BACK FACE (REAL SCANNABLE QR CODE) */}
              <div
                className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-3xl p-4 sm:p-5 text-white shadow-[0_16px_36px_-14px_rgba(11,31,75,0.5)] border border-[#FACC15]/25"
                style={{
                  background:
                    'radial-gradient(circle at 18% 85%, rgba(29, 78, 216, 0.4), transparent 55%), linear-gradient(145deg, #071433 0%, #0B1F4B 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10.5px] sm:text-[11px] font-semibold tracking-wider text-[#FACC15] uppercase truncate">
                        {hasCustomQr ? 'School ID QR Active' : 'Digital Verification QR'}
                      </p>
                      {hasCustomQr && (
                        <SealCheck
                          className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                          weight="fill"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-300 font-mono tabular-nums truncate">
                      {identity.studentNumber}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-300 font-semibold shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" weight="fill" aria-hidden="true" />
                    On-Device Only
                  </span>
                </div>

                <div className="flex items-center gap-3.5 my-1">
                  <div className="rounded-2xl bg-white p-2 shadow-inner shrink-0">
                    <svg
                      viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
                      className="h-20 w-20 sm:h-24 sm:w-24"
                      role="img"
                      aria-label={
                        hasCustomQr
                          ? `Scanned School ID QR code for ${identity.studentNumber}`
                          : `QR code for student number ${identity.studentNumber}`
                      }
                    >
                      <rect width={qrSvg.size} height={qrSvg.size} fill="#FFFFFF" />
                      <path d={qrSvg.path} fill="#0B1F4B" />
                    </svg>
                  </div>
                  <div className="min-w-0 space-y-1 text-xs">
                    <p className="font-semibold text-white truncate">
                      {hasCustomQr ? maskSensitiveQrPreview(activeQrPayload) : identity.email}
                    </p>
                    <p className="text-slate-300 leading-snug line-clamp-2">
                      {hasCustomQr
                        ? 'Replaced with the real QR code from your physical UMak School ID.'
                        : 'J. P. Rizal Extension, West Rembo, Taguig'}
                    </p>
                    <p className="text-[11px] text-[#FEF08A]/90 line-clamp-2">
                      Stored privately on this device · Works offline
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300 pt-1.5 border-t border-white/10">
                  <span className="truncate">
                    {hasCustomQr ? 'Custom School ID QR' : 'UMak One Companion'}
                  </span>
                  <span className="text-[#FACC15] font-medium shrink-0">{tapToFrontLabel}</span>
                </div>
              </div>
            </div>
          </button>
        </div>

        {/* Virtual School ID Quick Controls & Privacy Pill */}
        {onOpenIdStudio && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenIdStudio}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/12 px-3 text-xs font-bold text-slate-800 dark:text-white shadow-xs hover:border-[#1D4ED8]/50 dark:hover:border-[#FACC15]/50 active:scale-[0.97] transition cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>
                  {customIdFrontImage || hasCustomQr
                    ? 'Update School ID'
                    : 'Scan / Upload School ID'}
                </span>
              </button>

              {customIdFrontImage && onTogglePhotoMode && (
                <button
                  type="button"
                  onClick={onTogglePhotoMode}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/8 border border-slate-200/70 dark:border-white/10 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition cursor-pointer"
                >
                  {showUploadedPhotoFront ? (
                    <>
                      <IdentificationCard className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                      <span>Pass View</span>
                    </>
                  ) : (
                    <>
                      <QrCode className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                      <span>Photo ID</span>
                    </>
                  )}
                </button>
              )}

              {customIdFrontImage && (
                <button
                  type="button"
                  onClick={() => setFullIdOpen(true)}
                  aria-label="Open full-size portrait School ID"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/70 dark:border-blue-400/25 px-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-500/25 active:scale-[0.97] transition cursor-pointer"
                >
                  <ArrowsOutSimple className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                  <span>Full ID</span>
                </button>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <LockKey className="h-3.5 w-3.5 shrink-0" weight="fill" aria-hidden="true" />
              <span>Private · On-Device</span>
            </span>
          </div>
        )}

        {/* Full-Size Portrait Virtual School ID Sheet (for quick campus gate display) */}
        {customIdFrontImage && (
          <BottomSheet
            open={fullIdOpen}
            onClose={() => setFullIdOpen(false)}
            title="Portrait Virtual School ID"
            subtitle={`${identity.displayName} · ${identity.studentNumber}`}
            maxWidthClass="md:max-w-md"
          >
            <div className="space-y-4">
              <div className="mx-auto w-full max-w-[270px] aspect-[54/85.6] overflow-hidden rounded-3xl border-2 border-[#1D4ED8]/25 dark:border-[#FACC15]/35 bg-[#071433] shadow-2xl">
                <img
                  src={customIdFrontImage}
                  alt={`${identity.displayName} Full Portrait Virtual School ID`}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-white/6 border border-slate-200/80 dark:border-white/10 p-3.5 flex items-center gap-3.5">
                <div className="rounded-xl bg-white p-1.5 border border-slate-200 shrink-0">
                  <svg
                    viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
                    className="h-16 w-16"
                    role="img"
                    aria-label={`Verification QR code for ${identity.studentNumber}`}
                  >
                    <rect width={qrSvg.size} height={qrSvg.size} fill="#FFFFFF" />
                    <path d={qrSvg.path} fill="#0B1F4B" />
                  </svg>
                </div>
                <div className="min-w-0 text-xs space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-white">
                    {hasCustomQr ? 'School ID QR Active' : 'Student Verification QR'}
                  </p>
                  <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate">
                    {identity.studentNumber}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                    100% private on this device · Works offline
                  </p>
                </div>
              </div>
            </div>
          </BottomSheet>
        )}
      </div>
    );
  }
);

DigitalIdCard.displayName = 'DigitalIdCard';
