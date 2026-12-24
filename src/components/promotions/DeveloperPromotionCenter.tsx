import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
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
  ShieldCheck,
  TrendingUp,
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
  formatPaymentStatusCode,
  getCampaignStatusMeta,
  getPaymentStatusMeta,
  getPlacementLabel,
  resolvePaymentSnapshotDisplay,
  toDhakaDatetimeLocalValue,
  validatePaymentSubmissionInput,
} from '../../utils/promotionEngine';
import { AppIconTile } from '../apps/AppIconTile';

function safeLogoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (/^https:\/\/[^\s]+$/i.test(trimmed)) return trimmed;
  if (/^\/assets\/[^\s]+$/i.test(trimmed)) return trimmed;
  return undefined;
}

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
  const [subTab, setSubTab] = useState<'campaigns' | 'create' | 'payment' | 'payments'>(
    initialSubTab || 'campaigns',
  );
  const paymentSectionRef = useRef<HTMLDivElement | null>(null);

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

  // Unified payment submission step state
  const [payCampaign, setPayCampaign] = useState<PromotionCampaign | null>(null);
  const [resubmitPaymentRecord, setResubmitPaymentRecord] = useState<PromotionPayment | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<PromotionPayment | null>(null);
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [senderAccount, setSenderAccount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [brokenLogoIds, setBrokenLogoIds] = useState<Record<string, boolean>>({});

  // Keep selected payment method synced when active gateways load
  const selectedMethodObj =
    activeMethods.find((m) => m.id === selectedMethodId) || activeMethods[0] || null;

  const scrollToPaymentSection = () => {
    window.setTimeout(() => {
      paymentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const copyValue = async (id: string, value: string, label = 'Account number') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      notify(`${label} copied to clipboard.`, 'success');
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      notify(`Copy the ${label.toLowerCase()} directly.`, 'info');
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

  const openPaymentStep = (campaign: PromotionCampaign, existingInfoReq?: PromotionPayment) => {
    setPayCampaign(campaign);
    setResubmitPaymentRecord(existingInfoReq || null);
    setSubmittedConfirmation(null);
    const matched =
      (existingInfoReq?.paymentMethodId &&
        activeMethods.find((m) => m.id === existingInfoReq.paymentMethodId)) ||
      (existingInfoReq?.paymentMethodName &&
        activeMethods.find((m) => m.name === existingInfoReq.paymentMethodName)) ||
      (existingInfoReq?.paymentMethod &&
        activeMethods.find((m) => m.name === existingInfoReq.paymentMethod)) ||
      activeMethods[0];
    setSelectedMethodId(matched?.id || '');
    setTransactionId(existingInfoReq?.transactionId || '');
    setPaymentReference(existingInfoReq?.paymentReference || '');
    setSenderAccount(existingInfoReq?.senderAccount || '');
    setPaymentNote(existingInfoReq?.note || '');
    setPayError(null);
    setSubTab('payment');
    scrollToPaymentSection();
  };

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

      setBannerHeadline('');
      setBannerSubtitle('');
      setBannerImageUrl('');

      if (submitNow) {
        notify(
          `Package selected for ${effectiveApp.name}. Choose a payment method below to complete submission.`,
          'success',
        );
        openPaymentStep(res.campaign);
      } else {
        notify(`Saved draft campaign for ${effectiveApp.name}.`, 'success');
        setSubTab('campaigns');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleSubmitPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payCampaign) return;
    if (!selectedMethodObj) {
      setPayError('No active payment method is configured by administrators yet.');
      return;
    }

    const validation = validatePaymentSubmissionInput({
      method: selectedMethodObj,
      transactionId,
      paymentReference,
      senderAccount,
      note: paymentNote,
      existingPayments: myPayments,
      ignorePaymentId: resubmitPaymentRecord?.id,
    });
    if (!validation.ok) {
      setPayError(validation.error);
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
            transactionId: validation.cleanTxnId,
            paymentReference: validation.cleanReference,
            senderAccount: validation.cleanSender,
            note: validation.cleanNote,
          })
        : await submitPaymentProof({
            campaignId: payCampaign.id,
            paymentMethodId: selectedMethodObj.id,
            paymentMethod: methodDisplay,
            transactionId: validation.cleanTxnId,
            paymentReference: validation.cleanReference,
            senderAccount: validation.cleanSender,
            note: validation.cleanNote,
          });

      if (!res.ok) {
        setPayError(res.error || 'Could not submit payment proof.');
        return;
      }

      notify(
        'Payment submitted with status PENDING_VERIFICATION. Awaiting Admin verification.',
        'success',
      );
      if (res.payment) {
        setSubmittedConfirmation(res.payment);
      }
      setTransactionId('');
      setPaymentReference('');
      setSenderAccount('');
      setPaymentNote('');
      setResubmitPaymentRecord(null);
      scrollToPaymentSection();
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
                    <span>{creating ? 'Opening Payment...' : 'Buy Package & Continue'}</span>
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
                  {activeMethods.map((m) => {
                    const logo = safeLogoUrl(m.logoUrl);
                    const showLogo = logo && !brokenLogoIds[m.id];
                    return (
                      <div key={m.id} className="glass-subtle rounded-2xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {showLogo ? (
                              <img
                                src={logo}
                                alt={m.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenLogoIds((prev) => ({ ...prev, [m.id]: true }))
                                }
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
                            onClick={() => void copyValue(m.id, m.accountNumber, `${m.name} number`)}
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
                    );
                  })}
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
                              onClick={() => openPaymentStep(camp, linkedInfoPayment)}
                              className="gold-button px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>{linkedInfoPayment ? 'Update Payment Info' : 'Pay Now'}</span>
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

      {/* Sub-view 3: Unified Automatic Payment Redirect & Transaction Submission */}
      {subTab === 'payment' && (
        <div ref={paymentSectionRef} className="space-y-5 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSubTab(submittedConfirmation ? 'campaigns' : 'create')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8A8B3] hover:text-[#F7F7FA]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{submittedConfirmation ? 'Back to My Campaigns' : 'Back to Package Selection'}</span>
            </button>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A8A8B3]">
              <span className="text-[#F4CF6A] font-semibold">1. Package</span>
              <span>→</span>
              <span className={!submittedConfirmation ? 'text-[#F4CF6A] font-semibold' : ''}>
                2. Payment Method
              </span>
              <span>→</span>
              <span className={!submittedConfirmation ? 'text-[#F4CF6A] font-semibold' : ''}>
                3. Transaction ID
              </span>
              <span>→</span>
              <span className={submittedConfirmation ? 'text-emerald-300 font-semibold' : ''}>
                4. Pending Verification
              </span>
            </div>
          </div>

          {!payCampaign ? (
            <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
              <CreditCard className="w-7 h-7 text-[#F4CF6A] mx-auto" />
              <p className="text-sm font-semibold text-[#F7F7FA]">No campaign selected for payment</p>
              <p className="text-xs text-[#A8A8B3]">
                Choose a promotion package and click &ldquo;Buy Package &amp; Continue&rdquo; to open payment methods automatically.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('create')}
                className="gold-button px-4 py-2 rounded-xl text-xs font-semibold"
              >
                Choose Promotion Package
              </button>
            </div>
          ) : submittedConfirmation ? (
            /* Confirmation Card after successful payment submission */
            <section className="gold-rimmed-panel rounded-3xl p-5 sm:p-7 space-y-5 max-w-2xl mx-auto">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-300" />
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-emerald-300 uppercase tracking-wider">
                    Payment Submitted Successfully
                  </p>
                  <h3 className="text-lg sm:text-xl font-semibold text-[#F7F7FA]">
                    Awaiting Admin Verification
                  </h3>
                  <p className="text-xs text-[#A8A8B3] leading-relaxed">
                    Your payment details have been recorded. Your promotion will{' '}
                    <span className="text-[#F7F7FA] font-medium">not activate immediately</span> — an Admin must verify the transaction and confirm campaign approval and schedule first.
                  </p>
                </div>
              </div>

              {(() => {
                const snap = resolvePaymentSnapshotDisplay(submittedConfirmation);
                return (
                  <div className="glass-subtle rounded-2xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Payment Record ID</span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyValue(
                            submittedConfirmation.id,
                            submittedConfirmation.id,
                            'Payment Record ID',
                          )
                        }
                        className="inline-flex items-center gap-1 font-mono text-[#F4CF6A] hover:underline"
                      >
                        <span>{submittedConfirmation.id}</span>
                        {copiedId === submittedConfirmation.id ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Payment Status</span>
                      <StatusPill
                        label={formatPaymentStatusCode(submittedConfirmation.status)}
                        tone="gold"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Campaign ID</span>
                      <span className="font-mono text-[#F7F7FA]">{submittedConfirmation.campaignId}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Selected Package</span>
                      <span className="text-[#F7F7FA] font-semibold">
                        {submittedConfirmation.packageName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Payment Method</span>
                      <span className="text-[#F7F7FA]">
                        {snap.methodName} ({snap.accountType})
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Account Number</span>
                      <span className="font-mono text-[#F7F7FA]">{snap.accountNumber}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#A8A8B3]">Transaction ID</span>
                      <span className="font-mono font-semibold text-[#F4CF6A]">
                        {submittedConfirmation.transactionId}
                      </span>
                    </div>
                    {submittedConfirmation.paymentReference && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#A8A8B3]">Payment Reference</span>
                        <span className="text-[#F7F7FA]">{submittedConfirmation.paymentReference}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                      <span className="text-[#A8A8B3] font-semibold">Submitted Amount</span>
                      <span className="text-base font-bold text-[#F4CF6A] tabular-nums">
                        {snap.submittedAmount} {submittedConfirmation.currency}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSubTab('payments')}
                  className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-[#F7F7FA] hover:border-white/35"
                >
                  View Payment History
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('campaigns')}
                  className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Go to My Campaigns
                </button>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Dynamic Payment Method Selection */}
              <section className="lg:col-span-6 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F4CF6A] uppercase tracking-wider">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Step 2 · Choose Payment Method</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#F7F7FA]">
                    Active Payment Gateways
                  </h3>
                  <p className="text-xs text-[#A8A8B3]">
                    Only payment methods enabled by platform administrators appear below. Tap a gateway to select it and view its payment instructions.
                  </p>
                </div>

                {activeMethods.length > 0 ? (
                  <div className="space-y-3">
                    {activeMethods.map((m) => {
                      const isSelected = selectedMethodObj?.id === m.id;
                      const logo = safeLogoUrl(m.logoUrl);
                      const showLogo = logo && !brokenLogoIds[m.id];
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedMethodId(m.id);
                            setPayError(null);
                          }}
                          className={`w-full text-left rounded-2xl p-4 border transition-all space-y-2.5 ${
                            isSelected
                              ? 'gold-rimmed-panel ring-1 ring-[#F4CF6A]/40'
                              : 'glass-subtle hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {showLogo ? (
                                <img
                                  src={logo}
                                  alt={m.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenLogoIds((prev) => ({ ...prev, [m.id]: true }))
                                  }
                                  className="w-10 h-10 rounded-xl object-cover border border-white/15 shrink-0"
                                />
                              ) : (
                                <span className="w-10 h-10 rounded-xl bg-[#D9A438]/20 border border-[#F4CF6A]/40 text-xs font-bold text-[#F4CF6A] flex items-center justify-center shrink-0">
                                  {m.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#F7F7FA] truncate">
                                  {m.name}
                                </p>
                                <p className="text-[11px] text-[#A8A8B3] capitalize">
                                  {m.accountType} · {m.supportedPaymentType}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                                isSelected
                                  ? 'bg-[#D9A438]/20 border-[#F4CF6A]/50 text-[#F4CF6A]'
                                  : 'bg-white/[0.04] border-white/10 text-[#A8A8B3]'
                              }`}
                            >
                              {isSelected ? 'Selected' : 'Select'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                            <span className="text-[#A8A8B3]">Account Number</span>
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                void copyValue(m.id, m.accountNumber, `${m.name} account number`);
                              }}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  void copyValue(m.id, m.accountNumber, `${m.name} account number`);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#F4CF6A] hover:underline"
                            >
                              <span>{m.accountNumber}</span>
                              {copiedId === m.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </span>
                          </div>

                          {m.instructions && (
                            <p className="text-[11px] text-[#A8A8B3] leading-relaxed">
                              {m.instructions}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="glass-subtle rounded-2xl p-5 text-xs text-rose-300 space-y-1">
                    <p className="font-semibold">No active payment methods available</p>
                    <p className="text-[#A8A8B3]">
                      An administrator must enable at least one payment gateway in Admin Payment Settings before payments can be submitted.
                    </p>
                  </div>
                )}
              </section>

              {/* Right: Transaction Code Submission Form */}
              <section className="lg:col-span-6 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F4CF6A] uppercase tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {resubmitPaymentRecord
                        ? 'Update Payment Submission'
                        : 'Step 3 · Submit Transaction ID'}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#F7F7FA]">
                    Complete Payment &amp; Submit Code
                  </h3>
                </div>

                {/* Selected Package + Campaign + Selected Method Summary */}
                <div className="gold-rimmed-panel rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Selected Package</span>
                    <span className="font-semibold text-[#F7F7FA]">{payCampaign.packageName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Campaign ID</span>
                    <span className="font-mono text-[#F7F7FA] break-all text-right">
                      {payCampaign.id}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">App</span>
                    <span className="text-[#F7F7FA]">{payCampaign.appName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Selected Method</span>
                    <span className="font-semibold text-[#F7F7FA]">
                      {selectedMethodObj
                        ? `${selectedMethodObj.name} (${selectedMethodObj.accountType})`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#A8A8B3]">Payment Account Number</span>
                    {selectedMethodObj ? (
                      <button
                        type="button"
                        onClick={() =>
                          void copyValue(
                            `summary-${selectedMethodObj.id}`,
                            selectedMethodObj.accountNumber,
                            `${selectedMethodObj.name} number`,
                          )
                        }
                        className="inline-flex items-center gap-1 font-mono font-semibold text-[#F4CF6A] hover:underline"
                      >
                        <span>{selectedMethodObj.accountNumber}</span>
                        {copiedId === `summary-${selectedMethodObj.id}` ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    ) : (
                      <span className="text-[#74747F]">—</span>
                    )}
                  </div>
                  <div className="flex justify-between items-center gap-2 pt-2 border-t border-white/[0.08]">
                    <span className="font-semibold text-[#F7F7FA]">Package Price</span>
                    <span className="text-lg font-bold text-[#F4CF6A] tabular-nums">
                      {payCampaign.price} {payCampaign.currency}
                    </span>
                  </div>
                </div>

                {/* Clear instructions box */}
                <div className="glass-subtle rounded-2xl p-3.5 text-[11px] text-[#A8A8B3] leading-relaxed space-y-1">
                  <p className="font-semibold text-[#F7F7FA]">Payment Instructions</p>
                  <p>
                    {selectedMethodObj?.instructions || settings.defaultInstructions}
                  </p>
                  <p className="text-[#F4CF6A]/90">
                    Send the exact amount above using the displayed account information, then enter the correct Transaction ID below. A snapshot of these payment details is permanently saved with your receipt.
                  </p>
                </div>

                <form onSubmit={handleSubmitPayment} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="pay-txn" className="block text-xs font-medium text-[#A8A8B3]">
                      Transaction ID / Transaction Code *
                    </label>
                    <input
                      id="pay-txn"
                      type="text"
                      required
                      maxLength={120}
                      value={transactionId}
                      onChange={(e) => {
                        setTransactionId(e.target.value);
                        if (payError) setPayError(null);
                      }}
                      placeholder="e.g. TXN98A42C19"
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="pay-ref" className="block text-xs font-medium text-[#A8A8B3]">
                      Payment Reference (optional)
                    </label>
                    <input
                      id="pay-ref"
                      type="text"
                      maxLength={120}
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="Optional reference used during transfer"
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="pay-sender" className="block text-xs font-medium text-[#A8A8B3]">
                      Sender Account / Phone (optional)
                    </label>
                    <input
                      id="pay-sender"
                      type="text"
                      maxLength={80}
                      value={senderAccount}
                      onChange={(e) => setSenderAccount(e.target.value)}
                      placeholder="Account number you paid from"
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="pay-note" className="block text-xs font-medium text-[#A8A8B3]">
                      Note for Admin (optional)
                    </label>
                    <textarea
                      id="pay-note"
                      rows={2}
                      maxLength={500}
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      placeholder="Any helpful details for verification..."
                      className="glass-input w-full rounded-xl px-3.5 py-2 text-xs resize-none"
                    />
                  </div>

                  {payError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                    >
                      {payError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setSubTab('campaigns')}
                      className="px-4 py-2.5 rounded-xl border border-white/15 text-xs text-[#A8A8B3] hover:text-[#F7F7FA]"
                    >
                      Pay Later
                    </button>
                    <button
                      type="submit"
                      disabled={submittingPay || !selectedMethodObj}
                      className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{submittingPay ? 'Submitting...' : 'Submit Payment'}</span>
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 4: Payment History (reads immutable historical snapshots) */}
      {subTab === 'payments' && (
        <section className="glass-panel rounded-3xl overflow-x-auto">
          {myPayments.length > 0 ? (
            <table className="w-full text-left text-xs sm:text-sm min-w-[860px]">
              <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Payment Record &amp; Campaign</th>
                  <th className="py-3.5 px-4 font-medium">Payment Snapshot &amp; Txn ID</th>
                  <th className="py-3.5 px-4 font-medium">Amount</th>
                  <th className="py-3.5 px-4 font-medium">Submitted (Asia/Dhaka)</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Admin Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {myPayments.map((pay) => {
                  const meta = getPaymentStatusMeta(pay.status);
                  const snap = resolvePaymentSnapshotDisplay(pay);
                  const linkedCamp = myCampaigns.find((c) => c.id === pay.campaignId);
                  return (
                    <tr key={pay.id} className="hover:bg-white/[0.02] align-top">
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#F7F7FA]">
                          {pay.appName} · {pay.packageName}
                        </p>
                        <p className="font-mono text-[10px] text-[#F4CF6A]">ID: {pay.id}</p>
                        <p className="font-mono text-[10px] text-[#74747F]">
                          Camp: {pay.campaignId}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#F7F7FA] font-medium">
                          {snap.methodName}
                          {snap.accountType !== '—' ? ` (${snap.accountType})` : ''}
                        </p>
                        {snap.accountNumber !== '—' && (
                          <p className="font-mono text-[11px] text-[#A8A8B3]">
                            Acct: {snap.accountNumber}
                          </p>
                        )}
                        <p className="font-mono text-xs text-[#F4CF6A] font-semibold">
                          {pay.transactionId}
                        </p>
                        {pay.paymentReference && (
                          <p className="text-[10px] text-[#74747F]">
                            Ref: {pay.paymentReference}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#F7F7FA] tabular-nums">
                        {snap.submittedAmount} {pay.currency}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#A8A8B3] tabular-nums">
                        {formatDhakaDateTime(pay.submittedAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusPill label={meta.label} tone={meta.tone} />
                      </td>
                      <td className="py-3.5 px-5 text-right text-xs">
                        {pay.rejectionReason ? (
                          <p className="text-rose-300 font-medium max-w-[240px] ml-auto">
                            Rejected: {pay.rejectionReason}
                          </p>
                        ) : (
                          <span className="text-[#A8A8B3]">{pay.adminNote || '—'}</span>
                        )}
                        {pay.status === 'needs_info' && linkedCamp && (
                          <button
                            type="button"
                            onClick={() => openPaymentStep(linkedCamp, pay)}
                            className="mt-1 inline-block text-[#F4CF6A] hover:underline font-semibold"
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
