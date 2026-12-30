import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppListing } from '../types/app';
import type {
  PaymentAccountType,
  PaymentMethodKey,
  PaymentMethodRecord,
  PromotionCampaign,
  PromotionCampaignStatus,
  PromotionEvent,
  PromotionPackage,
  PromotionPayment,
  PromotionPlacementConfig,
  PromotionPlacementId,
  PromotionSettings,
} from '../types/promotion';
import { useAuth } from './AuthContext';
import { useStore } from './StoreContext';
import { firestoreRepo } from '../services/storeRepository';
import { promotionRepo } from '../services/promotionRepository';
import {
  DEFAULT_PROMOTION_PLACEMENTS,
  DEFAULT_PROMOTION_SETTINGS,
  buildAdminRemoveAppPatch,
  buildCampaignSelectionPatch,
  buildPackageCampaignDraft,
  buildPaymentSnapshot,
  buildTransactionClaimKey,
  computeEndDateIso,
  computeScheduledTransition,
  getCampaignSelectedAppIds,
  getPackageMaxApps,
  isAppEligibleForPromotion,
  validateCampaignAppSelection,
  validatePaymentSubmissionInput,
} from '../utils/promotionEngine';
import { validateExternalUrl, validateImageUrl } from '../utils/urlValidator';
import { loadUserPreferences } from '../utils/userPreferences';
import {
  areValuesEqual,
  computeStoreAuthKey,
  consumeCooldown,
} from '../utils/quotaOptimizer';

const VISITOR_ID_KEY = 'maruf_promo_vid_v1';

