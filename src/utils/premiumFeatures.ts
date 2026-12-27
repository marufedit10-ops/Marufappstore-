import type { AppListing } from '../types/app';
import type {
  AppOfTheDayConfig,
  FeatureFlags,
  HomepageSectionConfig,
  HomepageSectionKey,
} from '../types/moderation';
import { inferAppType, isAppVisible } from './catalog';

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  aiAssistant: true,
  appComparison: true,
  appOfTheDay: true,
  curatedCollections: true,
  updateTimeline: true,
  userCollections: true,
  developerPortfolio: true,
  communityRequests: true,
  scheduledPublishing: true,
};

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  { key: 'hero', label: 'Hero Banner', enabled: true, order: 0 },
  { key: 'home_banner', label: 'Sponsored Banner', enabled: true, order: 1 },
  { key: 'app_of_the_day', label: 'App of the Day', enabled: true, order: 2 },
  { key: 'popular_orbs', label: 'Popular Categories', enabled: true, order: 3 },
  { key: 'hot_picks', label: 'Hot Picks & Spotlight', enabled: true, order: 4 },
  { key: 'curated_collections', label: 'Curated Collections', enabled: true, order: 5 },
  { key: 'recently_updated', label: 'Recently Updated', enabled: true, order: 6 },
  { key: 'fresh_releases', label: 'Fresh Releases', enabled: true, order: 7 },
  { key: 'discovery_hub', label: 'Quick Discovery Links', enabled: true, order: 8 },
];

export function mergeFeatureFlags(raw?: Partial<FeatureFlags> | null): FeatureFlags {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FEATURE_FLAGS };
  return {
    aiAssistant: typeof raw.aiAssistant === 'boolean' ? raw.aiAssistant : DEFAULT_FEATURE_FLAGS.aiAssistant,
    appComparison: typeof raw.appComparison === 'boolean' ? raw.appComparison : DEFAULT_FEATURE_FLAGS.appComparison,
    appOfTheDay: typeof raw.appOfTheDay === 'boolean' ? raw.appOfTheDay : DEFAULT_FEATURE_FLAGS.appOfTheDay,
    curatedCollections:
      typeof raw.curatedCollections === 'boolean' ? raw.curatedCollections : DEFAULT_FEATURE_FLAGS.curatedCollections,
    updateTimeline:
      typeof raw.updateTimeline === 'boolean' ? raw.updateTimeline : DEFAULT_FEATURE_FLAGS.updateTimeline,
    userCollections:
      typeof raw.userCollections === 'boolean' ? raw.userCollections : DEFAULT_FEATURE_FLAGS.userCollections,
    developerPortfolio:
      typeof raw.developerPortfolio === 'boolean' ? raw.developerPortfolio : DEFAULT_FEATURE_FLAGS.developerPortfolio,
    communityRequests:
      typeof raw.communityRequests === 'boolean' ? raw.communityRequests : DEFAULT_FEATURE_FLAGS.communityRequests,
    scheduledPublishing:
      typeof raw.scheduledPublishing === 'boolean' ? raw.scheduledPublishing : DEFAULT_FEATURE_FLAGS.scheduledPublishing,
  };
}

export function normalizeHomepageSections(
  raw?: readonly HomepageSectionConfig[] | null,
): HomepageSectionConfig[] {
  const byKey = new Map<HomepageSectionKey, HomepageSectionConfig>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item.key !== 'string') continue;
      const def = DEFAULT_HOMEPAGE_SECTIONS.find((d) => d.key === item.key);
      if (!def) continue;
      byKey.set(def.key, {
        key: def.key,
        label: def.label,
        enabled: typeof item.enabled === 'boolean' ? item.enabled : def.enabled,
        order: typeof item.order === 'number' && Number.isFinite(item.order) ? item.order : def.order,
      });
    }
  }
  const merged = DEFAULT_HOMEPAGE_SECTIONS.map((def) => byKey.get(def.key) || { ...def });
  return merged
    .sort((a, b) => a.order - b.order)
    .map((item, idx) => ({ ...item, order: idx }));
}

export function moveHomepageSection(
  sections: readonly HomepageSectionConfig[],
  key: HomepageSectionKey,
  direction: 'up' | 'down',
): HomepageSectionConfig[] {
  const sorted = normalizeHomepageSections(sections);
  const idx = sorted.findIndex((s) => s.key === key);
  if (idx < 0) return sorted;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return sorted;
  const copy = [...sorted];
  const temp = copy[idx];
  copy[idx] = copy[swapIdx];
  copy[swapIdx] = temp;
  return copy.map((item, i) => ({ ...item, order: i }));
}

/**
 * Checks whether a published listing has passed its optional scheduledPublishAt gate.
 */
