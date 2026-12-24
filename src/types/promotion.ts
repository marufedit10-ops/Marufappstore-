export type PromotionPlacementId =
  | 'home_featured'
  | 'suggested_for_you'
  | 'search_sponsored'
  | 'category_featured'
  | 'home_banner'
  | 'spotlight';

export type PromotionCampaignStatus =
  | 'draft'
  | 'pending_payment'
  | 'payment_submitted'
  | 'payment_verified'
  | 'pending_approval'
  | 'approved'
  | 'active'
  | 'paused'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export type PromotionPaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'pending_verification'
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'refund_pending'
  | 'refunded'
  | 'needs_info';

export type PromotionPaymentRecordStatus =
  | 'pending'
  | 'pending_verification'
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'refund_pending'
  | 'refunded'
  | 'needs_info';

export type PaymentMethodKey = 'bkash' | 'nagad' | 'rocket' | 'other' | (string & {});

export type PaymentAccountType = 'personal' | 'merchant' | 'other' | (string & {});

export interface PaymentMethodRecord {
  id: string;
  name: string;
  methodKey: PaymentMethodKey;
  logoUrl?: string;
  accountNumber: string;
  accountType: PaymentAccountType;
  instructions: string;
  supportedPaymentType: string;
  active: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  durationDays: number;
  allowedPlacements: PromotionPlacementId[];
  maxActiveCampaigns: number;
  maxImpressionsPerCampaign: number;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionPlacementConfig {
  id: PromotionPlacementId;
  label: string;
  description: string;
  enabled: boolean;
  maxSlots: number;
  updatedAt: string;
}

export interface PromotionPaymentMethod {
  id: string;
  label: string;
  accountNumber: string;
  instructions: string;
  enabled: boolean;
}

export interface PromotionSettings {
  id: 'general';
  promotionsEnabled: boolean;
  currency: string;
  defaultInstructions: string;
  requireManualApproval: boolean;
  maxCampaignsPerDeveloper: number;
  paymentMethods: PromotionPaymentMethod[];
  updatedAt: string;
}

export interface PromotionCampaign {
  id: string;
  appId: string;
  appSlug: string;
  appName: string;
  appIconUrl?: string;
  appIconGlyph: string;
  appHeroImage?: string;
  categorySlug: string;
  developerId: string;
  developerName: string;
  packageId: string;
  packageName: string;
  placement: PromotionPlacementId;
  price: number;
  currency: string;
  durationDays: number;
  bannerHeadline?: string;
  bannerSubtitle?: string;
  bannerImageUrl?: string;
  startAt: string;
  endAt: string;
  status: PromotionCampaignStatus;
  paymentStatus: PromotionPaymentStatus;
  adminApproved: boolean;
  rejectionReason?: string;
  adminNote?: string;
  impressions: number;
  uniqueImpressions: number;
  clicks: number;
  uniqueClicks: number;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionPayment {
  id: string;
  campaignId: string;
  appId: string;
  appName: string;
  developerId: string;
  developerName: string;
  packageId: string;
  packageName: string;
  paymentMethodId?: string;
  paymentMethod: string;
  // Immutable historical snapshot captured at submission time
  paymentMethodName?: string;
  paymentMethodLogoUrl?: string;
  paymentAccountNumber?: string;
  paymentAccountType?: string;
  paymentSupportedAction?: string;
  paymentInstructionsSnapshot?: string;
  submittedAmount?: number;
  transactionId: string;
  paymentReference?: string;
  senderAccount?: string;
  amount: number;
  currency: string;
  note?: string;
  status: PromotionPaymentRecordStatus;
  rejectionReason?: string;
  adminNote?: string;
  reviewedBy?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface PaymentTransactionClaim {
  id: string;
  paymentId: string;
  campaignId: string;
  createdAt: string;
}

export interface PromotionEvent {
  id: string;
  campaignId: string;
  appId: string;
  placement: PromotionPlacementId;
  eventType: 'impression' | 'click';
  visitorHash: string;
  isUnique: boolean;
  userId: string | null;
  createdAt: string;
}
