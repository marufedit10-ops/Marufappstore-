import type {
  AppListing,
  AppStatus,
  AppVersionInfo,
  ExternalDownload,
  ExternalSourceType,
  LinkHealth,
  PendingAppChanges,
} from '../types/app';
import type {
  AppOfTheDayConfig,
  FeatureFlags,
  HomepageSectionConfig,
  PlatformSettings,
  SearchConfig,
} from '../types/moderation';
import { MAX_HTTPS_URL_LENGTH } from './urlValidator';

const VALID_APP_STATUSES = new Set<AppStatus>([
  'draft',
  'pending_review',
  'changes_requested',
  'published',
  'rejected',
  'suspended',
  'archived',
]);

const VALID_SOURCE_TYPES = new Set<ExternalSourceType>([
  'official_site',
  'github_release',
  'authorized_mirror',
  'other_authorized',
]);

const VALID_LINK_HEALTH = new Set<LinkHealth>(['ok', 'reported', 'dead']);

const SHA256_REGEX = /^[a-fA-F0-9]{64}$/;
const HTTPS_URL_REGEX = /^https:\/\/[^\s]+$/;
const ASSET_MEDIA_REGEX = /^\/src\/assets\/[^\s]+$/;

const ALLOWED_APP_KEYS = new Set<string>([
  'id',
  'slug',
  'packageName',
  'name',
  'shortDescription',
  'fullDescription',
  'appType',
  'categorySlug',
  'tags',
  'iconGlyph',
  'iconAccent',
  'iconUrl',
  'heroImage',
  'screenshots',
  'developerId',
  'developerName',
  'developerVerified',
  'currentVersion',
  'externalDownload',
  'privacyPolicyUrl',
  'permissionsSummary',
  'ageRating',
  'sizeVerified',
  'status',
  'visible',
  'pendingChanges',
  'rejectionReason',
  'adminNote',
  'featured',
  'trending',
  'featuredRank',
  'avgRating',
  'ratingCount',
  'clickCount',
  'createdAt',
  'updatedAt',
  'publishedAt',
  'scheduledPublishAt',
  'alternativeNames',
  'searchKeywords',
  'searchTokens',
  'previousStatus',
  'archivedAt',
  'deletedAt',
  'deletedBy',
  'softDeleted',
]);

const ALLOWED_SETTINGS_KEYS = new Set<string>([
  'blockedDomains',
  'allowedDownloadDomains',
  'enforceDownloadAllowlist',
  'submissionsOpen',
  'announcementBanner',
  'maintenanceMode',
  'defaultTheme',
  'heroTitle',
  'heroSubtitle',
  'aboutIntro',
  'aboutMission',
  'supportEmail',
  'officialWebsite',
  'defaultSort',
  'enablePersonalizedRecommendations',
  'defaultReleaseNotifications',
  'featureFlags',
  'homepageSections',
  'appOfTheDay',
  'searchConfig',
]);

function isValidHttpsUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim().replace(/^https:\/\//i, 'https://');
  return (
    trimmed.length >= 12 &&
    trimmed.length <= MAX_HTTPS_URL_LENGTH &&
    HTTPS_URL_REGEX.test(trimmed)
  );
}

function normalizeOptionalHttpsUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim().replace(/^https:\/\//i, 'https://');
  return isValidHttpsUrl(trimmed) ? trimmed : undefined;
}

function normalizeOptionalMediaUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  const httpsUrl = normalizeOptionalHttpsUrl(trimmed);
  if (httpsUrl) return httpsUrl;
  if (trimmed.length >= 5 && trimmed.length <= 256 && ASSET_MEDIA_REGEX.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function clampString(val: unknown, fallback: string, minLen: number, maxLen: number): string {
  const base = typeof val === 'string' ? val.trim() : '';
  const chosen = base.length >= minLen ? base : fallback;
  return chosen.slice(0, maxLen);
}

function normalizeTimestamp(val: unknown, fallback: string): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.length >= 1 && trimmed.length <= 64) return trimmed;
  }
  return fallback.slice(0, 64);
}

function normalizeNullableTimestamp(val: unknown): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length >= 1 && trimmed.length <= 64 ? trimmed : null;
  }
  return null;
}

