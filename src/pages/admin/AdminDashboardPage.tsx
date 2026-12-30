import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Search,
  Menu,
  Users,
  Code2,
  LayoutGrid,
  MousePointerClick,
  PlusCircle,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  Star,
  Flame,
  Eye,
  EyeOff,
  Ban,
  Trash2,
  Edit3,
  Shield,
  ExternalLink,
  RefreshCw,
  Database,
  Sun,
  Moon,
  Wrench,
  LogOut,
  ArrowRight,
  Calendar,
  MessageSquareText,
  Activity,
  ShieldOff,
  RotateCcw,
  FileText,
  Globe,
  MapPin,
  Phone,
  Building2,
  UserCheck,
  X,
  Archive,
  Sparkles,
} from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import { usePromotions } from '../../contexts/PromotionContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { firestoreRepo } from '../../services/storeRepository';
import type { AppListing } from '../../types/app';
import {
  isFirebaseConfigured,
  firebaseProjectId,
  firestoreDatabaseId,
} from '../../config/firebase';
import { formatCount, formatDate, formatRelativeDate } from '../../utils/catalog';
import { toSafeHref } from '../../utils/urlValidator';
import {
  buildRecentActivities,
  computeCategoryMetrics,
} from '../../utils/adminAnalytics';
import { AppIconTile } from '../../components/apps/AppIconTile';
import { SmartMediaImage } from '../../components/apps/SmartMediaImage';
import { AdminSidebar, type AdminSectionId } from '../../components/admin/AdminSidebar';
import { DownloadStatsChart } from '../../components/admin/DownloadStatsChart';
import { QuickAddAppModal } from '../../components/admin/QuickAddAppModal';
import { AdminPromotionManagement } from '../../components/promotions/AdminPromotionManagement';
import { AdminPaymentMethodsPanel } from '../../components/admin/AdminPaymentMethodsPanel';
import { AdminFirebaseMonitorPanel } from '../../components/admin/AdminFirebaseMonitorPanel';
import { AdminSecurityPanel } from '../../components/admin/AdminSecurityPanel';
import { AdminPremiumManagerPanel } from '../../components/admin/AdminPremiumManagerPanel';
import { AdminSearchManagerPanel } from '../../components/admin/AdminSearchManagerPanel';

