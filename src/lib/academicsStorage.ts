import { createEmptyAcademicData, type AcademicData } from './academics';

const STORAGE_PREFIX = 'umak-one-academics-v1::';

export interface AcademicAccountKey {
  firebaseUid?: string | null;
  email?: string | null;
  studentNumber?: string | null;
}

function resolveAccountScopeKey(identity: AcademicAccountKey): string {
  const uid = identity.firebaseUid?.trim();
  if (uid) return `${STORAGE_PREFIX}uid:${uid}`;
  const email = identity.email?.trim().toLowerCase();
  if (email) return `${STORAGE_PREFIX}email:${email}`;
  const studentNum = identity.studentNumber?.trim().toUpperCase();
  if (studentNum) return `${STORAGE_PREFIX}id:${studentNum}`;
  return `${STORAGE_PREFIX}guest`;
}

export function loadAcademicData(identity: AcademicAccountKey): AcademicData {
  try {
    const key = resolveAccountScopeKey(identity);
    const raw = window.localStorage.getItem(key);
    if (!raw) return createEmptyAcademicData();
    const parsed = JSON.parse(raw) as Partial<AcademicData>;
    return {
      ...createEmptyAcademicData(),
      ...parsed,
      courses: Array.isArray(parsed.courses) ? parsed.courses : [],
      deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
      attendance: Array.isArray(parsed.attendance) ? parsed.attendance : [],
      vaultItems: Array.isArray(parsed.vaultItems) ? parsed.vaultItems : [],
    };
  } catch {
    return createEmptyAcademicData();
  }
}

export function saveAcademicData(identity: AcademicAccountKey, data: AcademicData): void {
  try {
    const key = resolveAccountScopeKey(identity);
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn('Could not save academic data locally:', err);
  }
}

export function clearAcademicStorage(identity: AcademicAccountKey): void {
  try {
    window.localStorage.removeItem(resolveAccountScopeKey(identity));
  } catch {
    // ignore storage errors
  }
}
