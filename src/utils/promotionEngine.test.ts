import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AppListing } from '../types/app';
import type {
  PaymentMethodRecord,
  PromotionCampaign,
  PromotionPackage,
  PromotionPayment,
} from '../types/promotion';
import {
  DEFAULT_PROMOTION_PLACEMENTS,
  DEFAULT_PROMOTION_SETTINGS,
  buildAdminRemoveAppPatch,
  buildCampaignSelectionPatch,
  buildPackageCampaignDraft,
  buildPaymentSnapshot,
  buildTransactionClaimKey,
  computeAdminPromotionSummary,
  computeCtr,
  computeEndDateIso,
  computeScheduledTransition,
  dhakaLocalToUtcIso,
  filterActiveSponsoredForPlacement,
  formatPaymentStatusCode,
  getCampaignMaxAppsLimit,
  getCampaignSelectedAppIds,
  getEligibleAppsForDeveloper,
  getPackageMaxApps,
  getPaymentStatusMeta,
  isCampaignCurrentlyLive,
  resolvePaymentSnapshotDisplay,
  toDhakaDatetimeLocalValue,
  validateCampaignAppSelection,
  validatePaymentSubmissionInput,
} from './promotionEngine';

function makeApp(overrides: Partial<AppListing> = {}): AppListing {
  return {
    id: 'app-1',
    slug: 'app-one',
    packageName: 'com.example.one',
    name: 'App One',
    shortDescription: 'Fast offline tool.',
    fullDescription: 'Full description here.',
    categorySlug: 'tools',
    appType: 'app',
    tags: ['utility', 'fast'],
    screenshots: [],
    permissionsSummary: [],
    iconGlyph: 'layers',
    developerId: 'dev-1',
    developerName: 'Studio One',
    developerVerified: true,
    currentVersion: {
      versionName: '1.0.0',
      versionCode: 1,
      releasedAt: '2026-01-01T00:00:00.000Z',
      fileSizeLabel: '10 MB',
      minAndroid: 'Android 9+',
      changelog: 'Initial release',
    },
    externalDownload: {
      url: 'https://github.com/example/app/releases/v1',
      hostDomain: 'github.com',
      sourceLabel: 'GitHub',
      sourceType: 'github_release',
      authorizationNote: 'Official repository release link',
      linkHealth: 'ok',
      lastVerifiedAt: '2026-01-01T00:00:00.000Z',
    },
    status: 'published',
    visible: true,
    featured: false,
    featuredRank: null,
    avgRating: 4.5,
    ratingCount: 10,
    clickCount: 100,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    publishedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeCampaign(overrides: Partial<PromotionCampaign> = {}): PromotionCampaign {
  return {
    id: 'camp-1',
    appId: 'app-1',
    appSlug: 'app-one',
    appName: 'App One',
    appIconGlyph: 'layers',
    categorySlug: 'tools',
    developerId: 'dev-1',
    developerName: 'Studio One',
    packageId: 'pkg-1',
    packageName: 'Featured Promotion',
    placement: 'home_featured',
    price: 1500,
    currency: 'BDT',
    durationDays: 7,
    startAt: '2026-12-20T00:00:00.000Z',
    endAt: '2026-12-27T00:00:00.000Z',
    status: 'active',
    paymentStatus: 'verified',
    adminApproved: true,
    impressions: 200,
    uniqueImpressions: 150,
    clicks: 15,
    uniqueClicks: 12,
    createdAt: '2026-12-19T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...overrides,
  };
}

describe('promotionEngine', () => {
  it('converts Asia/Dhaka local schedule round-trips accurately (+06:00)', () => {
    const utc = dhakaLocalToUtcIso('2026-12-24T18:30');
    assert.equal(utc, '2026-12-24T12:30:00.000Z');
    assert.equal(toDhakaDatetimeLocalValue(utc!), '2026-12-24T18:30');
    assert.equal(computeEndDateIso(utc!, 7), '2026-12-31T12:30:00.000Z');
  });

  it('never treats unverified or unapproved campaigns as live even if status is forged', () => {
    const map = Object.fromEntries(DEFAULT_PROMOTION_PLACEMENTS.map((p) => [p.id, p]));
    const now = '2026-12-24T10:00:00.000Z';

    assert.equal(
      isCampaignCurrentlyLive(makeCampaign({ paymentStatus: 'submitted' }), map, DEFAULT_PROMOTION_SETTINGS, now),
      false,
    );
    assert.equal(
      isCampaignCurrentlyLive(makeCampaign({ adminApproved: false }), map, DEFAULT_PROMOTION_SETTINGS, now),
      false,
    );
    assert.equal(
      isCampaignCurrentlyLive(makeCampaign({ status: 'paused' }), map, DEFAULT_PROMOTION_SETTINGS, now),
      false,
    );
    assert.equal(
      isCampaignCurrentlyLive(makeCampaign(), map, { ...DEFAULT_PROMOTION_SETTINGS, promotionsEnabled: false }, now),
      false,
    );
    assert.equal(
      isCampaignCurrentlyLive(makeCampaign(), map, DEFAULT_PROMOTION_SETTINGS, now),
      true,
    );
  });

  it('computes scheduled transitions cleanly and prevents duplicate/unverified activation', () => {
    const beforeStart = '2026-12-19T12:00:00.000Z';
    const midCampaign = '2026-12-24T12:00:00.000Z';
    const afterEnd = '2026-12-28T12:00:00.000Z';

    const approvedCamp = makeCampaign({ status: 'approved' });
    assert.equal(computeScheduledTransition(approvedCamp, beforeStart), null);
    assert.equal(computeScheduledTransition(approvedCamp, midCampaign), 'active');
    assert.equal(computeScheduledTransition(approvedCamp, afterEnd), 'completed');

    const activeCamp = makeCampaign({ status: 'active' });
    assert.equal(computeScheduledTransition(activeCamp, midCampaign), null);
    assert.equal(computeScheduledTransition(activeCamp, afterEnd), 'completed');

    const unverifiedCamp = makeCampaign({ status: 'approved', paymentStatus: 'submitted' });
    assert.equal(computeScheduledTransition(unverifiedCamp, midCampaign), null);
  });

  it('filters sponsored slots by placement, category, query, and visibility', () => {
    const now = '2026-12-24T10:00:00.000Z';
    const apps = [
      makeApp({ id: 'app-1', name: 'Helio Tools', categorySlug: 'tools' }),
      makeApp({ id: 'app-2', name: 'Rift Arena', categorySlug: 'action', appType: 'game' }),
      makeApp({ id: 'app-3', name: 'Hidden App', status: 'suspended' }),
    ];
    const campaigns = [
      makeCampaign({ id: 'c1', appId: 'app-1', placement: 'search_sponsored' }),
      makeCampaign({ id: 'c2', appId: 'app-2', placement: 'search_sponsored' }),
      makeCampaign({ id: 'c3', appId: 'app-3', placement: 'search_sponsored' }),
    ];

    const toolsOnly = filterActiveSponsoredForPlacement(
      campaigns,
      apps,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'search_sponsored',
      { categorySlug: 'tools', nowIso: now },
    );
    assert.equal(toolsOnly.length, 1);
    assert.equal(toolsOnly[0].app.id, 'app-1');

    const queryMatch = filterActiveSponsoredForPlacement(
      campaigns,
      apps,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'search_sponsored',
      { query: 'rift', nowIso: now },
    );
    assert.equal(queryMatch.length, 1);
    assert.equal(queryMatch[0].app.id, 'app-2');
  });

  it('computes real admin revenue strictly from verified payments and accurate CTR', () => {
    assert.equal(computeCtr(0, 10), 0);
    assert.equal(computeCtr(1000, 25), 2.5);

    const campaigns: PromotionCampaign[] = [
      makeCampaign({ id: 'c1', status: 'active', impressions: 400, uniqueImpressions: 300, clicks: 20, uniqueClicks: 16 }),
      makeCampaign({ id: 'c2', status: 'payment_submitted', paymentStatus: 'submitted', adminApproved: false, impressions: 0, uniqueImpressions: 0, clicks: 0, uniqueClicks: 0 }),
      makeCampaign({ id: 'c3', status: 'completed', impressions: 600, uniqueImpressions: 500, clicks: 30, uniqueClicks: 25 }),
    ];

    const payments: PromotionPayment[] = [
      {
        id: 'pay-1',
        campaignId: 'c1',
        appId: 'app-1',
        appName: 'App One',
        developerId: 'dev-1',
        developerName: 'Studio One',
        packageId: 'pkg-1',
        packageName: 'Featured Promotion',
        paymentMethod: 'bKash',
        transactionId: 'TXN1',
        amount: 1500,
        currency: 'BDT',
        status: 'verified',
        submittedAt: '2026-12-19T00:00:00.000Z',
      },
      {
        id: 'pay-2',
        campaignId: 'c2',
        appId: 'app-1',
        appName: 'App One',
        developerId: 'dev-1',
        developerName: 'Studio One',
        packageId: 'pkg-1',
        packageName: 'Featured Promotion',
        paymentMethod: 'Nagad',
        transactionId: 'TXN2',
        amount: 2500,
        currency: 'BDT',
        status: 'submitted',
        submittedAt: '2026-12-20T00:00:00.000Z',
      },
      {
        id: 'pay-3',
        campaignId: 'c3',
        appId: 'app-1',
        appName: 'App One',
        developerId: 'dev-1',
        developerName: 'Studio One',
        packageId: 'pkg-2',
        packageName: 'Spotlight Promotion',
        paymentMethod: 'bKash',
        transactionId: 'TXN3',
        amount: 3500,
        currency: 'BDT',
        status: 'verified',
        submittedAt: '2026-12-10T00:00:00.000Z',
      },
    ];

    const summary = computeAdminPromotionSummary(campaigns, payments, '2026-12-24T10:00:00.000Z');
    assert.equal(summary.totalCampaigns, 3);
    assert.equal(summary.activeCampaigns, 1);
    assert.equal(summary.pendingCampaigns, 1);
    assert.equal(summary.pendingPayments, 1);
    assert.equal(summary.completedCampaigns, 1);
    assert.equal(summary.totalVerifiedRevenue, 5000);
    assert.equal(summary.totalImpressions, 1000);
    assert.equal(summary.totalClicks, 50);
    assert.equal(summary.overallCtr, 5);
  });

  it('ships no hardcoded placeholder payment accounts and excludes refunded or unapproved apps cleanly', () => {
    assert.equal(DEFAULT_PROMOTION_SETTINGS.paymentMethods.length, 0);
    assert.equal(getPaymentStatusMeta('refund_pending').tone, 'amber');
    assert.equal(getPaymentStatusMeta('refunded').label, 'Refunded');
    assert.equal(getPaymentStatusMeta('pending').label, 'Pending Payment');

    const now = '2026-12-24T10:00:00.000Z';
    const apps = [
      makeApp({ id: 'app-pending', status: 'pending_review' }),
      makeApp({ id: 'app-changes', status: 'changes_requested' }),
    ];
    const campaigns = [
      makeCampaign({ id: 'c-p', appId: 'app-pending', placement: 'home_featured' }),
      makeCampaign({ id: 'c-ch', appId: 'app-changes', placement: 'home_featured' }),
    ];
    const slots = filterActiveSponsoredForPlacement(
      campaigns,
      apps,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'home_featured',
      { nowIso: now },
    );
    assert.equal(slots.length, 0);

    const payments: PromotionPayment[] = [
      {
        id: 'p-ref',
        campaignId: 'c1',
        appId: 'app-1',
        appName: 'App One',
        developerId: 'dev-1',
        developerName: 'Studio One',
        packageId: 'pkg-1',
        packageName: 'Basic',
        paymentMethod: 'bKash',
        transactionId: 'TXN-REF',
        amount: 2000,
        currency: 'BDT',
        status: 'refunded',
        submittedAt: '2026-12-19T00:00:00.000Z',
      },
      {
        id: 'p-pend',
        campaignId: 'c2',
        appId: 'app-1',
        appName: 'App One',
        developerId: 'dev-1',
        developerName: 'Studio One',
        packageId: 'pkg-1',
        packageName: 'Basic',
        paymentMethod: 'Nagad',
        transactionId: 'TXN-P',
        amount: 1000,
        currency: 'BDT',
        status: 'pending',
        submittedAt: '2026-12-19T00:00:00.000Z',
      },
    ];
    const summary = computeAdminPromotionSummary([], payments, now);
    assert.equal(summary.totalVerifiedRevenue, 0);
    assert.equal(summary.pendingPayments, 1);
  });

  it('captures immutable payment snapshots and preserves old values even after gateway edits', () => {
    const gateway: PaymentMethodRecord = {
      id: 'pm-bkash-1',
      name: 'bKash',
      methodKey: 'bkash',
      logoUrl: 'https://cdn.example.com/bkash.png',
      accountNumber: '01700000001',
      accountType: 'personal',
      instructions: 'Use Send Money with Campaign ID as reference.',
      supportedPaymentType: 'Send Money',
      active: true,
      displayOrder: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const camp = makeCampaign({ price: 1800, currency: 'BDT' });
    const snapshot = buildPaymentSnapshot(gateway, camp);

    assert.equal(snapshot.paymentMethodName, 'bKash');
    assert.equal(snapshot.paymentAccountNumber, '01700000001');
    assert.equal(snapshot.paymentAccountType, 'personal');
    assert.equal(snapshot.paymentSupportedAction, 'Send Money');
    assert.equal(snapshot.submittedAmount, 1800);

    const savedPayment: PromotionPayment = {
      id: 'pay-snap-1',
      campaignId: camp.id,
      appId: camp.appId,
      appName: camp.appName,
      developerId: camp.developerId,
      developerName: camp.developerName,
      packageId: camp.packageId,
      packageName: camp.packageName,
      ...snapshot,
      transactionId: 'BKS99X102',
      paymentReference: 'REF-ALPHA',
      status: 'pending_verification',
      submittedAt: '2026-12-24T12:00:00.000Z',
    };

    // Mutate gateway object as if Admin changed account number later
    gateway.accountNumber = '01999999999';
    gateway.name = 'bKash Merchant';

    const resolved = resolvePaymentSnapshotDisplay(savedPayment);
    assert.equal(resolved.methodName, 'bKash');
    assert.equal(resolved.accountNumber, '01700000001');
    assert.equal(resolved.submittedAmount, 1800);
    assert.equal(resolved.hasFullSnapshot, true);
    assert.equal(getPaymentStatusMeta('pending_verification').label, 'Pending Verification');
    assert.equal(formatPaymentStatusCode('pending_verification'), 'PENDING_VERIFICATION');

    const map = Object.fromEntries(DEFAULT_PROMOTION_PLACEMENTS.map((p) => [p.id, p]));
    assert.equal(
      isCampaignCurrentlyLive(
        makeCampaign({ paymentStatus: 'pending_verification', status: 'active' }),
        map,
        DEFAULT_PROMOTION_SETTINGS,
        '2026-12-24T10:00:00.000Z',
      ),
      false,
    );
  });

  it('validates transaction submissions and builds deterministic claim keys blocking duplicates', () => {
    const activeGateway: PaymentMethodRecord = {
      id: 'pm-nagad',
      name: 'Nagad',
      methodKey: 'nagad',
      accountNumber: '01800000002',
      accountType: 'merchant',
      instructions: 'Complete payment and copy Txn ID.',
      supportedPaymentType: 'Payment',
      active: true,
      displayOrder: 2,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };

    const existing: PromotionPayment[] = [
      {
        id: 'p-1',
        campaignId: 'c1',
        appId: 'a1',
        appName: 'App',
        developerId: 'd1',
        developerName: 'Dev',
        packageId: 'pkg1',
        packageName: 'Basic',
        paymentMethod: 'Nagad (merchant)',
        transactionId: 'NGD123456',
        amount: 500,
        currency: 'BDT',
        status: 'pending_verification',
        submittedAt: '2026-12-24T00:00:00.000Z',
      },
      {
        id: 'p-2',
        campaignId: 'c2',
        appId: 'a1',
        appName: 'App',
        developerId: 'd1',
        developerName: 'Dev',
        packageId: 'pkg1',
        packageName: 'Basic',
        paymentMethod: 'Nagad (merchant)',
        transactionId: 'REJ999999',
        amount: 500,
        currency: 'BDT',
        status: 'rejected',
        submittedAt: '2026-12-23T00:00:00.000Z',
      },
    ];

    assert.equal(validatePaymentSubmissionInput({ method: null, transactionId: 'ABC1234' }).ok, false);
    assert.equal(
      validatePaymentSubmissionInput({ method: { ...activeGateway, active: false }, transactionId: 'ABC1234' }).ok,
      false,
    );
    assert.equal(
      validatePaymentSubmissionInput({ method: activeGateway, transactionId: 'ab' }).ok,
      false,
    );
    assert.equal(
      validatePaymentSubmissionInput({ method: activeGateway, transactionId: 'ngd123456', existingPayments: existing }).ok,
      false,
    );
    assert.equal(
      validatePaymentSubmissionInput({
        method: activeGateway,
        transactionId: 'REJ999999',
        existingPayments: existing,
      }).ok,
      true,
    );

    const k1 = buildTransactionClaimKey('nagad', '  TXN 98A-42C19 ');
    const k2 = buildTransactionClaimKey('NAGAD', 'txn 98a-42c19');
    const k3 = buildTransactionClaimKey('bkash', 'txn 98a-42c19');
    assert.equal(k1, k2);
    assert.notEqual(k1, k3);
    assert.match(k1, /^[a-zA-Z0-9_-]{1,128}$/);

    const summary = computeAdminPromotionSummary([], existing, '2026-12-24T10:00:00.000Z');
    assert.equal(summary.pendingPayments, 1);
  });
});

function makePackage(overrides: Partial<PromotionPackage> = {}): PromotionPackage {
  return {
    id: 'pkg-multi-3',
    name: 'Growth Bundle',
    description: 'Promote multiple eligible apps under one verified campaign.',
    price: 2200,
    currency: 'BDT',
    durationDays: 7,
    allowedPlacements: ['home_featured', 'search_sponsored'],
    maxAppsPerCampaign: 3,
    maxActiveCampaigns: 5,
    maxImpressionsPerCampaign: 0,
    active: true,
    sortOrder: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('package-based multi-app promotion system (12 required scenarios)', () => {
  const devApps: AppListing[] = Array.from({ length: 12 }, (_, idx) =>
    makeApp({
      id: `dev-app-${idx + 1}`,
      slug: `dev-app-${idx + 1}`,
      name: `Developer App ${idx + 1}`,
      developerId: 'dev-1',
      categorySlug: 'tools',
      status: 'published',
      visible: true,
    }),
  );

  it('TC1: supports dynamic Admin-configured maxAppsPerCampaign without hardcoding', () => {
    assert.equal(getPackageMaxApps(makePackage({ maxAppsPerCampaign: 2 })), 2);
    assert.equal(getPackageMaxApps(makePackage({ maxAppsPerCampaign: 7 })), 7);
    assert.equal(getPackageMaxApps(makePackage({ maxAppsPerCampaign: 0 })), 1);
    assert.equal(getPackageMaxApps(makePackage({ maxAppsPerCampaign: 80 })), 50);
  });

  it('TC2: blocks app selection and Sponsored display while payment is unverified or unapproved', () => {
    const pkg = makePackage({ maxAppsPerCampaign: 3, price: 2400 });
    const startAt = '2026-12-20T00:00:00.000Z';
    const draft = buildPackageCampaignDraft({
      id: 'camp-tc2',
      pkg,
      developerId: 'dev-1',
      developerName: 'Studio One',
      placement: 'home_featured',
      startAtIso: startAt,
      submitNow: true,
      nowIso: '2026-12-20T00:00:00.000Z',
    });

    assert.equal(draft.appId, 'pending-selection');
    assert.equal(draft.packagePriceSnapshot, 2400);
    assert.equal(draft.maxAppsPerCampaignSnapshot, 3);
    assert.deepEqual(draft.selectedAppIds, []);

    const submittedPending: PromotionCampaign = {
      ...draft,
      status: 'payment_submitted',
      paymentStatus: 'pending_verification',
      paymentRecordId: 'pay-tc2',
    };

    const blockedPendingPay = validateCampaignAppSelection({
      campaign: submittedPending,
      selectedAppIds: ['dev-app-1'],
      allApps: devApps,
      developerId: 'dev-1',
    });
    assert.equal(blockedPendingPay.ok, false);

    const blockedUnapproved: PromotionCampaign = {
      ...submittedPending,
      paymentStatus: 'verified',
      adminApproved: false,
      status: 'pending_approval',
    };
    const blockedAppCheck = validateCampaignAppSelection({
      campaign: blockedUnapproved,
      selectedAppIds: ['dev-app-1'],
      allApps: devApps,
      developerId: 'dev-1',
    });
    assert.equal(blockedAppCheck.ok, false);

    const map = Object.fromEntries(DEFAULT_PROMOTION_PLACEMENTS.map((p) => [p.id, p]));
    assert.equal(
      isCampaignCurrentlyLive(submittedPending, map, DEFAULT_PROMOTION_SETTINGS, '2026-12-24T10:00:00.000Z'),
      false,
    );
  });

  it('TC3 & TC4 & TC5: enforces min 1 app, allows up to package limit, and rejects exceeding limit', () => {
    const unlocked: PromotionCampaign = {
      ...buildPackageCampaignDraft({
        id: 'camp-tc3',
        pkg: makePackage({ maxAppsPerCampaign: 3 }),
        developerId: 'dev-1',
        developerName: 'Studio One',
        placement: 'home_featured',
        startAtIso: '2026-12-20T00:00:00.000Z',
        submitNow: true,
      }),
      status: 'awaiting_app_selection',
      paymentStatus: 'verified',
      adminApproved: true,
      campaignApprovalStatus: 'approved',
    };

    // TC5: selecting 0 apps fails
    const zeroResult = validateCampaignAppSelection({
      campaign: unlocked,
      selectedAppIds: [],
      allApps: devApps,
      developerId: 'dev-1',
    });
    assert.equal(zeroResult.ok, false);

    // TC4: selecting 4 apps for max=3 fails
    const overLimit = validateCampaignAppSelection({
      campaign: unlocked,
      selectedAppIds: ['dev-app-1', 'dev-app-2', 'dev-app-3', 'dev-app-4'],
      allApps: devApps,
      developerId: 'dev-1',
    });
    assert.equal(overLimit.ok, false);

    // TC3: selecting 3 apps succeeds and transitions to active
    const valid = validateCampaignAppSelection({
      campaign: unlocked,
      selectedAppIds: ['dev-app-1', 'dev-app-2', 'dev-app-3'],
      allApps: devApps,
      developerId: 'dev-1',
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.deepEqual(valid.cleanIds, ['dev-app-1', 'dev-app-2', 'dev-app-3']);
      const patch = buildCampaignSelectionPatch({
        campaign: unlocked,
        selectedApps: valid.selectedApps,
        snapshots: valid.snapshots,
        startAtIso: '2026-12-20T00:00:00.000Z',
        nowIso: '2026-12-24T10:00:00.000Z',
      });
      assert.equal(patch.status, 'active');
      assert.equal(patch.selectedAppCount, 3);
      assert.equal(patch.appId, 'dev-app-1');
    }
  });

  it('TC6: supports deselecting an existing app and swapping in another eligible app', () => {
    const activeCamp = makeCampaign({
      developerId: 'dev-1',
      maxAppsPerCampaignSnapshot: 3,
      selectedAppIds: ['dev-app-1', 'dev-app-2', 'dev-app-3'],
      selectedAppCount: 3,
      status: 'active',
    });

    const swapped = validateCampaignAppSelection({
      campaign: activeCamp,
      selectedAppIds: ['dev-app-1', 'dev-app-3', 'dev-app-5'],
      allApps: devApps,
      developerId: 'dev-1',
    });
    assert.equal(swapped.ok, true);
    if (swapped.ok) {
      const patch = buildCampaignSelectionPatch({
        campaign: activeCamp,
        selectedApps: swapped.selectedApps,
        snapshots: swapped.snapshots,
        startAtIso: activeCamp.startAt,
        nowIso: '2026-12-24T10:00:00.000Z',
      });
      assert.deepEqual(patch.selectedAppIds, ['dev-app-1', 'dev-app-3', 'dev-app-5']);
      assert.equal(patch.selectedAppCount, 3);
      assert.equal(patch.selectedAppsSnapshot?.length, 3);
    }
  });

  it('TC7 & TC8: blocks cross-developer ownership tampering and non-published/suspended apps', () => {
    const mixedCatalog: AppListing[] = [
      ...devApps.slice(0, 2),
      makeApp({ id: 'other-dev-app', name: 'Foreign App', developerId: 'dev-2', status: 'published' }),
      makeApp({ id: 'pending-app', name: 'Pending App', developerId: 'dev-1', status: 'pending_review' }),
      makeApp({ id: 'rejected-app', name: 'Rejected App', developerId: 'dev-1', status: 'rejected' }),
      makeApp({ id: 'suspended-app', name: 'Suspended App', developerId: 'dev-1', status: 'suspended' }),
    ];

    const eligible = getEligibleAppsForDeveloper(mixedCatalog, 'dev-1');
    assert.deepEqual(
      eligible.map((a) => a.id),
      ['dev-app-1', 'dev-app-2'],
    );

    const camp = makeCampaign({
      developerId: 'dev-1',
      maxAppsPerCampaignSnapshot: 5,
      status: 'awaiting_app_selection',
    });

    const foreignCheck = validateCampaignAppSelection({
      campaign: camp,
      selectedAppIds: ['other-dev-app'],
      allApps: mixedCatalog,
      developerId: 'dev-1',
    });
    assert.equal(foreignCheck.ok, false);

    for (const badId of ['pending-app', 'rejected-app', 'suspended-app']) {
      const statusCheck = validateCampaignAppSelection({
        campaign: camp,
        selectedAppIds: [badId],
        allApps: mixedCatalog,
        developerId: 'dev-1',
      });
      assert.equal(statusCheck.ok, false);
    }

    // Even if tampered IDs exist in a stored campaign, storefront rendering excludes them
    const forgedCamp = makeCampaign({
      developerId: 'dev-1',
      placement: 'home_featured',
      maxAppsPerCampaignSnapshot: 5,
      selectedAppIds: ['dev-app-1', 'other-dev-app', 'suspended-app'],
      status: 'active',
    });
    const rendered = filterActiveSponsoredForPlacement(
      [forgedCamp],
      mixedCatalog,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'home_featured',
      { nowIso: '2026-12-24T10:00:00.000Z' },
    );
    assert.deepEqual(
      rendered.map((r) => r.app.id),
      ['dev-app-1'],
    );
  });

  it('TC9: isolates Sponsored placement strictly to the 3 selected apps out of 12 owned apps', () => {
    const camp = makeCampaign({
      id: 'camp-isolation',
      developerId: 'dev-1',
      placement: 'home_featured',
      maxAppsPerCampaignSnapshot: 3,
      selectedAppIds: ['dev-app-2', 'dev-app-7', 'dev-app-11'],
      selectedAppCount: 3,
      status: 'active',
    });
    const slots = filterActiveSponsoredForPlacement(
      [camp],
      devApps,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'home_featured',
      { nowIso: '2026-12-24T10:00:00.000Z' },
    );
    assert.deepEqual(
      slots.map((s) => s.app.id),
      ['dev-app-2', 'dev-app-7', 'dev-app-11'],
    );
    assert.equal(slots.length, 3);
  });

  it('TC10: Admin individual app removal stops Sponsored placement only for the removed app', () => {
    const camp = makeCampaign({
      id: 'camp-admin-remove',
      developerId: 'dev-1',
      placement: 'home_featured',
      maxAppsPerCampaignSnapshot: 3,
      selectedAppIds: ['dev-app-1', 'dev-app-2', 'dev-app-3'],
      selectedAppCount: 3,
      status: 'active',
    });
    const nowIso = '2026-12-24T10:00:00.000Z';

    const patch1 = buildAdminRemoveAppPatch(camp, 'dev-app-2', devApps, nowIso);
    const updatedCamp1: PromotionCampaign = { ...camp, ...patch1 };
    assert.deepEqual(updatedCamp1.selectedAppIds, ['dev-app-1', 'dev-app-3']);
    assert.equal(updatedCamp1.selectedAppCount, 2);
    assert.equal(updatedCamp1.status, 'active');

    const slotsAfterFirstRemove = filterActiveSponsoredForPlacement(
      [updatedCamp1],
      devApps,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'home_featured',
      { nowIso },
    );
    assert.deepEqual(
      slotsAfterFirstRemove.map((s) => s.app.id),
      ['dev-app-1', 'dev-app-3'],
    );

    const patch2 = buildAdminRemoveAppPatch(updatedCamp1, 'dev-app-1', devApps, nowIso);
    const patch3 = buildAdminRemoveAppPatch({ ...updatedCamp1, ...patch2 }, 'dev-app-3', devApps, nowIso);
    assert.deepEqual(patch3.selectedAppIds, []);
    assert.equal(patch3.status, 'awaiting_app_selection');
  });

  it('TC11: stops Sponsored placements on expiration, pause, or cancellation without removing app listings', () => {
    const camp = makeCampaign({
      developerId: 'dev-1',
      placement: 'home_featured',
      maxAppsPerCampaignSnapshot: 3,
      selectedAppIds: ['dev-app-1', 'dev-app-2'],
      selectedAppCount: 2,
      startAt: '2026-12-20T00:00:00.000Z',
      endAt: '2026-12-27T00:00:00.000Z',
      status: 'active',
    });

    const afterExpiry = '2026-12-28T00:00:00.000Z';
    assert.equal(computeScheduledTransition(camp, afterExpiry), 'completed');
    assert.equal(
      filterActiveSponsoredForPlacement(
        [camp],
        devApps,
        DEFAULT_PROMOTION_PLACEMENTS,
        DEFAULT_PROMOTION_SETTINGS,
        'home_featured',
        { nowIso: afterExpiry },
      ).length,
      0,
    );

    for (const stoppedStatus of ['paused', 'cancelled'] as const) {
      assert.equal(
        filterActiveSponsoredForPlacement(
          [{ ...camp, status: stoppedStatus }],
          devApps,
          DEFAULT_PROMOTION_PLACEMENTS,
          DEFAULT_PROMOTION_SETTINGS,
          'home_featured',
          { nowIso: '2026-12-24T10:00:00.000Z' },
        ).length,
        0,
      );
    }
    // Original catalog apps remain untouched
    assert.equal(devApps.length, 12);
  });

  it('TC12: preserves historical campaign limit/price snapshots after Admin edits package, and hides mid-campaign suspended apps cleanly', () => {
    const pkg = makePackage({ id: 'pkg-snap', price: 1500, maxAppsPerCampaign: 3 });
    const purchased = buildPackageCampaignDraft({
      id: 'camp-snap',
      pkg,
      developerId: 'dev-1',
      developerName: 'Studio One',
      placement: 'home_featured',
      startAtIso: '2026-12-20T00:00:00.000Z',
      submitNow: true,
    });

    // Admin later changes package configuration to max 8 apps and price 4500
    pkg.maxAppsPerCampaign = 8;
    pkg.price = 4500;

    // Purchased campaign keeps its original immutable snapshots
    assert.equal(getCampaignMaxAppsLimit(purchased), 3);
    assert.equal(purchased.packagePriceSnapshot, 1500);
    assert.equal(purchased.price, 1500);

    // Mid-campaign app suspension immediately hides only the suspended app while sibling stays live
    const midCatalog = devApps.map((a) =>
      a.id === 'dev-app-2' ? { ...a, status: 'suspended' as const } : a,
    );
    const liveCamp: PromotionCampaign = {
      ...purchased,
      paymentStatus: 'verified',
      adminApproved: true,
      campaignApprovalStatus: 'approved',
      status: 'active',
      selectedAppIds: ['dev-app-1', 'dev-app-2'],
      selectedAppCount: 2,
    };
    const slots = filterActiveSponsoredForPlacement(
      [liveCamp],
      midCatalog,
      DEFAULT_PROMOTION_PLACEMENTS,
      DEFAULT_PROMOTION_SETTINGS,
      'home_featured',
      { nowIso: '2026-12-24T10:00:00.000Z' },
    );
    assert.deepEqual(
      slots.map((s) => s.app.id),
      ['dev-app-1'],
    );
    assert.deepEqual(getCampaignSelectedAppIds(liveCamp), ['dev-app-1', 'dev-app-2']);
  });
});
