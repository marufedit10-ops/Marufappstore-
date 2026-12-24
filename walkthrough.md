# Security Summary

**Reviewed Files**: 28
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Rating Integrity | `firestore.rules` & `src/contexts/StoreContext.tsx` | 629 / 486 | Any verified user could update `avgRating` and `ratingCount` on a published listing without actually holding a review document or respecting +/-1 count bounds. | High | Fixed | Required `exists(/apps/{appId}/reviews/{request.auth.uid})` and bounded `ratingCount` delta to +/-1 in `firestore.rules`, and ordered `saveReview` ahead of `updateAppFields`. |
| Link Scheme Injection | `firestore.rules`, `src/utils/urlValidator.ts`, `src/pages/admin/AdminDashboardPage.tsx`, `src/pages/AppDetailsPage.tsx`, `src/pages/developer/DeveloperDashboardPage.tsx` | 108 / 155 / 1093 / 365 / 552 | `pendingChanges` updates on published apps lacked strict nested URL/key checks in rules, and several external `<a href>` tags bound stored URLs directly without an HTTPS sanitizer. | High | Fixed | Added `isValidPendingChanges` (`isHttpsUrl` and strict key allowlist) in `firestore.rules` plus `toSafeHref` before rendering external anchor links in UI views. |
| Social & Profile Map Bounds | `firestore.rules` | 74 / 153 | `developerProfile` on `users` and `socialLinks` on `developers` only checked top-level map type, leaving nested values unvalidated for URL schemes or oversized strings. | Medium | Fixed | Added `isValidUserDeveloperProfile` and `isValidSocialLinks` enforcing allowlisted keys, length bounds, and `https://` links. |
| Identity Spoofing on Logs & Reports | `firestore.rules` | 250 / 479 / 731 | `downloadLogs`, `reports`, and `promotion_events` accepted arbitrary `userId` or `reporterId` strings on document creation. | Medium | Fixed | Enforced `userId == null || (isSignedIn() && userId == request.auth.uid)` on logs/events and strict `reporterId` matching (`request.auth.uid` or `'guest'`) on reports. |
| Self-Verified Email Flag & Suspension Bypass | `firestore.rules` | 494 / 515 | Users could set `emailVerified: true` on their own profile document regardless of token status, and suspended developers could edge-case re-create profiles. | Medium | Fixed | Bound `emailVerified` transitions to `request.auth.token.email_verified == true` and blocked developer reactivation/creation when a developer or user record is `suspended`. |
| Review Reply Ownership & Open Redirect Guard | `src/contexts/StoreContext.tsx` & `src/components/common/NotificationSheet.tsx` | 501 / 44 | `replyToReview` updated local state before checking app ownership, and notification `linkPath` values were not checked for single-slash internal routing. | Low | Fixed | Verified app ownership (`developerId === user.uid || admin`) in `replyToReview` and added `toSafeInternalPath` in `publishNotification` and `NotificationSheet`. |
| Admin Image Extension Validation | `src/contexts/StoreContext.tsx` | 1110 | Admin app edits checked image fields with generic external URL validation instead of blocking executable/HTML extensions. | Low | Fixed | Switched admin icon, banner, and screenshot validation to `validateImageUrl` while preserving bundled catalog images under `/src/assets/`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Audit | `package.json` / `bun.lock` | `bun audit` checked all 441 packages with zero reported vulnerabilities. |
| Secrets & Environment | `.env.example`, `src/config/firebase.ts` | No private server secrets or service-account credentials are shipped in client bundles; `.env.example` contains only empty placeholder entries. |
| External Download Redirects | `src/pages/OutboundRedirectPage.tsx`, `src/utils/urlValidator.ts` | Every outbound download destination passes `validateExternalUrl` (HTTPS required, no embedded credentials, no raw IPs/localhost, blocked shorteners excluded) before link activation. |
| Role-Based Access & Admin Separation | `firestore.rules`, `src/App.tsx` | Non-admin users cannot access admin collections (`users` list, `reports`, `auditLogs`, `promotion_payments` of other developers) or self-assign `'admin'` roles; rules require verified email on admin and review actions. |
| Paid Promotion Pricing & Status Locks | `firestore.rules`, `src/utils/promotionEngine.ts` | Campaign creation verifies package price and duration directly against `promotion_packages`, forces `adminApproved == false` and `impressions/clicks == 0`, and prevents developers from marking payments `verified`. |

