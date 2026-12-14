import type { IdDisplayMode } from './store';

export interface VaultAccountIdentity {
  firebaseUid?: string | null;
  email?: string | null;
  studentNumber?: string | null;
}

export interface StoredDigitalIdMeta {
  studentName: string;
  studentNumber: string;
  college: string;
  program: string;
  yearLevel: string;
  customCollegeAcronym: string | null;
  emergencyContactName: string;
  emergencyContactAddress: string;
  emergencyContactPhone: string;
  customQrPayload: string | null;
  customQrSourceLabel: string | null;
  usePhotoIdAsFront: boolean;
  idDisplayMode: IdDisplayMode;
  customIdUpdatedAt: string | null;
}

export interface StoredDigitalIdVault extends StoredDigitalIdMeta {
  customIdFrontImage: string | null;
  customPortraitPhoto: string | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const VAULT_INDEX_KEY = 'umak-one-id-vault-index-v3';
const VAULT_META_PREFIX = 'umak-one-id-meta-v3::';
const VAULT_PHOTO_PREFIX = 'umak-one-id-photo-v3::';
const VAULT_PORTRAIT_PREFIX = 'umak-one-id-portrait-v3::';

export const LEGACY_PHOTO_VAULT_KEY = 'umak-one-id-photo-v1';
export const LEGACY_PORTRAIT_VAULT_KEY = 'umak-one-id-portrait-v1';

function getBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeGet(storage: StorageLike | null, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: StorageLike | null, key: string, value: string | null): boolean {
  if (!storage) return false;
  try {
    if (value) {
      storage.setItem(key, value);
    } else {
      storage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeStudentKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return cleaned.length >= 2 ? cleaned : null;
}

function normalizeEmailKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  return cleaned.includes('@') ? cleaned : null;
}

function normalizeUidKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length >= 1 ? cleaned : null;
}

/**
 * Builds canonical account lookup keys in priority order (UID -> Email -> Student Number).
 * Ensures a student's Digital ID is strictly isolated per account yet reliably restored
 * across both Firebase Google Sign-In and Offline Student Number Sign-In.
 */
export function buildVaultAccountKeys(identity: VaultAccountIdentity): string[] {
  const keys: string[] = [];
  const uid = normalizeUidKey(identity.firebaseUid);
  const email = normalizeEmailKey(identity.email);
  const sn = normalizeStudentKey(identity.studentNumber);

  if (uid) keys.push(`uid:${uid}`);
  if (email) keys.push(`email:${email}`);
  if (sn) keys.push(`sn:${sn}`);
  return keys;
}

function buildCanonicalSlotId(identity: VaultAccountIdentity): string | null {
  const uid = normalizeUidKey(identity.firebaseUid);
  if (uid) return `uid_${uid}`;
  const email = normalizeEmailKey(identity.email);
  if (email) return `email_${email.replace(/[^a-z0-9]/g, '_')}`;
  const sn = normalizeStudentKey(identity.studentNumber);
  if (sn) return `sn_${sn}`;
  return null;
}

function readVaultIndex(storage: StorageLike | null): Record<string, string> {
  const raw = safeGet(storage, VAULT_INDEX_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === 'string' && v.trim().length > 0) {
          out[k] = v.trim();
        }
      }
      return out;
    }
  } catch {
    // ignore corrupt index
  }
  return {};
}

function writeVaultIndex(storage: StorageLike | null, index: Record<string, string>): void {
  safeSet(storage, VAULT_INDEX_KEY, JSON.stringify(index));
}

export function hasConfiguredDigitalId(
  vault:
    | Partial<
        Pick<
          StoredDigitalIdVault,
          | 'customIdFrontImage'
          | 'customPortraitPhoto'
          | 'customQrPayload'
          | 'customCollegeAcronym'
          | 'emergencyContactName'
          | 'emergencyContactAddress'
          | 'emergencyContactPhone'
          | 'customIdUpdatedAt'
        >
      >
    | null
    | undefined
): boolean {
  if (!vault) return false;
  return Boolean(
    vault.customIdFrontImage ||
      vault.customPortraitPhoto ||
      vault.customQrPayload ||
      vault.customCollegeAcronym ||
      (vault.emergencyContactName && vault.emergencyContactName.trim()) ||
      (vault.emergencyContactAddress && vault.emergencyContactAddress.trim()) ||
      (vault.emergencyContactPhone && vault.emergencyContactPhone.trim()) ||
      vault.customIdUpdatedAt
  );
}

