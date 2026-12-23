import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowSquareOut,
  CalendarBlank,
  CalendarCheck,
  CalendarPlus,
  CheckCircle,
  Clock,
  DownloadSimple,
  FileArrowUp,
  FolderOpen,
  GraduationCap,
  LinkSimple,
  MapPin,
  PencilSimple,
  Plus,
  Trash,
  Users,
  WarningCircle,
} from '@phosphor-icons/react';
import { BottomSheet } from '../components/BottomSheet';
import { CorUploadModal } from '../components/CorUploadModal';
import { CourseFormSheet } from '../components/CourseFormSheet';
import { HeronAvatar, HeronMascot } from '../components/HeronMascot';
import type { ToastMessage } from '../components/ToastHost';
import { CAMPUS_INFO } from '../data/campus';
import type { Language } from '../data/i18n';
import {
  DAY_LABELS,
  DAY_ORDER,
  SAMPLE_UMAK_COR_TEXT,
  UMAK_GRADE_OPTIONS,
  computeCumulativeGwa,
  computeSemesterGwa,
  computeTargetGradeNeeded,
  detectScheduleConflicts,
  findFreeGaps,
  formatDeadlineCountdown,
  formatMinutesTo12h,
  generateScheduleIcs,
  getCourseColor,
  getCurrentAndNextClass,
  getManilaNowParts,
  getWeatherAlertsForSchedule,
  isSafeAcademicUrl,
  normalizeAcademicUrl,
  parseCorText,
  summarizeAttendance,
  triggerIcsDownload,
  type AcademicCourse,
  type AcademicData,
  type AcademicDeadline,
  type AttendanceStatus,
  type CorDocumentMeta,
  type CourseVaultItem,
  type DayKey,
  type DeadlineKind,
} from '../lib/academics';
import type { UmakWeatherPayload } from '../lib/umakWeather';

type AcademicsSubTab = 'schedule' | 'grades' | 'tasks' | 'attendance' | 'vault';

interface AcademicsScreenProps {
  academicData: AcademicData;
  language: Language;
  defaultRoleMode: 'student' | 'faculty';
  weather?: UmakWeatherPayload | null;
  onOpenHeron?: () => void;
  onOpenProfile?: () => void;
  studentName?: string;
  photoURL?: string;
  onApplyUploadedCor: (
    meta: CorDocumentMeta,
    courses: AcademicCourse[],
    options?: { replaceAll?: boolean }
  ) => void;
  onClearCor: (options?: { keepCompanions?: boolean }) => void;
  onUpsertCourse: (course: AcademicCourse) => void;
  onDeleteCourse: (courseId: string) => void;
  onUpdateCourseGrade: (courseId: string, grade: string) => void;
  onUpdateCourseMaxAbsences: (courseId: string, maxAbsences: number) => void;
  onUpdateGwaSettings: (patch: {
    previousCumulativeUnits?: number;
    previousCumulativeGwa?: number | null;
    targetGwa?: number;
  }) => void;
  onAddDeadline: (input: Omit<AcademicDeadline, 'id' | 'completed' | 'createdAt'>) => void;
  onToggleDeadline: (id: string) => void;
  onDeleteDeadline: (id: string) => void;
  onLogAttendance: (courseId: string, status: AttendanceStatus, date: string, note?: string) => void;
  onDeleteAttendanceRecord: (recordId: string) => void;
  onAddVaultItem: (input: Omit<CourseVaultItem, 'id'>) => void;
  onDeleteVaultItem: (itemId: string) => void;
  onToast: (text: string, tone?: ToastMessage['tone']) => void;
}

const SUB_TABS: Array<{ id: AcademicsSubTab; label: string; icon: React.ComponentType<any> }> = [
  { id: 'schedule', label: 'Schedule', icon: CalendarBlank },
  { id: 'grades', label: 'Grades & GWA', icon: GraduationCap },
  { id: 'tasks', label: 'Tasks & Exams', icon: CalendarCheck },
  { id: 'attendance', label: 'Attendance', icon: Users },
  { id: 'vault', label: 'Links & Notes', icon: FolderOpen },
];

const DEADLINE_KINDS: Array<{ id: DeadlineKind; label: string }> = [
  { id: 'assignment', label: 'Assignment' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'midterm', label: 'Midterm' },
  { id: 'final', label: 'Final Exam' },
  { id: 'project', label: 'Project' },
  { id: 'other', label: 'Other' },
];