function normalizeNullableBoundedString(
  val: unknown,
  maxLen: number,
  minLen = 0,
): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.length < minLen) return null;
    return trimmed.slice(0, maxLen);
  }
  return null;
}

function normalizeStringArray(val: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(val)) return [];
  const out: string[] = [];
  for (const item of val) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    out.push(trimmed.slice(0, maxItemLen));
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeScreenshots(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const out: string[] = [];
  for (const item of val) {
    const safe = normalizeOptionalMediaUrl(item);
    if (!safe) continue;
    out.push(safe);
    if (out.length >= 8) break;
  }
  return out;
}

function sanitizeVersionInfo(raw: AppVersionInfo | undefined, nowIso: string): AppVersionInfo {
  const versionCodeNum = Number(raw?.versionCode);
  const safeVersionCode =
    Number.isFinite(versionCodeNum) && versionCodeNum >= 1 ? Math.floor(versionCodeNum) : 1;
  const sha = typeof raw?.sha256 === 'string' ? raw.sha256.trim() : '';

  const out: AppVersionInfo = {
    versionName: clampString(raw?.versionName, '1.0.0', 1, 40),
    versionCode: safeVersionCode,
    releasedAt: normalizeTimestamp(raw?.releasedAt, nowIso),
    fileSizeLabel: clampString(raw?.fileSizeLabel, 'Varies', 1, 40),
    minAndroid: clampString(raw?.minAndroid, 'Android 8+', 1, 40),
    changelog: clampString(raw?.changelog, '', 0, 1200),
  };
  if (SHA256_REGEX.test(sha)) {
    out.sha256 = sha;
  }
  return out;
}

function sanitizeExternalDownload(
  raw: ExternalDownload | undefined,
  nowIso: string,
): ExternalDownload {
  const url = normalizeOptionalHttpsUrl(raw?.url) || (typeof raw?.url === 'string' ? raw.url.trim() : '');
  const hostDomain = clampString(raw?.hostDomain, 'external.invalid', 3, 200);
  const sourceLabel = clampString(raw?.sourceLabel, hostDomain, 1, 120);
  const sourceType: ExternalSourceType =
    raw?.sourceType && VALID_SOURCE_TYPES.has(raw.sourceType)
      ? raw.sourceType
      : 'official_site';
  const authorizationNote = clampString(
    raw?.authorizationNote,
    'Direct HTTPS download link provided by the app publisher.',
    8,
    500,
  );
  const linkHealth: LinkHealth =
    raw?.linkHealth && VALID_LINK_HEALTH.has(raw.linkHealth) ? raw.linkHealth : 'ok';

  return {
    url,
    hostDomain,
    sourceLabel,
    sourceType,
    authorizationNote,
    linkHealth,
    lastVerifiedAt: normalizeTimestamp(raw?.lastVerifiedAt, nowIso),
  };
}

export function sanitizePendingChangesForFirestore(
  raw: PendingAppChanges | null | undefined,
  nowIso = new Date().toISOString(),
): PendingAppChanges | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;

  const out: PendingAppChanges = {
    submittedAt: normalizeTimestamp(raw.submittedAt, nowIso),
  };

  const extUrl = normalizeOptionalHttpsUrl(raw.externalDownloadUrl);
  if (extUrl) out.externalDownloadUrl = extUrl;

  if (typeof raw.hostDomain === 'string' && raw.hostDomain.trim().length >= 3) {
    out.hostDomain = raw.hostDomain.trim().slice(0, 200);
  }
  if (typeof raw.sourceLabel === 'string' && raw.sourceLabel.trim().length >= 1) {
    out.sourceLabel = raw.sourceLabel.trim().slice(0, 120);
  }
  if (raw.sourceType && VALID_SOURCE_TYPES.has(raw.sourceType)) {
    out.sourceType = raw.sourceType;
  }

  const privacyUrl = normalizeOptionalHttpsUrl(raw.privacyPolicyUrl);
  if (privacyUrl) out.privacyPolicyUrl = privacyUrl;

  const iconUrl = normalizeOptionalHttpsUrl(raw.iconUrl);
  if (iconUrl) out.iconUrl = iconUrl;

  const heroImage = normalizeOptionalMediaUrl(raw.heroImage);
  if (heroImage) out.heroImage = heroImage;

  if (Array.isArray(raw.screenshots)) {
    const cleanShots = normalizeScreenshots(raw.screenshots);
    if (cleanShots.length > 0) out.screenshots = cleanShots;
  }

  if (typeof raw.shortDescription === 'string' && raw.shortDescription.trim().length >= 10) {
    out.shortDescription = raw.shortDescription.trim().slice(0, 160);
  }
  if (typeof raw.fullDescription === 'string' && raw.fullDescription.trim().length >= 1) {
    out.fullDescription = raw.fullDescription.trim().slice(0, 3000);
  }
  if (typeof raw.versionName === 'string' && raw.versionName.trim().length >= 1) {
    out.versionName = raw.versionName.trim().slice(0, 40);
  }
  if (raw.versionCode !== undefined) {
    const vc = Number(raw.versionCode);
    if (Number.isFinite(vc) && vc >= 1) {
      out.versionCode = Math.floor(vc);
    }
  }
  if (typeof raw.fileSizeLabel === 'string' && raw.fileSizeLabel.trim().length >= 1) {
    out.fileSizeLabel = raw.fileSizeLabel.trim().slice(0, 40);
  }
  if (typeof raw.changelog === 'string') {
    out.changelog = raw.changelog.trim().slice(0, 1200);
  }
  if (typeof raw.sha256 === 'string' && SHA256_REGEX.test(raw.sha256.trim())) {
    out.sha256 = raw.sha256.trim();
  }

  return out;
}

