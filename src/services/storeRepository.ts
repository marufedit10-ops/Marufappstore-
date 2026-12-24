import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  increment,
} from 'firebase/firestore';
import {
  firebaseDb,
  handleFirestoreError,
  OperationType,
} from '../config/firebase';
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
import type { DeveloperApplication, DeveloperRecord, UserProfile } from '../types/user';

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

export const firestoreRepo = {
  async fetchPublishedApps(): Promise<AppListing[]> {
    const path = 'apps';
    try {
      const q = query(collection(firebaseDb, path), where('status', '==', 'published'), limit(80));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchDeveloperApps(uid: string): Promise<AppListing[]> {
    const path = 'apps';
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAllAppsAdmin(): Promise<AppListing[]> {
    const path = 'apps';
    try {
      const q = query(collection(firebaseDb, path), limit(150));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppListing, 'id'>) }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchSettings(): Promise<PlatformSettings> {
    try {
      const snap = await getDoc(doc(firebaseDb, 'platformSettings', 'general'));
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
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  async fetchNotifications(): Promise<PlatformNotification[]> {
    const path = 'notifications';
    try {
      const q = query(collection(firebaseDb, path), limit(30));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PlatformNotification, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch {
      return [];
    }
  },

  async fetchAppReviews(appId: string): Promise<AppReview[]> {
    const path = `apps/${appId}/reviews`;
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as AppReview);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAppVersions(appId: string): Promise<AppVersionRecord[]> {
    const path = `apps/${appId}/versions`;
    try {
      const q = query(collection(firebaseDb, path), limit(25));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppVersionRecord, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async saveAppVersion(appId: string, version: AppVersionRecord): Promise<void> {
    const path = `apps/${appId}/versions/${version.id}`;
    try {
      await setDoc(doc(firebaseDb, 'apps', appId, 'versions', version.id), stripUndefined({ ...version }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async fetchUserWishlist(uid: string): Promise<WishlistItem[]> {
    const path = `wishlists/${uid}/items`;
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as WishlistItem);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchUserDownloadLogs(uid: string): Promise<DownloadLogEntry[]> {
    const path = 'downloadLogs';
    try {
      const q = query(collection(firebaseDb, path), where('userId', '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadLogEntry, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchMyDeveloperApplication(uid: string): Promise<DeveloperApplication | null> {
    const path = `developerApplications/${uid}`;
    try {
      const snap = await getDoc(doc(firebaseDb, 'developerApplications', uid));
      return snap.exists() ? (snap.data() as DeveloperApplication) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async fetchDeveloperProfile(uid: string): Promise<DeveloperRecord | null> {
    const path = `developers/${uid}`;
    try {
      const snap = await getDoc(doc(firebaseDb, 'developers', uid));
      return snap.exists() ? (snap.data() as DeveloperRecord) : null;
    } catch {
      return null;
    }
  },

  async fetchDeveloperSubmissions(uid: string): Promise<AppSubmissionRecord[]> {
    const path = 'app_submissions';
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(100));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppSubmissionRecord, 'id'>) }))
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    } catch {
      return [];
    }
  },

  async fetchAllDownloadLogsAdmin(): Promise<DownloadLogEntry[]> {
    const path = 'downloadLogs';
    try {
      const q = query(collection(firebaseDb, path), limit(500));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<DownloadLogEntry, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAllReviewsAdmin(appIds: string[]): Promise<AppReview[]> {
    const boundedIds = appIds.slice(0, 40);
    const results = await Promise.all(
      boundedIds.map(async (appId) => {
        try {
          const snap = await getDocs(query(collection(firebaseDb, `apps/${appId}/reviews`), limit(30)));
          return snap.docs.map((d) => d.data() as AppReview);
        } catch {
          return [];
        }
      }),
    );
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
    try {
      const [usersSnap, devsSnap, subsSnap, appsSnap, reportsSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(firebaseDb, 'users'), limit(150))),
        getDocs(query(collection(firebaseDb, 'developers'), limit(150))),
        getDocs(query(collection(firebaseDb, 'app_submissions'), limit(200))),
        getDocs(query(collection(firebaseDb, 'developerApplications'), limit(60))),
        getDocs(query(collection(firebaseDb, 'reports'), limit(100))),
        getDocs(query(collection(firebaseDb, 'auditLogs'), limit(120))),
      ]);
      return {
        users: usersSnap.docs.map((d) => d.data() as UserProfile),
        developers: devsSnap.docs
          .map((d) => d.data() as DeveloperRecord)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        appSubmissions: subsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppSubmissionRecord, 'id'>) }))
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
        developerApplications: appsSnap.docs.map((d) => d.data() as DeveloperApplication),
        reports: reportsSnap.docs.map((d) => d.data() as AppReport),
        auditLogs: logsSnap.docs
          .map((d) => d.data() as AuditLog)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin-collections');
    }
  },

  async saveUser(user: UserProfile): Promise<void> {
    const path = `users/${user.uid}`;
    try {
      await setDoc(doc(firebaseDb, 'users', user.uid), stripUndefined({ ...user }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveApp(app: AppListing): Promise<void> {
    const path = `apps/${app.id}`;
    try {
      await setDoc(doc(firebaseDb, 'apps', app.id), stripUndefined({ ...app }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateAppFields(appId: string, fields: Record<string, unknown>): Promise<void> {
    const path = `apps/${appId}`;
    try {
      await updateDoc(doc(firebaseDb, 'apps', appId), stripUndefined(fields));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async incrementAppClick(appId: string): Promise<void> {
    const path = `apps/${appId}`;
    try {
      await updateDoc(doc(firebaseDb, 'apps', appId), { clickCount: increment(1) });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteApp(appId: string): Promise<void> {
    const path = `apps/${appId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'apps', appId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveReview(review: AppReview): Promise<void> {
    const path = `apps/${review.appId}/reviews/${review.userId}`;
    try {
      await setDoc(
        doc(firebaseDb, 'apps', review.appId, 'reviews', review.userId),
        stripUndefined({ ...review }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteReview(appId: string, userId: string): Promise<void> {
    const path = `apps/${appId}/reviews/${userId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'apps', appId, 'reviews', userId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async deleteUser(uid: string): Promise<void> {
    const path = `users/${uid}`;
    try {
      await deleteDoc(doc(firebaseDb, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveWishlistItem(userId: string, item: WishlistItem): Promise<void> {
    const path = `wishlists/${userId}/items/${item.appId}`;
    try {
      await setDoc(
        doc(firebaseDb, 'wishlists', userId, 'items', item.appId),
        stripUndefined({ ...item }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async removeWishlistItem(userId: string, appId: string): Promise<void> {
    const path = `wishlists/${userId}/items/${appId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'wishlists', userId, 'items', appId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async logDownload(entry: DownloadLogEntry): Promise<void> {
    const path = `downloadLogs/${entry.id}`;
    try {
      const { id, ...payload } = entry;
      await setDoc(doc(firebaseDb, 'downloadLogs', id), stripUndefined({ ...payload }));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async saveDeveloperApplication(app: DeveloperApplication): Promise<void> {
    const path = `developerApplications/${app.uid}`;
    try {
      await setDoc(doc(firebaseDb, 'developerApplications', app.uid), stripUndefined({ ...app }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveDeveloperProfile(dev: DeveloperRecord): Promise<void> {
    const path = `developers/${dev.uid}`;
    try {
      await setDoc(doc(firebaseDb, 'developers', dev.uid), stripUndefined({ ...dev }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateDeveloperFields(uid: string, fields: Partial<DeveloperRecord>): Promise<void> {
    const path = `developers/${uid}`;
    try {
      await updateDoc(doc(firebaseDb, 'developers', uid), stripUndefined({ ...fields }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async saveAppSubmission(submission: AppSubmissionRecord): Promise<void> {
    const path = `app_submissions/${submission.id}`;
    try {
      await setDoc(doc(firebaseDb, 'app_submissions', submission.id), stripUndefined({ ...submission }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateAppSubmissionFields(id: string, fields: Partial<AppSubmissionRecord>): Promise<void> {
    const path = `app_submissions/${id}`;
    try {
      await updateDoc(doc(firebaseDb, 'app_submissions', id), stripUndefined({ ...fields }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async saveReport(report: AppReport): Promise<void> {
    const path = `reports/${report.id}`;
    try {
      await setDoc(doc(firebaseDb, 'reports', report.id), stripUndefined({ ...report }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async addAuditLog(log: AuditLog): Promise<void> {
    const path = `auditLogs/${log.id}`;
    try {
      await setDoc(doc(firebaseDb, 'auditLogs', log.id), stripUndefined({ ...log }));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async saveNotification(notification: PlatformNotification): Promise<void> {
    const path = `notifications/${notification.id}`;
    try {
      await setDoc(doc(firebaseDb, 'notifications', notification.id), stripUndefined({ ...notification }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteNotification(notifId: string): Promise<void> {
    const path = `notifications/${notifId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'notifications', notifId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveSettings(settings: PlatformSettings): Promise<void> {
    const path = 'platformSettings/general';
    try {
      await setDoc(doc(firebaseDb, 'platformSettings', 'general'), stripUndefined({ ...settings }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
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