export function isAppScheduledLive(
  app: Pick<AppListing, 'status' | 'visible' | 'scheduledPublishAt'>,
  nowMs = Date.now(),
  scheduledPublishingEnabled = true,
): boolean {
  if (!isAppVisible(app)) return false;
  if (!scheduledPublishingEnabled || !app.scheduledPublishAt) return true;
  const ts = Date.parse(app.scheduledPublishAt);
  if (Number.isNaN(ts)) return true;
  return ts <= nowMs;
}

export function resolveAppOfTheDay(
  apps: readonly AppListing[],
  config?: AppOfTheDayConfig | null,
  nowMs = Date.now(),
): { app: AppListing; tagline: string; isManual: boolean } | null {
  const live = apps.filter((a) => isAppScheduledLive(a, nowMs));
  if (live.length === 0) return null;

  if (config?.appId) {
    const picked = live.find((a) => a.id === config.appId);
    if (picked) {
      return {
        app: picked,
        tagline: config.tagline?.trim() || picked.shortDescription,
        isManual: true,
      };
    }
  }

  const featured = live
    .filter((a) => a.featured || a.trending)
    .sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0) || (b.clickCount || 0) - (a.clickCount || 0));
  const fallback = featured[0] || [...live].sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0))[0];
  return fallback
    ? {
        app: fallback,
        tagline: fallback.shortDescription,
        isManual: false,
      }
    : null;
}

export interface ComparisonRow {
  key: string;
  label: string;
  values: string[];
}

export function buildAppComparison(apps: readonly AppListing[]): ComparisonRow[] {
  const selected = apps.slice(0, 4);
  if (selected.length === 0) return [];
  return [
    { key: 'type', label: 'Type', values: selected.map((a) => (inferAppType(a) === 'game' ? 'Game' : 'App')) },
    { key: 'category', label: 'Category', values: selected.map((a) => a.categorySlug) },
    { key: 'version', label: 'Version', values: selected.map((a) => `v${a.currentVersion.versionName}`) },
    { key: 'size', label: 'Reported Size', values: selected.map((a) => a.currentVersion.fileSizeLabel || 'Varies') },
    { key: 'android', label: 'Min Android', values: selected.map((a) => a.currentVersion.minAndroid || 'Not specified') },
    {
      key: 'rating',
      label: 'Avg Rating',
      values: selected.map((a) =>
        a.ratingCount > 0 ? `${a.avgRating.toFixed(1)} ★ (${a.ratingCount})` : 'No ratings yet',
      ),
    },
    { key: 'clicks', label: 'Download Clicks', values: selected.map((a) => String(a.clickCount || 0)) },
    {
      key: 'verified',
      label: 'Publisher Verified',
      values: selected.map((a) => (a.developerVerified ? 'Verified' : 'Unverified')),
    },
    { key: 'host', label: 'External Host', values: selected.map((a) => a.externalDownload.hostDomain || '—') },
    {
      key: 'sha256',
      label: 'SHA-256 Provided',
      values: selected.map((a) => (a.currentVersion.sha256 ? 'Yes' : 'No')),
    },
    {
      key: 'permissions',
      label: 'Permissions Count',
      values: selected.map((a) => String(a.permissionsSummary?.length || 0)),
    },
    { key: 'age', label: 'Age Rating', values: selected.map((a) => a.ageRating || '—') },
    { key: 'updated', label: 'Last Updated', values: selected.map((a) => a.updatedAt.slice(0, 10)) },
  ];
}

export interface TimelineEntry {
  appId: string;
  slug: string;
  name: string;
  iconUrl?: string;
  iconGlyph: string;
  categorySlug: string;
  versionName: string;
  changelog: string;
  updatedAt: string;
  developerName: string;
}

export function buildUpdateTimeline(apps: readonly AppListing[], limitCount = 24): TimelineEntry[] {
  return apps
    .filter((a) => isAppScheduledLive(a))
    .map((a) => ({
      appId: a.id,
      slug: a.slug,
      name: a.name,
      iconUrl: a.iconUrl,
      iconGlyph: a.iconGlyph,
      categorySlug: a.categorySlug,
      versionName: a.currentVersion.versionName,
      changelog: a.currentVersion.changelog || a.shortDescription,
      updatedAt: a.currentVersion.releasedAt || a.updatedAt,
      developerName: a.developerName,
    }))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, Math.max(1, limitCount));
}

export interface AssistantReply {
  summary: string;
  recommendations: AppListing[];
  followUps: string[];
  privacyNote: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'best', 'find', 'show', 'give', 'need', 'want',
  'app', 'apps', 'please', 'some', 'from', 'have', 'which', 'what', 'can', 'you', 'are', 'me', 'my',
  'ekta', 'bhalo', 'dao', 'chai', 'kono', 'ache',
]);