/**
 * Strips legacy/unknown keys and enforces every type & length constraint checked by
 * Firestore's `isValidAppListing` rule so full-document updates never fail on stale fields.
 */
export function sanitizeAppForFirestore(app: AppListing): AppListing {
  const nowIso = new Date().toISOString();
  const safeName = clampString(app.name, 'Untitled App', 2, 80);
  const safeShortDesc = clampString(
    app.shortDescription,
    `${safeName} Android release listing.`.slice(0, 160),
    10,
    160,
  );
  const safeFullDesc = clampString(app.fullDescription, safeShortDesc, 1, 3000);
  const safeSlug = clampString(app.slug, 'app', 1, 80);
  const safePackageName = clampString(app.packageName, 'com.maruf.app', 3, 140);
  const safeCategorySlug = clampString(app.categorySlug, 'tools', 2, 40);
  const safeIconGlyph = clampString(app.iconGlyph, 'layers', 2, 40);
  const safeDevId = clampString(app.developerId, 'unknown-developer', 1, 128);
  const safeDevName = clampString(app.developerName, 'Publisher', 2, 100);
  const safeStatus: AppStatus = VALID_APP_STATUSES.has(app.status) ? app.status : 'draft';

  const avgNum = Number(app.avgRating);
  const safeAvgRating = Number.isFinite(avgNum) ? Math.min(5, Math.max(0, avgNum)) : 0;
  const ratingCnt = Number(app.ratingCount);
  const safeRatingCount = Number.isFinite(ratingCnt) && ratingCnt >= 0 ? Math.floor(ratingCnt) : 0;
  const clickCnt = Number(app.clickCount);
  const safeClickCount = Number.isFinite(clickCnt) && clickCnt >= 0 ? Math.floor(clickCnt) : 0;

  let safeFeaturedRank: number | null = null;
  if (app.featuredRank !== null && app.featuredRank !== undefined) {
    const rankNum = Number(app.featuredRank);
    if (Number.isFinite(rankNum) && rankNum >= 1 && rankNum <= 100) {
      safeFeaturedRank = Math.floor(rankNum);
    }
  }

  const raw: Record<string, unknown> = {
    id: clampString(app.id, 'app-unknown', 1, 128),
    slug: safeSlug,
    packageName: safePackageName,
    name: safeName,
    shortDescription: safeShortDesc,
    fullDescription: safeFullDesc,
    categorySlug: safeCategorySlug,
    tags: normalizeStringArray(app.tags, 10, 40),
    iconGlyph: safeIconGlyph,
    screenshots: normalizeScreenshots(app.screenshots),
    developerId: safeDevId,
    developerName: safeDevName,
    developerVerified: Boolean(app.developerVerified),
    currentVersion: sanitizeVersionInfo(app.currentVersion, nowIso),
    externalDownload: sanitizeExternalDownload(app.externalDownload, nowIso),
    permissionsSummary: normalizeStringArray(app.permissionsSummary, 20, 120),
    status: safeStatus,
    featured: Boolean(app.featured),
    featuredRank: safeFeaturedRank,
    avgRating: safeAvgRating,
    ratingCount: safeRatingCount,
    clickCount: safeClickCount,
    createdAt: normalizeTimestamp(app.createdAt, nowIso),
    updatedAt: normalizeTimestamp(app.updatedAt, nowIso),
    publishedAt: normalizeNullableTimestamp(app.publishedAt) ?? null,
  };

  if (app.appType === 'app' || app.appType === 'game') {
    raw.appType = app.appType;
  }
  if (typeof app.iconAccent === 'string') {
    const accent = app.iconAccent.trim();
    if (accent.length >= 3 && accent.length <= 24) {
      raw.iconAccent = accent;
    }
  }
  const safeIconUrl = normalizeOptionalHttpsUrl(app.iconUrl);
  if (safeIconUrl) raw.iconUrl = safeIconUrl;

  const safeHeroImage = normalizeOptionalMediaUrl(app.heroImage);
  if (safeHeroImage) raw.heroImage = safeHeroImage;

  const safePrivacyUrl = normalizeOptionalHttpsUrl(app.privacyPolicyUrl);
  if (safePrivacyUrl) raw.privacyPolicyUrl = safePrivacyUrl;

  if (typeof app.ageRating === 'string') {
    const ar = app.ageRating.trim();
    if (ar.length >= 1 && ar.length <= 20) {
      raw.ageRating = ar;
    }
  }
  if (typeof app.sizeVerified === 'boolean') raw.sizeVerified = app.sizeVerified;
  if (typeof app.visible === 'boolean') raw.visible = app.visible;
  if (typeof app.trending === 'boolean') raw.trending = app.trending;
  if (typeof app.softDeleted === 'boolean') raw.softDeleted = app.softDeleted;

  const cleanPending = sanitizePendingChangesForFirestore(app.pendingChanges, nowIso);
  if (cleanPending !== undefined) raw.pendingChanges = cleanPending;

  const cleanRejection = normalizeNullableBoundedString(app.rejectionReason, 600);
  if (cleanRejection !== undefined) raw.rejectionReason = cleanRejection;

  const cleanAdminNote = normalizeNullableBoundedString(app.adminNote, 600);
  if (cleanAdminNote !== undefined) raw.adminNote = cleanAdminNote;

  const cleanScheduled = normalizeNullableTimestamp(app.scheduledPublishAt);
  if (cleanScheduled !== undefined) raw.scheduledPublishAt = cleanScheduled;

  if (Array.isArray(app.alternativeNames)) {
    raw.alternativeNames = normalizeStringArray(app.alternativeNames, 30, 80);
  }
  if (Array.isArray(app.searchKeywords)) {
    raw.searchKeywords = normalizeStringArray(app.searchKeywords, 50, 60);
  }
  if (Array.isArray(app.searchTokens)) {
    raw.searchTokens = normalizeStringArray(app.searchTokens, 160, 60);
  }

  if (app.previousStatus === null) {
    raw.previousStatus = null;
  } else if (app.previousStatus && VALID_APP_STATUSES.has(app.previousStatus)) {
    raw.previousStatus = app.previousStatus;
  }

  const cleanArchivedAt = normalizeNullableTimestamp(app.archivedAt);
  if (cleanArchivedAt !== undefined) raw.archivedAt = cleanArchivedAt;

  const cleanDeletedAt = normalizeNullableTimestamp(app.deletedAt);
  if (cleanDeletedAt !== undefined) raw.deletedAt = cleanDeletedAt;

  const cleanDeletedBy = normalizeNullableBoundedString(app.deletedBy, 128, 1);
  if (cleanDeletedBy !== undefined) raw.deletedBy = cleanDeletedBy;

  // Enforce allowlist defensively
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (ALLOWED_APP_KEYS.has(k) && v !== undefined) {
      out[k] = v;
    }
  }
  return out as unknown as AppListing;
}

