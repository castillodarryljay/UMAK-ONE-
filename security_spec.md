# UMak One Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Admin Gate**: `isAdmin()` requires `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email.lower() == 'castillodarryljay5@gmail.com'`. No client-provided `role` or `isAdmin` field is accepted on `/users/{userId}`.
2. **Strict Owner PII Isolation**: `/users/{userId}` stores email, display name, and student number. Only the verified owner (`request.auth.uid == userId && email_verified == true`) may `create`, `update`, or `delete` their own document; `get` is restricted to `isOwner(userId) || isAdmin()`, and `list` is restricted strictly to `isAdmin()`.
3. **Feedback Inbox Integrity (`/feedback/{feedbackId}`)**:
   - Any verified signed-in user may `create` a feedback ticket with `uid == request.auth.uid`, `status == 'open'`, `adminNote == ''`, and `createdAt == request.time && updatedAt == request.time`.
   - `get` and `list` are restricted to `isAdmin()` or the ticket author (`resource.data.uid == request.auth.uid`).
   - Only `isAdmin()` may `update` (`status`, `adminNote`, `updatedAt` only; all author fields and `createdAt` immutable) or `delete`.
4. **Live Campus Advisories (`/announcements/{announcementId}`)**:
   - Public `get`/`list` is restricted strictly to `active == true` documents (or `isAdmin()` for archived/draft items).
   - Only `isAdmin()` may `create`, `update`, or `delete`. URLs must match `^https?://.+` to block `javascript:` or `data:` payloads.
5. **Legacy Subcollection Compatibility**: `/users/{userId}/feedback/{feedbackId}` remains protected by owner + parent existence checks, with `isAdmin()` read/delete access for cleanup.
6. **Strictly Owner-Only Digital ID Metadata Vault (`/users/{userId}/privateVault/{vaultId}`)**:
   - Stores text-only Digital ID metadata (`customCollegeAcronym`, emergency contact text, School ID QR string, display mode) with zero image blobs.
   - Strictly `isOwner(userId)` only for `get`, `create`, `update`, and `delete` (`list` denied, and `isAdmin()` intentionally excluded for maximum student PII isolation). Requires parent `/users/{userId}` document to exist and enforces `vaultId == 'digitalId'`.

## 2. Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/u1`**: `auth: null` -> `get /users/u1`
2. **Cross-user PII read**: `auth: { uid: 'u2', email: 'other@gmail.com', email_verified: true }` -> `get /users/u1`
3. **Non-admin user collection scraping**: `auth: { uid: 'u1', email: 'student@umak.edu.ph', email_verified: true }` -> `list /users`
4. **Admin email spoofing (unverified)**: `auth: { uid: 'u9', email: 'castillodarryljay5@gmail.com', email_verified: false }` -> `list /users` or `create /announcements/a1`
5. **Shadow/Ghost field injection**: `create /users/u1` including `{ isAdmin: true }` or `{ role: 'admin' }`
6. **Non-admin feedback scraping**: `auth: { uid: 'u2', email_verified: true }` -> `list /feedback` without `where('uid', '==', 'u2')`
7. **Author feedback status forging**: `create /feedback/fb1` with `status: 'resolved'` or non-empty `adminNote`
8. **Non-admin feedback triage**: `update /feedback/fb1` by ticket author trying to change `status` or `adminNote`
9. **Non-admin announcement publishing**: `create /announcements/a1` by any user other than verified `castillodarryljay5@gmail.com`
10. **Malicious announcement URL**: `create /announcements/a1` with `url: 'javascript:alert(1)'`
11. **Public read of archived announcement**: `auth: null` -> `get /announcements/draft1` where `active == false`
12. **Path ID poisoning & client timestamp forgery**: `create /feedback/../../evil` or backdated `createdAt != request.time`
13. **Cross-user or Admin read of another student's Private Digital ID Vault**: `get /users/u1/privateVault/digitalId` as `u2` or as `admin` -> DENIED
14. **Oversized/photo blob injection into Private Digital ID Vault**: `create /users/u1/privateVault/digitalId` with `customQrPayload` > 512 chars or unknown field `customPortraitPhoto` -> DENIED