export const AcademicsScreen: React.FC<AcademicsScreenProps> = ({
  academicData,
  defaultRoleMode,
  weather,
  onOpenHeron,
  onOpenProfile,
  studentName = 'Makati Heron',
  photoURL = '',
  onApplyUploadedCor,
  onClearCor,
  onUpsertCourse,
  onDeleteCourse,
  onUpdateCourseGrade,
  onUpdateCourseMaxAbsences,
  onUpdateGwaSettings,
  onAddDeadline,
  onToggleDeadline,
  onDeleteDeadline,
  onLogAttendance,
  onDeleteAttendanceRecord,
  onAddVaultItem,
  onDeleteVaultItem,
  onToast,
}) => {
  const manilaNow = useMemo(() => getManilaNowParts(), []);
  const initialDay: DayKey = manilaNow.dayKey === 'SUN' ? 'MON' : manilaNow.dayKey;

  const [subTab, setSubTab] = useState<AcademicsSubTab>('schedule');
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [selectedDay, setSelectedDay] = useState<DayKey>(initialDay);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [courseSheetOpen, setCourseSheetOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<AcademicCourse | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [keepCompanionsOnClear, setKeepCompanionsOnClear] = useState(false);

  // Task form state
  const [taskFilter, setTaskFilter] = useState<'pending' | 'done' | 'all'>('pending');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCourseId, setTaskCourseId] = useState('');
  const [taskKind, setTaskKind] = useState<DeadlineKind>('assignment');
  const [taskDueDate, setTaskDueDate] = useState(manilaNow.isoDate);
  const [taskDueTime, setTaskDueTime] = useState('23:59');
  const [taskNotes, setTaskNotes] = useState('');

  // Vault form state
  const [vaultCourseId, setVaultCourseId] = useState('');
  const [vaultLabel, setVaultLabel] = useState('');
  const [vaultUrl, setVaultUrl] = useState('');
  const [vaultNote, setVaultNote] = useState('');

  // Attendance expanded log
  const [expandedAttCourse, setExpandedAttCourse] = useState<string | null>(null);

  const { courses, corMeta, deadlines, attendance, vaultItems } = academicData;
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);

  const { current: currentClass, next: nextClass } = useMemo(
    () => getCurrentAndNextClass(courses),
    [courses]
  );
  const conflicts = useMemo(() => detectScheduleConflicts(courses), [courses]);
  const weatherAlerts = useMemo(
    () => getWeatherAlertsForSchedule(courses, weather),
    [courses, weather]
  );
  const selectedDayGaps = useMemo(
    () => findFreeGaps(courses, selectedDay, 45),
    [courses, selectedDay]
  );

  const daySessions = useMemo(() => {
    const items: Array<{ course: AcademicCourse; slot: AcademicCourse['slots'][number] }> = [];
    for (const c of courses) {
      for (const s of c.slots) {
        if (s.days.includes(selectedDay)) {
          items.push({ course: c, slot: s });
        }
      }
    }
    return items.sort((a, b) => (a.slot.startMinutes ?? 9999) - (b.slot.startMinutes ?? 9999));
  }, [courses, selectedDay]);

  const gwaSummary = useMemo(() => computeSemesterGwa(courses), [courses]);
  const cumulativeGwa = useMemo(
    () =>
      computeCumulativeGwa(
        academicData.previousCumulativeUnits,
        academicData.previousCumulativeGwa,
        gwaSummary
      ),
    [academicData.previousCumulativeUnits, academicData.previousCumulativeGwa, gwaSummary]
  );
  const targetSim = useMemo(
    () =>
      computeTargetGradeNeeded(
        gwaSummary.weightedSum,
        gwaSummary.gradedUnits,
        gwaSummary.ungradedUnits,
        academicData.targetGwa
      ),
    [gwaSummary, academicData.targetGwa]
  );

  const filteredDeadlines = useMemo(() => {
    return deadlines
      .filter((d) =>
        taskFilter === 'pending' ? !d.completed : taskFilter === 'done' ? d.completed : true
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [deadlines, taskFilter]);

  const handleExportIcs = () => {
    if (courses.length === 0) {
      onToast('Upload or add classes first to export your calendar.', 'info');
      return;
    }
    const ics = generateScheduleIcs(courses, corMeta);
    const termSlug = (corMeta?.semester || 'term').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerIcsDownload(ics, `umak-schedule-${termSlug}.ics`);
    onToast('Calendar (.ics) exported with 15-min class reminders!', 'success');
  };

  const handleConfirmClearCor = () => {
    onClearCor({ keepCompanions: keepCompanionsOnClear });
    setClearModalOpen(false);
    setKeepCompanionsOnClear(false);
    onToast('COR cleared — ready to upload a new semester or school year!', 'success');
  };

  const handleQuickSampleCor = () => {
    const parsed = parseCorText(SAMPLE_UMAK_COR_TEXT, {
      sourceFileName: 'Sample UMak COR (Preview)',
      mode: defaultRoleMode,
    });
    onApplyUploadedCor(parsed.meta, parsed.courses, { replaceAll: true });
    onToast('Loaded sample UMak schedule preview!', 'success');
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddDeadline({
      courseId: taskCourseId || null,
      title: taskTitle.trim(),
      kind: taskKind,
      dueDate: taskDueDate || manilaNow.isoDate,
      dueTime: taskDueTime || '23:59',
      notes: taskNotes.trim(),
    });
    setTaskTitle('');
    setTaskNotes('');
    onToast('Added to Tasks & Exams!', 'success');
  };

  const handleAddVaultSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultLabel.trim()) return;
    if (vaultUrl.trim() && !isSafeAcademicUrl(vaultUrl)) {
      onToast('Please enter a valid http:// or https:// URL.', 'info');
      return;
    }
    onAddVaultItem({
      courseId: vaultCourseId || courses[0]?.id || '',
      label: vaultLabel.trim(),
      url: vaultUrl.trim() ? normalizeAcademicUrl(vaultUrl) : '',
      note: vaultNote.trim(),
    });
    setVaultLabel('');
    setVaultUrl('');
    setVaultNote('');
    onToast('Saved link & note to subject vault!', 'success');
  };

  const totalUnits = Math.round(courses.reduce((s, c) => s + c.units, 0) * 10) / 10;

  return (
    <div className="pb-32 lg:pb-12">
      {/* Header */}
      <header className="sticky top-0 z-30 pt-safe bg-slate-50 dark:bg-[#060E21] border-b border-slate-200/80 dark:border-white/10 shadow-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
              Academics
            </h1>
            <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {corMeta
                ? `${corMeta.semester} · ${corMeta.schoolYear} · ${totalUnits} units`
                : 'COR auto-scheduler, GWA calculator, deadlines & more'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              data-testid="academics-upload-cor-btn"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 sm:px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer"
            >
              <FileArrowUp className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span className="hidden sm:inline">{courses.length > 0 ? 'Upload New COR' : 'Upload COR'}</span>
              <span className="sm:hidden">COR</span>
            </button>
            {courses.length > 0 && (
              <button
                type="button"
                onClick={() => setClearModalOpen(true)}
                data-testid="academics-clear-cor-btn"
                aria-label="Clear current uploaded COR"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 px-2.5 sm:px-3 text-xs font-bold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-500/25 active:scale-[0.97] transition cursor-pointer"
              >
                <Trash className="h-4 w-4" weight="bold" aria-hidden="true" />
                <span className="hidden sm:inline">Clear COR</span>
              </button>
            )}
            {onOpenHeron && (
              <button
                type="button"
                onClick={onOpenHeron}
                aria-label="Open Ask Heron AI assistant"
                className="lg:hidden flex h-[42px] w-[42px] items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1F4B] to-[#1D4ED8] border border-[#FACC15]/45 shadow-xs hover:brightness-110 active:scale-[0.95] transition cursor-pointer"
              >
                <HeronAvatar pose="wave-hello" size="xs" />
              </button>
            )}
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Open Profile and Digital ID settings"
                className="lg:hidden flex h-[42px] w-[42px] items-center justify-center rounded-2xl overflow-hidden bg-white dark:bg-white/10 border border-slate-200/85 dark:border-white/12 shadow-xs active:scale-[0.95] transition cursor-pointer"
              >
                {photoURL ? (
                  <img
                    src={photoURL}
                    alt={studentName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-extrabold text-[#1D4ED8] dark:text-[#FACC15]">
                    {(studentName || 'MH').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 space-y-5">
        {/* Sub-tab navigation */}
        <div
          role="tablist"
          aria-label="Academic tools"
          className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
        >
          {SUB_TABS.map(({ id, label, icon: Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(id)}
                className={`relative inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#1D4ED8]/40'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="academics-subtab-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-2xl bg-[#1D4ED8] shadow-xs"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" weight={active ? 'fill' : 'duotone'} aria-hidden="true" />
                <span className="relative z-10 whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>

        {/* ================================================================ */}
        {/* SUB-TAB 1: SCHEDULE & COR                                        */}
        {/* ================================================================ */}
        {subTab === 'schedule' && (
          <div className="space-y-4">
            {courses.length === 0 ? (
              <section className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-6 sm:p-8 text-center shadow-xs space-y-4">
                <HeronMascot
                  pose="walking-backpack-schedule"
                  decorative
                  className="mx-auto h-28 w-28 drop-shadow-[0_12px_20px_rgba(11,31,75,0.2)]"
                />
                <div className="max-w-lg mx-auto space-y-1.5">
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    Upload your COR to build your full schedule
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Upload a clear screenshot or photo of your UMak Certificate of Registration. We extract your subjects, rooms, times, instructors, and units privately on your device — ready for timetables, GWA math, deadlines, attendance, and calendar export.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#1E40AF] active:scale-[0.98] transition cursor-pointer"
                  >
                    <FileArrowUp className="h-4.5 w-4.5" weight="bold" aria-hidden="true" />
                    <span>Upload COR Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCourse(null);
                      setCourseSheetOpen(true);
                    }}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/10 px-4 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 transition cursor-pointer"
                  >
                    <Plus className="h-4 w-4" weight="bold" aria-hidden="true" />
                    <span>Add Manually</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickSampleCor}
                    data-testid="empty-try-sample-btn"
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/35 px-4 text-xs sm:text-sm font-bold text-amber-900 dark:text-[#FACC15] hover:bg-amber-100 transition cursor-pointer"
                  >
                    <span>Try Sample COR</span>
                  </button>
                </div>
              </section>
            ) : (
              <>
                {/* Term Actions Bar */}
                <section className="rounded-3xl bg-gradient-to-r from-[#0B1F4B] to-[#1D4ED8] text-white p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#0B1F4B] uppercase tracking-wide">
                        {corMeta?.mode === 'faculty' ? 'Faculty Load' : 'Enrolled COR'}
                      </span>
                      <span className="text-xs font-semibold text-blue-100">
                        {corMeta?.semester} · {corMeta?.schoolYear}
                      </span>
                    </div>
                    <h2 className="text-lg font-extrabold truncate">
                      {courses.length} {courses.length === 1 ? 'Subject' : 'Subjects'} · {totalUnits} Units
                    </h2>
                    <p className="text-xs text-blue-100/90 truncate">
                      {corMeta?.sourceFileName || 'On-device schedule'}
                      {corMeta?.program ? ` · ${corMeta.program}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCourse(null);
                        setCourseSheetOpen(true);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3 text-xs font-bold text-white transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                      <span>Add Class</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportIcs}
                      data-testid="export-ics-btn"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FACC15] hover:brightness-95 px-3 text-xs font-extrabold text-[#0B1F4B] transition cursor-pointer"
                    >
                      <DownloadSimple className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                      <span>Export .ics</span>
                    </button>
                  </div>
                </section>

                {/* Live Status / Weather / Conflict Alerts */}
                {(currentClass || nextClass || conflicts.length > 0 || weatherAlerts.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(currentClass || nextClass) && (
                      <div
                        className={`rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-3.5 flex items-center gap-3 ${
                          conflicts.length === 0 && weatherAlerts.length === 0 ? 'md:col-span-2' : ''
                        }`}
                      >
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${currentClass ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-blue-100 text-[#1D4ED8] dark:bg-blue-500/20 dark:text-[#FACC15]'}`}>
                          <Clock className="h-5.5 w-5.5" weight="duotone" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            {currentClass ? `Ongoing · ${currentClass.minutesDelta}m left` : `Next Class · ${nextClass ? DAY_LABELS[nextClass.dayKey].short : ''}`}
                          </p>
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {(currentClass ?? nextClass)?.course.code} — {(currentClass ?? nextClass)?.course.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {formatMinutesTo12h((currentClass ?? nextClass)?.slot.startMinutes ?? null)} · {(currentClass ?? nextClass)?.slot.room || 'TBA'}
                          </p>
                        </div>
                      </div>
                    )}

                    {conflicts.length > 0 && (
                      <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 p-3.5 flex items-start gap-2.5 text-rose-900 dark:text-rose-100">
                        <WarningCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-300" weight="fill" aria-hidden="true" />
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold">
                            {conflicts.length} Schedule {conflicts.length === 1 ? 'Conflict' : 'Conflicts'} Detected
                          </p>
                          <p>
                            {conflicts[0].courseA.code} & {conflicts[0].courseB.code} overlap on{' '}
                            {DAY_LABELS[conflicts[0].dayKey].full} ({formatMinutesTo12h(conflicts[0].overlapStart)}–
                            {formatMinutesTo12h(conflicts[0].overlapEnd)}).
                          </p>
                        </div>
                      </div>
                    )}

                    {weatherAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="rounded-2xl bg-amber-50 dark:bg-amber-400/14 border border-amber-200 dark:border-amber-400/30 p-3.5 flex items-start gap-2.5 text-amber-950 dark:text-amber-100"
                      >
                        <WarningCircle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-[#FACC15]" weight="fill" aria-hidden="true" />
                        <p className="text-xs leading-snug">
                          <span className="font-bold">Weather × Class: </span>
                          {alert.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Day / Week Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {DAY_ORDER.map((day) => {
                      const count = courses.reduce(
                        (sum, c) => sum + c.slots.filter((s) => s.days.includes(day)).length,
                        0
                      );
                      const active = viewMode === 'day' && selectedDay === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            setViewMode('day');
                            setSelectedDay(day);
                          }}
                          className={`min-h-[38px] rounded-xl px-3 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                            active
                              ? 'bg-[#0B1F4B] text-white dark:bg-[#FACC15] dark:text-[#0B1F4B]'
                              : 'bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span>{DAY_LABELS[day].short}</span>
                          {count > 0 && (
                            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${active ? 'bg-white/20 dark:bg-[#0B1F4B]/15' : 'bg-slate-100 dark:bg-white/10'}`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-white/8 p-1">
                    {(['day', 'week'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setViewMode(m)}
                        className={`min-h-[32px] rounded-lg px-3 text-xs font-bold transition cursor-pointer ${
                          viewMode === m
                            ? 'bg-white dark:bg-[#1D4ED8] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m === 'day' ? 'Day View' : 'Weekly Grid'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day View */}
                {viewMode === 'day' ? (
                  <div className="space-y-3">
                    {selectedDayGaps.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-bold text-slate-800 dark:text-white">Free gaps:</span>
                        {selectedDayGaps.map((g, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200"
                          >
                            {formatMinutesTo12h(g.startMinutes)}–{formatMinutesTo12h(g.endMinutes)} ({g.durationMinutes}m)
                          </span>
                        ))}
                      </div>
                    )}

                    {daySessions.length === 0 ? (
                      <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-8 text-center">
                        <p className="text-sm font-bold text-slate-800 dark:text-white">
                          No classes on {DAY_LABELS[selectedDay].full}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Enjoy your free day or review upcoming tasks & exams.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {daySessions.map(({ course, slot }) => {
                          const color = getCourseColor(course.colorId);
                          const isNow =
                            currentClass?.course.id === course.id && currentClass.slot.id === slot.id;
                          return (
                            <article
                              key={`${course.id}-${slot.id}`}
                              className={`rounded-2xl border p-4 space-y-2.5 ${color.bg} ${color.border}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-extrabold ${color.badge}`}>
                                      {course.code}
                                    </span>
                                    <span className="text-[11px] font-semibold opacity-80">
                                      {course.units} units{course.section ? ` · ${course.section}` : ''}
                                    </span>
                                    {isNow && (
                                      <span className="inline-flex items-center rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                        NOW
                                      </span>
                                    )}
                                  </div>
                                  <h3 className={`mt-1.5 text-sm font-bold leading-snug ${color.text}`}>
                                    {course.title}
                                  </h3>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    aria-label={`Edit ${course.code}`}
                                    onClick={() => {
                                      setEditingCourse(course);
                                      setCourseSheetOpen(true);
                                    }}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10 text-slate-700 dark:text-white hover:bg-white cursor-pointer"
                                  >
                                    <PencilSimple className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete ${course.code}`}
                                    onClick={() => {
                                      onDeleteCourse(course.id);
                                      onToast(`Removed ${course.code}`, 'info');
                                    }}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/70 dark:bg-white/10 text-rose-600 dark:text-rose-300 hover:bg-rose-50 cursor-pointer"
                                  >
                                    <Trash className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5 opacity-75" weight="bold" aria-hidden="true" />
                                  {formatMinutesTo12h(slot.startMinutes)} – {formatMinutesTo12h(slot.endMinutes)}
                                </span>
                                <a
                                  href={CAMPUS_INFO.campusMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 underline decoration-dotted hover:text-[#1D4ED8] dark:hover:text-[#FACC15]"
                                >
                                  <MapPin className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                                  <span>{slot.room || 'TBA'}</span>
                                  <ArrowSquareOut className="h-3 w-3 opacity-70" aria-hidden="true" />
                                </a>
                              </div>

                              {course.instructor && (
                                <p className="text-[11.5px] text-slate-600 dark:text-slate-300">
                                  {course.instructor}
                                </p>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Full Mon-Sat Weekly Grid */
                  <div className="overflow-x-auto pb-2">
                    <div className="grid grid-cols-6 gap-2.5 min-w-[780px]">
                      {DAY_ORDER.map((day) => {
                        const list = courses
                          .flatMap((c) =>
                            c.slots
                              .filter((s) => s.days.includes(day))
                              .map((s) => ({ course: c, slot: s }))
                          )
                          .sort((a, b) => (a.slot.startMinutes ?? 9999) - (b.slot.startMinutes ?? 9999));
                        const isToday = manilaNow.dayKey === day;
                        return (
                          <div
                            key={day}
                            className={`rounded-2xl border p-2.5 space-y-2 ${
                              isToday
                                ? 'bg-blue-50/50 dark:bg-[#1D4ED8]/15 border-[#1D4ED8]/40 dark:border-[#FACC15]/40'
                                : 'bg-white dark:bg-[#0B1733] border-slate-200/80 dark:border-white/10'
                            }`}
                          >
                            <p className={`text-xs font-extrabold text-center py-1 rounded-lg ${isToday ? 'bg-[#1D4ED8] text-white dark:bg-[#FACC15] dark:text-[#0B1F4B]' : 'text-slate-700 dark:text-slate-200'}`}>
                              {DAY_LABELS[day].full}
                            </p>
                            {list.length === 0 ? (
                              <p className="text-[11px] text-center text-slate-400 py-4">Free</p>
                            ) : (
                              list.map(({ course, slot }) => {
                                const color = getCourseColor(course.colorId);
                                return (
                                  <button
                                    key={`${course.id}-${slot.id}-${day}`}
                                    type="button"
                                    onClick={() => {
                                      setEditingCourse(course);
                                      setCourseSheetOpen(true);
                                    }}
                                    className={`w-full rounded-xl border p-2 text-left transition hover:brightness-95 cursor-pointer ${color.bg} ${color.border}`}
                                  >
                                    <p className="text-[10.5px] font-extrabold truncate">{course.code}</p>
                                    <p className="text-[10.5px] font-semibold opacity-85 truncate">
                                      {formatMinutesTo12h(slot.startMinutes)}
                                    </p>
                                    <p className="text-[10px] opacity-75 truncate">{slot.room || 'TBA'}</p>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 2: GRADES & GWA CALCULATOR                               */}
        {/* ================================================================ */}
        {subTab === 'grades' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Semester GWA</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums" data-testid="semester-gwa-value">
                  {gwaSummary.gwa !== null ? gwaSummary.gwa.toFixed(4) : '—'}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#FACC15] truncate">
                  {gwaSummary.standing}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Cumulative GPA</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {cumulativeGwa !== null ? cumulativeGwa.toFixed(4) : '—'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Prev + current graded units
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Graded Units</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {gwaSummary.gradedUnits} / {gwaSummary.totalUnits}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {gwaSummary.ungradedUnits} remaining
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Target Simulator</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {targetSim.status === 'achievable'
                    ? `Need ~${targetSim.requiredAvg?.toFixed(2)}`
                    : targetSim.status === 'achieved'
                    ? 'On track!'
                    : targetSim.status === 'impossible'
                    ? 'Raise target'
                    : 'Add ungraded'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  To hit {academicData.targetGwa.toFixed(2)} GWA
                </p>
              </div>
            </div>

            {/* Cumulative & Target inputs */}
            <section className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Previous Cumulative Units
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={academicData.previousCumulativeUnits || ''}
                  placeholder="e.g. 42"
                  onChange={(e) =>
                    onUpdateGwaSettings({
                      previousCumulativeUnits: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Previous Cumulative GWA
                </span>
                <input
                  type="number"
                  min="1"
                  max="5"
                  step="0.01"
                  value={academicData.previousCumulativeGwa ?? ''}
                  placeholder="e.g. 1.65"
                  onChange={(e) =>
                    onUpdateGwaSettings({
                      previousCumulativeGwa: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Target Semester GWA
                </span>
                <input
                  type="number"
                  min="1"
                  max="3"
                  step="0.05"
                  value={academicData.targetGwa}
                  onChange={(e) =>
                    onUpdateGwaSettings({
                      targetGwa: Math.max(1, Math.min(3, Number(e.target.value) || 1.5)),
                    })
                  }
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </label>
            </section>

            {/* Subject Grade List */}
            {courses.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-8 text-center">
                <p className="text-sm font-bold text-slate-800 dark:text-white">
                  Upload your COR first to load all subjects & units automatically
                </p>
              </div>
            ) : (
              <section className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/8 overflow-hidden">
                {courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {course.code}{' '}
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          · {course.units} units
                        </span>
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {course.title}
                      </p>
                    </div>
                    <select
                      aria-label={`Grade for ${course.code}`}
                      value={course.grade}
                      onChange={(e) => onUpdateCourseGrade(course.id, e.target.value)}
                      className="min-h-[38px] w-24 shrink-0 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-2.5 text-xs font-bold text-slate-900 dark:text-white"
                    >
                      <option value="">—</option>
                      {UMAK_GRADE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 3: TASKS, QUIZZES & EXAM TRACKER                         */}
        {/* ================================================================ */}
        {subTab === 'tasks' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddTaskSubmit}
              className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 space-y-3"
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Add Assignment, Quiz, or Exam
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Task title (e.g. Midterm Exam)"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="lg:col-span-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
                <select
                  value={taskCourseId}
                  onChange={(e) => setTaskCourseId(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">General / All Subjects</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <select
                  value={taskKind}
                  onChange={(e) => setTaskKind(e.target.value as DeadlineKind)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                >
                  {DEADLINE_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="time"
                  value={taskDueTime}
                  onChange={(e) => setTaskDueTime(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Notes (optional)"
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  className="col-span-2 sm:col-span-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="col-span-2 sm:col-span-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] text-xs font-bold text-white hover:bg-[#1E40AF] cursor-pointer"
                >
                  <Plus className="h-4 w-4" weight="bold" aria-hidden="true" />
                  <span>Add Task</span>
                </button>
              </div>
            </form>

            <div className="flex items-center gap-2">
              {(['pending', 'done', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTaskFilter(f)}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-bold capitalize cursor-pointer ${
                    taskFilter === f
                      ? 'bg-[#0B1F4B] text-white dark:bg-[#FACC15] dark:text-[#0B1F4B]'
                      : 'bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredDeadlines.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No {taskFilter === 'all' ? '' : taskFilter} deadlines yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredDeadlines.map((dl) => {
                  const course = dl.courseId ? courseMap.get(dl.courseId) : null;
                  const countdown = formatDeadlineCountdown(dl.dueDate);
                  return (
                    <div
                      key={dl.id}
                      className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-3.5 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleDeadline(dl.id)}
                        className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <CheckCircle
                          className={`h-5 w-5 shrink-0 mt-0.5 ${dl.completed ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'}`}
                          weight={dl.completed ? 'fill' : 'regular'}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className={`text-sm font-bold ${dl.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                              {dl.title}
                            </p>
                            {course && (
                              <span className="rounded-md bg-blue-50 dark:bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8] dark:text-[#FACC15]">
                                {course.code}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                countdown.tone === 'rose'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                                  : countdown.tone === 'amber'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200'
                                  : 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200'
                              }`}
                            >
                              {countdown.label}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {DEADLINE_KINDS.find((k) => k.id === dl.kind)?.label} · {dl.dueDate} {dl.dueTime}
                            {dl.notes ? ` · ${dl.notes}` : ''}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${dl.title}`}
                        onClick={() => onDeleteDeadline(dl.id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash className="h-4 w-4" weight="bold" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 4: ATTENDANCE & ABSENCE COUNTER                          */}
        {/* ================================================================ */}
        {subTab === 'attendance' && (
          <div className="space-y-3">
            {courses.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Upload your COR or add classes first to track attendance per subject.
              </div>
            ) : (
              courses.map((course) => {
                const records = attendance.filter((r) => r.courseId === course.id);
                const summary = summarizeAttendance(records, course.maxAbsences || 3);
                const isExpanded = expandedAttCourse === course.id;
                return (
                  <div
                    key={course.id}
                    className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {course.code}{' '}
                          <span className="font-medium text-slate-500 dark:text-slate-400">
                            · {course.title}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          Present: {summary.present} · Late: {summary.late} · Absent: {summary.absent} · Excused: {summary.excused}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            summary.riskLevel === 'danger'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200'
                              : summary.riskLevel === 'caution'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                          }`}
                        >
                          {summary.remaining} left (max {course.maxAbsences || 3})
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          aria-label={`Max absences for ${course.code}`}
                          value={course.maxAbsences || 3}
                          onChange={(e) => onUpdateCourseMaxAbsences(course.id, Number(e.target.value) || 3)}
                          className="w-14 min-h-[30px] rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] text-center text-xs font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {(['present', 'late', 'absent', 'excused'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => {
                            onLogAttendance(course.id, status, manilaNow.isoDate);
                            onToast(`Logged ${status} for ${course.code}`, 'success');
                          }}
                          className={`min-h-[38px] rounded-xl text-[11.5px] font-bold capitalize transition cursor-pointer ${
                            status === 'present'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-400/30'
                              : status === 'late'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 dark:bg-amber-400/15 dark:text-amber-200 dark:border-amber-400/30'
                              : status === 'absent'
                              ? 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-400/30'
                              : 'bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-400/30'
                          }`}
                        >
                          + {status}
                        </button>
                      ))}
                    </div>

                    {records.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setExpandedAttCourse(isExpanded ? null : course.id)}
                          className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                        >
                          {isExpanded ? 'Hide log' : `View ${records.length} logged session${records.length === 1 ? '' : 's'}`}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 space-y-1.5">
                            {records.slice(0, 10).map((r) => (
                              <div
                                key={r.id}
                                className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-white/5 px-3 py-1.5 text-xs"
                              >
                                <span className="capitalize font-semibold text-slate-700 dark:text-slate-200">
                                  {r.date} — {r.status}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onDeleteAttendanceRecord(r.id)}
                                  className="text-rose-600 hover:underline text-[11px] font-semibold cursor-pointer"
                                >
                                  Undo
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* SUB-TAB 5: SUBJECT LINKS & NOTES VAULT                           */}
        {/* ================================================================ */}
        {subTab === 'vault' && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddVaultSubmit}
              className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 space-y-3"
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Save Subject Link, Classroom Code, or Note
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select
                  value={vaultCourseId || courses[0]?.id || ''}
                  onChange={(e) => setVaultCourseId(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">General</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Label (e.g. TBL Hub Course / GC)"
                  value={vaultLabel}
                  onChange={(e) => setVaultLabel(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="https://... (optional)"
                  value={vaultUrl}
                  onChange={(e) => setVaultUrl(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Class code or note"
                  value={vaultNote}
                  onChange={(e) => setVaultNote(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 text-xs font-bold text-white hover:bg-[#1E40AF] cursor-pointer"
                >
                  <LinkSimple className="h-4 w-4" weight="bold" aria-hidden="true" />
                  <span>Save to Vault</span>
                </button>
              </div>
            </form>

            {vaultItems.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Save your TBL Hub links, Google Classroom codes, syllabus PDFs, and section group chats here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {vaultItems.map((item) => {
                  const course = courseMap.get(item.courseId);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {item.label}
                          </p>
                          {course && (
                            <span className="rounded-md bg-blue-50 dark:bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8] dark:text-[#FACC15]">
                              {course.code}
                            </span>
                          )}
                        </div>
                        {item.note && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
                            {item.note}
                          </p>
                        )}
                        {item.url && isSafeAcademicUrl(item.url) && (
                          <a
                            href={normalizeAcademicUrl(item.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline"
                          >
                            <span>Open Link</span>
                            <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${item.label}`}
                        onClick={() => onDeleteVaultItem(item.id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash className="h-4 w-4" weight="bold" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <CorUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        defaultMode={defaultRoleMode}
        hasExistingCor={courses.length > 0}
        onSaveCor={(meta, nextCourses, options) => {
          onApplyUploadedCor(meta, nextCourses, options);
          onToast(`Saved ${nextCourses.length} classes from COR!`, 'success');
        }}
      />

      <CourseFormSheet
        open={courseSheetOpen}
        initialCourse={editingCourse}
        onClose={() => {
          setCourseSheetOpen(false);
          setEditingCourse(null);
        }}
        onSave={(course) => {
          onUpsertCourse(course);
          onToast(`Saved ${course.code}`, 'success');
        }}
      />

      {/* Clear COR Confirmation Modal */}
      <BottomSheet
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="Clear Uploaded COR?"
        subtitle="Remove your current semester schedule so you can upload a new COR"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            This will remove all <strong>{courses.length}</strong> saved classes from{' '}
            <strong>
              {corMeta?.semester ?? 'current term'} ({corMeta?.schoolYear ?? ''})
            </strong>{' '}
            so you can cleanly upload a COR for another semester or school year. Your previous cumulative GWA stays saved.
          </p>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={keepCompanionsOnClear}
              onChange={(e) => setKeepCompanionsOnClear(e.target.checked)}
              className="h-4 w-4 rounded accent-[#1D4ED8]"
            />
            <span>Keep existing tasks, attendance, and vault links</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setClearModalOpen(false)}
              className="min-h-[42px] rounded-2xl border border-slate-200 dark:border-white/15 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClearCor}
              data-testid="confirm-clear-cor-btn"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-rose-600 hover:bg-rose-700 px-5 text-xs font-bold text-white cursor-pointer"
            >
              <CalendarPlus className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span>Clear & Ready for New COR</span>
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};

export default AcademicsScreen;