function clampMapKeys<T extends object>(
  raw: T | undefined,
  maxKeys: number,
): T | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([, value]) => value !== undefined)
    .slice(0, maxKeys);
  return Object.fromEntries(entries) as T;
}

/**
 * Strips unknown keys and enforces every type & length bound in Firestore's
 * `isValidPlatformSettings` rule.
 */
export function sanitizeSettingsForFirestore(settings: PlatformSettings): PlatformSettings {
  const blockedDomains = Array.from(
    new Set(normalizeStringArray(settings.blockedDomains, 100, 120).map((d) => d.toLowerCase())),
  );
  const allowedDownloadDomains = Array.from(
    new Set(
      normalizeStringArray(settings.allowedDownloadDomains, 100, 120).map((d) => d.toLowerCase()),
    ),
  );

  const safeWebsite =
    typeof settings.officialWebsite === 'string' && settings.officialWebsite.trim().length > 0
      ? normalizeOptionalHttpsUrl(settings.officialWebsite) || ''
      : '';

  const raw: Record<string, unknown> = {
    blockedDomains,
    allowedDownloadDomains,
    enforceDownloadAllowlist: Boolean(settings.enforceDownloadAllowlist),
    submissionsOpen: typeof settings.submissionsOpen === 'boolean' ? settings.submissionsOpen : true,
    announcementBanner: clampString(settings.announcementBanner, '', 0, 240),
    maintenanceMode: Boolean(settings.maintenanceMode),
    defaultTheme: settings.defaultTheme === 'light' ? 'light' : 'dark',
    heroTitle: clampString(settings.heroTitle, '', 0, 120),
    heroSubtitle: clampString(settings.heroSubtitle, '', 0, 240),
    aboutIntro: clampString(settings.aboutIntro, '', 0, 600),
    aboutMission: clampString(settings.aboutMission, '', 0, 600),
    supportEmail: clampString(settings.supportEmail, '', 0, 120),
    officialWebsite: safeWebsite,
    defaultSort:
      settings.defaultSort === 'rating' || settings.defaultSort === 'recent'
        ? settings.defaultSort
        : 'popular',
    enablePersonalizedRecommendations:
      typeof settings.enablePersonalizedRecommendations === 'boolean'
        ? settings.enablePersonalizedRecommendations
        : true,
    defaultReleaseNotifications:
      typeof settings.defaultReleaseNotifications === 'boolean'
        ? settings.defaultReleaseNotifications
        : true,
  };

  const cleanFlags = clampMapKeys<Partial<FeatureFlags>>(settings.featureFlags, 16);
  if (cleanFlags) raw.featureFlags = cleanFlags;

  if (Array.isArray(settings.homepageSections)) {
    raw.homepageSections = settings.homepageSections.slice(0, 16) as HomepageSectionConfig[];
  }

  const cleanAotd = clampMapKeys<AppOfTheDayConfig>(settings.appOfTheDay, 6);
  if (cleanAotd) raw.appOfTheDay = cleanAotd;

  const cleanSearch = clampMapKeys<SearchConfig>(settings.searchConfig, 8);
  if (cleanSearch) raw.searchConfig = cleanSearch;

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (ALLOWED_SETTINGS_KEYS.has(k) && v !== undefined) {
      out[k] = v;
    }
  }
  return out as unknown as PlatformSettings;
}

