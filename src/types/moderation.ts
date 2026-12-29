export type ReportType =
  | 'broken_link'
  | 'unauthorized_link'
  | 'malware_suspicion'
  | 'fake_app'
  | 'copyright_dmca'
  | 'other';

export interface AppReport {
  id: string;
  appId: string;
  appName: string;
  appSlug: string;
  reporterId: string;
  reporterName: string;
  type: ReportType;
  details: string;
  evidenceUrl?: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  resolvedBy?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: 'app' | 'developer' | 'report' | 'settings' | 'user' | 'notification' | 'promotion';
  targetId: string;
  summary: string;
  result?: 'success' | 'denied' | 'warning';
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface PlatformNotification {
  id: string;
  title: string;
  body: string;
  category: 'release' | 'security' | 'announcement';
  linkPath?: string;
  createdAt: string;
}

export type DiscoverySortOption = 'popular' | 'rating' | 'recent';

export interface FeatureFlags {
  aiAssistant: boolean;
  appComparison: boolean;
  appOfTheDay: boolean;
  curatedCollections: boolean;
  updateTimeline: boolean;
  userCollections: boolean;
  developerPortfolio: boolean;
  communityRequests: boolean;
  scheduledPublishing: boolean;
}

export type HomepageSectionKey =
  | 'hero'
  | 'home_banner'
  | 'app_of_the_day'
  | 'popular_orbs'
  | 'hot_picks'
  | 'curated_collections'
  | 'recently_updated'
  | 'fresh_releases'
  | 'discovery_hub';

export interface HomepageSectionConfig {
  key: HomepageSectionKey;
  label: string;
  enabled: boolean;
  order: number;
}

export interface AppOfTheDayConfig {
  appId: string | null;
  tagline?: string;
  featuredDate?: string;
}

export interface CuratedCollection {
  id: string;
  title: string;
  description: string;
  appIds: string[];
  accent?: 'gold' | 'silver';
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type FeatureRequestStatus = 'open' | 'planned' | 'in_progress' | 'completed' | 'declined';

export interface FeatureRequestRecord {
  id: string;
  title: string;
  details: string;
  category: 'feature' | 'app_request' | 'security' | 'ui' | 'other';
  authorId: string;
  authorName: string;
  status: FeatureRequestStatus;
  adminNote?: string;
  voterIds: string[];
  voteCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserCustomCollection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  appIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SearchRankingWeights {
  exactName: number;
  prefixName: number;
  partialName: number;
  alternativeName: number;
  keyword: number;
  category: number;
  typoFuzzy: number;
  ratingBoost: number;
  popularityBoost: number;
}

export interface SearchSynonymGroup {
  id: string;
  canonical: string;
  terms: string[];
}

export interface SearchConfig {
  synonyms: SearchSynonymGroup[];
  categoryKeywords: Record<string, string[]>;
  rankingWeights: SearchRankingWeights;
  updatedAt?: string;
}

export interface SearchQueryStat {
  id: string;
  query: string;
  normalizedQuery: string;
  count: number;
  zeroResultCount: number;
  lastSearchedAt: string;
}

export interface PlatformSettings {
  blockedDomains: string[];
  allowedDownloadDomains?: string[];
  enforceDownloadAllowlist?: boolean;
  submissionsOpen: boolean;
  announcementBanner: string;
  maintenanceMode?: boolean;
  defaultTheme?: 'dark' | 'light';
  heroTitle?: string;
  heroSubtitle?: string;
  aboutIntro?: string;
  aboutMission?: string;
  supportEmail?: string;
  officialWebsite?: string;
  defaultSort?: DiscoverySortOption;
  enablePersonalizedRecommendations?: boolean;
  defaultReleaseNotifications?: boolean;
  featureFlags?: Partial<FeatureFlags>;
  homepageSections?: HomepageSectionConfig[];
  appOfTheDay?: AppOfTheDayConfig;
  searchConfig?: SearchConfig;
}