export function AdminDashboardPage() {
  const { user, authReady, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    loadingData,
    loadingAdminData,
    ensureAdminDataLoaded,
    users,
    developers,
    appSubmissions,
    apps,
    reviews,
    allDownloadLogs,
    developerApplications,
    reports,
    auditLogs,
    notifications,
    dataRequests,
    settings,
    refreshAll,
    loadAllReviewsAdmin,
    seedSampleCatalog,
    submitNewApp,
    updateAppAdmin,
    approveAppOrUpdate,
    requestAppChangesAdmin,
    rejectAppOrUpdate,
    setAppStatus,
    toggleFeaturedApp,
    setFeaturedRank,
    toggleTrendingApp,
    toggleVisibilityApp,
    archiveAppListing,
    restoreAppListing,
    deleteAppListing,
    updateAppSearchMetadataAdmin,
    reviewDeveloperApplication,
    setDeveloperStatus,
    suspendDeveloperAdmin,
    restoreDeveloperAdmin,
    toggleDeveloperRestrictionAdmin,
    setUserRole,
    deleteUserAdmin,
    deleteReviewAdmin,
    resolveReport,
    publishNotification,
    deleteNotification,
    updateSettings,
  } = useStore();
  const {
    loadingPromotions,
    ensureAdminPromotionsLoaded,
    refreshPromotions,
    campaigns: promoCampaigns,
    payments: promoPayments,
    paymentMethods,
  } = usePromotions();
  const { notify } = useToast();

  const [section, setSection] = useState<AdminSectionId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Quick Add / Edit App Modal state
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<AppListing | null>(null);
  const [testingTemp, setTestingTemp] = useState(false);

  // Sub-filters & inline drafts
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'developer' | 'user'>('all');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [devSearch, setDevSearch] = useState('');
  const [devStatusFilter, setDevStatusFilter] = useState<'all' | 'active' | 'suspended' | 'restricted'>('all');
  const [inspectedDevUid, setInspectedDevUid] = useState<string | null>(null);
  const [devReasonDraft, setDevReasonDraft] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | AppListing['status']>('all');
  const [confirmDeleteApp, setConfirmDeleteApp] = useState<AppListing | null>(null);
  const [deletingApp, setDeletingApp] = useState(false);
  const [categoryGroupFilter, setCategoryGroupFilter] = useState<'all' | 'game' | 'app'>('all');
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'investigating' | 'resolved' | 'dismissed'>('all');
  const [rejectDrafts, setRejectDrafts] = useState<Record<string, string>>({});
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});

  // Notifications composer state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifCat, setNotifCat] = useState<'announcement' | 'release' | 'security'>('announcement');
  const [notifLink, setNotifLink] = useState('');

  // Settings & Maintenance form state
  const [blockedInput, setBlockedInput] = useState(settings.blockedDomains.join(', '));
  const [bannerInput, setBannerInput] = useState(settings.announcementBanner);
  const [heroTitleInput, setHeroTitleInput] = useState(settings.heroTitle || '');
  const [heroSubtitleInput, setHeroSubtitleInput] = useState(settings.heroSubtitle || '');
  const [aboutIntroInput, setAboutIntroInput] = useState(settings.aboutIntro || '');
  const [aboutMissionInput, setAboutMissionInput] = useState(settings.aboutMission || '');
  const [supportEmailInput, setSupportEmailInput] = useState(settings.supportEmail || '');
  const [officialWebsiteInput, setOfficialWebsiteInput] = useState(settings.officialWebsite || '');
  const [defaultSortInput, setDefaultSortInput] = useState<'popular' | 'rating' | 'recent'>(
    settings.defaultSort || 'popular',
  );
  const [enableRecsInput, setEnableRecsInput] = useState(
    settings.enablePersonalizedRecommendations !== false,
  );
  const [defaultReleaseNotifsInput, setDefaultReleaseNotifsInput] = useState(
    settings.defaultReleaseNotifications !== false,
  );
  const [seeding, setSeeding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setBlockedInput(settings.blockedDomains.join(', '));
    setBannerInput(settings.announcementBanner);
    setHeroTitleInput(settings.heroTitle || '');
    setHeroSubtitleInput(settings.heroSubtitle || '');
    setAboutIntroInput(settings.aboutIntro || '');
    setAboutMissionInput(settings.aboutMission || '');
    setSupportEmailInput(settings.supportEmail || '');
    setOfficialWebsiteInput(settings.officialWebsite || '');
    setDefaultSortInput(settings.defaultSort || 'popular');
    setEnableRecsInput(settings.enablePersonalizedRecommendations !== false);
    setDefaultReleaseNotifsInput(settings.defaultReleaseNotifications !== false);
  }, [
    settings.blockedDomains,
    settings.announcementBanner,
    settings.heroTitle,
    settings.heroSubtitle,
    settings.aboutIntro,
    settings.aboutMission,
    settings.supportEmail,
    settings.officialWebsite,
    settings.defaultSort,
    settings.enablePersonalizedRecommendations,
    settings.defaultReleaseNotifications,
  ]);

  useEffect(() => {
    if (authReady && user?.role === 'admin') {
      void ensureAdminDataLoaded();
      void ensureAdminPromotionsLoaded();
    }
  }, [authReady, user?.role, ensureAdminDataLoaded, ensureAdminPromotionsLoaded]);

  useEffect(() => {
    if (section === 'reviews' && user?.role === 'admin') {
      void loadAllReviewsAdmin();
    }
  }, [section, user?.role, loadAllReviewsAdmin]);

  // Derived real metrics (never mocked)
  const queueApps = useMemo(
    () => apps.filter((a) => a.status === 'pending_review' || Boolean(a.pendingChanges)),
    [apps],
  );
  const pendingDevs = useMemo(
    () => developerApplications.filter((d) => d.status === 'pending'),
    [developerApplications],
  );
  const openReports = useMemo(
    () => reports.filter((r) => r.status === 'open' || r.status === 'investigating'),
    [reports],
  );
  const totalDevelopers = useMemo(() => {
    const uids = new Set<string>(developers.map((d) => d.uid));
    for (const u of users) {
      if (u.role === 'developer' || u.developerStatus === 'approved' || u.developerStatus === 'suspended') {
        uids.add(u.uid);
      }
    }
    return uids.size;
  }, [developers, users]);
  const developerDirectory = useMemo(() => {
    const byUid = new Map<string, typeof developers[number]>();
    for (const d of developers) {
      byUid.set(d.uid, d);
    }
    const uidSet = new Set<string>(developers.map((d) => d.uid));
    for (const u of users) {
      if (u.role === 'developer' || u.developerStatus === 'approved' || u.developerStatus === 'suspended') {
        uidSet.add(u.uid);
      }
    }
    return Array.from(uidSet)
      .map((uid) => {
        const rec = byUid.get(uid);
        const usr = users.find((u) => u.uid === uid);
        const devApps = apps.filter((a) => a.developerId === uid);
        const devClicks = devApps.reduce((s, a) => s + a.clickCount, 0);
        const devSubmissions = appSubmissions.filter((s) => s.developerId === uid);
        const devAppIds = new Set(devApps.map((a) => a.id));
        const devReports = reports.filter((r) => devAppIds.has(r.appId));
        const status: 'active' | 'suspended' =
          rec?.status === 'suspended' || usr?.developerStatus === 'suspended' ? 'suspended' : 'active';
        return {
          uid,
          displayName: rec?.displayName || usr?.developerProfile?.studioName || usr?.displayName || 'Developer',
          email: rec?.email || usr?.email || '',
          role: usr?.role || 'developer',
          profilePictureUrl: rec?.profilePictureUrl,
          bannerImageUrl: rec?.bannerImageUrl,
          shortBio: rec?.shortBio || usr?.developerProfile?.bio || '',
          fullDescription: rec?.fullDescription || usr?.developerProfile?.bio || '',
          websiteUrl: rec?.websiteUrl || usr?.developerProfile?.officialWebsite || '',
          socialLinks: rec?.socialLinks,
          developerType: rec?.developerType || 'individual',
          country: rec?.country || '—',
          contactInfo: rec?.contactInfo || rec?.email || usr?.email || '',
          status,
          submissionRestricted: Boolean(rec?.submissionRestricted),
          restrictionReason: rec?.restrictionReason,
          createdAt: rec?.createdAt || usr?.createdAt || new Date().toISOString(),
          devApps,
          devClicks,
          devSubmissions,
          devReports,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [appSubmissions, apps, developers, reports, users]);
  const publishedAppsCount = useMemo(
    () => apps.filter((a) => a.status === 'published').length,
    [apps],
  );
  const changesRequestedCount = useMemo(
    () => apps.filter((a) => a.status === 'changes_requested').length,
    [apps],
  );
  const draftAppsCount = useMemo(
    () => apps.filter((a) => a.status === 'draft').length,
    [apps],
  );
  const archivedAppsCount = useMemo(
    () => apps.filter((a) => a.status === 'archived' || a.softDeleted).length,
    [apps],
  );
  const totalClicks = useMemo(
    () => apps.reduce((sum, a) => sum + (a.clickCount || 0), 0),
    [apps],
  );
  const categoryMetrics = useMemo(() => computeCategoryMetrics(apps), [apps]);
  const recentActivities = useMemo(
    () =>
      buildRecentActivities(
        {
          auditLogs,
          apps,
          users,
          reports,
          downloadLogs: allDownloadLogs,
          reviews,
          developerApplications,
        },
        7,
      ),
    [auditLogs, apps, users, reports, allDownloadLogs, reviews, developerApplications],
  );

  // Security & loading gates
  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 text-sm text-[#A8A8B3]">
        Verifying session...
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-[520px] mx-auto px-4 sm:px-6 pt-20 text-center space-y-5">
        <p className="font-mono text-xs tracking-[0.18em] text-[#74747F]">404</p>
        <h1 className="text-3xl font-semibold text-[#F7F7FA]">Page Not Found</h1>
        <p className="text-sm text-[#A8A8B3]">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link to="/" className="gold-button inline-flex px-6 py-3 rounded-full text-sm font-semibold">
          Back to Home
        </Link>
      </div>
    );
  }

  const q = globalSearch.trim().toLowerCase();

  const filteredUsers = users.filter((u) => {
    const roleMatch = userRoleFilter === 'all' || u.role === userRoleFilter;
    const textMatch =
      !q ||
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q);
    return roleMatch && textMatch;
  });

  const filteredApps = apps.filter((a) => {
    const statusMatch =
      appStatusFilter === 'all'
        ? a.status !== 'archived' && !a.softDeleted
        : appStatusFilter === 'archived'
          ? a.status === 'archived' || Boolean(a.softDeleted)
          : a.status === appStatusFilter;
    const textMatch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.developerName.toLowerCase().includes(q) ||
      a.packageName.toLowerCase().includes(q) ||
      a.categorySlug.toLowerCase().includes(q);
    return statusMatch && textMatch;
  });

  const filteredReviews = reviews.filter((r) => {
    if (!q) return true;
    const appName = apps.find((a) => a.id === r.appId)?.name || '';
    return (
      r.userName.toLowerCase().includes(q) ||
      r.comment.toLowerCase().includes(q) ||
      appName.toLowerCase().includes(q)
    );
  });

  const filteredReports = reports.filter((r) => {
    const stMatch = reportFilter === 'all' || r.status === reportFilter;
    const textMatch =
      !q ||
      r.appName.toLowerCase().includes(q) ||
      r.reporterName.toLowerCase().includes(q) ||
      r.details.toLowerCase().includes(q);
    return stMatch && textMatch;
  });

  const formattedNow = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const alertBadgeCount = queueApps.length + pendingDevs.length + openReports.length;

  const handleSaveSettings = async () => {
    const trimmedWebsite = officialWebsiteInput.trim();
    if (trimmedWebsite && !/^https:\/\/[^\s]+$/i.test(trimmedWebsite)) {
      notify('Official Website must start with https:// or be left empty.', 'error');
      return;
    }
    const trimmedEmail = supportEmailInput.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      notify('Enter a valid Official Contact email or leave it empty.', 'error');
      return;
    }
    const domains = blockedInput
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);
    const res = await updateSettings({
      ...settings,
      blockedDomains: domains,
      announcementBanner: bannerInput.trim(),
      heroTitle: heroTitleInput.trim(),
      heroSubtitle: heroSubtitleInput.trim(),
      aboutIntro: aboutIntroInput.trim().slice(0, 600),
      aboutMission: aboutMissionInput.trim().slice(0, 600),
      supportEmail: trimmedEmail.slice(0, 120),
      officialWebsite: trimmedWebsite.slice(0, 200),
      defaultSort: defaultSortInput,
      enablePersonalizedRecommendations: enableRecsInput,
      defaultReleaseNotifications: defaultReleaseNotifsInput,
    });
    if (!res.ok) {
      notify(res.error || 'Could not save platform settings.', 'error');
      return;
    }
    notify('Platform settings saved to Firestore.', 'success');
  };

  return (
    <div className="min-h-screen flex bg-[var(--surface-bg)] text-[#F7F7FA]">
      <AdminSidebar
        activeSection={section}
        onSelectSection={setSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        badges={{
          pendingApps: queueApps.length,
          pendingDevs: pendingDevs.length,
          openReports: openReports.length,
          pendingPromotions:
            promoPayments.filter((p) => p.status === 'submitted' || p.status === 'needs_info').length +
            promoCampaigns.filter((c) => c.status === 'pending_approval').length,
          paymentMethodsCount: paymentMethods.filter((m) => m.active).length,
          pendingDataRequests: dataRequests.filter((r) => r.status === 'pending').length,
          maintenanceOn: Boolean(settings.maintenanceMode),
        }}
      />

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Workspace Header */}
        <header className="sticky top-0 z-20 maruf-nav-bar border-b border-white/[0.08] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open admin navigation drawer"
              className="lg:hidden w-9 h-9 rounded-xl border border-white/12 bg-white/[0.04] flex items-center justify-center text-[#F7F7FA]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#74747F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search apps, users, developers, or reports..."
                aria-label="Search admin workspace"
                className="glass-input w-full rounded-full pl-10 pr-4 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                try {
                  await Promise.all([refreshAll(), refreshPromotions()]);
                  notify('Synced latest Firestore data.', 'success');
                } finally {
                  setRefreshing(false);
                }
              }}
              aria-label="Refresh Firestore data"
              title="Sync Firestore"
              className="w-9 h-9 rounded-full border border-white/12 bg-white/[0.04] flex items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  refreshing || loadingData || loadingAdminData || loadingPromotions
                    ? 'animate-spin'
                    : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="w-9 h-9 rounded-full border border-white/12 bg-white/[0.04] flex items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setSection(openReports.length > 0 ? 'reports' : 'notifications')}
              aria-label="View moderation alerts and notifications"
              className="relative w-9 h-9 rounded-full border border-white/12 bg-white/[0.04] flex items-center justify-center text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {alertBadgeCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D9A438] text-[#09090B] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {alertBadgeCount > 99 ? '99+' : alertBadgeCount}
                </span>
              )}
            </button>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-white/10">
              <div className="w-8 h-8 rounded-full maruf-icon-well-gold flex items-center justify-center text-xs font-bold text-[#F4CF6A]">
                {user.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-[#F7F7FA] max-w-[120px] truncate">
                  {user.displayName}
                </p>
                <p className="text-[10px] text-[#F4CF6A]">
                  {user.email.toLowerCase() === 'marufonrage8@gmail.com' ? 'Owner Admin' : 'Admin'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out of admin account"
                title="Sign out"
                className="w-8 h-8 rounded-lg border border-white/10 flex items-center justify-center text-[#74747F] hover:text-rose-300 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1440px] w-full mx-auto space-y-6 page-enter">
          {settings.maintenanceMode && section !== 'maintenance' && (
            <div className="gold-rimmed-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <Wrench className="w-4 h-4 text-[#F4CF6A] shrink-0" />
                <span className="font-medium text-[#F7F7FA]">
                  Maintenance Mode is currently active — public storefront visitors see the maintenance notice.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSection('maintenance')}
                className="text-xs font-semibold text-[#F4CF6A] hover:underline"
              >
                Configure
              </button>
            </div>
          )}

          {/* ==================== 1. DASHBOARD OVERVIEW ==================== */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              {/* Welcome Hero Strip */}
              <section className="maruf-hero-surface rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F7F7FA]">
                    Welcome Back, {user.displayName}!
                  </h1>
                  <p className="text-xs sm:text-sm text-[#A8A8B3]">
                    Live operations across your MARUF APP STORE Firestore catalog ({firebaseProjectId}).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/12 text-xs text-[#F7F7FA]">
                    <Calendar className="w-3.5 h-3.5 text-[#F4CF6A]" />
                    <span className="tabular-nums">{formattedNow}</span>
                  </div>

                  {apps.length === 0 && (
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={async () => {
                        setSeeding(true);
                        try {
                          const res = await seedSampleCatalog();
                          if (res.ok) {
                            notify(`Seeded ${res.count ?? 0} sample listings into Firestore.`, 'success');
                          } else {
                            notify(res.error || 'Unable to seed sample catalog.', 'error');
                          }
                        } finally {
                          setSeeding(false);
                        }
                      }}
                      className="gold-outline-button px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>{seeding ? 'Seeding...' : 'Seed Catalog'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={testingTemp}
                    onClick={async () => {
                      setTestingTemp(true);
                      try {
                        const now = new Date().toISOString();
                        const testId = `app-temp-${Date.now()}`;
                        const tempApp: AppListing = {
                          id: testId,
                          slug: `temp-test-${Date.now().toString(36)}`,
                          packageName: `com.maruf.temptest.${Date.now()}`,
                          name: `Temp Test App (${new Date().toLocaleTimeString()})`,
                          shortDescription: 'Temporary test app created to verify Firestore write permissions.',
                          fullDescription: 'Detailed overview of temporary test app for verifying rules.',
                          categorySlug: 'tools',
                          appType: 'app',
                          tags: ['tools', 'test'],
                          iconGlyph: 'layers',
                          developerId: user.uid,
                          developerName: user.displayName || 'Admin',
                          developerVerified: true,
                          screenshots: [],
                          permissionsSummary: ['See publisher page for permissions'],
                          currentVersion: {
                            versionName: '1.0.0',
                            versionCode: 100,
                            releasedAt: now,
                            fileSizeLabel: '12 MB',
                            minAndroid: 'Android 8+',
                            changelog: 'Temp test release.',
                          },
                          externalDownload: {
                            url: 'https://github.com/maruf/test-app/releases/download/v1.0/app.apk',
                            hostDomain: 'github.com',
                            sourceLabel: 'GitHub Releases',
                            sourceType: 'github_release',
                            authorizationNote: 'Official signed release APK provided by publisher.',
                            linkHealth: 'ok',
                            lastVerifiedAt: now,
                          },
                          visible: true,
                          status: 'published',
                          featured: false,
                          trending: false,
                          featuredRank: null,
                          avgRating: 5,
                          ratingCount: 1,
                          clickCount: 0,
                          createdAt: now,
                          updatedAt: now,
                          publishedAt: now,
                        };
                        await firestoreRepo.saveApp(tempApp);
                        await refreshAll();
                        notify(`Temporary test app (${testId}) published successfully to Firestore!`, 'success');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Temp app write failed.', 'error');
                      } finally {
                        setTestingTemp(false);
                      }
                    }}
                    className="gold-outline-button px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#F4CF6A]" />
                    <span>{testingTemp ? 'Testing...' : 'Test Temp App'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingApp(null);
                      setAppModalOpen(true);
                    }}
                    className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add App</span>
                  </button>
                </div>
              </section>

              {/* 4 Real KPI Glass Cards */}
              <section
                aria-label="Key store metrics"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              >
                <div className="admin-kpi-gold rounded-2xl p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl maruf-icon-well-gold flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-[#F4CF6A]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold text-[#F7F7FA] tabular-nums">
                      {formatCount(users.length)}
                    </p>
                    <p className="text-xs text-[#A8A8B3]">Total Users</p>
                    <p className="text-[11px] text-[#F4CF6A] mt-0.5 tabular-nums">
                      {users.filter((u) => u.emailVerified).length} verified accounts
                    </p>
                  </div>
                </div>

                <div className="admin-kpi-card rounded-2xl p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl maruf-icon-well flex items-center justify-center shrink-0">
                    <Code2 className="w-5 h-5 text-[#F7F7FA]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold text-[#F7F7FA] tabular-nums">
                      {formatCount(totalDevelopers)}
                    </p>
                    <p className="text-xs text-[#A8A8B3]">Total Developers</p>
                    <p className="text-[11px] text-emerald-400 mt-0.5 tabular-nums">
                      {pendingDevs.length} pending requests
                    </p>
                  </div>
                </div>

                <div className="admin-kpi-gold rounded-2xl p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl maruf-icon-well-gold flex items-center justify-center shrink-0">
                    <LayoutGrid className="w-5 h-5 text-[#F4CF6A]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold text-[#F7F7FA] tabular-nums">
                      {formatCount(apps.length)}
                    </p>
                    <p className="text-xs text-[#A8A8B3]">Total Apps</p>
                    <p className="text-[11px] text-[#F4CF6A] mt-0.5 tabular-nums">
                      {publishedAppsCount} published live
                    </p>
                  </div>
                </div>

                <div className="admin-kpi-card rounded-2xl p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl maruf-icon-well flex items-center justify-center shrink-0">
                    <MousePointerClick className="w-5 h-5 text-[#F7F7FA]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-bold text-[#F7F7FA] tabular-nums">
                      {formatCount(totalClicks)}
                    </p>
                    <p className="text-xs text-[#A8A8B3]">Download Clicks</p>
                    <p className="text-[11px] text-emerald-400 mt-0.5 tabular-nums">
                      {allDownloadLogs.length} logged redirects
                    </p>
                  </div>
                </div>
              </section>

              {/* Main Row: Download Statistics Chart + Quick Actions */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8">
                  <DownloadStatsChart logs={allDownloadLogs} apps={apps} reports={reports} />
                </div>

                <div className="lg:col-span-4 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-[#F7F7FA]">Quick Actions</h2>
                    <span className="text-[11px] text-[#A8A8B3]">Admin Shortcuts</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingApp(null);
                        setAppModalOpen(true);
                      }}
                      className="admin-kpi-gold rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center hover:brightness-110 transition-all"
                    >
                      <div className="w-10 h-10 rounded-full maruf-icon-well-gold flex items-center justify-center">
                        <PlusCircle className="w-5 h-5 text-[#F4CF6A]" />
                      </div>
                      <span className="text-xs font-semibold text-[#F7F7FA]">Add App</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('apps')}
                      className="glass-subtle rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#F4CF6A]/45 transition-all"
                    >
                      <div className="w-10 h-10 rounded-full maruf-icon-well flex items-center justify-center">
                        <LayoutGrid className="w-5 h-5 text-[#F4CF6A]" />
                      </div>
                      <span className="text-xs font-semibold text-[#F7F7FA]">Manage Apps</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('users')}
                      className="glass-subtle rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#F4CF6A]/45 transition-all"
                    >
                      <div className="w-10 h-10 rounded-full maruf-icon-well flex items-center justify-center">
                        <Users className="w-5 h-5 text-[#F4CF6A]" />
                      </div>
                      <span className="text-xs font-semibold text-[#F7F7FA]">Manage Users</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('reports')}
                      className="admin-kpi-gold rounded-2xl p-4 flex flex-col items-center justify-center gap-2 text-center hover:brightness-110 transition-all relative"
                    >
                      <div className="w-10 h-10 rounded-full maruf-icon-well-gold flex items-center justify-center">
                        <ShieldAlert className="w-5 h-5 text-[#F4CF6A]" />
                      </div>
                      <span className="text-xs font-semibold text-[#F7F7FA]">
                        View Reports{openReports.length > 0 ? ` (${openReports.length})` : ''}
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Bottom Split: Pending Approvals + Recent Activities */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Pending Approvals */}
                <div className="lg:col-span-6 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#F4CF6A]" />
                      <h2 className="text-base font-semibold text-[#F7F7FA]">
                        Pending Approvals
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppStatusFilter('pending_review');
                        setSection('apps');
                      }}
                      className="text-xs font-medium text-[#A8A8B3] hover:text-[#F4CF6A] inline-flex items-center gap-1"
                    >
                      <span>See All</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {queueApps.length > 0 || pendingDevs.length > 0 ? (
                    <div className="space-y-3">
                      {queueApps.slice(0, 4).map((app) => (
                        <div
                          key={app.id}
                          className="glass-subtle rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <AppIconTile
                              glyph={app.iconGlyph}
                              iconUrl={app.iconUrl}
                              name={app.name}
                              size="sm"
                              goldAccent
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#F7F7FA] truncate">
                                {app.name}
                              </p>
                              <p className="text-[11px] text-[#A8A8B3] truncate">
                                {app.developerName} · {formatRelativeDate(app.updatedAt)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await approveAppOrUpdate(app.id);
                                if (res.ok) {
                                  notify(`Approved and published ${app.name}.`, 'success');
                                } else {
                                  notify(res.error || 'Failed to approve app.', 'error');
                                }
                              }}
                              className="gold-outline-button px-3 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await rejectAppOrUpdate(
                                  app.id,
                                  'Rejected by admin during review.',
                                );
                                if (res.ok) {
                                  notify(`Rejected ${app.name}.`, 'info');
                                } else {
                                  notify(res.error || 'Failed to reject app.', 'error');
                                }
                              }}
                              className="px-3 py-1.5 rounded-full border border-rose-400/35 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        </div>
                      ))}

                      {pendingDevs.slice(0, 2).map((dev) => (
                        <div
                          key={dev.uid}
                          className="glass-subtle rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F7F7FA] truncate">
                              {dev.studioName} <span className="text-[11px] text-[#F4CF6A]">· Developer</span>
                            </p>
                            <p className="text-[11px] text-[#A8A8B3] truncate">
                              {dev.applicantName} · {formatRelativeDate(dev.submittedAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                reviewDeveloperApplication(dev.uid, 'approved');
                                notify(`Approved developer ${dev.studioName}.`, 'success');
                              }}
                              className="gold-outline-button px-3 py-1.5 rounded-full text-[11px] font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                reviewDeveloperApplication(dev.uid, 'rejected', 'Insufficient proof');
                                notify(`Rejected ${dev.studioName}.`, 'info');
                              }}
                              className="px-3 py-1.5 rounded-full border border-rose-400/35 text-[11px] font-semibold text-rose-300"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="glass-subtle rounded-2xl p-8 text-center text-xs text-[#A8A8B3]">
                      Queue is clear — no pending app listings or developer requests right now.
                    </div>
                  )}
                </div>

                {/* Recent Activities Timeline */}
                <div className="lg:col-span-6 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#F4CF6A]" />
                      <h2 className="text-base font-semibold text-[#F7F7FA]">
                        Recent Activities
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('settings')}
                      className="text-xs font-medium text-[#A8A8B3] hover:text-[#F4CF6A] inline-flex items-center gap-1"
                    >
                      <span>Audit Trail</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {recentActivities.length > 0 ? (
                    <ol className="relative pl-5 space-y-3.5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-gradient-to-b before:from-[#F4CF6A]/70 before:via-[#D9A438]/35 before:to-transparent">
                      {recentActivities.map((act) => (
                        <li key={act.id} className="relative flex items-start justify-between gap-3">
                          <span
                            aria-hidden="true"
                            className="absolute -left-[18px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#F4CF6A] ring-4 ring-[#09090D]"
                          />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-medium text-[#F7F7FA] leading-snug">
                              {act.title}
                            </p>
                            <p className="text-[11px] text-[#A8A8B3] truncate mt-0.5">
                              {act.subtitle}
                            </p>
                          </div>
                          <span className="text-[11px] text-[#74747F] whitespace-nowrap shrink-0 tabular-nums">
                            {formatRelativeDate(act.timestamp)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="glass-subtle rounded-2xl p-8 text-center text-xs text-[#A8A8B3]">
                      No activity recorded in Firestore yet.
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ==================== 2. MANAGE USERS ==================== */}
          {section === 'users' && (
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#F7F7FA]">Manage Users</h1>
                  <p className="text-xs text-[#A8A8B3]">
                    {users.length} registered accounts in Firestore. Owner permissions are protected.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'admin', 'developer', 'user'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setUserRoleFilter(r)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                        userRoleFilter === r
                          ? 'maruf-active-tab text-[#F4CF6A]'
                          : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
                      }`}
                    >
                      {r === 'all' ? `All (${users.length})` : r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="glass-panel rounded-3xl overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[720px]">
                  <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                    <tr>
                      <th className="py-3.5 px-5 font-medium">User</th>
                      <th className="py-3.5 px-4 font-medium">Role</th>
                      <th className="py-3.5 px-4 font-medium">Developer Status</th>
                      <th className="py-3.5 px-4 font-medium">Joined</th>
                      <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredUsers.map((acct) => {
                      const isOwner = acct.email.toLowerCase() === 'marufonrage8@gmail.com';
                      const isSelf = acct.uid === user.uid;
                      return (
                        <tr key={acct.uid} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-[#F7F7FA]">{acct.displayName}</p>
                            <p className="text-xs text-[#74747F]">
                              {acct.email} · {acct.emailVerified ? 'Verified' : 'Unverified'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs capitalize text-[#F7F7FA]">
                            {acct.role}
                          </td>
                          <td className="py-3.5 px-4 text-xs capitalize text-[#F4CF6A]">
                            {acct.developerStatus}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#A8A8B3] tabular-nums">
                            {formatDate(acct.createdAt)}
                          </td>
                          <td className="py-3.5 px-5 text-right text-xs">
                            {isOwner ? (
                              <span className="inline-flex items-center gap-1 text-[#F4CF6A] font-semibold">
                                <Shield className="w-3.5 h-3.5" />
                                Owner Protected
                              </span>
                            ) : isSelf ? (
                              <span className="text-[#74747F]">Current Session</span>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-2.5 flex-wrap">
                                {acct.role === 'admin' ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUserRole(
                                        acct.uid,
                                        acct.developerStatus === 'approved' ? 'developer' : 'user',
                                      );
                                      notify(`Revoked admin role from ${acct.displayName}.`, 'info');
                                    }}
                                    className="text-amber-300 hover:underline"
                                  >
                                    Revoke Admin
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUserRole(acct.uid, 'admin');
                                      notify(`Granted admin role to ${acct.displayName}.`, 'success');
                                    }}
                                    className="text-[#F4CF6A] hover:underline"
                                  >
                                    Grant Admin
                                  </button>
                                )}

                                {acct.role === 'user' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUserRole(acct.uid, 'developer');
                                      setDeveloperStatus(acct.uid, 'approved');
                                      notify(`Promoted ${acct.displayName} to Developer.`, 'success');
                                    }}
                                    className="text-emerald-300 hover:underline"
                                  >
                                    Make Developer
                                  </button>
                                )}

                                {confirmDeleteUid === acct.uid ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        deleteUserAdmin(acct.uid);
                                        setConfirmDeleteUid(null);
                                        notify(`Removed profile ${acct.displayName}.`, 'info');
                                      }}
                                      className="text-rose-400 font-semibold hover:underline"
                                    >
                                      Confirm Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUid(null)}
                                      className="text-[#74747F] hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete user ${acct.displayName}`}
                                    onClick={() => setConfirmDeleteUid(acct.uid)}
                                    className="text-[#74747F] hover:text-rose-400 p-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ==================== 3. MANAGE DEVELOPERS ==================== */}
          {section === 'developers' && (() => {
            const dq = (devSearch || globalSearch).trim().toLowerCase();
            const filteredDevs = developerDirectory.filter((d) => {
              const statusMatch =
                devStatusFilter === 'all'
                  ? true
                  : devStatusFilter === 'restricted'
                    ? d.submissionRestricted
                    : d.status === devStatusFilter;
              const textMatch =
                !dq ||
                d.displayName.toLowerCase().includes(dq) ||
                d.email.toLowerCase().includes(dq) ||
                d.country.toLowerCase().includes(dq) ||
                d.developerType.toLowerCase().includes(dq);
              return statusMatch && textMatch;
            });
            const inspectedDev = inspectedDevUid
              ? developerDirectory.find((d) => d.uid === inspectedDevUid) || null
              : null;

            return (
              <section className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-bold text-[#F7F7FA]">Manage Developers</h1>
                    <p className="text-xs text-[#A8A8B3]">
                      Inspect studio profiles, submitted apps, reports, and moderation restrictions ({developerDirectory.length} total developer accounts).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#74747F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={devSearch}
                        onChange={(e) => setDevSearch(e.target.value)}
                        placeholder="Search studio, email, country..."
                        aria-label="Search developers"
                        className="glass-input rounded-full pl-8 pr-3.5 py-1.5 text-xs w-56"
                      />
                    </div>
                    {(['all', 'active', 'suspended', 'restricted'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setDevStatusFilter(f)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize ${
                          devStatusFilter === f
                            ? 'maruf-active-tab text-[#F4CF6A]'
                            : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {pendingDevs.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-[#F4CF6A]">
                      Legacy Verification Requests ({pendingDevs.length})
                    </h2>
                    {pendingDevs.map((req) => (
                      <div key={req.uid} className="glass-panel rounded-2xl p-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <h3 className="text-base font-semibold text-[#F7F7FA]">{req.studioName}</h3>
                            <p className="text-xs text-[#A8A8B3]">
                              {req.applicantName} · {req.contactEmail} · {formatDate(req.submittedAt)}
                            </p>
                            {toSafeHref(req.officialWebsite) && (
                              <a
                                href={toSafeHref(req.officialWebsite)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#F4CF6A] mt-1 hover:underline"
                              >
                                <span>{req.officialWebsite}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                reviewDeveloperApplication(req.uid, 'approved');
                                notify(`Approved developer ${req.studioName}.`, 'success');
                              }}
                              className="gold-button px-4 py-2 rounded-xl text-xs font-semibold"
                            >
                              Approve Publisher
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                reviewDeveloperApplication(req.uid, 'rejected', 'Insufficient proof');
                                notify(`Rejected ${req.studioName}.`, 'info');
                              }}
                              className="px-4 py-2 rounded-xl border border-rose-400/35 text-xs text-rose-300 hover:bg-rose-500/10"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm text-[#A8A8B3]">{req.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="glass-panel rounded-3xl overflow-x-auto">
                  {filteredDevs.length > 0 ? (
                    <table className="w-full text-left text-sm min-w-[840px]">
                      <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                        <tr>
                          <th className="py-3.5 px-5 font-medium">Developer / Studio</th>
                          <th className="py-3.5 px-4 font-medium">Type & Country</th>
                          <th className="py-3.5 px-4 font-medium">Apps</th>
                          <th className="py-3.5 px-4 font-medium">Clicks</th>
                          <th className="py-3.5 px-4 font-medium">Account Status</th>
                          <th className="py-3.5 px-5 font-medium text-right">Moderation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredDevs.map((dev) => (
                          <tr key={dev.uid} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-3">
                                {dev.profilePictureUrl ? (
                                  <img
                                    src={dev.profilePictureUrl}
                                    alt={dev.displayName}
                                    className="w-9 h-9 rounded-xl object-cover border border-white/15 shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-xl maruf-icon-well-gold flex items-center justify-center text-xs font-bold text-[#F4CF6A] shrink-0">
                                    {dev.displayName.slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#F7F7FA] truncate">{dev.displayName}</p>
                                  <p className="text-xs text-[#74747F] truncate">{dev.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#A8A8B3]">
                              <span className="capitalize">{dev.developerType}</span> · {dev.country}
                            </td>
                            <td className="py-3.5 px-4 text-xs tabular-nums text-[#F7F7FA]">
                              {dev.devApps.length}
                              <span className="text-[#74747F] ml-1">
                                ({dev.devApps.filter((a) => a.status === 'published').length} live)
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-xs tabular-nums text-[#F4CF6A]">
                              {formatCount(dev.devClicks)}
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-md font-semibold capitalize ${
                                    dev.status === 'active'
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-rose-500/15 text-rose-300'
                                  }`}
                                >
                                  {dev.status}
                                </span>
                                {dev.submissionRestricted && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-semibold">
                                    Restricted
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-5 text-right text-xs whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setInspectedDevUid(dev.uid);
                                    setDevReasonDraft(dev.restrictionReason || '');
                                  }}
                                  className="px-2.5 py-1 rounded-lg glass-subtle text-[#F4CF6A] hover:border-[#F4CF6A]/45 font-medium"
                                >
                                  Inspect
                                </button>
                                {dev.role !== 'admin' && (
                                  <>
                                    {dev.status === 'suspended' ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          restoreDeveloperAdmin(dev.uid);
                                          notify(`Restored ${dev.displayName}.`, 'success');
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/10"
                                      >
                                        Restore
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          suspendDeveloperAdmin(dev.uid, 'Suspended by admin.');
                                          notify(`Suspended ${dev.displayName}.`, 'info');
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-rose-400/35 text-rose-300 hover:bg-rose-500/10"
                                      >
                                        Suspend
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextRestricted = !dev.submissionRestricted;
                                        toggleDeveloperRestrictionAdmin(
                                          dev.uid,
                                          nextRestricted,
                                          nextRestricted ? 'App submissions restricted by moderator.' : '',
                                        );
                                        notify(
                                          nextRestricted
                                            ? `Restricted new submissions for ${dev.displayName}.`
                                            : `Restored submission privileges for ${dev.displayName}.`,
                                          'info',
                                        );
                                      }}
                                      className="px-2.5 py-1 rounded-lg border border-amber-400/35 text-amber-300 hover:bg-amber-500/10"
                                    >
                                      {dev.submissionRestricted ? 'Unrestrict' : 'Restrict'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="p-10 text-center text-xs text-[#A8A8B3]">
                      No developer profiles match the current search or filter.
                    </div>
                  )}
                </div>

                {/* Developer Inspector Modal */}
                {inspectedDev && (
                  <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="dev-inspector-title"
                  >
                    <div className="glass-panel rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
                      <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {inspectedDev.profilePictureUrl ? (
                            <img
                              src={inspectedDev.profilePictureUrl}
                              alt={inspectedDev.displayName}
                              className="w-14 h-14 rounded-2xl object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-2xl maruf-icon-well-gold flex items-center justify-center text-lg font-bold text-[#F4CF6A] shrink-0">
                              {inspectedDev.displayName.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h2 id="dev-inspector-title" className="text-xl font-bold text-[#F7F7FA] truncate">
                              {inspectedDev.displayName}
                            </h2>
                            <p className="text-xs text-[#A8A8B3] truncate">
                              {inspectedDev.email} · Joined {formatDate(inspectedDev.createdAt)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectedDevUid(null)}
                          aria-label="Close developer inspector"
                          className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#A8A8B3] hover:text-[#F7F7FA]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {inspectedDev.bannerImageUrl && (
                        <div className="relative w-full h-36 rounded-2xl overflow-hidden border border-white/10">
                          <SmartMediaImage
                            src={inspectedDev.bannerImageUrl}
                            alt={`${inspectedDev.displayName} banner`}
                            fallbackLabel="Developer Banner"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div className="glass-subtle rounded-2xl p-3 space-y-1">
                          <span className="text-[#74747F] inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5" /> Type
                          </span>
                          <p className="font-semibold text-[#F7F7FA] capitalize">{inspectedDev.developerType}</p>
                        </div>
                        <div className="glass-subtle rounded-2xl p-3 space-y-1">
                          <span className="text-[#74747F] inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> Country
                          </span>
                          <p className="font-semibold text-[#F7F7FA]">{inspectedDev.country}</p>
                        </div>
                        <div className="glass-subtle rounded-2xl p-3 space-y-1">
                          <span className="text-[#74747F] inline-flex items-center gap-1">
                            <Phone className="w-3.5 h-3.5" /> Contact Info
                          </span>
                          <p className="font-semibold text-[#F7F7FA] truncate">{inspectedDev.contactInfo}</p>
                        </div>
                      </div>

                      <div className="glass-subtle rounded-2xl p-4 space-y-2 text-xs">
                        <p className="font-semibold text-[#F7F7FA]">
                          {inspectedDev.shortBio || 'No short bio provided.'}
                        </p>
                        {inspectedDev.fullDescription && (
                          <p className="text-[#A8A8B3] leading-relaxed">{inspectedDev.fullDescription}</p>
                        )}
                        {toSafeHref(inspectedDev.websiteUrl) && (
                          <a
                            href={toSafeHref(inspectedDev.websiteUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#F4CF6A] hover:underline"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>{inspectedDev.websiteUrl}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="glass-subtle rounded-2xl p-4 space-y-2.5">
                          <p className="font-semibold text-[#F7F7FA]">
                            Submitted Applications ({inspectedDev.devApps.length})
                          </p>
                          {inspectedDev.devApps.length > 0 ? (
                            <div className="space-y-2 max-h-44 overflow-y-auto no-scrollbar">
                              {inspectedDev.devApps.map((app) => (
                                <div key={app.id} className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-1.5">
                                  <span className="font-medium text-[#F7F7FA] truncate">{app.name}</span>
                                  <span className="text-[11px] capitalize text-[#F4CF6A] shrink-0">
                                    {app.status.replace('_', ' ')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[#74747F]">No applications submitted yet.</p>
                          )}
                        </div>

                        <div className="glass-subtle rounded-2xl p-4 space-y-2.5">
                          <p className="font-semibold text-[#F7F7FA]">
                            Submission History ({inspectedDev.devSubmissions.length}) · Reports ({inspectedDev.devReports.length})
                          </p>
                          {inspectedDev.devSubmissions.length > 0 ? (
                            <div className="space-y-2 max-h-44 overflow-y-auto no-scrollbar">
                              {inspectedDev.devSubmissions.slice(0, 12).map((sub) => (
                                <div key={sub.id} className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-1.5">
                                  <div className="min-w-0">
                                    <p className="text-[#F7F7FA] truncate">
                                      {sub.appName} v{sub.versionName}
                                    </p>
                                    <p className="text-[10px] text-[#74747F] capitalize">{sub.submissionType}</p>
                                  </div>
                                  <span className="text-[11px] capitalize text-[#A8A8B3] shrink-0">
                                    {sub.status.replace('_', ' ')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[#74747F]">No submission log records yet.</p>
                          )}
                        </div>
                      </div>

                      {inspectedDev.role !== 'admin' && (
                        <div className="border-t border-white/[0.08] pt-4 space-y-3">
                          <label htmlFor="dev-mod-reason" className="text-xs font-medium text-[#A8A8B3] block">
                            Moderation Reason / Restriction Note
                          </label>
                          <input
                            id="dev-mod-reason"
                            type="text"
                            value={devReasonDraft}
                            onChange={(e) => setDevReasonDraft(e.target.value)}
                            placeholder="Reason shown to developer if suspended or restricted..."
                            className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                          />
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const nextRestricted = !inspectedDev.submissionRestricted;
                                toggleDeveloperRestrictionAdmin(
                                  inspectedDev.uid,
                                  nextRestricted,
                                  devReasonDraft,
                                );
                                notify(
                                  nextRestricted
                                    ? `Restricted submissions for ${inspectedDev.displayName}.`
                                    : `Removed submission restriction for ${inspectedDev.displayName}.`,
                                  'info',
                                );
                              }}
                              className="px-4 py-2 rounded-xl border border-amber-400/35 text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                              <span>
                                {inspectedDev.submissionRestricted
                                  ? 'Lift Submission Restriction'
                                  : 'Restrict App Submissions'}
                              </span>
                            </button>

                            {inspectedDev.status === 'suspended' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  restoreDeveloperAdmin(inspectedDev.uid);
                                  notify(`Restored ${inspectedDev.displayName}.`, 'success');
                                }}
                                className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Restore Developer</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  suspendDeveloperAdmin(inspectedDev.uid, devReasonDraft);
                                  notify(`Suspended developer ${inspectedDev.displayName}.`, 'info');
                                }}
                                className="px-4 py-2 rounded-xl border border-rose-400/40 bg-rose-500/10 text-xs font-semibold text-rose-300 inline-flex items-center gap-1.5"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Suspend Developer</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {/* ==================== 4. MANAGE APPS ==================== */}
          {section === 'apps' && (
            <section className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#F7F7FA]">Manage Apps</h1>
                  <p className="text-xs text-[#A8A8B3]">
                    Inspect submitted media, external HTTPS links, privacy policy links, approve listings, or request developer changes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingApp(null);
                    setAppModalOpen(true);
                  }}
                  className="gold-button self-start px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Add New App</span>
                </button>
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${apps.length})` },
                    { id: 'pending_review', label: `Pending (${queueApps.length})` },
                    { id: 'changes_requested', label: `Changes Requested (${changesRequestedCount})` },
                    { id: 'published', label: `Published (${publishedAppsCount})` },
                    { id: 'draft', label: `Drafts (${draftAppsCount})` },
                    { id: 'suspended', label: 'Suspended' },
                    { id: 'rejected', label: 'Rejected' },
                    { id: 'archived', label: `Archived / Recovery (${archivedAppsCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAppStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      appStatusFilter === f.id
                        ? 'maruf-active-tab text-[#F4CF6A]'
                        : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Detailed Review Cards for Pending Items */}
              {(appStatusFilter === 'pending_review' || appStatusFilter === 'all') &&
                queueApps.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-[#F4CF6A]">
                      Awaiting Review ({queueApps.length})
                    </h2>
                    {queueApps.map((app) => {
                      const externalHref =
                        app.pendingChanges?.externalDownloadUrl || app.externalDownload.url;
                      const privacyHref =
                        app.pendingChanges?.privacyPolicyUrl || app.privacyPolicyUrl;

                      return (
                        <div key={`q-${app.id}`} className="glass-panel rounded-2xl p-5 space-y-4">
                          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                            <div className="flex items-start gap-3.5 min-w-0">
                              <AppIconTile
                                glyph={app.iconGlyph}
                                iconUrl={app.pendingChanges?.iconUrl || app.iconUrl}
                                name={app.name}
                                size="md"
                                goldAccent
                              />
                              <div className="min-w-0 space-y-1">
                                <h3 className="text-base font-semibold text-[#F7F7FA]">
                                  {app.name}{' '}
                                  <span className="text-xs font-normal text-[#F4CF6A]">
                                    · {app.pendingChanges ? 'Update Request' : 'New Submission'}
                                  </span>
                                </h3>
                                <p className="text-xs text-[#A8A8B3]">
                                  {app.developerName} · <span className="font-mono">{app.packageName}</span> · v
                                  {app.pendingChanges?.versionName || app.currentVersion.versionName}
                                </p>
                                <p className="text-xs text-[#A8A8B3]">{app.shortDescription}</p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setSection('developers');
                                setInspectedDevUid(app.developerId);
                                setDevReasonDraft('');
                              }}
                              className="glass-subtle px-3 py-1.5 rounded-xl text-xs font-medium text-[#F4CF6A] hover:border-[#F4CF6A]/45 shrink-0"
                            >
                              Inspect Developer
                            </button>
                          </div>

                          {(app.heroImage || app.screenshots.length > 0 || app.pendingChanges?.screenshots?.length) && (
                            <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
                              {Array.from(
                                new Set(
                                  [
                                    app.pendingChanges?.heroImage || app.heroImage,
                                    ...(app.pendingChanges?.screenshots || app.screenshots),
                                  ].filter((u): u is string => Boolean(u)),
                                ),
                              ).map((url, idx) => (
                                <div
                                  key={`${app.id}-prev-${idx}`}
                                  className="relative shrink-0 w-32 aspect-[16/9] rounded-xl overflow-hidden border border-white/10 bg-[#141418]"
                                >
                                  <SmartMediaImage
                                    src={url}
                                    alt={`${app.name} screenshot ${idx + 1}`}
                                    fallbackLabel={`Media ${idx + 1}`}
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="border-t border-white/[0.08] pt-3 space-y-1.5 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[#74747F]">External Link:</span>
                              {toSafeHref(externalHref) ? (
                                <a
                                  href={toSafeHref(externalHref)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono text-[#F4CF6A] hover:underline break-all inline-flex items-center gap-1"
                                >
                                  <span>{externalHref}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              ) : (
                                <span className="font-mono text-rose-300">Blocked unsafe external URL</span>
                              )}
                            </div>
                            {toSafeHref(privacyHref) && (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[#74747F] inline-flex items-center gap-1">
                                  <FileText className="w-3 h-3" /> Privacy Policy:
                                </span>
                                <a
                                  href={toSafeHref(privacyHref)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono text-[#A8A8B3] hover:text-[#F4CF6A] break-all inline-flex items-center gap-1"
                                >
                                  <span>{privacyHref}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </a>
                              </div>
                            )}
                            <p className="text-[#A8A8B3]">
                              Authorization: {app.externalDownload.authorizationNote}
                            </p>
                          </div>

                          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await approveAppOrUpdate(app.id);
                                if (res.ok) {
                                  notify(`Approved and published ${app.name}.`, 'success');
                                } else {
                                  notify(res.error || 'Failed to approve app.', 'error');
                                }
                              }}
                              className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve & Publish</span>
                            </button>

                            <input
                              type="text"
                              value={rejectDrafts[app.id] || ''}
                              onChange={(e) =>
                                setRejectDrafts((p) => ({ ...p, [app.id]: e.target.value }))
                              }
                              placeholder="Reason for rejection or requested changes..."
                              className="glass-input flex-1 rounded-xl px-3.5 py-2 text-xs"
                            />

                            <button
                              type="button"
                              onClick={async () => {
                                const note = (rejectDrafts[app.id] || '').trim();
                                if (note.length < 3) {
                                  notify('Please enter what changes are required before requesting changes.', 'error');
                                  return;
                                }
                                const res = await requestAppChangesAdmin(app.id, note);
                                if (res.ok) {
                                  notify(`Requested changes for ${app.name}.`, 'info');
                                } else {
                                  notify(res.error || 'Failed to request changes.', 'error');
                                }
                              }}
                              className="px-4 py-2 rounded-xl border border-amber-400/35 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
                            >
                              Request Changes
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                const reason = (rejectDrafts[app.id] || '').trim();
                                if (reason.length < 3) {
                                  notify('Please provide a clear rejection reason.', 'error');
                                  return;
                                }
                                const res = await rejectAppOrUpdate(app.id, reason);
                                if (res.ok) {
                                  notify(`Rejected ${app.name} (developer account remains active).`, 'info');
                                } else {
                                  notify(res.error || 'Failed to reject app.', 'error');
                                }
                              }}
                              className="px-4 py-2 rounded-xl border border-rose-400/35 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

              {/* Catalog Table */}
              <div className="glass-panel rounded-3xl overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[820px]">
                  <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                    <tr>
                      <th className="py-3.5 px-5 font-medium">Listing</th>
                      <th className="py-3.5 px-4 font-medium">Category</th>
                      <th className="py-3.5 px-4 font-medium">Host</th>
                      <th className="py-3.5 px-4 font-medium">Status</th>
                      <th className="py-3.5 px-4 font-medium text-right">Clicks</th>
                      <th className="py-3.5 px-5 font-medium text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredApps.map((app) => (
                      <tr key={app.id} className="hover:bg-white/[0.02]">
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
                              <span className="text-[11px] text-[#74747F]">
                                {app.developerName} · v{app.currentVersion.versionName}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs capitalize text-[#A8A8B3]">
                          {app.categorySlug.replace('-', ' ')}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#A8A8B3] font-mono">
                          {app.externalDownload.hostDomain}
                        </td>
                        <td className="py-3.5 px-4 text-xs capitalize">
                          <span
                            className={
                              app.status === 'published'
                                ? 'text-emerald-300'
                                : app.status === 'pending_review'
                                  ? 'text-[#F4CF6A]'
                                  : 'text-rose-300'
                            }
                          >
                            {app.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs tabular-nums text-[#F7F7FA]">
                          {formatCount(app.clickCount)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2.5 text-xs">
                            <button
                              type="button"
                              aria-label={`Edit ${app.name}`}
                              title="Edit details"
                              onClick={() => {
                                setEditingApp(app);
                                setAppModalOpen(true);
                              }}
                              className="text-[#A8A8B3] hover:text-[#F4CF6A]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            {app.status === 'published' && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Toggle featured for ${app.name}`}
                                  title="Featured"
                                  onClick={() => {
                                    toggleFeaturedApp(app.id);
                                    notify(
                                      app.featured
                                        ? `Removed ${app.name} from Featured.`
                                        : `Added ${app.name} to Featured.`,
                                      'success',
                                    );
                                  }}
                                  className={app.featured ? 'text-[#F4CF6A]' : 'text-[#74747F] hover:text-[#F4CF6A]'}
                                >
                                  <Star className={`w-4 h-4 ${app.featured ? 'fill-[#D9A438]' : ''}`} />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Toggle trending for ${app.name}`}
                                  title="Trending"
                                  onClick={() => {
                                    toggleTrendingApp(app.id);
                                    notify(
                                      app.trending
                                        ? `Removed ${app.name} from Trending.`
                                        : `Marked ${app.name} as Trending.`,
                                      'success',
                                    );
                                  }}
                                  className={app.trending ? 'text-orange-400' : 'text-[#74747F] hover:text-orange-300'}
                                >
                                  <Flame className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Toggle visibility for ${app.name}`}
                                  title={app.visible === false ? 'Show listing' : 'Hide listing'}
                                  onClick={() => {
                                    toggleVisibilityApp(app.id);
                                    notify(
                                      app.visible === false
                                        ? `${app.name} visible in store.`
                                        : `${app.name} hidden from store.`,
                                      'info',
                                    );
                                  }}
                                  className={app.visible === false ? 'text-amber-300' : 'text-[#74747F] hover:text-white'}
                                >
                                  {app.visible === false ? (
                                    <EyeOff className="w-4 h-4" />
                                  ) : (
                                    <Eye className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await setAppStatus(
                                      app.id,
                                      'suspended',
                                      'Suspended by admin',
                                    );
                                    if (res.ok) {
                                      notify(`Suspended ${app.name}.`, 'info');
                                    } else {
                                      notify(res.error || 'Failed to suspend app.', 'error');
                                    }
                                  }}
                                  className="text-amber-300 hover:underline inline-flex items-center gap-1"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Suspend</span>
                                </button>
                              </>
                            )}

                            {app.status === 'archived' || app.softDeleted ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await restoreAppListing(app.id);
                                  if (res.ok) {
                                    notify(`Restored ${app.name} from archive.`, 'success');
                                  } else {
                                    notify(res.error || 'Failed to restore app.', 'error');
                                  }
                                }}
                                className="text-[#F4CF6A] hover:underline inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </button>
                            ) : (
                              app.status !== 'published' &&
                              app.status !== 'draft' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await approveAppOrUpdate(app.id);
                                    if (res.ok) {
                                      notify(
                                        app.status === 'suspended'
                                          ? `Restored & published ${app.name}.`
                                          : `Published ${app.name}.`,
                                        'success',
                                      );
                                    } else {
                                      notify(res.error || 'Failed to update app.', 'error');
                                    }
                                  }}
                                  className="text-[#F4CF6A] hover:underline inline-flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>{app.status === 'suspended' ? 'Restore' : 'Publish'}</span>
                                </button>
                              )
                            )}

                            {!(app.status === 'archived' || app.softDeleted) && (
                              <button
                                type="button"
                                aria-label={`Archive ${app.name}`}
                                title="Archive (recoverable)"
                                onClick={async () => {
                                  const res = await archiveAppListing(
                                    app.id,
                                    'Archived by admin for safe recovery',
                                  );
                                  if (res.ok) {
                                    notify(
                                      `Archived ${app.name}. You can restore it from Archived / Recovery.`,
                                      'info',
                                    );
                                  } else {
                                    notify(res.error || 'Failed to archive app.', 'error');
                                  }
                                }}
                                className="text-[#A8A8B3] hover:text-amber-300"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}

                            <button
                              type="button"
                              aria-label={`Permanently delete ${app.name}`}
                              title="Permanently delete (requires confirmation)"
                              onClick={() => setConfirmDeleteApp(app)}
                              className="text-[#74747F] hover:text-rose-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ==================== 5. MANAGE CATEGORIES ==================== */}
          {section === 'categories' && (
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#F7F7FA]">Manage Categories</h1>
                  <p className="text-xs text-[#A8A8B3]">
                    Live listing distribution, click totals, and ratings across {CATEGORIES.length} store categories.
                  </p>
                </div>

                <div className="flex gap-1.5">
                  {(['all', 'game', 'app'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setCategoryGroupFilter(g)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize ${
                        categoryGroupFilter === g
                          ? 'maruf-active-tab text-[#F4CF6A]'
                          : 'glass-subtle text-[#A8A8B3]'
                      }`}
                    >
                      {g === 'all' ? 'All Groups' : `${g}s`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {CATEGORIES.filter(
                  (c) => categoryGroupFilter === 'all' || c.group === categoryGroupFilter,
                ).map((cat) => {
                  const m = categoryMetrics[cat.slug] || {
                    count: 0,
                    publishedCount: 0,
                    clicks: 0,
                    avgRating: 0,
                  };
                  return (
                    <div
                      key={cat.slug}
                      className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#F4CF6A]">
                            {cat.group}
                          </span>
                          <span className="text-[11px] font-mono text-[#74747F] tabular-nums">
                            {m.publishedCount}/{m.count} live
                          </span>
                        </div>
                        <h2 className="text-base font-semibold text-[#F7F7FA]">{cat.name}</h2>
                        <p className="text-xs text-[#A8A8B3] line-clamp-2">{cat.description}</p>
                      </div>

                      <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between text-xs">
                        <span className="text-[#A8A8B3] tabular-nums">
                          {formatCount(m.clicks)} clicks
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setGlobalSearch(cat.slug);
                            setSection('apps');
                          }}
                          className="text-[#F4CF6A] font-medium hover:underline"
                        >
                          Filter Apps →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ==================== 6. FEATURED APPS ==================== */}
          {section === 'featured' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#F7F7FA]">Featured Apps</h1>
                <p className="text-xs text-[#A8A8B3]">
                  Curate spotlight banners and featured ordering shown on the MARUF homepage.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {apps
                  .filter((a) => a.featured)
                  .sort((a, b) => (a.featuredRank ?? 99) - (b.featuredRank ?? 99))
                  .map((app) => (
                    <div
                      key={app.id}
                      className="gold-rimmed-panel rounded-2xl p-5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <AppIconTile
                          glyph={app.iconGlyph}
                          iconUrl={app.iconUrl}
                          name={app.name}
                          size="md"
                          goldAccent
                        />
                        <div className="min-w-0">
                          <h2 className="text-base font-semibold text-[#F7F7FA] truncate">
                            {app.name}
                          </h2>
                          <p className="text-xs text-[#A8A8B3] truncate">{app.developerName}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label className="text-[11px] text-[#A8A8B3] flex items-center gap-1.5">
                          Rank
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={app.featuredRank ?? 1}
                            onChange={(e) => setFeaturedRank(app.id, Number(e.target.value) || 1)}
                            className="glass-input w-14 rounded-lg px-2 py-1 text-xs text-center tabular-nums"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            toggleFeaturedApp(app.id);
                            notify(`Removed ${app.name} from Featured.`, 'info');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-rose-400/35 text-xs text-rose-300 hover:bg-rose-500/10"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
              </div>

              <div className="glass-panel rounded-3xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-[#F7F7FA]">Promote Published Apps</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {apps
                    .filter((a) => a.status === 'published' && !a.featured)
                    .map((app) => (
                      <div
                        key={app.id}
                        className="glass-subtle rounded-xl p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AppIconTile glyph={app.iconGlyph} iconUrl={app.iconUrl} name={app.name} size="sm" />
                          <span className="text-xs font-medium text-[#F7F7FA] truncate">{app.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            toggleFeaturedApp(app.id);
                            notify(`Added ${app.name} to Featured.`, 'success');
                          }}
                          className="gold-outline-button px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0"
                        >
                          + Feature
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </section>
          )}

          {/* ==================== 7. TRENDING APPS ==================== */}
          {section === 'trending' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#F7F7FA]">Trending Apps</h1>
                <p className="text-xs text-[#A8A8B3]">
                  Pin rising releases or inspect click momentum across published apps.
                </p>
              </div>

              <div className="glass-panel rounded-3xl overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[640px]">
                  <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                    <tr>
                      <th className="py-3.5 px-5 font-medium">App</th>
                      <th className="py-3.5 px-4 font-medium">Category</th>
                      <th className="py-3.5 px-4 font-medium text-right">Clicks</th>
                      <th className="py-3.5 px-4 font-medium text-right">Rating</th>
                      <th className="py-3.5 px-5 font-medium text-right">Trending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {[...apps]
                      .filter((a) => a.status === 'published')
                      .sort((a, b) => Number(Boolean(b.trending)) - Number(Boolean(a.trending)) || b.clickCount - a.clickCount)
                      .map((app) => (
                        <tr key={app.id} className="hover:bg-white/[0.02]">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <AppIconTile
                                glyph={app.iconGlyph}
                                iconUrl={app.iconUrl}
                                name={app.name}
                                size="sm"
                                goldAccent={Boolean(app.trending)}
                              />
                              <div>
                                <p className="font-semibold text-[#F7F7FA]">{app.name}</p>
                                <p className="text-[11px] text-[#74747F]">{app.developerName}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs capitalize text-[#A8A8B3]">
                            {app.categorySlug.replace('-', ' ')}
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs tabular-nums text-[#F7F7FA]">
                            {formatCount(app.clickCount)}
                          </td>
                          <td className="py-3.5 px-4 text-right text-xs tabular-nums text-[#F4CF6A]">
                            {app.avgRating > 0 ? app.avgRating.toFixed(1) : '—'}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                toggleTrendingApp(app.id);
                                notify(
                                  app.trending
                                    ? `Removed ${app.name} from Trending.`
                                    : `Marked ${app.name} as Trending.`,
                                  'success',
                                );
                              }}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                                app.trending
                                  ? 'gold-button'
                                  : 'border border-white/15 text-[#A8A8B3] hover:text-[#F7F7FA]'
                              }`}
                            >
                              <Flame className="w-3.5 h-3.5" />
                              <span>{app.trending ? 'Trending' : 'Pin Trending'}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ==================== 8. REVIEWS MODERATION ==================== */}
          {section === 'reviews' && (
            <section className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#F7F7FA]">Reviews</h1>
                  <p className="text-xs text-[#A8A8B3]">
                    Moderate user ratings and comments across catalog listings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadAllReviewsAdmin()}
                  className="gold-outline-button px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reload Reviews</span>
                </button>
              </div>

              {filteredReviews.length > 0 ? (
                <div className="space-y-3">
                  {filteredReviews.map((rev) => {
                    const app = apps.find((a) => a.id === rev.appId);
                    return (
                      <div key={rev.id} className="glass-panel rounded-2xl p-5 space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#F7F7FA]">
                                {rev.userName}
                              </span>
                              <span className="text-xs text-[#F4CF6A] font-semibold tabular-nums">
                                ★ {rev.rating}/5
                              </span>
                              {app && (
                                <Link
                                  to={`/apps/${app.slug}`}
                                  className="text-xs text-[#A8A8B3] hover:text-[#F4CF6A]"
                                >
                                  on {app.name}
                                </Link>
                              )}
                            </div>
                            <p className="text-[11px] text-[#74747F]">
                              {formatDate(rev.updatedAt || rev.createdAt)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              deleteReviewAdmin(rev.appId, rev.userId);
                              notify('Review deleted and app rating recalculated.', 'info');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-rose-400/35 text-xs text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Review</span>
                          </button>
                        </div>

                        <p className="text-sm text-[#F7F7FA]/90 leading-relaxed">{rev.comment}</p>
                        {rev.developerReply && (
                          <div className="glass-subtle rounded-xl p-3 text-xs text-[#A8A8B3]">
                            <span className="font-semibold text-[#F4CF6A]">Developer reply: </span>
                            {rev.developerReply.text}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="glass-panel rounded-3xl p-12 text-center space-y-2">
                  <MessageSquareText className="w-7 h-7 text-[#74747F] mx-auto" />
                  <p className="text-sm text-[#A8A8B3]">No reviews found in Firestore yet.</p>
                </div>
              )}
            </section>
          )}

          {/* ==================== 9. REPORTS ==================== */}
          {section === 'reports' && (
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-[#F7F7FA]">Reports & Safety</h1>
                  <p className="text-xs text-[#A8A8B3]">
                    Handle broken download links, copyright takedowns, and safety flags.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'open', 'investigating', 'resolved', 'dismissed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setReportFilter(st)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize ${
                        reportFilter === st
                          ? 'maruf-active-tab text-[#F4CF6A]'
                          : 'glass-subtle text-[#A8A8B3]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredReports.length > 0 ? (
                <div className="space-y-3.5">
                  {filteredReports.map((report) => (
                    <div key={report.id} className="glass-panel rounded-2xl p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold text-[#F7F7FA]">
                            {report.appName}{' '}
                            <span className="text-xs font-normal text-[#F4CF6A]">
                              · {report.type.replace('_', ' ')}
                            </span>
                            {reports.filter((r) => r.appId === report.appId).length > 1 && (
                              <span className="ml-2 text-[11px] font-semibold text-rose-300">
                                ({reports.filter((r) => r.appId === report.appId).length} total reports)
                              </span>
                            )}
                          </h2>
                          <p className="text-xs text-[#74747F] mt-0.5">
                            By {report.reporterName} · {formatDate(report.createdAt)} · Status:{' '}
                            <span className="capitalize text-[#A8A8B3]">{report.status}</span>
                          </p>
                        </div>

                        {(report.status === 'open' || report.status === 'investigating') && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await setAppStatus(
                                  report.appId,
                                  'suspended',
                                  `Suspended from report ${report.id}`,
                                );
                                if (!res.ok) {
                                  notify(res.error || 'Failed to suspend app.', 'error');
                                  return;
                                }
                                resolveReport(
                                  report.id,
                                  'resolved',
                                  reportNotes[report.id] || 'App suspended pending review.',
                                );
                                notify(`Suspended ${report.appName} and resolved report.`, 'info');
                              }}
                              className="px-3.5 py-2 rounded-xl border border-rose-400/35 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                            >
                              Suspend App
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                resolveReport(
                                  report.id,
                                  'resolved',
                                  reportNotes[report.id] || 'Verified and resolved.',
                                );
                                notify('Report resolved.', 'success');
                              }}
                              className="gold-button px-3.5 py-2 rounded-xl text-xs font-semibold"
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                resolveReport(
                                  report.id,
                                  'dismissed',
                                  reportNotes[report.id] || 'No issue reproduced.',
                                );
                                notify('Report dismissed.', 'info');
                              }}
                              className="px-3.5 py-2 rounded-xl border border-white/15 text-xs text-[#A8A8B3] hover:text-white"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="text-sm text-[#A8A8B3] leading-relaxed">{report.details}</p>

                      {(report.status === 'open' || report.status === 'investigating') && (
                        <input
                          type="text"
                          value={reportNotes[report.id] || ''}
                          onChange={(e) =>
                            setReportNotes((p) => ({ ...p, [report.id]: e.target.value }))
                          }
                          placeholder="Resolution note (optional)"
                          className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="glass-panel rounded-3xl p-12 text-center text-sm text-[#A8A8B3]">
                  No matching reports found.
                </div>
              )}
            </section>
          )}

          {/* ==================== 10. NOTIFICATIONS ==================== */}
          {section === 'notifications' && (
            <section className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-[#F7F7FA]">Notifications</h1>
                <p className="text-xs text-[#A8A8B3]">
                  Broadcast platform updates, security advisories, or curated release highlights.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-panel rounded-3xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#F4CF6A]" />
                    <span>Publish Store Notification</span>
                  </h2>
                  <input
                    type="text"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Notification headline"
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <textarea
                    rows={3}
                    value={notifBody}
                    onChange={(e) => setNotifBody(e.target.value)}
                    placeholder="Message visible in the storefront notification bell..."
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={notifCat}
                      onChange={(e) =>
                        setNotifCat(e.target.value as 'announcement' | 'release' | 'security')
                      }
                      className="glass-input rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="announcement" className="bg-[#121216]">Announcement</option>
                      <option value="release" className="bg-[#121216]">Release Alert</option>
                      <option value="security" className="bg-[#121216]">Security Notice</option>
                    </select>
                    <input
                      type="text"
                      value={notifLink}
                      onChange={(e) => setNotifLink(e.target.value)}
                      placeholder="Optional path (e.g. /apps)"
                      className="glass-input rounded-xl px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = publishNotification({
                        title: notifTitle,
                        body: notifBody,
                        category: notifCat,
                        linkPath: notifLink,
                      });
                      if (!res.ok) {
                        notify(res.error || 'Could not publish notification.', 'error');
                        return;
                      }
                      setNotifTitle('');
                      setNotifBody('');
                      setNotifLink('');
                      notify('Notification published to all users.', 'success');
                    }}
                    className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold"
                  >
                    Send Notification
                  </button>
                </div>

                <div className="space-y-3">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className="glass-panel rounded-2xl p-4 flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-semibold text-[#F7F7FA]">{n.title}</p>
                          <p className="text-xs text-[#A8A8B3]">{n.body}</p>
                          <p className="text-[11px] text-[#74747F]">
                            {n.category} · {formatRelativeDate(n.createdAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete notification ${n.title}`}
                          onClick={() => {
                            deleteNotification(n.id);
                            notify('Notification removed.', 'info');
                          }}
                          className="text-[#74747F] hover:text-rose-400 p-1 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="glass-subtle rounded-2xl p-10 text-center text-sm text-[#A8A8B3]">
                      No notifications published yet.
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* ==================== 11. SETTINGS & AUDIT LOGS ==================== */}
          {section === 'settings' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#F7F7FA]">Settings & Security</h1>
                <p className="text-xs text-[#A8A8B3]">
                  Configure moderation domain rules, storefront headlines, and review immutable audit logs.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-panel rounded-3xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#F7F7FA]">Platform Configuration</h2>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-blocked-domains" className="text-xs font-medium text-[#A8A8B3]">
                      Blocked shortener / unsafe domains (comma-separated)
                    </label>
                    <textarea
                      id="admin-blocked-domains"
                      rows={3}
                      value={blockedInput}
                      onChange={(e) => setBlockedInput(e.target.value)}
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-banner" className="text-xs font-medium text-[#A8A8B3]">
                      Top Storefront Announcement Banner
                    </label>
                    <input
                      id="admin-banner"
                      type="text"
                      value={bannerInput}
                      onChange={(e) => setBannerInput(e.target.value)}
                      placeholder="Leave empty to hide"
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-hero-title" className="text-xs font-medium text-[#A8A8B3]">
                      Storefront Hero Headline
                    </label>
                    <input
                      id="admin-hero-title"
                      type="text"
                      value={heroTitleInput}
                      onChange={(e) => setHeroTitleInput(e.target.value)}
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-hero-sub" className="text-xs font-medium text-[#A8A8B3]">
                      Storefront Hero Subtitle
                    </label>
                    <textarea
                      id="admin-hero-sub"
                      rows={2}
                      value={heroSubtitleInput}
                      onChange={(e) => setHeroSubtitleInput(e.target.value)}
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs resize-none"
                    />
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] space-y-4">
                    <h3 className="text-sm font-semibold text-[#F4CF6A]">
                      About MARUF TECHNOLOGY
                    </h3>

                    <div className="space-y-1.5">
                      <label htmlFor="admin-about-intro" className="text-xs font-medium text-[#A8A8B3]">
                        Introduction (leave empty for default)
                      </label>
                      <textarea
                        id="admin-about-intro"
                        rows={2}
                        maxLength={600}
                        value={aboutIntroInput}
                        onChange={(e) => setAboutIntroInput(e.target.value)}
                        placeholder="Short introduction shown in Profile and About App"
                        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs resize-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="admin-about-mission" className="text-xs font-medium text-[#A8A8B3]">
                        Our Mission (optional)
                      </label>
                      <textarea
                        id="admin-about-mission"
                        rows={3}
                        maxLength={800}
                        value={aboutMissionInput}
                        onChange={(e) => setAboutMissionInput(e.target.value)}
                        placeholder="Leave empty to hide the Mission box"
                        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor="admin-support-email" className="text-xs font-medium text-[#A8A8B3]">
                          Official Contact Email
                        </label>
                        <input
                          id="admin-support-email"
                          type="email"
                          maxLength={120}
                          value={supportEmailInput}
                          onChange={(e) => setSupportEmailInput(e.target.value)}
                          placeholder="Leave empty to hide"
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="admin-official-web" className="text-xs font-medium text-[#A8A8B3]">
                          Official Website (HTTPS only)
                        </label>
                        <input
                          id="admin-official-web"
                          type="url"
                          maxLength={200}
                          value={officialWebsiteInput}
                          onChange={(e) => setOfficialWebsiteInput(e.target.value)}
                          placeholder="https://..."
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] space-y-3.5">
                    <h3 className="text-sm font-semibold text-[#F4CF6A]">
                      Discovery Defaults
                    </h3>

                    <div className="space-y-1.5">
                      <label htmlFor="admin-default-sort" className="text-xs font-medium text-[#A8A8B3]">
                        Default Storefront Sort
                      </label>
                      <select
                        id="admin-default-sort"
                        value={defaultSortInput}
                        onChange={(e) =>
                          setDefaultSortInput(e.target.value as 'popular' | 'rating' | 'recent')
                        }
                        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                      >
                        <option value="popular" className="bg-[#121216]">Most Popular</option>
                        <option value="rating" className="bg-[#121216]">Highest Rated</option>
                        <option value="recent" className="bg-[#121216]">Recently Updated</option>
                      </select>
                    </div>

                    <label className="flex items-center justify-between gap-3 text-xs text-[#F7F7FA] cursor-pointer">
                      <span>Allow Personalized Recommendations</span>
                      <input
                        type="checkbox"
                        checked={enableRecsInput}
                        onChange={(e) => setEnableRecsInput(e.target.checked)}
                        className="accent-[#D9A438] w-4 h-4 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 text-xs text-[#F7F7FA] cursor-pointer">
                      <span>Enable Release Notifications by Default</span>
                      <input
                        type="checkbox"
                        checked={defaultReleaseNotifsInput}
                        onChange={(e) => setDefaultReleaseNotifsInput(e.target.checked)}
                        className="accent-[#D9A438] w-4 h-4 cursor-pointer"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold"
                  >
                    Save Platform Settings
                  </button>
                </div>

                <div className="glass-panel rounded-3xl p-6 space-y-4">
                  <h2 className="text-base font-semibold text-[#F7F7FA]">Isolated Firebase Project</h2>
                  <p className="text-xs sm:text-sm text-[#A8A8B3] leading-relaxed">
                    {isFirebaseConfigured
                      ? `Connected exclusively to ${firebaseProjectId}. All catalog records, user profiles, reviews, download logs, and moderation states persist in Cloud Firestore.`
                      : 'Firebase configuration missing.'}
                  </p>
                  <div className="glass-subtle rounded-2xl p-4 space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#74747F]">Project ID</span>
                      <span className="font-mono text-[#F7F7FA]">{firebaseProjectId}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#74747F]">Database ID</span>
                      <span className="font-mono text-[#F7F7FA] break-all">{firestoreDatabaseId}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#74747F]">APK File Hosting</span>
                      <span className="text-[#F4CF6A]">Disabled (External HTTPS only)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Immutable Audit Trail */}
              <div className="glass-panel rounded-3xl overflow-x-auto">
                <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F7F7FA]">
                    Admin Audit Logs ({auditLogs.length})
                  </h2>
                </div>
                <table className="w-full text-left text-sm min-w-[660px]">
                  <thead className="border-b border-white/[0.08] text-xs text-[#74747F]">
                    <tr>
                      <th className="py-3 px-5 font-medium">Action</th>
                      <th className="py-3 px-4 font-medium">Summary</th>
                      <th className="py-3 px-4 font-medium">Actor</th>
                      <th className="py-3 px-5 font-medium text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {auditLogs.slice(0, 40).map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 px-5 font-mono text-xs text-[#F4CF6A] whitespace-nowrap">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#F7F7FA]/90">{log.summary}</td>
                        <td className="py-3 px-4 text-xs text-[#A8A8B3]">{log.actorName}</td>
                        <td className="py-3 px-5 text-xs text-[#74747F] text-right tabular-nums whitespace-nowrap">
                          {formatDate(log.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ==================== PROMOTION MANAGEMENT ==================== */}
          {section === 'promotions' && (
            <AdminPromotionManagement globalSearch={globalSearch} />
          )}

          {/* ==================== PAYMENT METHODS ==================== */}
          {section === 'payment-methods' && (
            <AdminPaymentMethodsPanel />
          )}

          {/* ==================== SECURITY MONITORING ==================== */}
          {section === 'security-monitor' && (
            <AdminSecurityPanel />
          )}

          {/* ==================== FIREBASE MONITORING ==================== */}
          {section === 'firebase-monitor' && (
            <AdminFirebaseMonitorPanel />
          )}

          {/* ==================== PREMIUM CONTROLS ==================== */}
          {section === 'premium-controls' && (
            <AdminPremiumManagerPanel />
          )}

          {/* ==================== SEARCH MANAGEMENT ==================== */}
          {section === 'search-management' && (
            <AdminSearchManagerPanel
              apps={apps}
              settings={settings}
              onUpdateSettings={updateSettings}
              onUpdateAppSearchMeta={updateAppSearchMetadataAdmin}
            />
          )}

          {/* ==================== 12. MAINTENANCE MODE ==================== */}
          {section === 'maintenance' && (
            <section className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-[#F7F7FA]">Maintenance Mode</h1>
                <p className="text-xs text-[#A8A8B3]">
                  Safely pause the public storefront and developer submissions while admins retain full access.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-5">
                  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl glass-subtle">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[#F7F7FA]">
                        Public Storefront Maintenance Lock
                      </p>
                      <p className="text-xs text-[#A8A8B3]">
                        When enabled, public routes display the Stay Tuned maintenance screen.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(settings.maintenanceMode)}
                      onClick={async () => {
                        const nextVal = !settings.maintenanceMode;
                        const res = await updateSettings({ ...settings, maintenanceMode: nextVal });
                        if (!res.ok) {
                          notify(res.error || 'Could not update Maintenance Mode.', 'error');
                          return;
                        }
                        notify(
                          nextVal ? 'Maintenance Mode enabled.' : 'Maintenance Mode disabled.',
                          'info',
                        );
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                        settings.maintenanceMode
                          ? 'gold-button'
                          : 'border border-white/15 text-[#A8A8B3] hover:text-[#F7F7FA]'
                      }`}
                    >
                      {settings.maintenanceMode ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4 rounded-2xl glass-subtle">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[#F7F7FA]">
                        Developer App Submissions
                      </p>
                      <p className="text-xs text-[#A8A8B3]">
                        Pause incoming developer submissions during catalog maintenance.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.submissionsOpen}
                      onClick={async () => {
                        const nextOpen = !settings.submissionsOpen;
                        const res = await updateSettings({ ...settings, submissionsOpen: nextOpen });
                        if (!res.ok) {
                          notify(res.error || 'Could not update submission status.', 'error');
                          return;
                        }
                        notify(
                          nextOpen ? 'Developer submissions opened.' : 'Developer submissions paused.',
                          'info',
                        );
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                        settings.submissionsOpen
                          ? 'gold-outline-button'
                          : 'border border-amber-400/35 text-amber-300'
                      }`}
                    >
                      {settings.submissionsOpen ? 'Open' : 'Paused'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="maint-notice" className="text-xs font-medium text-[#A8A8B3]">
                      Custom Maintenance / Storefront Notice
                    </label>
                    <textarea
                      id="maint-notice"
                      rows={3}
                      value={bannerInput}
                      onChange={(e) => setBannerInput(e.target.value)}
                      placeholder="MARUF APP STORE is undergoing scheduled catalog maintenance. We will be back shortly."
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold"
                  >
                    Save Maintenance Message
                  </button>
                </div>

                {/* Live Public Maintenance Screen Preview */}
                <div className="lg:col-span-5 glass-panel rounded-3xl p-6 flex flex-col justify-between gap-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#F4CF6A]">
                    Public Visitor Preview
                  </p>
                  <div className="gold-rimmed-panel rounded-2xl p-6 text-center space-y-3 my-auto">
                    <Wrench className="w-8 h-8 text-[#F4CF6A] mx-auto" />
                    <h2 className="text-xl font-semibold text-[#F7F7FA]">Stay Tuned!</h2>
                    <p className="text-xs text-[#A8A8B3] leading-relaxed">
                      {bannerInput.trim() ||
                        'MARUF APP STORE is temporarily paused for updates. Something amazing is coming shortly.'}
                    </p>
                  </div>
                  <p className="text-[11px] text-[#74747F] text-center">
                    {settings.maintenanceMode
                      ? 'Active now for non-admin visitors'
                      : 'Preview only — storefront is currently live'}
                  </p>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Add / Edit App Modal */}
      <QuickAddAppModal
        open={appModalOpen}
        editingApp={editingApp}
        onClose={() => {
          setAppModalOpen(false);
          setEditingApp(null);
        }}
        onCreate={(input) => submitNewApp(input)}
        onUpdate={(appId, input) => updateAppAdmin(appId, input)}
      />

      {/* Confirmed Permanent Delete Modal */}
      {confirmDeleteApp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-app-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4 border border-rose-400/30">
            <div className="space-y-1.5">
              <h2
                id="confirm-delete-app-title"
                className="text-lg font-semibold text-[#F7F7FA]"
              >
                Permanently Delete App?
              </h2>
              <p className="text-xs text-[#A8A8B3] leading-relaxed">
                This will permanently remove{' '}
                <strong className="text-[#F7F7FA]">{confirmDeleteApp.name}</strong> (
                <span className="font-mono text-[#F4CF6A]">{confirmDeleteApp.id}</span>) from
                Firestore. This action cannot be undone. Consider archiving instead if you may
                want to restore it later.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingApp}
                onClick={() => setConfirmDeleteApp(null)}
                className="glass-subtle px-4 py-2 rounded-xl text-xs font-medium text-[#A8A8B3] hover:text-[#F7F7FA]"
              >
                Cancel
              </button>
              {!(confirmDeleteApp.status === 'archived' || confirmDeleteApp.softDeleted) && (
                <button
                  type="button"
                  disabled={deletingApp}
                  onClick={async () => {
                    const target = confirmDeleteApp;
                    setDeletingApp(true);
                    const res = await archiveAppListing(
                      target.id,
                      'Archived instead of permanent deletion',
                    );
                    setDeletingApp(false);
                    setConfirmDeleteApp(null);
                    if (res.ok) {
                      notify(`Archived ${target.name} safely.`, 'info');
                    } else {
                      notify(res.error || 'Failed to archive app.', 'error');
                    }
                  }}
                  className="px-4 py-2 rounded-xl border border-amber-400/40 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
                >
                  Archive Instead
                </button>
              )}
              <button
                type="button"
                disabled={deletingApp}
                onClick={async () => {
                  const target = confirmDeleteApp;
                  setDeletingApp(true);
                  const res = await deleteAppListing(target.id);
                  setDeletingApp(false);
                  setConfirmDeleteApp(null);
                  if (res.ok) {
                    notify(`Permanently deleted ${target.name}.`, 'info');
                  } else {
                    notify(res.error || 'Failed to delete app.', 'error');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-500/20 border border-rose-400/50 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
              >
                {deletingApp ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
