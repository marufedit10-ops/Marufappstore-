import type { DiscoverySortOption, PlatformNotification } from '../types/moderation';

export const USER_PREFS_KEY = 'maruf_discovery_prefs_v1';
export const RECENT_SEARCH_KEY = 'maruf_recent_searches_v1';
export const RECENTLY_VIEWED_KEY = 'maruf_recently_viewed_v1';
export const PREFS_UPDATED_EVENT = 'maruf:prefs-updated';

export interface UserDiscoveryPreferences {
  defaultSort: DiscoverySortOption;
  preferredCategories: string[];
  personalizedRecommendations: boolean;
  trackRecentlyViewed: boolean;
  saveSearchHistory: boolean;
  notificationsEnabled: boolean;
  appUpdateNotifications: boolean;
  profileVisibility: 'public' | 'private';
  analyticsConsent: boolean;
  dataSharingOptIn: boolean;
}

export interface RecentlyViewedApp {
  appId: string;
  slug: string;
  name: string;
  developerName: string;
  categorySlug: string;
  iconGlyph: string;
  iconUrl?: string;
  viewedAt: string;
}

export const DEFAULT_USER_PREFERENCES: UserDiscoveryPreferences = {
  defaultSort: 'popular',
  preferredCategories: [],
  personalizedRecommendations: true,
  trackRecentlyViewed: true,
  saveSearchHistory: true,
  notificationsEnabled: true,
  appUpdateNotifications: true,
  profileVisibility: 'public',
  analyticsConsent: true,
  dataSharingOptIn: false,
};

function isValidSort(val: unknown): val is DiscoverySortOption {
  return val === 'popular' || val === 'rating' || val === 'recent';
}

export function sanitizePreferences(
  raw: unknown,
  fallback: Partial<UserDiscoveryPreferences> = {},
): UserDiscoveryPreferences {
  const base: UserDiscoveryPreferences = {
    ...DEFAULT_USER_PREFERENCES,
    ...fallback,
  };
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const cats = Array.isArray(obj.preferredCategories)
    ? Array.from(
        new Set(
          obj.preferredCategories
            .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
            .map((c) => c.trim().toLowerCase()),
        ),
      ).slice(0, 12)
    : base.preferredCategories;

  return {
    defaultSort: isValidSort(obj.defaultSort) ? obj.defaultSort : base.defaultSort,
    preferredCategories: cats,
    personalizedRecommendations:
      typeof obj.personalizedRecommendations === 'boolean'
        ? obj.personalizedRecommendations
        : base.personalizedRecommendations,
    trackRecentlyViewed:
      typeof obj.trackRecentlyViewed === 'boolean'
        ? obj.trackRecentlyViewed
        : base.trackRecentlyViewed,
    saveSearchHistory:
      typeof obj.saveSearchHistory === 'boolean'
        ? obj.saveSearchHistory
        : base.saveSearchHistory,
    notificationsEnabled:
      typeof obj.notificationsEnabled === 'boolean'
        ? obj.notificationsEnabled
        : base.notificationsEnabled,
    appUpdateNotifications:
      typeof obj.appUpdateNotifications === 'boolean'
        ? obj.appUpdateNotifications
        : base.appUpdateNotifications,
    profileVisibility:
      obj.profileVisibility === 'private' || obj.profileVisibility === 'public'
        ? obj.profileVisibility
        : base.profileVisibility,
    analyticsConsent:
      typeof obj.analyticsConsent === 'boolean'
        ? obj.analyticsConsent
        : base.analyticsConsent,
    dataSharingOptIn:
      typeof obj.dataSharingOptIn === 'boolean'
        ? obj.dataSharingOptIn
        : base.dataSharingOptIn,
  };
}

export function togglePreferredCategory(
  current: readonly string[],
  slug: string,
): string[] {
  const clean = slug.trim().toLowerCase();
  if (!clean) return [...current];
  if (current.includes(clean)) {
    return current.filter((c) => c !== clean);
  }
  return [...current, clean].slice(0, 12);
}

