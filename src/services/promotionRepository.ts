import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebaseDb, handleFirestoreError, OperationType } from '../config/firebase';
import {
  fetchWithPublicCache,
  invalidatePublicCache,
} from '../utils/publicCache';
import {
  recordFirebaseCacheHit,
  recordFirebaseError,
  recordFirebaseRead,
  recordFirebaseWrite,
} from '../utils/firebaseMetrics';
import type {
  PaymentMethodRecord,
  PaymentTransactionClaim,
  PromotionCampaign,
  PromotionCampaignStatus,
  PromotionEvent,
  PromotionPackage,
  PromotionPayment,
  PromotionPlacementConfig,
  PromotionSettings,
} from '../types/promotion';
import { chunkItems } from '../utils/quotaOptimizer';
import {
  DEFAULT_PROMOTION_PLACEMENTS,
  DEFAULT_PROMOTION_SETTINGS,
} from '../utils/promotionEngine';

const PROMO_CACHE_TTL_MS = 20 * 60 * 1000;
const PROMO_LIVE_CAMPAIGNS_TTL_MS = 3 * 60 * 1000;

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = stripUndefined(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

function normalizePackage(id: string, raw: Omit<PromotionPackage, 'id'> & Partial<Pick<PromotionPackage, 'id'>>): PromotionPackage {
  return {
    ...raw,
    id: raw.id || id,
    maxAppsPerCampaign: Math.max(1, Math.min(50, Math.round(Number(raw.maxAppsPerCampaign) || 1))),
  };
}

export const promotionRepo = {
  async fetchPublicPackages(): Promise<PromotionPackage[]> {
    const path = 'promotion_packages';
    return fetchWithPublicCache(
      'promo_packages_v1',
      PROMO_CACHE_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const q = query(collection(firebaseDb, path), where('active', '==', true), limit(30));
          const snap = await getDocs(q);
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs
            .map((d) => normalizePackage(d.id, d.data() as Omit<PromotionPackage, 'id'>))
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        } catch (error) {
          recordFirebaseError(path, 'list', error);
          return [];
        }
      },
      { onHit: () => recordFirebaseCacheHit(path) },
    );
  },

  async fetchAllPackagesAdmin(): Promise<PromotionPackage[]> {
    const path = 'promotion_packages';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => normalizePackage(d.id, d.data() as Omit<PromotionPackage, 'id'>))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    } catch (error) {
      recordFirebaseError(path, 'list_admin', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchPlacements(): Promise<PromotionPlacementConfig[]> {
    const path = 'promotion_placements';
    return fetchWithPublicCache(
      'promo_placements_v1',
      PROMO_CACHE_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const q = query(collection(firebaseDb, path), limit(10));
          const snap = await getDocs(q);
          recordFirebaseRead(path, snap.size, performance.now() - started);
          if (snap.empty) return DEFAULT_PROMOTION_PLACEMENTS;
          const byId = new Map<string, PromotionPlacementConfig>();
          for (const d of snap.docs) {
            const item = d.data() as PromotionPlacementConfig;
            byId.set(d.id, item);
          }
          return DEFAULT_PROMOTION_PLACEMENTS.map((def) => byId.get(def.id) || def);
        } catch (error) {
          recordFirebaseError(path, 'list', error);
          return DEFAULT_PROMOTION_PLACEMENTS;
        }
      },
      { onHit: () => recordFirebaseCacheHit(path) },
    );
  },

  async fetchSettings(): Promise<PromotionSettings> {
    const path = 'promotion_settings';
    return fetchWithPublicCache(
      'promo_settings_v1',
      PROMO_CACHE_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const snap = await getDoc(doc(firebaseDb, 'promotion_settings', 'general'));
          recordFirebaseRead(path, snap.exists() ? 1 : 0, performance.now() - started);
          if (!snap.exists()) return DEFAULT_PROMOTION_SETTINGS;
          const data = snap.data() as Partial<PromotionSettings>;
          return {
            id: 'general',
            promotionsEnabled:
              typeof data.promotionsEnabled === 'boolean' ? data.promotionsEnabled : true,
            currency: typeof data.currency === 'string' && data.currency ? data.currency : 'BDT',
            defaultInstructions:
              typeof data.defaultInstructions === 'string'
                ? data.defaultInstructions
                : DEFAULT_PROMOTION_SETTINGS.defaultInstructions,
            requireManualApproval:
              typeof data.requireManualApproval === 'boolean' ? data.requireManualApproval : true,
            maxCampaignsPerDeveloper:
              typeof data.maxCampaignsPerDeveloper === 'number' ? data.maxCampaignsPerDeveloper : 5,
            paymentMethods: Array.isArray(data.paymentMethods)
              ? data.paymentMethods
              : DEFAULT_PROMOTION_SETTINGS.paymentMethods,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : DEFAULT_PROMOTION_SETTINGS.updatedAt,
          };
        } catch (error) {
          recordFirebaseError(path, 'get', error);
          return DEFAULT_PROMOTION_SETTINGS;
        }
      },
      { onHit: () => recordFirebaseCacheHit(path) },
    );
  },

  async fetchActivePaymentMethods(): Promise<PaymentMethodRecord[]> {
    const path = 'payment_methods';
    return fetchWithPublicCache(
      'promo_methods_v1',
      PROMO_CACHE_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const q = query(collection(firebaseDb, path), where('active', '==', true), limit(30));
          const snap = await getDocs(q);
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentMethodRecord, 'id'>) }))
            .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        } catch (error) {
          recordFirebaseError(path, 'list', error);
          return [];
        }
      },
      { onHit: () => recordFirebaseCacheHit(path) },
    );
  },

  async fetchAllPaymentMethodsAdmin(): Promise<PaymentMethodRecord[]> {
    const path = 'payment_methods';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentMethodRecord, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    } catch (error) {
      recordFirebaseError(path, 'list_admin', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchPaymentMethodById(methodId: string): Promise<PaymentMethodRecord | null> {
    const path = `payment_methods/${methodId}`;
    const started = performance.now();
    try {
      const snap = await getDoc(doc(firebaseDb, 'payment_methods', methodId));
      recordFirebaseRead('payment_methods', snap.exists() ? 1 : 0, performance.now() - started);
      if (!snap.exists()) return null;
      return { id: snap.id, ...(snap.data() as Omit<PaymentMethodRecord, 'id'>) };
    } catch (error) {
      recordFirebaseError('payment_methods', 'get', error);
      return null;
    }
  },

  async fetchLiveCampaignsPublic(): Promise<PromotionCampaign[]> {
    const path = 'promotion_campaigns';
    return fetchWithPublicCache(
      'promo_campaigns_live_v1',
      PROMO_LIVE_CAMPAIGNS_TTL_MS,
      async () => {
        const started = performance.now();
        try {
          const q = query(
            collection(firebaseDb, path),
            where('status', 'in', ['active', 'approved']),
            limit(60),
          );
          const snap = await getDocs(q);
          recordFirebaseRead(path, snap.size, performance.now() - started);
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionCampaign, 'id'>) }));
        } catch (error) {
          recordFirebaseError(path, 'list_live', error);
          return [];
        }
      },
      { onHit: () => recordFirebaseCacheHit(path) },
    );
  },

  async fetchDeveloperCampaigns(uid: string): Promise<PromotionCampaign[]> {
    const path = 'promotion_campaigns';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(60));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionCampaign, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list_dev', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchDeveloperPayments(uid: string): Promise<PromotionPayment[]> {
    const path = 'promotion_payments';
    const started = performance.now();
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(60));
      const snap = await getDocs(q);
      recordFirebaseRead(path, snap.size, performance.now() - started);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionPayment, 'id'>) }))
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    } catch (error) {
      recordFirebaseError(path, 'list_dev', error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAdminPromotionData(): Promise<{
    packages: PromotionPackage[];
    placements: PromotionPlacementConfig[];
    settings: PromotionSettings;
    paymentMethods: PaymentMethodRecord[];
    campaigns: PromotionCampaign[];
    payments: PromotionPayment[];
    events: PromotionEvent[];
  }> {
    const started = performance.now();
    try {
      const safeOrderedQuery = async (colName: string, field: string, maxDocs: number) => {
        try {
          return await getDocs(query(collection(firebaseDb, colName), orderBy(field, 'desc'), limit(maxDocs)));
        } catch {
          return await getDocs(query(collection(firebaseDb, colName), limit(maxDocs)));
        }
      };

      const [pkgSnap, placeSnap, setSnap, methodSnap, campSnap, paySnap, evtSnap] = await Promise.all([
        getDocs(query(collection(firebaseDb, 'promotion_packages'), limit(50))),
        getDocs(query(collection(firebaseDb, 'promotion_placements'), limit(10))),
        getDoc(doc(firebaseDb, 'promotion_settings', 'general')),
        getDocs(query(collection(firebaseDb, 'payment_methods'), limit(50))),
        safeOrderedQuery('promotion_campaigns', 'createdAt', 150),
        safeOrderedQuery('promotion_payments', 'submittedAt', 150),
        safeOrderedQuery('promotion_events', 'createdAt', 120),
      ]);

      const elapsed = performance.now() - started;
      recordFirebaseRead('promotion_packages', pkgSnap.size, elapsed);
      recordFirebaseRead('promotion_placements', placeSnap.size, elapsed);
      recordFirebaseRead('promotion_settings', setSnap.exists() ? 1 : 0, elapsed);
      recordFirebaseRead('payment_methods', methodSnap.size, elapsed);
      recordFirebaseRead('promotion_campaigns', campSnap.size, elapsed);
      recordFirebaseRead('promotion_payments', paySnap.size, elapsed);
      recordFirebaseRead('promotion_events', evtSnap.size, elapsed);

      const byId = new Map<string, PromotionPlacementConfig>();
      for (const d of placeSnap.docs) byId.set(d.id, d.data() as PromotionPlacementConfig);
      const placements = DEFAULT_PROMOTION_PLACEMENTS.map((def) => byId.get(def.id) || def);

      const settings = setSnap.exists()
        ? (setSnap.data() as PromotionSettings)
        : DEFAULT_PROMOTION_SETTINGS;

      return {
        packages: pkgSnap.docs
          .map((d) => normalizePackage(d.id, d.data() as Omit<PromotionPackage, 'id'>))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
        placements,
        settings,
        paymentMethods: methodSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentMethodRecord, 'id'>) }))
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
        campaigns: campSnap.docs
          .map((d) => d.data() as PromotionCampaign)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        payments: paySnap.docs
          .map((d) => d.data() as PromotionPayment)
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
        events: evtSnap.docs
          .map((d) => d.data() as PromotionEvent)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      };
    } catch (error) {
      recordFirebaseError('admin-promotions', 'list', error);
      handleFirestoreError(error, OperationType.LIST, 'admin-promotions');
    }
  },

  async savePackage(pkg: PromotionPackage): Promise<void> {
    const path = `promotion_packages/${pkg.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'promotion_packages', pkg.id), stripUndefined({ ...pkg }));
      recordFirebaseWrite('promotion_packages', performance.now() - started);
      invalidatePublicCache('promo_packages');
    } catch (error) {
      recordFirebaseError('promotion_packages', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deletePackage(packageId: string): Promise<void> {
    const path = `promotion_packages/${packageId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'promotion_packages', packageId));
      recordFirebaseWrite('promotion_packages', performance.now() - started);
      invalidatePublicCache('promo_packages');
    } catch (error) {
      recordFirebaseError('promotion_packages', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async savePlacement(cfg: PromotionPlacementConfig): Promise<void> {
    const path = `promotion_placements/${cfg.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'promotion_placements', cfg.id), stripUndefined({ ...cfg }));
      recordFirebaseWrite('promotion_placements', performance.now() - started);
      invalidatePublicCache('promo_placements');
    } catch (error) {
      recordFirebaseError('promotion_placements', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveSettings(settings: PromotionSettings): Promise<void> {
    const path = 'promotion_settings/general';
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'promotion_settings', 'general'), stripUndefined({ ...settings }));
      recordFirebaseWrite('promotion_settings', performance.now() - started);
      invalidatePublicCache('promo_settings');
    } catch (error) {
      recordFirebaseError('promotion_settings', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async savePaymentMethod(method: PaymentMethodRecord): Promise<void> {
    const path = `payment_methods/${method.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'payment_methods', method.id), stripUndefined({ ...method }));
      recordFirebaseWrite('payment_methods', performance.now() - started);
      invalidatePublicCache('promo_methods');
    } catch (error) {
      recordFirebaseError('payment_methods', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deletePaymentMethod(methodId: string): Promise<void> {
    const path = `payment_methods/${methodId}`;
    const started = performance.now();
    try {
      await deleteDoc(doc(firebaseDb, 'payment_methods', methodId));
      recordFirebaseWrite('payment_methods', performance.now() - started);
      invalidatePublicCache('promo_methods');
    } catch (error) {
      recordFirebaseError('payment_methods', 'delete', error);
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveCampaign(campaign: PromotionCampaign): Promise<void> {
    const path = `promotion_campaigns/${campaign.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'promotion_campaigns', campaign.id), stripUndefined({ ...campaign }));
      recordFirebaseWrite('promotion_campaigns', performance.now() - started);
      invalidatePublicCache('promo_campaigns_live');
    } catch (error) {
      recordFirebaseError('promotion_campaigns', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateCampaignFields(
    campaignId: string,
    fields: Partial<PromotionCampaign> & { status?: PromotionCampaignStatus },
  ): Promise<void> {
    const path = `promotion_campaigns/${campaignId}`;
    const started = performance.now();
    try {
      await updateDoc(doc(firebaseDb, 'promotion_campaigns', campaignId), stripUndefined({ ...fields }));
      recordFirebaseWrite('promotion_campaigns', performance.now() - started);
      invalidatePublicCache('promo_campaigns_live');
    } catch (error) {
      recordFirebaseError('promotion_campaigns', 'update', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async batchUpdateCampaignStatuses(
    updates: Array<{ id: string; status: PromotionCampaignStatus; updatedAt: string }>,
  ): Promise<void> {
    if (updates.length === 0) return;
    const started = performance.now();
    try {
      for (const group of chunkItems(updates, 400)) {
        const batch = writeBatch(firebaseDb);
        for (const item of group) {
          batch.update(doc(firebaseDb, 'promotion_campaigns', item.id), {
            status: item.status,
            updatedAt: item.updatedAt,
          });
        }
        await batch.commit();
      }
      recordFirebaseWrite('promotion_campaigns', performance.now() - started);
      invalidatePublicCache('promo_campaigns_live');
    } catch (error) {
      recordFirebaseError('promotion_campaigns', 'batch_update', error);
      throw error;
    }
  },

  async savePayment(payment: PromotionPayment): Promise<void> {
    const path = `promotion_payments/${payment.id}`;
    const started = performance.now();
    try {
      await setDoc(doc(firebaseDb, 'promotion_payments', payment.id), stripUndefined({ ...payment }));
      recordFirebaseWrite('promotion_payments', performance.now() - started);
    } catch (error) {
      recordFirebaseError('promotion_payments', 'write', error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async submitPaymentWithClaim(
    payment: PromotionPayment,
    claim: PaymentTransactionClaim,
    campaignPatch: Partial<PromotionCampaign>,
  ): Promise<void> {
    const started = performance.now();
    const batch = writeBatch(firebaseDb);
    batch.set(
      doc(firebaseDb, 'promotion_payments', payment.id),
      stripUndefined({ ...payment }),
    );
    batch.set(
      doc(firebaseDb, 'payment_txn_claims', claim.id),
      stripUndefined({ ...claim }),
    );
    batch.update(
      doc(firebaseDb, 'promotion_campaigns', payment.campaignId),
      stripUndefined({ ...campaignPatch }),
    );
    await batch.commit();
    recordFirebaseWrite('promotion_payments', performance.now() - started);
    invalidatePublicCache('promo_campaigns_live');
  },

  async releaseTransactionClaimAdmin(claimId: string): Promise<void> {
    try {
      await deleteDoc(doc(firebaseDb, 'payment_txn_claims', claimId));
    } catch {
      // Best-effort cleanup if claim doc didn't exist for legacy records
    }
  },

  async updatePaymentFields(
    paymentId: string,
    fields: Partial<PromotionPayment>,
  ): Promise<void> {
    const path = `promotion_payments/${paymentId}`;
    const started = performance.now();
    try {
      await updateDoc(doc(firebaseDb, 'promotion_payments', paymentId), stripUndefined({ ...fields }));
      recordFirebaseWrite('promotion_payments', performance.now() - started);
    } catch (error) {
      recordFirebaseError('promotion_payments', 'update', error);
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async recordPromotionEventAndCounter(event: PromotionEvent): Promise<void> {
    const eventPath = `promotion_events/${event.id}`;
    const campPath = `promotion_campaigns/${event.campaignId}`;
    const started = performance.now();
    try {
      const counterUpdate: Record<string, unknown> =
        event.eventType === 'impression'
          ? {
              impressions: increment(1),
              ...(event.isUnique ? { uniqueImpressions: increment(1) } : {}),
            }
          : {
              clicks: increment(1),
              ...(event.isUnique ? { uniqueClicks: increment(1) } : {}),
            };

      const batch = writeBatch(firebaseDb);
      batch.set(doc(firebaseDb, 'promotion_events', event.id), stripUndefined({ ...event }));
      batch.update(doc(firebaseDb, 'promotion_campaigns', event.campaignId), counterUpdate);
      await batch.commit();
      recordFirebaseWrite('promotion_events', performance.now() - started);
    } catch {
      // Fail gracefully on storefront analytics without crashing visitor browsing
      void eventPath;
      void campPath;
    }
  },

  /**
   * Explicit Admin-triggered starter configuration (4 customizable packages + 6 placements + general settings).
   * Prices and rules are fully editable/deletable anytime in Admin Panel.
   */
  async seedStarterConfig(): Promise<number> {
    const now = new Date().toISOString();
    const starterPackages: PromotionPackage[] = [
      {
        id: 'pkg-basic-boost',
        name: 'Basic Promotion',
        description: 'Entry placement across Search Results and Category Featured sections.',
        price: 500,
        currency: 'BDT',
        durationDays: 3,
        allowedPlacements: ['search_sponsored', 'category_featured'],
        maxAppsPerCampaign: 1,
        maxActiveCampaigns: 5,
        maxImpressionsPerCampaign: 0,
        active: true,
        sortOrder: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'pkg-featured-run',
        name: 'Featured Promotion',
        description: 'Priority visibility in Home Featured and Suggested for You sponsored shelves.',
        price: 1500,
        currency: 'BDT',
        durationDays: 7,
        allowedPlacements: ['home_featured', 'suggested_for_you', 'category_featured', 'search_sponsored'],
        maxAppsPerCampaign: 3,
        maxActiveCampaigns: 4,
        maxImpressionsPerCampaign: 0,
        active: true,
        sortOrder: 2,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'pkg-premium-banner',
        name: 'Premium Promotion',
        description: 'Full-width Homepage Promotional Banner plus high-impact featured placements.',
        price: 3000,
        currency: 'BDT',
        durationDays: 14,
        allowedPlacements: ['home_banner', 'home_featured', 'suggested_for_you', 'search_sponsored', 'category_featured'],
        maxAppsPerCampaign: 5,
        maxActiveCampaigns: 3,
        maxImpressionsPerCampaign: 0,
        active: true,
        sortOrder: 3,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'pkg-spotlight-elite',
        name: 'Spotlight Promotion',
        description: 'Flagship gold-rimmed Spotlight hero showcase across MARUF APP STORE.',
        price: 5000,
        currency: 'BDT',
        durationDays: 30,
        allowedPlacements: ['spotlight', 'home_banner', 'home_featured', 'suggested_for_you'],
        maxAppsPerCampaign: 10,
        maxActiveCampaigns: 2,
        maxImpressionsPerCampaign: 0,
        active: true,
        sortOrder: 4,
        createdAt: now,
        updatedAt: now,
      },
    ];

    await Promise.all([
      ...starterPackages.map((pkg) => promotionRepo.savePackage(pkg)),
      ...DEFAULT_PROMOTION_PLACEMENTS.map((pl) =>
        promotionRepo.savePlacement({ ...pl, updatedAt: now }),
      ),
      promotionRepo.saveSettings({ ...DEFAULT_PROMOTION_SETTINGS, updatedAt: now }),
    ]);

    return starterPackages.length;
  },
};
