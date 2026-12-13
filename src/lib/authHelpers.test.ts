import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImmediateProfileFromUser,
  isAdminEmail,
  isAdminSession,
  isRetryableAuthStorageError,
  isUmakEmail,
  mapFirebaseAuthError,
  sanitizeStudentNumber,
  withTimeout,
} from './authHelpers';

test('isUmakEmail validates @umak.edu.ph accounts case-insensitively', () => {
  assert.equal(isUmakEmail('dcastillo.9628@umak.edu.ph'), true);
  assert.equal(isUmakEmail('  STUDENT@UMAK.EDU.PH '), true);
  assert.equal(isUmakEmail('student@gmail.com'), false);
  assert.equal(isUmakEmail('student@fakeumak.edu.ph'), false);
  assert.equal(isUmakEmail(null), false);
});

test('isRetryableAuthStorageError catches DB_TIMEOUT and internal-error', () => {
  const dbTimeoutErr = Object.assign(
    new Error('Firebase: An internal AuthError has occurred: DB_TIMEOUT (auth/internal-error).'),
    { code: 'auth/internal-error' }
  );
  assert.equal(isRetryableAuthStorageError(dbTimeoutErr), true);
  assert.equal(
    isRetryableAuthStorageError(new Error('DB_TIMEOUT while opening firebaseLocalStorageDb')),
    true
  );
  assert.equal(isRetryableAuthStorageError({ code: 'auth/popup-blocked' }), false);
});

test('mapFirebaseAuthError produces friendly messages and never leaks raw DB_TIMEOUT', () => {
  const dbTimeout = mapFirebaseAuthError({
    code: 'auth/internal-error',
    message: 'Firebase: An internal AuthError has occurred: DB_TIMEOUT (auth/internal-error).',
  });
  assert.equal(dbTimeout.isCancelled, false);
  assert.equal(dbTimeout.message.includes('DB_TIMEOUT'), false);
  assert.match(dbTimeout.message, /storage timeout/i);

  const cancelled = mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' });
  assert.equal(cancelled.isCancelled, true);

  const offline = mapFirebaseAuthError({ code: 'auth/offline' });
  assert.equal(offline.isCancelled, false);
  assert.match(offline.message, /offline/i);

  const blocked = mapFirebaseAuthError({ code: 'auth/popup-blocked' });
  assert.match(blocked.message, /popup/i);

  const unauthDomain = mapFirebaseAuthError({ code: 'auth/unauthorized-domain' });
  assert.match(unauthDomain.message, /Authorized Domains/i);
});

test('buildImmediateProfileFromUser preserves local student number and marks UMak email verified', () => {
  const profile = buildImmediateProfileFromUser(
    {
      uid: 'uid_abc123456',
      email: 'dcastillo.9628@umak.edu.ph',
      displayName: 'Darryl Jay Castillo',
      photoURL: 'https://example.com/avatar.jpg',
    },
    {
      studentNumber: 'A12549628',
      studentName: 'Makati Heron',
      college: 'College of Computer Science',
      program: 'BS Computer Science',
      yearLevel: '2nd Year',
      theme: 'dark',
      language: 'en',
      favorites: ['olea', 'tbl-hub'],
      recents: ['olea'],
      enrollmentAlerts: true,
      scanToPayReminders: false,
      campusAdvisories: true,
    }
  );

  assert.equal(profile.isUmakAccount, true);
  assert.equal(profile.studentNumber, 'A12549628');
  assert.equal(profile.displayName, 'Darryl Jay Castillo');
  assert.equal(profile.theme, 'dark');
  assert.deepEqual(profile.favorites, ['olea', 'tbl-hub']);
});

test('buildImmediateProfileFromUser derives clean student number when none is set locally', () => {
  const profile = buildImmediateProfileFromUser(
    {
      uid: 'u987654321xyz',
      email: 'juan@gmail.com',
      displayName: 'Juan Dela Cruz',
    },
    {
      studentNumber: null,
      theme: 'system',
      language: 'fil',
      favorites: ['olea'],
      recents: [],
      enrollmentAlerts: true,
      scanToPayReminders: true,
      campusAdvisories: true,
    }
  );

  assert.equal(profile.isUmakAccount, false);
  assert.equal(profile.studentNumber, 'KU9876543');
  assert.equal(sanitizeStudentNumber(' k-2026-01 '), 'K-2026-01');
});

test('withTimeout resolves fallback when slow promise exceeds deadline', async () => {
  const slow = new Promise<string>((resolve) => {
    setTimeout(() => resolve('late'), 200);
  });
  const result = await withTimeout(slow, 25, 'fallback');
  assert.equal(result, 'fallback');

  const fast = Promise.resolve('fast');
  assert.equal(await withTimeout(fast, 100, 'fallback'), 'fast');
});

test('isAdminEmail and isAdminSession strictly authorize only verified castillodarryljay5@gmail.com', () => {
  assert.equal(isAdminEmail('castillodarryljay5@gmail.com'), true);
  assert.equal(isAdminEmail('  CASTILLODARRYLJAY5@GMAIL.COM  '), true);
  assert.equal(isAdminEmail('darryljaycastillo06@gmail.com'), false);
  assert.equal(isAdminEmail('student@umak.edu.ph'), false);
  assert.equal(isAdminEmail(null), false);

  // Verified live Firebase user with exact admin email -> granted
  assert.equal(
    isAdminSession({
      uid: 'admin-uid-1',
      email: 'castillodarryljay5@gmail.com',
      emailVerified: true,
    }),
    true
  );

  // Unverified email spoofing -> denied
  assert.equal(
    isAdminSession({
      uid: 'admin-uid-1',
      email: 'castillodarryljay5@gmail.com',
      emailVerified: false,
    }),
    false
  );

  // Missing emailVerified or missing uid -> denied
  assert.equal(
    isAdminSession({
      uid: 'admin-uid-1',
      email: 'castillodarryljay5@gmail.com',
    }),
    false
  );
  assert.equal(
    isAdminSession({
      uid: '',
      email: 'castillodarryljay5@gmail.com',
      emailVerified: true,
    }),
    false
  );

  // Other verified Google accounts or null -> denied
  assert.equal(
    isAdminSession({
      uid: 'student-uid-2',
      email: 'student@umak.edu.ph',
      emailVerified: true,
    }),
    false
  );
  assert.equal(isAdminSession(null), false);
});
