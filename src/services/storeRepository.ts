import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  startAfter,
  limit,
  increment,
  writeBatch,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import {
  firebaseAuth,
  firebaseDb,
  handleFirestoreError,
  OperationType,
} from '../config/firebase';
import {
  findAppRuleViolation,
  findAppSubmissionRuleViolation,
  findDeveloperRecordRuleViolation,
  sanitizeAppForFirestore,
  sanitizeAppSubmissionForFirestore,
  sanitizeAppVersionForFirestore,
  sanitizeDeveloperRecordForFirestore,
  sanitizeSettingsForFirestore,
} from '../utils/firestoreSanitizer';
import {
  fetchWithPublicCache,
  invalidatePublicCache,
} from '../utils/publicCache';
import {
  recordFirebaseCacheHit,
  recordFirebaseError,
  recordFirebaseRead,
  recordFirebaseWrite,
} from '../utils/firebaseMetrics';
import { SEED_APPS } from './seedData';
import type {
  AppListing,
  AppReview,
  AppSubmissionRecord,
  AppVersionRecord,
  DownloadLogEntry,
  WishlistItem,
} from '../types/app';
import type {
  AppReport,
  AuditLog,
  PlatformNotification,
  PlatformSettings,
} from '../types/moderation';
import type {
  DataRequestRecord,
  DeveloperApplication,
  DeveloperRecord,
  UserPrivacySettings,
  UserProfile,
} from '../types/user';

const PUBLIC_APPS_TTL_MS = 5 * 60 * 1000;
const PUBLIC_SETTINGS_TTL_MS = 20 * 60 * 1000;
const PUBLIC_NOTIFS_TTL_MS = 5 * 60 * 1000;
const PUBLIC_REVIEWS_TTL_MS = 5 * 60 * 1000;
const PUBLIC_VERSIONS_TTL_MS = 10 * 60 * 1000;

const DEFAULT_SETTINGS: PlatformSettings = {
  blockedDomains: ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'shorturl.at'],
  submissionsOpen: true,
  announcementBanner: '',
  maintenanceMode: false,
  defaultTheme: 'dark',
  heroTitle: 'Verified apps & games. Direct sources.',
  heroSubtitle: 'Discover Android releases and continue straight to each publisher’s authorized HTTPS download page.',
  aboutIntro: '',
  aboutMission: '',
  supportEmail: '',
  officialWebsite: '',
  defaultSort: 'popular',
  enablePersonalizedRecommendations: true,
  defaultReleaseNotifications: true,
};

/**
 * Strip undefined keys so Firestore accepts payloads strictly without shadow fields.
 */
function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = stripUndefined(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('permission-denied') ||
    lower.includes('permission_denied') ||
    lower.includes('missing or insufficient permissions')
  );
}

/**
 * Retries a Firestore write at most once after forcing an Auth ID token refresh,
 * preventing false permission denials from stale cached email_verified/claims tokens.
 */
async function withTokenRefreshRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isPermissionDeniedError(error) && firebaseAuth.currentUser) {
      try {
        await firebaseAuth.currentUser.getIdToken(true);
      } catch {
        throw error;
      }
      return await fn();
    }
    throw error;
  }
}