function resolveSlotId(
  storage: StorageLike | null,
  identity: VaultAccountIdentity
): string | null {
  const keys = buildVaultAccountKeys(identity);
  if (keys.length === 0) return null;
  const index = readVaultIndex(storage);
  for (const key of keys) {
    if (index[key]) {
      return index[key];
    }
  }
  return null;
}

/**
 * Persists a student's complete Digital ID vault scoped to their account keys.
 * Photos are stored in dedicated per-slot keys so metadata stays tiny and quota-safe.
 */
export function saveAccountDigitalIdVault(
  identity: VaultAccountIdentity,
  vault: StoredDigitalIdVault,
  storageOverride?: StorageLike
): string | null {
  const storage = storageOverride ?? getBrowserStorage();
  if (!storage) return null;

  const keys = buildVaultAccountKeys(identity);
  if (keys.length === 0) return null;

  const index = readVaultIndex(storage);
  const existingSlot = keys.map((k) => index[k]).find((v): v is string => Boolean(v));
  const slotId = existingSlot ?? buildCanonicalSlotId(identity);
  if (!slotId) return null;

  const meta: StoredDigitalIdMeta = {
    studentName: vault.studentName,
    studentNumber: vault.studentNumber,
    college: vault.college,
    program: vault.program,
    yearLevel: vault.yearLevel,
    customCollegeAcronym: vault.customCollegeAcronym,
    emergencyContactName: vault.emergencyContactName,
    emergencyContactAddress: vault.emergencyContactAddress,
    emergencyContactPhone: vault.emergencyContactPhone,
    customQrPayload: vault.customQrPayload,
    customQrSourceLabel: vault.customQrSourceLabel,
    usePhotoIdAsFront: vault.usePhotoIdAsFront,
    idDisplayMode: vault.idDisplayMode,
    customIdUpdatedAt: vault.customIdUpdatedAt,
  };

  // Write lightweight metadata & compact 1x1 portrait first (highest priority)
  safeSet(storage, `${VAULT_META_PREFIX}${slotId}`, JSON.stringify(meta));
  safeSet(storage, `${VAULT_PORTRAIT_PREFIX}${slotId}`, vault.customPortraitPhoto);
  // Raw full-card photo is optional fallback — if storage quota is tight, metadata + 1x1 portrait still persist
  safeSet(storage, `${VAULT_PHOTO_PREFIX}${slotId}`, vault.customIdFrontImage);

  // Link all identity keys (uid, email, studentNumber) to this slot so either sign-in path restores it
  for (const key of keys) {
    index[key] = slotId;
  }
  writeVaultIndex(storage, index);

  return slotId;
}

/**
 * Loads a student's saved Digital ID vault by matching any of their canonical account keys
 * (Firebase UID, Email, or Student Number). Returns null for other accounts (strict isolation).
 */