---

## PoC Verification

### 1. Unauthorized Rating Count Manipulation on Published Apps

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Ownership & Delta Guard on Aggregate Rating Update |
| Impact | High |
| Affected File | `firestore.rules:629` |
| Test Scenario | Authenticated non-reviewer sends `updateDoc(doc(db, 'apps', 'app-kuro-optics'), { avgRating: 5, ratingCount: 99999 })` |

#### How It Was Fixed
Restricted the rating recomputation update rule in `firestore.rules` so only verified users with an existing review document at `apps/{appId}/reviews/{request.auth.uid}` can adjust `avgRating` and `ratingCount`, and bounded `ratingCount` changes to `+/- 1`. Updated `StoreContext.submitReview` to await `saveReview` prior to `updateAppFields`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-reviewer submits direct Firestore update modifying `avgRating` and `ratingCount: 99999` | Enters `match /apps/{appId}` update rule |
| 2 | Evaluates `exists(/databases/$(database)/documents/apps/$(appId)/reviews/$(request.auth.uid))` (`firestore.rules:635`) and `ratingCount <= existing().ratingCount + 1` (`firestore.rules:637`) | Condition evaluates to `false` |
| 3 | Firestore rejects the write with `PERMISSION_DENIED` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Attackers without a matching review record or attempting large count jumps are rejected by Firestore rules.

---

### 2. Executable Scheme Injection via Pending App Update or Website Link

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Nested Update Map & Unsanitized Dynamic Anchor Binding |
| Impact | High |
| Affected File | `firestore.rules:108`, `src/utils/urlValidator.ts:155`, `src/pages/admin/AdminDashboardPage.tsx:1615` |
| Test Scenario | Attacker crafts `{ pendingChanges: { externalDownloadUrl: "javascript:alert(document.domain)", submittedAt: "..." } }` |

#### How It Was Fixed
Added `isValidPendingChanges` to `firestore.rules` enforcing `isHttpsUrl(...)` on `externalDownloadUrl`, `privacyPolicyUrl`, and `iconUrl` along with strict key allowlists, and wrapped every external `<a href>` render in `toSafeHref(...)` which returns `undefined` for non-HTTPS URLs.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Attacker writes `pendingChanges.externalDownloadUrl = "javascript:alert(1)"` via Firestore SDK | Enters `isValidAppListing` -> `isValidPendingChanges` |
| 2 | `isHttpsUrl(pc.externalDownloadUrl)` (`firestore.rules:111`) checks `^https://[^\s]+$` | Write rejected with `PERMISSION_DENIED` |
| 3 | Even if legacy data held a non-HTTPS URL, `toSafeHref(externalHref)` (`src/utils/urlValidator.ts:159`, verified by `src/utils/urlValidator.test.ts:58`) returns `undefined` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-HTTPS and script schemes are rejected at write time by Firestore rules and stripped at render time by `toSafeHref`.

---

### 3. Identity Spoofing in Download Logs and App Reports

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Caller UID Check on Create |
| Impact | Medium |
| Affected File | `firestore.rules:250`, `firestore.rules:479`, `firestore.rules:731` |
| Test Scenario | User A creates `downloadLogs/{id}` with `{ userId: "user-b-uid", ... }` or `reports/{id}` with `{ reporterId: "user-b-uid" }` |

#### How It Was Fixed
Updated `isValidDownloadLog`, `isValidPromoEvent`, and `match /reports/{reportId}` `allow create` in `firestore.rules` to verify `userId == null || (isSignedIn() && userId == request.auth.uid)` and `reporterId == request.auth.uid` (or `'guest'` when unauthenticated).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller authenticated as User A submits a report or download log carrying User B's UID | Enters `isValidDownloadLog` / `match /reports/{reportId}` |
| 2 | Rule checks `data.userId == request.auth.uid` (`firestore.rules:250`) and `incoming().reporterId == request.auth.uid` (`firestore.rules:732`) | Comparison fails (`user-b-uid != user-a-uid`) |
| 3 | Firestore rejects the spoofed document creation with `PERMISSION_DENIED` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Signed-in users can only attribute logs, promo events, and reports to their own authenticated UID.