export interface DiagnosticAuthContext {
  isSignedIn?: boolean;
  emailVerified?: boolean | null;
  userRole?: string | null;
}

/**
 * Mirrors firestore.rules isValidAppListing checks so permission denials on app writes
 * immediately name the exact violating field (if any) without logging PII or secrets.
 */
export function findAppRuleViolation(app: AppListing): string | null {
  const rec = app as unknown as Record<string, unknown>;
  const id = rec.id;
  if (typeof id !== 'string' || id.length < 1 || id.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return 'id';
  }
  const strRange = (key: string, min: number, max: number): boolean => {
    const v = rec[key];
    return typeof v === 'string' && v.length >= min && v.length <= max;
  };
  if (!strRange('slug', 1, 80)) return 'slug';
  if (!strRange('packageName', 3, 140)) return 'packageName';
  if (!strRange('name', 2, 80)) return 'name';
  if (!strRange('shortDescription', 10, 160)) return 'shortDescription';
  if (!strRange('fullDescription', 1, 3000)) return 'fullDescription';
  if (!strRange('categorySlug', 2, 40)) return 'categorySlug';
  if (!strRange('iconGlyph', 2, 40)) return 'iconGlyph';
  if (!strRange('developerId', 1, 128)) return 'developerId';
  if (!strRange('developerName', 2, 100)) return 'developerName';
  if (typeof rec.developerVerified !== 'boolean') return 'developerVerified';
  if (typeof rec.status !== 'string' || !VALID_APP_STATUSES.has(rec.status as AppStatus)) return 'status';
  if (typeof rec.featured !== 'boolean') return 'featured';
  if (typeof rec.avgRating !== 'number' || !Number.isFinite(rec.avgRating) || rec.avgRating < 0 || rec.avgRating > 5) return 'avgRating';
  if (typeof rec.ratingCount !== 'number' || !Number.isInteger(rec.ratingCount) || rec.ratingCount < 0) return 'ratingCount';
  if (typeof rec.clickCount !== 'number' || !Number.isInteger(rec.clickCount) || rec.clickCount < 0) return 'clickCount';
  if (!strRange('createdAt', 1, 64)) return 'createdAt';
  if (!strRange('updatedAt', 1, 64)) return 'updatedAt';

  const ver = rec.currentVersion as Record<string, unknown> | undefined;
  if (!ver || typeof ver !== 'object') return 'currentVersion';
  if (typeof ver.versionName !== 'string' || ver.versionName.length < 1 || ver.versionName.length > 40) return 'currentVersion.versionName';
  if (typeof ver.versionCode !== 'number' || !Number.isInteger(ver.versionCode) || ver.versionCode < 1) return 'currentVersion.versionCode';
  if (typeof ver.releasedAt !== 'string' || ver.releasedAt.length < 1 || ver.releasedAt.length > 64) return 'currentVersion.releasedAt';
  if (typeof ver.fileSizeLabel !== 'string' || ver.fileSizeLabel.length < 1 || ver.fileSizeLabel.length > 40) return 'currentVersion.fileSizeLabel';
  if (typeof ver.minAndroid !== 'string' || ver.minAndroid.length < 1 || ver.minAndroid.length > 40) return 'currentVersion.minAndroid';
  if (typeof ver.changelog !== 'string' || ver.changelog.length > 1200) return 'currentVersion.changelog';
  if ('sha256' in ver && (typeof ver.sha256 !== 'string' || ver.sha256.length !== 64)) return 'currentVersion.sha256';

  const ext = rec.externalDownload as Record<string, unknown> | undefined;
  if (!ext || typeof ext !== 'object') return 'externalDownload';
  if (!isValidHttpsUrl(ext.url)) return 'externalDownload.url';
  if (typeof ext.hostDomain !== 'string' || ext.hostDomain.length < 3 || ext.hostDomain.length > 200) return 'externalDownload.hostDomain';
  if (typeof ext.sourceLabel !== 'string' || ext.sourceLabel.length < 1 || ext.sourceLabel.length > 120) return 'externalDownload.sourceLabel';
  if (typeof ext.sourceType !== 'string' || !VALID_SOURCE_TYPES.has(ext.sourceType as ExternalSourceType)) return 'externalDownload.sourceType';
  if (typeof ext.authorizationNote !== 'string' || ext.authorizationNote.length < 8 || ext.authorizationNote.length > 500) return 'externalDownload.authorizationNote';
  if (typeof ext.linkHealth !== 'string' || !VALID_LINK_HEALTH.has(ext.linkHealth as LinkHealth)) return 'externalDownload.linkHealth';
  if (typeof ext.lastVerifiedAt !== 'string' || ext.lastVerifiedAt.length < 1 || ext.lastVerifiedAt.length > 64) return 'externalDownload.lastVerifiedAt';

  if ('iconUrl' in rec && !isValidHttpsUrl(rec.iconUrl)) return 'iconUrl';
  if ('privacyPolicyUrl' in rec && !isValidHttpsUrl(rec.privacyPolicyUrl)) return 'privacyPolicyUrl';
  if ('heroImage' in rec && !normalizeOptionalMediaUrl(rec.heroImage)) return 'heroImage';
  if ('screenshots' in rec) {
    if (!Array.isArray(rec.screenshots) || rec.screenshots.length > 8) return 'screenshots';
    if (rec.screenshots.length > 0) {
      if (!normalizeOptionalMediaUrl(rec.screenshots[0])) return 'screenshots[0]';
      if (!normalizeOptionalMediaUrl(rec.screenshots[rec.screenshots.length - 1])) return 'screenshots[last]';
    }
  }
  if ('tags' in rec && (!Array.isArray(rec.tags) || rec.tags.length > 10)) return 'tags';
  if ('permissionsSummary' in rec && (!Array.isArray(rec.permissionsSummary) || rec.permissionsSummary.length > 20)) return 'permissionsSummary';
  if ('searchTokens' in rec && (!Array.isArray(rec.searchTokens) || rec.searchTokens.length > 160)) return 'searchTokens';
  if ('alternativeNames' in rec && (!Array.isArray(rec.alternativeNames) || rec.alternativeNames.length > 30)) return 'alternativeNames';
  if ('searchKeywords' in rec && (!Array.isArray(rec.searchKeywords) || rec.searchKeywords.length > 50)) return 'searchKeywords';
  if ('ageRating' in rec && (typeof rec.ageRating !== 'string' || rec.ageRating.length < 1 || rec.ageRating.length > 20)) return 'ageRating';
  if ('iconAccent' in rec && (typeof rec.iconAccent !== 'string' || rec.iconAccent.length < 3 || rec.iconAccent.length > 24)) return 'iconAccent';
  if ('publishedAt' in rec && rec.publishedAt !== null && !strRange('publishedAt', 1, 64)) return 'publishedAt';
  if ('featuredRank' in rec && rec.featuredRank !== null && (typeof rec.featuredRank !== 'number' || !Number.isInteger(rec.featuredRank) || rec.featuredRank < 1 || rec.featuredRank > 100)) return 'featuredRank';

  for (const k of Object.keys(rec)) {
    if (!ALLOWED_APP_KEYS.has(k)) return `unknownKey:${k.slice(0, 32)}`;
  }
  return null;
}

