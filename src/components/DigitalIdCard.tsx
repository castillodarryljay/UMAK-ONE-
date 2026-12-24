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
  Sparkle,
} from '@phosphor-icons/react';
import type { IdDisplayMode } from '../lib/store';
import { deriveStudentIdentity, isTeacherRole, type AccountRole } from '../lib/umakLogic';
import {
  buildScannableQrSvgData,
  maskSensitiveQrPreview,
} from '../lib/virtualIdScanner';
import { BottomSheet } from './BottomSheet';
import { HeronBadgeSvg } from './ServiceIcon';
import { UmakIdPresetCard } from './UmakIdPresetCard';

function getCompactCollegeLabel(collegeName: string): string {
  const clean = collegeName.trim();
  if (!clean) return 'UMak';
  if (/business/i.test(clean) && /financial/i.test(clean)) return 'CBFS · Makati';
  if (/computing|computer science/i.test(clean)) return 'CCIS · Makati';
  if (/engineering|technology/i.test(clean)) return 'CET · Makati';
  if (/governance|public policy/i.test(clean)) return 'CGPP · Makati';
  if (/human kinetics/i.test(clean)) return 'CHK · Makati';
  if (/tourism|hospitality/i.test(clean)) return 'CTHM · Makati';
  if (/teacher education/i.test(clean)) return 'CITE · Makati';
  if (/liberal arts/i.test(clean)) return 'CLASS · Makati';
  if (/science/i.test(clean)) return 'COS · Makati';
  if (clean.length <= 24) return clean;
  const words = clean
    .split(/\s+/)
    .filter((w) => !['of', 'and', 'in', 'the', 'for'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return words.map((w) => w[0]?.toUpperCase() || '').join('');
  }
  return clean;
}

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
  customPortraitPhoto?: string | null;
  customCollegeAcronym?: string | null;
  emergencyContactName?: string;
  emergencyContactAddress?: string;
  emergencyContactPhone?: string;
  customQrPayload?: string | null;
  usePhotoIdAsFront?: boolean;
  idDisplayMode?: IdDisplayMode;
  onTogglePhotoMode?: () => void;
  onChangeDisplayMode?: (mode: IdDisplayMode) => void;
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
    customPortraitPhoto = null,
    customCollegeAcronym = null,
    emergencyContactName = '',
    emergencyContactAddress = '',
    emergencyContactPhone = '',
    customQrPayload = null,
    usePhotoIdAsFront = true,
    idDisplayMode = 'preset',
    onTogglePhotoMode,
    onChangeDisplayMode,
    onOpenIdStudio,
    tapToFlipLabel,
    tapToFrontLabel,
    compact = false,
  }) => {
    const [flipped, setFlipped] = useState(false);
    const [fullIdOpen, setFullIdOpen] = useState(false);
    const [fullIdSide, setFullIdSide] = useState<'front' | 'back'>('front');
    const [fullIdShowRawPhoto, setFullIdShowRawPhoto] = useState(false);

    const isFaculty = useMemo(() => isTeacherRole(yearLevel), [yearLevel]);

    const identity = useMemo(() => {
      const role: AccountRole = isFaculty ? 'teacher' : 'student';
      const base = deriveStudentIdentity(studentNumber, studentName, role);
      return {
        ...base,
        college: college?.trim() || base.college,
        program: program?.trim() || base.program,
        yearLevel: yearLevel?.trim() || base.yearLevel,
        email: email?.trim() || base.email,
      };
    }, [isFaculty, studentNumber, studentName, college, program, yearLevel, email]);

    const hasCustomQr = Boolean(customQrPayload && customQrPayload.trim().length > 0);
    const activeQrPayload = hasCustomQr
      ? customQrPayload!.trim()
      : `UMAK-ONE:${identity.studentNumber}:${identity.email}`;

    const qrSvg = useMemo(
      () => buildScannableQrSvgData(activeQrPayload),
      [activeQrPayload]
    );

    const hasDigitizedId = Boolean(
      customPortraitPhoto ||
        customIdFrontImage ||
        customCollegeAcronym ||
        hasCustomQr ||
        emergencyContactName.trim()
    );

    const effectiveMode: IdDisplayMode = !hasDigitizedId
      ? 'pass'
      : idDisplayMode === 'photo' && !customIdFrontImage
      ? 'preset'
      : !usePhotoIdAsFront && idDisplayMode === 'preset'
      ? 'pass'
      : idDisplayMode;

    const portraitSrc = customPortraitPhoto || photoURL || null;
    const heightClass = compact ? 'h-[222px]' : 'h-[236px] sm:h-[248px]';

    const handleCycleMode = () => {
      if (onChangeDisplayMode) {
        if (effectiveMode === 'preset') {
          onChangeDisplayMode(customIdFrontImage ? 'photo' : 'pass');
        } else if (effectiveMode === 'photo') {
          onChangeDisplayMode('pass');
        } else {
          onChangeDisplayMode('preset');
        }
      } else {
        onTogglePhotoMode?.();
      }
    };

    const nextModeLabel =
      effectiveMode === 'preset'
        ? customIdFrontImage
          ? 'Photo ID'
          : 'Pass View'
        : effectiveMode === 'photo'
        ? 'Pass View'
        : 'Digital UMak ID';

    return (
      <div className="space-y-2.5 w-full">
        <div className="perspective-1000 relative z-0 isolate w-full">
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
              {effectiveMode === 'preset' || effectiveMode === 'photo' ? (
                <div
                  className="backface-hidden absolute inset-0 flex items-center gap-3.5 overflow-hidden rounded-3xl p-3.5 sm:p-4 text-white shadow-[0_16px_36px_-14px_rgba(11,31,75,0.5)] border border-white/15"
                  style={{
                    background:
                      'radial-gradient(circle at 86% 14%, rgba(250, 204, 21, 0.22), transparent 46%), linear-gradient(135deg, #071433 0%, #0E2761 55%, #1D4ED8 100%)',
                  }}
                >
                  {/* Crisp Vertical UMak ID Card on Left (Official Uploaded Template Preset OR Raw Scanned Photo) */}
                  <div className="relative h-full aspect-[2/3] shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-white/30 shadow-lg">
                    {effectiveMode === 'preset' ? (
                      <UmakIdPresetCard
                        side="front"
                        size="thumb"
                        fullName={identity.displayName}
                        studentNumber={identity.studentNumber}
                        collegeAcronym={customCollegeAcronym}
                        collegeName={identity.college}
                        program={identity.program}
                        portraitPhotoUrl={portraitSrc}
                        qrPayload={activeQrPayload}
                        isFaculty={isFaculty}
                        className="!rounded-none !border-0 !shadow-none h-full"
                      />
                    ) : (
                      <img
                        src={customIdFrontImage!}
                        alt={`${identity.displayName} Portrait Virtual School ID`}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  {/* Clean Right-Hand Student Metadata & Flip Prompt */}
                  <div className="min-w-0 flex-1 h-full flex flex-col justify-between py-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <Sparkle className="h-2.5 w-2.5 shrink-0" weight="fill" aria-hidden="true" />
                          {effectiveMode === 'preset'
                            ? isFaculty
                              ? 'Digital UMak Faculty ID'
                              : 'Digital UMak ID'
                            : 'Scanned Photo'}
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
                      <p className="text-[11.5px] text-blue-100/95 truncate font-medium">
                        {identity.program}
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
                          Aim High, UMak · {isFaculty ? 'Faculty Pass' : 'Student Pass'}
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
                    {portraitSrc && (
                      <img
                        src={portraitSrc}
                        alt={identity.displayName}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-2xl object-cover object-top border-2 border-[#FACC15]/60 shadow-md"
                      />
                    )}
                  </div>

                  {/* Bottom Strip */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px] text-blue-100/85">
                    <span className="truncate sm:hidden">
                      {customCollegeAcronym || getCompactCollegeLabel(identity.college)}
                    </span>
                    <span className="hidden sm:inline truncate">{identity.college}</span>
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

        {/* Virtual School ID Quick Controls & Privacy Indicator */}
        {onOpenIdStudio && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenIdStudio}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/12 px-3 text-xs font-bold text-slate-800 dark:text-white shadow-xs hover:border-[#1D4ED8]/50 dark:hover:border-[#FACC15]/50 active:scale-[0.97] transition cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>
                  {hasDigitizedId ? 'Update UMak ID' : 'Scan / Upload UMak ID'}
                </span>
              </button>

              {hasDigitizedId && (onChangeDisplayMode || onTogglePhotoMode) && (
                <button
                  type="button"
                  onClick={handleCycleMode}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/8 border border-slate-200/70 dark:border-white/10 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition cursor-pointer"
                >
                  {effectiveMode === 'pass' ? (
                    <IdentificationCard className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  ) : (
                    <QrCode className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  )}
                  <span>{nextModeLabel}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setFullIdSide('front');
                  setFullIdShowRawPhoto(false);
                  setFullIdOpen(true);
                }}
                aria-label="Open full-size Digitalized UMak ID"
                className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/70 dark:border-blue-400/25 px-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-500/25 active:scale-[0.97] transition cursor-pointer"
              >
                <ArrowsOutSimple className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                <span>Full ID</span>
              </button>
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <LockKey className="h-3.5 w-3.5 shrink-0" weight="fill" aria-hidden="true" />
              <span>Private · On-Device</span>
            </span>
          </div>
        )}

        {/* Full-Size Digitalized UMak Student ID Sheet (Front & Back Interactive Flip) */}
        <BottomSheet
          open={fullIdOpen}
          onClose={() => setFullIdOpen(false)}
          title={isFaculty ? 'Digitalized UMak Faculty ID' : 'Digitalized UMak Student ID'}
          subtitle={`${identity.displayName} · ${identity.studentNumber}`}
          maxWidthClass="md:max-w-md"
        >
          <div className="space-y-4">
            {/* Front / Back / Raw Photo Selector */}
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFullIdShowRawPhoto(false);
                  setFullIdSide('front');
                }}
                className={`min-h-[36px] rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                  !fullIdShowRawPhoto && fullIdSide === 'front'
                    ? 'bg-[#1B365D] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                Front ID
              </button>
              <button
                type="button"
                onClick={() => {
                  setFullIdShowRawPhoto(false);
                  setFullIdSide('back');
                }}
                className={`min-h-[36px] rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                  !fullIdShowRawPhoto && fullIdSide === 'back'
                    ? 'bg-[#1B365D] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
              >
                Back ID
              </button>
              {customIdFrontImage && (
                <button
                  type="button"
                  onClick={() => setFullIdShowRawPhoto(true)}
                  className={`min-h-[36px] rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                    fullIdShowRawPhoto
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Scanned Photo
                </button>
              )}
            </div>

            {/* Full-Scale CR80 Card Display */}
            <div className="mx-auto w-full max-w-[295px]">
              {fullIdShowRawPhoto && customIdFrontImage ? (
                <div className="aspect-[54/85.6] w-full overflow-hidden rounded-[18px] border-2 border-[#1D4ED8]/25 dark:border-[#FACC15]/35 bg-[#071433] shadow-2xl">
                  <img
                    src={customIdFrontImage}
                    alt={`${identity.displayName} Scanned UMak School ID`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <UmakIdPresetCard
                  side={fullIdSide}
                  size="full"
                  fullName={identity.displayName}
                  studentNumber={identity.studentNumber}
                  collegeAcronym={customCollegeAcronym}
                  collegeName={identity.college}
                  program={identity.program}
                  portraitPhotoUrl={portraitSrc}
                  qrPayload={activeQrPayload}
                  emergencyName={emergencyContactName}
                  emergencyAddress={emergencyContactAddress}
                  emergencyContact={emergencyContactPhone}
                  isFaculty={isFaculty}
                />
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-white/6 border border-slate-200/80 dark:border-white/10 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 text-xs space-y-0.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  {hasCustomQr
                    ? 'Physical School ID QR Active'
                    : isFaculty
                    ? 'Faculty Verification QR'
                    : 'Student Verification QR'}
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  Stored privately on this device · Works offline
                </p>
              </div>
              {onOpenIdStudio && (
                <button
                  type="button"
                  onClick={() => {
                    setFullIdOpen(false);
                    onOpenIdStudio();
                  }}
                  className="shrink-0 min-h-[38px] rounded-xl bg-[#1D4ED8] px-3 text-xs font-bold text-white hover:bg-[#1E40AF] cursor-pointer"
                >
                  Edit / Rescan
                </button>
              )}
            </div>
          </div>
        </BottomSheet>
      </div>
    );
  }
);

DigitalIdCard.displayName = 'DigitalIdCard';