function getOrCreateVisitorHash(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const created = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return `v_anon_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export interface CreateCampaignInput {
  app?: AppListing;
  pkg: PromotionPackage;
  placement: PromotionPlacementId;
  startAtIso: string;
  submitNow: boolean;
  bannerHeadline?: string;
  bannerSubtitle?: string;
  bannerImageUrl?: string;
}

export interface SaveCampaignAppsInput {
  campaignId: string;
  selectedAppIds: string[];
  startAtIso: string;
  bannerHeadline?: string;
  bannerSubtitle?: string;
  bannerImageUrl?: string;
}

export interface SubmitPaymentProofInput {
  campaignId: string;
  paymentMethodId: string;
  paymentMethod?: string;
  transactionId: string;
  paymentReference?: string;
  senderAccount?: string;
  note?: string;
}

export interface SavePaymentMethodInput {
  id?: string;
  name: string;
  methodKey: PaymentMethodKey;
  logoUrl?: string;
  accountNumber: string;
  accountType: PaymentAccountType;
  instructions: string;
  supportedPaymentType: string;
  active: boolean;
  displayOrder: number;
}

interface PromotionContextValue {
  loadingPromotions: boolean;
  adminPromotionsLoaded: boolean;
  ensureAdminPromotionsLoaded: (force?: boolean) => Promise<void>;
  ensurePromoCatalogLoaded: () => Promise<void>;
  packages: PromotionPackage[];
  placements: PromotionPlacementConfig[];
  settings: PromotionSettings;
  paymentMethods: PaymentMethodRecord[];
  campaigns: PromotionCampaign[];
  payments: PromotionPayment[];
  events: PromotionEvent[];
  refreshPromotions: () => Promise<void>;
  // Developer actions
  createCampaign: (input: CreateCampaignInput) => Promise<{ ok: boolean; error?: string; campaign?: PromotionCampaign }>;
  submitDraftCampaign: (campaignId: string) => Promise<{ ok: boolean; error?: string }>;
  saveCampaignAppsAndSchedule: (
    input: SaveCampaignAppsInput,
  ) => Promise<{ ok: boolean; error?: string; campaign?: PromotionCampaign }>;
  submitPaymentProof: (
    input: SubmitPaymentProofInput,
  ) => Promise<{ ok: boolean; error?: string; payment?: PromotionPayment }>;
  resubmitPaymentInfo: (
    paymentId: string,
    updates: {
      paymentMethodId?: string;
      paymentMethod: string;
      transactionId: string;
      paymentReference?: string;
      senderAccount?: string;
      note?: string;
    },
  ) => Promise<{ ok: boolean; error?: string; payment?: PromotionPayment }>;
  toggleCampaignPauseDev: (campaignId: string) => Promise<{ ok: boolean; error?: string }>;
  cancelCampaignDev: (campaignId: string) => Promise<{ ok: boolean; error?: string }>;
  // Admin actions
  savePackageAdmin: (
    input: Omit<PromotionPackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
  ) => Promise<{ ok: boolean; error?: string }>;
  deletePackageAdmin: (packageId: string) => Promise<void>;
  togglePackageActiveAdmin: (packageId: string) => Promise<void>;
  savePlacementAdmin: (cfg: PromotionPlacementConfig) => Promise<void>;
  saveSettingsAdmin: (next: PromotionSettings) => Promise<void>;
  savePaymentMethodAdmin: (input: SavePaymentMethodInput) => Promise<{ ok: boolean; error?: string }>;
  deletePaymentMethodAdmin: (methodId: string) => Promise<void>;
  togglePaymentMethodAdmin: (methodId: string) => Promise<void>;
  reviewPaymentAdmin: (
    paymentId: string,
    decision: 'verified' | 'rejected' | 'refund_pending' | 'refunded' | 'needs_info',
    adminNote: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  updateCampaignAdmin: (
    campaignId: string,
    action: 'approve' | 'reject' | 'pause' | 'resume' | 'cancel' | 'complete',
    note?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  removeAppFromCampaignAdmin: (
    campaignId: string,
    appId: string,
    note?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  reconcileSchedulesAdmin: () => Promise<number>;
  seedStarterPromotionAdmin: () => Promise<number>;
  // Storefront tracking (anti-inflation guarded)
  trackSponsoredImpression: (
    campaign: PromotionCampaign,
    placement: PromotionPlacementId,
    appId?: string,
  ) => void;
  trackSponsoredClick: (
    campaign: PromotionCampaign,
    placement: PromotionPlacementId,
    appId?: string,
  ) => void;
}

const PromotionContext = createContext<PromotionContextValue | undefined>(undefined);

export function PromotionProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const { settings: storeSettings, apps } = useStore();

  const [loadingPromotions, setLoadingPromotions] = useState(true);
  const [adminPromotionsLoaded, setAdminPromotionsLoaded] = useState(false);
  const [packages, setPackages] = useState<PromotionPackage[]>([]);
  const [placements, setPlacements] = useState<PromotionPlacementConfig[]>(DEFAULT_PROMOTION_PLACEMENTS);
  const [settings, setSettings] = useState<PromotionSettings>(DEFAULT_PROMOTION_SETTINGS);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>([]);
  const [campaigns, setCampaigns] = useState<PromotionCampaign[]>([]);
  const [payments, setPayments] = useState<PromotionPayment[]>([]);
  const [events, setEvents] = useState<PromotionEvent[]>([]);

  const userRef = useRef(user);
  userRef.current = user;
  const authIdentityKey = computeStoreAuthKey(user);

  // In-memory guard alongside storage cooldowns to avoid rapid duplicate impression/click writes
  const sessionImpressionMapRef = useRef<Map<string, number>>(new Map());
  const recentClickRef = useRef<Map<string, number>>(new Map());
  const creatingCampaignLockRef = useRef<boolean>(false);
  const adminPromosLoadedAtRef = useRef<number>(0);
  const adminPromosPromiseRef = useRef<Promise<void> | null>(null);
  const catalogLoadedRef = useRef<boolean>(false);
  const reconciledAdminSessionRef = useRef<boolean>(false);

  const ADMIN_PROMOS_TTL_MS = 5 * 60 * 1000;

  const logAdminAudit = useCallback(async (action: string, targetId: string, summary: string) => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    try {
      await firestoreRepo.addAuditLog({
        id: `log-promo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actorId: activeUser.uid,
        actorName: activeUser.displayName,
        action,
        targetType: 'promotion',
        targetId,
        summary,
        createdAt: new Date().toISOString(),
      });
    } catch {
      // non-blocking
    }
  }, []);

  const ensureAdminPromotionsLoaded = useCallback(async (force = false) => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.role !== 'admin') return;
    if (
      !force &&
      adminPromosLoadedAtRef.current > 0 &&
      Date.now() - adminPromosLoadedAtRef.current < ADMIN_PROMOS_TTL_MS
    ) {
      return;
    }
    if (adminPromosPromiseRef.current) {
      return adminPromosPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const adminData = await promotionRepo.fetchAdminPromotionData();
        setPackages(adminData.packages);
        setPlacements(adminData.placements);
        setSettings(adminData.settings);
        setPaymentMethods(adminData.paymentMethods);
        setCampaigns(adminData.campaigns);
        setPayments(adminData.payments);
        setEvents(adminData.events);
        catalogLoadedRef.current = true;
        adminPromosLoadedAtRef.current = Date.now();
        reconciledAdminSessionRef.current = false;
        setAdminPromotionsLoaded(true);
      } finally {
        adminPromosPromiseRef.current = null;
      }
    })();

    adminPromosPromiseRef.current = promise;
    return promise;
  }, []);

  const ensurePromoCatalogLoaded = useCallback(async () => {
    if (catalogLoadedRef.current) return;
    try {
      const [pubPkgs, activeMethods] = await Promise.all([
        promotionRepo.fetchPublicPackages(),
        promotionRepo.fetchActivePaymentMethods(),
      ]);
      setPackages(pubPkgs);
      setPaymentMethods(activeMethods);
      catalogLoadedRef.current = true;
    } catch {
      // ignore transient catalog error
    }
  }, []);

  const loadPromotions = useCallback(async () => {
    const activeUser = userRef.current;
    setLoadingPromotions(true);
    try {
      const isInitialAdminRoute =
        activeUser?.role === 'admin' &&
        typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/admin');

      if (activeUser?.role === 'admin' && isInitialAdminRoute) {
        await ensureAdminPromotionsLoaded(true);
        return;
      }

      const isApprovedDeveloper =
        activeUser?.role === 'developer' && activeUser.developerStatus === 'approved';

      // Public storefront only needs placements, settings, and live campaigns.
      // Packages & payment methods are only fetched for approved developers / promotion dashboards.
      if (isApprovedDeveloper && activeUser) {
        const [pubPkgs, placeList, promoSettings, activeMethods, liveCamps, devCamps, devPays] =
          await Promise.all([
            promotionRepo.fetchPublicPackages(),
            promotionRepo.fetchPlacements(),
            promotionRepo.fetchSettings(),
            promotionRepo.fetchActivePaymentMethods(),
            promotionRepo.fetchLiveCampaignsPublic(),
            promotionRepo.fetchDeveloperCampaigns(activeUser.uid),
            promotionRepo.fetchDeveloperPayments(activeUser.uid),
          ]);
        setPackages(pubPkgs);
        setPlacements(placeList);
        setSettings(promoSettings);
        setPaymentMethods(activeMethods);
        catalogLoadedRef.current = true;
        const merged = new Map<string, PromotionCampaign>();
        for (const c of liveCamps) merged.set(c.id, c);
        for (const c of devCamps) merged.set(c.id, c);
        setCampaigns(
          Array.from(merged.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        );
        setPayments(devPays);
        setEvents([]);
        return;
      }

      const [placeList, promoSettings, liveCamps] = await Promise.all([
        promotionRepo.fetchPlacements(),
        promotionRepo.fetchSettings(),
        promotionRepo.fetchLiveCampaignsPublic(),
      ]);

      setPackages([]);
      setPlacements(placeList);
      setSettings(promoSettings);
      setPaymentMethods([]);
      setCampaigns(liveCamps);
      setPayments([]);
      setEvents([]);
      catalogLoadedRef.current = false;
      adminPromosLoadedAtRef.current = 0;
      setAdminPromotionsLoaded(false);
    } finally {
      setLoadingPromotions(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authIdentityKey, ensureAdminPromotionsLoaded]);

  useEffect(() => {
    if (!authReady) return;
    adminPromosLoadedAtRef.current = 0;
    setAdminPromotionsLoaded(false);
    reconciledAdminSessionRef.current = false;
    void loadPromotions();
  }, [authReady, loadPromotions]);

  const campaignsRef = useRef<PromotionCampaign[]>(campaigns);
  const failedReconcileIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    campaignsRef.current = campaigns;
  }, [campaigns]);

  // Automatic client-assisted schedule reconciliation (batched once when admin promotions load)
  useEffect(() => {
    if (
      user?.role !== 'admin' ||
      !adminPromotionsLoaded ||
      loadingPromotions ||
      reconciledAdminSessionRef.current ||
      campaigns.length === 0
    ) {
      return;
    }
    reconciledAdminSessionRef.current = true;
    const nowIso = new Date().toISOString();
    const pendingUpdates = campaigns
      .filter((c) => !failedReconcileIdsRef.current.has(c.id))
      .map((c) => ({ campaign: c, nextStatus: computeScheduledTransition(c, nowIso) }))
      .filter((item): item is { campaign: PromotionCampaign; nextStatus: PromotionCampaignStatus } =>
        Boolean(item.nextStatus),
      );
    if (pendingUpdates.length === 0) return;

    setCampaigns((prev) =>
      prev.map((c) => {
        const hit = pendingUpdates.find((u) => u.campaign.id === c.id);
        return hit ? { ...c, status: hit.nextStatus, updatedAt: nowIso } : c;
      }),
    );

    void promotionRepo
      .batchUpdateCampaignStatuses(
        pendingUpdates.map((u) => ({
          id: u.campaign.id,
          status: u.nextStatus,
          updatedAt: nowIso,
        })),
      )
      .catch(() => {
        pendingUpdates.forEach((u) => failedReconcileIdsRef.current.add(u.campaign.id));
      });
  }, [user?.role, adminPromotionsLoaded, loadingPromotions, campaigns]);

  // Keep local storefront/developer views synchronized when a campaign crosses its endAt timestamp
  const hasCampaigns = campaigns.length > 0;
  useEffect(() => {
    if (!hasCampaigns) return;
    const timer = window.setInterval(() => {
      const nowIso = new Date().toISOString();
      const changes = campaignsRef.current
        .map((c) => ({ id: c.id, nextStatus: computeScheduledTransition(c, nowIso) }))
        .filter((x): x is { id: string; nextStatus: PromotionCampaignStatus } => Boolean(x.nextStatus));
      if (changes.length === 0) return;

      setCampaigns((prev) =>
        prev.map((c) => {
          const hit = changes.find((ch) => ch.id === c.id);
          return hit ? { ...c, status: hit.nextStatus, updatedAt: nowIso } : c;
        }),
      );
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [hasCampaigns]);

  const createCampaign = useCallback(
    async (
      input: CreateCampaignInput,
    ): Promise<{ ok: boolean; error?: string; campaign?: PromotionCampaign }> => {
      if (creatingCampaignLockRef.current) {
        return { ok: false, error: 'Campaign creation is already in progress. Please wait.' };
      }
      if (!user) return { ok: false, error: 'Sign in required.' };
      const isDevOrAdmin =
        user.role === 'admin' || (user.role === 'developer' && user.developerStatus === 'approved');
      if (!isDevOrAdmin) return { ok: false, error: 'Approved developer access required.' };

      if (!settings.promotionsEnabled && user.role !== 'admin') {
        return { ok: false, error: 'Promotions are temporarily paused by administrators.' };
      }

      const livePkg = packages.find((p) => p.id === input.pkg.id) || input.pkg;
      if (!livePkg.active) {
        return { ok: false, error: 'Selected package is currently inactive.' };
      }
      if (!livePkg.allowedPlacements.includes(input.placement)) {
        return { ok: false, error: 'Selected placement is not included in this package.' };
      }

      const placementCfg = placements.find((p) => p.id === input.placement);
      if (placementCfg && !placementCfg.enabled) {
        return { ok: false, error: 'Selected placement is currently disabled by admin.' };
      }

      // Enforce per-developer active/open campaign cap
      const devOpenCount = campaigns.filter(
        (c) =>
          c.developerId === user.uid &&
          [
            'draft',
            'pending_payment',
            'payment_submitted',
            'payment_verified',
            'pending_approval',
            'awaiting_app_selection',
            'approved',
            'active',
          ].includes(c.status),
      ).length;
      if (user.role !== 'admin' && devOpenCount >= settings.maxCampaignsPerDeveloper) {
        return {
          ok: false,
          error: `Campaign limit reached (${settings.maxCampaignsPerDeveloper} open campaigns max per developer).`,
        };
      }

      // Enforce package-level concurrent active campaign cap
      if (livePkg.maxActiveCampaigns > 0) {
        const pkgActiveCount = campaigns.filter(
          (c) =>
            c.packageId === livePkg.id &&
            ['approved', 'active'].includes(c.status),
        ).length;
        if (pkgActiveCount >= livePkg.maxActiveCampaigns) {
          return {
            ok: false,
            error: `This package has reached its concurrent campaign limit (${livePkg.maxActiveCampaigns}).`,
          };
        }
      }

      // Optional legacy single-app validation if passed
      if (input.app) {
        if (!isAppEligibleForPromotion(input.app, user.role === 'admin' ? input.app.developerId : user.uid)) {
          return { ok: false, error: 'Selected application must be published and eligible.' };
        }
      }

      // Validate optional banner image HTTPS URL
      if (input.bannerImageUrl?.trim()) {
        const urlCheck = validateExternalUrl(input.bannerImageUrl.trim(), storeSettings.blockedDomains);
        if (!urlCheck.valid) {
          return { ok: false, error: `Banner image URL error: ${urlCheck.error}` };
        }
      }

      const startDate = new Date(input.startAtIso);
      if (Number.isNaN(startDate.getTime())) {
        return { ok: false, error: 'Invalid schedule start date.' };
      }
      const startAt = startDate.toISOString();
      const now = new Date().toISOString();

      // Package-based purchase workflow starts with empty selection (`pending-selection`), locking price & limit snapshots
      const campaign: PromotionCampaign = buildPackageCampaignDraft({
        pkg: {
          ...livePkg,
          maxAppsPerCampaign: getPackageMaxApps(livePkg),
        },
        developerId: user.uid,
        developerName: user.displayName || 'Developer',
        placement: input.placement,
        startAtIso: startAt,
        currencyFallback: settings.currency,
        submitNow: input.submitNow,
        bannerHeadline: input.bannerHeadline,
        bannerSubtitle: input.bannerSubtitle,
        bannerImageUrl: input.bannerImageUrl,
        nowIso: now,
      });

      creatingCampaignLockRef.current = true;
      try {
        await promotionRepo.saveCampaign(campaign);
        setCampaigns((prev) => [campaign, ...prev]);
        return { ok: true, campaign };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save campaign.';
        return { ok: false, error: msg };
      } finally {
        creatingCampaignLockRef.current = false;
      }
    },
    [user, settings, packages, placements, campaigns, storeSettings.blockedDomains],
  );

  const submitDraftCampaign = useCallback(
    async (campaignId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const target = campaigns.find((c) => c.id === campaignId);
      if (!target) return { ok: false, error: 'Campaign not found.' };
      if (target.developerId !== user.uid && user.role !== 'admin') {
        return { ok: false, error: 'Unauthorized.' };
      }
      if (target.status !== 'draft') {
        return { ok: false, error: 'Only draft campaigns can be submitted for payment.' };
      }
      const now = new Date().toISOString();
      await promotionRepo.updateCampaignFields(campaignId, {
        status: 'pending_payment',
        updatedAt: now,
      });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: 'pending_payment', updatedAt: now } : c)),
      );
      return { ok: true };
    },
    [user, campaigns],
  );

  const saveCampaignAppsAndSchedule = useCallback(
    async (
      input: SaveCampaignAppsInput,
    ): Promise<{ ok: boolean; error?: string; campaign?: PromotionCampaign }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const target = campaigns.find((c) => c.id === input.campaignId);
      if (!target) return { ok: false, error: 'Campaign not found.' };

      const startDate = new Date(input.startAtIso);
      if (Number.isNaN(startDate.getTime())) {
        return { ok: false, error: 'Select a valid campaign start date and time.' };
      }

      if (input.bannerImageUrl?.trim()) {
        const urlCheck = validateExternalUrl(input.bannerImageUrl.trim(), storeSettings.blockedDomains);
        if (!urlCheck.valid) {
          return { ok: false, error: `Banner image URL error: ${urlCheck.error}` };
        }
      }

      const validation = validateCampaignAppSelection({
        campaign: target,
        selectedAppIds: input.selectedAppIds,
        allApps: apps,
        developerId: user.uid,
        isAdmin: user.role === 'admin',
      });
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }

      const nowIso = new Date().toISOString();
      const startAtIso = startDate.toISOString();
      const finalPatch = buildCampaignSelectionPatch({
        campaign: target,
        selectedApps: validation.selectedApps,
        snapshots: validation.snapshots,
        startAtIso,
        nowIso,
      });

      const fullPatch: Partial<PromotionCampaign> = {
        ...finalPatch,
        bannerHeadline:
          input.bannerHeadline !== undefined
            ? input.bannerHeadline.trim() || undefined
            : target.bannerHeadline,
        bannerSubtitle:
          input.bannerSubtitle !== undefined
            ? input.bannerSubtitle.trim() || undefined
            : target.bannerSubtitle,
        bannerImageUrl:
          input.bannerImageUrl !== undefined
            ? input.bannerImageUrl.trim() || undefined
            : target.bannerImageUrl,
      };

      try {
        // Respect Firestore Security Rules 10-document read ceiling (user/dev + up to 8 app ownership reads per write)
        if (user.role !== 'admin' && validation.selectedApps.length > 8) {
          let cursor = 8;
          const firstChunkApps = validation.selectedApps.slice(0, 8);
          const firstPatch: Partial<PromotionCampaign> = {
            ...buildCampaignSelectionPatch({
              campaign: target,
              selectedApps: firstChunkApps,
              snapshots: validation.snapshots.slice(0, 8),
              startAtIso,
              nowIso,
            }),
            bannerHeadline: fullPatch.bannerHeadline,
            bannerSubtitle: fullPatch.bannerSubtitle,
            bannerImageUrl: fullPatch.bannerImageUrl,
          };
          await promotionRepo.updateCampaignFields(target.id, firstPatch);

          while (cursor < validation.selectedApps.length) {
            cursor = Math.min(validation.selectedApps.length, cursor + 8);
            const sliceApps = validation.selectedApps.slice(0, cursor);
            const slicePatch = buildCampaignSelectionPatch({
              campaign: { ...target, status: firstPatch.status || target.status },
              selectedApps: sliceApps,
              snapshots: validation.snapshots.slice(0, cursor),
              startAtIso,
              nowIso,
            });
            await promotionRepo.updateCampaignFields(target.id, slicePatch);
          }
        } else {
          await promotionRepo.updateCampaignFields(target.id, fullPatch);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save selected apps.';
        return { ok: false, error: msg };
      }

      const updated: PromotionCampaign = { ...target, ...fullPatch };
      setCampaigns((prev) => prev.map((c) => (c.id === target.id ? updated : c)));
      return { ok: true, campaign: updated };
    },
    [user, campaigns, apps, storeSettings.blockedDomains],
  );

  const submitPaymentProof = useCallback(
    async (
      input: SubmitPaymentProofInput,
    ): Promise<{ ok: boolean; error?: string; payment?: PromotionPayment }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const campaign = campaigns.find((c) => c.id === input.campaignId);
      if (!campaign) return { ok: false, error: 'Campaign not found.' };
      if (campaign.developerId !== user.uid && user.role !== 'admin') {
        return { ok: false, error: 'Unauthorized. You can only submit payment for your own campaign.' };
      }
      if (!['pending_payment', 'payment_submitted'].includes(campaign.status)) {
        return { ok: false, error: 'Campaign is not awaiting payment submission.' };
      }
      if (!input.paymentMethodId.trim()) {
        return { ok: false, error: 'Please select an active payment method.' };
      }

      // Always read the live Admin-configured gateway record from Firestore before snapshotting
      const liveMethod =
        (await promotionRepo.fetchPaymentMethodById(input.paymentMethodId.trim())) ||
        paymentMethods.find((m) => m.id === input.paymentMethodId.trim()) ||
        null;

      const validation = validatePaymentSubmissionInput({
        method: liveMethod,
        transactionId: input.transactionId,
        paymentReference: input.paymentReference,
        senderAccount: input.senderAccount,
        note: input.note,
        existingPayments: payments,
      });
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }
      if (!liveMethod) {
        return { ok: false, error: 'Selected payment method could not be loaded.' };
      }

      // Build immutable historical snapshot from live gateway + campaign price snapshot
      const snapshot = buildPaymentSnapshot(
        liveMethod,
        {
          price: campaign.packagePriceSnapshot ?? campaign.price,
          currency: campaign.currency,
        },
        settings.defaultInstructions,
      );

      const now = new Date().toISOString();
      const selectedCount = getCampaignSelectedAppIds(campaign).length;
      const payment: PromotionPayment = {
        id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        campaignId: campaign.id,
        appId: campaign.appId || 'pending-selection',
        appName: campaign.appName,
        selectedAppCount: selectedCount,
        developerId: campaign.developerId,
        developerName: campaign.developerName,
        packageId: campaign.packageId,
        packageName: campaign.packageName,
        ...snapshot,
        transactionId: validation.cleanTxnId,
        paymentReference: validation.cleanReference,
        senderAccount: validation.cleanSender,
        note: validation.cleanNote,
        status: 'pending_verification',
        submittedAt: now,
      };

      const claimKey = buildTransactionClaimKey(
        liveMethod.methodKey || liveMethod.id,
        validation.cleanTxnId,
      );

      // Never auto-activate: moves campaign to 'payment_submitted' awaiting admin verification
      const campaignPatch: Partial<PromotionCampaign> = {
        status: 'payment_submitted',
        paymentStatus: 'pending_verification',
        paymentRecordId: payment.id,
        updatedAt: now,
      };

      try {
        await promotionRepo.submitPaymentWithClaim(
          payment,
          {
            id: claimKey,
            paymentId: payment.id,
            campaignId: campaign.id,
            createdAt: now,
          },
          campaignPatch,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('permission') || msg.includes('already exists') || msg.includes('denied')) {
          return {
            ok: false,
            error:
              'Could not submit payment: this Transaction ID may already be in use or the payment method details changed. Refresh and check your Transaction ID.',
          };
        }
        return {
          ok: false,
          error: 'Failed to save payment submission. Please try again.',
        };
      }

      setPayments((prev) => [payment, ...prev]);
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaign.id
            ? {
                ...c,
                status: 'payment_submitted',
                paymentStatus: 'pending_verification',
                paymentRecordId: payment.id,
                updatedAt: now,
              }
            : c,
        ),
      );
      return { ok: true, payment };
    },
    [user, campaigns, payments, paymentMethods, settings.defaultInstructions],
  );

  const resubmitPaymentInfo = useCallback(
    async (
      paymentId: string,
      updates: {
        paymentMethodId?: string;
        paymentMethod: string;
        transactionId: string;
        paymentReference?: string;
        senderAccount?: string;
        note?: string;
      },
    ): Promise<{ ok: boolean; error?: string; payment?: PromotionPayment }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const pay = payments.find((p) => p.id === paymentId);
      if (!pay) return { ok: false, error: 'Payment record not found.' };
      if (pay.developerId !== user.uid && user.role !== 'admin') {
        return { ok: false, error: 'Unauthorized.' };
      }
      if (pay.status !== 'needs_info') {
        return { ok: false, error: 'Only payments awaiting additional info can be resubmitted.' };
      }

      const methodObj =
        (updates.paymentMethodId &&
          paymentMethods.find((m) => m.id === updates.paymentMethodId)) ||
        (pay.paymentMethodId && paymentMethods.find((m) => m.id === pay.paymentMethodId)) ||
        paymentMethods.find((m) => m.active) ||
        null;

      const validation = validatePaymentSubmissionInput({
        method: methodObj,
        transactionId: updates.transactionId,
        paymentReference: updates.paymentReference,
        senderAccount: updates.senderAccount,
        note: updates.note,
        existingPayments: payments,
        ignorePaymentId: paymentId,
      });
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }

      const now = new Date().toISOString();
      const paymentUpdate: Partial<PromotionPayment> = {
        paymentMethod: updates.paymentMethod.trim(),
        transactionId: validation.cleanTxnId,
        paymentReference: validation.cleanReference || '',
        senderAccount: validation.cleanSender || '',
        note: validation.cleanNote || '',
        status: 'pending_verification',
      };
      await promotionRepo.updatePaymentFields(paymentId, paymentUpdate);
      await promotionRepo.updateCampaignFields(pay.campaignId, {
        status: 'payment_submitted',
        paymentStatus: 'pending_verification',
        updatedAt: now,
      });

      const updatedPay: PromotionPayment = {
        ...pay,
        paymentMethod: updates.paymentMethod.trim(),
        transactionId: validation.cleanTxnId,
        paymentReference: validation.cleanReference,
        senderAccount: validation.cleanSender,
        note: validation.cleanNote,
        status: 'pending_verification',
      };

      setPayments((prev) => prev.map((p) => (p.id === paymentId ? updatedPay : p)));
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === pay.campaignId
            ? {
                ...c,
                status: 'payment_submitted',
                paymentStatus: 'pending_verification',
                updatedAt: now,
              }
            : c,
        ),
      );
      return { ok: true, payment: updatedPay };
    },
    [user, payments, paymentMethods],
  );

  const toggleCampaignPauseDev = useCallback(
    async (campaignId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const target = campaigns.find((c) => c.id === campaignId);
      if (!target) return { ok: false, error: 'Campaign not found.' };
      if (target.developerId !== user.uid && user.role !== 'admin') {
        return { ok: false, error: 'Unauthorized.' };
      }
      if (target.paymentStatus !== 'verified' || !target.adminApproved) {
        return { ok: false, error: 'Only verified & approved campaigns can be paused or resumed.' };
      }
      if (target.status !== 'active' && target.status !== 'paused') {
        return { ok: false, error: 'Campaign cannot be toggled from its current status.' };
      }
      const nextStatus: PromotionCampaignStatus = target.status === 'active' ? 'paused' : 'active';
      const now = new Date().toISOString();
      await promotionRepo.updateCampaignFields(campaignId, { status: nextStatus, updatedAt: now });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: nextStatus, updatedAt: now } : c)),
      );
      return { ok: true };
    },
    [user, campaigns],
  );

  const cancelCampaignDev = useCallback(
    async (campaignId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Sign in required.' };
      const target = campaigns.find((c) => c.id === campaignId);
      if (!target) return { ok: false, error: 'Campaign not found.' };
      if (target.developerId !== user.uid && user.role !== 'admin') {
        return { ok: false, error: 'Unauthorized.' };
      }
      if (['completed', 'cancelled', 'rejected'].includes(target.status)) {
        return { ok: false, error: 'Campaign is already finalized.' };
      }
      const now = new Date().toISOString();
      await promotionRepo.updateCampaignFields(campaignId, { status: 'cancelled', updatedAt: now });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === campaignId ? { ...c, status: 'cancelled', updatedAt: now } : c)),
      );
      return { ok: true };
    },
    [user, campaigns],
  );

  // Admin: Package CRUD
  const savePackageAdmin = useCallback(
    async (
      input: Omit<PromotionPackage, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      if (input.name.trim().length < 2) return { ok: false, error: 'Package name must be at least 2 characters.' };
      if (input.price < 0) return { ok: false, error: 'Price cannot be negative.' };
      if (input.durationDays < 1) return { ok: false, error: 'Duration must be at least 1 day.' };
      if (input.allowedPlacements.length === 0) {
        return { ok: false, error: 'Select at least one placement for this package.' };
      }
      const maxApps = Math.round(Number(input.maxAppsPerCampaign) || 0);
      if (maxApps < 1 || maxApps > 50) {
        return { ok: false, error: 'Maximum apps per campaign must be between 1 and 50.' };
      }

      const now = new Date().toISOString();
      const existing = input.id ? packages.find((p) => p.id === input.id) : undefined;
      const pkg: PromotionPackage = {
        id: existing ? existing.id : `pkg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: input.name.trim(),
        description: input.description.trim(),
        price: Number(input.price),
        currency: input.currency.trim() || settings.currency,
        durationDays: Math.max(1, Math.round(input.durationDays)),
        allowedPlacements: input.allowedPlacements,
        maxAppsPerCampaign: maxApps,
        maxActiveCampaigns: Math.max(0, Math.round(input.maxActiveCampaigns)),
        maxImpressionsPerCampaign: Math.max(0, Math.round(input.maxImpressionsPerCampaign)),
        active: Boolean(input.active),
        sortOrder: Math.max(0, Math.round(input.sortOrder)),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      await promotionRepo.savePackage(pkg);
      setPackages((prev) => {
        const filtered = prev.filter((p) => p.id !== pkg.id);
        return [...filtered, pkg].sort((a, b) => a.sortOrder - b.sortOrder);
      });
      await logAdminAudit(
        existing ? 'UPDATE_PROMO_PACKAGE' : 'CREATE_PROMO_PACKAGE',
        pkg.id,
        `${existing ? 'Updated' : 'Created'} promotion package ${pkg.name} (${pkg.price} ${pkg.currency} / ${pkg.durationDays}d / max ${pkg.maxAppsPerCampaign} apps)`,
      );
      return { ok: true };
    },
    [user, packages, settings.currency, logAdminAudit],
  );

  const deletePackageAdmin = useCallback(
    async (packageId: string) => {
      if (user?.role !== 'admin') return;
      await promotionRepo.deletePackage(packageId);
      setPackages((prev) => prev.filter((p) => p.id !== packageId));
      await logAdminAudit('DELETE_PROMO_PACKAGE', packageId, `Deleted promotion package ${packageId}`);
    },
    [user, logAdminAudit],
  );

  const togglePackageActiveAdmin = useCallback(
    async (packageId: string) => {
      if (user?.role !== 'admin') return;
      const target = packages.find((p) => p.id === packageId);
      if (!target) return;
      const next: PromotionPackage = {
        ...target,
        active: !target.active,
        updatedAt: new Date().toISOString(),
      };
      await promotionRepo.savePackage(next);
      setPackages((prev) => prev.map((p) => (p.id === packageId ? next : p)));
      await logAdminAudit(
        'TOGGLE_PROMO_PACKAGE',
        packageId,
        `${next.active ? 'Activated' : 'Deactivated'} package ${next.name}`,
      );
    },
    [user, packages, logAdminAudit],
  );

  const savePlacementAdmin = useCallback(
    async (cfg: PromotionPlacementConfig) => {
      if (user?.role !== 'admin') return;
      const existing = placements.find((p) => p.id === cfg.id);
      if (
        existing &&
        existing.label === cfg.label &&
        existing.description === cfg.description &&
        existing.enabled === cfg.enabled &&
        existing.maxSlots === cfg.maxSlots
      ) {
        return;
      }
      const updated = { ...cfg, updatedAt: new Date().toISOString() };
      await promotionRepo.savePlacement(updated);
      setPlacements((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      await logAdminAudit(
        'UPDATE_PROMO_PLACEMENT',
        updated.id,
        `${updated.enabled ? 'Enabled' : 'Disabled'} ${updated.label} (max slots: ${updated.maxSlots})`,
      );
    },
    [placements, user?.role, logAdminAudit],
  );

  const saveSettingsAdmin = useCallback(
    async (next: PromotionSettings) => {
      if (user?.role !== 'admin') return;
      if (
        areValuesEqual(
          { ...settings, updatedAt: '' },
          { ...next, id: 'general', updatedAt: '' },
        )
      ) {
        return;
      }
      const updated: PromotionSettings = { ...next, id: 'general', updatedAt: new Date().toISOString() };
      await promotionRepo.saveSettings(updated);
      setSettings(updated);
      await logAdminAudit(
        'UPDATE_PROMO_SETTINGS',
        'general',
        `Updated promotion settings (${updated.currency}, max ${updated.maxCampaignsPerDeveloper} campaigns/dev)`,
      );
    },
    [settings, user?.role, logAdminAudit],
  );

  const savePaymentMethodAdmin = useCallback(
    async (input: SavePaymentMethodInput): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      if (input.name.trim().length < 2) {
        return { ok: false, error: 'Payment method name must be at least 2 characters.' };
      }
      const cleanMethodKey = input.methodKey.trim();
      if (cleanMethodKey.length < 2 || cleanMethodKey.length > 40) {
        return { ok: false, error: 'Gateway type name must be between 2 and 40 characters.' };
      }
      const cleanAccountType = input.accountType.trim();
      if (cleanAccountType.length < 2 || cleanAccountType.length > 40) {
        return { ok: false, error: 'Account type name must be between 2 and 40 characters.' };
      }
      if (input.accountNumber.trim().length < 3) {
        return { ok: false, error: 'Account number or gateway handle is required.' };
      }
      if (input.supportedPaymentType.trim().length < 2) {
        return { ok: false, error: 'Supported payment type (e.g. Send Money / Merchant) is required.' };
      }
      let cleanLogoUrl: string | undefined;
      if (input.logoUrl?.trim()) {
        const res = validateImageUrl(input.logoUrl.trim(), storeSettings.blockedDomains, 'Gateway Logo');
        if (!res.valid || !res.normalizedUrl) {
          return { ok: false, error: res.error || 'Invalid gateway logo URL.' };
        }
        cleanLogoUrl = res.normalizedUrl;
      }

      const now = new Date().toISOString();
      const existing = input.id ? paymentMethods.find((m) => m.id === input.id) : undefined;
      const method: PaymentMethodRecord = {
        id: existing ? existing.id : `pm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: input.name.trim(),
        methodKey: cleanMethodKey,
        logoUrl: cleanLogoUrl,
        accountNumber: input.accountNumber.trim(),
        accountType: cleanAccountType,
        instructions: input.instructions.trim(),
        supportedPaymentType: input.supportedPaymentType.trim(),
        active: Boolean(input.active),
        displayOrder: Math.max(0, Math.round(Number(input.displayOrder) || 0)),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      await promotionRepo.savePaymentMethod(method);
      setPaymentMethods((prev) => {
        const filtered = prev.filter((m) => m.id !== method.id);
        return [...filtered, method].sort((a, b) => a.displayOrder - b.displayOrder);
      });
      await logAdminAudit(
        existing ? 'UPDATE_PAYMENT_METHOD' : 'CREATE_PAYMENT_METHOD',
        method.id,
        `${existing ? 'Updated' : 'Added'} payment method ${method.name} (${method.accountType})`,
      );
      return { ok: true };
    },
    [logAdminAudit, paymentMethods, storeSettings.blockedDomains, user?.role],
  );

  const deletePaymentMethodAdmin = useCallback(
    async (methodId: string) => {
      if (user?.role !== 'admin') return;
      const target = paymentMethods.find((m) => m.id === methodId);
      await promotionRepo.deletePaymentMethod(methodId);
      setPaymentMethods((prev) => prev.filter((m) => m.id !== methodId));
      await logAdminAudit(
        'DELETE_PAYMENT_METHOD',
        methodId,
        `Deleted payment method ${target?.name || methodId}`,
      );
    },
    [logAdminAudit, paymentMethods, user?.role],
  );

  const togglePaymentMethodAdmin = useCallback(
    async (methodId: string) => {
      if (user?.role !== 'admin') return;
      const target = paymentMethods.find((m) => m.id === methodId);
      if (!target) return;
      const next: PaymentMethodRecord = {
        ...target,
        active: !target.active,
        updatedAt: new Date().toISOString(),
      };
      await promotionRepo.savePaymentMethod(next);
      setPaymentMethods((prev) => prev.map((m) => (m.id === methodId ? next : m)));
      await logAdminAudit(
        'TOGGLE_PAYMENT_METHOD',
        methodId,
        `${next.active ? 'Enabled' : 'Disabled'} payment method ${next.name}`,
      );
    },
    [logAdminAudit, paymentMethods, user?.role],
  );

  const reviewPaymentAdmin = useCallback(
    async (
      paymentId: string,
      decision: 'verified' | 'rejected' | 'refund_pending' | 'refunded' | 'needs_info',
      adminNote: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const payment = payments.find((p) => p.id === paymentId);
      if (!payment) return { ok: false, error: 'Payment record not found.' };
      const campaign = campaigns.find((c) => c.id === payment.campaignId);
      if (!campaign) return { ok: false, error: 'Linked campaign not found.' };

      const noteClean = adminNote.trim();
      if (decision === 'rejected' && noteClean.length < 3) {
        return { ok: false, error: 'Please provide a rejection reason before rejecting a payment.' };
      }

      const now = new Date().toISOString();
      const selectedIds = getCampaignSelectedAppIds(campaign);
      const hasEligibleApps = selectedIds.some((id) => {
        const app = apps.find((a) => a.id === id);
        return Boolean(app && isAppEligibleForPromotion(app, campaign.developerId));
      });

      await promotionRepo.updatePaymentFields(paymentId, {
        status: decision,
        adminNote: noteClean || '',
        rejectionReason: decision === 'rejected' ? noteClean : payment.rejectionReason,
        reviewedBy: user.displayName,
        reviewedAt: now,
      });

      let nextCampaignStatus: PromotionCampaignStatus = campaign.status;
      let nextAdminApproved = campaign.adminApproved;
      let nextCampaignApprovalStatus: 'pending' | 'approved' | 'rejected' =
        campaign.campaignApprovalStatus || (campaign.adminApproved ? 'approved' : 'pending');

      if (decision === 'verified') {
        const approvalSatisfied = !settings.requireManualApproval || campaign.adminApproved;
        const started = new Date(campaign.startAt).getTime() <= Date.now();
        const ended = new Date(campaign.endAt).getTime() <= Date.now();

        if (approvalSatisfied) {
          nextAdminApproved = true;
          nextCampaignApprovalStatus = 'approved';
          if (ended) {
            nextCampaignStatus = 'completed';
          } else if (selectedIds.length === 0) {
            // Package-first flow: Developer now opens App Selection step
            nextCampaignStatus = 'awaiting_app_selection';
          } else if (hasEligibleApps) {
            nextCampaignStatus = started ? 'active' : 'approved';
          } else {
            nextCampaignStatus = 'awaiting_app_selection';
          }
        } else {
          nextCampaignStatus = 'pending_approval';
          nextCampaignApprovalStatus = 'pending';
        }
      } else if (decision === 'rejected') {
        nextCampaignStatus = 'rejected';
        nextAdminApproved = false;
        nextCampaignApprovalStatus = 'rejected';
        const methodKeyHint =
          paymentMethods.find((m) => m.id === payment.paymentMethodId)?.methodKey ||
          payment.paymentMethodId ||
          payment.paymentMethodName ||
          payment.paymentMethod;
        void promotionRepo.releaseTransactionClaimAdmin(
          buildTransactionClaimKey(methodKeyHint, payment.transactionId),
        );
      } else if (decision === 'refund_pending' || decision === 'refunded') {
        nextCampaignStatus = 'cancelled';
        nextAdminApproved = false;
      } else if (decision === 'needs_info') {
        nextCampaignStatus = 'pending_payment';
      }

      await promotionRepo.updateCampaignFields(campaign.id, {
        paymentStatus: decision,
        paymentRecordId: payment.id,
        status: nextCampaignStatus,
        adminApproved: nextAdminApproved,
        campaignApprovalStatus: nextCampaignApprovalStatus,
        adminNote: noteClean || undefined,
        rejectionReason: decision === 'rejected' ? noteClean : campaign.rejectionReason,
        updatedAt: now,
      });

      setPayments((prev) =>
        prev.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status: decision,
                adminNote: noteClean,
                rejectionReason: decision === 'rejected' ? noteClean : p.rejectionReason,
                reviewedBy: user.displayName,
                reviewedAt: now,
              }
            : p,
        ),
      );
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaign.id
            ? {
                ...c,
                paymentStatus: decision,
                paymentRecordId: payment.id,
                status: nextCampaignStatus,
                adminApproved: nextAdminApproved,
                campaignApprovalStatus: nextCampaignApprovalStatus,
                adminNote: noteClean || undefined,
                rejectionReason: decision === 'rejected' ? noteClean : c.rejectionReason,
                updatedAt: now,
              }
            : c,
        ),
      );

      await logAdminAudit(
        `PROMO_PAYMENT_${decision.toUpperCase()}`,
        paymentId,
        `${decision} payment ${payment.transactionId} (${payment.amount} ${payment.currency}) for ${campaign.packageName}`,
      );
      return { ok: true };
    },
    [apps, user, payments, paymentMethods, campaigns, settings.requireManualApproval, logAdminAudit],
  );

  const updateCampaignAdmin = useCallback(
    async (
      campaignId: string,
      action: 'approve' | 'reject' | 'pause' | 'resume' | 'cancel' | 'complete',
      note?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const camp = campaigns.find((c) => c.id === campaignId);
      if (!camp) return { ok: false, error: 'Campaign not found.' };

      const selectedIds = getCampaignSelectedAppIds(camp);
      const hasEligibleApps = selectedIds.some((id) => {
        const app = apps.find((a) => a.id === id);
        return Boolean(app && isAppEligibleForPromotion(app, camp.developerId));
      });

      const now = new Date().toISOString();
      const nowMs = Date.now();
      let nextStatus: PromotionCampaignStatus = camp.status;
      let nextAdminApproved = camp.adminApproved;
      let nextApprovalStatus: 'pending' | 'approved' | 'rejected' =
        camp.campaignApprovalStatus || (camp.adminApproved ? 'approved' : 'pending');

      if (action === 'approve') {
        if (camp.paymentStatus !== 'verified') {
          return {
            ok: false,
            error: 'Cannot approve or unlock app selection before verifying payment first.',
          };
        }
        nextAdminApproved = true;
        nextApprovalStatus = 'approved';
        const startMs = new Date(camp.startAt).getTime();
        const endMs = new Date(camp.endAt).getTime();
        if (nowMs >= endMs) {
          nextStatus = 'completed';
        } else if (selectedIds.length === 0) {
          // Package-first flow: Developer can now select up to maxAppsPerCampaignSnapshot eligible apps
          nextStatus = 'awaiting_app_selection';
        } else if (!hasEligibleApps) {
          return {
            ok: false,
            error: 'Selected application(s) are not currently published/eligible.',
          };
        } else if (nowMs >= startMs) {
          nextStatus = 'active';
        } else {
          nextStatus = 'approved';
        }
      } else if (action === 'reject') {
        nextStatus = 'rejected';
        nextAdminApproved = false;
        nextApprovalStatus = 'rejected';
      } else if (action === 'pause') {
        nextStatus = 'paused';
      } else if (action === 'resume') {
        if (camp.paymentStatus !== 'verified' || !camp.adminApproved) {
          return { ok: false, error: 'Campaign must have verified payment and admin approval.' };
        }
        const startMs = new Date(camp.startAt).getTime();
        const endMs = new Date(camp.endAt).getTime();
        if (nowMs >= endMs) {
          nextStatus = 'completed';
        } else if (selectedIds.length === 0) {
          nextStatus = 'awaiting_app_selection';
        } else if (!hasEligibleApps) {
          return { ok: false, error: 'Cannot resume campaign while all selected apps are unpublished.' };
        } else {
          nextStatus = nowMs >= startMs ? 'active' : 'approved';
        }
      } else if (action === 'cancel') {
        nextStatus = 'cancelled';
      } else if (action === 'complete') {
        nextStatus = 'completed';
      }

      const patch: Partial<PromotionCampaign> = {
        status: nextStatus,
        adminApproved: nextAdminApproved,
        campaignApprovalStatus: nextApprovalStatus,
        adminNote: note?.trim() || camp.adminNote,
        rejectionReason: action === 'reject' ? note?.trim() || 'Rejected by admin' : camp.rejectionReason,
        updatedAt: now,
      };

      await promotionRepo.updateCampaignFields(campaignId, patch);
      setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, ...patch } : c)));
      await logAdminAudit(
        `PROMO_CAMPAIGN_${action.toUpperCase()}`,
        campaignId,
        `${action} campaign ${camp.id} (${camp.packageName}, ${camp.placement}) -> ${nextStatus}`,
      );
      return { ok: true };
    },
    [apps, user, campaigns, logAdminAudit],
  );

  const removeAppFromCampaignAdmin = useCallback(
    async (
      campaignId: string,
      appId: string,
      note?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (user?.role !== 'admin') return { ok: false, error: 'Admin access required.' };
      const camp = campaigns.find((c) => c.id === campaignId);
      if (!camp) return { ok: false, error: 'Campaign not found.' };

      const currentIds = getCampaignSelectedAppIds(camp);
      if (!currentIds.includes(appId)) {
        return { ok: false, error: 'Application is not currently selected in this campaign.' };
      }

      const nowIso = new Date().toISOString();
      const patch = buildAdminRemoveAppPatch(camp, appId, apps, nowIso);
      if (note?.trim()) {
        patch.adminNote = note.trim();
      }

      await promotionRepo.updateCampaignFields(campaignId, patch);
      setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, ...patch } : c)));

      const removedAppName =
        apps.find((a) => a.id === appId)?.name ||
        camp.selectedAppsSnapshot?.find((s) => s.id === appId)?.name ||
        appId;
      await logAdminAudit(
        'PROMO_CAMPAIGN_REMOVE_APP',
        campaignId,
        `Removed "${removedAppName}" (${appId}) from campaign ${campaignId}`,
      );
      return { ok: true };
    },
    [apps, user, campaigns, logAdminAudit],
  );

  const reconcileSchedulesAdmin = useCallback(async (): Promise<number> => {
    if (user?.role !== 'admin') return 0;
    const nowIso = new Date().toISOString();
    const transitions = campaigns
      .map((c) => ({ c, next: computeScheduledTransition(c, nowIso) }))
      .filter((x): x is { c: PromotionCampaign; next: PromotionCampaignStatus } => Boolean(x.next));
    if (transitions.length === 0) return 0;

    await promotionRepo.batchUpdateCampaignStatuses(
      transitions.map((t) => ({ id: t.c.id, status: t.next, updatedAt: nowIso })),
    );
    setCampaigns((prev) =>
      prev.map((c) => {
        const match = transitions.find((t) => t.c.id === c.id);
        return match ? { ...c, status: match.next, updatedAt: nowIso } : c;
      }),
    );
    return transitions.length;
  }, [user?.role, campaigns]);

  const seedStarterPromotionAdmin = useCallback(async (): Promise<number> => {
    if (user?.role !== 'admin') return 0;
    const count = await promotionRepo.seedStarterConfig();
    await ensureAdminPromotionsLoaded(true);
    await logAdminAudit('SEED_PROMO_CONFIG', 'starter', `Created ${count} starter promotion packages & placements`);
    return count;
  }, [user?.role, ensureAdminPromotionsLoaded, logAdminAudit]);

  const IMPRESSION_COOLDOWN_MS = 15 * 60 * 1000;

  const trackSponsoredImpression = useCallback(
    (campaign: PromotionCampaign, placement: PromotionPlacementId, appId?: string) => {
      if (!loadUserPreferences().analyticsConsent) return;
      if (campaign.paymentStatus !== 'verified' || !campaign.adminApproved) return;
      const targetAppId = appId || campaign.appId;
      if (!targetAppId || targetAppId === 'pending-selection') return;

      const dedupKey = `${campaign.id}:${targetAppId}:${placement}`;
      const nowMs = Date.now();
      if (
        !consumeCooldown(`maruf_promo_imp_${dedupKey}`, IMPRESSION_COOLDOWN_MS, {
          nowMs,
          storage: 'local',
          memoryMap: sessionImpressionMapRef.current,
        })
      ) {
        return;
      }

      let isUnique = true;
      const uniqKey = `maruf_promo_uimp_${campaign.id}_${targetAppId}`;
      try {
        if (localStorage.getItem(uniqKey)) {
          isUnique = false;
        } else {
          localStorage.setItem(uniqKey, '1');
        }
      } catch {
        isUnique = true;
      }

      const event: PromotionEvent = {
        id: `evt-imp-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
        campaignId: campaign.id,
        appId: targetAppId,
        placement,
        eventType: 'impression',
        visitorHash: getOrCreateVisitorHash(),
        isUnique,
        userId: user?.uid || null,
        createdAt: new Date(nowMs).toISOString(),
      };

      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaign.id
            ? {
                ...c,
                impressions: c.impressions + 1,
                uniqueImpressions: c.uniqueImpressions + (isUnique ? 1 : 0),
              }
            : c,
        ),
      );
      void promotionRepo.recordPromotionEventAndCounter(event);
    },
    [user?.uid],
  );

  const trackSponsoredClick = useCallback(
    (campaign: PromotionCampaign, placement: PromotionPlacementId, appId?: string) => {
      if (!loadUserPreferences().analyticsConsent) return;
      if (campaign.paymentStatus !== 'verified' || !campaign.adminApproved) return;
      const targetAppId = appId || campaign.appId;
      if (!targetAppId || targetAppId === 'pending-selection') return;

      const dedupKey = `${campaign.id}:${targetAppId}:${placement}`;
      const nowMs = Date.now();
      if (
        !consumeCooldown(`maruf_promo_clk_${dedupKey}`, 60_000, {
          nowMs,
          storage: 'session',
          memoryMap: recentClickRef.current,
        })
      ) {
        return;
      }

      let isUnique = true;
      const uniqClkKey = `maruf_promo_uclk_${campaign.id}_${targetAppId}`;
      try {
        if (localStorage.getItem(uniqClkKey)) {
          isUnique = false;
        } else {
          localStorage.setItem(uniqClkKey, '1');
        }
      } catch {
        isUnique = true;
      }

      const event: PromotionEvent = {
        id: `evt-clk-${nowMs}-${Math.random().toString(36).slice(2, 7)}`,
        campaignId: campaign.id,
        appId: targetAppId,
        placement,
        eventType: 'click',
        visitorHash: getOrCreateVisitorHash(),
        isUnique,
        userId: user?.uid || null,
        createdAt: new Date(nowMs).toISOString(),
      };

      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === campaign.id
            ? {
                ...c,
                clicks: c.clicks + 1,
                uniqueClicks: c.uniqueClicks + (isUnique ? 1 : 0),
              }
            : c,
        ),
      );
      void promotionRepo.recordPromotionEventAndCounter(event);
    },
    [user?.uid],
  );

  const refreshPromotions = useCallback(async () => {
    adminPromosLoadedAtRef.current = 0;
    if (userRef.current?.role === 'admin') {
      await ensureAdminPromotionsLoaded(true);
      return;
    }
    await loadPromotions();
  }, [ensureAdminPromotionsLoaded, loadPromotions]);

  const value = useMemo<PromotionContextValue>(
    () => ({
      loadingPromotions,
      adminPromotionsLoaded,
      ensureAdminPromotionsLoaded,
      ensurePromoCatalogLoaded,
      packages,
      placements,
      settings,
      paymentMethods,
      campaigns,
      payments,
      events,
      refreshPromotions,
      createCampaign,
      submitDraftCampaign,
      saveCampaignAppsAndSchedule,
      submitPaymentProof,
      resubmitPaymentInfo,
      toggleCampaignPauseDev,
      cancelCampaignDev,
      savePackageAdmin,
      deletePackageAdmin,
      togglePackageActiveAdmin,
      savePlacementAdmin,
      saveSettingsAdmin,
      savePaymentMethodAdmin,
      deletePaymentMethodAdmin,
      togglePaymentMethodAdmin,
      reviewPaymentAdmin,
      updateCampaignAdmin,
      removeAppFromCampaignAdmin,
      reconcileSchedulesAdmin,
      seedStarterPromotionAdmin,
      trackSponsoredImpression,
      trackSponsoredClick,
    }),
    [
      loadingPromotions,
      adminPromotionsLoaded,
      ensureAdminPromotionsLoaded,
      ensurePromoCatalogLoaded,
      packages,
      placements,
      settings,
      paymentMethods,
      campaigns,
      payments,
      events,
      refreshPromotions,
      createCampaign,
      submitDraftCampaign,
      saveCampaignAppsAndSchedule,
      submitPaymentProof,
      resubmitPaymentInfo,
      toggleCampaignPauseDev,
      cancelCampaignDev,
      savePackageAdmin,
      deletePackageAdmin,
      togglePackageActiveAdmin,
      savePlacementAdmin,
      saveSettingsAdmin,
      savePaymentMethodAdmin,
      deletePaymentMethodAdmin,
      togglePaymentMethodAdmin,
      reviewPaymentAdmin,
      updateCampaignAdmin,
      removeAppFromCampaignAdmin,
      reconcileSchedulesAdmin,
      seedStarterPromotionAdmin,
      trackSponsoredImpression,
      trackSponsoredClick,
    ],
  );

  return <PromotionContext.Provider value={value}>{children}</PromotionContext.Provider>;
}

export function usePromotions() {
  const ctx = useContext(PromotionContext);
  if (!ctx) throw new Error('usePromotions must be used inside PromotionProvider');
  return ctx;
}
