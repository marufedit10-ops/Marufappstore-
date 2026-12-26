# MARUF APP STORE — Security, Backup & Recovery Guide

**Target Firebase Project (ONLY)**: `marufappstore`  
**Firestore Database ID**: `ai-studio-dd1e83ff-02c8-444c-b58b-0180e9432272`  
**Production URL**: `https://marufappstore.vercel.app/`

> **Important Scope Notice**: This project is a static React/Vite SPA backed directly by Firebase Authentication and Cloud Firestore Security Rules. It does **not** currently include a custom Node/Express backend server or Cloud Functions. Some production-grade protections (Two-Factor Auth enforcement, App Check enforcement, server-side payment webhooks, automated APK malware scanning, Custom Claims, and scheduled Firestore backups) require configuration in the Firebase/Google Cloud Console (some require the Blaze plan).

---

## 1. Firebase Console Configuration Still Required

Complete these steps manually in `https://console.firebase.google.com/project/marufappstore`:

1. **Authentication → Sign-in method**
   - Verify **Google** is enabled and **Email/Password** is enabled only if you want email signup.
   - Verify **Email Enumeration Protection** is enabled under **Authentication → Settings → User actions**.
2. **Authentication → Settings → Authorized domains**
   - Keep only active domains (`marufappstore.vercel.app`, `localhost`, and your AI Studio preview hosts if needed). Remove unused domains.
3. **Two-Factor Authentication (MFA)**
   - Upgrade to **Firebase Authentication with Identity Platform** (Blaze plan) to enforce TOTP/SMS MFA for Admin accounts.
   - Also enable **Google 2-Step Verification** immediately on `marufonrage8@gmail.com` (the bootstrapped owner account).
4. **Firebase App Check (reCAPTCHA v3)**
   - Register your web app under **App Check** using a **reCAPTCHA v3** site key restricted to `marufappstore.vercel.app`.
   - Set `VITE_RECAPTCHA_SITE_KEY=<your-site-key>` in Vercel Environment Variables and redeploy.
   - Verify legitimate traffic in **Monitor mode** before toggling **Enforce** on Firestore and Auth.
5. **Google Cloud API Key Restrictions**
   - In Google Cloud Console → **APIs & Services → Credentials**, restrict the browser Firebase API key by **HTTP referrers** (`https://marufappstore.vercel.app/*`, `http://localhost:3000/*`) and limit **API restrictions** to Identity Toolkit, Token Service, and Cloud Firestore APIs only.
6. **Firebase Storage Rules**
   - Storage is currently **unused** by the app (external HTTPS links only). If you ever enable Storage for image assets, deploy `/storage.rules` first so APK/AAB/XAPK/SVG/HTML/JS/ZIP/EXE uploads stay denied.
7. **Cloud Audit Logs & Alerts**
   - Enable **Data Access Audit Logs** for Firestore/Identity Toolkit (Blaze / Cloud Logging) and create alert policies for unusual spikes in permission-denied errors or failed sign-ins.

---

## 2. Backup & Disaster Recovery Plan

### A. Scheduled Firestore Backups (Requires Blaze Plan)
1. **Point-in-Time Recovery (PITR)**: Enable PITR on database `ai-studio-dd1e83ff-02c8-444c-b58b-0180e9432272` in Firebase Console → **Firestore → Backups** (7-day continuous recovery window).
2. **Daily & Weekly Export Schedules**:
   - Configure a dedicated private Cloud Storage bucket (e.g., `gs://marufappstore-backups-private`) in the same region as Firestore with **Uniform bucket-level access**, **Public access prevention**, and **versioning**.
   - Example CLI schedule (run once by a Project Owner with `gcloud`):
     ```bash
     gcloud firestore backups schedules create \
       --database=ai-studio-dd1e83ff-02c8-444c-b58b-0180e9432272 \
       --recurrence=daily \
       --retention=14d \
       --project=marufappstore

     gcloud firestore backups schedules create \
       --database=ai-studio-dd1e83ff-02c8-444c-b58b-0180e9432272 \
       --recurrence=weekly \
       --day-of-week=SUN \
       --retention=8w \
       --project=marufappstore
     ```
3. **Retention Policy**:
   - Daily backups: **14 days**.
   - Weekly backups: **8 weeks**.
   - Monthly manual exports (especially `auditLogs`, `promotion_payments`, `payment_txn_claims`, `users`, `apps`): **12 months** (accounting & dispute evidence).

### B. Storage Backup Strategy
- Currently **not applicable** because MARUF APP STORE does not store APK binaries or user uploads in Firebase Storage.
- If Storage is enabled later, enable **Object Versioning** and configure a lifecycle rule copying `/public/users/` images to a separate backup bucket with restricted IAM access.

### C. Backup Access Restrictions
- Grant backup bucket read/restore permissions **only** to named Project Owner accounts protected by Google 2-Step Verification.
- Never grant `allUsers` or developer/viewer roles access to backups (backups contain private user emails and payment proof records).

### D. Recovery Procedures
1. **Do NOT overwrite the live database blindly**.
2. Export the current state first for forensics if recovering from malicious modification or accidental deletion.
3. Restore the chosen backup into a **new temporary database ID** (e.g., `restore-check-YYYYMMDD`) inside `marufappstore`:
   ```bash
   gcloud firestore databases restore \
     --source-backup=<BACKUP_RESOURCE_NAME> \
     --destination-database=restore-check-YYYYMMDD \
     --project=marufappstore
   ```
4. Verify collection counts (`users`, `apps`, `developers`, `promotion_campaigns`, `promotion_payments`, `payment_txn_claims`, `auditLogs`).
5. Copy only the missing/affected documents back after verifying integrity, then delete the temporary database.

### E. Restoration Testing
- Perform a **quarterly restore drill** into a temporary staging database. Verify at least: one published app listing, one user wishlist, one payment record + claim pair, and immutable `auditLogs`.

---

## 3. Production Deployment Safety Checklist

1. **Pre-deploy Rules Check**: Run `npx eslint firestore.rules` (must exit 0).
2. **Unit & Type Checks**: Run `npx tsx --test src/utils/*.test.ts` and `npm run build`.
3. **Staging Test**: Test sign-in, unverified email developer restriction, app submission, admin approval, promotion creation + duplicate Txn ID rejection, and outbound download confirmation on a preview/staging URL before updating production traffic.
4. **Backup Before Schema Changes**: Always take a manual Firestore export before changing rules or migrating document fields.
5. **Post-deploy Monitoring**: Watch **Admin Panel → Security Monitoring** and Firebase Console → **Firestore → Usage / Rules denials** for 24–48 hours after rule updates.
6. **Future Server-Side Upgrades (Recommended on Blaze Plan)**:
   - Move `avgRating` / `ratingCount` recomputation and `clickCount` / promotion impression counters into **Cloud Functions** triggers so clients cannot write aggregate fields directly.
   - Move payment verification and duplicate transaction locking behind an authenticated server/webhook endpoint (or real gateway like SSLCommerz/bKash Merchant API).
   - Integrate an **APK URL HEAD + VirusTotal** check in a backend Cloud Function before an Admin approves a link.
