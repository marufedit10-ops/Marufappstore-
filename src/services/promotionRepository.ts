import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firebaseDb, handleFirestoreError, OperationType } from '../config/firebase';
import type {
  PaymentMethodRecord,
  PromotionCampaign,
  PromotionCampaignStatus,
  PromotionEvent,
  PromotionPackage,
  PromotionPayment,
  PromotionPlacementConfig,
  PromotionSettings,
} from '../types/promotion';
import {
  DEFAULT_PROMOTION_PLACEMENTS,
  DEFAULT_PROMOTION_SETTINGS,
} from '../utils/promotionEngine';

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

export const promotionRepo = {
  async fetchPublicPackages(): Promise<PromotionPackage[]> {
    const path = 'promotion_packages';
    try {
      const q = query(collection(firebaseDb, path), where('active', '==', true), limit(30));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionPackage, 'id'>) }))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    } catch {
      return [];
    }
  },

  async fetchAllPackagesAdmin(): Promise<PromotionPackage[]> {
    const path = 'promotion_packages';
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionPackage, 'id'>) }))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchPlacements(): Promise<PromotionPlacementConfig[]> {
    const path = 'promotion_placements';
    try {
      const q = query(collection(firebaseDb, path), limit(10));
      const snap = await getDocs(q);
      if (snap.empty) return DEFAULT_PROMOTION_PLACEMENTS;
      const byId = new Map<string, PromotionPlacementConfig>();
      for (const d of snap.docs) {
        const item = d.data() as PromotionPlacementConfig;
        byId.set(d.id, item);
      }
      return DEFAULT_PROMOTION_PLACEMENTS.map((def) => byId.get(def.id) || def);
    } catch {
      return DEFAULT_PROMOTION_PLACEMENTS;
    }
  },

  async fetchSettings(): Promise<PromotionSettings> {
    try {
      const snap = await getDoc(doc(firebaseDb, 'promotion_settings', 'general'));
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
    } catch {
      return DEFAULT_PROMOTION_SETTINGS;
    }
  },

  async fetchActivePaymentMethods(): Promise<PaymentMethodRecord[]> {
    const path = 'payment_methods';
    try {
      const q = query(collection(firebaseDb, path), where('active', '==', true), limit(30));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentMethodRecord, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    } catch {
      return [];
    }
  },

  async fetchAllPaymentMethodsAdmin(): Promise<PaymentMethodRecord[]> {
    const path = 'payment_methods';
    try {
      const q = query(collection(firebaseDb, path), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentMethodRecord, 'id'>) }))
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchLiveCampaignsPublic(): Promise<PromotionCampaign[]> {
    const path = 'promotion_campaigns';
    try {
      const q = query(
        collection(firebaseDb, path),
        where('status', 'in', ['active', 'approved']),
        limit(60),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionCampaign, 'id'>) }));
    } catch {
      return [];
    }
  },

  async fetchDeveloperCampaigns(uid: string): Promise<PromotionCampaign[]> {
    const path = 'promotion_campaigns';
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(60));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionCampaign, 'id'>) }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchDeveloperPayments(uid: string): Promise<PromotionPayment[]> {
    const path = 'promotion_payments';
    try {
      const q = query(collection(firebaseDb, path), where('developerId', '==', uid), limit(60));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PromotionPayment, 'id'>) }))
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    } catch (error) {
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
    try {
      const [pkgSnap, placeSnap, setSnap, methodSnap, campSnap, paySnap, evtSnap] = await Promise.all([
        getDocs(query(collection(firebaseDb, 'promotion_packages'), limit(50))),
        getDocs(query(collection(firebaseDb, 'promotion_placements'), limit(10))),
        getDoc(doc(firebaseDb, 'promotion_settings', 'general')),
        getDocs(query(collection(firebaseDb, 'payment_methods'), limit(50))),
        getDocs(query(collection(firebaseDb, 'promotion_campaigns'), limit(200))),
        getDocs(query(collection(firebaseDb, 'promotion_payments'), limit(200))),
        getDocs(query(collection(firebaseDb, 'promotion_events'), limit(200))),
      ]);

      const byId = new Map<string, PromotionPlacementConfig>();
      for (const d of placeSnap.docs) byId.set(d.id, d.data() as PromotionPlacementConfig);
      const placements = DEFAULT_PROMOTION_PLACEMENTS.map((def) => byId.get(def.id) || def);

      const settings = setSnap.exists()
        ? (setSnap.data() as PromotionSettings)
        : DEFAULT_PROMOTION_SETTINGS;

      return {
        packages: pkgSnap.docs
          .map((d) => d.data() as PromotionPackage)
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
      handleFirestoreError(error, OperationType.LIST, 'admin-promotions');
    }
  },

  async savePackage(pkg: PromotionPackage): Promise<void> {
    const path = `promotion_packages/${pkg.id}`;
    try {
      await setDoc(doc(firebaseDb, 'promotion_packages', pkg.id), stripUndefined({ ...pkg }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deletePackage(packageId: string): Promise<void> {
    const path = `promotion_packages/${packageId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'promotion_packages', packageId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async savePlacement(cfg: PromotionPlacementConfig): Promise<void> {
    const path = `promotion_placements/${cfg.id}`;
    try {
      await setDoc(doc(firebaseDb, 'promotion_placements', cfg.id), stripUndefined({ ...cfg }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveSettings(settings: PromotionSettings): Promise<void> {
    const path = 'promotion_settings/general';
    try {
      await setDoc(doc(firebaseDb, 'promotion_settings', 'general'), stripUndefined({ ...settings }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async savePaymentMethod(method: PaymentMethodRecord): Promise<void> {
    const path = `payment_methods/${method.id}`;
    try {
      await setDoc(doc(firebaseDb, 'payment_methods', method.id), stripUndefined({ ...method }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deletePaymentMethod(methodId: string): Promise<void> {
    const path = `payment_methods/${methodId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'payment_methods', methodId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveCampaign(campaign: PromotionCampaign): Promise<void> {
    const path = `promotion_campaigns/${campaign.id}`;
    try {
      await setDoc(doc(firebaseDb, 'promotion_campaigns', campaign.id), stripUndefined({ ...campaign }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updateCampaignFields(
    campaignId: string,
    fields: Partial<PromotionCampaign> & { status?: PromotionCampaignStatus },
  ): Promise<void> {
    const path = `promotion_campaigns/${campaignId}`;
    try {
      await updateDoc(doc(firebaseDb, 'promotion_campaigns', campaignId), stripUndefined({ ...fields }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async savePayment(payment: PromotionPayment): Promise<void> {
    const path = `promotion_payments/${payment.id}`;
    try {
      await setDoc(doc(firebaseDb, 'promotion_payments', payment.id), stripUndefined({ ...payment }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async updatePaymentFields(
    paymentId: string,
    fields: Partial<PromotionPayment>,
  ): Promise<void> {
    const path = `promotion_payments/${paymentId}`;
    try {
      await updateDoc(doc(firebaseDb, 'promotion_payments', paymentId), stripUndefined({ ...fields }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async recordPromotionEventAndCounter(event: PromotionEvent): Promise<void> {
    const eventPath = `promotion_events/${event.id}`;
    const campPath = `promotion_campaigns/${event.campaignId}`;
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

      await Promise.all([
        setDoc(doc(firebaseDb, 'promotion_events', event.id), stripUndefined({ ...event })),
        updateDoc(doc(firebaseDb, 'promotion_campaigns', event.campaignId), counterUpdate),
      ]);
    } catch {
      // Fail gracefully on storefront analytics without crashing visitor browsing
      try {
        void eventPath;
        void campPath;
      } catch {
        // noop
      }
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
