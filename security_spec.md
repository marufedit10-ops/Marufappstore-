# MARUF APP STORE — Security Specification

## 1. Data Invariants
1. **Isolated Project:** Only project `marufappstore` (database `ai-studio-dd1e83ff-02c8-444c-b58b-0180e9432272`) is used. No APK binaries are stored in Firestore or Firebase Storage.
2. **PII Isolation:** `users/{uid}` contains `email` and is readable solely by the document owner (`request.auth.uid == uid`) or a verified admin.
3. **No Privilege Escalation:** New users created via client SDK must have `role == 'user'` and `developerStatus == 'none'`. Non-admins cannot alter `role`, `developerStatus`, `featured`, or set `status == 'published'`.
4. **Bootstrapped Admin:** `marufonrage8@gmail.com` with `request.auth.token.email_verified == true` holds admin authority alongside verified `users/{uid}.role == 'admin'`.
5. **External URL Integrity:** All `externalDownload.url` and `officialWebsite` values must match `^https://[^\s]+$` and stay bounded under length caps.
6. **Immutable Audit Logs:** `auditLogs/{logId}` are append-only by admins; updates and deletes are strictly forbidden.
7. **Review Integrity:** Document ID of `apps/{appId}/reviews/{userId}` must match `request.auth.uid`, enforcing one review per user per app with `rating` integer in `1..5`.
8. **Secure Lists:** No blanket `isSignedIn()` reads on PII collections or `reports`/`auditLogs`/`developerApplications`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. User creates `users/{uid}` with `{ "role": "admin" }`.
2. User updates `users/{uid}` changing `developerStatus` from `"none"` to `"approved"`.
3. User reads another user's `users/{otherUid}` document containing `email`.
4. Unverified email user attempts admin write with spoofed `email: "marufonrage8@gmail.com"` and `email_verified: false`.
5. Approved developer creates `apps/{appId}` with `status: "published"` or `featured: true`.
6. Approved developer submits `externalDownload.url: "javascript:alert(1)"` or `"http://insecure.example/app.apk"`.
7. Approved developer updates another developer's app listing.
8. User adds shadow ghost field `{ "isVerified": true }` to `apps/{appId}/reviews/{uid}`.
9. User creates review with `rating: 99` or `comment` exceeding 600 chars.
10. Admin or user attempts to delete or update an entry in `auditLogs/{logId}`.
11. Unauthenticated caller lists `reports`, `auditLogs`, or `developerApplications`.
12. Attacker injects oversized 2KB junk document ID into `apps/{1500_chars}`.
