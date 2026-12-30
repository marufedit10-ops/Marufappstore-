import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpCircle,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  ExternalLink,
  Globe,
  ImagePlus,
  LayoutGrid,
  Mail,
  MapPin,
  Megaphone,
  MousePointerClick,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  User as UserIcon,
  X,
  XCircle,
} from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../../config/brand';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import { usePromotions } from '../../contexts/PromotionContext';
import { useToast } from '../../contexts/ToastContext';
import type { AppListing } from '../../types/app';
import { formatCount, formatDate, formatRelativeDate } from '../../utils/catalog';
import { toSafeHref } from '../../utils/urlValidator';
import { AppIconTile, ICON_GLYPH_OPTIONS } from '../../components/apps/AppIconTile';
import { SmartMediaImage, type DetectedOrientation } from '../../components/apps/SmartMediaImage';
import { DeveloperPromotionCenter } from '../../components/promotions/DeveloperPromotionCenter';
import { DeveloperOnboardingForm } from '../../components/developer/DeveloperOnboardingForm';
import { DeveloperAppEditorModal } from '../../components/developer/DeveloperAppEditorModal';

type DevTab =
  | 'listings'
  | 'submit'
  | 'updates'
  | 'promotions'
  | 'payment_history'
  | 'profile'
  | 'notifications'
  | 'settings';

