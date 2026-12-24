export type UserRole = 'user' | 'developer' | 'admin';

export type DeveloperStatus = 'none' | 'pending' | 'approved' | 'suspended';

export type DeveloperAccountStatus = 'active' | 'suspended';

export type DeveloperType = 'individual' | 'organization';

export interface DeveloperSocialLinks {
  github?: string;
  twitter?: string;
  youtube?: string;
  instagram?: string;
  linkedin?: string;
}

export interface DeveloperProfile {
  studioName: string;
  officialWebsite: string;
  bio: string;
  contactEmail: string;
  verifiedAt?: string;
}

export interface DeveloperRecord {
  uid: string;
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
  status: DeveloperAccountStatus;
  submissionRestricted: boolean;
  restrictionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivacySettings {
  profileVisibility: 'public' | 'private';
  personalizedRecommendations: boolean;
  saveSearchHistory: boolean;
  trackRecentlyViewed: boolean;
  notificationsEnabled: boolean;
  appUpdateNotifications: boolean;
  analyticsConsent: boolean;
  dataSharingOptIn: boolean;
  updatedAt: string;
}

export interface DataRequestRecord {
  id: string;
  userId: string;
  userEmail: string;
  requestType: 'export' | 'deletion';
  status: 'pending' | 'completed' | 'cancelled';
  note?: string;
  retentionDisclosure?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  developerStatus: DeveloperStatus;
  emailVerified: boolean;
  developerProfile?: DeveloperProfile;
  privacySettings?: UserPrivacySettings;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperApplication {
  uid: string;
  applicantName: string;
  studioName: string;
  officialWebsite: string;
  contactEmail: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  submittedAt: string;
  reviewedAt?: string;
}
