import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createEmptyAcademicData,
  makeId,
  type AcademicCourse,
  type AcademicData,
  type AcademicDeadline,
  type AttendanceStatus,
  type CorDocumentMeta,
  type CourseVaultItem,
} from '../lib/academics';
import {
  loadAcademicData,
  saveAcademicData,
  type AcademicAccountKey,
} from '../lib/academicsStorage';

export function useAcademics(identity: AcademicAccountKey) {
  const scopeId = `${identity.firebaseUid || ''}|${identity.email || ''}|${identity.studentNumber || ''}`;
  const identityRef = useRef(identity);
  identityRef.current = identity;

  const [data, setData] = useState<AcademicData>(() => loadAcademicData(identity));
  const lastScopeRef = useRef(scopeId);

  // Reload whenever signed-in account changes
  useEffect(() => {
    if (lastScopeRef.current !== scopeId) {
      lastScopeRef.current = scopeId;
      setData(loadAcademicData(identityRef.current));
    }
  }, [scopeId]);

  const commit = useCallback((updater: (prev: AcademicData) => AcademicData) => {
    setData((prev) => {
      const next = updater(prev);
      saveAcademicData(identityRef.current, next);
      return next;
    });
  }, []);

  const applyUploadedCor = useCallback(
    (meta: CorDocumentMeta, courses: AcademicCourse[], options?: { replaceAll?: boolean }) => {
      const replaceAll = options?.replaceAll ?? true;
      commit((prev) => ({
        ...prev,
        corMeta: {
          ...meta,
          totalUnits: Math.round(courses.reduce((sum, c) => sum + c.units, 0) * 10) / 10,
          uploadedAt: new Date().toISOString(),
        },
        courses,
        deadlines: replaceAll ? [] : prev.deadlines,
        attendance: replaceAll ? [] : prev.attendance,
        vaultItems: replaceAll ? [] : prev.vaultItems,
      }));
    },
    [commit]
  );

  const clearCor = useCallback(
    (options?: { keepCompanions?: boolean }) => {
      const keep = options?.keepCompanions ?? false;
      commit((prev) =>
        keep
          ? {
              ...prev,
              corMeta: null,
              courses: [],
            }
          : {
              ...createEmptyAcademicData(),
              previousCumulativeUnits: prev.previousCumulativeUnits,
              previousCumulativeGwa: prev.previousCumulativeGwa,
              targetGwa: prev.targetGwa,
            }
      );
    },
    [commit]
  );

  const upsertCourse = useCallback(
    (course: AcademicCourse) => {
      commit((prev) => {
        const exists = prev.courses.some((c) => c.id === course.id);
        const courses = exists
          ? prev.courses.map((c) => (c.id === course.id ? course : c))
          : [...prev.courses, course];
        const totalUnits = Math.round(courses.reduce((sum, c) => sum + c.units, 0) * 10) / 10;
        return {
          ...prev,
          courses,
          corMeta: prev.corMeta
            ? { ...prev.corMeta, totalUnits }
            : {
                schoolYear: 'AY 2026-2027',
                semester: '1st Semester',
                studentOrFacultyName: '',
                idNumber: identityRef.current.studentNumber ?? '',
                program: '',
                yearLevel: '',
                totalUnits,
                sourceFileName: 'Manual Schedule',
                uploadedAt: new Date().toISOString(),
                mode: 'student',
              },
        };
      });
    },
    [commit]
  );

  const deleteCourse = useCallback(
    (courseId: string) => {
      commit((prev) => {
        const courses = prev.courses.filter((c) => c.id !== courseId);
        const totalUnits = Math.round(courses.reduce((sum, c) => sum + c.units, 0) * 10) / 10;
        return {
          ...prev,
          courses,
          deadlines: prev.deadlines.filter((d) => d.courseId !== courseId),
          attendance: prev.attendance.filter((a) => a.courseId !== courseId),
          vaultItems: prev.vaultItems.filter((v) => v.courseId !== courseId),
          corMeta: prev.corMeta ? { ...prev.corMeta, totalUnits } : null,
        };
      });
    },
    [commit]
  );

  const updateCourseGrade = useCallback(
    (courseId: string, grade: string) => {
      commit((prev) => ({
        ...prev,
        courses: prev.courses.map((c) => (c.id === courseId ? { ...c, grade } : c)),
      }));
    },
    [commit]
  );

  const updateCourseMaxAbsences = useCallback(
    (courseId: string, maxAbsences: number) => {
      const clamped = Math.max(1, Math.min(20, Math.round(maxAbsences)));
      commit((prev) => ({
        ...prev,
        courses: prev.courses.map((c) => (c.id === courseId ? { ...c, maxAbsences: clamped } : c)),
      }));
    },
    [commit]
  );

  const updateGwaSettings = useCallback(
    (patch: {
      previousCumulativeUnits?: number;
      previousCumulativeGwa?: number | null;
      targetGwa?: number;
    }) => {
      commit((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    [commit]
  );

  const addDeadline = useCallback(
    (input: Omit<AcademicDeadline, 'id' | 'completed' | 'createdAt'>) => {
      commit((prev) => ({
        ...prev,
        deadlines: [
          {
            ...input,
            id: makeId('dl'),
            completed: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.deadlines,
        ],
      }));
    },
    [commit]
  );

  const toggleDeadline = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        deadlines: prev.deadlines.map((d) =>
          d.id === id ? { ...d, completed: !d.completed } : d
        ),
      }));
    },
    [commit]
  );

  const deleteDeadline = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        deadlines: prev.deadlines.filter((d) => d.id !== id),
      }));
    },
    [commit]
  );

  const logAttendance = useCallback(
    (courseId: string, status: AttendanceStatus, date: string, note = '') => {
      commit((prev) => ({
        ...prev,
        attendance: [
          {
            id: makeId('att'),
            courseId,
            date,
            status,
            note: note.trim(),
          },
          ...prev.attendance,
        ],
      }));
    },
    [commit]
  );

  const deleteAttendanceRecord = useCallback(
    (recordId: string) => {
      commit((prev) => ({
        ...prev,
        attendance: prev.attendance.filter((r) => r.id !== recordId),
      }));
    },
    [commit]
  );

  const addVaultItem = useCallback(
    (input: Omit<CourseVaultItem, 'id'>) => {
      commit((prev) => ({
        ...prev,
        vaultItems: [
          {
            ...input,
            id: makeId('vlt'),
          },
          ...prev.vaultItems,
        ],
      }));
    },
    [commit]
  );

  const deleteVaultItem = useCallback(
    (itemId: string) => {
      commit((prev) => ({
        ...prev,
        vaultItems: prev.vaultItems.filter((v) => v.id !== itemId),
      }));
    },
    [commit]
  );

  return useMemo(
    () => ({
      academicData: data,
      applyUploadedCor,
      clearCor,
      upsertCourse,
      deleteCourse,
      updateCourseGrade,
      updateCourseMaxAbsences,
      updateGwaSettings,
      addDeadline,
      toggleDeadline,
      deleteDeadline,
      logAttendance,
      deleteAttendanceRecord,
      addVaultItem,
      deleteVaultItem,
    }),
    [
      data,
      applyUploadedCor,
      clearCor,
      upsertCourse,
      deleteCourse,
      updateCourseGrade,
      updateCourseMaxAbsences,
      updateGwaSettings,
      addDeadline,
      toggleDeadline,
      deleteDeadline,
      logAttendance,
      deleteAttendanceRecord,
      addVaultItem,
      deleteVaultItem,
    ]
  );
}