/**
 * Real-catalog AI App Assistant matcher.
 * Strictly reads actual published AppListing fields in memory and respects user privacy preferences.
 * Never fabricates app features, malware claims, or external API calls.
 */
export function answerCatalogQuery(
  rawQuery: string,
  apps: readonly AppListing[],
  options?: { personalized?: boolean; preferredCategories?: readonly string[] },
): AssistantReply {
  const query = rawQuery.trim().toLowerCase();
  const liveApps = apps.filter((a) => isAppScheduledLive(a));
  const privacyNote = options?.personalized
    ? 'Matches are generated locally from live MARUF APP STORE listings using your category preferences. No chat text leaves this browser.'
    : 'Matches are generated locally from live MARUF APP STORE listings only (personalization off). No chat text leaves this browser.';

  if (liveApps.length === 0) {
    return {
      summary: 'There are currently no published listings available to match.',
      recommendations: [],
      followUps: ['Browse categories later', 'Check Update Timeline'],
      privacyNote,
    };
  }

  const wantsGames = /\b(game|games|gaming|play|arcade|action)\b/.test(query);
  const wantsTopRated = /\b(top|best|highest|rated|rating|star|popular)\b/.test(query);
  const wantsVerified = /\b(verified|trusted|official|safe|sha|checksum)\b/.test(query);
  const wantsRecent = /\b(new|latest|recent|updated|fresh|update)\b/.test(query);

  const tokens = query
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const preferred = new Set(
    options?.personalized && Array.isArray(options.preferredCategories)
      ? options.preferredCategories.map((c) => c.toLowerCase())
      : [],
  );

  const scored = liveApps.map((app) => {
    let score = 0;
    const haystack = [
      app.name,
      app.shortDescription,
      app.fullDescription,
      app.categorySlug,
      app.developerName,
      ...(app.tags || []),
    ]
      .join(' ')
      .toLowerCase();

    for (const token of tokens) {
      if (app.name.toLowerCase().includes(token)) score += 6;
      else if (app.categorySlug.toLowerCase().includes(token)) score += 4;
      else if ((app.tags || []).some((t) => t.toLowerCase().includes(token))) score += 4;
      else if (haystack.includes(token)) score += 2;
    }

    if (wantsGames && inferAppType(app) === 'game') score += 5;
    if (wantsVerified && (app.developerVerified || app.currentVersion.sha256)) score += 4;
    if (wantsTopRated) score += (app.avgRating || 0) * 1.2;
    if (wantsRecent) {
      const ageDays = Math.max(0, (Date.now() - Date.parse(app.updatedAt)) / 86_400_000);
      score += Math.max(0, 6 - ageDays / 10);
    }
    if (preferred.has(app.categorySlug.toLowerCase())) score += 1.5;
    if (app.featured) score += 0.8;

    return { app, score };
  });

  const hasMatches = tokens.length === 0 || wantsGames || wantsTopRated || wantsVerified || wantsRecent
    ? true
    : scored.some((s) => s.score >= 2);

  const sorted = [...scored]
    .sort((a, b) => b.score - a.score || (b.app.avgRating || 0) - (a.app.avgRating || 0) || (b.app.clickCount || 0) - (a.app.clickCount || 0))
    .slice(0, 4);

  const recs = hasMatches
    ? sorted.filter((s) => (tokens.length > 0 && !wantsTopRated && !wantsRecent && !wantsGames && !wantsVerified ? s.score >= 2 : true)).map((s) => s.app)
    : [];

  if (recs.length === 0) {
    return {
      summary: `No published listings matched "${rawQuery.trim()}" directly. Try broader keywords, a category name, or explore our top-rated listings.`,
      recommendations: [...liveApps].sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0)).slice(0, 3),
      followUps: ['Show top rated apps', 'Find verified games', 'Recently updated releases'],
      privacyNote,
    };
  }

  const parts: string[] = [];
  if (wantsGames) parts.push('games');
  else if (wantsVerified) parts.push('verified listings (with publisher verification or SHA-256 checksum)');
  else if (wantsRecent) parts.push('recently updated listings');
  else if (wantsTopRated) parts.push('highest-rated listings');
  else if (tokens.length > 0) parts.push(`listings matching "${tokens.slice(0, 3).join(', ')}"`);
  else parts.push('popular published listings');

  return {
    summary: `Found ${recs.length} real catalog ${recs.length === 1 ? 'match' : 'matches'} for ${parts.join(' ')}. Only actual listing metadata is shown below.`,
    recommendations: recs,
    followUps: ['Verified publishers with SHA-256', 'Recently updated apps', 'Compare top 2 games'],
    privacyNote,
  };
}