export function filterVisibleNotifications(
  notifications: readonly PlatformNotification[],
  prefs: Pick<UserDiscoveryPreferences, 'notificationsEnabled' | 'appUpdateNotifications'>,
): PlatformNotification[] {
  if (!prefs.notificationsEnabled) return [];
  if (!prefs.appUpdateNotifications) {
    return notifications.filter((n) => n.category !== 'release');
  }
  return [...notifications];
}

export function appendRecentlyViewed(
  current: readonly RecentlyViewedApp[],
  entry: RecentlyViewedApp,
  trackingEnabled: boolean,
  maxItems = 8,
): RecentlyViewedApp[] {
  if (!trackingEnabled) return [...current];
  const deduped = current.filter((item) => item.appId !== entry.appId);
  return [entry, ...deduped].slice(0, Math.max(1, maxItems));
}

export function appendRecentSearch(
  current: readonly string[],
  term: string,
  saveEnabled: boolean,
  maxItems = 6,
): string[] {
  if (!saveEnabled) return [...current];
  const clean = term.trim();
  if (clean.length < 2) return [...current];
  return [clean, ...current.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(
    0,
    Math.max(1, maxItems),
  );
}

function emitPrefsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PREFS_UPDATED_EVENT));
  }
}

export function loadUserPreferences(
  fallback: Partial<UserDiscoveryPreferences> = {},
): UserDiscoveryPreferences {
  if (typeof window === 'undefined') return sanitizePreferences(null, fallback);
  try {
    const raw = localStorage.getItem(USER_PREFS_KEY);
    if (!raw) return sanitizePreferences(null, fallback);
    return sanitizePreferences(JSON.parse(raw), fallback);
  } catch {
    return sanitizePreferences(null, fallback);
  }
}

export function saveUserPreferences(prefs: UserDiscoveryPreferences): UserDiscoveryPreferences {
  const clean = sanitizePreferences(prefs);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(USER_PREFS_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
    emitPrefsUpdated();
  }
  return clean;
}

export function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCH_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === 'string').slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(term: string): string[] {
  const prefs = loadUserPreferences();
  const current = loadRecentSearches();
  const next = appendRecentSearch(current, term, prefs.saveSearchHistory);
  if (typeof window !== 'undefined' && prefs.saveSearchHistory && next !== current) {
    try {
      localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
    emitPrefsUpdated();
  }
  return next;
}

export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(RECENT_SEARCH_KEY);
  } catch {
    // ignore
  }
  emitPrefsUpdated();
}

export function loadRecentlyViewed(): RecentlyViewedApp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentlyViewedApp =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as RecentlyViewedApp).appId === 'string' &&
          typeof (item as RecentlyViewedApp).slug === 'string' &&
          typeof (item as RecentlyViewedApp).name === 'string',
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(entry: RecentlyViewedApp): RecentlyViewedApp[] {
  const prefs = loadUserPreferences();
  const current = loadRecentlyViewed();
  if (!prefs.trackRecentlyViewed) return current;
  const next = appendRecentlyViewed(current, entry, true);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    emitPrefsUpdated();
  }
  return next;
}

export function clearRecentlyViewed(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // ignore
  }
  emitPrefsUpdated();
}

export function clearAllLocalUserActivity(): void {
  clearRecentSearches();
  clearRecentlyViewed();
}

export function buildUserDataExport(input: {
  profile: Record<string, unknown> | null;
  developerRecord: Record<string, unknown> | null;
  savedApps: unknown[];
  downloadHistory: unknown[];
  reviews: unknown[];
  preferences: UserDiscoveryPreferences;
  recentSearches: string[];
  recentlyViewed: RecentlyViewedApp[];
}): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      platform: 'MARUF APP STORE',
      retentionNotice:
        'Immutable security audit logs, completed payment records, and moderation/abuse reports may be retained where required for security, legal, or accounting purposes.',
      account: input.profile,
      developerProfile: input.developerRecord,
      savedApps: input.savedApps,
      downloadHistory: input.downloadHistory,
      reviews: input.reviews,
      localPreferences: input.preferences,
      localSearchHistory: input.recentSearches,
      localRecentlyViewed: input.recentlyViewed,
    },
    null,
    2,
  );
}
