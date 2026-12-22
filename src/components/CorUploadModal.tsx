import React, { useRef, useState } from 'react';
import {
  CheckCircle,
  ClipboardText,
  FileArrowUp,
  Plus,
  Sparkle,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  COURSE_COLORS,
  DAY_LABELS,
  DAY_ORDER,
  SAMPLE_UMAK_COR_TEXT,
  formatMinutesToInput,
  makeId,
  parseCorText,
  parseInputTimeToMinutes,
  type AcademicCourse,
  type CorDocumentMeta,
  type DayKey,
} from '../lib/academics';
import { extractTextFromCorFile } from '../lib/corFileReader';
import { BottomSheet } from './BottomSheet';
import { HeronMascot } from './HeronMascot';

interface CorUploadModalProps {
  open: boolean;
  onClose: () => void;
  defaultMode: 'student' | 'faculty';
  hasExistingCor: boolean;
  onSaveCor: (
    meta: CorDocumentMeta,
    courses: AcademicCourse[],
    options: { replaceAll: boolean }
  ) => void;
}

export const CorUploadModal: React.FC<CorUploadModalProps> = ({
  open,
  onClose,
  defaultMode,
  hasExistingCor,
  onSaveCor,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [step, setStep] = useState<'upload' | 'review'>('upload');
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [pastedText, setPastedText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [draftMeta, setDraftMeta] = useState<CorDocumentMeta | null>(null);
  const [draftCourses, setDraftCourses] = useState<AcademicCourse[]>([]);
  const [replaceAll, setReplaceAll] = useState(true);
  const [scheduleMode, setScheduleMode] = useState<'student' | 'faculty'>(defaultMode);

  const resetModal = () => {
    setStep('upload');
    setIsProcessing(false);
    setProgressPct(0);
    setProgressLabel('');
    setErrorMsg('');
    setWarnings([]);
    setDraftMeta(null);
    setDraftCourses([]);
    setPastedText('');
    setScheduleMode(defaultMode);
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const processRawText = (text: string, sourceFileName: string) => {
    const parsed = parseCorText(text, { sourceFileName, mode: scheduleMode });
    setDraftMeta(parsed.meta);
    setDraftCourses(parsed.courses);
    setWarnings(parsed.warnings);
    setStep('review');
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setIsProcessing(true);
    setProgressPct(8);
    setProgressLabel('Reading your COR securely on this device...');
    try {
      const result = await extractTextFromCorFile(file, (pct, label) => {
        setProgressPct(pct);
        setProgressLabel(label);
      });
      if (!result.text.trim()) {
        setErrorMsg(
          'Could not detect readable text in that file. Try a clearer photo, a digital PDF, or paste the COR text directly.'
        );
        setIsProcessing(false);
        return;
      }
      processRawText(result.text, file.name);
    } catch (err) {
      console.error('COR extraction failed:', err);
      setErrorMsg(
        'Unable to read that file. Please upload a PDF, PNG, JPG, or TXT copy of your COR, or paste the schedule text.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleParsePasted = () => {
    if (!pastedText.trim()) {
      setErrorMsg('Paste your COR schedule text first.');
      return;
    }
    setErrorMsg('');
    processRawText(pastedText, 'Pasted COR Text');
  };

  const handleLoadSample = () => {
    setErrorMsg('');
    processRawText(SAMPLE_UMAK_COR_TEXT, 'Sample UMak COR (Preview)');
  };

  const updateDraftCourse = (id: string, patch: Partial<AcademicCourse>) => {
    setDraftCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const updateFirstSlot = (
    courseId: string,
    patch: { days?: DayKey[]; startMinutes?: number | null; endMinutes?: number | null; room?: string }
  ) => {
    setDraftCourses((prev) =>
      prev.map((c) => {
        if (c.id !== courseId) return c;
        const first = c.slots[0] ?? {
          id: makeId('slot'),
          days: ['MON' as DayKey],
          startMinutes: 480,
          endMinutes: 570,
          room: 'TBA',
        };
        const updated = { ...first, ...patch };
        return { ...c, slots: [updated, ...c.slots.slice(1)] };
      })
    );
  };

  const toggleDayOnCourse = (courseId: string, day: DayKey) => {
    setDraftCourses((prev) =>
      prev.map((c) => {
        if (c.id !== courseId) return c;
        const first = c.slots[0] ?? {
          id: makeId('slot'),
          days: [],
          startMinutes: 480,
          endMinutes: 570,
          room: 'TBA',
        };
        const has = first.days.includes(day);
        const nextDays = has
          ? first.days.filter((d) => d !== day)
          : DAY_ORDER.filter((d) => d === day || first.days.includes(d));
        return { ...c, slots: [{ ...first, days: nextDays }, ...c.slots.slice(1)] };
      })
    );
  };

  const handleAddBlankRow = () => {
    const newCourse: AcademicCourse = {
      id: makeId('crs'),
      code: 'NEW 101',
      title: 'Subject Title',
      units: 3,
      section: '',
      instructor: '',
      colorId: COURSE_COLORS[draftCourses.length % COURSE_COLORS.length].id,
      slots: [
        {
          id: makeId('slot'),
          days: ['MON', 'WED'],
          startMinutes: 480,
          endMinutes: 570,
          room: 'TBA',
        },
      ],
      grade: '',
      maxAbsences: 3,
    };
    setDraftCourses((prev) => [...prev, newCourse]);
  };

  const handleConfirmSave = () => {
    if (!draftMeta || draftCourses.length === 0) {
      setErrorMsg('Add at least one subject before saving your schedule.');
      return;
    }
    onSaveCor(
      { ...draftMeta, mode: scheduleMode },
      draftCourses,
      { replaceAll: hasExistingCor ? replaceAll : true }
    );
    handleClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title={step === 'upload' ? 'Upload COR → Auto Schedule' : 'Review & Confirm Schedule'}
      subtitle={
        step === 'upload'
          ? '100% private on-device parsing for PDF, photo, or pasted COR'
          : `${draftCourses.length} ${draftCourses.length === 1 ? 'subject' : 'subjects'} detected — edit anything before saving`
      }
      maxWidthClass="max-w-2xl"
    >
      {step === 'upload' ? (
        <div className="space-y-4">
          {/* Student / Faculty Switch */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-100/80 dark:bg-white/6 p-1">
            {(['student', 'faculty'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setScheduleMode(m)}
                className={`flex-1 min-h-[38px] rounded-xl text-xs font-bold transition cursor-pointer ${
                  scheduleMode === m
                    ? 'bg-white dark:bg-[#1D4ED8] text-[#1D4ED8] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'student' ? 'Student COR' : 'Faculty Teaching Load'}
              </button>
            ))}
          </div>

          {/* Input Mode Tabs */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              className={`flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                inputMode === 'file'
                  ? 'bg-blue-50 dark:bg-[#1D4ED8]/25 border-[#1D4ED8]/40 text-[#1D4ED8] dark:text-[#FACC15]'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              <FileArrowUp className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span>Upload PDF / Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              className={`flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                inputMode === 'paste'
                  ? 'bg-blue-50 dark:bg-[#1D4ED8]/25 border-[#1D4ED8]/40 text-[#1D4ED8] dark:text-[#FACC15]'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              <ClipboardText className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span>Paste COR Text</span>
            </button>
          </div>

          {inputMode === 'file' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-3xl border-2 border-dashed p-6 text-center transition ${
                isDragging
                  ? 'border-[#1D4ED8] bg-blue-50/70 dark:bg-blue-500/15'
                  : 'border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-white/4'
              }`}
            >
              <HeronMascot
                pose="checklist-clipboard"
                decorative
                className="mx-auto h-20 w-20 drop-shadow-[0_8px_16px_rgba(11,31,75,0.18)]"
              />
              <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                {scheduleMode === 'faculty'
                  ? 'Drop your teaching load PDF or photo here'
                  : 'Drop your UMak COR PDF or screenshot here'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supports PDF, PNG, JPG, WEBP, and TXT · Processed privately on your device
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,application/pdf,image/*"
                className="hidden"
                data-testid="cor-file-input"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleFile(file);
                  e.target.value = '';
                }}
              />

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-xs font-bold text-white shadow-sm hover:bg-[#1E40AF] active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                >
                  <FileArrowUp className="h-4 w-4" weight="bold" aria-hidden="true" />
                  <span>Choose COR File</span>
                </button>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleLoadSample}
                  data-testid="cor-load-sample-btn"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/35 px-4 text-xs font-bold text-amber-900 dark:text-[#FACC15] hover:bg-amber-100 dark:hover:bg-amber-400/25 transition cursor-pointer"
                >
                  <Sparkle className="h-4 w-4" weight="fill" aria-hidden="true" />
                  <span>Try Sample COR</span>
                </button>
              </div>

              {isProcessing && (
                <div className="mt-4 space-y-1.5 text-left max-w-sm mx-auto">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span>{progressLabel || 'Processing...'}</span>
                    <span className="tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] dark:bg-[#FACC15] transition-all duration-300"
                      style={{ width: `${Math.max(8, progressPct)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                rows={7}
                data-testid="cor-paste-textarea"
                placeholder={`Paste lines from your COR, for example:\nCS 301  Software Engineering  3  III-BSCS  M/W  08:00AM-09:30AM  HPSB 1005  Prof. Santos\nGE 108  Ethics  3  III-BSCS  F  08:00AM-11:00AM  ACAD 403  Prof. Mendoza`}
                className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3.5 py-3 text-xs text-slate-900 dark:text-white font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/35 px-3 text-xs font-semibold text-amber-900 dark:text-[#FACC15] cursor-pointer"
                >
                  <Sparkle className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                  <span>Load Sample</span>
                </button>
                <button
                  type="button"
                  onClick={handleParsePasted}
                  data-testid="cor-parse-paste-btn"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-xs font-bold text-white hover:bg-[#1E40AF] transition cursor-pointer"
                >
                  <span>Extract Schedule</span>
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/15 p-3 text-xs text-rose-800 dark:text-rose-200">
              <WarningCircle className="h-4 w-4 shrink-0 mt-0.5" weight="fill" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {warnings.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-400/30 bg-amber-50 dark:bg-amber-400/12 p-3 text-xs text-amber-900 dark:text-amber-100 space-y-1">
              {warnings.map((w, idx) => (
                <p key={idx} className="flex items-start gap-2">
                  <WarningCircle className="h-4 w-4 shrink-0 mt-0.5" weight="fill" aria-hidden="true" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          {/* Term Metadata Editor */}
          {draftMeta && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Academic Year
                </span>
                <input
                  type="text"
                  value={draftMeta.schoolYear}
                  onChange={(e) => setDraftMeta({ ...draftMeta, schoolYear: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Semester / Term
                </span>
                <select
                  value={draftMeta.semester}
                  onChange={(e) => setDraftMeta({ ...draftMeta, semester: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option>1st Semester</option>
                  <option>2nd Semester</option>
                  <option>3rd Semester</option>
                  <option>Midyear / Summer</option>
                </select>
              </label>
            </div>
          )}

          {/* Extracted Courses Editable List */}
          <div className="space-y-2.5 max-h-[48vh] overflow-y-auto pr-1">
            {draftCourses.map((course) => {
              const slot = course.slots[0] ?? {
                id: 'tmp',
                days: [] as DayKey[],
                startMinutes: null,
                endMinutes: null,
                room: 'TBA',
              };
              return (
                <div
                  key={course.id}
                  className="rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50/70 dark:bg-white/5 p-3 space-y-2.5"
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="text"
                      value={course.code}
                      aria-label="Course code"
                      onChange={(e) => updateDraftCourse(course.id, { code: e.target.value.toUpperCase() })}
                      className="w-24 min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs font-bold text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={course.title}
                      aria-label="Course title"
                      onChange={(e) => updateDraftCourse(course.id, { title: e.target.value })}
                      className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs font-medium text-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="12"
                      value={course.units}
                      aria-label="Units"
                      onChange={(e) =>
                        updateDraftCourse(course.id, { units: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-16 min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs font-bold text-center text-slate-900 dark:text-white tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${course.code}`}
                      onClick={() => setDraftCourses((prev) => prev.filter((c) => c.id !== course.id))}
                      className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash className="h-4 w-4" weight="bold" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Days toggle row */}
                  <div className="flex flex-wrap items-center gap-1">
                    {DAY_ORDER.map((day) => {
                      const active = slot.days.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDayOnCourse(course.id, day)}
                          className={`min-h-[28px] px-2 rounded-lg text-[10.5px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-[#1D4ED8] text-white dark:bg-[#FACC15] dark:text-[#0B1F4B]'
                              : 'bg-white dark:bg-white/8 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {DAY_LABELS[day].short}
                        </button>
                      );
                    })}
                  </div>

                  {/* Time, Room, Instructor */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="time"
                      aria-label="Start time"
                      value={formatMinutesToInput(slot.startMinutes)}
                      onChange={(e) =>
                        updateFirstSlot(course.id, { startMinutes: parseInputTimeToMinutes(e.target.value) })
                      }
                      className="min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="time"
                      aria-label="End time"
                      value={formatMinutesToInput(slot.endMinutes)}
                      onChange={(e) =>
                        updateFirstSlot(course.id, { endMinutes: parseInputTimeToMinutes(e.target.value) })
                      }
                      className="min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Room"
                      value={slot.room}
                      onChange={(e) => updateFirstSlot(course.id, { room: e.target.value })}
                      className="min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Instructor / Sec."
                      value={course.instructor}
                      onChange={(e) => updateDraftCourse(course.id, { instructor: e.target.value })}
                      className="min-h-[34px] rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddBlankRow}
              className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 dark:border-white/20 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:bg-blue-50/50 dark:hover:bg-white/5 cursor-pointer"
            >
              <Plus className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span>Add Missing Subject</span>
            </button>
          </div>

          {hasExistingCor && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceAll}
                onChange={(e) => setReplaceAll(e.target.checked)}
                className="h-4 w-4 rounded accent-[#1D4ED8]"
              />
              <span>Also clear old deadlines, attendance, and notes for the new semester</span>
            </label>
          )}

          {errorMsg && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-300">{errorMsg}</p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setStep('upload')}
              className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-white/15 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleConfirmSave}
              data-testid="cor-save-schedule-btn"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-xs font-bold text-white hover:bg-[#1E40AF] active:scale-[0.98] transition cursor-pointer"
            >
              <CheckCircle className="h-4 w-4" weight="fill" aria-hidden="true" />
              <span>
                Save {draftCourses.length} {draftCourses.length === 1 ? 'Class' : 'Classes'} (
                {Math.round(draftCourses.reduce((s, c) => s + c.units, 0) * 10) / 10} units)
              </span>
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
};
