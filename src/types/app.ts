export type AppStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'published'
  | 'rejected'
  | 'suspended'
  | 'archived';

export type ExternalSourceType =
  | 'official_site'
  | 'github_release'
  | 'authorized_mirror'
  | 'other_authorized';

export type LinkHealth = 'ok' | 'reported' | 'dead';

export interface ExternalDownload {
  url: string;
  hostDomain: string;
  sourceLabel: string;
  sourceType: ExternalSourceType;
  authorizationNote: string;
  linkHealth: LinkHealth;
  lastVerifiedAt: string;
}

export interface AppVersionInfo {
  versionName: string;
  versionCode: number;
  releasedAt: string;
  fileSizeLabel: string;
  minAndroid: string;
  changelog: string;
  sha256?: string;
}

export interface PendingAppChanges {
  name?: string;
  packageName?: string;
  appType?: 'app' | 'game';
  categorySlug?: string;
  iconGlyph?: string;
  tags?: string[];
  permissionsSummary?: string[];
  minAndroid?: string;
  ageRating?: string;
  sizeVerified?: boolean;
  authorizationNote?: string;
  alternativeNames?: string[];
  searchKeywords?: string[];
  externalDownloadUrl?: string;
  hostDomain?: string;
  sourceLabel?: string;
  sourceType?: ExternalSourceType;
  privacyPolicyUrl?: string;
  iconUrl?: string;
  heroImage?: string;
  screenshots?: string[];
  shortDescription?: string;
  fullDescription?: string;
  versionName?: string;
  versionCode?: number;
  fileSizeLabel?: string;
  changelog?: string;
  sha256?: string;
  submittedAt: string;
}

export interface AppVersionRecord {
  id: string;
  versionName: string;
  versionCode: number;
  externalUrl: string;
  hostDomain: string;
  fileSizeLabel: string;
  changelog: string;
  sha256?: string;
  status: 'pending_review' | 'approved' | 'rejected' | 'deprecated';
  createdAt: string;
}

export interface AppListing {
  id: string;
  slug: string;
  packageName: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  appType?: 'app' | 'game';
  categorySlug: string;
  tags: string[];
  iconGlyph: string;
  iconAccent?: string;
  iconUrl?: string;
  heroImage?: string;
  screenshots: string[];
  developerId: string;
  developerName: string;
  developerVerified: boolean;
  currentVersion: AppVersionInfo;
  externalDownload: ExternalDownload;
  privacyPolicyUrl?: string;
  permissionsSummary: string[];
  ageRating?: string;
  sizeVerified?: boolean;
  status: AppStatus;
  visible?: boolean;
  pendingChanges?: PendingAppChanges | null;
  rejectionReason?: string | null;
  adminNote?: string | null;
  featured: boolean;
  trending?: boolean;
  featuredRank: number | null;
  avgRating: number;
  ratingCount: number;
  clickCount: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  scheduledPublishAt?: string | null;
  alternativeNames?: string[];
  searchKeywords?: string[];
  searchTokens?: string[];
  previousStatus?: AppStatus | null;
  archivedAt?: string | null;
  deletedAt?: string | null;
  deletedBy?: string | null;
  softDeleted?: boolean;
}

export interface AppSubmissionRecord {
  id: string;
  appId: string;
  appName: string;
  packageName: string;
  developerId: string;
  developerName: string;
  submissionType: 'initial' | 'resubmission' | 'update';
  versionName: string;
  versionCode: number;
  externalUrl: string;
  status:
    | 'draft'
    | 'pending_review'
    | 'changes_requested'
    | 'approved'
    | 'rejected'
    | 'suspended'
    | 'restored';
  adminNote?: string;
  reviewedBy?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface AppReview {
  id: string;
  appId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  developerReply?: {
    text: string;
    repliedAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface WishlistItem {
  appId: string;
  slug: string;
  name: string;
  developerName: string;
  categorySlug: string;
  iconGlyph: string;
  iconUrl?: string;
  heroImage?: string;
  addedAt: string;
}

export interface DownloadLogEntry {
  id: string;
  appId: string;
  appName: string;
  appSlug: string;
  versionName: string;
  hostDomain: string;
  userId: string | null;
  createdAt: string;
}
