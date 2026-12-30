import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { deleteUser } from 'firebase/auth';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type {
  AppListing,
  AppReview,
  AppSubmissionRecord,
  AppVersionRecord,
  DownloadLogEntry,
  ExternalSourceType,
  WishlistItem,
} from '../types/app';
import type {
  AppOfTheDayConfig,
  AppReport,
  AuditLog,
  FeatureFlags,
  HomepageSectionConfig,
  PlatformNotification,
  PlatformSettings,
  ReportType,
} from '../types/moderation';
import type {
  DataRequestRecord,
  DeveloperApplication,
  DeveloperRecord,
  DeveloperSocialLinks,
  DeveloperStatus,
  DeveloperType,
  UserPrivacySettings,
  UserProfile,
  UserRole,
} from '../types/user';
import { firebaseAuth } from '../config/firebase';
import { firestoreRepo } from '../services/storeRepository';
import { invalidateUserCollectionsCache } from '../services/communityRepository';
import { invalidateAllPublicCaches } from '../utils/publicCache';
import {
  areValuesEqual,
  computeStoreAuthKey,
  consumeCooldown,
} from '../utils/quotaOptimizer';
import {
  buildUserDataExport,
  clearAllLocalUserActivity,
  loadRecentSearches,
  loadRecentlyViewed,
  loadUserPreferences,
  saveUserPreferences,
} from '../utils/userPreferences';
import { computeAverageRating, slugify } from '../utils/catalog';
import {
  toSafeInternalPath,
  toSafeMailto,
  validateExternalUrl,
  validateImageUrl,
  validatePackageName,
  validateSha256,
  validateUniversalDownloadUrl,
} from '../utils/urlValidator';
import { computeSearchTokens } from '../utils/intelligentSearch';
import {
  formatFirestoreErrorMessage,
  sanitizeExternalDownloadForFirestore,
  sanitizePendingChangesForFirestore,
  sanitizeSettingsForFirestore,
  sanitizeVersionInfoForFirestore,
} from '../utils/firestoreSanitizer';
import { sanitizeAuditMetadata } from '../utils/securityAudit';
import {
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_HOMEPAGE_SECTIONS,
  isAppScheduledLive,
  mergeFeatureFlags,
  normalizeHomepageSections,
} from '../utils/premiumFeatures';
import { useAuth } from './AuthContext';

export interface DeveloperProfileInput {
  displayName: string;
  profilePictureUrl?: string;
  bannerImageUrl?: string;
  shortBio: string;
  fullDescription: string;
  email: string;
  websiteUrl?: string;
  socialLinks?: DeveloperSocialLinks;
  developerType: DeveloperType;
  country: string;
  contactInfo: string;
}

export interface SubmitAppInput {
  name: string;
  packageName: string;
  shortDescription: string;
  fullDescription: string;
  categorySlug: string;
  appType?: 'app' | 'game';
  tags: string[];
  iconGlyph: string;
  iconUrl?: string;
  heroImage?: string;
  versionName: string;
  versionCode: number;
  fileSizeLabel: string;
  sizeVerified?: boolean;
  ageRating?: string;
  minAndroid: string;
  changelog: string;
  sha256?: string;
  externalUrl: string;
  privacyPolicyUrl?: string;
  sourceLabel?: string;
  sourceType?: ExternalSourceType;
  authorizationNote?: string;
  permissionsSummary: string[];
  screenshots: string[];
  alternativeNames?: string[];
  searchKeywords?: string[];
  saveAsDraft?: boolean;
}

export interface ProposeUpdateInput {
  appId: string;
  externalUrl: string;
  sourceLabel?: string;
  sourceType?: ExternalSourceType;
  privacyPolicyUrl?: string;
  iconUrl?: string;
  heroImage?: string;
  screenshots?: string[];
  versionName: string;
  versionCode: number;
  fileSizeLabel: string;
  changelog: string;
  sha256?: string;
}

export interface UpdateAppAdminInput {
  name: string;
  packageName?: string;
  slug?: string;
  shortDescription: string;
  fullDescription: string;
  categorySlug: string;
  appType?: 'app' | 'game';
  iconGlyph?: string;
  iconUrl?: string;
  heroImage?: string;
  screenshots: string[];
  externalUrl: string;
  privacyPolicyUrl?: string;
  sourceLabel?: string;
  sourceType?: ExternalSourceType;
  authorizationNote?: string;
  linkHealth?: 'ok' | 'reported' | 'dead';
  versionName: string;
  versionCode: number;
  fileSizeLabel: string;
  minAndroid: string;
  changelog: string;
  sha256?: string;
  tags?: string[];
  permissionsSummary?: string[];
  developerName?: string;
  developerVerified?: boolean;
  status?: AppListing['status'];
  visible?: boolean;
  featured?: boolean;
  trending?: boolean;
  ageRating?: string;
  sizeVerified?: boolean;
  featuredRank?: number | null;
  scheduledPublishAt?: string | null;
  alternativeNames?: string[];
  searchKeywords?: string[];
}