export const firestoreRepo = {
  async fetchPublishedApps(options?: { bypassCache?: boolean }): Promise<AppListing[]> {
    const path = 'apps';
    return fetchWithPublicCache(
      'published_apps_v1',
      PUBLIC_APPS_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          let snap;
          try {
            const q = query(
              collection(firebaseDb, path),
              where('status', '==', 'published'),
              orderBy('updatedAt', 'desc'),
              limit(24),
            );
            snap = await getDocs(q);
          } catch {
            // Safe fallback if composite index is still building in Firebase Console
            const fallbackQ = query(
              collection(firebaseDb, path),
              where('status', '==', 'published'),
              limit(24),
            );
            snap = await getDocs(fallbackQ);
          }
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }));
        } catch (error) {
          recordFirebaseError(path, 'list', error);
          handleFirestoreError(error, OperationType.LIST, path);
        }
      },
      {
        bypassCache: options?.bypassCache,
        onHit: () => recordFirebaseCacheHit(path),
      },
    );
  },

  async fetchPublishedAppsPage(
    pageSize = 12,
    cursor?: QueryDocumentSnapshot<DocumentData> | null,
  ): Promise<{
    items: AppListing[];
    lastDoc: QueryDocumentSnapshot<DocumentData> | null;
    hasMore: boolean;
  }> {
    const path = 'apps';
    const started = performance.now();
    try {
      const constraints = cursor
        ? [
            where('status', '==', 'published'),
            orderBy('updatedAt', 'desc'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(pageSize + 1),
          ]
        : [
            where('status', '==', 'published'),
            orderBy('updatedAt', 'desc'),
            orderBy(documentId()),
            limit(pageSize + 1),
          ];
      const q = query(collection(firebaseDb, path), ...constraints);
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      const hasMore = snap.docs.length > pageSize;
      const slice = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      return {
        items: slice.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) })),
        lastDoc: slice.length > 0 ? slice[slice.length - 1] : null,
        hasMore,
      };
    } catch (error) {
      recordFirebaseError(path, 'list_page', error);
      // Fallback safely when composite index is still building in Console
      try {
        const fallbackSnap = await getDocs(
          query(collection(firebaseDb, path), where('status', '==', 'published'), limit(pageSize)),
        );
        recordFirebaseRead(path, fallbackSnap.size, performance.now() - started);
        return {
          items: fallbackSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) })),
          lastDoc: null,
          hasMore: false,
        };
      } catch (innerError) {
        recordFirebaseError(path, 'list_page_fallback', innerError);
        return { items: [], lastDoc: null, hasMore: false };
      }
    }
  },

  async fetchDeveloperApps(uid: string): Promise<AppListing[]> {
    const path = 'apps';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }))
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    } catch (error) {
      recordFirebaseError(path, 'list_dev', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAllAppsAdmin(): Promise<AppListing[]> {
    const path = 'apps';
    const started = performance.now();
    try {
      let snap;
      try {
        const q = query(collection(firebaseDb, path), orderBy('updatedAt', 'desc'), limit(300));
        snap = await getDocs(q);
      } catch {
        const fallbackQ = query(collection(firebaseDb, path), limit(300));
        snap = await getDocs(fallbackQ);
      }
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }))
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    } catch (error) {
      recordFirebaseError(path, 'list_admin', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchSettings(options?: { bypassCache?: boolean }): Promise<PlatformSettings> {
    const path = 'platformSettings';
    return fetchWithPublicCache(
      'platform_settings_v1',
      PUBLIC_SETTINGS_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const snap = await getDoc(doc(firebaseDb, 'platformSettings', 'general'));
          recordFirebaseRead(path, snap.exists() ? 1 : 0, performance.now() - started);
          if (!snap.exists()) return DEFAULT_SETTINGS;
          const data = snap.data() as Partial<PlatformSettings>;
          return {
            blockedDomains: Array.isArray(data.blockedDomains)
              ? data.blockedDomains
              : DEFAULT_SETTINGS.blockedDomains,
            submissionsOpen:
              typeof data.submissionsOpen === 'boolean' ? data.submissionsOpen : true,
            announcementBanner:
              typeof data.announcementBanner === 'string' ? data.announcementBanner : '',
            maintenanceMode: Boolean(data.maintenanceMode),
            defaultTheme: data.defaultTheme === 'light' ? 'light' : 'dark',
            heroTitle:
              typeof data.heroTitle === 'string' ? data.heroTitle : DEFAULT_SETTINGS.heroTitle,
            heroSubtitle:
              typeof data.heroSubtitle === 'string' ? data.heroSubtitle : DEFAULT_SETTINGS.heroSubtitle,
            aboutIntro: typeof data.aboutIntro === 'string' ? data.aboutIntro : '',
            aboutMission: typeof data.aboutMission === 'string' ? data.aboutMission : '',
            supportEmail: typeof data.supportEmail === 'string' ? data.supportEmail : '',
            officialWebsite: typeof data.officialWebsite === 'string' ? data.officialWebsite : '',
            defaultSort:
              data.defaultSort === 'rating' || data.defaultSort === 'recent'
                ? data.defaultSort
                : 'popular',
            enablePersonalizedRecommendations:
              typeof data.enablePersonalizedRecommendations === 'boolean'
                ? data.enablePersonalizedRecommendations
                : true,
            defaultReleaseNotifications:
              typeof data.defaultReleaseNotifications === 'boolean'
                ? data.defaultReleaseNotifications
                : true,
            allowedDownloadDomains: Array.isArray(data.allowedDownloadDomains)
              ? data.allowedDownloadDomains
              : [],
            enforceDownloadAllowlist: Boolean(data.enforceDownloadAllowlist),
            featureFlags:
              data.featureFlags && typeof data.featureFlags === 'object' ? data.featureFlags : undefined,
            homepageSections: Array.isArray(data.homepageSections) ? data.homepageSections : undefined,
            appOfTheDay:
              data.appOfTheDay && typeof data.appOfTheDay === 'object' ? data.appOfTheDay : undefined,
            searchConfig:
              data.searchConfig && typeof data.searchConfig === 'object' ? data.searchConfig : undefined,
          };
        } catch (error) {
          recordFirebaseError(path, 'get', error);
          return DEFAULT_SETTINGS;
        }
      },
      {
        bypassCache: options?.bypassCache,
        onHit: () => recordFirebaseCacheHit(path),
      },
    );
  },

  async fetchNotifications(options?: { bypassCache?: boolean }): Promise<PlatformNotification[]> {
    const path = 'notifications';
    return fetchWithPublicCache(
      'notifications_v1',
      PUBLIC_NOTIFS_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const q = query(collection(firebaseDb, path), limit(30));
          const snap = await getDocs(q);
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformNotification, 'id'>) }))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        } catch (error) {
          recordFirebaseError(path, 'list', error);
          return [];
        }
      },
      {
        bypassCache: options?.bypassCache,
        onHit: () => recordFirebaseCacheHit(path),
      },
    );
  },

  async fetchAppReviews(
    appId: string,
    options?: { bypassCache?: boolean },
  ): Promise<AppReview[]> {
    const path = `apps/${appId}/reviews`;
    const fetcher = async () => {
      const started = performance.now();
      try {
        const q = query(collection(firebaseDb, path), limit(50));
        const snap = await getDocs(q);
        recordFirebaseRead('reviews', snap.size, performance.now() - started);
        return snap.docs.map((d) => d.data() as AppReview);
      } catch (error) {
        recordFirebaseError('reviews', 'list', error);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    };
    if (options?.bypassCache) {
      return fetcher();
    }
    return fetchWithPublicCache(`app_reviews_${appId}`, PUBLIC_REVIEWS_TTL_MS, fetcher, {
      onHit: () => recordFirebaseCacheHit('reviews'),
    });
  },

  async fetchAppVersions(
    appId: string,
    options?: { bypassCache?: boolean },
  ): Promise<AppVersionRecord[]> {
    const path = `apps/${appId}/versions`;
    const fetcher = async () => {
      const started = performance.now();
      try {
        const q = query(collection(firebaseDb, path), limit(25));
        const snap = await getDocs(q);
        recordFirebaseRead('versions', snap.size, performance.now() - started);
        return snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppVersionRecord, 'id'>) }))
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } catch (error) {
        recordFirebaseError('versions', 'list', error);
        handleFirestoreError(error, OperationType.LIST, path);
      }
    };
    if (options?.bypassCache) {
      return fetcher();
    }
    return fetchWithPublicCache(`app_versions_${appId}`, PUBLIC_VERSIONS_TTL_MS, fetcher, {
      onHit: () => recordFirebaseCacheHit('versions'),
    });
  },

  async saveAppVersion(appId: string, version: AppVersionRecord): Promise<void> {
    const path = `apps/${appId}/versions/${version.id}`;
    const started = performance.now();
    const cleanVersion = sanitizeAppVersionForFirestore(version);
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'apps', appId, 'versions', cleanVersion.id), stripUndefined({ ...cleanVersion })),
      );
      recordFirebaseWrite('versions', performance.now() - started);
      invalidatePublicCache(`app_versions_${appId}`);
    } catch (error) {
      recordFirebaseError('versions', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async fetchUserWishlist(uid: string): Promise<WishlistItem[]> {
    const path = `wishlists/${uid}/items`;
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      recordFirebaseRead('wishlists', snap.size, performance.now() - started);
      return snap.docs.map((d) => d.data() as WishlistItem);
    } catch (error) {
      recordFirebaseError('wishlists', 'list', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchUserDownloadLogs(uid: string): Promise<DownloadLogEntry[]> {
    const path = 'downloadLogs';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), where('userId', '==', uid), limit(50));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadLogEntry, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list_user', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchMyDeveloperApplication(uid: string): Promise<DeveloperApplication | null> {
    const path = `developerApplications/${uid}`;
    const started = performance.now();
    try {
      const snap = await getDoc(doc(firebaseDb, 'developerApplications', uid));
      recordFirebaseRead('developerApplications', snap.exists() ? 1 : 0, performance.now() - started);
      return snap.exists() ? (snap.data() as DeveloperApplication) : null;
    } catch (error) {
      recordFirebaseError('developerApplications', 'get', error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async fetchDeveloperProfile(uid: string): Promise<DeveloperRecord | null> {
    const started = performance.now();
    try {
      const snap = await getDoc(doc(firebaseDb, 'developers', uid));
      recordFirebaseRead('developers', snap.exists() ? 1 : 0, performance.now() - started);
      return snap.exists() ? (snap.data() as DeveloperRecord) : null;
    } catch (error) {
      recordFirebaseError('developers', 'get', error);
      return null;
    }
  },

  async fetchDeveloperSubmissions(uid: string): Promise<AppSubmissionRecord[]> {
    const path = 'app_submissions';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppSubmissionRecord, 'id'>) }))
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list_dev', error);
      return [];
    }
  },

  async fetchAllDownloadLogsAdmin(): Promise<DownloadLogEntry[]> {
    const path = 'downloadLogs';
    const started = performance.now();
    try {
      let snap;
      try {
        const q = query(collection(firebaseDb, path), orderBy('createdAt', 'desc'), limit(150));
        snap = await getDocs(q);
      } catch {
        const fallbackQ = query(collection(firebaseDb, path), limit(150));
        snap = await getDocs(fallbackQ);
      }
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadLogEntry, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list_admin', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAllReviewsAdmin(appIds: string[]): Promise<AppReview[]> {
    // Bounded fan-out (max 12 apps x 20 reviews) to avoid 40-query N+1 bursts on Admin load.
    const boundedIds = appIds.slice(0, 12);
    const started = performance.now();
    let docsCount = 0;
    const results = await Promise.all(
      boundedIds.map(async (appId) => {
        try {
          const snap = await getDocs(query(collection(firebaseDb, `apps/${appId}/reviews`), limit(20)));
          docsCount += snap.size;
          return snap.docs.map((d) => d.data() as AppReview);
        } catch {
          return [];
        }
      }),
    );
    recordFirebaseRead('reviews', docsCount, performance.now() - started);
    return results
      .flat()
      .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
  },

  async fetchAdminCollections(): Promise<{
    users: UserProfile[];
    developers: DeveloperRecord[];
    appSubmissions: AppSubmissionRecord[];
    developerApplications: DeveloperApplication[];
    reports: AppReport[];
    auditLogs: AuditLog[];
  }> {
    const started = performance.now();
    try {
      const safeOrderedQuery = async (colName: string, field: string, maxDocs: number) => {
        try {
          return await getDocs(query(collection(firebaseDb, colName), orderBy(field, 'desc'), limit(maxDocs)));
        } catch {
          return await getDocs(query(collection(firebaseDb, colName), limit(maxDocs)));
        }
      };

      const [usersSnap, devsSnap, subsSnap, appsSnap, reportsSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(firebaseDb, 'users'), limit(150))),
        getDocs(query(collection(firebaseDb, 'developers'), limit(150))),
        safeOrderedQuery('app_submissions', 'submittedAt', 150),
        getDocs(query(collection(firebaseDb, 'developerApplications'), limit(60))),
        safeOrderedQuery('reports', 'createdAt', 100),
        safeOrderedQuery('auditLogs', 'createdAt', 120),
      ]);
      const elapsed = performance.now() - started;
      recordFirebaseRead('users', usersSnap.size, elapsed);
      recordFirebaseRead('developers', devsSnap.size, elapsed);
      recordFirebaseRead('app_submissions', subsSnap.size, elapsed);
      recordFirebaseRead('developerApplications', appsSnap.size, elapsed);
      recordFirebaseRead('reports', reportsSnap.size, elapsed);
      recordFirebaseRead('auditLogs', logsSnap.size, elapsed);
      return {
        users: usersSnap.docs.map((d) => d.data() as UserProfile),
        developers: devsSnap.docs
          .map((d) => d.data() as DeveloperRecord)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        appSubmissions: subsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppSubmissionRecord, 'id'>) }))
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
        developerApplications: appsSnap.docs.map((d) => d.data() as DeveloperApplication),
        reports: reportsSnap.docs
          .map((d) => d.data() as AppReport)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        auditLogs: logsSnap.docs
          .map((d) => d.data() as AuditLog)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      };
    } catch (error) {
      recordFirebaseError('admin-collections', 'list', error);
      handleFirestoreError(error, OperationType.LIST, 'admin-collections');
    }
  },

  async saveUser(user: UserProfile): Promise<void> {
    const path = `users/${user.uid}`;
    const started = performance.now();
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'users', user.uid), stripUndefined({ ...user })),
      );
      recordFirebaseWrite('users', performance.now() - started);
    } catch (error) {
      recordFirebaseError('users', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveUserPrivacySettings(uid: string, privacySettings: UserPrivacySettings): Promise<void> {
    const path = `users/${uid}`;
    const started = performance.now();
    try {
      await updateDoc(doc(firebaseDb, 'users', uid), {
        privacySettings: stripUndefined({ ...privacySettings }),
        updatedAt: privacySettings.updatedAt,
      });
      recordFirebaseWrite('users', performance.now() - started);
    } catch (error) {
      recordFirebaseError('users', 'update_privacy', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async saveApp(app: AppListing): Promise<void> {
    const path = `apps/${app.id}`;
    const started = performance.now();
    const cleanApp = sanitizeAppForFirestore(app);
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'apps', cleanApp.id), stripUndefined({ ...cleanApp })),
      );
      recordFirebaseWrite('apps', performance.now() - started);
      invalidatePublicCache('published_apps');
    } catch (error) {
      recordFirebaseError('apps', 'write', error);
      let diagnostic: string | undefined;
      if (isPermissionDeniedError(error)) {
        const parts: string[] = [];
        const ruleIssue = findAppRuleViolation(cleanApp);
        if (ruleIssue) {
          parts.push(`ruleIssue=${ruleIssue}`);
        }
        parts.push(`status=${cleanApp.status}`);
        parts.push(`idValid=${/^[a-zA-Z0-9_-]{1,128}$/.test(cleanApp.id)}`);
        parts.push(`keyCount=${Object.keys(cleanApp).length}`);
        const currentUser = firebaseAuth.currentUser;
        if (currentUser) {
          parts.push(`uidMatch=${currentUser.uid === cleanApp.developerId}`);
          try {
            const tokenRes = await currentUser.getIdTokenResult();
            const tokenEmail =
              typeof tokenRes.claims?.email === 'string' ? tokenRes.claims.email.toLowerCase() : '';
            parts.push(`tokenVerified=${tokenRes.claims?.email_verified === true}`);
            parts.push(`hasEmail=${Boolean(tokenEmail)}`);
            parts.push(`isOwnerEmail=${tokenEmail === 'marufonrage8@gmail.com'}`);
          } catch {
            // ignore token inspection failure
          }
        }
        diagnostic = parts.join(', ');
      }
      handleFirestoreError(error, OperationType.WRITE, path, diagnostic);
    }
  },

  async updateAppFields(appId: string, fields: Record<string, unknown>): Promise<void> {
    const path = `apps/${appId}`;
    const started = performance.now();
    const cleanedFields = stripUndefined(fields);
    try {
      await withTokenRefreshRetry(() =>
        updateDoc(doc(firebaseDb, 'apps', appId), cleanedFields),
      );
      recordFirebaseWrite('apps', performance.now() - started);
      invalidatePublicCache('published_apps');
    } catch (error) {
      recordFirebaseError('apps', 'update', error);
      let diagnostic: string | undefined;
      if (isPermissionDeniedError(error)) {
        const parts: string[] = [];
        parts.push(`keys=${Object.keys(cleanedFields).slice(0, 8).join('|')}`);
        if (typeof cleanedFields.status === 'string') {
          parts.push(`nextStatus=${cleanedFields.status}`);
        }
        const currentUser = firebaseAuth.currentUser;
        if (currentUser) {
          try {
            const tokenRes = await currentUser.getIdTokenResult();
            const tokenEmail =
              typeof tokenRes.claims?.email === 'string' ? tokenRes.claims.email.toLowerCase() : '';
            parts.push(`tokenVerified=${tokenRes.claims?.email_verified === true}`);
            parts.push(`hasEmail=${Boolean(tokenEmail)}`);
            parts.push(`isOwnerEmail=${tokenEmail === 'marufonrage8@gmail.com'}`);
          } catch {
            // ignore token inspection failure
          }
        }
        diagnostic = parts.join(', ');
      }
      handleFirestoreError(error, OperationType.UPDATE, path, diagnostic);
    }
  },

  async incrementAppClick(appId: string): Promise<void> {
    const path = `apps/${appId}`;
    const started = performance.now();
    try {
      await updateDoc(doc(firebaseDb, 'apps', appId), { clickCount: increment(1) });
      recordFirebaseWrite('apps', performance.now() - started);
    } catch (error) {
      recordFirebaseError('apps', 'increment_click', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteApp(appId: string): Promise<void> {
    const path = `apps/${appId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'apps', appId));
      recordFirebaseWrite('apps', performance.now() - started);
      invalidatePublicCache('published_apps');
    } catch (error) {
      recordFirebaseError('apps', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async recordDownloadClickBatch(appId: string, entry: DownloadLogEntry): Promise<void> {
    const started = performance.now();
    try {
      const { id, ...payload } = entry;
      const batch = writeBatch(firebaseDb);
      batch.update(doc(firebaseDb, 'apps', appId), { clickCount: increment(1) });
      batch.set(doc(firebaseDb, 'downloadLogs', id), stripUndefined({ ...payload }));
      await batch.commit();
      recordFirebaseWrite('downloadLogs', performance.now() - started);
    } catch (error) {
      recordFirebaseError('downloadLogs', 'batch_click', error);
      handleFirestoreError(error, OperationType.WRITE, `downloadLogs/${entry.id}`);
    }
  },

  async saveReview(review: AppReview): Promise<void> {
    const path = `apps/${review.appId}/reviews/${review.userId}`;
    const started = performance.now();
    try {
      await setDoc(
        doc(firebaseDb, 'apps', review.appId, 'reviews', review.userId),
        stripUndefined({ ...review }),
      );
      recordFirebaseWrite('reviews', performance.now() - started);
      invalidatePublicCache(`app_reviews_${review.appId}`);
    } catch (error) {
      recordFirebaseError('reviews', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteReview(appId: string, userId: string): Promise<void> {
    const path = `apps/${appId}/reviews/${userId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'apps', appId, 'reviews', userId));
      recordFirebaseWrite('reviews', performance.now() - started);
      invalidatePublicCache(`app_reviews_${appId}`);
    } catch (error) {
      recordFirebaseError('reviews', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async deleteUser(uid: string): Promise<void> {
    const path = `users/${uid}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'users', uid));
      recordFirebaseWrite('users', performance.now() - started);
    } catch (error) {
      recordFirebaseError('users', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveWishlistItem(userId: string, item: WishlistItem): Promise<void> {
    const path = `wishlists/${userId}/items/${item.appId}`;
    const started = performance.now();
    try {
      await setDoc(
        doc(firebaseDb, 'wishlists', userId, 'items', item.appId),
        stripUndefined({ ...item }),
      );
      recordFirebaseWrite('wishlists', performance.now() - started);
    } catch (error) {
      recordFirebaseError('wishlists', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async removeWishlistItem(userId: string, appId: string): Promise<void> {
    const path = `wishlists/${userId}/items/${appId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'wishlists', userId, 'items', appId));
      recordFirebaseWrite('wishlists', performance.now() - started);
    } catch (error) {
      recordFirebaseError('wishlists', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async logDownload(entry: DownloadLogEntry): Promise<void> {
    const path = `downloadLogs/${entry.id}`;
    const started = performance.now();
    try {
      const { id, ...payload } = entry;
      await setDoc(doc(firebaseDb, 'downloadLogs', id), stripUndefined({ ...payload }));
      recordFirebaseWrite('downloadLogs', performance.now() - started);
    } catch (error) {
      recordFirebaseError('downloadLogs', 'create', error);
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async saveDeveloperApplication(app: DeveloperApplication): Promise<void> {
    const path = `developerApplications/${app.uid}`;
    const started = performance.now();
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'developerApplications', app.uid), stripUndefined({ ...app })),
      );
      recordFirebaseWrite('developerApplications', performance.now() - started);
    } catch (error) {
      recordFirebaseError('developerApplications', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveDeveloperProfile(dev: DeveloperRecord): Promise<void> {
    const path = `developers/${dev.uid}`;
    const started = performance.now();
    const cleanDev = sanitizeDeveloperRecordForFirestore(dev);
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'developers', cleanDev.uid), stripUndefined({ ...cleanDev })),
      );
      recordFirebaseWrite('developers', performance.now() - started);
    } catch (error) {
      recordFirebaseError('developers', 'write', error);
      let diagnostic: string | undefined;
      if (isPermissionDeniedError(error)) {
        const issue = findDeveloperRecordRuleViolation(cleanDev);
        if (issue) diagnostic = `ruleIssue=${issue}`;
      }
      handleFirestoreError(error, OperationType.WRITE, path, diagnostic);
    }
  },

  async updateDeveloperFields(uid: string, fields: Partial<DeveloperRecord>): Promise<void> {
    const path = `developers/${uid}`;
    const started = performance.now();
    try {
      await withTokenRefreshRetry(() =>
        updateDoc(doc(firebaseDb, 'developers', uid), stripUndefined({ ...fields })),
      );
      recordFirebaseWrite('developers', performance.now() - started);
    } catch (error) {
      recordFirebaseError('developers', 'update', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async saveAppSubmission(submission: AppSubmissionRecord): Promise<void> {
    const path = `app_submissions/${submission.id}`;
    const started = performance.now();
    const cleanSub = sanitizeAppSubmissionForFirestore(submission);
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'app_submissions', cleanSub.id), stripUndefined({ ...cleanSub })),
      );
      recordFirebaseWrite('app_submissions', performance.now() - started);
    } catch (error) {
      recordFirebaseError('app_submissions', 'write', error);
      let diagnostic: string | undefined;
      if (isPermissionDeniedError(error)) {
        const issue = findAppSubmissionRuleViolation(cleanSub);
        if (issue) diagnostic = `ruleIssue=${issue}`;
      }
      handleFirestoreError(error, OperationType.WRITE, path, diagnostic);
    }
  },

  async updateAppSubmissionFields(id: string, fields: Partial<AppSubmissionRecord>): Promise<void> {
    const path = `app_submissions/${id}`;
    const started = performance.now();
    try {
      await withTokenRefreshRetry(() =>
        updateDoc(doc(firebaseDb, 'app_submissions', id), stripUndefined({ ...fields })),
      );
      recordFirebaseWrite('app_submissions', performance.now() - started);
    } catch (error) {
      recordFirebaseError('app_submissions', 'update', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async saveReport(report: AppReport): Promise<void> {
    const path = `reports/${report.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'reports', report.id), stripUndefined({ ...report }));
      recordFirebaseWrite('reports', performance.now() - started);
    } catch (error) {
      recordFirebaseError('reports', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async addAuditLog(log: AuditLog): Promise<void> {
    const path = `auditLogs/${log.id}`;
    const started = performance.now();
    try {
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'auditLogs', log.id), stripUndefined({ ...log })),
      );
      recordFirebaseWrite('auditLogs', performance.now() - started);
    } catch (error) {
      recordFirebaseError('auditLogs', 'create', error);
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async saveNotification(notification: PlatformNotification): Promise<void> {
    const path = `notifications/${notification.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'notifications', notification.id), stripUndefined({ ...notification }));
      recordFirebaseWrite('notifications', performance.now() - started);
      invalidatePublicCache('notifications');
    } catch (error) {
      recordFirebaseError('notifications', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteNotification(notifId: string): Promise<void> {
    const path = `notifications/${notifId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'notifications', notifId));
      recordFirebaseWrite('notifications', performance.now() - started);
      invalidatePublicCache('notifications');
    } catch (error) {
      recordFirebaseError('notifications', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveSettings(settings: PlatformSettings): Promise<void> {
    const path = 'platformSettings/general';
    const started = performance.now();
    try {
      const cleanSettings = sanitizeSettingsForFirestore(settings);
      await withTokenRefreshRetry(() =>
        setDoc(doc(firebaseDb, 'platformSettings', 'general'), stripUndefined({ ...cleanSettings })),
      );
      recordFirebaseWrite('platformSettings', performance.now() - started);
      invalidatePublicCache('platform_settings');
    } catch (error) {
      recordFirebaseError('platformSettings', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteDeveloperProfile(uid: string): Promise<void> {
    const path = `developers/${uid}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'developers', uid));
      recordFirebaseWrite('developers', performance.now() - started);
    } catch (error) {
      recordFirebaseError('developers', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveDataRequest(req: DataRequestRecord): Promise<void> {
    const path = `data_requests/${req.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'data_requests', req.id), stripUndefined({ ...req }));
      recordFirebaseWrite('data_requests', performance.now() - started);
    } catch (error) {
      recordFirebaseError('data_requests', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async fetchMyDataRequests(uid: string): Promise<DataRequestRecord[]> {
    const path = 'data_requests';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), where('userId', '==', uid), limit(20));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => d.data() as DataRequestRecord)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list', error);
      return [];
    }
  },

  async fetchAllDataRequestsAdmin(): Promise<DataRequestRecord[]> {
    const path = 'data_requests';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), limit(100));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => d.data() as DataRequestRecord)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list_admin', error);
      return [];
    }
  },

  async updateDataRequestAdmin(
    requestId: string,
    fields: Partial<Pick<DataRequestRecord, 'status' | 'note' | 'updatedAt'>>,
  ): Promise<void> {
    const path = `data_requests/${requestId}`;
    const started = performance.now();
    try {
      await updateDoc(doc(firebaseDb, 'data_requests', requestId), stripUndefined({ ...fields }));
      recordFirebaseWrite('data_requests', performance.now() - started);
    } catch (error) {
      recordFirebaseError('data_requests', 'update', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  /**
   * Explicit admin-triggered seed (<= 10 docs) for the fresh marufappstore database.
   * Never invoked automatically on mount or empty snapshots.
   */
  async seedInitialCatalog(adminUser: UserProfile): Promise<number> {
    const items = SEED_APPS.slice(0, 8).map((app) => ({
      ...app,
      developerId: adminUser.uid,
    }));
    await Promise.all(items.map((app) => firestoreRepo.saveApp(app)));
    await firestoreRepo.saveSettings(DEFAULT_SETTINGS);
    await firestoreRepo.saveNotification({
      id: 'notif-welcome',
      title: 'Welcome to MARUF APP STORE',
      body: 'Browse curated Android apps and games with direct authorized HTTPS download links. No APK files are hosted on our servers.',
      category: 'announcement',
      linkPath: '/policy',
      createdAt: new Date().toISOString(),
    });
    return items.length;
  },
};
