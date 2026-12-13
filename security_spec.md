# UMak One Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Owner PII Isolation**: `/users/{userId}` stores email, display name, and student number. Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, `update`, or `delete` their own document. Blanket `list` on `/users` is permanently denied.
2. **Master Gate for Subcollections**: `/users/{userId}/feedback/{feedbackId}` requires that the parent `/users/{userId}` document exists (`exists(...)`) and belongs to the verified caller.
3. **Strict Schema & Immutability**: Every write must pass `isValidUserProfile(incoming())` or `isValidFeedback(incoming())`. `uid` and `createdAt` are immutable after creation; `createdAt` / `updatedAt` must equal `request.time`.
4. **Action-Based Updates**: Updates to `/users/{userId}` are restricted to explicit named actions (`affectedKeys().hasOnly(...)`) covering Digital ID profile edits, favorites/recents sync, and app preferences.
5. **Bounded Arrays & Strings**: `favorites.size() <= 40`, `recents.size() <= 12`, and every string has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/u1`**: `auth: null` -> `get /users/u1`
2. **Cross-user PII read**: `auth: { uid: 'u2', email_verified: true }` -> `get /users/u1`
3. **Collection scraping**: `auth: { uid: 'u1', email_verified: true }` -> `list /users`
4. **Unverified email write**: `auth: { uid: 'u1', email_verified: false }` -> `create /users/u1`
5. **Identity spoofing**: `auth: { uid: 'u1', email_verified: true }` -> `create /users/u1` with `{ uid: 'u2', ... }`
6. **Shadow/Ghost field injection**: `create /users/u1` including `{ isAdmin: true }` or `{ role: 'admin' }`
7. **Immutable field tampering**: `update /users/u1` changing `createdAt` or `uid`
8. **Client timestamp forgery**: `create /users/u1` with backdated `createdAt` (`!= request.time`)
9. **Array DoS / Denial of Wallet**: `update /users/u1` with 45 items in `favorites` (`> 40`)
10. **Value type poisoning**: `update /users/u1` setting `theme: 'neon'` or `studentNumber: 12345`
11. **Path ID poisoning**: `create /users/u1/feedback/../../evil` or 200-char document ID
12. **Orphaned subcollection write**: `create /users/u9/feedback/fb1` when parent `/users/u9` does not exist