export function loadAccountDigitalIdVault(
  identity: VaultAccountIdentity,
  storageOverride?: StorageLike
): StoredDigitalIdVault | null {
  const storage = storageOverride ?? getBrowserStorage();
  if (!storage) return null;

  const slotId = resolveSlotId(storage, identity);
  if (!slotId) return null;

  const rawMeta = safeGet(storage, `${VAULT_META_PREFIX}${slotId}`);
  const customPortraitPhoto = safeGet(storage, `${VAULT_PORTRAIT_PREFIX}${slotId}`);
  const customIdFrontImage = safeGet(storage, `${VAULT_PHOTO_PREFIX}${slotId}`);

  if (!rawMeta && !customPortraitPhoto && !customIdFrontImage) {
    return null;
  }

  let parsed: Partial<StoredDigitalIdMeta> = {};
  if (rawMeta) {
    try {
      const obj = JSON.parse(rawMeta) as unknown;
      if (obj && typeof obj === 'object') {
        parsed = obj as Partial<StoredDigitalIdMeta>;
      }
    } catch {
      parsed = {};
    }
  }

  const mode: IdDisplayMode =
    parsed.idDisplayMode === 'photo' || parsed.idDisplayMode === 'pass'
      ? parsed.idDisplayMode
      : 'preset';

  const result: StoredDigitalIdVault = {
    studentName: typeof parsed.studentName === 'string' ? parsed.studentName : '',
    studentNumber: typeof parsed.studentNumber === 'string' ? parsed.studentNumber : '',
    college: typeof parsed.college === 'string' ? parsed.college : '',
    program: typeof parsed.program === 'string' ? parsed.program : '',
    yearLevel: typeof parsed.yearLevel === 'string' ? parsed.yearLevel : '',
    customCollegeAcronym:
      typeof parsed.customCollegeAcronym === 'string' && parsed.customCollegeAcronym.trim()
        ? parsed.customCollegeAcronym.trim()
        : null,
    emergencyContactName:
      typeof parsed.emergencyContactName === 'string' ? parsed.emergencyContactName : '',
    emergencyContactAddress:
      typeof parsed.emergencyContactAddress === 'string' ? parsed.emergencyContactAddress : '',
    emergencyContactPhone:
      typeof parsed.emergencyContactPhone === 'string' ? parsed.emergencyContactPhone : '',
    customQrPayload:
      typeof parsed.customQrPayload === 'string' && parsed.customQrPayload.trim()
        ? parsed.customQrPayload
        : null,
    customQrSourceLabel:
      typeof parsed.customQrSourceLabel === 'string' && parsed.customQrSourceLabel.trim()
        ? parsed.customQrSourceLabel
        : null,
    usePhotoIdAsFront:
      typeof parsed.usePhotoIdAsFront === 'boolean' ? parsed.usePhotoIdAsFront : true,
    idDisplayMode: mode,
    customIdUpdatedAt:
      typeof parsed.customIdUpdatedAt === 'string' ? parsed.customIdUpdatedAt : null,
    customIdFrontImage,
    customPortraitPhoto,
  };

  // Backfill any new identity keys (e.g. student logged in via Google after setting up via Student Number)
  const keys = buildVaultAccountKeys(identity);
  if (keys.length > 0) {
    const index = readVaultIndex(storage);
    let dirty = false;
    for (const key of keys) {
      if (!index[key]) {
        index[key] = slotId;
        dirty = true;
      }
    }
    if (dirty) {
      writeVaultIndex(storage, index);
    }
  }

  return result;
}

/**
 * Permanently deletes a student's saved Digital ID vault ONLY when they explicitly click "Reset ID".
 * Never called during Sign Out.
 */
export function deleteAccountDigitalIdVault(
  identity: VaultAccountIdentity,
  storageOverride?: StorageLike
): void {
  const storage = storageOverride ?? getBrowserStorage();
  if (!storage) return;

  const keys = buildVaultAccountKeys(identity);
  const index = readVaultIndex(storage);
  const matchingSlots = new Set<string>();

  for (const key of keys) {
    if (index[key]) {
      matchingSlots.add(index[key]);
      delete index[key];
    }
  }

  // Also purge any other alias pointing to the deleted slot(s)
  if (matchingSlots.size > 0) {
    for (const [k, v] of Object.entries(index)) {
      if (matchingSlots.has(v)) {
        delete index[k];
      }
    }
    for (const slotId of matchingSlots) {
      safeSet(storage, `${VAULT_META_PREFIX}${slotId}`, null);
      safeSet(storage, `${VAULT_PHOTO_PREFIX}${slotId}`, null);
      safeSet(storage, `${VAULT_PORTRAIT_PREFIX}${slotId}`, null);
    }
    writeVaultIndex(storage, index);
  }
}

export function readLegacyLocalPhotoVault(storageOverride?: StorageLike): string | null {
  const storage = storageOverride ?? getBrowserStorage();
  const dedicated = safeGet(storage, LEGACY_PHOTO_VAULT_KEY);
  if (dedicated) return dedicated;
  const legacyRaw = safeGet(storage, 'umak-one-storage-v2');
  if (!legacyRaw) return null;
  try {
    const parsed = JSON.parse(legacyRaw) as { state?: { customIdFrontImage?: string | null } };
    return parsed?.state?.customIdFrontImage ?? null;
  } catch {
    return null;
  }
}

export function readLegacyLocalPortraitVault(storageOverride?: StorageLike): string | null {
  const storage = storageOverride ?? getBrowserStorage();
  return safeGet(storage, LEGACY_PORTRAIT_VAULT_KEY);
}

export function clearLegacyPhotoVaultKeys(storageOverride?: StorageLike): void {
  const storage = storageOverride ?? getBrowserStorage();
  safeSet(storage, LEGACY_PHOTO_VAULT_KEY, null);
  safeSet(storage, LEGACY_PORTRAIT_VAULT_KEY, null);
}