/**
 * Formats Firestore errors into actionable messages. For permission-denied errors, includes
 * safe non-PII context (operation, document path, emailVerified boolean) so failures can be
 * pinpointed immediately without exposing emails, UIDs, or tokens.
 */
export function formatFirestoreErrorMessage(
  err: unknown,
  fallback: string,
  authCtx?: DiagnosticAuthContext,
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;

  let message = raw;
  let opType: string | null = null;
  let docPath: string | null = null;
  let emailVerified: boolean | null = authCtx?.emailVerified ?? null;
  let diagnostic: string | null = null;

  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as {
        error?: unknown;
        operationType?: unknown;
        path?: unknown;
        diagnostic?: unknown;
        authInfo?: { emailVerified?: unknown };
      };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        message = parsed.error.trim();
      }
      if (typeof parsed.operationType === 'string' && parsed.operationType.trim()) {
        opType = parsed.operationType.trim().slice(0, 20);
      }
      if (typeof parsed.path === 'string' && parsed.path.trim()) {
        docPath = parsed.path.trim().slice(0, 180);
      }
      if (typeof parsed.diagnostic === 'string' && parsed.diagnostic.trim()) {
        diagnostic = parsed.diagnostic.trim().slice(0, 180);
      }
      if (typeof parsed.authInfo?.emailVerified === 'boolean') {
        emailVerified = parsed.authInfo.emailVerified;
      }
    } catch {
      return fallback;
    }
  }

  const lower = message.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission_denied')
  ) {
    const details: string[] = [];
    if (opType || docPath) {
      details.push([opType, docPath].filter(Boolean).join(' '));
    }
    if (emailVerified !== null) {
      details.push(`emailVerified=${emailVerified}`);
    }
    if (authCtx?.userRole) {
      details.push(`role=${authCtx.userRole}`);
    }
    if (diagnostic) {
      details.push(diagnostic);
    }
    const suffix = details.length > 0 ? ` (${details.join(', ')})` : '';
    return `Permission denied by database security rules${suffix}. Verify your account role, email verification status, and required fields.`;
  }

  if (
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('could not reach')
  ) {
    return 'Unable to reach database right now. Check your internet connection and try again.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Database daily quota exceeded. Please try again after quota resets.';
  }
  return message.length > 220 ? fallback : message;
}
