import React, { useEffect, useState } from 'react';
import {
  COURSE_COLORS,
  DAY_LABELS,
  DAY_ORDER,
  formatMinutesToInput,
  makeId,
  parseInputTimeToMinutes,
  type AcademicCourse,
  type DayKey,
} from '../lib/academics';
import { BottomSheet } from './BottomSheet';

interface CourseFormSheetProps {
  open: boolean;
  initialCourse: AcademicCourse | null;
  onClose: () => void;
  onSave: (course: AcademicCourse) => void;
}

export const CourseFormSheet: React.FC<CourseFormSheetProps> = ({
  open,
  initialCourse,
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [units, setUnits] = useState('3');
  const [section, setSection] = useState('');
  const [instructor, setInstructor] = useState('');
  const [room, setRoom] = useState('');
  const [days, setDays] = useState<DayKey[]>(['MON', 'WED']);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('09:30');
  const [colorId, setColorId] = useState<string>(COURSE_COLORS[0].id);
  const [maxAbsences, setMaxAbsences] = useState('3');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialCourse) {
      const slot = initialCourse.slots[0];
      setCode(initialCourse.code);
      setTitle(initialCourse.title);
      setUnits(String(initialCourse.units));
      setSection(initialCourse.section);
      setInstructor(initialCourse.instructor);
      setRoom(slot?.room ?? '');
      setDays(slot?.days ?? ['MON']);
      setStartTime(formatMinutesToInput(slot?.startMinutes ?? 480));
      setEndTime(formatMinutesToInput(slot?.endMinutes ?? 570));
      setColorId(initialCourse.colorId);
      setMaxAbsences(String(initialCourse.maxAbsences || 3));
    } else {
      setCode('');
      setTitle('');
      setUnits('3');
      setSection('');
      setInstructor('');
      setRoom('');
      setDays(['MON', 'WED']);
      setStartTime('08:00');
      setEndTime('09:30');
      setColorId(COURSE_COLORS[Math.floor(Math.random() * COURSE_COLORS.length)].id);
      setMaxAbsences('3');
    }
    setError('');
  }, [open, initialCourse]);

  const toggleDay = (day: DayKey) => {
    setDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : DAY_ORDER.filter((d) => d === day || prev.includes(d))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) {
      setError('Enter both subject code and title.');
      return;
    }
    const startMin = parseInputTimeToMinutes(startTime);
    const endMin = parseInputTimeToMinutes(endTime);
    if (startMin !== null && endMin !== null && endMin <= startMin) {
      setError('End time must be after start time.');
      return;
    }

    const firstSlot = {
      id: initialCourse?.slots[0]?.id ?? makeId('slot'),
      days,
      startMinutes: startMin,
      endMinutes: endMin,
      room: room.trim() || 'TBA',
    };

    onSave({
      id: initialCourse?.id ?? makeId('crs'),
      code: code.trim().toUpperCase(),
      title: title.trim(),
      units: Math.max(0, Number(units) || 0),
      section: section.trim(),
      instructor: instructor.trim(),
      colorId,
      grade: initialCourse?.grade ?? '',
      maxAbsences: Math.max(1, Math.min(20, Math.round(Number(maxAbsences) || 3))),
      slots: initialCourse?.slots.length
        ? [firstSlot, ...initialCourse.slots.slice(1)]
        : [firstSlot],
    });
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initialCourse ? `Edit ${initialCourse.code}` : 'Add Class Manually'}
      subtitle="Add a subject or update schedule details"
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-3 gap-2.5">
          <label className="col-span-1 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Code</span>
            <input
              type="text"
              required
              placeholder="CS 301"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-bold text-slate-900 dark:text-white"
            />
          </label>
          <label className="col-span-2 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Subject Title</span>
            <input
              type="text"
              required
              placeholder="Software Engineering"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Units</span>
            <input
              type="number"
              step="0.5"
              min="0"
              max="12"
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Section</span>
            <input
              type="text"
              placeholder="III-BSCS"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Max Abs.</span>
            <input
              type="number"
              min="1"
              max="20"
              value={maxAbsences}
              onChange={(e) => setMaxAbsences(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Days</span>
          <div className="flex flex-wrap gap-1.5">
            {DAY_ORDER.map((day) => {
              const active = days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#1D4ED8] text-white dark:bg-[#FACC15] dark:text-[#0B1F4B]'
                      : 'bg-slate-100 dark:bg-white/8 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {DAY_LABELS[day].short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Start Time</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">End Time</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Room / Building</span>
            <input
              type="text"
              placeholder="HPSB 1005"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Instructor</span>
            <input
              type="text"
              placeholder="Prof. Santos"
              value={instructor}
              onChange={(e) => setInstructor(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#08132B] px-3 text-xs text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Color Tag</span>
          <div className="flex flex-wrap gap-2">
            {COURSE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Select ${c.id} color`}
                onClick={() => setColorId(c.id)}
                className={`h-7 w-7 rounded-full ${c.dot} transition cursor-pointer ${
                  colorId === c.id ? 'ring-2 ring-offset-2 ring-[#0B1F4B] dark:ring-[#FACC15] dark:ring-offset-[#0B1733]' : ''
                }`}
              />
            ))}
          </div>
        </div>

        {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-300">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-2xl border border-slate-200 dark:border-white/15 px-4 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[42px] rounded-2xl bg-[#1D4ED8] px-5 text-xs font-bold text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            {initialCourse ? 'Save Changes' : 'Add Class'}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
