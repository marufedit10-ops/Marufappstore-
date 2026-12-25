import type { AppListing } from '../types/app';
import type {
  CampaignAppSnapshot,
  PaymentMethodRecord,
  PromotionCampaign,
  PromotionCampaignStatus,
  PromotionPackage,
  PromotionPayment,
  PromotionPaymentRecordStatus,
  PromotionPaymentStatus,
  PromotionPlacementConfig,
  PromotionPlacementId,
  PromotionSettings,
} from '../types/promotion';
import { inferAppType, isAppVisible } from './catalog';
import { normalizeCategorySlug } from '../config/brand';

export const DHAKA_TIMEZONE = 'Asia/Dhaka';

export const PROMOTION_PLACEMENT_META: Array<{
  id: PromotionPlacementId;
  label: string;
  description: string;
  defaultMaxSlots: number;
}> = [
  {
    id: 'home_featured',
    label: 'Home Featured Section',
    description: 'High-visibility sponsored cards in the homepage featured showcase.',
    defaultMaxSlots: 4,
  },
  {
    id: 'suggested_for_you',
    label: 'Sponsored · Suggested for You',
    description: 'Curated sponsored horizontal showcase strip on the homepage.',
    defaultMaxSlots: 6,
  },
  {
    id: 'search_sponsored',
    label: 'Search Results — Sponsored',
    description: 'Dedicated sponsored listings shown cleanly alongside matching search queries.',
    defaultMaxSlots: 3,
  },
  {
    id: 'category_featured',
    label: 'Category Featured Apps',
    description: 'Sponsored apps highlighted on the Explore & Categories hub.',
    defaultMaxSlots: 4,
  },
  {
    id: 'home_banner',
    label: 'Homepage Promotional Banner',
    description: 'Widescreen liquid-glass promotional banner card on the storefront homepage.',
    defaultMaxSlots: 3,
  },
  {
    id: 'spotlight',
    label: 'Spotlight Promotion',
    description: 'Premium gold-rimmed spotlight card featuring hero artwork and direct install link.',
    defaultMaxSlots: 2,
  },
];

export const DEFAULT_PROMOTION_PLACEMENTS: PromotionPlacementConfig[] =
  PROMOTION_PLACEMENT_META.map((m) => ({
    id: m.id,
    label: m.label,
    description: m.description,
    enabled: true,
    maxSlots: m.defaultMaxSlots,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }));

