import { useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Edit3,
  Eye,
  Info,
  Layers,
  Megaphone,
  MousePointerClick,
  PackagePlus,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { usePromotions } from '../../contexts/PromotionContext';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import type {
  PromotionCampaignStatus,
  PromotionPackage,
  PromotionPayment,
  PromotionPlacementId,
} from '../../types/promotion';
import { formatCount } from '../../utils/catalog';
import {
  PROMOTION_PLACEMENT_META,
  computeAdminPromotionSummary,
  computeCtr,
  formatDhakaDateTime,
  formatPaymentStatusCode,
  getCampaignMaxAppsLimit,
  getCampaignSelectedAppIds,
  getCampaignStatusMeta,
  getPackageMaxApps,
  getPaymentStatusMeta,
  getPlacementLabel,
  resolvePaymentSnapshotDisplay,
} from '../../utils/promotionEngine';
import { AppIconTile } from '../apps/AppIconTile';
import { AdminPaymentMethodsPanel } from '../admin/AdminPaymentMethodsPanel';

type AdminPromoTab =
  | 'overview'
  | 'campaigns'
  | 'payments'
  | 'packages'
  | 'placements'
  | 'settings';

export function AdminPromotionManagement({ globalSearch = '' }: { globalSearch?: string }) {
  const { apps } = useStore();
  const {
    packages,
    placements,
    settings,
    campaigns,
    payments,
    events,
    savePackageAdmin,
    deletePackageAdmin,
    togglePackageActiveAdmin,
    savePlacementAdmin,
    saveSettingsAdmin,
    reviewPaymentAdmin,
    updateCampaignAdmin,
    removeAppFromCampaignAdmin,
    reconcileSchedulesAdmin,
    seedStarterPromotionAdmin,
  } = usePromotions();
  const { notify } = useToast();

  const [tab, setTab] = useState<AdminPromoTab>('overview');
  const [statusFilter, setStatusFilter] = useState<'all' | PromotionCampaignStatus>('all');
  const [developerFilter, setDeveloperFilter] = useState<string>('all');
  const [campaignNotes, setCampaignNotes] = useState<Record<string, string>>({});
  const [paymentNotes, setPaymentNotes] = useState<Record<string, string>>({});
  const [paymentSearch, setPaymentSearch] = useState('');
  const [selectedPaymentDetail, setSelectedPaymentDetail] = useState<PromotionPayment | null>(null);
  const [selectedCampaignIdDetail, setSelectedCampaignIdDetail] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Package Modal State
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPrice, setPkgPrice] = useState('500');
  const [pkgCurrency, setPkgCurrency] = useState(settings.currency || 'BDT');
  const [pkgDays, setPkgDays] = useState('7');
  const [pkgPlacements, setPkgPlacements] = useState<PromotionPlacementId[]>(['home_featured']);
  const [pkgMaxActive, setPkgMaxActive] = useState('5');
  const [pkgMaxImpr, setPkgMaxImpr] = useState('0');
  const [pkgMaxApps, setPkgMaxApps] = useState('3');
  const [pkgSortOrder, setPkgSortOrder] = useState('1');
  const [pkgActive, setPkgActive] = useState(true);

  // Settings form state
  const [promoEnabledDraft, setPromoEnabledDraft] = useState(settings.promotionsEnabled);
  const [requireApprovalDraft, setRequireApprovalDraft] = useState(settings.requireManualApproval);
  const [currencyDraft, setCurrencyDraft] = useState(settings.currency);
  const [maxDevDraft, setMaxDevDraft] = useState(String(settings.maxCampaignsPerDeveloper));
  const [instructionsDraft, setInstructionsDraft] = useState(settings.defaultInstructions);

  const summary = useMemo(
    () => computeAdminPromotionSummary(campaigns, payments),
    [campaigns, payments],
  );

  const uniqueDevelopers = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of campaigns) {
      map.set(c.developerId, c.developerName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [campaigns]);

  // Duplicate Transaction ID detector across non-rejected payments
  const duplicateTxnSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of payments) {
      if (p.status === 'rejected') continue;
      const key = p.transactionId.trim().toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, v] of counts.entries()) {
      if (v > 1) dups.add(k);
    }
    return dups;
  }, [payments]);

  // Placement breakdown analytics
  const placementStats = useMemo(() => {
    return PROMOTION_PLACEMENT_META.map((meta) => {
      const matching = campaigns.filter((c) => c.placement === meta.id);
      const impressions = matching.reduce((s, c) => s + c.impressions, 0);
      const clicks = matching.reduce((s, c) => s + c.clicks, 0);
      const activeCount = matching.filter((c) => c.status === 'active' || c.status === 'approved').length;
      return {
        id: meta.id,
        label: meta.label,
        totalCampaigns: matching.length,
        activeCount,
        impressions,
        clicks,
        ctr: computeCtr(impressions, clicks),
      };
    });
  }, [campaigns]);

  const q = globalSearch.trim().toLowerCase();

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      const statusOk = statusFilter === 'all' || c.status === statusFilter;
      const devOk = developerFilter === 'all' || c.developerId === developerFilter;
      const qOk =
        !q ||
        c.appName.toLowerCase().includes(q) ||
        c.developerName.toLowerCase().includes(q) ||
        c.packageName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);
      return statusOk && devOk && qOk;
    });
  }, [campaigns, statusFilter, developerFilter, q]);

  const filteredPayments = useMemo(() => {
    const pq = paymentSearch.trim().toLowerCase();
    return payments.filter((p) => {
      const globalMatch =
        !q ||
        p.appName.toLowerCase().includes(q) ||
        p.developerName.toLowerCase().includes(q) ||
        p.transactionId.toLowerCase().includes(q) ||
        p.campaignId.toLowerCase().includes(q) ||
        p.paymentMethod.toLowerCase().includes(q);
      const localMatch =
        !pq ||
        p.transactionId.toLowerCase().includes(pq) ||
        p.campaignId.toLowerCase().includes(pq) ||
        p.developerName.toLowerCase().includes(pq) ||
        p.appName.toLowerCase().includes(pq) ||
        p.paymentMethod.toLowerCase().includes(pq);
      return globalMatch && localMatch;
    });
  }, [payments, paymentSearch, q]);

  const openCreatePkgModal = () => {
    setEditingPkgId(null);
    setPkgName('');
    setPkgDesc('');
    setPkgPrice('1000');
    setPkgCurrency(settings.currency || 'BDT');
    setPkgDays('7');
    setPkgPlacements(['home_featured', 'suggested_for_you']);
    setPkgMaxActive('5');
    setPkgMaxImpr('0');
    setPkgMaxApps('3');
    setPkgSortOrder(String(packages.length + 1));
    setPkgActive(true);
    setPkgModalOpen(true);
  };

  const openEditPkgModal = (pkg: PromotionPackage) => {
    setEditingPkgId(pkg.id);
    setPkgName(pkg.name);
    setPkgDesc(pkg.description);
    setPkgPrice(String(pkg.price));
    setPkgCurrency(pkg.currency);
    setPkgDays(String(pkg.durationDays));
    setPkgPlacements(pkg.allowedPlacements);
    setPkgMaxActive(String(pkg.maxActiveCampaigns));
    setPkgMaxImpr(String(pkg.maxImpressionsPerCampaign));
    setPkgMaxApps(String(getPackageMaxApps(pkg)));
    setPkgSortOrder(String(pkg.sortOrder));
    setPkgActive(pkg.active);
    setPkgModalOpen(true);
  };

  const handleSavePackage = async (e: FormEvent) => {
    e.preventDefault();
    const res = await savePackageAdmin({
      id: editingPkgId || undefined,
      name: pkgName,
      description: pkgDesc,
      price: Number(pkgPrice) || 0,
      currency: pkgCurrency,
      durationDays: Number(pkgDays) || 1,
      allowedPlacements: pkgPlacements,
      maxAppsPerCampaign: Math.max(1, Math.min(50, Math.round(Number(pkgMaxApps) || 1))),
      maxActiveCampaigns: Number(pkgMaxActive) || 0,
      maxImpressionsPerCampaign: Number(pkgMaxImpr) || 0,
      active: pkgActive,
      sortOrder: Number(pkgSortOrder) || 1,
    });
    if (!res.ok) {
      notify(res.error || 'Could not save package.', 'error');
      return;
    }
    notify(editingPkgId ? 'Promotion package updated.' : 'Promotion package created.', 'success');
    setPkgModalOpen(false);
  };

  const handleSeedStarter = async () => {
    setSeeding(true);
    try {
      const count = await seedStarterPromotionAdmin();
      notify(`Created ${count} customizable promotion packages & placements.`, 'success');
    } finally {
      setSeeding(false);
    }
  };

  const handleSyncSchedules = async () => {
    setSyncing(true);
    try {
      const updated = await reconcileSchedulesAdmin();
      notify(
        updated > 0
          ? `Synced ${updated} campaign schedule transition(s).`
          : 'All campaign schedules are up to date.',
        'info',
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    await saveSettingsAdmin({
      id: 'general',
      promotionsEnabled: promoEnabledDraft,
      requireManualApproval: requireApprovalDraft,
      currency: currencyDraft.trim() || 'BDT',
      maxCampaignsPerDeveloper: Math.max(1, Number(maxDevDraft) || 5),
      defaultInstructions: instructionsDraft.trim(),
      paymentMethods: settings.paymentMethods,
      updatedAt: new Date().toISOString(),
    });
    notify('Promotion settings & limits saved.', 'success');
  };

  const bannerCampaigns = campaigns.filter(
    (c) => c.placement === 'home_banner' || c.placement === 'spotlight',
  );

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F7F7FA] inline-flex items-center gap-2.5">
            <Megaphone className="w-6 h-6 text-[#F4CF6A]" />
            <span>Promotion Management</span>
          </h1>
          <p className="text-xs text-[#A8A8B3] mt-0.5">
            Manage packages, manual payment verification, campaign approvals, placements, banners, and real sponsored metrics (Asia/Dhaka).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncSchedules()}
            className="glass-subtle px-3.5 py-2 rounded-xl text-xs font-medium text-[#F7F7FA] hover:border-[#F4CF6A]/45 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#F4CF6A] ${syncing ? 'animate-spin' : ''}`} />
            <span>Sync Schedules</span>
          </button>

          {packages.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedStarter()}
              className="gold-outline-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seeding ? 'Creating...' : 'Create Starter Packages'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 8 Real KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <KpiBox label="Total Campaigns" value={String(summary.totalCampaigns)} icon={Layers} />
        <KpiBox label="Active Campaigns" value={String(summary.activeCampaigns)} icon={PlayCircle} gold />
        <KpiBox label="Pending Campaigns" value={String(summary.pendingCampaigns)} icon={Activity} />
        <KpiBox
          label="Pending Payments"
          value={String(summary.pendingPayments)}
          icon={CreditCard}
          gold={summary.pendingPayments > 0}
        />
        <KpiBox label="Completed Campaigns" value={String(summary.completedCampaigns)} icon={CheckCircle2} />
        <KpiBox
          label="Verified Revenue"
          value={`${summary.totalVerifiedRevenue.toLocaleString()} ${settings.currency}`}
          icon={DollarSign}
          gold
        />
        <KpiBox
          label="Sponsored Impressions"
          value={formatCount(summary.totalImpressions)}
          sub={`${formatCount(summary.totalUniqueImpressions)} unique`}
          icon={Eye}
        />
        <KpiBox
          label="Sponsored Clicks"
          value={formatCount(summary.totalClicks)}
          sub={`${summary.overallCtr.toFixed(2)}% CTR (Not installs)`}
          icon={MousePointerClick}
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3">
        {[
          { id: 'overview' as const, label: 'Overview & Analytics', icon: BarChart3 },
          { id: 'campaigns' as const, label: `Campaigns (${campaigns.length})`, icon: Layers },
          {
            id: 'payments' as const,
            label: `Payment Verification (${summary.pendingPayments} pending)`,
            icon: CreditCard,
          },
          { id: 'packages' as const, label: `Packages (${packages.length})`, icon: PackagePlus },
          { id: 'placements' as const, label: 'Placements & Banners', icon: Megaphone },
          { id: 'settings' as const, label: 'Payment Settings & Limits', icon: Sliders },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                active
                  ? 'maruf-active-tab text-[#F4CF6A]'
                  : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Placement Performance */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F7F7FA]">
              Placement Performance Breakdown
            </h2>
            <div className="space-y-3">
              {placementStats.map((st) => (
                <div key={st.id} className="glass-subtle rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F7F7FA]">{st.label}</span>
                    <span className="text-[#F4CF6A] font-semibold tabular-nums">
                      {st.ctr.toFixed(2)}% CTR
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A8A8B3] tabular-nums">
                    <span>
                      {st.activeCount} live / {st.totalCampaigns} total campaign(s)
                    </span>
                    <span>
                      {formatCount(st.impressions)} impr · {formatCount(st.clicks)} clicks
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F7F7FA]">
              Recent Sponsored Events ({events.length})
            </h2>
            {events.length > 0 ? (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto no-scrollbar">
                {events.slice(0, 25).map((ev) => (
                  <div key={ev.id} className="glass-subtle rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase mr-2 ${
                          ev.eventType === 'click'
                            ? 'bg-[#D9A438]/20 text-[#F4CF6A]'
                            : 'bg-white/10 text-[#F7F7FA]'
                        }`}
                      >
                        {ev.eventType}
                      </span>
                      <span className="text-[#F7F7FA] font-medium">
                        {getPlacementLabel(ev.placement)}
                      </span>
                      <p className="font-mono text-[10px] text-[#74747F] truncate mt-0.5">
                        {ev.campaignId} · {ev.isUnique ? 'Unique' : 'Repeat'}
                      </p>
                    </div>
                    <span className="text-[10px] text-[#A8A8B3] whitespace-nowrap">
                      {formatDhakaDateTime(ev.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#A8A8B3]">
                No impression or sponsored click events recorded yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Campaigns Management */}
      {tab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter campaigns by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PromotionCampaignStatus)}
              className="glass-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="all" className="bg-[#121216]">All Statuses</option>
              {[
                'draft',
                'pending_payment',
                'payment_submitted',
                'payment_verified',
                'pending_approval',
                'awaiting_app_selection',
                'approved',
                'active',
                'paused',
                'rejected',
                'completed',
                'cancelled',
              ].map((s) => (
                <option key={s} value={s} className="bg-[#121216]">
                  {getCampaignStatusMeta(s as PromotionCampaignStatus).label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by developer history"
              value={developerFilter}
              onChange={(e) => setDeveloperFilter(e.target.value)}
              className="glass-input rounded-xl px-3 py-2 text-xs"
            >
              <option value="all" className="bg-[#121216]">All Developers</option>
              {uniqueDevelopers.map((d) => (
                <option key={d.id} value={d.id} className="bg-[#121216]">
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="glass-panel rounded-3xl overflow-x-auto">
            {filteredCampaigns.length > 0 ? (
              <table className="w-full text-left text-xs min-w-[1000px]">
                <thead className="border-b border-white/[0.08] text-[#74747F]">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">App & Developer</th>
                    <th className="py-3.5 px-4 font-medium">Package / Placement</th>
                    <th className="py-3.5 px-4 font-medium">Schedule (Asia/Dhaka)</th>
                    <th className="py-3.5 px-4 font-medium">Payment</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-4 font-medium text-right">Analytics</th>
                    <th className="py-3.5 px-5 font-medium text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredCampaigns.map((camp) => {
                    const stMeta = getCampaignStatusMeta(camp.status);
                    const payMeta = getPaymentStatusMeta(camp.paymentStatus);
                    const ctr = computeCtr(camp.impressions, camp.clicks);
                    const noteVal = campaignNotes[camp.id] || '';
                    const selectedIds = getCampaignSelectedAppIds(camp);
                    const maxAllowed = getCampaignMaxAppsLimit(camp);
                    return (
                      <tr key={camp.id} className="hover:bg-white/[0.02] align-top">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <AppIconTile
                              glyph={camp.appIconGlyph}
                              iconUrl={camp.appIconUrl}
                              name={camp.appName}
                              size="sm"
                              goldAccent
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#F7F7FA]">{camp.appName}</p>
                              <p className="text-[11px] text-[#A8A8B3]">
                                {camp.developerName} ·{' '}
                                <span className="text-[#F4CF6A] font-medium tabular-nums">
                                  {selectedIds.length} / {maxAllowed} apps
                                </span>
                              </p>
                              <p className="font-mono text-[10px] text-[#74747F]">{camp.id}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#F7F7FA]">{camp.packageName}</p>
                          <p className="text-[#A8A8B3]">{getPlacementLabel(camp.placement)}</p>
                          <p className="text-[#F4CF6A] font-semibold tabular-nums">
                            {camp.packagePriceSnapshot ?? camp.price} {camp.currency} · {camp.durationDays}d · Max {maxAllowed} apps
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-[#A8A8B3] tabular-nums">
                          <p>Start: {formatDhakaDateTime(camp.startAt)}</p>
                          <p>End: {formatDhakaDateTime(camp.endAt)}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-[#F7F7FA]">{payMeta.label}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-[#F4CF6A]">{stMeta.label}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums">
                          <p className="text-[#F7F7FA]">
                            {formatCount(camp.impressions)} impr · {formatCount(camp.clicks)} clicks
                          </p>
                          <p className="text-[#F4CF6A]">{ctr.toFixed(2)}% CTR</p>
                        </td>
                        <td className="py-3.5 px-5 text-right space-y-2 min-w-[250px]">
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) =>
                              setCampaignNotes((prev) => ({ ...prev, [camp.id]: e.target.value }))
                            }
                            placeholder="Optional admin / rejection note..."
                            className="glass-input w-full rounded-lg px-2.5 py-1 text-[11px]"
                          />
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCampaignIdDetail(camp.id)}
                              className="px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-[#F7F7FA] hover:border-[#F4CF6A]/50 inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Apps ({selectedIds.length})</span>
                            </button>
                            {!camp.adminApproved &&
                              !['rejected', 'cancelled', 'completed'].includes(camp.status) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateCampaignAdmin(camp.id, 'approve', noteVal).then((r) => {
                                      if (r.ok) notify('Campaign approved & scheduled.', 'success');
                                      else notify(r.error || 'Error', 'error');
                                    })
                                  }
                                  className="gold-button px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                                >
                                  Approve
                                </button>
                              )}
                            {(camp.status === 'active' || camp.status === 'approved' || camp.status === 'awaiting_app_selection') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateCampaignAdmin(camp.id, 'pause', noteVal).then(() =>
                                    notify('Campaign paused.', 'info'),
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg border border-amber-400/30 text-[11px] text-amber-300 inline-flex items-center gap-1"
                              >
                                <PauseCircle className="w-3 h-3" />
                                <span>Pause</span>
                              </button>
                            )}
                            {camp.status === 'paused' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateCampaignAdmin(camp.id, 'resume', noteVal).then((r) => {
                                    if (r.ok) notify('Campaign resumed.', 'success');
                                    else notify(r.error || 'Error', 'error');
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-emerald-400/30 text-[11px] text-emerald-300 inline-flex items-center gap-1"
                              >
                                <PlayCircle className="w-3 h-3" />
                                <span>Resume</span>
                              </button>
                            )}
                            {!['rejected', 'cancelled', 'completed'].includes(camp.status) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateCampaignAdmin(camp.id, 'reject', noteVal).then(() =>
                                      notify('Campaign rejected.', 'info'),
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-rose-400/30 text-[11px] text-rose-300"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void updateCampaignAdmin(camp.id, 'cancel', noteVal).then(() =>
                                      notify('Campaign cancelled.', 'info'),
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-[#A8A8B3]"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="p-10 text-center text-xs text-[#A8A8B3]">
                No promotion campaigns match the current filter.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Manual Payment Verification & History */}
      {tab === 'payments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-[#74747F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder="Search Transaction ID, Campaign ID, app, or developer..."
                aria-label="Search payment records"
                className="glass-input w-full rounded-full pl-9 pr-4 py-2 text-xs"
              />
            </div>
            <p className="text-xs text-[#A8A8B3]">
              Showing {filteredPayments.length} of {payments.length} payment record(s)
            </p>
          </div>

          <div className="glass-panel rounded-3xl overflow-x-auto">
            {filteredPayments.length > 0 ? (
              <table className="w-full text-left text-xs min-w-[1040px]">
                <thead className="border-b border-white/[0.08] text-[#74747F]">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">Developer, Package &amp; Campaign</th>
                    <th className="py-3.5 px-4 font-medium">Method Snapshot &amp; Transaction ID</th>
                    <th className="py-3.5 px-4 font-medium">Amount</th>
                    <th className="py-3.5 px-4 font-medium">Submitted (Asia/Dhaka)</th>
                    <th className="py-3.5 px-4 font-medium">Status</th>
                    <th className="py-3.5 px-5 font-medium text-right">Verification Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredPayments.map((pay) => {
                    const isDup = duplicateTxnSet.has(pay.transactionId.trim().toLowerCase());
                    const noteDraft = paymentNotes[pay.id] || '';
                    const meta = getPaymentStatusMeta(pay.status);
                    const snap = resolvePaymentSnapshotDisplay(pay);
                    return (
                      <tr key={pay.id} className="hover:bg-white/[0.02] align-top">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#F7F7FA]">{pay.appName}</p>
                          <p className="text-[#F4CF6A] text-[11px] font-medium">{pay.packageName}</p>
                          <p className="text-[#A8A8B3]">{pay.developerName}</p>
                          <p className="font-mono text-[10px] text-[#74747F]">Camp: {pay.campaignId}</p>
                          <p className="font-mono text-[10px] text-[#74747F]">Pay ID: {pay.id}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#F7F7FA]">
                            {snap.methodName}
                            {snap.accountType !== '—' ? ` (${snap.accountType})` : ''}
                          </p>
                          {snap.accountNumber !== '—' && (
                            <p className="font-mono text-[11px] text-[#A8A8B3]">
                              Acct: {snap.accountNumber}
                            </p>
                          )}
                          <p className="font-mono text-[#F4CF6A] font-semibold">{pay.transactionId}</p>
                          {pay.paymentReference && (
                            <p className="text-[11px] text-[#A8A8B3]">Ref: {pay.paymentReference}</p>
                          )}
                          {pay.senderAccount && (
                            <p className="text-[11px] text-[#A8A8B3]">Sender: {pay.senderAccount}</p>
                          )}
                          {pay.note && (
                            <p className="text-[11px] text-[#74747F] mt-0.5 max-w-[200px] truncate" title={pay.note}>
                              {pay.note}
                            </p>
                          )}
                          {isDup && (
                            <span className="mt-1 inline-block px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-[10px] text-rose-300 font-semibold">
                              Duplicate Txn ID Warning
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#F7F7FA] tabular-nums">
                          {snap.submittedAmount} {pay.currency}
                        </td>
                        <td className="py-3.5 px-4 text-[#A8A8B3] tabular-nums">
                          {formatDhakaDateTime(pay.submittedAt)}
                          {pay.reviewedAt && (
                            <p className="text-[10px] text-[#74747F] mt-0.5">
                              Reviewed by {pay.reviewedBy || 'Admin'}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-[#F4CF6A]">{meta.label}</span>
                          <p className="font-mono text-[9px] text-[#74747F] mt-0.5">
                            {formatPaymentStatusCode(pay.status)}
                          </p>
                          {(pay.rejectionReason || pay.adminNote) && (
                            <p className="text-[11px] text-[#A8A8B3] mt-1 max-w-[180px]">
                              {pay.rejectionReason || pay.adminNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right space-y-2 min-w-[270px]">
                          <input
                            type="text"
                            value={noteDraft}
                            onChange={(e) =>
                              setPaymentNotes((prev) => ({ ...prev, [pay.id]: e.target.value }))
                            }
                            placeholder="Verification note / rejection reason..."
                            className="glass-input w-full rounded-lg px-2.5 py-1 text-[11px]"
                          />
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedPaymentDetail(pay)}
                              className="px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-[#F7F7FA] hover:border-[#F4CF6A]/50 inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>View Details</span>
                            </button>
                            {pay.status !== 'verified' && pay.status !== 'refunded' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void reviewPaymentAdmin(pay.id, 'verified', noteDraft).then((r) => {
                                    if (r.ok) notify('Payment verified. Campaign approval & schedule still apply.', 'success');
                                    else notify(r.error || 'Error', 'error');
                                  })
                                }
                                className="gold-button px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Verify Payment</span>
                              </button>
                            )}
                            {pay.status !== 'needs_info' &&
                              pay.status !== 'verified' &&
                              pay.status !== 'refunded' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void reviewPaymentAdmin(
                                      pay.id,
                                      'needs_info',
                                      noteDraft || 'Please re-check Transaction ID or sender number.',
                                    ).then((r) => {
                                      if (r.ok) notify('Requested additional payment info.', 'info');
                                      else notify(r.error || 'Error', 'error');
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-amber-400/35 text-[11px] text-amber-300 inline-flex items-center gap-1"
                                >
                                  <Info className="w-3 h-3" />
                                  <span>Request Info</span>
                                </button>
                              )}
                            {pay.status !== 'rejected' &&
                              pay.status !== 'verified' &&
                              pay.status !== 'refunded' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void reviewPaymentAdmin(pay.id, 'rejected', noteDraft).then((r) => {
                                      if (r.ok) notify('Payment rejected.', 'info');
                                      else notify(r.error || 'Enter a rejection reason.', 'error');
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-rose-400/35 text-[11px] text-rose-300 inline-flex items-center gap-1"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>Reject</span>
                                </button>
                              )}
                            {pay.status === 'verified' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void reviewPaymentAdmin(
                                    pay.id,
                                    'refund_pending',
                                    noteDraft || 'Refund initiated by admin.',
                                  ).then((r) => {
                                    if (r.ok) notify('Marked as Refund Pending.', 'info');
                                    else notify(r.error || 'Error', 'error');
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-amber-400/35 text-[11px] text-amber-300 inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Refund Pending</span>
                              </button>
                            )}
                            {pay.status === 'refund_pending' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void reviewPaymentAdmin(
                                    pay.id,
                                    'refunded',
                                    noteDraft || 'Refund completed.',
                                  ).then((r) => {
                                    if (r.ok) notify('Payment marked as Refunded.', 'success');
                                    else notify(r.error || 'Error', 'error');
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-emerald-400/35 text-[11px] text-emerald-300 inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Mark Refunded</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="p-10 text-center text-xs text-[#A8A8B3]">
                No manual payment submissions match the current filter.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Dynamic Packages CRUD */}
      {tab === 'packages' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[#A8A8B3]">
              Package pricing, durations, limits, and placement eligibility are 100% dynamic and editable anytime.
            </p>
            <button
              type="button"
              onClick={openCreatePkgModal}
              className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Package</span>
            </button>
          </div>

          {packages.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`rounded-3xl p-5 space-y-3 flex flex-col justify-between ${
                    pkg.active ? 'gold-rimmed-panel' : 'glass-panel opacity-75'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[#F7F7FA]">{pkg.name}</h3>
                        <p className="text-lg font-bold text-[#F4CF6A] tabular-nums">
                          {pkg.price} {pkg.currency} · {pkg.durationDays}d
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void togglePackageActiveAdmin(pkg.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border ${
                          pkg.active
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            : 'border-white/15 text-[#A8A8B3]'
                        }`}
                      >
                        {pkg.active ? 'Active' : 'Inactive'}
                      </button>
                    </div>
                    <p className="text-xs text-[#A8A8B3]">{pkg.description}</p>
                    <p className="text-[11px] font-medium text-[#F4CF6A]">
                      Max Apps: {getPackageMaxApps(pkg)} per campaign
                    </p>
                    <p className="text-[11px] text-[#74747F]">
                      Max concurrent: {pkg.maxActiveCampaigns === 0 ? 'Unlimited' : pkg.maxActiveCampaigns} ·
                      Placements: {pkg.allowedPlacements.map((p) => getPlacementLabel(p)).join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => openEditPkgModal(pkg)}
                      className="px-3 py-1.5 rounded-lg glass-subtle text-xs text-[#F7F7FA] hover:border-[#F4CF6A]/45 inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void deletePackageAdmin(pkg.id).then(() =>
                          notify('Promotion package deleted.', 'info'),
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-rose-400/25 text-xs text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-10 text-center space-y-3">
              <p className="text-sm text-[#F7F7FA] font-semibold">No promotion packages created yet</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={openCreatePkgModal}
                  className="gold-button px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Create Custom Package
                </button>
                <button
                  type="button"
                  onClick={() => void handleSeedStarter()}
                  className="gold-outline-button px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Create Starter 4 Packages
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Placement Availability & Banner Preview */}
      {tab === 'placements' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {placements.map((pl) => (
              <div key={pl.id} className="glass-panel rounded-3xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F7F7FA]">{pl.label}</h3>
                    <p className="text-xs text-[#A8A8B3] mt-0.5">{pl.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pl.enabled}
                    onClick={() =>
                      void savePlacementAdmin({ ...pl, enabled: !pl.enabled }).then(() =>
                        notify(`${pl.label} ${!pl.enabled ? 'enabled' : 'disabled'}.`, 'info'),
                      )
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 ${
                      pl.enabled
                        ? 'gold-button'
                        : 'border border-white/15 text-[#A8A8B3]'
                    }`}
                  >
                    {pl.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08] text-xs">
                  <span className="text-[#A8A8B3]">Max storefront slots rendered</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={pl.maxSlots}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                        void savePlacementAdmin({ ...pl, maxSlots: val });
                      }}
                      className="glass-input w-20 rounded-lg px-2.5 py-1 text-xs font-mono text-center"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-semibold text-[#F7F7FA]">
              Promotional Banners & Spotlights ({bannerCampaigns.length})
            </h3>
            {bannerCampaigns.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bannerCampaigns.map((c) => (
                  <div key={c.id} className="glass-subtle rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#D9A438]/20 text-[#F4CF6A] text-[10px] font-semibold uppercase">
                        Sponsored · {getPlacementLabel(c.placement)}
                      </span>
                      <span className="text-[#A8A8B3]">{getCampaignStatusMeta(c.status).label}</span>
                    </div>
                    <p className="font-semibold text-[#F7F7FA]">{c.bannerHeadline || c.appName}</p>
                    <p className="text-[#A8A8B3]">{c.bannerSubtitle || 'Uses app default description'}</p>
                    <p className="font-mono text-[10px] text-[#74747F] truncate">
                      Artwork: {c.bannerImageUrl || c.appHeroImage || 'App fallback icon'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#A8A8B3]">
                No homepage banner or spotlight campaigns submitted yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: Manual Payment Methods & Campaign Limits Settings */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSaveSettings} className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F7F7FA]">
              Global Promotion Controls & Limits
            </h2>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl glass-subtle">
              <div>
                <p className="text-xs font-semibold text-[#F7F7FA]">Paid App Promotions System</p>
                <p className="text-[11px] text-[#A8A8B3]">Master toggle for storefront sponsored slots</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={promoEnabledDraft}
                onClick={() => setPromoEnabledDraft((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  promoEnabledDraft ? 'gold-button' : 'border border-white/15 text-[#A8A8B3]'
                }`}
              >
                {promoEnabledDraft ? 'Enabled' : 'Paused'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl glass-subtle">
              <div>
                <p className="text-xs font-semibold text-[#F7F7FA]">Require Admin Campaign Approval</p>
                <p className="text-[11px] text-[#A8A8B3]">
                  Hold verified payments in Pending Approval before going live
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={requireApprovalDraft}
                onClick={() => setRequireApprovalDraft((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  requireApprovalDraft ? 'gold-button' : 'border border-white/15 text-[#A8A8B3]'
                }`}
              >
                {requireApprovalDraft ? 'Required' : 'Auto after Payment'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="set-currency" className="text-xs text-[#A8A8B3]">
                  Default Currency
                </label>
                <input
                  id="set-currency"
                  type="text"
                  value={currencyDraft}
                  onChange={(e) => setCurrencyDraft(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="set-maxdev" className="text-xs text-[#A8A8B3]">
                  Max Open Campaigns / Dev
                </label>
                <input
                  id="set-maxdev"
                  type="number"
                  min={1}
                  max={50}
                  value={maxDevDraft}
                  onChange={(e) => setMaxDevDraft(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-instr" className="text-xs text-[#A8A8B3]">
                Default Developer Payment Instructions
              </label>
              <textarea
                id="set-instr"
                rows={3}
                value={instructionsDraft}
                onChange={(e) => setInstructionsDraft(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs resize-none"
              />
            </div>

            <button type="submit" className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold">
              Save Settings
            </button>
          </form>

          <div className="lg:col-span-7">
            <AdminPaymentMethodsPanel embedded />
          </div>
        </div>
      )}

      {/* Package Create / Edit Modal */}
      {pkgModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pkg-modal-title"
        >
          <div className="glass-panel rounded-3xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pkg-modal-title" className="text-lg font-semibold text-[#F7F7FA]">
                {editingPkgId ? 'Edit Promotion Package' : 'Create Promotion Package'}
              </h3>
              <button
                type="button"
                onClick={() => setPkgModalOpen(false)}
                className="text-[#74747F] hover:text-[#F7F7FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePackage} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="text-[#A8A8B3]">Package Name *</label>
                <input
                  type="text"
                  required
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[#A8A8B3]">Description</label>
                <textarea
                  rows={2}
                  value={pkgDesc}
                  onChange={(e) => setPkgDesc(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[#A8A8B3]">Price *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pkgPrice}
                    onChange={(e) => setPkgPrice(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#A8A8B3]">Currency</label>
                  <input
                    type="text"
                    required
                    value={pkgCurrency}
                    onChange={(e) => setPkgCurrency(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#A8A8B3]">Days *</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={pkgDays}
                    onChange={(e) => setPkgDays(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label htmlFor="pkg-max-apps" className="text-[#F4CF6A] font-medium">
                    Max Apps / Campaign *
                  </label>
                  <input
                    id="pkg-max-apps"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={pkgMaxApps}
                    onChange={(e) => setPkgMaxApps(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#A8A8B3]">Max Concurrent</label>
                  <input
                    type="number"
                    min={0}
                    value={pkgMaxActive}
                    onChange={(e) => setPkgMaxActive(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#A8A8B3]">Max Impressions</label>
                  <input
                    type="number"
                    min={0}
                    value={pkgMaxImpr}
                    onChange={(e) => setPkgMaxImpr(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[#A8A8B3]">Sort Order</label>
                  <input
                    type="number"
                    min={0}
                    value={pkgSortOrder}
                    onChange={(e) => setPkgSortOrder(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[#A8A8B3]">Allowed Placements *</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PROMOTION_PLACEMENT_META.map((m) => {
                    const checked = pkgPlacements.includes(m.id);
                    return (
                      <label key={m.id} className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setPkgPlacements((prev) =>
                              e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id),
                            )
                          }
                          className="accent-[#D9A438]"
                        />
                        <span>{m.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkgActive}
                  onChange={(e) => setPkgActive(e.target.checked)}
                  className="accent-[#D9A438]"
                />
                <span>Package Active (visible to developers)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPkgModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#A8A8B3]"
                >
                  Cancel
                </button>
                <button type="submit" className="gold-button px-5 py-2 rounded-xl text-xs font-semibold">
                  {editingPkgId ? 'Save Changes' : 'Create Package'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Payment Details & Immutable Snapshot Modal */}
      {selectedPaymentDetail && (() => {
        const pay = selectedPaymentDetail;
        const snap = resolvePaymentSnapshotDisplay(pay);
        const meta = getPaymentStatusMeta(pay.status);
        const noteDraft = paymentNotes[pay.id] || '';
        const linkedCamp = campaigns.find((c) => c.id === pay.campaignId);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-detail-title"
          >
            <div className="glass-panel rounded-3xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
                    Payment Details &amp; Snapshot
                  </p>
                  <h3 id="payment-detail-title" className="text-lg font-semibold text-[#F7F7FA]">
                    {pay.appName} · {pay.packageName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPaymentDetail(null)}
                  aria-label="Close payment details"
                  className="text-[#74747F] hover:text-[#F7F7FA]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="gold-rimmed-panel rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Payment Record ID</span>
                  <span className="font-mono text-[#F4CF6A] break-all text-right">{pay.id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Status</span>
                  <span className="font-semibold text-[#F7F7FA]">
                    {meta.label} ({formatPaymentStatusCode(pay.status)})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Developer</span>
                  <span className="text-[#F7F7FA] text-right">
                    {pay.developerName}
                    <span className="block font-mono text-[10px] text-[#74747F]">
                      {pay.developerId}
                    </span>
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Campaign ID</span>
                  <span className="font-mono text-[#F7F7FA] break-all text-right">{pay.campaignId}</span>
                </div>
                {linkedCamp && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Campaign Status</span>
                    <span className="text-[#F7F7FA]">{getCampaignStatusMeta(linkedCamp.status).label}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 pt-2 border-t border-white/[0.08]">
                  <span className="font-semibold text-[#F7F7FA]">Submitted Amount (Snapshot)</span>
                  <span className="font-bold text-[#F4CF6A] tabular-nums">
                    {snap.submittedAmount} {pay.currency}
                  </span>
                </div>
              </div>

              <div className="glass-subtle rounded-2xl p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#F7F7FA]">
                  Historical Payment Method Snapshot
                </p>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Method Name</span>
                  <span className="text-[#F7F7FA]">{snap.methodName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Account Number</span>
                  <span className="font-mono text-[#F4CF6A]">{snap.accountNumber}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Account Type</span>
                  <span className="text-[#F7F7FA] capitalize">{snap.accountType}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Supported Action</span>
                  <span className="text-[#F7F7FA]">{snap.supportedAction}</span>
                </div>
                {snap.instructions && (
                  <div className="pt-1.5 border-t border-white/[0.06]">
                    <p className="text-[10px] text-[#74747F] mb-0.5">Instructions at Submission</p>
                    <p className="text-[11px] text-[#A8A8B3] leading-relaxed">{snap.instructions}</p>
                  </div>
                )}
              </div>

              <div className="glass-subtle rounded-2xl p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#F7F7FA]">Transaction &amp; Audit Info</p>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Transaction ID</span>
                  <span className="font-mono font-semibold text-[#F4CF6A] break-all text-right">
                    {pay.transactionId}
                  </span>
                </div>
                {pay.paymentReference && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Payment Reference</span>
                    <span className="text-[#F7F7FA] break-all text-right">{pay.paymentReference}</span>
                  </div>
                )}
                {pay.senderAccount && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Sender Account</span>
                    <span className="font-mono text-[#F7F7FA]">{pay.senderAccount}</span>
                  </div>
                )}
                {pay.note && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Developer Note</span>
                    <span className="text-[#F7F7FA] text-right max-w-[65%]">{pay.note}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Submitted</span>
                  <span className="text-[#F7F7FA] tabular-nums">
                    {formatDhakaDateTime(pay.submittedAt)}
                  </span>
                </div>
                {pay.reviewedAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Reviewed</span>
                    <span className="text-[#F7F7FA] text-right tabular-nums">
                      {formatDhakaDateTime(pay.reviewedAt)} · {pay.reviewedBy || 'Admin'}
                    </span>
                  </div>
                )}
                {pay.rejectionReason && (
                  <div className="pt-1.5 border-t border-white/[0.06]">
                    <p className="text-[10px] text-rose-300 font-semibold">Rejection Reason</p>
                    <p className="text-[11px] text-rose-200">{pay.rejectionReason}</p>
                  </div>
                )}
                {!pay.rejectionReason && pay.adminNote && (
                  <div className="pt-1.5 border-t border-white/[0.06]">
                    <p className="text-[10px] text-[#74747F]">Admin Note</p>
                    <p className="text-[11px] text-[#A8A8B3]">{pay.adminNote}</p>
                  </div>
                )}
              </div>

              {pay.status !== 'verified' && pay.status !== 'refunded' && (
                <div className="space-y-2.5 pt-1">
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(e) =>
                      setPaymentNotes((prev) => ({ ...prev, [pay.id]: e.target.value }))
                    }
                    placeholder="Verification note / required rejection reason..."
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void reviewPaymentAdmin(pay.id, 'rejected', noteDraft).then((r) => {
                          if (r.ok) {
                            notify('Payment rejected.', 'info');
                            setSelectedPaymentDetail(null);
                          } else {
                            notify(r.error || 'Enter a rejection reason.', 'error');
                          }
                        })
                      }
                      className="px-3.5 py-2 rounded-xl border border-rose-400/35 text-xs font-semibold text-rose-300"
                    >
                      Reject Payment
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void reviewPaymentAdmin(pay.id, 'verified', noteDraft).then((r) => {
                          if (r.ok) {
                            notify('Payment verified. Campaign approval & schedule still apply.', 'success');
                            setSelectedPaymentDetail(null);
                          } else {
                            notify(r.error || 'Error', 'error');
                          }
                        })
                      }
                      className="gold-button px-4 py-2 rounded-xl text-xs font-semibold"
                    >
                      Verify Payment
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {/* Campaign Multi-App Details & Admin Controls Modal */}
      {selectedCampaignIdDetail && (() => {
        const camp = campaigns.find((c) => c.id === selectedCampaignIdDetail);
        if (!camp) return null;
        const selectedIds = getCampaignSelectedAppIds(camp);
        const maxAllowed = getCampaignMaxAppsLimit(camp);
        const noteVal = campaignNotes[camp.id] || '';
        const stMeta = getCampaignStatusMeta(camp.status);
        const payMeta = getPaymentStatusMeta(camp.paymentStatus);

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-detail-title"
          >
            <div className="glass-panel rounded-3xl w-full max-w-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
                    Campaign Details &amp; Selected Apps
                  </p>
                  <h3 id="campaign-detail-title" className="text-lg font-semibold text-[#F7F7FA]">
                    {camp.packageName} · {camp.developerName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCampaignIdDetail(null)}
                  aria-label="Close campaign details"
                  className="text-[#74747F] hover:text-[#F7F7FA]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="gold-rimmed-panel rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#A8A8B3] block">Campaign ID</span>
                  <span className="font-mono text-[#F7F7FA] break-all">{camp.id}</span>
                </div>
                <div>
                  <span className="text-[#A8A8B3] block">Developer</span>
                  <span className="text-[#F7F7FA]">{camp.developerName}</span>
                  <span className="font-mono text-[10px] text-[#74747F] block break-all">
                    {camp.developerId}
                  </span>
                </div>
                <div>
                  <span className="text-[#A8A8B3] block">Package Snapshot</span>
                  <span className="font-semibold text-[#F4CF6A] tabular-nums">
                    {camp.packageName} · {camp.packagePriceSnapshot ?? camp.price} {camp.currency} · Max {maxAllowed} App(s)
                  </span>
                </div>
                <div>
                  <span className="text-[#A8A8B3] block">Payment Verification</span>
                  <span className="font-semibold text-[#F7F7FA]">
                    {payMeta.label} {camp.paymentRecordId ? `(${camp.paymentRecordId})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-[#A8A8B3] block">Campaign Status &amp; Approval</span>
                  <span className="font-semibold text-[#F4CF6A]">
                    {stMeta.label} ({camp.adminApproved ? 'Approved' : 'Pending Approval'})
                  </span>
                </div>
                <div>
                  <span className="text-[#A8A8B3] block">Schedule (Asia/Dhaka)</span>
                  <span className="text-[#F7F7FA] tabular-nums block">
                    Start: {formatDhakaDateTime(camp.startAt)}
                  </span>
                  <span className="text-[#A8A8B3] tabular-nums block">
                    End: {formatDhakaDateTime(camp.endAt)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F7F7FA]">
                    Selected Apps in This Campaign ({selectedIds.length} / {maxAllowed})
                  </p>
                  <span className="text-[11px] text-[#A8A8B3]">
                    Placement: {getPlacementLabel(camp.placement)}
                  </span>
                </div>

                {selectedIds.length > 0 ? (
                  <div className="space-y-2">
                    {selectedIds.map((appId) => {
                      const live = apps.find((a) => a.id === appId);
                      const snap = camp.selectedAppsSnapshot?.find((s) => s.id === appId);
                      const displayName = live?.name || snap?.name || appId;
                      const glyph = live?.iconGlyph || snap?.iconGlyph || 'layers';
                      const iconUrl = live?.iconUrl || snap?.iconUrl;
                      const version = live?.currentVersion?.versionName || snap?.versionName || '—';
                      const liveStatus = live?.status || 'removed';
                      const isLiveEligible = live?.status === 'published' && live?.visible !== false;

                      return (
                        <div
                          key={appId}
                          className="glass-subtle rounded-2xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <AppIconTile
                              glyph={glyph}
                              iconUrl={iconUrl}
                              name={displayName}
                              size="sm"
                              goldAccent={isLiveEligible}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F7F7FA] truncate">
                                {displayName}
                              </p>
                              <p className="text-[10px] text-[#A8A8B3] font-mono truncate">
                                {appId} · v{version}
                              </p>
                              <span
                                className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase border ${
                                  isLiveEligible
                                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                                    : 'bg-rose-500/15 border-rose-400/35 text-rose-300'
                                }`}
                              >
                                {liveStatus}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              void removeAppFromCampaignAdmin(camp.id, appId, noteVal).then((r) => {
                                if (r.ok) {
                                  notify(`Removed ${displayName} from campaign.`, 'info');
                                } else {
                                  notify(r.error || 'Could not remove app.', 'error');
                                }
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-rose-400/30 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove App</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="glass-subtle rounded-2xl p-4 text-xs text-[#A8A8B3]">
                    No apps selected yet. Once payment is verified and campaign is approved, the developer can select up to {maxAllowed} eligible app(s).
                  </div>
                )}
              </div>

              {!['rejected', 'cancelled', 'completed'].includes(camp.status) && (
                <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setCampaignNotes((prev) => ({ ...prev, [camp.id]: e.target.value }))
                    }
                    placeholder="Admin action note / rejection reason..."
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    {!camp.adminApproved && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateCampaignAdmin(camp.id, 'approve', noteVal).then((r) => {
                            if (r.ok) notify('Campaign approved & unlocked.', 'success');
                            else notify(r.error || 'Error', 'error');
                          })
                        }
                        className="gold-button px-3.5 py-1.5 rounded-xl text-xs font-semibold"
                      >
                        Approve Campaign
                      </button>
                    )}
                    {camp.status !== 'paused' ? (
                      <button
                        type="button"
                        onClick={() =>
                          void updateCampaignAdmin(camp.id, 'pause', noteVal).then(() =>
                            notify('Campaign paused.', 'info'),
                          )
                        }
                        className="px-3 py-1.5 rounded-xl border border-amber-400/30 text-xs text-amber-300"
                      >
                        Pause
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void updateCampaignAdmin(camp.id, 'resume', noteVal).then((r) => {
                            if (r.ok) notify('Campaign resumed.', 'success');
                            else notify(r.error || 'Error', 'error');
                          })
                        }
                        className="px-3 py-1.5 rounded-xl border border-emerald-400/30 text-xs text-emerald-300"
                      >
                        Resume
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void updateCampaignAdmin(camp.id, 'reject', noteVal).then(() =>
                          notify('Campaign rejected.', 'info'),
                        )
                      }
                      className="px-3 py-1.5 rounded-xl border border-rose-400/30 text-xs text-rose-300"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateCampaignAdmin(camp.id, 'cancel', noteVal).then(() =>
                          notify('Campaign cancelled.', 'info'),
                        )
                      }
                      className="px-3 py-1.5 rounded-xl border border-white/15 text-xs text-[#A8A8B3]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </section>
  );
}

function KpiBox({
  label,
  value,
  sub,
  icon: Icon,
  gold = false,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: typeof Layers;
  gold?: boolean;
}) {
  return (
    <div className={`${gold ? 'gold-rimmed-panel' : 'glass-panel'} rounded-2xl p-4 space-y-1`}>
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A8A8B3]">
        <span className="truncate">{label}</span>
        <Icon className={`w-3.5 h-3.5 shrink-0 ${gold ? 'text-[#F4CF6A]' : 'text-[#A8A8B3]'}`} />
      </div>
      <p className={`text-xl font-bold tabular-nums ${gold ? 'text-[#F4CF6A]' : 'text-[#F7F7FA]'}`}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-[#74747F] truncate">{sub}</p>}
    </div>
  );
}