interface StoreContextValue {
  loadingData: boolean;
  loadingAdminData: boolean;
  adminDataLoaded: boolean;
  ensureAdminDataLoaded: (force?: boolean) => Promise<void>;
  users: UserProfile[];
  myDeveloperProfile: DeveloperRecord | null;
  developers: DeveloperRecord[];
  appSubmissions: AppSubmissionRecord[];
  apps: AppListing[];
  appVersions: Record<string, AppVersionRecord[]>;
  reviews: AppReview[];
  wishlists: Record<string, WishlistItem[]>;
  downloadLogs: DownloadLogEntry[];
  allDownloadLogs: DownloadLogEntry[];
  developerApplications: DeveloperApplication[];
  reports: AppReport[];
  auditLogs: AuditLog[];
  notifications: PlatformNotification[];
  dataRequests: DataRequestRecord[];
  hasMoreApps: boolean;
  loadingMoreApps: boolean;
  settings: PlatformSettings;
  featureFlags: FeatureFlags;
  homepageSections: HomepageSectionConfig[];
  appOfTheDay: AppOfTheDayConfig;
  isAppLiveNow: (app: AppListing) => boolean;
  setAppScheduledPublishAdmin: (appId: string, scheduledPublishAt: string | null) => void;
  loadReviewsForApp: (appId: string, force?: boolean) => Promise<void>;
  loadVersionsForApp: (appId: string, force?: boolean) => Promise<void>;
  loadAllReviewsAdmin: (force?: boolean) => Promise<void>;
  loadMoreApps: () => Promise<void>;
  refreshAll: () => Promise<void>;
  seedSampleCatalog: () => Promise<{ ok: boolean; count?: number; error?: string }>;
  savePrivacySettings: (
    next: Omit<UserPrivacySettings, 'updatedAt'>,
  ) => Promise<{ ok: boolean; error?: string }>;
  exportMyAccountData: () => { ok: boolean; json?: string; filename?: string; error?: string };
  requestAccountDeletion: (
    note?: string,
  ) => Promise<{ ok: boolean; deleted?: boolean; ticketCreated?: boolean; message: string }>;
  updateDataRequestStatusAdmin: (
    requestId: string,
    status: DataRequestRecord['status'],
    note?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleWishlist: (app: AppListing) => void;
  isWishlisted: (appId: string) => boolean;
  recordDownloadClick: (app: AppListing) => void;
  submitReview: (appId: string, rating: number, comment: string) => { ok: boolean; error?: string };
  replyToReview: (reviewId: string, replyText: string) => { ok: boolean; error?: string };
  deleteReviewAdmin: (appId: string, userId: string) => void;
  submitReport: (
    app: AppListing,
    type: ReportType,
    details: string,
    evidenceUrl?: string,
  ) => { ok: boolean; error?: string };
  applyForDeveloper: (input: {
    studioName: string;
    officialWebsite: string;
    contactEmail: string;
    reason: string;
  }) => { ok: boolean; error?: string };
  registerDeveloperProfile: (input: DeveloperProfileInput) => Promise<{ ok: boolean; error?: string }>;
  updateDeveloperProfile: (input: DeveloperProfileInput) => Promise<{ ok: boolean; error?: string }>;
  submitNewApp: (input: SubmitAppInput) => Promise<{ ok: boolean; error?: string; app?: AppListing }>;
  editOrResubmitAppDev: (
    appId: string,
    input: SubmitAppInput & { submitForReview: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  updateAppAdmin: (
    appId: string,
    input: UpdateAppAdminInput,
  ) => Promise<{ ok: boolean; error?: string; app?: AppListing }>;
  proposeAppUpdate: (input: ProposeUpdateInput) => Promise<{ ok: boolean; error?: string }>;
  approveAppOrUpdate: (appId: string) => Promise<{ ok: boolean; error?: string }>;
  requestAppChangesAdmin: (appId: string, note: string) => Promise<{ ok: boolean; error?: string }>;
  rejectAppOrUpdate: (appId: string, reason: string) => Promise<{ ok: boolean; error?: string }>;
  setAppStatus: (appId: string, status: AppListing['status'], note?: string) => Promise<{ ok: boolean; error?: string }>;
  archiveAppListing: (appId: string, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  restoreAppListing: (appId: string) => Promise<{ ok: boolean; error?: string }>;
  updateAppSearchMetadataAdmin: (
    appId: string,
    meta: { alternativeNames: string[]; searchKeywords: string[] },
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleFeaturedApp: (appId: string) => void;
  setFeaturedRank: (appId: string, rank: number | null) => void;
  toggleTrendingApp: (appId: string) => void;
  toggleVisibilityApp: (appId: string) => void;
  deleteAppListing: (appId: string) => Promise<{ ok: boolean; error?: string }>;
  reviewDeveloperApplication: (uid: string, decision: 'approved' | 'rejected', note?: string) => void;
  setDeveloperStatus: (uid: string, status: DeveloperStatus) => void;
  suspendDeveloperAdmin: (uid: string, reason: string) => void;
  restoreDeveloperAdmin: (uid: string) => void;
  toggleDeveloperRestrictionAdmin: (uid: string, restricted: boolean, reason?: string) => void;
  setUserRole: (uid: string, role: UserRole) => void;
  deleteUserAdmin: (uid: string) => void;
  resolveReport: (
    reportId: string,
    status: 'resolved' | 'dismissed' | 'investigating',
    note: string,
  ) => void;
  publishNotification: (input: {
    title: string;
    body: string;
    category: PlatformNotification['category'];
    linkPath?: string;
  }) => { ok: boolean; error?: string };
  deleteNotification: (notifId: string) => void;
  updateSettings: (next: PlatformSettings) => Promise<{ ok: boolean; error?: string }>;
}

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
  allowedDownloadDomains: [],
  enforceDownloadAllowlist: false,
  featureFlags: DEFAULT_FEATURE_FLAGS,
  homepageSections: DEFAULT_HOMEPAGE_SECTIONS,
  appOfTheDay: { appId: null, tagline: '' },
};

const GUEST_WISHLIST_KEY = 'maruf_guest_wishlist_v1';

/**
 * Converts structured JSON errors thrown by handleFirestoreError into actionable
 * user-facing messages with safe non-PII context (operation, path, emailVerified).
 */
function formatStoreError(err: unknown, fallback: string, userRole?: string | null): string {
  return formatFirestoreErrorMessage(err, fallback, {
    isSignedIn: Boolean(firebaseAuth.currentUser),
    emailVerified: firebaseAuth.currentUser?.emailVerified ?? null,
    userRole: userRole ?? null,
  });
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, authReady, refreshProfile } = useAuth();

  const [loadingData, setLoadingData] = useState(true);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [adminDataLoaded, setAdminDataLoaded] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [myDeveloperProfile, setMyDeveloperProfile] = useState<DeveloperRecord | null>(null);
  const [developers, setDevelopers] = useState<DeveloperRecord[]>([]);
  const [appSubmissions, setAppSubmissions] = useState<AppSubmissionRecord[]>([]);
  const [apps, setApps] = useState<AppListing[]>([]);
  const [appVersions, setAppVersions] = useState<Record<string, AppVersionRecord[]>>({});
  const [reviews, setReviews] = useState<AppReview[]>([]);
  const [wishlists, setWishlists] = useState<Record<string, WishlistItem[]>>({});
  const [downloadLogs, setDownloadLogs] = useState<DownloadLogEntry[]>([]);
  const [allDownloadLogs, setAllDownloadLogs] = useState<DownloadLogEntry[]>([]);
  const [developerApplications, setDeveloperApplications] = useState<DeveloperApplication[]>([]);
  const [reports, setReports] = useState<AppReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [dataRequests, setDataRequests] = useState<DataRequestRecord[]>([]);
  const [hasMoreApps, setHasMoreApps] = useState(false);
  const [loadingMoreApps, setLoadingMoreApps] = useState(false);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  const userRef = useRef<UserProfile | null>(user);
  userRef.current = user;
  const appsRef = useRef<AppListing[]>(apps);
  appsRef.current = apps;
  const authIdentityKey = computeStoreAuthKey(user);

  const appsCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const loadedReviewsAtRef = useRef<Map<string, number>>(new Map());
  const loadedVersionsAtRef = useRef<Map<string, number>>(new Map());
  const loadedAllReviewsAtRef = useRef<number>(0);
  const lastDownloadClickRef = useRef<Map<string, number>>(new Map());
  const adminLoadedAtRef = useRef<number>(0);
  const adminLoadPromiseRef = useRef<Promise<void> | null>(null);

  const ADMIN_DATA_TTL_MS = 5 * 60 * 1000;

  const ensureAdminDataLoaded = useCallback(async (force = false) => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.role !== 'admin') return;
    if (!force && adminLoadedAtRef.current > 0 && Date.now() - adminLoadedAtRef.current < ADMIN_DATA_TTL_MS) {
      return;
    }
    if (adminLoadPromiseRef.current) {
      return adminLoadPromiseRef.current;
    }

    const promise = (async () => {
      setLoadingAdminData(true);
      try {
        const [allApps, adminData, globalDlLogs, allDataReqs] = await Promise.all([
          firestoreRepo.fetchAllAppsAdmin(),
          firestoreRepo.fetchAdminCollections(),
          firestoreRepo.fetchAllDownloadLogsAdmin().catch(() => []),
          firestoreRepo.fetchAllDataRequestsAdmin().catch(() => []),
        ]);
        setApps(allApps);
        setHasMoreApps(false);
        setUsers(adminData.users);
        setDevelopers(adminData.developers);
        setAppSubmissions(adminData.appSubmissions);
        setDeveloperApplications(adminData.developerApplications);
        setReports(adminData.reports);
        setAuditLogs(adminData.auditLogs);
        setAllDownloadLogs(globalDlLogs);
        setDataRequests(allDataReqs);
        adminLoadedAtRef.current = Date.now();
        setAdminDataLoaded(true);
      } catch {
        // Non-fatal; repository records error telemetry
      } finally {
        setLoadingAdminData(false);
        adminLoadPromiseRef.current = null;
      }
    })();

    adminLoadPromiseRef.current = promise;
    return promise;
  }, []);

  const loadData = useCallback(async (bypassCache = false) => {
    const activeUser = userRef.current;
    setLoadingData(true);
    try {
      const isInitialAdminRoute =
        activeUser?.role === 'admin' &&
        typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/admin');

      const [remoteSettings, pubApps, remoteNotifs] = await Promise.all([
        firestoreRepo.fetchSettings({ bypassCache }),
        isInitialAdminRoute
          ? Promise.resolve<AppListing[]>([])
          : firestoreRepo.fetchPublishedApps({ bypassCache }),
        firestoreRepo.fetchNotifications({ bypassCache }),
      ]);
      if (!isInitialAdminRoute) {
        setHasMoreApps(pubApps.length >= 24);
      }
      appsCursorRef.current = null;
      setSettings(remoteSettings);
      setNotifications(remoteNotifs);

      if (!activeUser) {
        setApps(pubApps);
        setUsers([]);
        setMyDeveloperProfile(null);
        setDevelopers([]);
        setAppSubmissions([]);
        setDeveloperApplications([]);
        setReports([]);
        setAuditLogs([]);
        setDataRequests([]);
        setDownloadLogs([]);
        setAllDownloadLogs([]);
        setAdminDataLoaded(false);
        adminLoadedAtRef.current = 0;
        try {
          const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
          setWishlists({ guest: raw ? (JSON.parse(raw) as WishlistItem[]) : [] });
        } catch {
          setWishlists({ guest: [] });
        }
        return;
      }

      if (activeUser.privacySettings) {
        saveUserPreferences({
          ...loadUserPreferences(),
          profileVisibility: activeUser.privacySettings.profileVisibility,
          personalizedRecommendations: activeUser.privacySettings.personalizedRecommendations,
          saveSearchHistory: activeUser.privacySettings.saveSearchHistory,
          trackRecentlyViewed: activeUser.privacySettings.trackRecentlyViewed,
          notificationsEnabled: activeUser.privacySettings.notificationsEnabled,
          appUpdateNotifications: activeUser.privacySettings.appUpdateNotifications,
          analyticsConsent: activeUser.privacySettings.analyticsConsent,
          dataSharingOptIn: activeUser.privacySettings.dataSharingOptIn,
        });
      }

      const shouldReadDevProfile =
        activeUser.role === 'developer' ||
        activeUser.role === 'admin' ||
        activeUser.developerStatus !== 'none';
      const shouldReadDevApplication =
        activeUser.role === 'user' && activeUser.developerStatus === 'pending';

      const [myWishlist, myLogs, myDevRec, myDevApp] = await Promise.all([
        firestoreRepo.fetchUserWishlist(activeUser.uid).catch(() => []),
        firestoreRepo.fetchUserDownloadLogs(activeUser.uid).catch(() => []),
        shouldReadDevProfile
          ? firestoreRepo.fetchDeveloperProfile(activeUser.uid).catch(() => null)
          : Promise.resolve(null),
        shouldReadDevApplication
          ? firestoreRepo.fetchMyDeveloperApplication(activeUser.uid).catch(() => null)
          : Promise.resolve(null),
      ]);
      setWishlists((prev) => ({ ...prev, [activeUser.uid]: myWishlist }));
      setDownloadLogs(myLogs);
      setMyDeveloperProfile(myDevRec);

      if (activeUser.role === 'admin') {
        if (isInitialAdminRoute) {
          await ensureAdminDataLoaded(bypassCache);
        } else {
          // On storefront routes, keep initial admin footprint identical to lightweight public reads
          // until /admin is actually opened.
          setApps(pubApps);
        }
      } else if (activeUser.role === 'developer') {
        let devAppsFailed = false;
        const [devApps, devSubs, myReqs] = await Promise.all([
          firestoreRepo.fetchDeveloperApps(activeUser.uid).catch(() => {
            devAppsFailed = true;
            return [] as AppListing[];
          }),
          firestoreRepo.fetchDeveloperSubmissions(activeUser.uid).catch(() => []),
          firestoreRepo.fetchMyDataRequests(activeUser.uid).catch(() => []),
        ]);
        setApps((prev) => {
          const merged = new Map<string, AppListing>();
          pubApps.forEach((a) => merged.set(a.id, a));
          if (devAppsFailed) {
            // Preserve previously loaded developer-owned listings on transient read failure
            prev.filter((a) => a.developerId === activeUser.uid).forEach((a) => merged.set(a.id, a));
          } else {
            devApps.forEach((a) => merged.set(a.id, a));
          }
          return Array.from(merged.values());
        });
        setAppSubmissions(devSubs);
        setDevelopers(myDevRec ? [myDevRec] : []);
        setDataRequests(myReqs);
        setAllDownloadLogs([]);
      } else {
        const myReqs = await firestoreRepo.fetchMyDataRequests(activeUser.uid).catch(() => []);
        setApps(pubApps);
        setDevelopers([]);
        setAppSubmissions([]);
        setDeveloperApplications(myDevApp ? [myDevApp] : []);
        setDataRequests(myReqs);
        setAllDownloadLogs([]);
      }
    } catch {
      // Errors are surfaced via handleFirestoreError logs inside storeRepository.
    } finally {
      setLoadingData(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authIdentityKey, ensureAdminDataLoaded]);

  useEffect(() => {
    if (!authReady) return;
    adminLoadedAtRef.current = 0;
    setAdminDataLoaded(false);
    invalidateUserCollectionsCache();
    void loadData();
  }, [authReady, loadData]);

  const DETAIL_TTL_MS = 5 * 60 * 1000;

  const loadReviewsForApp = useCallback(async (appId: string, force = false) => {
    const lastLoaded = loadedReviewsAtRef.current.get(appId) || 0;
    if (!force && Date.now() - lastLoaded < DETAIL_TTL_MS) return;
    const targetApp = appsRef.current.find((a) => a.id === appId);
    const bypassCache = force || (targetApp ? targetApp.status !== 'published' : false);
    try {
      const appReviews = await firestoreRepo.fetchAppReviews(appId, { bypassCache });
      loadedReviewsAtRef.current.set(appId, Date.now());
      setReviews((prev) => [
        ...prev.filter((r) => r.appId !== appId),
        ...appReviews,
      ]);
    } catch {
      // Ignore transient review read failures
    }
  }, []);

  const loadVersionsForApp = useCallback(async (appId: string, force = false) => {
    const lastLoaded = loadedVersionsAtRef.current.get(appId) || 0;
    if (!force && Date.now() - lastLoaded < DETAIL_TTL_MS) return;
    const targetApp = appsRef.current.find((a) => a.id === appId);
    const bypassCache = force || (targetApp ? targetApp.status !== 'published' : false);
    try {
      const history = await firestoreRepo.fetchAppVersions(appId, { bypassCache });
      loadedVersionsAtRef.current.set(appId, Date.now());
      setAppVersions((prev) => ({
        ...prev,
        [appId]: history,
      }));
    } catch {
      // Ignore transient version history read failures
    }
  }, []);

  const loadMoreApps = useCallback(async () => {
    if (loadingMoreApps || !hasMoreApps || (user?.role === 'admin' && adminDataLoaded)) return;
    setLoadingMoreApps(true);
    try {
      const page = await firestoreRepo.fetchPublishedAppsPage(12, appsCursorRef.current);
      appsCursorRef.current = page.lastDoc;
      setHasMoreApps(page.hasMore);
      if (page.items.length > 0) {
        setApps((prev) => {
          const merged = new Map<string, AppListing>();
          prev.forEach((a) => merged.set(a.id, a));
          page.items.forEach((a) => merged.set(a.id, a));
          return Array.from(merged.values());
        });
      }
    } finally {
      setLoadingMoreApps(false);
    }
  }, [adminDataLoaded, hasMoreApps, loadingMoreApps, user?.role]);

  const loadAllReviewsAdmin = useCallback(
    async (force = false) => {
      if (userRef.current?.role !== 'admin') return;
      if (!force && loadedAllReviewsAtRef.current > 0 && Date.now() - loadedAllReviewsAtRef.current < DETAIL_TTL_MS) {
        return;
      }
      try {
        const candidateIds = appsRef.current.slice(0, 12).map((a) => a.id);
        if (candidateIds.length === 0) return;
        const allReviews = await firestoreRepo.fetchAllReviewsAdmin(candidateIds);
        const now = Date.now();
        loadedAllReviewsAtRef.current = now;
        candidateIds.forEach((id) => loadedReviewsAtRef.current.set(id, now));
        setReviews(allReviews);
      } catch {
        // Ignore transient review read failures
      }
    },
    [],
  );

  const refreshAll = useCallback(async () => {
    invalidateAllPublicCaches();
    invalidateUserCollectionsCache();
    loadedReviewsAtRef.current.clear();
    loadedVersionsAtRef.current.clear();
    loadedAllReviewsAtRef.current = 0;
    adminLoadedAtRef.current = 0;
    await loadData(true);
    if (
      userRef.current?.role === 'admin' &&
      (typeof window === 'undefined' || !window.location.pathname.startsWith('/admin'))
    ) {
      await ensureAdminDataLoaded(true);
    }
  }, [ensureAdminDataLoaded, loadData]);

  const makeAudit = useCallback(
    (
      action: string,
      targetType: AuditLog['targetType'],
      targetId: string,
      summary: string,
      options?: {
        result?: AuditLog['result'];
        metadata?: Record<string, string | number | boolean | null | undefined>;
      },
    ): AuditLog => {
      const cleanMeta = sanitizeAuditMetadata(options?.metadata);
      const safeSummary = summary.trim().slice(0, 400);
      return {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        actorId: (user?.uid || 'system').slice(0, 128),
        actorName: (user?.displayName || 'System').trim().slice(0, 80) || 'System',
        action: action.trim().slice(0, 80) || 'system.event',
        targetType,
        targetId: (targetId || 'unknown').trim().slice(0, 128) || 'unknown',
        summary: safeSummary.length >= 2 ? safeSummary : 'Audit event recorded.',
        result: options?.result || 'success',
        ...(cleanMeta ? { metadata: cleanMeta } : {}),
        createdAt: new Date().toISOString(),
      };
    },
    [user],
  );

  const isWishlisted = useCallback(
    (appId: string) => {
      const key = user?.uid || 'guest';
      return (wishlists[key] || []).some((item) => item.appId === appId);
    },
    [wishlists, user],
  );

  const toggleWishlist = useCallback(
    (app: AppListing) => {
      const key = user?.uid || 'guest';
      const currentList = wishlists[key] || [];
      const exists = currentList.some((item) => item.appId === app.id);
      const nextItem: WishlistItem = {
        appId: app.id,
        slug: (app.slug || app.id).slice(0, 80),
        name: (app.name || 'App').slice(0, 80),
        developerName: (app.developerName || 'Publisher').slice(0, 100),
        categorySlug: (app.categorySlug || 'tools').slice(0, 40),
        iconGlyph: (app.iconGlyph || 'layers').slice(0, 40),
        heroImage: app.heroImage,
        addedAt: new Date().toISOString(),
      };
      const nextList = exists
        ? currentList.filter((item) => item.appId !== app.id)
        : [nextItem, ...currentList];

      setWishlists((prev) => ({ ...prev, [key]: nextList }));

      if (user) {
        if (exists) {
          void firestoreRepo.removeWishlistItem(user.uid, app.id);
        } else {
          void firestoreRepo.saveWishlistItem(user.uid, nextItem);
        }
      } else {
        try {
          localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(nextList));
        } catch {
          // ignore storage quota errors
        }
      }
    },
    [user, wishlists],
  );

  const recordDownloadClick = useCallback(
    (app: AppListing) => {
      // 30-second per-app cooldown across sessionStorage + memory to prevent duplicate counter/log writes.
      const nowMs = Date.now();
      if (
        !consumeCooldown(`maruf_dl_cd_${app.id}`, 30_000, {
          nowMs,
          storage: 'session',
          memoryMap: lastDownloadClickRef.current,
        })
      ) {
        return;
      }

      const entry: DownloadLogEntry = {
        id: `dl-${nowMs}-${Math.floor(Math.random() * 1000)}`,
        appId: app.id,
        appName: app.name,
        appSlug: app.slug,
        versionName: app.currentVersion.versionName,
        hostDomain: app.externalDownload.hostDomain,
        userId: user?.uid || null,
        createdAt: new Date(nowMs).toISOString(),
      };
      setApps((prev) =>
        prev.map((a) => (a.id === app.id ? { ...a, clickCount: a.clickCount + 1 } : a)),
      );
      setDownloadLogs((prev) => [entry, ...prev].slice(0, 100));
      if (user?.role === 'admin') {
        setAllDownloadLogs((prev) => [entry, ...prev].slice(0, 500));
      }
      void firestoreRepo.recordDownloadClickBatch(app.id, entry).catch(() => {});
    },
    [user],
  );

  const submitReview = useCallback(
    (appId: string, rating: number, comment: string) => {
      if (!user) return { ok: false, error: 'Sign in to submit a rating and review.' };
      if (!user.emailVerified) return { ok: false, error: 'Verify your email before posting a review.' };
      const cleanComment = comment.trim();
      if (rating < 1 || rating > 5) return { ok: false, error: 'Choose a rating from 1 to 5 stars.' };
      if (cleanComment.length < 4) return { ok: false, error: 'Write at least a short review.' };
      if (cleanComment.length > 600) return { ok: false, error: 'Review must be under 600 characters.' };

      const now = new Date().toISOString();
      const intRating = Math.min(5, Math.max(1, Math.round(rating)));
      const safeUserName = (user.displayName || 'Member').trim().slice(0, 80) || 'Member';
      const existing = reviews.find((r) => r.appId === appId && r.userId === user.uid);
      const reviewObj: AppReview = existing
        ? { ...existing, userName: safeUserName, rating: intRating, comment: cleanComment, updatedAt: now }
        : {
            id: `rev-${appId}-${user.uid}`.slice(0, 160),
            appId,
            userId: user.uid,
            userName: safeUserName,
            rating: intRating,
            comment: cleanComment,
            createdAt: now,
            updatedAt: now,
          };

      const nextReviews = existing
        ? reviews.map((r) => (r.id === existing.id ? reviewObj : r))
        : [reviewObj, ...reviews];
      const appReviews = nextReviews.filter((r) => r.appId === appId);
      const avgRating = computeAverageRating(appReviews.map((r) => r.rating));

      setReviews(nextReviews);
      setApps((prev) =>
        prev.map((a) =>
          a.id === appId ? { ...a, avgRating, ratingCount: appReviews.length } : a,
        ),
      );
      void firestoreRepo
        .saveReview(reviewObj)
        .then(() => firestoreRepo.updateAppFields(appId, { avgRating, ratingCount: appReviews.length }))
        .catch(() => {});
      return { ok: true };
    },
    [reviews, user],
  );

  const replyToReview = useCallback(
    (reviewId: string, replyText: string) => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const clean = replyText.trim();
      if (clean.length < 2) return { ok: false, error: 'Reply cannot be empty.' };
      const target = reviews.find((r) => r.id === reviewId);
      if (!target) return { ok: false, error: 'Review not found.' };
      const targetApp = apps.find((a) => a.id === target.appId);
      if (user.role !== 'admin' && targetApp?.developerId !== user.uid) {
        return { ok: false, error: 'Only the app developer or an administrator can reply to this review.' };
      }
      const updated: AppReview = {
        ...target,
        developerReply: { text: clean.slice(0, 600), repliedAt: new Date().toISOString() },
        updatedAt: new Date().toISOString(),
      };
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? updated : r)));
      void firestoreRepo.saveReview(updated).catch(() => {});
      return { ok: true };
    },
    [apps, reviews, user],
  );

  const deleteReviewAdmin = useCallback(
    (appId: string, userId: string) => {
      if (user?.role !== 'admin') return;
      const target = reviews.find((r) => r.appId === appId && r.userId === userId);
      const nextReviews = reviews.filter((r) => !(r.appId === appId && r.userId === userId));
      const appReviews = nextReviews.filter((r) => r.appId === appId);
      const avgRating = computeAverageRating(appReviews.map((r) => r.rating));

      setReviews(nextReviews);
      setApps((prev) =>
        prev.map((a) =>
          a.id === appId ? { ...a, avgRating, ratingCount: appReviews.length } : a,
        ),
      );
      const log = makeAudit(
        'review.deleted',
        'app',
        appId,
        `Removed review by ${target?.userName || userId} on ${appId}.`,
      );
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.deleteReview(appId, userId).catch(() => {});
      void firestoreRepo
        .updateAppFields(appId, { avgRating, ratingCount: appReviews.length })
        .catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [makeAudit, reviews, user],
  );

  const submitReport = useCallback(
    (app: AppListing, type: ReportType, details: string, evidenceUrl?: string) => {
      const cleanDetails = details.trim();
      if (cleanDetails.length < 8) {
        return { ok: false, error: 'Provide at least 8 characters describing the issue.' };
      }
      if (evidenceUrl && evidenceUrl.trim()) {
        const urlCheck = validateExternalUrl(evidenceUrl, settings.blockedDomains);
        if (!urlCheck.valid) return { ok: false, error: `Evidence URL: ${urlCheck.error}` };
      }
      const report: AppReport = {
        id: `rep-${Date.now()}`,
        appId: app.id,
        appName: (app.name || 'App').slice(0, 80),
        appSlug: (app.slug || app.id).slice(0, 80),
        reporterId: (user?.uid || 'guest').slice(0, 128),
        reporterName: (user?.displayName || 'Guest Visitor').trim().slice(0, 80) || 'Guest Visitor',
        type,
        details: cleanDetails.slice(0, 1000),
        evidenceUrl: evidenceUrl?.trim() || undefined,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      setReports((prev) => [report, ...prev]);
      void firestoreRepo.saveReport(report).catch(() => {});
      return { ok: true };
    },
    [settings.blockedDomains, user],
  );

  const validateDeveloperProfileInput = useCallback(
    (input: DeveloperProfileInput): { ok: true; clean: DeveloperProfileInput } | { ok: false; error: string } => {
      const displayName = input.displayName.trim();
      const shortBio = input.shortBio.trim();
      const fullDescription = input.fullDescription.trim();
      const email = input.email.trim();
      const country = input.country.trim();
      const contactInfo = input.contactInfo.trim();

      if (displayName.length < 2 || displayName.length > 100) {
        return { ok: false, error: 'Developer display name must be 2–100 characters.' };
      }
      if (shortBio.length < 5 || shortBio.length > 200) {
        return { ok: false, error: 'Short bio must be 5–200 characters.' };
      }
      if (fullDescription.length < 10 || fullDescription.length > 3000) {
        return { ok: false, error: 'Full description must be 10–3,000 characters.' };
      }
      if (!email.includes('@') || email.length > 160) {
        return { ok: false, error: 'Enter a valid developer email address.' };
      }
      if (country.length < 2 || country.length > 80) {
        return { ok: false, error: 'Country / region is required (2–80 characters).' };
      }
      if (contactInfo.length < 3 || contactInfo.length > 300) {
        return { ok: false, error: 'Contact information is required (3–300 characters).' };
      }

      let profilePictureUrl: string | undefined;
      if (input.profilePictureUrl?.trim()) {
        const res = validateImageUrl(input.profilePictureUrl.trim(), settings.blockedDomains, 'Profile picture');
        if (!res.valid || !res.normalizedUrl) return { ok: false, error: res.error || 'Invalid profile picture URL.' };
        profilePictureUrl = res.normalizedUrl;
      }

      let bannerImageUrl: string | undefined;
      if (input.bannerImageUrl?.trim()) {
        const res = validateImageUrl(input.bannerImageUrl.trim(), settings.blockedDomains, 'Banner image');
        if (!res.valid || !res.normalizedUrl) return { ok: false, error: res.error || 'Invalid banner image URL.' };
        bannerImageUrl = res.normalizedUrl;
      }

      let websiteUrl: string | undefined;
      if (input.websiteUrl?.trim()) {
        const res = validateExternalUrl(input.websiteUrl.trim(), settings.blockedDomains);
        if (!res.valid || !res.normalizedUrl) return { ok: false, error: `Website URL: ${res.error}` };
        websiteUrl = res.normalizedUrl;
      }

      const cleanSocials: DeveloperSocialLinks = {};
      if (input.socialLinks) {
        const keys: Array<keyof DeveloperSocialLinks> = ['github', 'twitter', 'youtube', 'instagram', 'linkedin'];
        for (const k of keys) {
          const val = input.socialLinks[k]?.trim();
          if (val) {
            const res = validateExternalUrl(val, settings.blockedDomains);
            if (!res.valid || !res.normalizedUrl) {
              return { ok: false, error: `${k} link: ${res.error}` };
            }
            cleanSocials[k] = res.normalizedUrl;
          }
        }
      }

      return {
        ok: true,
        clean: {
          displayName,
          profilePictureUrl,
          bannerImageUrl,
          shortBio,
          fullDescription,
          email,
          websiteUrl,
          socialLinks: Object.keys(cleanSocials).length > 0 ? cleanSocials : undefined,
          developerType: input.developerType === 'organization' ? 'organization' : 'individual',
          country,
          contactInfo,
        },
      };
    },
    [settings.blockedDomains],
  );

  const registerDeveloperProfile = useCallback(
    async (input: DeveloperProfileInput): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in first to create a Developer account.' };
      const fbUser = firebaseAuth.currentUser;
      if (fbUser && !fbUser.emailVerified) {
        await fbUser.reload().catch(() => {});
      }
      const isVerified = fbUser ? fbUser.emailVerified : Boolean(user.emailVerified);
      if (!isVerified) {
        return {
          ok: false,
          error:
            'Verify your email address first before activating a Developer account. Click the verification link in your inbox, then tap Refresh Verification Status.',
        };
      }
      if (fbUser && !user.emailVerified) {
        await fbUser.getIdToken(true).catch(() => {});
      }

      const existingDev =
        myDeveloperProfile ?? (await firestoreRepo.fetchDeveloperProfile(user.uid));
      if (user.developerStatus === 'suspended' || existingDev?.status === 'suspended') {
        return { ok: false, error: 'Your developer account is currently suspended by administrators.' };
      }
      const checked = validateDeveloperProfileInput(input);
      if (!checked.ok) return { ok: false, error: checked.error };

      const now = new Date().toISOString();
      const record: DeveloperRecord = {
        uid: user.uid,
        ...checked.clean,
        status: existingDev?.status || 'active',
        submissionRestricted: existingDev ? Boolean(existingDev.submissionRestricted) : false,
        ...(existingDev?.restrictionReason ? { restrictionReason: existingDev.restrictionReason } : {}),
        createdAt: existingDev?.createdAt || now,
        updatedAt: now,
      };
      const updatedUser: UserProfile = {
        ...user,
        emailVerified: isVerified,
        role: user.role === 'admin' ? 'admin' : 'developer',
        developerStatus: 'approved',
        developerProfile: {
          studioName: record.displayName,
          officialWebsite: record.websiteUrl || '',
          bio: record.shortBio,
          contactEmail: record.email,
          verifiedAt: now,
        },
        updatedAt: now,
      };

      try {
        await firestoreRepo.saveDeveloperProfile(record);
        await firestoreRepo.saveUser(updatedUser);
        setMyDeveloperProfile(record);
        setDevelopers((prev) => [record, ...prev.filter((d) => d.uid !== record.uid)]);
        refreshProfile(updatedUser);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Unable to complete developer registration.', user.role),
        };
      }
    },
    [myDeveloperProfile, refreshProfile, user, validateDeveloperProfileInput],
  );

  const updateDeveloperProfile = useCallback(
    async (input: DeveloperProfileInput): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const existingDev =
        myDeveloperProfile ?? (await firestoreRepo.fetchDeveloperProfile(user.uid));
      if (user.developerStatus === 'suspended' || existingDev?.status === 'suspended') {
        return { ok: false, error: 'Suspended developer accounts cannot edit their profile.' };
      }
      const checked = validateDeveloperProfileInput(input);
      if (!checked.ok) return { ok: false, error: checked.error };

      const now = new Date().toISOString();
      const record: DeveloperRecord = {
        uid: user.uid,
        ...checked.clean,
        status: existingDev?.status || 'active',
        submissionRestricted: Boolean(existingDev?.submissionRestricted),
        ...(existingDev?.restrictionReason ? { restrictionReason: existingDev.restrictionReason } : {}),
        createdAt: existingDev?.createdAt || now,
        updatedAt: now,
      };
      const updatedUser: UserProfile = {
        ...user,
        developerProfile: {
          studioName: record.displayName,
          officialWebsite: record.websiteUrl || '',
          bio: record.shortBio,
          contactEmail: record.email,
          verifiedAt: user.developerProfile?.verifiedAt || now,
        },
        updatedAt: now,
      };

      try {
        await firestoreRepo.saveDeveloperProfile(record);
        await firestoreRepo.saveUser(updatedUser);
        setMyDeveloperProfile(record);
        setDevelopers((prev) => [record, ...prev.filter((d) => d.uid !== record.uid)]);
        refreshProfile(updatedUser);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Unable to save developer profile.', user.role),
        };
      }
    },
    [myDeveloperProfile, refreshProfile, user, validateDeveloperProfileInput],
  );

  const submitNewApp = useCallback(
    async (input: SubmitAppInput): Promise<{ ok: boolean; error?: string; app?: AppListing }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const canSubmit =
        user.role === 'admin' || (user.role === 'developer' && user.developerStatus === 'approved');
      if (!canSubmit) {
        return { ok: false, error: 'Create your Developer Profile first to submit applications.' };
      }
      if (user.role !== 'admin') {
        if (myDeveloperProfile?.status === 'suspended' || user.developerStatus === 'suspended') {
          return { ok: false, error: 'Your developer account is suspended and cannot submit apps.' };
        }
        if (myDeveloperProfile?.submissionRestricted) {
          return {
            ok: false,
            error:
              myDeveloperProfile.restrictionReason ||
              'Your app submission privileges are temporarily restricted by an administrator.',
          };
        }
      }
      if (!settings.submissionsOpen && user.role !== 'admin') {
        return { ok: false, error: 'New submissions are temporarily paused by the administrator.' };
      }
      if (input.name.trim().length < 2) return { ok: false, error: 'App name must be at least 2 characters.' };
      if (input.name.trim().length > 80) return { ok: false, error: 'App name must be 80 characters or fewer.' };
      const pkgCheck = validatePackageName(input.packageName);
      if (!pkgCheck.valid) return { ok: false, error: pkgCheck.error };
      if (input.packageName.trim().length > 140) {
        return { ok: false, error: 'Package name must be 140 characters or fewer.' };
      }
      if (apps.some((a) => a.packageName.toLowerCase() === input.packageName.trim().toLowerCase())) {
        return { ok: false, error: 'An app with this package name already exists in the catalog.' };
      }
      if (input.shortDescription.trim().length < 10) {
        return { ok: false, error: 'Add a short summary (at least 10 characters).' };
      }
      if (input.fullDescription.trim().length > 3000) {
        return { ok: false, error: 'Full description must be 3,000 characters or fewer.' };
      }
      if (input.versionName.trim().length > 40) {
        return { ok: false, error: 'Version name must be 40 characters or fewer.' };
      }
      if (input.changelog.trim().length > 1200) {
        return { ok: false, error: 'Changelog must be 1,200 characters or fewer.' };
      }
      const urlCheck = validateUniversalDownloadUrl(
        input.externalUrl,
        settings.blockedDomains,
        settings.allowedDownloadDomains,
        settings.enforceDownloadAllowlist,
      );
      if (!urlCheck.valid || !urlCheck.normalizedUrl || !urlCheck.hostDomain) {
        return { ok: false, error: urlCheck.error };
      }

      let cleanPrivacyPolicyUrl: string | undefined;
      if (input.privacyPolicyUrl?.trim()) {
        const privacyCheck = validateExternalUrl(input.privacyPolicyUrl.trim(), settings.blockedDomains);
        if (!privacyCheck.valid || !privacyCheck.normalizedUrl) {
          return { ok: false, error: `Privacy Policy URL: ${privacyCheck.error}` };
        }
        cleanPrivacyPolicyUrl = privacyCheck.normalizedUrl;
      }

      const shaCheck = validateSha256(input.sha256 || '');
      if (!shaCheck.valid) return { ok: false, error: shaCheck.error };
      const resolvedAuthNote = (
        (input.authorizationNote || '').trim().length >= 8
          ? (input.authorizationNote || '').trim()
          : urlCheck.detected?.defaultAuthorizationNote ||
            'Direct HTTPS download link provided by the app publisher.'
      ).slice(0, 500);
      const parsedVersionCode = Number.isFinite(input.versionCode) ? Math.floor(input.versionCode) : 0;
      if (input.versionName.trim().length < 1 || parsedVersionCode < 1) {
        return { ok: false, error: 'Provide a valid version name and positive version code.' };
      }

      let cleanIconUrl: string | undefined;
      if (input.iconUrl?.trim()) {
        const iconCheck = validateImageUrl(input.iconUrl.trim(), settings.blockedDomains, 'App icon');
        if (!iconCheck.valid || !iconCheck.normalizedUrl) {
          return { ok: false, error: iconCheck.error };
        }
        cleanIconUrl = iconCheck.normalizedUrl;
      }

      let cleanHeroImage: string | undefined;
      if (input.heroImage?.trim()) {
        const heroCheck = validateImageUrl(input.heroImage.trim(), settings.blockedDomains, 'Feature banner');
        if (!heroCheck.valid || !heroCheck.normalizedUrl) {
          return { ok: false, error: heroCheck.error };
        }
        cleanHeroImage = heroCheck.normalizedUrl;
      }

      const rawScreenshots = input.screenshots.map((s) => s.trim()).filter(Boolean).slice(0, 8);
      const cleanScreenshots: string[] = [];
      for (let i = 0; i < rawScreenshots.length; i += 1) {
        const scCheck = validateImageUrl(rawScreenshots[i], settings.blockedDomains, `Screenshot #${i + 1}`);
        if (!scCheck.valid || !scCheck.normalizedUrl) {
          return { ok: false, error: scCheck.error };
        }
        cleanScreenshots.push(scCheck.normalizedUrl);
      }

      const now = new Date().toISOString();
      const baseSlug = slugify(input.name) || 'app';
      const slug = apps.some((a) => a.slug === baseSlug)
        ? `${baseSlug}-${Date.now().toString(36).slice(-4)}-${Math.random().toString(36).slice(2, 5)}`
        : baseSlug;

      const isDraft = Boolean(input.saveAsDraft);
      const nextStatus: AppListing['status'] = isDraft
        ? 'draft'
        : user.role === 'admin'
          ? 'published'
          : 'pending_review';
      const rawDevName = (
        myDeveloperProfile?.displayName ||
        user.developerProfile?.studioName ||
        user.displayName ||
        'Publisher'
      ).trim();
      const devDisplayName = (rawDevName.length >= 2 ? rawDevName : `${rawDevName} Publisher`).slice(0, 100);
      const rawIconGlyph = (input.iconGlyph || 'layers').trim();
      const safeIconGlyph = (rawIconGlyph.length >= 2 ? rawIconGlyph : 'layers').slice(0, 40);
      const uniqueAppId = `app-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const baseApp: AppListing = {
        id: uniqueAppId,
        slug,
        packageName: input.packageName.trim().slice(0, 140),
        name: input.name.trim().slice(0, 80),
        shortDescription: input.shortDescription.trim().slice(0, 160),
        fullDescription: (input.fullDescription.trim() || input.shortDescription.trim()).slice(0, 3000),
        categorySlug: input.categorySlug.trim().slice(0, 40),
        appType: input.appType === 'game' ? 'game' : 'app',
        tags: input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 6),
        iconGlyph: safeIconGlyph,
        iconUrl: cleanIconUrl,
        heroImage: cleanHeroImage,
        screenshots: cleanScreenshots,
        developerId: user.uid,
        developerName: devDisplayName,
        developerVerified: user.developerStatus === 'approved' || user.role === 'admin',
        currentVersion: {
          versionName: input.versionName.trim().slice(0, 40),
          versionCode: parsedVersionCode,
          releasedAt: now,
          fileSizeLabel: (input.fileSizeLabel.trim() || 'Varies').slice(0, 40),
          minAndroid: (input.minAndroid.trim() || 'Android 8+').slice(0, 40),
          changelog: (input.changelog.trim() || 'Initial catalog listing.').slice(0, 1200),
          sha256: input.sha256?.trim() || undefined,
        },
        externalDownload: {
          url: urlCheck.normalizedUrl,
          hostDomain: urlCheck.hostDomain.slice(0, 200),
          sourceLabel: (
            input.sourceLabel?.trim() ||
            urlCheck.detected?.sourceLabel ||
            urlCheck.hostDomain
          ).slice(0, 120),
          sourceType: input.sourceType || urlCheck.detected?.sourceType || 'official_site',
          authorizationNote: resolvedAuthNote,
          linkHealth: 'ok',
          lastVerifiedAt: now,
        },
        privacyPolicyUrl: cleanPrivacyPolicyUrl,
        permissionsSummary:
          input.permissionsSummary.filter((p) => p.trim()).length > 0
            ? input.permissionsSummary.map((p) => p.trim()).filter(Boolean).slice(0, 20)
            : ['See publisher page for permissions'],
        ageRating: input.ageRating?.trim().slice(0, 20) || undefined,
        sizeVerified: Boolean(input.sizeVerified),
        alternativeNames:
          input.alternativeNames && input.alternativeNames.length > 0
            ? Array.from(new Set(input.alternativeNames.map((s) => s.trim().slice(0, 80)).filter(Boolean))).slice(0, 20)
            : undefined,
        searchKeywords:
          input.searchKeywords && input.searchKeywords.length > 0
            ? Array.from(new Set(input.searchKeywords.map((s) => s.trim().slice(0, 50)).filter(Boolean))).slice(0, 30)
            : undefined,
        visible: true,
        status: nextStatus,
        featured: false,
        trending: false,
        featuredRank: null,
        avgRating: 0,
        ratingCount: 0,
        clickCount: 0,
        createdAt: now,
        updatedAt: now,
        publishedAt: nextStatus === 'published' ? now : null,
      };

      const newApp: AppListing = {
        ...baseApp,
        searchTokens: computeSearchTokens(baseApp, settings.searchConfig),
      };

      const submission: AppSubmissionRecord = {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        appId: newApp.id,
        appName: newApp.name,
        packageName: newApp.packageName,
        developerId: user.uid,
        developerName: devDisplayName,
        submissionType: 'initial',
        versionName: newApp.currentVersion.versionName,
        versionCode: newApp.currentVersion.versionCode,
        externalUrl: newApp.externalDownload.url,
        status: isDraft ? 'draft' : nextStatus === 'published' ? 'approved' : 'pending_review',
        submittedAt: now,
        ...(nextStatus === 'published'
          ? { reviewedBy: (user.displayName || 'Admin').trim().slice(0, 120) || 'Admin', reviewedAt: now }
          : {}),
      };

      // Persist sequentially: saveApp MUST succeed before saveAppSubmission (rules check exists(/apps/{appId}))
      try {
        await firestoreRepo.saveApp(newApp);
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(
            err,
            'Could not save app to database. Verify your connection and email verification status.',
            user.role,
          ),
        };
      }

      setApps((prev) => [newApp, ...prev.filter((a) => a.id !== newApp.id)]);

      // Submission history record follows app creation sequentially; never delete the app if this secondary log warns
      try {
        await firestoreRepo.saveAppSubmission(submission);
        setAppSubmissions((prev) => [submission, ...prev]);
      } catch {
        // Primary app document is safely persisted; submission log warning ignored so app stays intact
      }

      if (nextStatus === 'published') {
        const log = makeAudit(
          'app.published_direct',
          'app',
          newApp.id,
          `${user.displayName} published ${newApp.name} (${urlCheck.hostDomain}).`,
        );
        try {
          await firestoreRepo.addAuditLog(log);
          setAuditLogs((prev) => [log, ...prev]);
        } catch {
          // Audit log write failure does not roll back saved app
        }
      }
      return { ok: true, app: newApp };
    },
    [
      apps,
      makeAudit,
      myDeveloperProfile,
      settings.allowedDownloadDomains,
      settings.blockedDomains,
      settings.enforceDownloadAllowlist,
      settings.searchConfig,
      settings.submissionsOpen,
      user,
    ],
  );

  const editOrResubmitAppDev = useCallback(
    async (
      appId: string,
      input: SubmitAppInput & { submitForReview: boolean },
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      if (user.role !== 'admin' && target.developerId !== user.uid) {
        return { ok: false, error: 'You can only edit your own submissions.' };
      }
      if (user.role !== 'admin') {
        if (myDeveloperProfile?.status === 'suspended' || user.developerStatus === 'suspended') {
          return { ok: false, error: 'Suspended developer accounts cannot resubmit applications.' };
        }
        if (myDeveloperProfile?.submissionRestricted) {
          return { ok: false, error: 'Your app submission access is currently restricted by admin.' };
        }
      }
      if (input.name.trim().length < 2) return { ok: false, error: 'App name must be at least 2 characters.' };
      if (input.name.trim().length > 80) return { ok: false, error: 'App name must be 80 characters or fewer.' };
      const pkgCheck = validatePackageName(input.packageName);
      if (!pkgCheck.valid) return { ok: false, error: pkgCheck.error };
      if (input.packageName.trim().length > 140) {
        return { ok: false, error: 'Package name must be 140 characters or fewer.' };
      }
      if (
        apps.some(
          (a) =>
            a.id !== appId && a.packageName.toLowerCase() === input.packageName.trim().toLowerCase(),
        )
      ) {
        return { ok: false, error: 'Another app in the catalog already uses this package name.' };
      }
      if (input.shortDescription.trim().length < 10) {
        return { ok: false, error: 'Short description must be at least 10 characters.' };
      }
      if (input.fullDescription.trim().length > 3000) {
        return { ok: false, error: 'Full description must be 3,000 characters or fewer.' };
      }
      if (input.versionName.trim().length > 40) {
        return { ok: false, error: 'Version name must be 40 characters or fewer.' };
      }
      if (input.changelog.trim().length > 1200) {
        return { ok: false, error: 'Changelog must be 1,200 characters or fewer.' };
      }
      const urlCheck = validateUniversalDownloadUrl(
        input.externalUrl,
        settings.blockedDomains,
        settings.allowedDownloadDomains,
        settings.enforceDownloadAllowlist,
      );
      if (!urlCheck.valid || !urlCheck.normalizedUrl || !urlCheck.hostDomain) {
        return { ok: false, error: urlCheck.error };
      }
      let cleanPrivacyPolicyUrl: string | undefined;
      if (input.privacyPolicyUrl?.trim()) {
        const privacyCheck = validateExternalUrl(input.privacyPolicyUrl.trim(), settings.blockedDomains);
        if (!privacyCheck.valid || !privacyCheck.normalizedUrl) {
          return { ok: false, error: `Privacy Policy URL: ${privacyCheck.error}` };
        }
        cleanPrivacyPolicyUrl = privacyCheck.normalizedUrl;
      }
      const shaCheck = validateSha256(input.sha256 || '');
      if (!shaCheck.valid) return { ok: false, error: shaCheck.error };
      const resolvedAuthNote =
        (input.authorizationNote || '').trim().length >= 8
          ? (input.authorizationNote || '').trim()
          : target.externalDownload.authorizationNote ||
            urlCheck.detected?.defaultAuthorizationNote ||
            'Direct HTTPS download link provided by the app publisher.';

      let cleanIconUrl: string | undefined;
      if (input.iconUrl?.trim()) {
        const iconCheck = validateImageUrl(input.iconUrl.trim(), settings.blockedDomains, 'App icon');
        if (!iconCheck.valid || !iconCheck.normalizedUrl) return { ok: false, error: iconCheck.error };
        cleanIconUrl = iconCheck.normalizedUrl;
      }
      let cleanHeroImage: string | undefined;
      if (input.heroImage?.trim()) {
        const heroCheck = validateImageUrl(input.heroImage.trim(), settings.blockedDomains, 'Feature banner');
        if (!heroCheck.valid || !heroCheck.normalizedUrl) return { ok: false, error: heroCheck.error };
        cleanHeroImage = heroCheck.normalizedUrl;
      }
      const rawScreenshots = input.screenshots.map((s) => s.trim()).filter(Boolean).slice(0, 8);
      const cleanScreenshots: string[] = [];
      for (let i = 0; i < rawScreenshots.length; i += 1) {
        const scCheck = validateImageUrl(rawScreenshots[i], settings.blockedDomains, `Screenshot #${i + 1}`);
        if (!scCheck.valid || !scCheck.normalizedUrl) return { ok: false, error: scCheck.error };
        cleanScreenshots.push(scCheck.normalizedUrl);
      }

      const now = new Date().toISOString();
      const isAlreadyPublished = target.status === 'published';
      const nextStatus: AppListing['status'] = isAlreadyPublished
        ? (user.role === 'admin' ? (input.submitForReview ? 'published' : 'draft') : 'published')
        : (input.submitForReview ? (user.role === 'admin' ? 'published' : 'pending_review') : 'draft');

      const rawEditDevName = (
        myDeveloperProfile?.displayName ||
        user.developerProfile?.studioName ||
        target.developerName ||
        'Publisher'
      ).trim();
      const devDisplayName = (rawEditDevName.length >= 2 ? rawEditDevName : `${rawEditDevName} Publisher`).slice(0, 100);
      const editVersionCode = Number.isFinite(input.versionCode)
        ? Math.max(1, Math.floor(input.versionCode))
        : Math.max(1, target.currentVersion.versionCode);
      const safeEditGlyph = (input.iconGlyph || target.iconGlyph || 'layers').trim().slice(0, 40);

      // If developer is updating a published app and is NOT an admin, stage ALL edits into pendingChanges for review
      if (isAlreadyPublished && user.role !== 'admin') {
        const cleanTags = input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 10);
        const cleanPermissions =
          input.permissionsSummary.filter((p) => p.trim()).length > 0
            ? input.permissionsSummary.map((p) => p.trim()).filter(Boolean).slice(0, 20)
            : target.permissionsSummary.slice(0, 20);
        const pendingChanges = sanitizePendingChangesForFirestore(
          {
            name: input.name.trim().slice(0, 80),
            packageName: input.packageName.trim().slice(0, 140),
            appType: input.appType || target.appType,
            categorySlug: input.categorySlug.trim().slice(0, 40),
            iconGlyph: safeEditGlyph.length >= 2 ? safeEditGlyph : 'layers',
            tags: cleanTags,
            permissionsSummary: cleanPermissions,
            minAndroid: (input.minAndroid.trim() || target.currentVersion.minAndroid || 'Android 8+').slice(0, 40),
            ...(input.ageRating?.trim() ? { ageRating: input.ageRating.trim().slice(0, 20) } : {}),
            sizeVerified: Boolean(input.sizeVerified),
            authorizationNote: resolvedAuthNote.slice(0, 500),
            ...(input.alternativeNames && input.alternativeNames.length > 0
              ? {
                  alternativeNames: Array.from(
                    new Set(input.alternativeNames.map((s) => s.trim().slice(0, 80)).filter(Boolean)),
                  ).slice(0, 20),
                }
              : {}),
            ...(input.searchKeywords && input.searchKeywords.length > 0
              ? {
                  searchKeywords: Array.from(
                    new Set(input.searchKeywords.map((s) => s.trim().slice(0, 50)).filter(Boolean)),
                  ).slice(0, 30),
                }
              : {}),
            externalDownloadUrl: urlCheck.normalizedUrl,
            hostDomain: urlCheck.hostDomain.slice(0, 200),
            sourceLabel: (
              input.sourceLabel?.trim() ||
              urlCheck.detected?.sourceLabel ||
              urlCheck.hostDomain
            ).slice(0, 120),
            sourceType:
              input.sourceType ||
              urlCheck.detected?.sourceType ||
              target.externalDownload.sourceType ||
              'official_site',
            ...(cleanPrivacyPolicyUrl ? { privacyPolicyUrl: cleanPrivacyPolicyUrl } : {}),
            ...(cleanIconUrl ? { iconUrl: cleanIconUrl } : {}),
            ...(cleanHeroImage ? { heroImage: cleanHeroImage } : {}),
            ...(cleanScreenshots.length > 0 ? { screenshots: cleanScreenshots } : {}),
            shortDescription: input.shortDescription.trim().slice(0, 160),
            fullDescription: (input.fullDescription.trim() || input.shortDescription.trim()).slice(0, 3000),
            versionName: input.versionName.trim().slice(0, 40),
            versionCode: editVersionCode,
            fileSizeLabel: (input.fileSizeLabel.trim() || 'Varies').slice(0, 40),
            changelog: input.changelog.trim().slice(0, 1200),
            ...(input.sha256?.trim().length === 64
              ? { sha256: input.sha256.trim().toLowerCase() }
              : {}),
            submittedAt: now,
          },
          now,
        );

        try {
          await firestoreRepo.updateAppFields(appId, {
            pendingChanges: pendingChanges ?? null,
            updatedAt: now,
          });
        } catch (err) {
          return {
            ok: false,
            error: formatStoreError(err, 'Failed to save proposed updates to database.', user.role),
          };
        }

        setApps((prev) =>
          prev.map((a) => (a.id === appId ? { ...a, pendingChanges: pendingChanges ?? null, updatedAt: now } : a)),
        );

        if (input.submitForReview) {
          const sub: AppSubmissionRecord = {
            id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            appId: target.id,
            appName: input.name.trim().slice(0, 80),
            packageName: input.packageName.trim().slice(0, 140),
            developerId: target.developerId,
            developerName: devDisplayName,
            submissionType: 'update',
            versionName: input.versionName.trim().slice(0, 40),
            versionCode: editVersionCode,
            externalUrl: urlCheck.normalizedUrl,
            status: 'pending_review',
            submittedAt: now,
          };
          try {
            await firestoreRepo.saveAppSubmission(sub);
            setAppSubmissions((prev) => [sub, ...prev]);
          } catch {
            // Submission log failure non-blocking
          }
        }

        return { ok: true };
      }

      // Full direct update (Admin or non-published developer app)
      const draftLocal: AppListing = {
        ...target,
        name: input.name.trim().slice(0, 80),
        packageName: input.packageName.trim().slice(0, 140),
        shortDescription: input.shortDescription.trim().slice(0, 160),
        fullDescription: (input.fullDescription.trim() || input.shortDescription.trim()).slice(0, 3000),
        categorySlug: input.categorySlug.trim().slice(0, 40),
        appType: input.appType || target.appType,
        tags: input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 10),
        iconGlyph: safeEditGlyph.length >= 2 ? safeEditGlyph : 'layers',
        iconUrl: cleanIconUrl,
        heroImage: cleanHeroImage,
        screenshots: cleanScreenshots,
        developerName: devDisplayName,
        currentVersion: sanitizeVersionInfoForFirestore(
          {
            versionName: (input.versionName.trim() || target.currentVersion.versionName || '1.0.0').slice(0, 40),
            versionCode: editVersionCode,
            fileSizeLabel: (input.fileSizeLabel.trim() || target.currentVersion.fileSizeLabel || 'Varies').slice(0, 40),
            minAndroid: (input.minAndroid.trim() || target.currentVersion.minAndroid || 'Android 8+').slice(0, 40),
            changelog: (input.changelog.trim() || target.currentVersion.changelog || '').slice(0, 1200),
            ...(input.sha256?.trim().length === 64
              ? { sha256: input.sha256.trim().toLowerCase() }
              : target.currentVersion.sha256?.trim().length === 64
                ? { sha256: target.currentVersion.sha256.trim().toLowerCase() }
                : {}),
            releasedAt: now,
          },
          now,
        ),
        externalDownload: sanitizeExternalDownloadForFirestore(
          {
            url: urlCheck.normalizedUrl,
            hostDomain: urlCheck.hostDomain.slice(0, 200),
            sourceLabel: (
              input.sourceLabel?.trim() ||
              urlCheck.detected?.sourceLabel ||
              urlCheck.hostDomain
            ).slice(0, 120),
            sourceType:
              input.sourceType ||
              urlCheck.detected?.sourceType ||
              target.externalDownload.sourceType ||
              'official_site',
            authorizationNote: resolvedAuthNote.slice(0, 500),
            linkHealth:
              target.externalDownload.linkHealth === 'ok' ||
              target.externalDownload.linkHealth === 'reported' ||
              target.externalDownload.linkHealth === 'dead'
                ? target.externalDownload.linkHealth
                : 'ok',
            lastVerifiedAt:
              target.externalDownload.lastVerifiedAt?.trim()
                ? target.externalDownload.lastVerifiedAt.trim().slice(0, 64)
                : now,
          },
          now,
        ),
        privacyPolicyUrl: cleanPrivacyPolicyUrl,
        permissionsSummary:
          input.permissionsSummary.filter((p) => p.trim()).length > 0
            ? input.permissionsSummary.map((p) => p.trim()).filter(Boolean).slice(0, 20)
            : target.permissionsSummary.slice(0, 20),
        ageRating: input.ageRating?.trim().slice(0, 20) || undefined,
        sizeVerified: Boolean(input.sizeVerified),
        alternativeNames:
          input.alternativeNames !== undefined
            ? Array.from(new Set(input.alternativeNames.map((s) => s.trim().slice(0, 80)).filter(Boolean))).slice(0, 20)
            : target.alternativeNames,
        searchKeywords:
          input.searchKeywords !== undefined
            ? Array.from(new Set(input.searchKeywords.map((s) => s.trim().slice(0, 50)).filter(Boolean))).slice(0, 30)
            : target.searchKeywords,
        status: nextStatus,
        publishedAt: nextStatus === 'published' ? (target.publishedAt || now) : null,
        updatedAt: now,
      };
      const searchTokens = computeSearchTokens(draftLocal, settings.searchConfig);
      const updatedLocal: AppListing = { ...draftLocal, searchTokens };

      // Archive previous version if version name or version code changed on published app
      if (
        isAlreadyPublished &&
        (target.currentVersion.versionName !== updatedLocal.currentVersion.versionName ||
          target.currentVersion.versionCode !== updatedLocal.currentVersion.versionCode)
      ) {
        const archived: AppVersionRecord = {
          id: `ver-${target.id}-${target.currentVersion.versionCode}-${Date.now()}`,
          versionName: target.currentVersion.versionName,
          versionCode: target.currentVersion.versionCode,
          externalUrl: target.externalDownload.url,
          hostDomain: target.externalDownload.hostDomain,
          fileSizeLabel: target.currentVersion.fileSizeLabel,
          changelog: target.currentVersion.changelog,
          sha256: target.currentVersion.sha256,
          status: 'deprecated',
          createdAt: target.currentVersion.releasedAt || target.updatedAt || now,
        };
        void firestoreRepo.saveAppVersion(appId, archived).catch(() => {});
      }

      try {
        await firestoreRepo.saveApp(updatedLocal);
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Failed to save listing changes to database.', user.role),
        };
      }

      setApps((prev) => prev.map((a) => (a.id === appId ? updatedLocal : a)));

      if (input.submitForReview && nextStatus !== 'published') {
        const sub: AppSubmissionRecord = {
          id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          appId: updatedLocal.id,
          appName: updatedLocal.name,
          packageName: updatedLocal.packageName,
          developerId: target.developerId,
          developerName: devDisplayName,
          submissionType:
            target.status === 'rejected' || target.status === 'changes_requested'
              ? 'resubmission'
              : 'initial',
          versionName: updatedLocal.currentVersion.versionName,
          versionCode: updatedLocal.currentVersion.versionCode,
          externalUrl: updatedLocal.externalDownload.url,
          status: 'pending_review',
          submittedAt: now,
        };
        try {
          await firestoreRepo.saveAppSubmission(sub);
          setAppSubmissions((prev) => [sub, ...prev]);
        } catch {
          // Primary app update succeeded; history log warning does not roll back listing
        }
      } else if (nextStatus === 'published') {
        const log = makeAudit(
          'app.updated_admin',
          'app',
          appId,
          `${user.displayName || 'Admin'} edited and updated ${updatedLocal.name}.`,
          {
            result: 'success',
            metadata: {
              version: updatedLocal.currentVersion.versionName,
              hostDomain: updatedLocal.externalDownload.hostDomain,
            },
          },
        );
        try {
          await firestoreRepo.addAuditLog(log);
          setAuditLogs((prev) => [log, ...prev]);
        } catch {
          // Audit log warning non-blocking
        }
      }

      return { ok: true };
    },
    [
      apps,
      myDeveloperProfile,
      settings.allowedDownloadDomains,
      settings.blockedDomains,
      settings.enforceDownloadAllowlist,
      settings.searchConfig,
      user,
    ],
  );

  const updateAppAdmin = useCallback(
    async (
      appId: string,
      input: UpdateAppAdminInput,
    ): Promise<{ ok: boolean; error?: string; app?: AppListing }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'Listing not found.' };
      if (input.name.trim().length < 2) {
        return { ok: false, error: 'App name must be at least 2 characters.' };
      }
      if (input.name.trim().length > 80) {
        return { ok: false, error: 'App name must be 80 characters or fewer.' };
      }
      if (input.shortDescription.trim().length < 10) {
        return { ok: false, error: 'Short description must be at least 10 characters.' };
      }
      if (input.fullDescription.trim().length > 3000) {
        return { ok: false, error: 'Full description must be 3,000 characters or fewer.' };
      }
      if (input.versionName.trim().length > 40) {
        return { ok: false, error: 'Version name must be 40 characters or fewer.' };
      }
      if (input.changelog.trim().length > 1200) {
        return { ok: false, error: 'Changelog must be 1,200 characters or fewer.' };
      }
      const urlCheck = validateUniversalDownloadUrl(
        input.externalUrl,
        settings.blockedDomains,
        settings.allowedDownloadDomains,
        settings.enforceDownloadAllowlist,
      );
      if (!urlCheck.valid || !urlCheck.normalizedUrl || !urlCheck.hostDomain) {
        return { ok: false, error: urlCheck.error };
      }
      let cleanIconUrl: string | undefined;
      if (input.iconUrl?.trim()) {
        const iconCheck = validateImageUrl(input.iconUrl.trim(), settings.blockedDomains, 'App icon');
        if (!iconCheck.valid || !iconCheck.normalizedUrl) {
          return { ok: false, error: iconCheck.error };
        }
        cleanIconUrl = iconCheck.normalizedUrl;
      }
      let cleanHeroImage: string | undefined;
      if (input.heroImage?.trim()) {
        const rawHero = input.heroImage.trim();
        if (rawHero.startsWith('/src/assets/')) {
          cleanHeroImage = rawHero;
        } else {
          const heroCheck = validateImageUrl(rawHero, settings.blockedDomains, 'Hero banner');
          if (!heroCheck.valid || !heroCheck.normalizedUrl) {
            return { ok: false, error: heroCheck.error };
          }
          cleanHeroImage = heroCheck.normalizedUrl;
        }
      }
      let cleanPrivacyPolicyUrl: string | undefined;
      if (input.privacyPolicyUrl?.trim()) {
        const privacyCheck = validateExternalUrl(input.privacyPolicyUrl.trim(), settings.blockedDomains);
        if (!privacyCheck.valid || !privacyCheck.normalizedUrl) {
          return { ok: false, error: `Privacy Policy URL: ${privacyCheck.error}` };
        }
        cleanPrivacyPolicyUrl = privacyCheck.normalizedUrl;
      }
      const rawScreenshots = input.screenshots.map((s) => s.trim()).filter(Boolean).slice(0, 8);
      const cleanScreenshots: string[] = [];
      for (let i = 0; i < rawScreenshots.length; i += 1) {
        if (rawScreenshots[i].startsWith('/src/assets/')) {
          cleanScreenshots.push(rawScreenshots[i]);
          continue;
        }
        const scCheck = validateImageUrl(rawScreenshots[i], settings.blockedDomains, `Screenshot #${i + 1}`);
        if (!scCheck.valid || !scCheck.normalizedUrl) {
          return { ok: false, error: scCheck.error };
        }
        cleanScreenshots.push(scCheck.normalizedUrl);
      }

      let nextPackageName = target.packageName;
      if (input.packageName !== undefined && input.packageName.trim() !== target.packageName) {
        const pkgCheck = validatePackageName(input.packageName);
        if (!pkgCheck.valid) return { ok: false, error: pkgCheck.error };
        if (input.packageName.trim().length > 140) {
          return { ok: false, error: 'Package name must be 140 characters or fewer.' };
        }
        if (
          apps.some(
            (a) =>
              a.id !== appId && a.packageName.toLowerCase() === input.packageName!.trim().toLowerCase(),
          )
        ) {
          return { ok: false, error: 'Another app in the catalog already uses this package name.' };
        }
        nextPackageName = input.packageName.trim().slice(0, 140);
      }

      let nextSlug = target.slug;
      if (input.slug !== undefined && input.slug.trim().length > 0) {
        const candidateSlug = slugify(input.slug.trim()).slice(0, 80);
        if (!candidateSlug) {
          return { ok: false, error: 'URL slug must contain letters or numbers.' };
        }
        if (apps.some((a) => a.id !== appId && a.slug === candidateSlug)) {
          return { ok: false, error: 'Another app already uses this URL slug.' };
        }
        nextSlug = candidateSlug;
      }

      let nextSha256 = target.currentVersion.sha256;
      if (input.sha256 !== undefined) {
        const trimmedSha = input.sha256.trim();
        if (trimmedSha.length === 0) {
          nextSha256 = undefined;
        } else {
          const shaCheck = validateSha256(trimmedSha);
          if (!shaCheck.valid) return { ok: false, error: shaCheck.error };
          nextSha256 = trimmedSha.toLowerCase();
        }
      }

      const now = new Date().toISOString();
      const altNames =
        input.alternativeNames !== undefined
          ? Array.from(new Set(input.alternativeNames.map((s) => s.trim()).filter(Boolean))).slice(0, 20)
          : target.alternativeNames;
      const keywords =
        input.searchKeywords !== undefined
          ? Array.from(new Set(input.searchKeywords.map((s) => s.trim()).filter(Boolean))).slice(0, 30)
          : target.searchKeywords;
      const nextTags =
        input.tags !== undefined
          ? Array.from(new Set(input.tags.map((t) => t.trim()).filter(Boolean))).slice(0, 10)
          : target.tags;
      const nextPermissions =
        input.permissionsSummary !== undefined
          ? input.permissionsSummary.map((p) => p.trim()).filter(Boolean).slice(0, 20)
          : target.permissionsSummary;
      const nextStatus = input.status || target.status;
      const nextDevName =
        input.developerName !== undefined && input.developerName.trim().length >= 2
          ? input.developerName.trim().slice(0, 100)
          : target.developerName;
      const nextIconGlyph =
        input.iconGlyph !== undefined && input.iconGlyph.trim().length >= 2
          ? input.iconGlyph.trim().slice(0, 40)
          : target.iconGlyph;
      const nextAuthNote =
        input.authorizationNote !== undefined && input.authorizationNote.trim().length >= 8
          ? input.authorizationNote.trim().slice(0, 500)
          : target.externalDownload.authorizationNote;

      const safeAdminVersionCode = Number.isFinite(input.versionCode)
        ? Math.max(1, Math.floor(input.versionCode))
        : Math.max(1, target.currentVersion.versionCode);

      const draftUpdated: AppListing = {
        ...target,
        slug: nextSlug,
        packageName: nextPackageName,
        name: input.name.trim().slice(0, 80),
        shortDescription: input.shortDescription.trim().slice(0, 160),
        fullDescription: (input.fullDescription.trim() || input.shortDescription.trim()).slice(0, 3000),
        categorySlug: input.categorySlug.trim().slice(0, 40),
        appType: input.appType || target.appType,
        tags: nextTags,
        permissionsSummary:
          nextPermissions.length > 0 ? nextPermissions : ['See publisher page for permissions'],
        iconGlyph: nextIconGlyph,
        iconUrl: cleanIconUrl,
        heroImage: cleanHeroImage,
        screenshots: cleanScreenshots,
        developerName: nextDevName,
        developerVerified:
          input.developerVerified !== undefined ? Boolean(input.developerVerified) : target.developerVerified,
        currentVersion: {
          ...target.currentVersion,
          versionName: (input.versionName.trim() || target.currentVersion.versionName).slice(0, 40),
          versionCode: safeAdminVersionCode,
          fileSizeLabel: (input.fileSizeLabel.trim() || target.currentVersion.fileSizeLabel).slice(0, 40),
          minAndroid: (input.minAndroid.trim() || target.currentVersion.minAndroid).slice(0, 40),
          changelog: (input.changelog.trim() || target.currentVersion.changelog).slice(0, 1200),
          sha256: nextSha256,
          releasedAt: now,
        },
        externalDownload: {
          ...target.externalDownload,
          url: urlCheck.normalizedUrl,
          hostDomain: urlCheck.hostDomain.slice(0, 200),
          sourceLabel: (
            input.sourceLabel?.trim() ||
            urlCheck.detected?.sourceLabel ||
            urlCheck.hostDomain
          ).slice(0, 120),
          sourceType: input.sourceType || urlCheck.detected?.sourceType || target.externalDownload.sourceType,
          authorizationNote: nextAuthNote,
          linkHealth: input.linkHealth || target.externalDownload.linkHealth,
          lastVerifiedAt: now,
        },
        privacyPolicyUrl: cleanPrivacyPolicyUrl,
        ageRating: input.ageRating?.trim().slice(0, 20) || undefined,
        sizeVerified: Boolean(input.sizeVerified),
        status: nextStatus,
        visible: input.visible !== undefined ? Boolean(input.visible) : target.visible,
        featured: input.featured !== undefined ? Boolean(input.featured) : target.featured,
        trending: input.trending !== undefined ? Boolean(input.trending) : target.trending,
        publishedAt:
          nextStatus === 'published'
            ? target.publishedAt || now
            : target.publishedAt,
        featuredRank:
          input.featuredRank === null
            ? null
            : typeof input.featuredRank === 'number'
              ? input.featuredRank
              : target.featuredRank,
        scheduledPublishAt:
          input.scheduledPublishAt !== undefined
            ? input.scheduledPublishAt && input.scheduledPublishAt.trim().length > 0
              ? input.scheduledPublishAt.trim()
              : null
            : target.scheduledPublishAt,
        alternativeNames: altNames,
        searchKeywords: keywords,
        updatedAt: now,
      };
      const updated: AppListing = {
        ...draftUpdated,
        searchTokens: computeSearchTokens(draftUpdated, settings.searchConfig),
      };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Could not update listing in database.', user.role),
        };
      }

      const versionChanged =
        updated.currentVersion.versionName !== target.currentVersion.versionName ||
        updated.currentVersion.versionCode !== target.currentVersion.versionCode;
      const downloadUrlChanged = updated.externalDownload.url !== target.externalDownload.url;
      const log = makeAudit('app.updated_admin', 'app', appId, `Updated metadata for ${updated.name}.`, {
        result: 'success',
        metadata: {
          version: updated.currentVersion.versionName,
          hostDomain: updated.externalDownload.hostDomain,
          downloadUrlChanged,
        },
      });
      const logsToSave: AuditLog[] = [log];
      if (downloadUrlChanged) {
        logsToSave.unshift(
          makeAudit(
            'app.download_url_changed',
            'app',
            appId,
            `Download URL changed for ${updated.name}: ${target.externalDownload.hostDomain} → ${updated.externalDownload.hostDomain}.`,
            {
              result: 'warning',
              metadata: {
                previousHost: target.externalDownload.hostDomain,
                newHost: updated.externalDownload.hostDomain,
              },
            },
          ),
        );
      }
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [...logsToSave, ...prev]);
      for (const entry of logsToSave) {
        void firestoreRepo.addAuditLog(entry).catch(() => {});
      }
      if (versionChanged) {
        const archived: AppVersionRecord = {
          id: `ver-${target.currentVersion.versionCode}-${Date.now()}`,
          versionName: target.currentVersion.versionName,
          versionCode: Math.max(1, target.currentVersion.versionCode),
          externalUrl: target.externalDownload.url,
          hostDomain: target.externalDownload.hostDomain,
          fileSizeLabel: target.currentVersion.fileSizeLabel,
          changelog: target.currentVersion.changelog,
          sha256: target.currentVersion.sha256,
          status: 'deprecated',
          createdAt: target.currentVersion.releasedAt || target.updatedAt || now,
        };
        setAppVersions((prev) => ({
          ...prev,
          [appId]: [archived, ...(prev[appId] || [])],
        }));
        void firestoreRepo.saveAppVersion(appId, archived).catch(() => {});
      }
      return { ok: true, app: updated };
    },
    [
      apps,
      makeAudit,
      settings.allowedDownloadDomains,
      settings.blockedDomains,
      settings.enforceDownloadAllowlist,
      settings.searchConfig,
      user,
    ],
  );

  const proposeAppUpdate = useCallback(
    async (input: ProposeUpdateInput): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const target = apps.find((a) => a.id === input.appId);
      if (!target) return { ok: false, error: 'App not found.' };
      if (user.role !== 'admin' && target.developerId !== user.uid) {
        return { ok: false, error: 'You can only update apps that you own.' };
      }
      if (user.role !== 'admin') {
        if (myDeveloperProfile?.status === 'suspended' || user.developerStatus === 'suspended') {
          return { ok: false, error: 'Suspended developer accounts cannot submit app updates.' };
        }
        if (myDeveloperProfile?.submissionRestricted) {
          return { ok: false, error: 'Your app submission privileges are currently restricted by admin.' };
        }
      }
      const urlCheck = validateUniversalDownloadUrl(
        input.externalUrl,
        settings.blockedDomains,
        settings.allowedDownloadDomains,
        settings.enforceDownloadAllowlist,
      );
      if (!urlCheck.valid || !urlCheck.normalizedUrl || !urlCheck.hostDomain) {
        return { ok: false, error: urlCheck.error };
      }
      let cleanPrivacyPolicyUrl: string | undefined;
      if (input.privacyPolicyUrl?.trim()) {
        const privacyCheck = validateExternalUrl(input.privacyPolicyUrl.trim(), settings.blockedDomains);
        if (!privacyCheck.valid || !privacyCheck.normalizedUrl) {
          return { ok: false, error: `Privacy Policy URL: ${privacyCheck.error}` };
        }
        cleanPrivacyPolicyUrl = privacyCheck.normalizedUrl;
      }
      let cleanIconUrl: string | undefined;
      if (input.iconUrl?.trim()) {
        const iconCheck = validateImageUrl(input.iconUrl.trim(), settings.blockedDomains, 'App icon');
        if (!iconCheck.valid || !iconCheck.normalizedUrl) return { ok: false, error: iconCheck.error };
        cleanIconUrl = iconCheck.normalizedUrl;
      }
      let cleanHeroImage: string | undefined;
      if (input.heroImage?.trim()) {
        const heroCheck = validateImageUrl(input.heroImage.trim(), settings.blockedDomains, 'Feature banner');
        if (!heroCheck.valid || !heroCheck.normalizedUrl) return { ok: false, error: heroCheck.error };
        cleanHeroImage = heroCheck.normalizedUrl;
      }
      let cleanScreenshots: string[] | undefined;
      if (input.screenshots && input.screenshots.length > 0) {
        const raw = input.screenshots.map((s) => s.trim()).filter(Boolean).slice(0, 8);
        cleanScreenshots = [];
        for (let i = 0; i < raw.length; i += 1) {
          const scCheck = validateImageUrl(raw[i], settings.blockedDomains, `Screenshot #${i + 1}`);
          if (!scCheck.valid || !scCheck.normalizedUrl) return { ok: false, error: scCheck.error };
          cleanScreenshots.push(scCheck.normalizedUrl);
        }
      }

      const shaCheck = validateSha256(input.sha256 || '');
      if (!shaCheck.valid) return { ok: false, error: shaCheck.error };
      const nextVersionCode = Number.isFinite(input.versionCode) ? Math.floor(input.versionCode) : 0;
      if (nextVersionCode < Math.max(1, target.currentVersion.versionCode)) {
        return { ok: false, error: 'New version code must be greater than or equal to the current version code.' };
      }
      if (!input.versionName.trim()) {
        return { ok: false, error: 'Provide a valid version name.' };
      }

      const now = new Date().toISOString();
      const pendingChanges =
        sanitizePendingChangesForFirestore(
          {
            externalDownloadUrl: urlCheck.normalizedUrl,
            hostDomain: urlCheck.hostDomain.slice(0, 200),
            sourceLabel: (
              input.sourceLabel?.trim() ||
              urlCheck.detected?.sourceLabel ||
              urlCheck.hostDomain
            ).slice(0, 120),
            sourceType: input.sourceType || urlCheck.detected?.sourceType || target.externalDownload.sourceType,
            privacyPolicyUrl: cleanPrivacyPolicyUrl,
            iconUrl: cleanIconUrl,
            heroImage: cleanHeroImage,
            screenshots: cleanScreenshots,
            versionName: input.versionName.trim().slice(0, 40),
            versionCode: nextVersionCode,
            fileSizeLabel: (input.fileSizeLabel.trim() || target.currentVersion.fileSizeLabel).slice(0, 40),
            changelog: (input.changelog.trim() || 'Updated external release link.').slice(0, 1200),
            sha256: input.sha256?.trim() || undefined,
            submittedAt: now,
          },
          now,
        ) || {
          externalDownloadUrl: urlCheck.normalizedUrl,
          hostDomain: urlCheck.hostDomain.slice(0, 200),
          sourceLabel: urlCheck.hostDomain.slice(0, 120),
          sourceType: target.externalDownload.sourceType,
          versionName: input.versionName.trim().slice(0, 40),
          versionCode: nextVersionCode,
          fileSizeLabel: (input.fileSizeLabel.trim() || target.currentVersion.fileSizeLabel).slice(0, 40),
          changelog: (input.changelog.trim() || 'Updated external release link.').slice(0, 1200),
          submittedAt: now,
        };

      const sub: AppSubmissionRecord = {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        appId: target.id,
        appName: target.name,
        packageName: target.packageName,
        developerId: target.developerId,
        developerName: myDeveloperProfile?.displayName || target.developerName,
        submissionType: 'update',
        versionName: pendingChanges.versionName || target.currentVersion.versionName,
        versionCode: pendingChanges.versionCode || nextVersionCode,
        externalUrl: pendingChanges.externalDownloadUrl || urlCheck.normalizedUrl,
        status: 'pending_review',
        submittedAt: now,
      };

      try {
        await firestoreRepo.updateAppFields(target.id, { pendingChanges, updatedAt: now });
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Failed to submit app update to database.'),
        };
      }

      setApps((prev) =>
        prev.map((a) => (a.id === target.id ? { ...a, pendingChanges, updatedAt: now } : a)),
      );
      try {
        await firestoreRepo.saveAppSubmission(sub);
        setAppSubmissions((prev) => [sub, ...prev]);
      } catch {
        // Primary pendingChanges persisted safely
      }
      return { ok: true };
    },
    [
      apps,
      myDeveloperProfile,
      settings.allowedDownloadDomains,
      settings.blockedDomains,
      settings.enforceDownloadAllowlist,
      user,
    ],
  );

  const syncLatestSubmissionDecision = useCallback(
    (
      appId: string,
      status: AppSubmissionRecord['status'],
      adminNote?: string,
    ) => {
      const targetSub = appSubmissions.find(
        (s) => s.appId === appId && ['pending_review', 'changes_requested', 'draft'].includes(s.status),
      );
      if (!targetSub) return;
      const now = new Date().toISOString();
      const safeAdminNote = (adminNote?.trim() || targetSub.adminNote || '').slice(0, 600);
      const safeReviewedBy = (user?.displayName || '').trim().slice(0, 120);
      const updatedSub: AppSubmissionRecord = {
        ...targetSub,
        status,
        ...(safeAdminNote ? { adminNote: safeAdminNote } : {}),
        ...(safeReviewedBy ? { reviewedBy: safeReviewedBy } : {}),
        reviewedAt: now,
      };
      setAppSubmissions((prev) => prev.map((s) => (s.id === targetSub.id ? updatedSub : s)));
      void firestoreRepo.saveAppSubmission(updatedSub).catch(() => {});
    },
    [appSubmissions, user?.displayName],
  );

  const approveAppOrUpdate = useCallback(
    async (appId: string): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      const now = new Date().toISOString();

      const draftUpdated: AppListing = target.pendingChanges
        ? {
            ...target,
            status: 'published',
            visible: true,
            softDeleted: false,
            archivedAt: null,
            deletedAt: null,
            deletedBy: null,
            previousStatus: null,
            rejectionReason: null,
            adminNote: null,
            name: target.pendingChanges.name || target.name,
            packageName: target.pendingChanges.packageName || target.packageName,
            appType: target.pendingChanges.appType || target.appType,
            categorySlug: target.pendingChanges.categorySlug || target.categorySlug,
            iconGlyph: target.pendingChanges.iconGlyph || target.iconGlyph,
            tags:
              target.pendingChanges.tags && target.pendingChanges.tags.length > 0
                ? target.pendingChanges.tags
                : target.tags,
            permissionsSummary:
              target.pendingChanges.permissionsSummary && target.pendingChanges.permissionsSummary.length > 0
                ? target.pendingChanges.permissionsSummary
                : target.permissionsSummary,
            ageRating: target.pendingChanges.ageRating || target.ageRating,
            sizeVerified:
              target.pendingChanges.sizeVerified !== undefined
                ? target.pendingChanges.sizeVerified
                : target.sizeVerified,
            shortDescription: target.pendingChanges.shortDescription || target.shortDescription,
            fullDescription: target.pendingChanges.fullDescription || target.fullDescription,
            alternativeNames:
              target.pendingChanges.alternativeNames && target.pendingChanges.alternativeNames.length > 0
                ? target.pendingChanges.alternativeNames
                : target.alternativeNames,
            searchKeywords:
              target.pendingChanges.searchKeywords && target.pendingChanges.searchKeywords.length > 0
                ? target.pendingChanges.searchKeywords
                : target.searchKeywords,
            iconUrl: target.pendingChanges.iconUrl || target.iconUrl,
            heroImage: target.pendingChanges.heroImage || target.heroImage,
            screenshots:
              target.pendingChanges.screenshots && target.pendingChanges.screenshots.length > 0
                ? target.pendingChanges.screenshots
                : target.screenshots,
            privacyPolicyUrl: target.pendingChanges.privacyPolicyUrl || target.privacyPolicyUrl,
            currentVersion: {
              ...target.currentVersion,
              versionName: target.pendingChanges.versionName || target.currentVersion.versionName,
              versionCode: target.pendingChanges.versionCode || target.currentVersion.versionCode,
              fileSizeLabel: target.pendingChanges.fileSizeLabel || target.currentVersion.fileSizeLabel,
              minAndroid: target.pendingChanges.minAndroid || target.currentVersion.minAndroid,
              changelog: target.pendingChanges.changelog || target.currentVersion.changelog,
              sha256: target.pendingChanges.sha256 || target.currentVersion.sha256,
              releasedAt: now,
            },
            externalDownload: {
              ...target.externalDownload,
              url: target.pendingChanges.externalDownloadUrl || target.externalDownload.url,
              hostDomain: target.pendingChanges.hostDomain || target.externalDownload.hostDomain,
              sourceLabel: target.pendingChanges.sourceLabel || target.externalDownload.sourceLabel,
              sourceType: target.pendingChanges.sourceType || target.externalDownload.sourceType,
              authorizationNote:
                target.pendingChanges.authorizationNote || target.externalDownload.authorizationNote,
              linkHealth: 'ok',
              lastVerifiedAt: now,
            },
            pendingChanges: null,
            updatedAt: now,
            publishedAt: target.publishedAt || now,
          }
        : {
            ...target,
            status: 'published',
            visible: true,
            softDeleted: false,
            archivedAt: null,
            deletedAt: null,
            deletedBy: null,
            previousStatus: null,
            rejectionReason: null,
            adminNote: null,
            externalDownload: { ...target.externalDownload, linkHealth: 'ok', lastVerifiedAt: now },
            updatedAt: now,
            publishedAt: target.publishedAt || now,
          };

      const updated: AppListing = {
        ...draftUpdated,
        searchTokens: computeSearchTokens(draftUpdated, settings.searchConfig),
      };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Could not publish app.', user.role) };
      }

      const approvedNewVersion =
        Boolean(target.pendingChanges) &&
        (updated.currentVersion.versionName !== target.currentVersion.versionName ||
          updated.currentVersion.versionCode !== target.currentVersion.versionCode);
      const downloadUrlChanged = updated.externalDownload.url !== target.externalDownload.url;
      const log = makeAudit(
        'app.approved',
        'app',
        appId,
        `Approved ${updated.name} v${updated.currentVersion.versionName} (${updated.externalDownload.hostDomain}).`,
        {
          result: 'success',
          metadata: {
            version: updated.currentVersion.versionName,
            hostDomain: updated.externalDownload.hostDomain,
            downloadUrlChanged,
          },
        },
      );
      const logsToSave: AuditLog[] = [log];
      if (downloadUrlChanged) {
        logsToSave.unshift(
          makeAudit(
            'app.download_url_changed',
            'app',
            appId,
            `Approved download link change for ${updated.name}: ${target.externalDownload.hostDomain} → ${updated.externalDownload.hostDomain}.`,
            {
              result: 'warning',
              metadata: {
                previousHost: target.externalDownload.hostDomain,
                newHost: updated.externalDownload.hostDomain,
              },
            },
          ),
        );
      }
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [...logsToSave, ...prev]);
      syncLatestSubmissionDecision(appId, 'approved');
      for (const entry of logsToSave) {
        void firestoreRepo.addAuditLog(entry).catch(() => {});
      }
      if (approvedNewVersion) {
        const archived: AppVersionRecord = {
          id: `ver-${target.currentVersion.versionCode}-${Date.now()}`,
          versionName: target.currentVersion.versionName,
          versionCode: Math.max(1, target.currentVersion.versionCode),
          externalUrl: target.externalDownload.url,
          hostDomain: target.externalDownload.hostDomain,
          fileSizeLabel: target.currentVersion.fileSizeLabel,
          changelog: target.currentVersion.changelog,
          sha256: target.currentVersion.sha256,
          status: 'deprecated',
          createdAt: target.currentVersion.releasedAt || target.updatedAt || now,
        };
        setAppVersions((prev) => ({
          ...prev,
          [appId]: [archived, ...(prev[appId] || [])],
        }));
        void firestoreRepo.saveAppVersion(appId, archived).catch(() => {});
      }
      return { ok: true };
    },
    [apps, makeAudit, settings.searchConfig, syncLatestSubmissionDecision, user],
  );

  const requestAppChangesAdmin = useCallback(
    async (appId: string, note: string): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      const cleanNote = note.trim() || 'Please update the app metadata or download URL and resubmit.';
      const now = new Date().toISOString();

      const updated: AppListing = target.pendingChanges
        ? {
            ...target,
            adminNote: cleanNote,
            rejectionReason: cleanNote,
            updatedAt: now,
          }
        : {
            ...target,
            status: 'changes_requested',
            featured: false,
            adminNote: cleanNote,
            rejectionReason: cleanNote,
            updatedAt: now,
          };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Failed to request changes.', user.role) };
      }

      const log = makeAudit(
        'app.changes_requested',
        'app',
        appId,
        `Requested changes for ${target.name}: ${cleanNote}`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      syncLatestSubmissionDecision(appId, 'changes_requested', cleanNote);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, syncLatestSubmissionDecision, user],
  );

  const rejectAppOrUpdate = useCallback(
    async (appId: string, reason: string): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      const cleanReason = reason.trim() || 'External source could not be verified.';
      const now = new Date().toISOString();

      const updated: AppListing = target.pendingChanges
        ? {
            ...target,
            pendingChanges: null,
            rejectionReason: cleanReason,
            adminNote: cleanReason,
            updatedAt: now,
          }
        : {
            ...target,
            status: 'rejected',
            featured: false,
            rejectionReason: cleanReason,
            adminNote: cleanReason,
            updatedAt: now,
          };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Failed to reject app.', user.role) };
      }

      const log = makeAudit(
        'app.rejected',
        'app',
        appId,
        `Rejected submission for ${target.name}: ${cleanReason}`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      syncLatestSubmissionDecision(appId, 'rejected', cleanReason);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, syncLatestSubmissionDecision, user],
  );

  const setAppStatus = useCallback(
    async (
      appId: string,
      status: AppListing['status'],
      note?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      if (target.status === status && !note?.trim()) return { ok: true };
      const now = new Date().toISOString();
      const updated: AppListing = {
        ...target,
        previousStatus:
          status === 'archived' || status === 'suspended'
            ? target.status !== 'archived'
              ? target.status
              : target.previousStatus || 'draft'
            : target.previousStatus,
        status,
        visible: status === 'archived' ? false : target.visible,
        softDeleted: status === 'archived' ? true : false,
        archivedAt: status === 'archived' ? now : status === 'published' ? null : target.archivedAt,
        featured: status === 'published' ? target.featured : false,
        rejectionReason: note || target.rejectionReason,
        adminNote: note || target.adminNote,
        updatedAt: now,
      };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Failed to update status.', user.role) };
      }

      const log = makeAudit(
        `app.${status}`,
        'app',
        appId,
        `Changed ${target.name} status to ${status}${note ? ` (${note})` : ''}.`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, user],
  );

  const archiveAppListing = useCallback(
    async (appId: string, reason?: string): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      const now = new Date().toISOString();
      const prevStatus = target.status !== 'archived' ? target.status : target.previousStatus || 'draft';
      const updated: AppListing = {
        ...target,
        previousStatus: prevStatus,
        status: 'archived',
        visible: false,
        featured: false,
        trending: false,
        softDeleted: true,
        archivedAt: now,
        deletedAt: now,
        deletedBy: user.uid,
        adminNote: reason?.trim() || 'Archived by administrator (recoverable).',
        updatedAt: now,
      };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Failed to archive app.', user.role) };
      }

      const log = makeAudit(
        'app.archived',
        'app',
        appId,
        `Archived ${target.name} (recoverable; previous status: ${prevStatus}).`,
        { result: 'warning', metadata: { previousStatus: prevStatus } },
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, user],
  );

  const restoreAppListing = useCallback(
    async (appId: string): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      const now = new Date().toISOString();
      const restoredStatus: AppListing['status'] =
        target.previousStatus && target.previousStatus !== 'archived'
          ? target.previousStatus
          : 'draft';
      const updated: AppListing = {
        ...target,
        status: restoredStatus,
        previousStatus: null,
        visible: true,
        softDeleted: false,
        archivedAt: null,
        deletedAt: null,
        deletedBy: null,
        adminNote: null,
        updatedAt: now,
      };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Failed to restore app.', user.role) };
      }

      const log = makeAudit(
        'app.restored',
        'app',
        appId,
        `Restored ${target.name} to status "${restoredStatus}".`,
        { result: 'success', metadata: { restoredStatus } },
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, user],
  );

  const updateAppSearchMetadataAdmin = useCallback(
    async (
      appId: string,
      meta: { alternativeNames: string[]; searchKeywords: string[] },
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      const now = new Date().toISOString();
      const alternativeNames = Array.from(
        new Set(meta.alternativeNames.map((s) => s.trim().slice(0, 80)).filter(Boolean)),
      ).slice(0, 20);
      const searchKeywords = Array.from(
        new Set(meta.searchKeywords.map((s) => s.trim().slice(0, 50)).filter(Boolean)),
      ).slice(0, 30);
      if (
        areValuesEqual(target.alternativeNames || [], alternativeNames) &&
        areValuesEqual(target.searchKeywords || [], searchKeywords)
      ) {
        return { ok: true };
      }
      const draft: AppListing = {
        ...target,
        alternativeNames,
        searchKeywords,
        updatedAt: now,
      };
      const searchTokens = computeSearchTokens(draft, settings.searchConfig);
      const updated: AppListing = { ...draft, searchTokens };

      try {
        await firestoreRepo.saveApp(updated);
      } catch (err) {
        return { ok: false, error: formatStoreError(err, 'Failed to save search metadata.', user.role) };
      }

      const log = makeAudit(
        'app.search_metadata_updated',
        'app',
        appId,
        `Updated search keywords and aliases for ${target.name}.`,
        {
          result: 'success',
          metadata: {
            alternativeNamesCount: alternativeNames.length,
            keywordsCount: searchKeywords.length,
          },
        },
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, settings.searchConfig, user],
  );

  const toggleFeaturedApp = useCallback(
    (appId: string) => {
      if (user?.role !== 'admin') return;
      const target = apps.find((a) => a.id === appId);
      if (!target) return;
      const nextFeatured = !target.featured;
      const updated: AppListing = {
        ...target,
        featured: nextFeatured,
        featuredRank: nextFeatured ? 1 : null,
        updatedAt: new Date().toISOString(),
      };
      const log = makeAudit(
        nextFeatured ? 'app.featured' : 'app.unfeatured',
        'app',
        appId,
        `${nextFeatured ? 'Featured' : 'Removed from featured'}: ${target.name}.`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveApp(updated).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [apps, makeAudit, user],
  );

  const setFeaturedRank = useCallback(
    (appId: string, rank: number | null) => {
      if (user?.role !== 'admin') return;
      const target = apps.find((a) => a.id === appId);
      if (!target || target.featuredRank === rank) return;
      const updated: AppListing = {
        ...target,
        featuredRank: rank,
        updatedAt: new Date().toISOString(),
      };
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      void firestoreRepo.saveApp(updated).catch(() => {});
    },
    [apps, user],
  );

  const toggleTrendingApp = useCallback(
    (appId: string) => {
      if (user?.role !== 'admin') return;
      const target = apps.find((a) => a.id === appId);
      if (!target) return;
      const nextTrending = !target.trending;
      const updated: AppListing = {
        ...target,
        trending: nextTrending,
        updatedAt: new Date().toISOString(),
      };
      const log = makeAudit(
        nextTrending ? 'app.trending_on' : 'app.trending_off',
        'app',
        appId,
        `${nextTrending ? 'Marked trending' : 'Removed from trending'}: ${target.name}.`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveApp(updated).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [apps, makeAudit, user],
  );

  const toggleVisibilityApp = useCallback(
    (appId: string) => {
      if (user?.role !== 'admin') return;
      const target = apps.find((a) => a.id === appId);
      if (!target) return;
      const nextVisible = target.visible === false;
      const updated: AppListing = {
        ...target,
        visible: nextVisible,
        updatedAt: new Date().toISOString(),
      };
      const log = makeAudit(
        nextVisible ? 'app.shown' : 'app.hidden',
        'app',
        appId,
        `${nextVisible ? 'Made visible' : 'Hidden from catalog'}: ${target.name}.`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveApp(updated).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [apps, makeAudit, user],
  );

  const setAppScheduledPublishAdmin = useCallback(
    (appId: string, scheduledPublishAt: string | null) => {
      if (user?.role !== 'admin') return;
      const target = apps.find((a) => a.id === appId);
      if (!target) return;
      const cleanVal =
        scheduledPublishAt && !Number.isNaN(Date.parse(scheduledPublishAt))
          ? new Date(scheduledPublishAt).toISOString()
          : null;
      const now = new Date().toISOString();
      const updated: AppListing = {
        ...target,
        scheduledPublishAt: cleanVal,
        updatedAt: now,
      };
      const log = makeAudit(
        cleanVal ? 'app.schedule_set' : 'app.schedule_cleared',
        'app',
        appId,
        cleanVal
          ? `Scheduled ${target.name} to go live at ${cleanVal}.`
          : `Cleared publish schedule for ${target.name}.`,
      );
      setApps((prev) => prev.map((a) => (a.id === appId ? updated : a)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.updateAppFields(appId, { scheduledPublishAt: cleanVal, updatedAt: now }).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [apps, makeAudit, user],
  );

  const deleteAppListing = useCallback(
    async (appId: string): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const target = apps.find((a) => a.id === appId);
      if (!target) return { ok: false, error: 'App not found.' };
      try {
        await firestoreRepo.deleteApp(appId);
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Could not permanently delete app.'),
        };
      }
      const log = makeAudit(
        'app.permanently_deleted',
        'app',
        appId,
        `Permanently deleted listing ${target.name} (${target.packageName}).`,
        {
          result: 'warning',
          metadata: {
            packageName: target.packageName,
            previousStatus: target.status,
          },
        },
      );
      setApps((prev) => prev.filter((a) => a.id !== appId));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [apps, makeAudit, user],
  );

  const reviewDeveloperApplication = useCallback(
    (uid: string, decision: 'approved' | 'rejected', note?: string) => {
      if (user?.role !== 'admin') return;
      const app = developerApplications.find((a) => a.uid === uid);
      if (!app) return;
      const now = new Date().toISOString();
      const safeNote = note !== undefined ? note.trim().slice(0, 400) : app.adminNote?.slice(0, 400);
      const updatedApp: DeveloperApplication = {
        ...app,
        status: decision,
        ...(safeNote !== undefined ? { adminNote: safeNote } : {}),
        reviewedAt: now,
      };
      const targetUser = users.find((u) => u.uid === uid);
      const updatedUser: UserProfile | undefined = targetUser
        ? {
            ...targetUser,
            role: decision === 'approved' ? 'developer' : targetUser.role,
            developerStatus: decision === 'approved' ? 'approved' : 'none',
            developerProfile:
              decision === 'approved'
                ? {
                    studioName: app.studioName,
                    officialWebsite: app.officialWebsite,
                    bio: app.reason,
                    contactEmail: app.contactEmail,
                    verifiedAt: now,
                  }
                : targetUser.developerProfile,
            updatedAt: now,
          }
        : undefined;

      const log = makeAudit(
        `developer.${decision}`,
        'developer',
        uid,
        `${decision === 'approved' ? 'Approved' : 'Rejected'} developer request from ${app.studioName}.`,
      );
      setDeveloperApplications((prev) => prev.map((a) => (a.uid === uid ? updatedApp : a)));
      if (updatedUser) {
        setUsers((prev) => prev.map((u) => (u.uid === uid ? updatedUser : u)));
        void firestoreRepo.saveUser(updatedUser).catch(() => {});
      }
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveDeveloperApplication(updatedApp).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [developerApplications, makeAudit, user, users],
  );

  const setDeveloperStatus = useCallback(
    (uid: string, status: DeveloperStatus) => {
      if (user?.role !== 'admin') return;
      const target = users.find((u) => u.uid === uid);
      if (!target) return;
      const updatedUser: UserProfile = {
        ...target,
        developerStatus: status,
        updatedAt: new Date().toISOString(),
      };
      const log = makeAudit(
        `developer.status_${status}`,
        'developer',
        uid,
        `Updated developer status for ${target.displayName} to ${status}.`,
      );
      setUsers((prev) => prev.map((u) => (u.uid === uid ? updatedUser : u)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveUser(updatedUser).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
      if (status === 'suspended') {
        apps
          .filter((a) => a.developerId === uid)
          .forEach((a) => {
            const suspended: AppListing = { ...a, status: 'suspended', featured: false };
            setApps((prev) => prev.map((item) => (item.id === a.id ? suspended : item)));
            void firestoreRepo.saveApp(suspended).catch(() => {});
          });
      }
    },
    [apps, makeAudit, user, users],
  );

  const suspendDeveloperAdmin = useCallback(
    (uid: string, reason: string) => {
      if (user?.role !== 'admin') return;
      const now = new Date().toISOString();
      const cleanReason = reason.trim() || 'Suspended by platform moderator.';
      const targetDev = developers.find((d) => d.uid === uid);
      const targetUser = users.find((u) => u.uid === uid);

      if (targetDev) {
        const nextDev: DeveloperRecord = {
          ...targetDev,
          status: 'suspended',
          restrictionReason: cleanReason,
          updatedAt: now,
        };
        setDevelopers((prev) => prev.map((d) => (d.uid === uid ? nextDev : d)));
        void firestoreRepo.saveDeveloperProfile(nextDev).catch(() => {});
      }
      if (targetUser) {
        const nextUser: UserProfile = {
          ...targetUser,
          developerStatus: 'suspended',
          updatedAt: now,
        };
        setUsers((prev) => prev.map((u) => (u.uid === uid ? nextUser : u)));
        void firestoreRepo.saveUser(nextUser).catch(() => {});
      }

      apps
        .filter((a) => a.developerId === uid && a.status === 'published')
        .forEach((a) => {
          const suspended: AppListing = {
            ...a,
            status: 'suspended',
            featured: false,
            adminNote: cleanReason,
            updatedAt: now,
          };
          setApps((prev) => prev.map((item) => (item.id === a.id ? suspended : item)));
          void firestoreRepo.saveApp(suspended).catch(() => {});
        });

      const log = makeAudit(
        'developer.suspended',
        'developer',
        uid,
        `Suspended developer ${targetDev?.displayName || targetUser?.displayName || uid}: ${cleanReason}`,
      );
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [apps, developers, makeAudit, user, users],
  );

  const restoreDeveloperAdmin = useCallback(
    (uid: string) => {
      if (user?.role !== 'admin') return;
      const now = new Date().toISOString();
      const targetDev = developers.find((d) => d.uid === uid);
      const targetUser = users.find((u) => u.uid === uid);

      if (targetDev) {
        const nextDev: DeveloperRecord = {
          ...targetDev,
          status: 'active',
          updatedAt: now,
        };
        setDevelopers((prev) => prev.map((d) => (d.uid === uid ? nextDev : d)));
        void firestoreRepo.saveDeveloperProfile(nextDev).catch(() => {});
      }
      if (targetUser) {
        const nextUser: UserProfile = {
          ...targetUser,
          role: targetUser.role === 'admin' ? 'admin' : 'developer',
          developerStatus: 'approved',
          updatedAt: now,
        };
        setUsers((prev) => prev.map((u) => (u.uid === uid ? nextUser : u)));
        void firestoreRepo.saveUser(nextUser).catch(() => {});
      }

      const log = makeAudit(
        'developer.restored',
        'developer',
        uid,
        `Restored developer account ${targetDev?.displayName || targetUser?.displayName || uid}.`,
      );
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [developers, makeAudit, user, users],
  );

  const toggleDeveloperRestrictionAdmin = useCallback(
    (uid: string, restricted: boolean, reason?: string) => {
      if (user?.role !== 'admin') return;
      const now = new Date().toISOString();
      const targetDev = developers.find((d) => d.uid === uid);
      if (!targetDev) return;
      const nextDev: DeveloperRecord = {
        ...targetDev,
        submissionRestricted: restricted,
        restrictionReason: restricted
          ? reason?.trim() || 'App submissions restricted by platform moderation.'
          : undefined,
        updatedAt: now,
      };
      setDevelopers((prev) => prev.map((d) => (d.uid === uid ? nextDev : d)));
      void firestoreRepo.saveDeveloperProfile(nextDev).catch(() => {});
      const log = makeAudit(
        restricted ? 'developer.submission_restricted' : 'developer.submission_unrestricted',
        'developer',
        uid,
        `${restricted ? 'Restricted' : 'Restored'} app submissions for ${targetDev.displayName}.`,
      );
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [developers, makeAudit, user],
  );

  const setUserRole = useCallback(
    (uid: string, role: UserRole) => {
      if (user?.role !== 'admin') return;
      const target = users.find((u) => u.uid === uid);
      if (!target) return;
      if (target.email.toLowerCase() === 'marufonrage8@gmail.com' && role !== 'admin') return;
      if (target.uid === user.uid && role !== 'admin') return;
      if (target.role === role) return;

      const updatedUser: UserProfile = {
        ...target,
        role,
        developerStatus:
          role === 'admin'
            ? 'approved'
            : role === 'user' && target.developerStatus === 'approved'
              ? 'none'
              : target.developerStatus,
        updatedAt: new Date().toISOString(),
      };
      const log = makeAudit(
        role === 'admin' ? 'user.grant_admin' : 'user.revoke_admin',
        'user',
        uid,
        `Changed role for ${target.displayName} (${target.email}) to ${role}.`,
      );
      setUsers((prev) => prev.map((u) => (u.uid === uid ? updatedUser : u)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveUser(updatedUser).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [makeAudit, user, users],
  );

  const deleteUserAdmin = useCallback(
    (uid: string) => {
      if (user?.role !== 'admin') return;
      const target = users.find((u) => u.uid === uid);
      if (!target) return;
      if (target.email.toLowerCase() === 'marufonrage8@gmail.com') return;
      if (target.uid === user.uid) return;
      const log = makeAudit(
        'user.deleted',
        'user',
        uid,
        `Removed user profile for ${target.displayName} (${target.email}).`,
      );
      setUsers((prev) => prev.filter((u) => u.uid !== uid));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.deleteUser(uid).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [makeAudit, user, users],
  );

  const resolveReport = useCallback(
    (reportId: string, status: 'resolved' | 'dismissed' | 'investigating', note: string) => {
      if (user?.role !== 'admin') return;
      const report = reports.find((r) => r.id === reportId);
      if (!report) return;
      const updated: AppReport = {
        ...report,
        status,
        resolutionNote: note.trim().slice(0, 400),
        resolvedBy: (user.displayName || 'Admin').trim().slice(0, 80),
      };
      const log = makeAudit(
        `report.${status}`,
        'report',
        reportId,
        `Marked report on ${report.appName} as ${status}.`,
      );
      setReports((prev) => prev.map((r) => (r.id === reportId ? updated : r)));
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveReport(updated).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
    },
    [makeAudit, reports, user],
  );

  const publishNotification = useCallback(
    (input: {
      title: string;
      body: string;
      category: PlatformNotification['category'];
      linkPath?: string;
    }) => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      if (input.title.trim().length < 2) return { ok: false, error: 'Title is required.' };
      if (input.body.trim().length < 4) return { ok: false, error: 'Message body is required.' };
      if (input.linkPath?.trim() && !toSafeInternalPath(input.linkPath)) {
        return { ok: false, error: 'Notification route must be an internal path starting with /.' };
      }
      const notif: PlatformNotification = {
        id: `notif-${Date.now()}`,
        title: input.title.trim().slice(0, 100),
        body: input.body.trim().slice(0, 400),
        category: input.category,
        linkPath: toSafeInternalPath(input.linkPath),
        createdAt: new Date().toISOString(),
      };
      const log = makeAudit(
        'notification.published',
        'notification',
        notif.id,
        `Published notification: ${notif.title}`,
      );
      setNotifications((prev) => [notif, ...prev]);
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.saveNotification(notif).catch(() => {});
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [makeAudit, user],
  );

  const deleteNotification = useCallback(
    (notifId: string) => {
      if (user?.role !== 'admin') return;
      setNotifications((prev) => prev.filter((n) => n.id !== notifId));
      void firestoreRepo.deleteNotification(notifId).catch(() => {});
    },
    [user],
  );

  const updateSettings = useCallback(
    async (next: PlatformSettings): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const sanitizedNext = sanitizeSettingsForFirestore({
        ...next,
        blockedDomains: Array.from(
          new Set(
            (next.blockedDomains || [])
              .map((d) => d.trim().toLowerCase())
              .filter((d) => d.length > 0 && d.length <= 120),
          ),
        ).slice(0, 100),
        allowedDownloadDomains: Array.from(
          new Set(
            (next.allowedDownloadDomains || [])
              .map((d) => d.trim().toLowerCase())
              .filter((d) => d.length > 0 && d.length <= 120),
          ),
        ).slice(0, 100),
        enforceDownloadAllowlist: Boolean(next.enforceDownloadAllowlist),
        supportEmail: next.supportEmail?.trim()
          ? toSafeMailto(next.supportEmail)
            ? next.supportEmail.trim().slice(0, 120)
            : ''
          : '',
        officialWebsite: next.officialWebsite?.trim()
          ? validateExternalUrl(next.officialWebsite.trim(), next.blockedDomains).normalizedUrl || ''
          : '',
      });

      if (areValuesEqual(settings, sanitizedNext)) {
        return { ok: true };
      }

      try {
        await firestoreRepo.saveSettings(sanitizedNext);
      } catch (err) {
        return {
          ok: false,
          error: formatStoreError(err, 'Could not save platform settings to database.'),
        };
      }

      const log = makeAudit(
        'settings.updated',
        'settings',
        'general',
        'Updated platform moderation & security settings.',
        {
          result: 'success',
          metadata: {
            blockedCount: sanitizedNext.blockedDomains.length,
            allowedCount: sanitizedNext.allowedDownloadDomains?.length || 0,
            enforceAllowlist: Boolean(sanitizedNext.enforceDownloadAllowlist),
            submissionsOpen: Boolean(sanitizedNext.submissionsOpen),
          },
        },
      );
      setSettings(sanitizedNext);
      setAuditLogs((prev) => [log, ...prev]);
      void firestoreRepo.addAuditLog(log).catch(() => {});
      return { ok: true };
    },
    [makeAudit, settings, user],
  );

  const seedSampleCatalog = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return { ok: false, error: 'Admin access required to seed sample listings.' };
    }
    try {
      const count = await firestoreRepo.seedInitialCatalog(user);
      await loadData();
      return { ok: true, count };
    } catch (err) {
      return {
        ok: false,
        error: formatStoreError(err, 'Unable to seed sample catalog.', user.role),
      };
    }
  }, [loadData, user]);

  const savePrivacySettings = useCallback(
    async (
      next: Omit<UserPrivacySettings, 'updatedAt'>,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: true };
      const cur = user.privacySettings;
      if (
        cur &&
        cur.profileVisibility === next.profileVisibility &&
        cur.personalizedRecommendations === next.personalizedRecommendations &&
        cur.saveSearchHistory === next.saveSearchHistory &&
        cur.trackRecentlyViewed === next.trackRecentlyViewed &&
        cur.notificationsEnabled === next.notificationsEnabled &&
        cur.appUpdateNotifications === next.appUpdateNotifications &&
        cur.analyticsConsent === next.analyticsConsent &&
        cur.dataSharingOptIn === next.dataSharingOptIn
      ) {
        return { ok: true };
      }
      const payload: UserPrivacySettings = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      try {
        await firestoreRepo.saveUserPrivacySettings(user.uid, payload);
        refreshProfile({ ...user, privacySettings: payload, updatedAt: payload.updatedAt });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to save privacy settings.',
        };
      }
    },
    [refreshProfile, user],
  );

  const exportMyAccountData = useCallback(() => {
    if (!user) return { ok: false, error: 'Sign in required to export account data.' };
    const saved = wishlists[user.uid] || [];
    const dlHistory = downloadLogs.filter((d) => d.userId === user.uid);
    const myReviews = reviews.filter((r) => r.userId === user.uid);
    const prefs = loadUserPreferences();
    const json = buildUserDataExport({
      profile: {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        developerStatus: user.developerStatus,
        emailVerified: user.emailVerified,
        privacySettings: user.privacySettings || null,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      developerRecord: myDeveloperProfile ? { ...myDeveloperProfile } : null,
      savedApps: saved,
      downloadHistory: dlHistory,
      reviews: myReviews,
      preferences: prefs,
      recentSearches: loadRecentSearches(),
      recentlyViewed: loadRecentlyViewed(),
    });
    const dateTag = new Date().toISOString().slice(0, 10);
    return {
      ok: true,
      json,
      filename: `maruf-app-store-data-${dateTag}.json`,
    };
  }, [downloadLogs, myDeveloperProfile, reviews, user, wishlists]);

  const requestAccountDeletion = useCallback(
    async (
      note?: string,
    ): Promise<{ ok: boolean; deleted?: boolean; ticketCreated?: boolean; message: string }> => {
      if (!user) {
        return { ok: false, message: 'Sign in required to request account deletion.' };
      }
      const now = new Date().toISOString();
      const retentionDisclosure =
        'Immutable audit logs, completed payment records, and moderation or abuse reports may be retained where required for security, legal, or accounting reasons.';

      // Owner/admin accounts or accounts that cannot delete directly create a tracked deletion request.
      const isProtectedAdmin =
        user.role === 'admin' || user.email.toLowerCase() === 'marufonrage8@gmail.com';
      if (isProtectedAdmin) {
        const req: DataRequestRecord = {
          id: `dreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: user.uid,
          userEmail: user.email,
          requestType: 'deletion',
          status: 'pending',
          note: note?.trim().slice(0, 500) || 'Admin account deletion request (requires manual handoff).',
          retentionDisclosure,
          createdAt: now,
          updatedAt: now,
        };
        try {
          await firestoreRepo.saveDataRequest(req);
          setDataRequests((prev) => [req, ...prev]);
          return {
            ok: true,
            ticketCreated: true,
            message:
              'Admin accounts cannot self-delete directly. A deletion request has been logged for safe ownership review.',
          };
        } catch (err) {
          return {
            ok: false,
            message: err instanceof Error ? err.message : 'Unable to submit deletion request.',
          };
        }
      }

      // Suspended accounts cannot self-delete to erase suspension status; create a tracked review ticket instead.
      const isSuspendedAccount =
        user.developerStatus === 'suspended' || myDeveloperProfile?.status === 'suspended';
      if (isSuspendedAccount) {
        const req: DataRequestRecord = {
          id: `dreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: user.uid,
          userEmail: user.email,
          requestType: 'deletion',
          status: 'pending',
          note: note?.trim().slice(0, 500) || 'Suspended account deletion request (requires admin review).',
          retentionDisclosure,
          createdAt: now,
          updatedAt: now,
        };
        try {
          await firestoreRepo.saveDataRequest(req);
          setDataRequests((prev) => [req, ...prev]);
          return {
            ok: true,
            ticketCreated: true,
            message:
              'Suspended accounts cannot self-delete directly. Your deletion request has been submitted for administrator review.',
          };
        } catch (err) {
          return {
            ok: false,
            message: err instanceof Error ? err.message : 'Unable to submit deletion request.',
          };
        }
      }

      // Attempt safe self-deletion: verify Firebase Auth session recency BEFORE deleting Firestore data
      // so we never wipe profile data only to leave an orphaned Auth account on requires-recent-login.
      try {
        const fbUser = firebaseAuth.currentUser;
        if (fbUser && fbUser.uid === user.uid) {
          const lastSignInMs = fbUser.metadata?.lastSignInTime
            ? Date.parse(fbUser.metadata.lastSignInTime)
            : NaN;
          const MAX_RECENT_SESSION_MS = 4 * 60 * 1000;
          if (!Number.isNaN(lastSignInMs) && Date.now() - lastSignInMs > MAX_RECENT_SESSION_MS) {
            return {
              ok: false,
              message:
                'For your security, please re-authenticate (sign out and sign back in) before permanently deleting your account. No data was removed.',
            };
          }
        }

        const mySaved = wishlists[user.uid] || [];
        await Promise.all(
          mySaved.map((item) => firestoreRepo.removeWishlistItem(user.uid, item.appId).catch(() => {})),
        );
        if (myDeveloperProfile) {
          await firestoreRepo.deleteDeveloperProfile(user.uid).catch(() => {});
        }
        await firestoreRepo.deleteUser(user.uid);
        clearAllLocalUserActivity();

        if (fbUser && fbUser.uid === user.uid) {
          try {
            await deleteUser(fbUser);
            return {
              ok: true,
              deleted: true,
              message: 'Your account profile and login credential have been deleted.',
            };
          } catch (authDelErr) {
            const code = (authDelErr as { code?: string } | null)?.code || '';
            if (code.includes('requires-recent-login')) {
              return {
                ok: true,
                deleted: true,
                ticketCreated: true,
                message:
                  'Your profile data has been removed, but Firebase requires a fresh sign-in to delete your login credential. Please sign back in once to finish removing it.',
              };
            }
            return {
              ok: true,
              deleted: true,
              message:
                'Your profile data has been removed. Sign in again if you wish to complete login credential deletion.',
            };
          }
        }
        return {
          ok: true,
          deleted: true,
          message: 'Your profile and personal activity data have been deleted.',
        };
      } catch {
        // Fallback to tracked pending deletion request if rules or network prevent immediate deletion.
        const req: DataRequestRecord = {
          id: `dreq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: user.uid,
          userEmail: user.email,
          requestType: 'deletion',
          status: 'pending',
          note: note?.trim().slice(0, 500) || 'User requested account deletion.',
          retentionDisclosure,
          createdAt: now,
          updatedAt: now,
        };
        try {
          await firestoreRepo.saveDataRequest(req);
          setDataRequests((prev) => [req, ...prev]);
          return {
            ok: true,
            ticketCreated: true,
            message:
              'Your deletion request has been submitted for administrator processing.',
          };
        } catch (innerErr) {
          return {
            ok: false,
            message: innerErr instanceof Error ? innerErr.message : 'Unable to process deletion request.',
          };
        }
      }
    },
    [myDeveloperProfile, user, wishlists],
  );

  const updateDataRequestStatusAdmin = useCallback(
    async (
      requestId: string,
      status: DataRequestRecord['status'],
      note?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const now = new Date().toISOString();
      try {
        await firestoreRepo.updateDataRequestAdmin(requestId, {
          status,
          ...(note !== undefined ? { note: note.trim().slice(0, 500) } : {}),
          updatedAt: now,
        });
        setDataRequests((prev) =>
          prev.map((r) =>
            r.id === requestId
              ? { ...r, status, note: note !== undefined ? note.trim().slice(0, 500) : r.note, updatedAt: now }
              : r,
          ),
        );
        const log = makeAudit(
          `data_request.${status}`,
          'user',
          requestId,
          `Marked data request ${requestId} as ${status}.`,
        );
        setAuditLogs((prev) => [log, ...prev]);
        void firestoreRepo.addAuditLog(log).catch(() => {});
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to update request.',
        };
      }
    },
    [makeAudit, user],
  );

  const featureFlags = useMemo(
    () => mergeFeatureFlags(settings.featureFlags),
    [settings.featureFlags],
  );
  const homepageSections = useMemo(
    () => normalizeHomepageSections(settings.homepageSections),
    [settings.homepageSections],
  );
  const appOfTheDay: AppOfTheDayConfig = useMemo(
    () => settings.appOfTheDay || { appId: null, tagline: '' },
    [settings.appOfTheDay],
  );
  const isAppLiveNow = useCallback(
    (app: AppListing) => isAppScheduledLive(app, Date.now(), featureFlags.scheduledPublishing),
    [featureFlags.scheduledPublishing],
  );

  const contextValue = useMemo<StoreContextValue>(
    () => ({
      loadingData,
      loadingAdminData,
      adminDataLoaded,
      ensureAdminDataLoaded,
      users,
      myDeveloperProfile,
      developers,
      appSubmissions,
      apps,
      appVersions,
      reviews,
      wishlists,
      downloadLogs,
      allDownloadLogs,
      developerApplications,
      reports,
      auditLogs,
      notifications,
      dataRequests,
      hasMoreApps,
      loadingMoreApps,
      settings,
      featureFlags,
      homepageSections,
      appOfTheDay,
      isAppLiveNow,
      setAppScheduledPublishAdmin,
      loadReviewsForApp,
      loadVersionsForApp,
      loadAllReviewsAdmin,
      loadMoreApps,
      refreshAll,
      seedSampleCatalog,
      savePrivacySettings,
      exportMyAccountData,
      requestAccountDeletion,
      updateDataRequestStatusAdmin,
      toggleWishlist,
      isWishlisted,
      recordDownloadClick,
      submitReview,
      replyToReview,
      deleteReviewAdmin,
      submitReport,
      applyForDeveloper: () => ({ ok: false, error: 'Use Become a Developer onboarding form.' }),
      registerDeveloperProfile,
      updateDeveloperProfile,
      submitNewApp,
      editOrResubmitAppDev,
      updateAppAdmin,
      proposeAppUpdate,
      approveAppOrUpdate,
      requestAppChangesAdmin,
      rejectAppOrUpdate,
      setAppStatus,
      archiveAppListing,
      restoreAppListing,
      updateAppSearchMetadataAdmin,
      toggleFeaturedApp,
      setFeaturedRank,
      toggleTrendingApp,
      toggleVisibilityApp,
      deleteAppListing,
      reviewDeveloperApplication,
      setDeveloperStatus,
      suspendDeveloperAdmin,
      restoreDeveloperAdmin,
      toggleDeveloperRestrictionAdmin,
      setUserRole,
      deleteUserAdmin,
      resolveReport,
      publishNotification,
      deleteNotification,
      updateSettings,
    }),
    [
      loadingData,
      loadingAdminData,
      adminDataLoaded,
      ensureAdminDataLoaded,
      users,
      myDeveloperProfile,
      developers,
      appSubmissions,
      apps,
      appVersions,
      reviews,
      wishlists,
      downloadLogs,
      allDownloadLogs,
      developerApplications,
      reports,
      auditLogs,
      notifications,
      dataRequests,
      hasMoreApps,
      loadingMoreApps,
      settings,
      featureFlags,
      homepageSections,
      appOfTheDay,
      isAppLiveNow,
      setAppScheduledPublishAdmin,
      loadReviewsForApp,
      loadVersionsForApp,
      loadAllReviewsAdmin,
      loadMoreApps,
      refreshAll,
      seedSampleCatalog,
      savePrivacySettings,
      exportMyAccountData,
      requestAccountDeletion,
      updateDataRequestStatusAdmin,
      toggleWishlist,
      isWishlisted,
      recordDownloadClick,
      submitReview,
      replyToReview,
      deleteReviewAdmin,
      submitReport,
      registerDeveloperProfile,
      updateDeveloperProfile,
      submitNewApp,
      editOrResubmitAppDev,
      updateAppAdmin,
      proposeAppUpdate,
      approveAppOrUpdate,
      requestAppChangesAdmin,
      rejectAppOrUpdate,
      setAppStatus,
      archiveAppListing,
      restoreAppListing,
      updateAppSearchMetadataAdmin,
      toggleFeaturedApp,
      setFeaturedRank,
      toggleTrendingApp,
      toggleVisibilityApp,
      deleteAppListing,
      reviewDeveloperApplication,
      setDeveloperStatus,
      suspendDeveloperAdmin,
      restoreDeveloperAdmin,
      toggleDeveloperRestrictionAdmin,
      setUserRole,
      deleteUserAdmin,
      resolveReport,
      publishNotification,
      deleteNotification,
      updateSettings,
    ],
  );

  return (
    <StoreContext.Provider value={contextValue}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