export const DEFAULT_PROMOTION_SETTINGS: PromotionSettings = {
  id: 'general',
  promotionsEnabled: true,
  currency: 'BDT',
  defaultInstructions:
    'Send the exact campaign amount using one of the active payment channels configured by the platform, then submit your Transaction ID for manual admin verification.',
  requireManualApproval: true,
  maxCampaignsPerDeveloper: 5,
  paymentMethods: [],
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export function getPlacementLabel(id: PromotionPlacementId): string {
  return PROMOTION_PLACEMENT_META.find((p) => p.id === id)?.label || id;
}

/**
 * Format any ISO timestamp explicitly in Asia/Dhaka (+06:00) for clear scheduling display.
 */
export function formatDhakaDateTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return (
    new Intl.DateTimeFormat('en-US', {
      timeZone: DHAKA_TIMEZONE,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date) + ' (BDT)'
  );
}

/**
 * Convert a UTC ISO timestamp to an `YYYY-MM-DDTHH:mm` string in Asia/Dhaka (+06:00)
 * for deterministic datetime-local inputs.
 */
export function toDhakaDatetimeLocalValue(iso?: string): string {
  const base = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const dhakaMs = safe.getTime() + 6 * 3600_000;
  const d = new Date(dhakaMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(
    d.getUTCHours(),
  )}:${pad(d.getUTCMinutes())}`;
}

/**
 * Parse a `YYYY-MM-DDTHH:mm` string treated as Asia/Dhaka (+06:00) into a UTC ISO string.
 */
export function dhakaLocalToUtcIso(localValue: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(localValue.trim());
  if (!match) return null;
  const [, y, m, d, hh, mm] = match;
  const utcMs =
    Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0, 0) - 6 * 3600_000;
  const out = new Date(utcMs);
  return Number.isNaN(out.getTime()) ? null : out.toISOString();
}

export function computeEndDateIso(startIso: string, durationDays: number): string {
  const start = new Date(startIso);
  const safeStartMs = Number.isNaN(start.getTime()) ? Date.now() : start.getTime();
  const days = Math.max(1, Math.round(durationDays));
  return new Date(safeStartMs + days * 86_400_000).toISOString();
}

export function computeCtr(impressions: number, clicks: number): number {
  if (!Number.isFinite(impressions) || impressions <= 0 || !Number.isFinite(clicks) || clicks <= 0) {
    return 0;
  }
  return Math.round((clicks / impressions) * 10000) / 100;
}

export function isCampaignWithinSchedule(
  campaign: Pick<PromotionCampaign, 'startAt' | 'endAt'>,
  nowIso: string = new Date().toISOString(),
): boolean {
  const startMs = new Date(campaign.startAt).getTime();
  const endMs = new Date(campaign.endAt).getTime();
  const nowMs = new Date(nowIso).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || Number.isNaN(nowMs)) return false;
  return startMs <= nowMs && nowMs < endMs;
}

export function isAppEligibleForPromotion(
  app: AppListing | null | undefined,
  developerId: string,
): boolean {
  if (!app || !developerId) return false;
  if (!app.id || !app.slug?.trim() || !app.name?.trim()) return false;
  if (app.developerId !== developerId) return false;
  if (app.status !== 'published') return false;
  if (app.visible === false) return false;
  if (!app.currentVersion?.versionName?.trim()) return false;
  if (!app.externalDownload?.url?.startsWith('https://')) return false;
  if (app.externalDownload.linkHealth === 'dead') return false;
  return true;
}

export function getEligibleAppsForDeveloper(
  allApps: AppListing[],
  developerId: string,
): AppListing[] {
  return allApps
    .filter((app) => isAppEligibleForPromotion(app, developerId))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getPackageMaxApps(pkg: Pick<PromotionPackage, 'maxAppsPerCampaign'>): number {
  return Math.max(1, Math.min(50, Math.round(Number(pkg.maxAppsPerCampaign) || 1)));
}

export function getCampaignMaxAppsLimit(
  campaign: Pick<PromotionCampaign, 'maxAppsPerCampaignSnapshot'>,
): number {
  return Math.max(1, Math.min(50, Math.round(Number(campaign.maxAppsPerCampaignSnapshot) || 1)));
}

export function getCampaignSelectedAppIds(
  campaign: Pick<PromotionCampaign, 'selectedAppIds' | 'appId' | 'maxAppsPerCampaignSnapshot'>,
): string[] {
  const cap = getCampaignMaxAppsLimit(campaign);
  if (Array.isArray(campaign.selectedAppIds)) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of campaign.selectedAppIds) {
      if (typeof raw !== 'string') continue;
      const clean = raw.trim();
      if (!clean || clean === 'pending-selection' || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
      if (out.length >= cap) break;
    }
    return out;
  }
  const legacyId = campaign.appId?.trim();
  return legacyId && legacyId !== 'pending-selection' ? [legacyId] : [];
}

export function buildCampaignAppSnapshot(app: AppListing): CampaignAppSnapshot {
  return {
    id: app.id,
    slug: app.slug,
    name: app.name,
    iconUrl: app.iconUrl,
    iconGlyph: app.iconGlyph || 'layers',
    categorySlug: app.categorySlug,
    versionName: app.currentVersion?.versionName,
  };
}

export function buildPackageCampaignDraft(input: {
  id?: string;
  pkg: PromotionPackage;
  developerId: string;
  developerName: string;
  placement: PromotionPlacementId;
  startAtIso: string;
  currencyFallback?: string;
  submitNow: boolean;
  bannerHeadline?: string;
  bannerSubtitle?: string;
  bannerImageUrl?: string;
  nowIso?: string;
}): PromotionCampaign {
  const now = input.nowIso || new Date().toISOString();
  const durationDays = Math.max(1, Math.round(input.pkg.durationDays));
  const price = Number(input.pkg.price);
  const maxAppsSnapshot = getPackageMaxApps(input.pkg);

  return {
    id: input.id || `camp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    appId: 'pending-selection',
    appSlug: 'package-campaign',
    appName: `${input.pkg.name} (Pending App Selection)`,
    appIconGlyph: 'layers',
    categorySlug: 'all',
    developerId: input.developerId,
    developerName: input.developerName,
    packageId: input.pkg.id,
    packageName: input.pkg.name,
    placement: input.placement,
    price,
    packagePriceSnapshot: price,
    currency: input.pkg.currency || input.currencyFallback || 'BDT',
    durationDays,
    maxAppsPerCampaignSnapshot: maxAppsSnapshot,
    selectedAppIds: [],
    selectedAppCount: 0,
    selectedAppsSnapshot: [],
    bannerHeadline: input.bannerHeadline?.trim() || undefined,
    bannerSubtitle: input.bannerSubtitle?.trim() || undefined,
    bannerImageUrl: input.bannerImageUrl?.trim() || undefined,
    startAt: input.startAtIso,
    endAt: computeEndDateIso(input.startAtIso, durationDays),
    status: input.submitNow ? 'pending_payment' : 'draft',
    paymentStatus: 'unpaid',
    adminApproved: false,
    campaignApprovalStatus: 'pending',
    impressions: 0,
    uniqueImpressions: 0,
    clicks: 0,
    uniqueClicks: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function validateCampaignAppSelection(input: {
  campaign: PromotionCampaign;
  selectedAppIds: string[];
  allApps: AppListing[];
  developerId: string;
  isAdmin?: boolean;
}):
  | {
      ok: true;
      cleanIds: string[];
      selectedApps: AppListing[];
      snapshots: CampaignAppSnapshot[];
    }
  | { ok: false; error: string } {
  const { campaign, selectedAppIds, allApps, developerId, isAdmin = false } = input;

  if (!isAdmin && campaign.developerId !== developerId) {
    return { ok: false, error: 'Unauthorized: you can only configure apps on your own campaign.' };
  }
  if (campaign.paymentStatus !== 'verified') {
    return { ok: false, error: 'Payment must be verified by an administrator before selecting apps.' };
  }
  if (!campaign.adminApproved) {
    return { ok: false, error: 'Campaign approval is required before selecting apps.' };
  }
  if (['rejected', 'cancelled', 'completed'].includes(campaign.status)) {
    return { ok: false, error: `Cannot update apps on a ${campaign.status} campaign.` };
  }
  if (!Array.isArray(selectedAppIds)) {
    return { ok: false, error: 'Invalid app selection payload.' };
  }

  const maxAllowed = getCampaignMaxAppsLimit(campaign);
  const cleanIds: string[] = [];
  const seen = new Set<string>();
  for (const raw of selectedAppIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    cleanIds.push(id);
  }

  if (cleanIds.length === 0) {
    return { ok: false, error: 'Select at least 1 eligible published app for this campaign.' };
  }
  if (cleanIds.length > maxAllowed) {
    return {
      ok: false,
      error: `Package limit exceeded: this campaign allows a maximum of ${maxAllowed} ${
        maxAllowed === 1 ? 'app' : 'apps'
      }.`,
    };
  }

  const appById = new Map<string, AppListing>(allApps.map((a) => [a.id, a]));
  const selectedApps: AppListing[] = [];
  for (const appId of cleanIds) {
    const candidate = appById.get(appId);
    if (!candidate) {
      return { ok: false, error: `App (${appId}) could not be found in the catalog.` };
    }
    if (candidate.developerId !== campaign.developerId) {
      return {
        ok: false,
        error: `Ownership check failed: "${candidate.name}" does not belong to the campaign owner.`,
      };
    }
    if (!isAppEligibleForPromotion(candidate, campaign.developerId)) {
      return {
        ok: false,
        error: `"${candidate.name}" is not eligible (${candidate.status}). Only active Admin-approved published apps can be promoted.`,
      };
    }
    selectedApps.push(candidate);
  }

  return {
    ok: true,
    cleanIds,
    selectedApps,
    snapshots: selectedApps.map(buildCampaignAppSnapshot),
  };
}

export function buildCampaignSelectionPatch(input: {
  campaign: PromotionCampaign;
  selectedApps: AppListing[];
  snapshots: CampaignAppSnapshot[];
  startAtIso: string;
  nowIso?: string;
}): Partial<PromotionCampaign> {
  const nowIso = input.nowIso || new Date().toISOString();
  const cleanIds = input.selectedApps.map((a) => a.id);
  const first = input.selectedApps[0];
  const endAtIso = computeEndDateIso(input.startAtIso, input.campaign.durationDays);
  const startMs = new Date(input.startAtIso).getTime();
  const endMs = new Date(endAtIso).getTime();
  const nowMs = new Date(nowIso).getTime();

  let nextStatus: PromotionCampaignStatus = 'approved';
  if (input.campaign.status === 'paused') {
    nextStatus = 'paused';
  } else if (nowMs >= endMs) {
    nextStatus = 'completed';
  } else if (nowMs >= startMs) {
    nextStatus = 'active';
  } else {
    nextStatus = 'approved';
  }

  return {
    appId: first ? first.id : 'pending-selection',
    appSlug: first ? first.slug : 'package-campaign',
    appName: first
      ? cleanIds.length > 1
        ? `${first.name} + ${cleanIds.length - 1} more`
        : first.name
      : `${input.campaign.packageName} (Pending App Selection)`,
    appIconUrl: first?.iconUrl,
    appIconGlyph: first?.iconGlyph || 'layers',
    appHeroImage: first?.heroImage || first?.screenshots?.[0],
    categorySlug: first?.categorySlug || 'all',
    selectedAppIds: cleanIds,
    selectedAppCount: cleanIds.length,
    selectedAppsSnapshot: input.snapshots,
    startAt: input.startAtIso,
    endAt: endAtIso,
    status: nextStatus,
    updatedAt: nowIso,
  };
}

export function buildAdminRemoveAppPatch(
  campaign: PromotionCampaign,
  appIdToRemove: string,
  allApps: AppListing[],
  nowIso: string = new Date().toISOString(),
): Partial<PromotionCampaign> {
  const currentIds = getCampaignSelectedAppIds(campaign);
  const nextIds = currentIds.filter((id) => id !== appIdToRemove);
  const appById = new Map<string, AppListing>(allApps.map((a) => [a.id, a]));
  const nextSnapshots: CampaignAppSnapshot[] = nextIds.map((id) => {
    const live = appById.get(id);
    if (live) return buildCampaignAppSnapshot(live);
    const oldSnap = campaign.selectedAppsSnapshot?.find((s) => s.id === id);
    if (oldSnap) return oldSnap;
    return {
      id,
      slug: campaign.appSlug || 'app',
      name: id,
      iconGlyph: campaign.appIconGlyph || 'layers',
      categorySlug: campaign.categorySlug || 'all',
    };
  });

  const first = nextSnapshots[0];
  let nextStatus = campaign.status;
  if (nextIds.length === 0 && (campaign.status === 'active' || campaign.status === 'approved')) {
    nextStatus = 'awaiting_app_selection';
  }

  return {
    selectedAppIds: nextIds,
    selectedAppCount: nextIds.length,
    selectedAppsSnapshot: nextSnapshots,
    appId: first ? first.id : 'pending-selection',
    appSlug: first ? first.slug : 'package-campaign',
    appName: first
      ? nextIds.length > 1
        ? `${first.name} + ${nextIds.length - 1} more`
        : first.name
      : `${campaign.packageName} (Pending App Selection)`,
    appIconUrl: first?.iconUrl,
    appIconGlyph: first?.iconGlyph || 'layers',
    categorySlug: first?.categorySlug || 'all',
    status: nextStatus,
    updatedAt: nowIso,
  };
}

/**
 * Pure gate deciding whether a campaign can render as a Sponsored storefront slot.
 * Never activates on mere transaction submission: requires paymentStatus === 'verified',
 * adminApproved === true, at least 1 selected app within limit, valid active/approved status,
 * within schedule, and enabled placement.
 */
export function isCampaignCurrentlyLive(
  campaign: PromotionCampaign,
  placementsMap: Partial<Record<PromotionPlacementId, PromotionPlacementConfig>>,
  settings: Pick<PromotionSettings, 'promotionsEnabled'>,
  nowIso: string = new Date().toISOString(),
): boolean {
  if (!settings.promotionsEnabled) return false;
  const placementCfg = placementsMap[campaign.placement];
  if (placementCfg && !placementCfg.enabled) return false;
  if (campaign.paymentStatus !== 'verified' || !campaign.adminApproved) return false;
  if (campaign.status !== 'active' && campaign.status !== 'approved') return false;
  const selectedIds = getCampaignSelectedAppIds(campaign);
  if (selectedIds.length === 0 || selectedIds.length > getCampaignMaxAppsLimit(campaign)) {
    return false;
  }
  return isCampaignWithinSchedule(campaign, nowIso);
}

/**
 * Deterministic schedule transition check used to keep campaign states accurate
 * without permitting duplicate activations or premature unverified runs.
 */
export function computeScheduledTransition(
  campaign: PromotionCampaign,
  nowIso: string = new Date().toISOString(),
): PromotionCampaignStatus | null {
  if (campaign.paymentStatus !== 'verified' || !campaign.adminApproved) {
    return null;
  }
  const startMs = new Date(campaign.startAt).getTime();
  const endMs = new Date(campaign.endAt).getTime();
  const nowMs = new Date(nowIso).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || Number.isNaN(nowMs)) return null;

  const selectedIds = getCampaignSelectedAppIds(campaign);
  if (selectedIds.length === 0) {
    if (campaign.status === 'awaiting_app_selection' && nowMs >= endMs) {
      return 'completed';
    }
    if (campaign.status === 'approved' || campaign.status === 'active') {
      return nowMs >= endMs ? 'completed' : 'awaiting_app_selection';
    }
    return null;
  }

  if (campaign.status === 'approved') {
    if (nowMs >= endMs) return 'completed';
    if (nowMs >= startMs) return 'active';
  }
  if (campaign.status === 'active' && nowMs >= endMs) {
    return 'completed';
  }
  return null;
}

export interface LiveSponsoredSlot {
  campaign: PromotionCampaign;
  app: AppListing;
}

export function filterActiveSponsoredForPlacement(
  campaigns: PromotionCampaign[],
  apps: AppListing[],
  placements: PromotionPlacementConfig[],
  settings: PromotionSettings,
  placement: PromotionPlacementId,
  options: {
    categorySlug?: string;
    query?: string;
    appType?: 'all' | 'app' | 'game';
    nowIso?: string;
  } = {},
): LiveSponsoredSlot[] {
  const nowIso = options.nowIso || new Date().toISOString();
  const placementsMap: Partial<Record<PromotionPlacementId, PromotionPlacementConfig>> = {};
  for (const p of placements) {
    placementsMap[p.id] = p;
  }

  const maxSlots = placementsMap[placement]?.maxSlots ?? 4;
  if (maxSlots <= 0) return [];

  const appById = new Map<string, AppListing>();
  for (const app of apps) {
    if (isAppVisible(app)) {
      appById.set(app.id, app);
    }
  }

  const normalizedCat =
    options.categorySlug && options.categorySlug !== 'all'
      ? normalizeCategorySlug(options.categorySlug)
      : null;
  const cleanQuery = (options.query || '').trim().toLowerCase();

  const eligible: LiveSponsoredSlot[] = [];
  const seenAppIds = new Set<string>();

  const sorted = [...campaigns].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  for (const campaign of sorted) {
    if (campaign.placement !== placement) continue;
    if (!isCampaignCurrentlyLive(campaign, placementsMap, settings, nowIso)) continue;

    const selectedIds = getCampaignSelectedAppIds(campaign);
    for (const selectedAppId of selectedIds) {
      const app = appById.get(selectedAppId);
      if (!app) continue;
      // Strict campaign ownership check + valid listing guard
      if (app.developerId !== campaign.developerId) continue;
      if (!isAppEligibleForPromotion(app, campaign.developerId)) continue;
      if (seenAppIds.has(app.id)) continue;

      if (normalizedCat && normalizeCategorySlug(app.categorySlug) !== normalizedCat) {
        continue;
      }

      if (options.appType && options.appType !== 'all' && inferAppType(app) !== options.appType) {
        continue;
      }

      if (cleanQuery) {
        const matches =
          app.name.toLowerCase().includes(cleanQuery) ||
          app.developerName.toLowerCase().includes(cleanQuery) ||
          app.shortDescription.toLowerCase().includes(cleanQuery) ||
          app.categorySlug.toLowerCase().includes(cleanQuery) ||
          (app.tags || []).some((t) => t.toLowerCase().includes(cleanQuery));
        if (!matches) continue;
      }

      seenAppIds.add(app.id);
      eligible.push({ campaign, app });
      if (eligible.length >= maxSlots) break;
    }

    if (eligible.length >= maxSlots) break;
  }

  return eligible;
}

export interface AdminPromotionSummary {
  totalCampaigns: number;
  activeCampaigns: number;
  pendingCampaigns: number;
  pendingPayments: number;
  completedCampaigns: number;
  totalVerifiedRevenue: number;
  totalImpressions: number;
  totalUniqueImpressions: number;
  totalClicks: number;
  totalUniqueClicks: number;
  overallCtr: number;
}

export function computeAdminPromotionSummary(
  campaigns: PromotionCampaign[],
  payments: PromotionPayment[],
  nowIso: string = new Date().toISOString(),
): AdminPromotionSummary {
  let activeCampaigns = 0;
  let pendingCampaigns = 0;
  let completedCampaigns = 0;
  let totalImpressions = 0;
  let totalUniqueImpressions = 0;
  let totalClicks = 0;
  let totalUniqueClicks = 0;

  for (const c of campaigns) {
    totalImpressions += Number(c.impressions) || 0;
    totalUniqueImpressions += Number(c.uniqueImpressions) || 0;
    totalClicks += Number(c.clicks) || 0;
    totalUniqueClicks += Number(c.uniqueClicks) || 0;

    if (
      (c.status === 'active' ||
        (c.status === 'approved' && isCampaignWithinSchedule(c, nowIso))) &&
      c.paymentStatus === 'verified' &&
      c.adminApproved
    ) {
      activeCampaigns += 1;
    } else if (
      c.status === 'pending_payment' ||
      c.status === 'payment_submitted' ||
      c.status === 'payment_verified' ||
      c.status === 'pending_approval' ||
      c.status === 'awaiting_app_selection'
    ) {
      pendingCampaigns += 1;
    } else if (c.status === 'completed') {
      completedCampaigns += 1;
    }
  }

  let pendingPayments = 0;
  let totalVerifiedRevenue = 0;
  for (const p of payments) {
    if (
      p.status === 'pending' ||
      p.status === 'pending_verification' ||
      p.status === 'submitted' ||
      p.status === 'needs_info'
    ) {
      pendingPayments += 1;
    } else if (p.status === 'verified') {
      totalVerifiedRevenue += Number(p.amount) || 0;
    }
  }

  return {
    totalCampaigns: campaigns.length,
    activeCampaigns,
    pendingCampaigns,
    pendingPayments,
    completedCampaigns,
    totalVerifiedRevenue: Math.round(totalVerifiedRevenue * 100) / 100,
    totalImpressions,
    totalUniqueImpressions,
    totalClicks,
    totalUniqueClicks,
    overallCtr: computeCtr(totalImpressions, totalClicks),
  };
}

export function getCampaignStatusMeta(status: PromotionCampaignStatus): {
  label: string;
  tone: 'gold' | 'emerald' | 'rose' | 'amber' | 'neutral';
} {
  switch (status) {
    case 'draft':
      return { label: 'Draft', tone: 'neutral' };
    case 'pending_payment':
      return { label: 'Pending Payment', tone: 'amber' };
    case 'payment_submitted':
      return { label: 'Payment Submitted', tone: 'gold' };
    case 'payment_verified':
      return { label: 'Payment Verified', tone: 'emerald' };
    case 'pending_approval':
      return { label: 'Pending Approval', tone: 'gold' };
    case 'awaiting_app_selection':
      return { label: 'Select Eligible Apps', tone: 'gold' };
    case 'approved':
      return { label: 'Approved (Scheduled)', tone: 'emerald' };
    case 'active':
      return { label: 'Active', tone: 'emerald' };
    case 'paused':
      return { label: 'Paused', tone: 'amber' };
    case 'rejected':
      return { label: 'Rejected', tone: 'rose' };
    case 'completed':
      return { label: 'Completed', tone: 'neutral' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'neutral' };
  }
}

export function getPaymentStatusMeta(
  status: PromotionPaymentStatus | PromotionPaymentRecordStatus,
): { label: string; tone: 'gold' | 'emerald' | 'rose' | 'amber' | 'neutral' } {
  switch (status) {
    case 'unpaid':
      return { label: 'Unpaid', tone: 'neutral' };
    case 'pending':
      return { label: 'Pending Payment', tone: 'amber' };
    case 'pending_verification':
      return { label: 'Pending Verification', tone: 'gold' };
    case 'submitted':
      return { label: 'Submitted · Awaiting Review', tone: 'gold' };
    case 'verified':
      return { label: 'Verified', tone: 'emerald' };
    case 'needs_info':
      return { label: 'Info Requested', tone: 'amber' };
    case 'refund_pending':
      return { label: 'Refund Pending', tone: 'amber' };
    case 'refunded':
      return { label: 'Refunded', tone: 'neutral' };
    case 'rejected':
      return { label: 'Rejected', tone: 'rose' };
  }
}

export function isPaymentPendingStatus(
  status: PromotionPaymentStatus | PromotionPaymentRecordStatus,
): boolean {
  return status === 'pending_verification' || status === 'submitted' || status === 'pending';
}

export function formatPaymentStatusCode(
  status: PromotionPaymentStatus | PromotionPaymentRecordStatus,
): string {
  return status === 'pending_verification' || status === 'submitted'
    ? 'PENDING_VERIFICATION'
    : status.toUpperCase();
}

export function normalizeTransactionId(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/**
 * Deterministic, PII-free Firestore document ID for preventing duplicate
 * non-rejected transaction ID submissions across all developers.
 */
export function buildTransactionClaimKey(
  paymentMethodKeyOrId: string,
  transactionId: string,
): string {
  const cleanMethod = (paymentMethodKeyOrId || 'method')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'method';
  const cleanTxn = normalizeTransactionId(transactionId)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  // Short FNV-1a hex suffix guarantees uniqueness even for punctuation-only differences or long IDs
  let hash = 2166136261;
  const source = `${cleanMethod}:${normalizeTransactionId(transactionId).toLowerCase()}`;
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(16).padStart(8, '0');
  const txnPart = (cleanTxn || 'txn').slice(0, 64);
  return `claim_${cleanMethod}_${txnPart}_${suffix}`.slice(0, 120);
}

export interface PaymentSnapshot {
  paymentMethodId: string;
  paymentMethod: string;
  paymentMethodName: string;
  paymentMethodLogoUrl?: string;
  paymentAccountNumber: string;
  paymentAccountType: string;
  paymentSupportedAction: string;
  paymentInstructionsSnapshot: string;
  submittedAmount: number;
  amount: number;
  currency: string;
}

/**
 * Captures an immutable snapshot of the Admin-configured payment method and
 * campaign price at submission time so later Admin edits never rewrite history.
 */
export function buildPaymentSnapshot(
  method: PaymentMethodRecord,
  campaign: Pick<PromotionCampaign, 'price' | 'currency'>,
  fallbackInstructions = '',
): PaymentSnapshot {
  const name = method.name.trim();
  const accountType = method.accountType.trim();
  const supported = method.supportedPaymentType.trim();
  const instructions = (method.instructions || fallbackInstructions || '').trim().slice(0, 600);
  const price = Number(campaign.price);
  return {
    paymentMethodId: method.id,
    paymentMethod: `${name} (${accountType})`,
    paymentMethodName: name,
    paymentMethodLogoUrl: method.logoUrl?.trim() || undefined,
    paymentAccountNumber: method.accountNumber.trim(),
    paymentAccountType: accountType,
    paymentSupportedAction: supported,
    paymentInstructionsSnapshot: instructions,
    submittedAmount: price,
    amount: price,
    currency: campaign.currency,
  };
}

export interface ResolvedPaymentSnapshotDisplay {
  methodName: string;
  accountNumber: string;
  accountType: string;
  supportedAction: string;
  instructions: string;
  submittedAmount: number;
  logoUrl?: string;
  hasFullSnapshot: boolean;
}

export function resolvePaymentSnapshotDisplay(
  payment: PromotionPayment,
): ResolvedPaymentSnapshotDisplay {
  const hasFullSnapshot = Boolean(
    payment.paymentMethodName && payment.paymentAccountNumber,
  );
  return {
    methodName: payment.paymentMethodName || payment.paymentMethod,
    accountNumber: payment.paymentAccountNumber || '—',
    accountType: payment.paymentAccountType || '—',
    supportedAction: payment.paymentSupportedAction || '—',
    instructions: payment.paymentInstructionsSnapshot || '',
    submittedAmount:
      typeof payment.submittedAmount === 'number'
        ? payment.submittedAmount
        : payment.amount,
    logoUrl: payment.paymentMethodLogoUrl,
    hasFullSnapshot,
  };
}

export interface PaymentValidationInput {
  method: PaymentMethodRecord | null;
  transactionId: string;
  paymentReference?: string;
  senderAccount?: string;
  note?: string;
  existingPayments?: PromotionPayment[];
  ignorePaymentId?: string;
}

export function validatePaymentSubmissionInput(
  input: PaymentValidationInput,
): { ok: true; cleanTxnId: string; cleanReference?: string; cleanSender?: string; cleanNote?: string } | { ok: false; error: string } {
  if (!input.method) {
    return { ok: false, error: 'Please select an active payment method.' };
  }
  if (!input.method.active) {
    return { ok: false, error: 'The selected payment method is no longer active. Please pick another method.' };
  }

  const cleanTxnId = normalizeTransactionId(input.transactionId);
  if (!cleanTxnId) {
    return { ok: false, error: 'Transaction ID / Transaction Code is required.' };
  }
  if (cleanTxnId.length < 4) {
    return { ok: false, error: 'Transaction ID must be at least 4 characters.' };
  }
  if (cleanTxnId.length > 120) {
    return { ok: false, error: 'Transaction ID must be 120 characters or fewer.' };
  }
  if (!/^[a-zA-Z0-9\-_./# ]+$/.test(cleanTxnId)) {
    return { ok: false, error: 'Transaction ID contains unsupported characters.' };
  }

  const cleanReference = input.paymentReference?.trim() || undefined;
  if (cleanReference && cleanReference.length > 120) {
    return { ok: false, error: 'Payment reference must be 120 characters or fewer.' };
  }

  const cleanSender = input.senderAccount?.trim() || undefined;
  if (cleanSender && cleanSender.length > 80) {
    return { ok: false, error: 'Sender account must be 80 characters or fewer.' };
  }

  const cleanNote = input.note?.trim() || undefined;
  if (cleanNote && cleanNote.length > 500) {
    return { ok: false, error: 'Payment note must be 500 characters or fewer.' };
  }

  const duplicate = (input.existingPayments || []).find(
    (p) =>
      p.id !== input.ignorePaymentId &&
      p.status !== 'rejected' &&
      normalizeTransactionId(p.transactionId).toLowerCase() === cleanTxnId.toLowerCase(),
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'This Transaction ID has already been submitted. Please verify your payment record.',
    };
  }

  return {
    ok: true,
    cleanTxnId,
    cleanReference,
    cleanSender,
    cleanNote,
  };
}