export function DeveloperDashboardPage() {
  const { user, resendVerificationEmail, refreshEmailVerification } = useAuth();
  const {
    apps,
    myDeveloperProfile,
    appSubmissions,
    notifications,
    registerDeveloperProfile,
    updateDeveloperProfile,
    submitNewApp,
    editOrResubmitAppDev,
    proposeAppUpdate,
  } = useStore();
  const { campaigns } = usePromotions();
  const { notify } = useToast();

  const [activeTab, setActiveTab] = useState<DevTab>('listings');
  const [appFilter, setAppFilter] = useState<
    'all' | 'published' | 'pending_review' | 'changes_requested' | 'draft' | 'rejected' | 'suspended'
  >('all');
  const [showOnboardingForm, setShowOnboardingForm] = useState(false);

  // New app form state
  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [appType, setAppType] = useState<'app' | 'game'>('app');
  const [categorySlug, setCategorySlug] = useState<string>(CATEGORIES[0].slug);
  const [iconGlyph, setIconGlyph] = useState<string>('layers');
  const [iconUrl, setIconUrl] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [screenshotDraft, setScreenshotDraft] = useState('');
  const [screenshotsList, setScreenshotsList] = useState<string[]>([]);
  const [shotOrientations, setShotOrientations] = useState<Record<string, DetectedOrientation>>({});
  const [ageRating, setAgeRating] = useState('');
  const [sizeVerified, setSizeVerified] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1000');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [minAndroid, setMinAndroid] = useState('Android 9+');
  const [changelog, setChangelog] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState('');
  const [sha256, setSha256] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [permissionsInput, setPermissionsInput] = useState('');
  const [savingNew, setSavingNew] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit / resubmit modal for non-published apps
  const [resubmitTarget, setResubmitTarget] = useState<AppListing | null>(null);

  // Update proposal modal state (published apps)
  const [updatingApp, setUpdatingApp] = useState<AppListing | null>(null);
  const [updUrl, setUpdUrl] = useState('');
  const [updPrivacyUrl, setUpdPrivacyUrl] = useState('');
  const [updIconUrl, setUpdIconUrl] = useState('');
  const [updHeroImage, setUpdHeroImage] = useState('');
  const [updScreensRaw, setUpdScreensRaw] = useState('');
  const [updVersionName, setUpdVersionName] = useState('');
  const [updVersionCode, setUpdVersionCode] = useState('');
  const [updSize, setUpdSize] = useState('');
  const [updChangelog, setUpdChangelog] = useState('');
  const [updSha, setUpdSha] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [updError, setUpdError] = useState<string | null>(null);

  // Resend verification loading
  const [sendingVerify, setSendingVerify] = useState(false);
  const [refreshingVerify, setRefreshingVerify] = useState(false);

  const myApps = useMemo(() => {
    if (!user) return [];
    return user.role === 'admin' ? apps : apps.filter((a) => a.developerId === user.uid);
  }, [apps, user]);

  const myCampaigns = useMemo(() => {
    if (!user) return [];
    return user.role === 'admin' ? campaigns : campaigns.filter((c) => c.developerId === user.uid);
  }, [campaigns, user]);

  if (!user) {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 pt-14 text-center space-y-5">
        <div className="gold-rimmed-panel rounded-3xl p-8 sm:p-10 space-y-4">
          <Sparkles className="w-9 h-9 text-[#F4CF6A] mx-auto" />
          <h1 className="text-3xl font-semibold text-[#F7F7FA]">MARUF Developer Console</h1>
          <p className="text-sm text-[#A8A8B3] max-w-md mx-auto leading-relaxed">
            Sign in or create a free account to open your Developer Profile, submit Android applications with external HTTPS release links, and manage promotions.
          </p>
          <Link to="/auth" className="gold-button inline-flex px-7 py-3 rounded-full text-sm font-semibold">
            Sign In / Create Account
          </Link>
        </div>
      </div>
    );
  }

  const isSuspended =
    user.developerStatus === 'suspended' || myDeveloperProfile?.status === 'suspended';

  if (isSuspended && user.role !== 'admin') {
    return (
      <div className="max-w-[680px] mx-auto px-4 sm:px-6 pt-16 text-center space-y-5">
        <div className="glass-panel rounded-3xl p-8 space-y-4 border border-rose-400/30">
          <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#F7F7FA]">
            Developer Account Suspended
          </h1>
          <p className="text-sm text-[#A8A8B3] leading-relaxed">
            {myDeveloperProfile?.restrictionReason ||
              'Your developer access and published listings are currently suspended by MARUF APP STORE moderation.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/policy" className="gold-outline-button px-5 py-2.5 rounded-full text-xs font-semibold">
              Review Platform Policies
            </Link>
            <Link to="/account" className="px-5 py-2.5 rounded-full glass-subtle text-xs font-semibold text-[#F7F7FA]">
              Back to Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasDeveloperAccess =
    user.role === 'admin' || (user.role === 'developer' && user.developerStatus === 'approved');

  if (!hasDeveloperAccess) {
    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-12 space-y-7 page-enter">
        <section className="maruf-hero-surface rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9A438]/15 border border-[#F4CF6A]/40 text-xs font-semibold text-[#F4CF6A]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open Developer Onboarding</span>
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
              Become a MARUF APP STORE Developer
            </h1>
            <p className="text-sm text-[#A8A8B3] leading-relaxed">
              Every registered user can unlock Developer Console access immediately by completing a developer profile. Submitted apps remain in review until approved by platform administrators.
            </p>
          </div>

          {!showOnboardingForm && user.emailVerified && (
            <button
              type="button"
              onClick={() => setShowOnboardingForm(true)}
              className="gold-button px-6 py-3 rounded-full text-sm font-bold inline-flex items-center gap-2 shrink-0 self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Become a Developer</span>
            </button>
          )}
        </section>

        {!user.emailVerified ? (
          <div className="glass-panel rounded-2xl p-6 border border-amber-400/35 bg-amber-500/5 space-y-4">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#F7F7FA]">
                  Verify your email before activating Developer access
                </h2>
                <p className="text-xs text-[#A8A8B3] leading-relaxed">
                  Database security rules require a verified email address ({user.email}) before creating a publisher profile or submitting apps. Click the verification link in your inbox, then refresh your status.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={sendingVerify}
                onClick={async () => {
                  setSendingVerify(true);
                  try {
                    const res = await resendVerificationEmail();
                    if (res.ok) notify('Verification email sent. Check your inbox and spam folder.', 'success');
                    else notify(res.error || 'Could not send verification email.', 'error');
                  } finally {
                    setSendingVerify(false);
                  }
                }}
                className="gold-button px-4 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{sendingVerify ? 'Sending...' : 'Resend Verification Email'}</span>
              </button>
              <button
                type="button"
                disabled={refreshingVerify}
                onClick={async () => {
                  setRefreshingVerify(true);
                  try {
                    const res = await refreshEmailVerification();
                    if (!res.ok) {
                      notify(res.error || 'Could not refresh verification status.', 'error');
                    } else if (res.verified) {
                      notify('Email verified! You can now complete your Developer profile.', 'success');
                    } else {
                      notify('Email is not verified yet. Open the link in your inbox first.', 'info');
                    }
                  } finally {
                    setRefreshingVerify(false);
                  }
                }}
                className="gold-outline-button px-4 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingVerify ? 'animate-spin' : ''}`} />
                <span>{refreshingVerify ? 'Checking...' : 'Refresh Verification Status'}</span>
              </button>
            </div>
          </div>
        ) : !showOnboardingForm ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="glass-panel rounded-2xl p-5 space-y-2">
              <UserIcon className="w-5 h-5 text-[#F4CF6A]" />
              <h2 className="text-sm font-semibold text-[#F7F7FA]">1. Instant Studio Profile</h2>
              <p className="text-xs text-[#A8A8B3] leading-relaxed">
                Set up your individual or organization branding, contact channels, and cover banner with zero gatekeeping.
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-5 space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#F4CF6A]" />
              <h2 className="text-sm font-semibold text-[#F7F7FA]">2. Reviewed App Releases</h2>
              <p className="text-xs text-[#A8A8B3] leading-relaxed">
                Submit apps, external HTTPS APK links, privacy policies, and screenshots. Admins review every app before publication.
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-5 space-y-2">
              <Megaphone className="w-5 h-5 text-[#F4CF6A]" />
              <h2 className="text-sm font-semibold text-[#F7F7FA]">3. Promotion Center</h2>
              <p className="text-xs text-[#A8A8B3] leading-relaxed">
                Promote published listings across featured, search, category, and spotlight placements with full click analytics.
              </p>
            </div>
          </div>
        ) : (
          <DeveloperOnboardingForm
            mode="register"
            initialProfile={myDeveloperProfile}
            defaultEmail={user.email}
            defaultName={user.displayName}
            onSubmitProfile={registerDeveloperProfile}
            onSuccess={() => {
              notify('Developer account activated! Welcome to MARUF Developer Console.', 'success');
              setActiveTab('listings');
            }}
          />
        )}
      </div>
    );
  }

  // Derived 6 KPI metrics
  const totalSubmittedCount = myApps.length;
  const publishedCount = myApps.filter((a) => a.status === 'published').length;
  const pendingCount = myApps.filter(
    (a) => a.status === 'pending_review' || a.status === 'changes_requested' || Boolean(a.pendingChanges),
  ).length;
  const rejectedCount = myApps.filter((a) => a.status === 'rejected').length;
  const activePromosCount = myCampaigns.filter(
    (c) => c.status === 'active' || c.status === 'approved',
  ).length;
  const totalPromoClicks = myCampaigns.reduce((sum, c) => sum + (c.clicks || 0), 0);

  const filteredApps = myApps.filter((a) => {
    if (appFilter === 'all') return true;
    return a.status === appFilter;
  });

  const publishedApps = myApps.filter((a) => a.status === 'published');
  const mySubmissionHistory = appSubmissions
    .filter((s) => user.role === 'admin' || s.developerId === user.uid)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  const resetSubmitForm = () => {
    setFormError(null);
    setName('');
    setPackageName('');
    setShortDescription('');
    setFullDescription('');
    setFileSizeLabel('');
    setChangelog('');
    setExternalUrl('');
    setPrivacyPolicyUrl('');
    setSha256('');
    setIconUrl('');
    setHeroImage('');
    setScreenshotDraft('');
    setScreenshotsList([]);
    setShotOrientations({});
    setAgeRating('');
    setSizeVerified(false);
    setTagsInput('');
    setPermissionsInput('');
  };

  const handleSubmitNew = async (saveAsDraft: boolean, e?: FormEvent) => {
    e?.preventDefault();
    if (savingNew) return;
    setSavingNew(true);
    setFormError(null);
    try {
      const result = await submitNewApp({
        name,
        packageName,
        appType,
        shortDescription,
        fullDescription,
        categorySlug,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        iconGlyph,
        iconUrl: iconUrl.trim() || undefined,
        heroImage: heroImage.trim() || undefined,
        versionName,
        versionCode: Number(versionCode) || 0,
        fileSizeLabel: fileSizeLabel || 'Varies',
        sizeVerified,
        ageRating: ageRating.trim() || undefined,
        minAndroid,
        changelog,
        sha256,
        externalUrl,
        privacyPolicyUrl: privacyPolicyUrl.trim() || undefined,
        permissionsSummary: permissionsInput
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
        screenshots: screenshotsList,
        saveAsDraft,
      });

      if (!result.ok) {
        const errMsg = result.error || 'Could not save app listing.';
        setFormError(errMsg);
        notify(errMsg, 'error');
        return;
      }

      resetSubmitForm();
      setActiveTab('listings');
      notify(
        saveAsDraft
          ? `${result.app?.name} saved as draft.`
          : user.role === 'admin'
            ? `${result.app?.name} published directly.`
            : `${result.app?.name} submitted for admin approval.`,
        'success',
      );
    } finally {
      setSavingNew(false);
    }
  };

  const openUpdateModal = (app: AppListing) => {
    setUpdatingApp(app);
    setUpdUrl(app.pendingChanges?.externalDownloadUrl || app.externalDownload.url);
    setUpdPrivacyUrl(app.pendingChanges?.privacyPolicyUrl || app.privacyPolicyUrl || '');
    setUpdIconUrl(app.pendingChanges?.iconUrl || app.iconUrl || '');
    setUpdHeroImage(app.pendingChanges?.heroImage || app.heroImage || '');
    setUpdScreensRaw(
      (app.pendingChanges?.screenshots || app.screenshots || []).join('\n'),
    );
    setUpdVersionName(app.pendingChanges?.versionName || app.currentVersion.versionName);
    setUpdVersionCode(String(app.pendingChanges?.versionCode || app.currentVersion.versionCode + 1));
    setUpdSize(app.pendingChanges?.fileSizeLabel || app.currentVersion.fileSizeLabel);
    setUpdChangelog(app.pendingChanges?.changelog || '');
    setUpdSha(app.pendingChanges?.sha256 || app.currentVersion.sha256 || '');
    setSavingUpdate(false);
    setUpdError(null);
  };

  const handleUpdateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!updatingApp || savingUpdate) return;
    setSavingUpdate(true);
    setUpdError(null);
    try {
      const updScreenshots = updScreensRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await proposeAppUpdate({
        appId: updatingApp.id,
        externalUrl: updUrl,
        privacyPolicyUrl: updPrivacyUrl.trim() || undefined,
        iconUrl: updIconUrl.trim() || undefined,
        heroImage: updHeroImage.trim() || undefined,
        screenshots: updScreenshots.length > 0 ? updScreenshots : undefined,
        versionName: updVersionName,
        versionCode: Number(updVersionCode) || 0,
        fileSizeLabel: updSize,
        changelog: updChangelog,
        sha256: updSha,
      });
      if (!res.ok) {
        const errMsg = res.error || 'Could not queue update.';
        setUpdError(errMsg);
        notify(errMsg, 'error');
        return;
      }
      notify(`Proposed update for ${updatingApp.name} submitted for admin review.`, 'success');
      setUpdatingApp(null);
    } finally {
      setSavingUpdate(false);
    }
  };

  const devStudioTitle =
    myDeveloperProfile?.displayName || user.developerProfile?.studioName || user.displayName;

  const navTabs: Array<{ id: DevTab; label: string; icon: typeof LayoutGrid; badge?: number }> = [
    { id: 'profile', label: 'My Developer Profile', icon: UserIcon },
    { id: 'listings', label: 'My Applications', icon: LayoutGrid, badge: myApps.length },
    { id: 'submit', label: 'Submit New App', icon: Plus },
    { id: 'updates', label: 'App Updates', icon: ArrowUpCircle, badge: publishedApps.length },
    { id: 'promotions', label: 'Promotion Center', icon: Megaphone },
    { id: 'payment_history', label: 'Payment History', icon: CreditCard },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: notifications.length },
    { id: 'settings', label: 'Account Settings', icon: Settings },
  ];

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10 pb-14 space-y-7 page-enter">
      {/* Studio Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl p-[2px] bg-gradient-to-b from-[#FFF2BF] via-[#E0AD3E] to-[#8C5E0A] shrink-0">
            <div className="w-full h-full rounded-[14px] overflow-hidden bg-[#121216] flex items-center justify-center">
              {myDeveloperProfile?.profilePictureUrl ? (
                <SmartMediaImage
                  src={myDeveloperProfile.profilePictureUrl}
                  alt={devStudioTitle}
                  fallbackLabel={devStudioTitle}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-sm font-bold text-[#F4CF6A]">
                  {devStudioTitle.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#F4CF6A] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="truncate">{devStudioTitle}</span>
              {myDeveloperProfile?.developerType && (
                <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] text-[#A8A8B3] capitalize">
                  {myDeveloperProfile.developerType}
                </span>
              )}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F7F7FA] truncate">
              Developer Console
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('promotions')}
            className="gold-outline-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Promote App</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submit')}
            className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Submit New App</span>
          </button>
        </div>
      </div>

      {myDeveloperProfile?.submissionRestricted && user.role !== 'admin' && (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-400/35 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          <div>
            <p className="font-semibold text-amber-300">App Submission Access Restricted</p>
            <p className="mt-0.5">
              {myDeveloperProfile.restrictionReason ||
                'Administrators have temporarily paused new app submissions on your developer account.'}
            </p>
          </div>
        </div>
      )}

      {/* 6 Developer KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <DevKpiCard label="Total Submitted" value={String(totalSubmittedCount)} icon={LayoutGrid} />
        <DevKpiCard label="Published Apps" value={String(publishedCount)} icon={CheckCircle2} gold />
        <DevKpiCard label="Pending Apps" value={String(pendingCount)} icon={Clock} />
        <DevKpiCard label="Rejected Apps" value={String(rejectedCount)} icon={XCircle} />
        <DevKpiCard label="Active Promos" value={String(activePromosCount)} icon={Megaphone} gold />
        <DevKpiCard label="Promo Clicks" value={formatCount(totalPromoClicks)} icon={MousePointerClick} />
      </div>

      {/* 8-Section Navigation Bar */}
      <nav
        aria-label="Developer sections"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-white/[0.08]"
      >
        {navTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all mb-2 ${
                active
                  ? 'maruf-active-tab text-[#F4CF6A]'
                  : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-[#F4CF6A] tabular-nums">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* SECTION 1: MY DEVELOPER PROFILE */}
      {activeTab === 'profile' && (
        <section className="space-y-6">
          {myDeveloperProfile && (
            <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#A8A8B3]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  {myDeveloperProfile.developerType === 'organization' ? (
                    <Building2 className="w-3.5 h-3.5 text-[#F4CF6A]" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-[#F4CF6A]" />
                  )}
                  <span className="capitalize">{myDeveloperProfile.developerType} Account</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F4CF6A]" />
                  <span>{myDeveloperProfile.country}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#F4CF6A]" />
                  <span>{myDeveloperProfile.email}</span>
                </span>
                {toSafeHref(myDeveloperProfile.websiteUrl) && (
                  <a
                    href={toSafeHref(myDeveloperProfile.websiteUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#F4CF6A] hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Website</span>
                  </a>
                )}
              </div>
              <span>Last updated {formatDate(myDeveloperProfile.updatedAt)}</span>
            </div>
          )}

          <DeveloperOnboardingForm
            mode={myDeveloperProfile ? 'edit' : 'register'}
            initialProfile={myDeveloperProfile}
            defaultEmail={user.email}
            defaultName={user.displayName}
            onSubmitProfile={myDeveloperProfile ? updateDeveloperProfile : registerDeveloperProfile}
            onSuccess={() => notify('Developer profile updated.', 'success')}
          />
        </section>
      )}

      {/* SECTION 2: MY APPLICATIONS */}
      {activeTab === 'listings' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${myApps.length})` },
                  { id: 'published', label: `Published (${publishedCount})` },
                  { id: 'pending_review', label: 'Pending Review' },
                  { id: 'changes_requested', label: 'Changes Requested' },
                  { id: 'draft', label: 'Drafts' },
                  { id: 'rejected', label: `Rejected (${rejectedCount})` },
                  { id: 'suspended', label: 'Suspended' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAppFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    appFilter === f.id
                      ? 'maruf-active-tab text-[#F4CF6A]'
                      : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-3xl overflow-x-auto">
            {filteredApps.length > 0 ? (
              <table className="w-full text-left text-sm min-w-[780px]">
                <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                  <tr>
                    <th className="py-3.5 px-5 font-medium">App</th>
                    <th className="py-3.5 px-4 font-medium">Source Host</th>
                    <th className="py-3.5 px-4 font-medium">Version</th>
                    <th className="py-3.5 px-4 font-medium">Status & Feedback</th>
                    <th className="py-3.5 px-4 font-medium text-right">Clicks</th>
                    <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredApps.map((app) => {
                    const editable = [
                      'draft',
                      'pending_review',
                      'changes_requested',
                      'rejected',
                      'published',
                      'archived',
                      'suspended',
                    ].includes(app.status);
                    const feedback = app.rejectionReason || app.adminNote;
                    return (
                      <tr key={app.id} className="hover:bg-white/[0.02] align-top">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <AppIconTile
                              glyph={app.iconGlyph}
                              iconUrl={app.iconUrl}
                              name={app.name}
                              size="sm"
                              goldAccent={app.featured}
                            />
                            <div className="min-w-0">
                              <Link
                                to={`/apps/${app.slug}`}
                                className="font-semibold text-[#F7F7FA] hover:text-[#F4CF6A] block truncate"
                              >
                                {app.name}
                              </Link>
                              <span className="font-mono text-[11px] text-[#74747F] block truncate">
                                {app.packageName}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#A1A1AA]">
                          {app.externalDownload.hostDomain}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-[#F7F7FA] tabular-nums">
                          v{app.currentVersion.versionName}
                          {app.pendingChanges && (
                            <span className="block text-[11px] text-[#F4CF6A]">
                              → v{app.pendingChanges.versionName} pending
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span
                            className={`font-semibold capitalize ${
                              app.status === 'published'
                                ? 'text-emerald-300'
                                : app.status === 'pending_review'
                                  ? 'text-[#F4CF6A]'
                                  : app.status === 'changes_requested'
                                    ? 'text-amber-300'
                                    : app.status === 'rejected' || app.status === 'suspended'
                                      ? 'text-rose-300'
                                      : 'text-[#A8A8B3]'
                            }`}
                          >
                            {app.status.replace('_', ' ')}
                          </span>
                          {feedback && (
                            <p
                              className="text-[11px] text-rose-300/85 max-w-[230px] mt-1 leading-snug"
                              title={feedback}
                            >
                              {feedback}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs text-[#F7F7FA] tabular-nums">
                          {formatCount(app.clickCount)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3 text-xs">
                            {editable && (
                              <button
                                type="button"
                                onClick={() => setResubmitTarget(app)}
                                className="inline-flex items-center gap-1 text-[#F4CF6A] hover:text-white font-semibold transition-colors"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>
                                  {app.status === 'rejected' || app.status === 'changes_requested'
                                    ? 'Edit & Resubmit'
                                    : 'Edit'}
                                </span>
                              </button>
                            )}
                            {app.status === 'published' && (
                              <button
                                type="button"
                                onClick={() => openUpdateModal(app)}
                                className="inline-flex items-center gap-1 text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5" />
                                <span>Quick Update</span>
                              </button>
                            )}
                            <Link
                              to={`/apps/${app.slug}`}
                              aria-label={`View ${app.name}`}
                              className="text-[#A1A1AA] hover:text-white transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="p-12 text-center space-y-4">
                <p className="text-sm text-[#A1A1AA]">
                  No applications match this filter yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('submit')}
                  className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Submit your first app
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECTION 3: SUBMIT NEW APP */}
      {activeTab === 'submit' && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-[#F7F7FA]">Submit New App Listing</h2>
          <p className="text-xs text-[#A8A8B3] mt-1 mb-6">
            Save as a Draft or submit directly into Admin review. Published apps never go live without Administrator approval.
          </p>

          <form onSubmit={(e) => handleSubmitNew(false, e)} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="sub-name" className="block text-xs font-medium text-[#A8A8B3]">
                App name *
              </label>
              <input
                id="sub-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Helio Weather"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-pkg" className="block text-xs font-medium text-[#A8A8B3]">
                Android package name *
              </label>
              <input
                id="sub-pkg"
                type="text"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="com.studio.helioweather"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-type" className="block text-xs font-medium text-[#A8A8B3]">
                Listing type
              </label>
              <select
                id="sub-type"
                value={appType}
                onChange={(e) => setAppType(e.target.value as 'app' | 'game')}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                <option value="app" className="bg-[#121216]">App</option>
                <option value="game" className="bg-[#121216]">Game</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-cat" className="block text-xs font-medium text-[#A8A8B3]">
                Category
              </label>
              <select
                id="sub-cat"
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug} className="bg-[#121216]">
                    {c.group === 'game' ? 'Game · ' : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-glyph" className="block text-xs font-medium text-[#A8A8B3]">
                Fallback icon glyph
              </label>
              <select
                id="sub-glyph"
                value={iconGlyph}
                onChange={(e) => setIconGlyph(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm capitalize"
              >
                {ICON_GLYPH_OPTIONS.map((g) => (
                  <option key={g} value={g} className="bg-[#121216] capitalize">
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-age" className="block text-xs font-medium text-[#A8A8B3]">
                Age rating (optional)
              </label>
              <input
                id="sub-age"
                type="text"
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                placeholder="e.g. 3+, 7+, 12+"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="md:col-span-2 pt-2">
              <div className="liquid-divider" />
              <h3 className="text-sm font-semibold text-[#F4CF6A] mt-4">
                Brand & Visual Assets (Live Preview)
              </h3>
              <p className="text-xs text-[#74747F] mt-0.5">
                Use direct HTTPS image links. Portrait and landscape screenshots adapt automatically.
              </p>
            </div>

            <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
              <AppIconTile
                glyph={iconGlyph}
                iconUrl={iconUrl.trim() || undefined}
                name={name || 'App preview'}
                size="xl"
                goldAccent
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <label htmlFor="sub-icon-url" className="block text-xs font-medium text-[#A8A8B3]">
                  App Icon HTTPS URL (recommended 512×512 PNG/WebP)
                </label>
                <input
                  id="sub-icon-url"
                  type="url"
                  value={iconUrl}
                  onChange={(e) => setIconUrl(e.target.value)}
                  placeholder="https://cdn.example.com/logo.png"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <label htmlFor="sub-hero-url" className="block text-xs font-medium text-[#A8A8B3]">
                App Banner / Featured Image HTTPS URL (recommended 16:9)
              </label>
              <input
                id="sub-hero-url"
                type="url"
                value={heroImage}
                onChange={(e) => setHeroImage(e.target.value)}
                placeholder="https://cdn.example.com/feature-banner.jpg"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
              <div className="relative aspect-[16/9] max-w-xl rounded-2xl overflow-hidden border border-white/12 bg-[#141418]">
                <SmartMediaImage
                  src={heroImage.trim() || screenshotsList[0] || undefined}
                  alt="Feature graphic preview"
                  fallbackLabel={name || 'Your App Name'}
                  fallbackSubLabel="Live 16:9 store banner preview"
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
                />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center gap-3">
                  <AppIconTile
                    glyph={iconGlyph}
                    iconUrl={iconUrl.trim() || undefined}
                    name={name || 'Preview'}
                    size="sm"
                    goldAccent
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">
                      {name || 'Your App Name'}
                    </p>
                    <p className="text-[11px] text-white/75 truncate">
                      {devStudioTitle} · {getCategoryMeta(categorySlug).name} ·{' '}
                      <span className="inline-flex items-center gap-0.5">
                        New <Star className="w-2.5 h-2.5 inline text-[#F4CF6A] fill-[#F4CF6A]" />
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sub-screens" className="block text-xs font-medium text-[#A8A8B3]">
                  App screenshots (HTTPS URLs, up to 8)
                </label>
                <span className="text-[11px] text-[#74747F] tabular-nums">
                  {screenshotsList.length} / 8
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  id="sub-screens"
                  type="text"
                  value={screenshotDraft}
                  onChange={(e) => setScreenshotDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const incoming = screenshotDraft
                        .split(/[\n,]/)
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (incoming.length === 0) return;
                      setScreenshotsList((prev) =>
                        Array.from(new Set([...prev, ...incoming])).slice(0, 8),
                      );
                      setScreenshotDraft('');
                    }
                  }}
                  placeholder="Paste screenshot URL(s) — https://cdn.example.com/screen1.jpg"
                  className="glass-input flex-1 rounded-xl px-3.5 py-2.5 text-sm font-mono"
                />
                <button
                  type="button"
                  disabled={screenshotsList.length >= 8 || !screenshotDraft.trim()}
                  onClick={() => {
                    const incoming = screenshotDraft
                      .split(/[\n,]/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    if (incoming.length === 0) return;
                    setScreenshotsList((prev) =>
                      Array.from(new Set([...prev, ...incoming])).slice(0, 8),
                    );
                    setScreenshotDraft('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-[#F4CF6A] hover:border-[#F4CF6A]/50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {screenshotsList.length > 0 && (
                <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pt-1 pb-1">
                  {screenshotsList.map((url, idx) => {
                    const orient = shotOrientations[url] || 'landscape';
                    const dims =
                      orient === 'portrait'
                        ? 'w-[104px] aspect-[9/17]'
                        : orient === 'square'
                          ? 'w-[130px] aspect-square'
                          : 'w-[200px] aspect-[16/9]';
                    return (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative shrink-0 ${dims} rounded-xl overflow-hidden border border-white/12 bg-[#141418]`}
                      >
                        <SmartMediaImage
                          src={url}
                          alt={`Screenshot ${idx + 1} preview`}
                          fallbackLabel="Failed URL"
                          onAspectDetected={(o) =>
                            setShotOrientations((prev) => (prev[url] === o ? prev : { ...prev, [url]: o }))
                          }
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white/90 capitalize">
                          {orient}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove screenshot ${idx + 1}`}
                          onClick={() =>
                            setScreenshotsList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white hover:bg-rose-600 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sub-short" className="block text-xs font-medium text-[#A8A8B3]">
                Short description (max 120 chars) *
              </label>
              <input
                id="sub-short"
                type="text"
                maxLength={120}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="One-sentence summary shown on store cards..."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sub-full" className="block text-xs font-medium text-[#A8A8B3]">
                Full app description
              </label>
              <textarea
                id="sub-full"
                rows={4}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                placeholder="Explain key features, privacy stance, and release details..."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
              />
            </div>

            <div className="md:col-span-2 pt-2">
              <div className="liquid-divider" />
              <h3 className="text-sm font-semibold text-[#F4CF6A] mt-4">
                External APK Download Source & Privacy Policy
              </h3>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sub-url" className="block text-xs font-medium text-[#A8A8B3]">
                Download URL *
              </label>
              <input
                id="sub-url"
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://example.com/app.apk or supported HTTPS link"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
              <p className="text-[11px] text-[#74747F]">
                Supports direct HTTPS APK URLs, GitHub Releases, MediaFire, Telegram, Google Drive, Dropbox, and MEGA. Query parameters and tokens are preserved automatically.
              </p>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sub-privacy-url" className="block text-xs font-medium text-[#A8A8B3]">
                Privacy Policy URL (optional HTTPS)
              </label>
              <input
                id="sub-privacy-url"
                type="url"
                value={privacyPolicyUrl}
                onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
                placeholder="https://yourstudio.example/privacy-policy"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-ver-name" className="block text-xs font-medium text-[#A8A8B3]">
                Version name *
              </label>
              <input
                id="sub-ver-name"
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-ver-code" className="block text-xs font-medium text-[#A8A8B3]">
                Version code (integer) *
              </label>
              <input
                id="sub-ver-code"
                type="number"
                min={1}
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-size" className="block text-xs font-medium text-[#A8A8B3]">
                App size (if verified)
              </label>
              <input
                id="sub-size"
                type="text"
                value={fileSizeLabel}
                onChange={(e) => setFileSizeLabel(e.target.value)}
                placeholder="e.g. 24 MB"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-android" className="block text-xs font-medium text-[#A8A8B3]">
                Minimum Android version
              </label>
              <input
                id="sub-android"
                type="text"
                value={minAndroid}
                onChange={(e) => setMinAndroid(e.target.value)}
                placeholder="Android 9+"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <label className="md:col-span-2 inline-flex items-center gap-2 text-xs text-[#A8A8B3] cursor-pointer">
              <input
                type="checkbox"
                checked={sizeVerified}
                onChange={(e) => setSizeVerified(e.target.checked)}
                className="w-4 h-4 accent-[#C9A962]"
              />
              <span>I have verified the APK file size entered above</span>
            </label>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sub-sha" className="block text-xs font-medium text-[#A8A8B3]">
                Publisher SHA-256 checksum (optional, 64 hex chars)
              </label>
              <input
                id="sub-sha"
                type="text"
                value={sha256}
                onChange={(e) => setSha256(e.target.value)}
                placeholder="Optional checksum published on your release page"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-tags" className="block text-xs font-medium text-[#A8A8B3]">
                Tags (comma-separated)
              </label>
              <input
                id="sub-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="offline, minimal, weather"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-perms" className="block text-xs font-medium text-[#A8A8B3]">
                Key permissions (comma-separated)
              </label>
              <input
                id="sub-perms"
                type="text"
                value={permissionsInput}
                onChange={(e) => setPermissionsInput(e.target.value)}
                placeholder="Internet, Approximate location"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="sub-changelog" className="block text-xs font-medium text-[#A8A8B3]">
                What&apos;s New
              </label>
              <textarea
                id="sub-changelog"
                rows={2}
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="What's new in this release..."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-400 md:col-span-2">
                {formError}
              </p>
            )}

            <div className="md:col-span-2 flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('listings')}
                className="px-4 py-2.5 text-xs font-medium text-[#A8A8B3] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingNew}
                onClick={() => void handleSubmitNew(true)}
                className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-[#F7F7FA] hover:border-white/35 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingNew ? 'Saving...' : 'Save Draft'}</span>
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="gold-button px-6 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {savingNew
                    ? 'Saving...'
                    : user.role === 'admin'
                      ? 'Publish Listing'
                      : 'Submit for Review'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* SECTION 4: APP UPDATES */}
      {activeTab === 'updates' && (
        <section className="space-y-4">
          <div className="glass-panel rounded-3xl p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[#F7F7FA]">App Version & Media Updates</h2>
            <p className="text-xs text-[#A8A8B3] mt-1">
              Propose new versions, updated external download links, screenshots, or privacy policies for your published apps. Live listings remain active while updates await Admin review.
            </p>
          </div>

          {publishedApps.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {publishedApps.map((app) => (
                <div key={app.id} className="glass-panel rounded-3xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AppIconTile
                        glyph={app.iconGlyph}
                        iconUrl={app.iconUrl}
                        name={app.name}
                        size="md"
                        goldAccent
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F7F7FA] truncate">{app.name}</p>
                        <p className="font-mono text-[11px] text-[#74747F] truncate">
                          Live v{app.currentVersion.versionName} (#{app.currentVersion.versionCode})
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openUpdateModal(app)}
                      className="gold-outline-button px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span>{app.pendingChanges ? 'Edit Pending Update' : 'Update App'}</span>
                    </button>
                  </div>

                  {app.pendingChanges ? (
                    <div className="glass-subtle rounded-2xl p-3.5 text-xs space-y-1">
                      <p className="font-semibold text-[#F4CF6A]">
                        Pending Update: v{app.pendingChanges.versionName} (#{app.pendingChanges.versionCode})
                      </p>
                      <p className="text-[#A8A8B3] truncate font-mono">
                        {app.pendingChanges.externalDownloadUrl}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#A8A8B3] truncate font-mono">
                      Source: {app.externalDownload.url}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-10 text-center text-sm text-[#A8A8B3]">
              You do not have any published applications yet. Once an app is approved and published, you can ship updates here.
            </div>
          )}
        </section>
      )}

      {/* SECTION 5: PROMOTION CENTER */}
      {activeTab === 'promotions' && (
        <DeveloperPromotionCenter myApps={myApps} initialSubTab="campaigns" />
      )}

      {/* SECTION 6: PROMOTION PAYMENT HISTORY */}
      {activeTab === 'payment_history' && (
        <DeveloperPromotionCenter myApps={myApps} initialSubTab="payments" />
      )}

      {/* SECTION 7: NOTIFICATIONS & SUBMISSION LOGS */}
      {activeTab === 'notifications' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#F4CF6A]" />
              <span>Platform Announcements ({notifications.length})</span>
            </h2>
            {notifications.length > 0 ? (
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div key={n.id} className="glass-subtle rounded-2xl p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-semibold text-[#F7F7FA]">{n.title}</p>
                      <span className="text-[11px] text-[#74747F]">{formatRelativeDate(n.createdAt)}</span>
                    </div>
                    <p className="text-xs text-[#A8A8B3]">{n.body}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#A8A8B3]">No platform announcements right now.</p>
            )}
          </div>

          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#F4CF6A]" />
              <span>Recent App Submission Activity ({mySubmissionHistory.length})</span>
            </h2>
            {mySubmissionHistory.length > 0 ? (
              <div className="space-y-2.5">
                {mySubmissionHistory.slice(0, 12).map((sub) => (
                  <div key={sub.id} className="glass-subtle rounded-2xl p-3.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F7F7FA]">
                        {sub.appName} v{sub.versionName} ({sub.submissionType})
                      </span>
                      <span className="text-[#F4CF6A] capitalize font-semibold">
                        {sub.status.replace('_', ' ')}
                      </span>
                    </div>
                    {sub.adminNote && <p className="text-rose-300">{sub.adminNote}</p>}
                    <p className="text-[11px] text-[#74747F]">{formatDate(sub.submittedAt)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#A8A8B3]">No submission records logged yet.</p>
            )}
          </div>
        </section>
      )}

      {/* SECTION 8: ACCOUNT SETTINGS */}
      {activeTab === 'settings' && (
        <section className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-[#F7F7FA]">Developer Account Settings</h2>
            <p className="text-xs text-[#A8A8B3] mt-0.5">
              Review verification status, submission eligibility, and account policies.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="glass-subtle rounded-2xl p-4 space-y-1.5">
              <p className="text-[#A8A8B3]">Developer Status</p>
              <p className="text-sm font-semibold text-emerald-300 capitalize">
                {myDeveloperProfile?.status || user.developerStatus}
              </p>
            </div>
            <div className="glass-subtle rounded-2xl p-4 space-y-1.5">
              <p className="text-[#A8A8B3]">App Submission Eligibility</p>
              <p
                className={`text-sm font-semibold ${
                  myDeveloperProfile?.submissionRestricted ? 'text-amber-300' : 'text-[#F4CF6A]'
                }`}
              >
                {myDeveloperProfile?.submissionRestricted ? 'Restricted by Admin' : 'Eligible to Submit'}
              </p>
            </div>
          </div>

          <div className="glass-subtle rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#F7F7FA]">Email Verification</p>
              <p className="text-xs text-[#A8A8B3] mt-0.5">
                {user.emailVerified
                  ? `Verified (${user.email})`
                  : `Verify ${user.email} to confirm ownership of your developer notifications.`}
              </p>
            </div>
            {user.emailVerified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-xs font-semibold text-emerald-300 self-start sm:self-auto">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verified</span>
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  disabled={sendingVerify}
                  onClick={async () => {
                    setSendingVerify(true);
                    try {
                      const res = await resendVerificationEmail();
                      if (res.ok) notify('Verification email sent. Check your inbox.', 'success');
                      else notify(res.error || 'Could not send email.', 'error');
                    } finally {
                      setSendingVerify(false);
                    }
                  }}
                  className="gold-button px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  {sendingVerify ? 'Sending...' : 'Resend Verification Email'}
                </button>
                <button
                  type="button"
                  disabled={refreshingVerify}
                  onClick={async () => {
                    setRefreshingVerify(true);
                    try {
                      const res = await refreshEmailVerification();
                      if (!res.ok) {
                        notify(res.error || 'Could not check status.', 'error');
                      } else if (res.verified) {
                        notify('Email verified!', 'success');
                      } else {
                        notify('Email still pending verification.', 'info');
                      }
                    } finally {
                      setRefreshingVerify(false);
                    }
                  }}
                  className="gold-outline-button px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingVerify ? 'animate-spin' : ''}`} />
                  <span>{refreshingVerify ? 'Checking...' : 'Refresh Status'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08] text-xs">
            <span className="text-[#A8A8B3]">
              Need help with review guidelines or external source requirements?
            </span>
            <Link to="/policy" className="text-[#F4CF6A] font-semibold hover:underline">
              Read Distribution Guidelines & Policies →
            </Link>
          </div>
        </section>
      )}

      {/* Edit & Resubmit App Modal (Supports All Statuses) */}
      <DeveloperAppEditorModal
        app={resubmitTarget}
        isAdmin={user.role === 'admin'}
        onClose={() => setResubmitTarget(null)}
        onSave={editOrResubmitAppDev}
        onSuccess={(msg) => notify(msg, 'success')}
      />

      {/* Propose Published App Update Modal */}
      {updatingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="update-modal-title"
        >
          <div className="glass-panel rounded-2xl w-full max-w-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="update-modal-title" className="text-lg font-semibold text-[#F7F7FA]">
                  Update App · {updatingApp.name}
                </h2>
                <p className="text-xs text-[#A8A8B3] mt-0.5">
                  Proposed updates enter admin review while the live listing remains published. Last updated {formatDate(updatingApp.updatedAt)}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpdatingApp(null)}
                aria-label="Close update dialog"
                className="text-[#74747F] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="upd-url" className="block text-xs font-medium text-[#A8A8B3]">
                  Download URL *
                </label>
                <input
                  id="upd-url"
                  type="url"
                  required
                  value={updUrl}
                  onChange={(e) => setUpdUrl(e.target.value)}
                  placeholder="https://example.com/app.apk or supported HTTPS link"
                  className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upd-privacy" className="block text-xs font-medium text-[#A8A8B3]">
                  Privacy Policy URL (optional HTTPS)
                </label>
                <input
                  id="upd-privacy"
                  type="url"
                  value={updPrivacyUrl}
                  onChange={(e) => setUpdPrivacyUrl(e.target.value)}
                  placeholder="https://yourstudio.example/privacy"
                  className="glass-input w-full rounded-lg px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="upd-vname" className="block text-xs font-medium text-[#A8A8B3]">
                    Version name *
                  </label>
                  <input
                    id="upd-vname"
                    type="text"
                    required
                    value={updVersionName}
                    onChange={(e) => setUpdVersionName(e.target.value)}
                    className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="upd-vcode" className="block text-xs font-medium text-[#A8A8B3]">
                    Version code *
                  </label>
                  <input
                    id="upd-vcode"
                    type="number"
                    required
                    value={updVersionCode}
                    onChange={(e) => setUpdVersionCode(e.target.value)}
                    className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upd-size" className="block text-xs font-medium text-[#A8A8B3]">
                  Size label
                </label>
                <input
                  id="upd-size"
                  type="text"
                  value={updSize}
                  onChange={(e) => setUpdSize(e.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="upd-icon" className="block text-xs font-medium text-[#A8A8B3]">
                    Updated App Icon URL (optional)
                  </label>
                  <input
                    id="upd-icon"
                    type="url"
                    value={updIconUrl}
                    onChange={(e) => setUpdIconUrl(e.target.value)}
                    className="glass-input w-full rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="upd-hero" className="block text-xs font-medium text-[#A8A8B3]">
                    Updated Feature Banner URL (optional)
                  </label>
                  <input
                    id="upd-hero"
                    type="url"
                    value={updHeroImage}
                    onChange={(e) => setUpdHeroImage(e.target.value)}
                    className="glass-input w-full rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upd-screens" className="block text-xs font-medium text-[#A8A8B3]">
                  Updated Screenshot URLs (optional, one per line or comma-separated)
                </label>
                <textarea
                  id="upd-screens"
                  rows={2}
                  value={updScreensRaw}
                  onChange={(e) => setUpdScreensRaw(e.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2 text-xs font-mono resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upd-sha" className="block text-xs font-medium text-[#A8A8B3]">
                  SHA-256 checksum (optional)
                </label>
                <input
                  id="upd-sha"
                  type="text"
                  value={updSha}
                  onChange={(e) => setUpdSha(e.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="upd-log" className="block text-xs font-medium text-[#A8A8B3]">
                  What&apos;s New / Changelog
                </label>
                <textarea
                  id="upd-log"
                  rows={2}
                  value={updChangelog}
                  onChange={(e) => setUpdChangelog(e.target.value)}
                  className="glass-input w-full rounded-lg px-3 py-2 text-sm resize-none"
                />
              </div>

              {updError && <p className="text-xs text-rose-400">{updError}</p>}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setUpdatingApp(null)}
                  className="px-4 py-2 text-xs text-[#A8A8B3] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUpdate}
                  className="gold-button px-5 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {savingUpdate ? 'Saving...' : 'Submit Update for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function DevKpiCard({
  label,
  value,
  icon: Icon,
  gold = false,
}: {
  label: string;
  value: string;
  icon: typeof LayoutGrid;
  gold?: boolean;
}) {
  return (
    <div className={`${gold ? 'gold-rimmed-panel' : 'glass-panel'} rounded-2xl p-4 space-y-1`}>
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A8A8B3]">
        <span className="truncate">{label}</span>
        <Icon className={`w-3.5 h-3.5 shrink-0 ${gold ? 'text-[#F4CF6A]' : 'text-[#A8A8B3]'}`} />
      </div>
      <p className={`text-2xl font-bold tabular-nums ${gold ? 'text-[#F4CF6A]' : 'text-[#F7F7FA]'}`}>
        {value}
      </p>
    </div>
  );
}
