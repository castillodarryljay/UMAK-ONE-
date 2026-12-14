import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVaultAccountKeys,
  deleteAccountDigitalIdVault,
  hasConfiguredDigitalId,
  loadAccountDigitalIdVault,
  saveAccountDigitalIdVault,
  type StorageLike,
  type StoredDigitalIdVault,
} from './idVaultStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const SAMPLE_VAULT: StoredDigitalIdVault = {
  studentName: 'DARRYL JAY CASTILLO',
  studentNumber: 'A12549628',
  college: 'College of Computing and Information Sciences',
  program: 'Bachelor of Science in Computer Science',
  yearLevel: '2nd Year',
  customCollegeAcronym: 'CCIS',
  emergencyContactName: 'MARIA CASTILLO',
  emergencyContactAddress: 'Makati City, Metro Manila',
  emergencyContactPhone: '09171234567',
  customQrPayload: 'UMAK-ID:A12549628:VERIFIED',
  customQrSourceLabel: 'Auto-extracted from Uploaded UMak ID',
  usePhotoIdAsFront: true,
  idDisplayMode: 'preset',
  customIdUpdatedAt: '2026-12-14T00:00:00.000Z',
  customIdFrontImage: 'data:image/jpeg;base64,FRONT_IMAGE_BYTES',
  customPortraitPhoto: 'data:image/jpeg;base64,PORTRAIT_1X1_BYTES',
};

test('buildVaultAccountKeys normalizes UID, email, and student number in priority order', () => {
  assert.deepEqual(
    buildVaultAccountKeys({
      firebaseUid: '  uid_123  ',
      email: '  Student@UMAK.EDU.PH ',
      studentNumber: ' a12549628 ',
    }),
    ['uid:uid_123', 'email:student@umak.edu.ph', 'sn:A12549628']
  );
  assert.deepEqual(buildVaultAccountKeys({}), []);
});

test('Digital ID vault survives logout and re-login for the same Firebase account', () => {
  const storage = createMemoryStorage();

  // Save while signed in with Firebase + student number
  saveAccountDigitalIdVault(
    {
      firebaseUid: 'fb_darryl_01',
      email: 'darryl@umak.edu.ph',
      studentNumber: 'A12549628',
    },
    SAMPLE_VAULT,
    storage
  );

  // Re-login with Firebase UID (even before studentNumber is re-entered)
  const restored = loadAccountDigitalIdVault(
    { firebaseUid: 'fb_darryl_01', email: 'darryl@umak.edu.ph' },
    storage
  );

  assert.ok(restored);
  assert.equal(restored.studentName, 'DARRYL JAY CASTILLO');
  assert.equal(restored.studentNumber, 'A12549628');
  assert.equal(restored.customCollegeAcronym, 'CCIS');
  assert.equal(restored.customPortraitPhoto, 'data:image/jpeg;base64,PORTRAIT_1X1_BYTES');
  assert.equal(restored.customIdFrontImage, 'data:image/jpeg;base64,FRONT_IMAGE_BYTES');
  assert.equal(restored.customQrPayload, 'UMAK-ID:A12549628:VERIFIED');
  assert.equal(restored.emergencyContactName, 'MARIA CASTILLO');
  assert.equal(restored.emergencyContactPhone, '09171234567');
});

test('Digital ID vault survives logout and re-login with offline Student Number', () => {
  const storage = createMemoryStorage();

  saveAccountDigitalIdVault({ studentNumber: 'a12549628' }, SAMPLE_VAULT, storage);

  const restored = loadAccountDigitalIdVault({ studentNumber: 'A12549628' }, storage);
  assert.ok(restored);
  assert.equal(restored.customCollegeAcronym, 'CCIS');
  assert.equal(restored.customPortraitPhoto, SAMPLE_VAULT.customPortraitPhoto);
  assert.equal(restored.studentName, 'DARRYL JAY CASTILLO');
});

test('Digital ID vault is strictly isolated between different users on the same device', () => {
  const storage = createMemoryStorage();

  saveAccountDigitalIdVault(
    { firebaseUid: 'fb_user_a', email: 'a@umak.edu.ph', studentNumber: 'A12549628' },
    SAMPLE_VAULT,
    storage
  );

  // Different Firebase user or different student number MUST NOT see User A's ID
  assert.equal(
    loadAccountDigitalIdVault(
      { firebaseUid: 'fb_user_b', email: 'b@umak.edu.ph', studentNumber: 'K99999999' },
      storage
    ),
    null
  );

  // User A logs back in -> still intact!
  const userARestored = loadAccountDigitalIdVault({ firebaseUid: 'fb_user_a' }, storage);
  assert.ok(userARestored);
  assert.equal(userARestored.studentNumber, 'A12549628');
});

test('explicit Reset ID deletes the saved account vault permanently', () => {
  const storage = createMemoryStorage();

  saveAccountDigitalIdVault(
    { firebaseUid: 'fb_darryl_01', studentNumber: 'A12549628' },
    SAMPLE_VAULT,
    storage
  );

  deleteAccountDigitalIdVault({ firebaseUid: 'fb_darryl_01', studentNumber: 'A12549628' }, storage);

  assert.equal(loadAccountDigitalIdVault({ firebaseUid: 'fb_darryl_01' }, storage), null);
  assert.equal(loadAccountDigitalIdVault({ studentNumber: 'A12549628' }, storage), null);
});

test('hasConfiguredDigitalId accurately distinguishes configured vaults from empty defaults', () => {
  assert.equal(hasConfiguredDigitalId(null), false);
  assert.equal(
    hasConfiguredDigitalId({
      customIdFrontImage: null,
      customPortraitPhoto: null,
      customCollegeAcronym: null,
      emergencyContactName: '',
      emergencyContactAddress: '',
      emergencyContactPhone: '',
      customQrPayload: null,
      customIdUpdatedAt: null,
    }),
    false
  );
  assert.equal(hasConfiguredDigitalId({ customCollegeAcronym: 'CCIS' }), true);
  assert.equal(hasConfiguredDigitalId({ customPortraitPhoto: 'data:image/jpeg;base64,x' }), true);
});
