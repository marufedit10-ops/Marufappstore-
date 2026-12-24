import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  Megaphone,
  MousePointerClick,
  PauseCircle,
  PlayCircle,
  Plus,
  Receipt,
  Send,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePromotions } from '../../contexts/PromotionContext';
import { useToast } from '../../contexts/ToastContext';
import type { AppListing } from '../../types/app';
import type {
  PaymentMethodRecord,
  PromotionCampaign,
  PromotionPayment,
  PromotionPlacementId,
} from '../../types/promotion';
import { formatCount } from '../../utils/catalog';
import {
  computeCtr,
  computeEndDateIso,
  dhakaLocalToUtcIso,
  formatDhakaDateTime,
  getCampaignStatusMeta,
  getPaymentStatusMeta,
  getPlacementLabel,
  toDhakaDatetimeLocalValue,
} from '../../utils/promotionEngine';
import { AppIconTile } from '../apps/AppIconTile';

interface DeveloperPromotionCenterProps {
  myApps: AppListing[];
  initialSubTab?: 'campaigns' | 'create' | 'payments';
}

export function DeveloperPromotionCenter({
  myApps,
  initialSubTab,
}: DeveloperPromotionCenterProps) {
  const { user } = useAuth();
  const {
    packages,
    placements,
    settings,
    paymentMethods,
    campaigns,
    payments,
    createCampaign,
    submitDraftCampaign,
    submitPaymentProof,
    resubmitPaymentInfo,
    toggleCampaignPauseDev,
    cancelCampaignDev,
  } = usePromotions();
  const { notify } = useToast();

  const publishedApps = useMemo(
    () => myApps.filter((a) => a.status === 'published'),
    [myApps],
  );

  const myCampaigns = useMemo(() => {
    if (!user) return [];
    const list =
      user.role === 'admin'
        ? campaigns
        : campaigns.filter((c) => c.developerId === user.uid);
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [user, campaigns]);

  const myPayments = useMemo(() => {
    if (!user) return [];
    const list =
      user.role === 'admin'
        ? payments
        : payments.filter((p) => p.developerId === user.uid);
    return [...list].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
    );
  }, [user, payments]);

  const activePackages = useMemo(
    () => packages.filter((p) => p.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [packages],
  );

  const enabledPlacementMap = useMemo(
    () => new Map(placements.map((p) => [p.id, p])),
    [placements],
  );

  const activeMethods = useMemo<PaymentMethodRecord[]>(
    () => [...paymentMethods].filter((m) => m.active).sort((a, b) => a.displayOrder - b.displayOrder),
    [paymentMethods],
  );

  // View toggle & create campaign state
  const [subTab, setSubTab] = useState<'campaigns' | 'create' | 'payments'>(
    initialSubTab || 'campaigns',
  );
  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  const [selectedAppId, setSelectedAppId] = useState<string>(publishedApps[0]?.id || '');
  const [selectedPackageId, setSelectedPackageId] = useState<string>(activePackages[0]?.id || '');
  const [selectedPlacement, setSelectedPlacement] = useState<PromotionPlacementId>('home_featured');
  const [startLocalDhaka, setStartLocalDhaka] = useState<string>(() =>
    toDhakaDatetimeLocalValue(new Date().toISOString()),
  );
  const [bannerHeadline, setBannerHeadline] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Payment submission modal
  const [payCampaign, setPayCampaign] = useState<PromotionCampaign | null>(null);
  const [resubmitPaymentRecord, setResubmitPaymentRecord] = useState<PromotionPayment | null>(null);
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState('');
  const [senderAccount, setSenderAccount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [submittingPay, setSubmittingPay] = useState(false);

  const selectedMethodObj =
    activeMethods.find((m) => m.id === selectedMethodId) || activeMethods[0] || null;

  const copyAccountNumber = async (id: string, acct: string) => {
    try {
      await navigator.clipboard.writeText(acct);
      setCopiedId(id);
      notify('Account number copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      notify('Copy the account number directly.', 'info');
    }
  };

  const activePkg =
    activePackages.find((p) => p.id === selectedPackageId) || activePackages[0] || null;
  const effectiveAppId =
    publishedApps.find((a) => a.id === selectedAppId)?.id || publishedApps[0]?.id || '';
  const effectiveApp = publishedApps.find((a) => a.id === effectiveAppId) || null;

  const validPlacementsForPkg = useMemo(() => {
    if (!activePkg) return [];
    return activePkg.allowedPlacements.filter((pid) => {
      const cfg = enabledPlacementMap.get(pid);
      return cfg ? cfg.enabled : true;
    });
  }, [activePkg, enabledPlacementMap]);

  const effectivePlacement = validPlacementsForPkg.includes(selectedPlacement)
    ? selectedPlacement
    : validPlacementsForPkg[0] || 'home_featured';

  const startUtcPreview = dhakaLocalToUtcIso(startLocalDhaka) || new Date().toISOString();
  const endUtcPreview = activePkg
    ? computeEndDateIso(startUtcPreview, activePkg.durationDays)
    : startUtcPreview;

  // Aggregate developer analytics across campaigns
  const devTotals = useMemo(() => {
    let impressions = 0;
    let uniqueImpressions = 0;
    let clicks = 0;
    let uniqueClicks = 0;
    let activeCount = 0;
    for (const c of myCampaigns) {
      impressions += c.impressions;
      uniqueImpressions += c.uniqueImpressions;
      clicks += c.clicks;
      uniqueClicks += c.uniqueClicks;
      if (c.status === 'active' || c.status === 'approved') activeCount += 1;
    }
    return {
      impressions,
      uniqueImpressions,
      clicks,
      uniqueClicks,
      activeCount,
      ctr: computeCtr(impressions, clicks),
    };
  }, [myCampaigns]);

  const handleCreateCampaign = async (submitNow: boolean) => {
    setCreateError(null);
    if (!effectiveApp) {
      setCreateError('You need at least one published app to create a promotion campaign.');
      return;
    }
    if (!activePkg) {
      setCreateError('No active promotion package is currently available.');
      return;
    }
    const utcStart = dhakaLocalToUtcIso(startLocalDhaka);
    if (!utcStart) {
      setCreateError('Select a valid start date and time.');
      return;
    }

    setCreating(true);
    try {
      const res = await createCampaign({
        app: effectiveApp,
        pkg: activePkg,
        placement: effectivePlacement,
        startAtIso: utcStart,
        submitNow,
        bannerHeadline,
        bannerSubtitle,
        bannerImageUrl,
      });
      if (!res.ok || !res.campaign) {
        setCreateError(res.error || 'Could not create campaign.');
        return;
      }

      notify(
        submitNow
          ? `Campaign submitted for ${effectiveApp.name}. Complete manual payment to proceed.`
          : `Saved draft campaign for ${effectiveApp.name}.`,
        'success',
      );
      setBannerHeadline('');
      setBannerSubtitle('');
      setBannerImageUrl('');
      setSubTab('campaigns');
      if (submitNow) {
        setPayCampaign(res.campaign);
        setResubmitPaymentRecord(null);
      }
    } finally {
      setCreating(false);
    }
  };

  const openPaymentDialog = (campaign: PromotionCampaign, existingInfoReq?: PromotionPayment) => {
    setPayCampaign(campaign);
    setResubmitPaymentRecord(existingInfoReq || null);
    const matched =
      (existingInfoReq?.paymentMethodId &&
        activeMethods.find((m) => m.id === existingInfoReq.paymentMethodId)) ||
      (existingInfoReq?.paymentMethod &&
        activeMethods.find((m) => m.name === existingInfoReq.paymentMethod)) ||
      activeMethods[0];
    setSelectedMethodId(matched?.id || '');
    setTransactionId(existingInfoReq?.transactionId || '');
    setSenderAccount(existingInfoReq?.senderAccount || '');
    setPaymentNote(existingInfoReq?.note || '');
    setPayError(null);
  };

  const handleSubmitPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payCampaign) return;
    if (!selectedMethodObj) {
      setPayError('No active payment method is configured by administrators yet.');
      return;
    }
    setPayError(null);
    setSubmittingPay(true);
    try {
      const methodDisplay = `${selectedMethodObj.name} (${selectedMethodObj.accountType})`;
      const res = resubmitPaymentRecord
        ? await resubmitPaymentInfo(resubmitPaymentRecord.id, {
            paymentMethodId: selectedMethodObj.id,
            paymentMethod: methodDisplay,
            transactionId,
            senderAccount,
            note: paymentNote,
          })
        : await submitPaymentProof({
            campaignId: payCampaign.id,
            paymentMethodId: selectedMethodObj.id,
            paymentMethod: methodDisplay,
            transactionId,
            senderAccount,
            note: paymentNote,
          });

      if (!res.ok) {
        setPayError(res.error || 'Could not submit payment proof.');
        return;
      }

      notify(
        'Payment information submitted. Awaiting Admin verification and campaign approval.',
        'success',
      );
      setPayCampaign(null);
      setResubmitPaymentRecord(null);
    } finally {
      setSubmittingPay(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="gold-rimmed-panel rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F4CF6A]">
            <Megaphone className="w-4 h-4" />
            <span>Promotion Center</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F7F7FA]">
            Promote Your Published Apps
          </h2>
          <p className="text-xs sm:text-sm text-[#A8A8B3] max-w-2xl">
            Feature your verified listings across MARUF APP STORE placements. Paid slots display a transparent{' '}
            <span className="text-[#F4CF6A] font-medium">Sponsored</span> label and go live only after manual payment verification and admin approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {[
            { id: 'campaigns' as const, label: `My Campaigns (${myCampaigns.length})` },
            { id: 'create' as const, label: 'New Campaign', icon: Plus },
            { id: 'payments' as const, label: `Payment History (${myPayments.length})` },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                  active
                    ? t.id === 'create'
                      ? 'gold-button'
                      : 'maruf-active-tab text-[#F4CF6A]'
                    : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!settings.promotionsEnabled && (
        <div className="glass-panel rounded-2xl p-4 border-amber-400/35 text-xs text-amber-300">
          Promotions are currently paused by platform administrators. Existing campaigns remain visible in your history below.
        </div>
      )}

      {/* Developer Promotion Analytics KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[#A8A8B3] flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#F4CF6A]" />
            <span>Active / Scheduled</span>
          </p>
          <p className="text-2xl font-bold text-[#F7F7FA] mt-1 tabular-nums">
            {devTotals.activeCount}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[#A8A8B3] flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-[#F4CF6A]" />
            <span>Total Impressions</span>
          </p>
          <p className="text-2xl font-bold text-[#F7F7FA] mt-1 tabular-nums">
            {formatCount(devTotals.impressions)}
          </p>
          <p className="text-[10px] text-[#74747F] tabular-nums">
            {formatCount(devTotals.uniqueImpressions)} unique viewers
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[#A8A8B3] flex items-center gap-1.5">
            <MousePointerClick className="w-3.5 h-3.5 text-[#F4CF6A]" />
            <span>Sponsored Clicks</span>
          </p>
          <p className="text-2xl font-bold text-[#F7F7FA] mt-1 tabular-nums">
            {formatCount(devTotals.clicks)}
          </p>
          <p className="text-[10px] text-[#74747F] tabular-nums">
            {formatCount(devTotals.uniqueClicks)} unique · Not APK installs
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[#A8A8B3]">Click-Through Rate</p>
          <p className="text-2xl font-bold text-[#F4CF6A] mt-1 tabular-nums">
            {devTotals.ctr.toFixed(2)}%
          </p>
        </div>
      </div>

      {/* Sub-view 1: Create Campaign */}
      {subTab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-[#F7F7FA]">Configure New Promotion Campaign</h3>
              <p className="text-xs text-[#A8A8B3] mt-0.5">
                Only published apps belonging to your developer account can be promoted. Schedule uses Asia/Dhaka (BDT).
              </p>
            </div>

            {publishedApps.length === 0 ? (
              <div className="glass-subtle rounded-2xl p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#F7F7FA]">No published apps available</p>
                <p className="text-xs text-[#A8A8B3]">
                  Submit an app listing and wait for admin approval before creating a promotion campaign.
                </p>
              </div>
            ) : activePackages.length === 0 ? (
              <div className="glass-subtle rounded-2xl p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#F7F7FA]">No promotion packages configured yet</p>
                <p className="text-xs text-[#A8A8B3]">
                  An administrator must create and activate at least one promotion package first.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="promo-app" className="block text-xs font-medium text-[#A8A8B3]">
                    1. Select Published App *
                  </label>
                  <select
                    id="promo-app"
                    value={effectiveAppId}
                    onChange={(e) => setSelectedAppId(e.target.value)}
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {publishedApps.map((a) => (
                      <option key={a.id} value={a.id} className="bg-[#121216]">
                        {a.name} ({a.packageName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#A8A8B3]">2. Choose Promotion Package *</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activePackages.map((pkg) => {
                      const selected = activePkg?.id === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => setSelectedPackageId(pkg.id)}
                          className={`text-left rounded-2xl p-4 border transition-all space-y-1.5 ${
                            selected
                              ? 'gold-rimmed-panel'
                              : 'glass-subtle hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#F7F7FA]">{pkg.name}</span>
                            <span className="text-xs font-bold text-[#F4CF6A] tabular-nums">
                              {pkg.price} {pkg.currency}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#A8A8B3] line-clamp-2">{pkg.description}</p>
                          <p className="text-[11px] text-[#74747F] tabular-nums">
                            {pkg.durationDays} {pkg.durationDays === 1 ? 'day' : 'days'} ·{' '}
                            {pkg.allowedPlacements.length} placement(s)
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="promo-placement" className="block text-xs font-medium text-[#A8A8B3]">
                      3. Select Placement *
                    </label>
                    <select
                      id="promo-placement"
                      value={effectivePlacement}
                      onChange={(e) => setSelectedPlacement(e.target.value as PromotionPlacementId)}
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    >
                      {validPlacementsForPkg.map((pid) => (
                        <option key={pid} value={pid} className="bg-[#121216]">
                          {getPlacementLabel(pid)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="promo-start" className="block text-xs font-medium text-[#A8A8B3]">
                      4. Schedule Start (Asia/Dhaka) *
                    </label>
                    <input
                      id="promo-start"
                      type="datetime-local"
                      value={startLocalDhaka}
                      onChange={(e) => setStartLocalDhaka(e.target.value)}
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                </div>

                {(effectivePlacement === 'home_banner' || effectivePlacement === 'spotlight') && (
                  <div className="glass-subtle rounded-2xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#F4CF6A]">
                      Creative Copy (Optional for Banner / Spotlight)
                    </p>
                    <div className="space-y-1.5">
                      <label htmlFor="promo-headline" className="block text-[11px] text-[#A8A8B3]">
                        Banner Headline
                      </label>
                      <input
                        id="promo-headline"
                        type="text"
                        maxLength={100}
                        value={bannerHeadline}
                        onChange={(e) => setBannerHeadline(e.target.value)}
                        placeholder={effectiveApp?.name || 'Promotional headline'}
                        className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="promo-sub" className="block text-[11px] text-[#A8A8B3]">
                        Banner Subtitle
                      </label>
                      <input
                        id="promo-sub"
                        type="text"
                        maxLength={220}
                        value={bannerSubtitle}
                        onChange={(e) => setBannerSubtitle(e.target.value)}
                        placeholder={effectiveApp?.shortDescription || 'Short promotional subtitle'}
                        className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="promo-img" className="block text-[11px] text-[#A8A8B3]">
                        Custom Banner Artwork HTTPS URL (falls back to app hero image)
                      </label>
                      <input
                        id="promo-img"
                        type="url"
                        value={bannerImageUrl}
                        onChange={(e) => setBannerImageUrl(e.target.value)}
                        placeholder="https://cdn.example.com/banner-16x9.jpg"
                        className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}

                {createError && (
                  <p role="alert" className="text-xs text-rose-400">
                    {createError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void handleCreateCampaign(false)}
                    className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-[#F7F7FA] hover:border-white/35 disabled:opacity-50"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={creating || validPlacementsForPkg.length === 0}
                    onClick={() => void handleCreateCampaign(true)}
                    className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Submit Promotion Request</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Price Summary & Payment Instructions Panel */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="gold-rimmed-panel rounded-3xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#F4CF6A] uppercase tracking-wider">
                Campaign Price & Schedule Summary
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Selected App</span>
                  <span className="font-semibold text-[#F7F7FA] truncate">{effectiveApp?.name || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Package</span>
                  <span className="font-semibold text-[#F7F7FA]">{activePkg?.name || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Placement</span>
                  <span className="text-[#F7F7FA]">{getPlacementLabel(effectivePlacement)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Duration</span>
                  <span className="text-[#F7F7FA] tabular-nums">
                    {activePkg ? `${activePkg.durationDays} days` : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Starts (Asia/Dhaka)</span>
                  <span className="text-[#F7F7FA] tabular-nums">{formatDhakaDateTime(startUtcPreview)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A8A8B3]">Ends (Asia/Dhaka)</span>
                  <span className="text-[#F7F7FA] tabular-nums">{formatDhakaDateTime(endUtcPreview)}</span>
                </div>
                <div className="liquid-divider my-2" />
                <div className="flex justify-between items-center gap-2 pt-1">
                  <span className="text-sm font-semibold text-[#F7F7FA]">Total Payable</span>
                  <span className="text-xl font-bold text-[#F4CF6A] tabular-nums">
                    {activePkg ? `${activePkg.price} ${activePkg.currency}` : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#F4CF6A]" />
                <span>Manual Payment Channels</span>
              </h3>
              <p className="text-xs text-[#A8A8B3] leading-relaxed">{settings.defaultInstructions}</p>
              {activeMethods.length > 0 ? (
                <div className="space-y-2.5">
                  {activeMethods.map((m) => (
                    <div key={m.id} className="glass-subtle rounded-2xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {m.logoUrl ? (
                            <img
                              src={m.logoUrl}
                              alt={m.name}
                              className="w-7 h-7 rounded-lg object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <span className="w-7 h-7 rounded-lg bg-[#D9A438]/20 border border-[#F4CF6A]/40 text-[11px] font-bold text-[#F4CF6A] flex items-center justify-center shrink-0">
                              {m.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F7F7FA] truncate">{m.name}</p>
                            <p className="text-[10px] text-[#A8A8B3] capitalize">
                              {m.accountType} · {m.supportedPaymentType}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyAccountNumber(m.id, m.accountNumber)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/12 text-[11px] font-mono text-[#F4CF6A] hover:border-[#F4CF6A]/50 shrink-0"
                        >
                          <span>{m.accountNumber}</span>
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      {m.instructions && (
                        <p className="text-[11px] text-[#A8A8B3] leading-relaxed">{m.instructions}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-subtle rounded-2xl p-4 text-xs text-[#A8A8B3]">
                  Payment channels are currently being configured by platform administrators.
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Sub-view 2: Campaigns List & Per-Campaign Analytics */}
      {subTab === 'campaigns' && (
        <section className="glass-panel rounded-3xl overflow-x-auto">
          {myCampaigns.length > 0 ? (
            <table className="w-full text-left text-xs sm:text-sm min-w-[900px]">
              <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Campaign & App</th>
                  <th className="py-3.5 px-4 font-medium">Package & Placement</th>
                  <th className="py-3.5 px-4 font-medium">Schedule (Asia/Dhaka)</th>
                  <th className="py-3.5 px-4 font-medium">Payment</th>
                  <th className="py-3.5 px-4 font-medium">Campaign Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Impr / Clicks / CTR</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {myCampaigns.map((camp) => {
                  const statusMeta = getCampaignStatusMeta(camp.status);
                  const payMeta = getPaymentStatusMeta(camp.paymentStatus);
                  const ctr = computeCtr(camp.impressions, camp.clicks);
                  const linkedInfoPayment = myPayments.find(
                    (p) => p.campaignId === camp.id && p.status === 'needs_info',
                  );

                  return (
                    <tr key={camp.id} className="hover:bg-white/[0.02]">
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
                            <Link
                              to={`/apps/${camp.appSlug}`}
                              className="font-semibold text-[#F7F7FA] hover:text-[#F4CF6A] block truncate"
                            >
                              {camp.appName}
                            </Link>
                            <span className="font-mono text-[10px] text-[#74747F] block truncate">
                              {camp.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#F7F7FA]">{camp.packageName}</p>
                        <p className="text-[11px] text-[#A8A8B3]">{getPlacementLabel(camp.placement)}</p>
                        <p className="text-[11px] font-semibold text-[#F4CF6A] tabular-nums">
                          {camp.price} {camp.currency} · {camp.durationDays}d
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-[11px] text-[#A8A8B3] tabular-nums">
                        <p>Start: {formatDhakaDateTime(camp.startAt)}</p>
                        <p>End: {formatDhakaDateTime(camp.endAt)}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusPill label={payMeta.label} tone={payMeta.tone} />
                        {camp.adminNote && (
                          <p className="text-[10px] text-[#A8A8B3] mt-1 max-w-[170px] truncate" title={camp.adminNote}>
                            Note: {camp.adminNote}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
                        {camp.rejectionReason && (
                          <p className="text-[10px] text-rose-300 mt-1 max-w-[170px] truncate" title={camp.rejectionReason}>
                            {camp.rejectionReason}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <p className="font-semibold text-[#F7F7FA]">
                          {formatCount(camp.impressions)} / {formatCount(camp.clicks)}
                        </p>
                        <p className="text-[11px] text-[#F4CF6A]">{ctr.toFixed(2)}% CTR</p>
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {camp.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() =>
                                void submitDraftCampaign(camp.id).then((r) => {
                                  if (r.ok) notify('Campaign moved to Pending Payment.', 'success');
                                  else notify(r.error || 'Error', 'error');
                                })
                              }
                              className="gold-outline-button px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                            >
                              Submit Request
                            </button>
                          )}

                          {(camp.status === 'pending_payment' || Boolean(linkedInfoPayment)) && (
                            <button
                              type="button"
                              onClick={() => openPaymentDialog(camp, linkedInfoPayment)}
                              className="gold-button px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>{linkedInfoPayment ? 'Update Payment Info' : 'Submit Payment'}</span>
                            </button>
                          )}

                          {(camp.status === 'active' || camp.status === 'paused') &&
                            camp.paymentStatus === 'verified' &&
                            camp.adminApproved && (
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleCampaignPauseDev(camp.id).then((r) => {
                                    if (r.ok) notify('Updated campaign status.', 'info');
                                    else notify(r.error || 'Error', 'error');
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-white/15 text-[11px] text-[#F7F7FA] hover:border-[#F4CF6A]/50 inline-flex items-center gap-1"
                              >
                                {camp.status === 'active' ? (
                                  <>
                                    <PauseCircle className="w-3.5 h-3.5 text-amber-300" />
                                    <span>Pause</span>
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="w-3.5 h-3.5 text-emerald-300" />
                                    <span>Resume</span>
                                  </>
                                )}
                              </button>
                            )}

                          {!['completed', 'cancelled', 'rejected'].includes(camp.status) && (
                            <button
                              type="button"
                              onClick={() =>
                                void cancelCampaignDev(camp.id).then((r) => {
                                  if (r.ok) notify('Campaign cancelled.', 'info');
                                  else notify(r.error || 'Error', 'error');
                                })
                              }
                              className="px-2.5 py-1 rounded-lg border border-rose-400/25 text-[11px] text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel</span>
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
            <div className="p-12 text-center space-y-4">
              <CalendarClock className="w-8 h-8 text-[#F4CF6A] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#F7F7FA]">No promotion campaigns yet</p>
                <p className="text-xs text-[#A8A8B3]">
                  Boost discovery of your published Android apps across featured, search, category, and banner placements.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('create')}
                className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Campaign</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Sub-view 3: Payment History */}
      {subTab === 'payments' && (
        <section className="glass-panel rounded-3xl overflow-x-auto">
          {myPayments.length > 0 ? (
            <table className="w-full text-left text-xs sm:text-sm min-w-[780px]">
              <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Campaign & App</th>
                  <th className="py-3.5 px-4 font-medium">Method & Txn ID</th>
                  <th className="py-3.5 px-4 font-medium">Amount</th>
                  <th className="py-3.5 px-4 font-medium">Submitted (Asia/Dhaka)</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Admin Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {myPayments.map((pay) => {
                  const meta = getPaymentStatusMeta(pay.status);
                  const linkedCamp = myCampaigns.find((c) => c.id === pay.campaignId);
                  return (
                    <tr key={pay.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#F7F7FA]">{pay.appName}</p>
                        <p className="font-mono text-[10px] text-[#74747F]">{pay.campaignId}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#F7F7FA]">{pay.paymentMethod}</p>
                        <p className="font-mono text-xs text-[#F4CF6A]">{pay.transactionId}</p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#F7F7FA] tabular-nums">
                        {pay.amount} {pay.currency}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#A8A8B3] tabular-nums">
                        {formatDhakaDateTime(pay.submittedAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill label={meta.label} tone={meta.tone} />
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs text-[#A8A8B3]">
                        <span>{pay.rejectionReason || pay.adminNote || '—'}</span>
                        {pay.status === 'needs_info' && linkedCamp && (
                          <button
                            type="button"
                            onClick={() => openPaymentDialog(linkedCamp, pay)}
                            className="ml-2 text-[#F4CF6A] hover:underline font-semibold"
                          >
                            Update Proof
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-10 text-center text-xs text-[#A8A8B3]">
              No manual payment records submitted yet.
            </div>
          )}
        </section>
      )}

      {/* Manual Payment Submission Modal */}
      {payCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-pay-title"
        >
          <div className="glass-panel rounded-3xl w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="promo-pay-title" className="text-lg font-semibold text-[#F7F7FA]">
                  {resubmitPaymentRecord ? 'Update Payment Information' : 'Submit Manual Payment Proof'}
                </h3>
                <p className="text-xs text-[#A8A8B3] mt-0.5">
                  Submitting a Transaction ID does not activate your campaign automatically. Admin verification is required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayCampaign(null)}
                aria-label="Close payment modal"
                className="text-[#74747F] hover:text-[#F7F7FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="gold-rimmed-panel rounded-2xl p-4 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#A8A8B3]">Campaign ID</span>
                <span className="font-mono text-[#F7F7FA]">{payCampaign.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A8A8B3]">App & Package</span>
                <span className="text-[#F7F7FA]">
                  {payCampaign.appName} · {payCampaign.packageName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A8A8B3]">Required Amount</span>
                <span className="font-bold text-[#F4CF6A] tabular-nums">
                  {payCampaign.price} {payCampaign.currency}
                </span>
              </div>
            </div>

            {/* Active Payment Gateways */}
            <div className="glass-subtle rounded-2xl p-4 space-y-2.5 text-xs">
              <p className="font-semibold text-[#F7F7FA]">Active Payment Channels</p>
              {activeMethods.length > 0 ? (
                <div className="space-y-2">
                  {activeMethods.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl p-2.5 border transition-colors ${
                        selectedMethodObj?.id === m.id
                          ? 'border-[#F4CF6A]/50 bg-[#D9A438]/10'
                          : 'border-white/10 bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {m.logoUrl ? (
                            <img
                              src={m.logoUrl}
                              alt={m.name}
                              className="w-6 h-6 rounded object-cover shrink-0"
                            />
                          ) : null}
                          <span className="font-semibold text-[#F7F7FA] truncate">
                            {m.name} ({m.accountType} · {m.supportedPaymentType})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyAccountNumber(m.id, m.accountNumber)}
                          className="inline-flex items-center gap-1 font-mono text-[#F4CF6A] hover:underline shrink-0"
                        >
                          <span>{m.accountNumber}</span>
                          {copiedId === m.id ? (
                            <Check className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      {m.instructions && (
                        <p className="text-[11px] text-[#A8A8B3] mt-1">{m.instructions}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-rose-300 text-[11px]">
                  No active payment gateways are configured yet. Please contact platform administrators.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pay-method" className="block text-xs font-medium text-[#A8A8B3]">
                  Select Payment Method *
                </label>
                <select
                  id="pay-method"
                  value={selectedMethodObj?.id || ''}
                  onChange={(e) => setSelectedMethodId(e.target.value)}
                  disabled={activeMethods.length === 0}
                  className="glass-input w-full rounded-xl px-3 py-2.5 text-sm disabled:opacity-50"
                >
                  {activeMethods.length === 0 ? (
                    <option value="" className="bg-[#121216]">
                      No active methods configured
                    </option>
                  ) : (
                    activeMethods.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#121216]">
                        {m.name} — {m.accountNumber} ({m.accountType} · {m.supportedPaymentType})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-txn" className="block text-xs font-medium text-[#A8A8B3]">
                  Transaction ID *
                </label>
                <input
                  id="pay-txn"
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="e.g. TXN98A42C19"
                  className="glass-input w-full rounded-xl px-3 py-2.5 text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-sender" className="block text-xs font-medium text-[#A8A8B3]">
                  Sender Account / Phone (optional)
                </label>
                <input
                  id="pay-sender"
                  type="text"
                  value={senderAccount}
                  onChange={(e) => setSenderAccount(e.target.value)}
                  placeholder="Sender wallet or reference number"
                  className="glass-input w-full rounded-xl px-3 py-2.5 text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-note" className="block text-xs font-medium text-[#A8A8B3]">
                  Reference Note (optional)
                </label>
                <textarea
                  id="pay-note"
                  rows={2}
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Any helpful details for verification..."
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                />
              </div>

              {payError && (
                <p role="alert" className="text-xs text-rose-400">
                  {payError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPayCampaign(null)}
                  className="px-4 py-2 text-xs text-[#A8A8B3] hover:text-[#F7F7FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPay || activeMethods.length === 0}
                  className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{submittingPay ? 'Submitting...' : 'Submit Payment Proof'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: 'gold' | 'emerald' | 'rose' | 'amber' | 'neutral';
}) {
  const cls =
    tone === 'emerald'
      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
      : tone === 'gold'
        ? 'bg-[#D9A438]/18 border-[#F4CF6A]/40 text-[#F4CF6A]'
        : tone === 'amber'
          ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
          : tone === 'rose'
            ? 'bg-rose-500/15 border-rose-400/35 text-rose-300'
            : 'bg-white/[0.06] border-white/15 text-[#A8A8B3]';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${cls}`}
    >
      {label}
    </span>
  );
}
