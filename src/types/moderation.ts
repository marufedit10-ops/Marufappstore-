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
}
