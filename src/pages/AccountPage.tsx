import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  Code2,
  Download,
  ExternalLink,
  HelpCircle,
  Info,
  LogOut,
  Moon,
  Settings,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { BRAND } from '../config/brand';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { getInstalledAppVersion } from '../utils/appVersion';
import { formatDate, formatRelativeDate } from '../utils/catalog';
import { toSafeInternalPath } from '../utils/urlValidator';
import {
  filterVisibleNotifications,
  loadUserPreferences,
  PREFS_UPDATED_EVENT,
} from '../utils/userPreferences';
import { AppIconTile } from '../components/apps/AppIconTile';
import { MarufLogoMark } from '../components/brand/MarufLogoMark';
import { AboutAppSection } from '../components/brand/AboutAppSection';
import { DiscoverySettingsPanel } from '../components/settings/DiscoverySettingsPanel';
import { UserCollectionsSection } from '../components/account/UserCollectionsSection';

type ProfilePanel =
  | 'downloads'
  | 'saved'
  | 'reviews'
  | 'notifications'
  | 'settings'
  | 'about'
  | null;

interface ProfileCardModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

function ProfileCardModal({
  open,
  title,
  subtitle,
  icon,
  onClose,
  children,
}: ProfileCardModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-stretch sm:items-center justify-center p-2 sm:p-6 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-card-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gold-rimmed-panel w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-3xl rounded-[24px] sm:rounded-[28px] flex flex-col overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.75)] page-enter">
        {/* Sticky Full-Screen Card Header */}
        <header className="shrink-0 px-3.5 sm:px-6 py-3 sm:py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-black/30 backdrop-blur-md">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Profile"
              className="w-10 h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-[#D9A438]/15 border border-[#F4CF6A]/35 flex items-center justify-center text-[#F4CF6A] shrink-0">
              {icon}
            </div>
            <div className="min-w-0">
              <h2
                id="profile-card-modal-title"
                className="font-display text-base sm:text-xl font-bold text-[#F7F7FA] truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] sm:text-xs text-[#A8A8B3] truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-10 h-10 rounded-full glass-subtle flex items-center justify-center text-[#A8A8B3] hover:text-[#F7F7FA] hover:border-white/30 transition-colors shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </header>

        {/* Scrollable Full-Screen Card Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function AccountPage() {
  const { user, signOut } = useAuth();
  const {
    apps,
    reviews,
    wishlists,
    downloadLogs,
    notifications,
    settings,
    toggleWishlist,
  } = useStore();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [openPanel, setOpenPanel] = useState<ProfilePanel>(null);
  const [prefsTick, setPrefsTick] = useState(0);
  const appVersion = useMemo(() => getInstalledAppVersion(), []);

  useEffect(() => {
    const sync = () => setPrefsTick((t) => t + 1);
    window.addEventListener(PREFS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, sync);
  }, []);

  const visibleNotifications = useMemo(() => {
    const prefs = loadUserPreferences({
      appUpdateNotifications: settings.defaultReleaseNotifications !== false,
    });
    return filterVisibleNotifications(notifications, prefs);
  }, [notifications, settings.defaultReleaseNotifications, prefsTick]);

  const openCardPanel = (panel: Exclude<ProfilePanel, null>) => {
    setOpenPanel(panel);
  };

  const closeCardPanel = () => setOpenPanel(null);

  const renderSettingsCardContent = () => (
    <div className="space-y-6">
      <div className="glass-subtle rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-[#F7F7FA]">Appearance</h3>
          <p className="text-xs text-[#A8A8B3]">
            Switch between Obsidian Dark and Pearl Light modes.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="gold-outline-button px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 shrink-0 min-h-[40px]"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>

      <DiscoverySettingsPanel />

      {user && (
        <div className="pt-5 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
              {user.role === 'user' ? 'Become a Developer' : 'Developer Console'}
            </h3>
            <p className="text-xs text-[#A8A8B3]">
              {user.role === 'user'
                ? 'Create your Developer Profile anytime and start submitting Android apps for review.'
                : 'Manage your studio profile, app submissions, updates, and promotion campaigns.'}
            </p>
          </div>

          <Link
            to="/developer"
            onClick={closeCardPanel}
            className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto shrink-0 min-h-[40px]"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{user.role === 'user' ? 'Become a Developer' : 'Open Developer Console'}</span>
          </Link>
        </div>
      )}
    </div>
  );

  if (!user) {
    return (
      <div className="max-w-[680px] mx-auto px-3.5 sm:px-6 pt-4 sm:pt-12 space-y-4 sm:space-y-6 page-enter">
        <section className="maruf-hero-surface rounded-[20px] sm:rounded-[28px] p-5 sm:p-10 text-center space-y-3.5 sm:space-y-5 relative overflow-hidden">
          <div className="flex flex-col items-center gap-2 sm:gap-3">
            <span className="scale-[0.76] sm:scale-100 -my-2 sm:my-0 inline-flex">
              <MarufLogoMark size={78} className="drop-shadow-[0_0_28px_rgba(244,207,106,0.55)]" />
            </span>
            <h1 className="font-display text-lg sm:text-3xl font-bold text-[#F7F7FA]">
              Welcome to MARUF
            </h1>
            <p className="text-xs sm:text-sm text-[#A8A8B3] max-w-md mx-auto leading-snug sm:leading-normal">
              Sign in to access your saved apps, external download history, reviews, and developer verification status.
            </p>
          </div>
          <Link
            to="/auth"
            className="gold-button inline-flex px-5 py-2.5 sm:px-7 sm:py-3 rounded-full text-xs sm:text-sm font-bold"
          >
            Sign In / Create Account
          </Link>
        </section>

        <div className="glass-panel rounded-[20px] sm:rounded-[26px] px-3.5 sm:px-6 py-1 sm:py-2 divide-y divide-white/[0.08]">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full py-3.5 sm:py-4 flex items-center gap-3 sm:gap-3.5 text-left hover:text-[#F4CF6A] transition-colors min-h-[44px]"
          >
            {theme === 'dark' ? (
              <Sun className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            ) : (
              <Moon className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            )}
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </button>

          <Link
            to="/developer"
            className="w-full py-3.5 sm:py-4 flex items-center gap-3 sm:gap-3.5 hover:text-[#F4CF6A] transition-colors min-h-[44px]"
          >
            <Code2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Developer Console
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </Link>

          <button
            type="button"
            onClick={() => openCardPanel('settings')}
            className="w-full py-3.5 sm:py-4 flex items-center gap-3 sm:gap-3.5 text-left hover:text-[#F4CF6A] transition-colors min-h-[44px]"
          >
            <Settings className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Settings
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </button>

          <button
            type="button"
            onClick={() => openCardPanel('about')}
            className="w-full py-3.5 sm:py-4 flex items-center gap-3 sm:gap-3.5 text-left hover:text-[#F4CF6A] transition-colors min-h-[44px]"
          >
            <Info className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              About {BRAND.name}
            </span>
            <span
              data-testid="app-version"
              className="font-mono text-[11px] text-[#F4CF6A] tabular-nums"
            >
              v{appVersion}
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </button>

          <Link
            to="/policy"
            className="w-full py-3.5 sm:py-4 flex items-center gap-3 sm:gap-3.5 hover:text-[#F4CF6A] transition-colors min-h-[44px]"
          >
            <HelpCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Help &amp; Support
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => openCardPanel('about')}
          className="w-full glass-subtle rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-[#F4CF6A]/40 transition-colors"
        >
          <div className="min-w-0">
            <p className="text-[11px] text-[#A8A8B3]">Developed By</p>
            <p
              data-testid="developer-name"
              className="font-display text-xs sm:text-sm font-bold text-[#F7F7FA] truncate"
            >
              {BRAND.developerName}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#F4CF6A] inline-flex items-center gap-1 shrink-0">
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <ProfileCardModal
          open={openPanel === 'settings'}
          title="Settings"
          subtitle="Appearance, discovery preferences & privacy"
          icon={<Settings className="w-4.5 h-4.5" />}
          onClose={closeCardPanel}
        >
          {renderSettingsCardContent()}
        </ProfileCardModal>

        <ProfileCardModal
          open={openPanel === 'about'}
          title={`About ${BRAND.name}`}
          subtitle={`Version v${appVersion} · ${BRAND.developerName}`}
          icon={<Info className="w-4.5 h-4.5" />}
          onClose={closeCardPanel}
        >
          <AboutAppSection variant="profile" isAdmin={false} />
        </ProfileCardModal>
      </div>
    );
  }

  const initials = user.displayName
    ? user.displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'M';

  const savedItems = wishlists[user.uid] || [];
  const historyItems = downloadLogs.filter((d) => d.userId === user.uid);
  const myReviews = reviews.filter((r) => r.userId === user.uid);
  const roleBadge =
    user.role === 'admin'
      ? 'ADMIN'
      : user.role === 'developer' || user.developerStatus === 'approved'
        ? 'DEVELOPER'
        : 'MEMBER';

  return (
    <div className="max-w-[760px] mx-auto px-3.5 sm:px-6 pt-3 sm:pt-8 space-y-4 sm:space-y-6 page-enter">
      {/* Centered Glowing Gold-Ring Profile Hero */}
      <section className="relative pt-1 sm:pt-2 pb-1 sm:pb-2 text-center space-y-3 sm:space-y-4">
        <button
          type="button"
          aria-label="Open settings"
          onClick={() => openCardPanel('settings')}
          className="absolute right-0 top-1 w-10 h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
        >
          <Settings className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
        </button>

        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="w-20 h-20 sm:w-32 sm:h-32 rounded-full p-[3px] bg-gradient-to-b from-[#FFF2BF] via-[#E0AD3E] to-[#8C5E0A] shadow-[0_0_40px_-4px_rgba(244,207,106,0.55)]">
              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#23201B] to-[#0B0B0E] flex items-center justify-center font-display text-2xl sm:text-4xl font-bold text-[#F4CF6A]">
                {initials}
              </div>
            </div>
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 sm:px-3 py-0.5 rounded-full gold-button text-[9px] sm:text-[10px] font-bold tracking-[0.1em] whitespace-nowrap">
              {roleBadge}
            </span>
          </div>

          <h1 className="font-display text-lg sm:text-3xl font-bold text-[#F7F7FA] mt-4 sm:mt-5">
            {user.displayName}
          </h1>
          <p className="text-[11px] sm:text-sm text-[#A8A8B3] mt-0.5">{user.email}</p>
        </div>

        {/* Gold-Rimmed 3-Column Glass Stats Bar (each stat opens its full-screen card) */}
        <div className="gold-rimmed-panel rounded-[18px] sm:rounded-[22px] py-2.5 sm:py-4 px-2 grid grid-cols-3 divide-x divide-white/[0.1] mt-3 sm:mt-4">
          <button
            type="button"
            onClick={() => openCardPanel('saved')}
            className="flex flex-col items-center gap-0.5 px-2 py-1 hover:opacity-90 transition-opacity min-h-[44px]"
          >
            <Bookmark className="w-4 h-4 text-[#F4CF6A] mb-0.5" />
            <span className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] tabular-nums">
              {savedItems.length}
            </span>
            <span className="text-[11px] text-[#A8A8B3]">Saved</span>
          </button>

          <button
            type="button"
            onClick={() => openCardPanel('downloads')}
            className="flex flex-col items-center gap-0.5 px-2 py-1 hover:opacity-90 transition-opacity min-h-[44px]"
          >
            <Download className="w-4 h-4 text-[#F4CF6A] mb-0.5" />
            <span className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] tabular-nums">
              {historyItems.length}
            </span>
            <span className="text-[11px] text-[#A8A8B3]">Downloads</span>
          </button>

          <button
            type="button"
            onClick={() => openCardPanel('reviews')}
            className="flex flex-col items-center gap-0.5 px-2 py-1 hover:opacity-90 transition-opacity min-h-[44px]"
          >
            <Star className="w-4 h-4 text-[#F4CF6A] fill-[#F4CF6A]/40 mb-0.5" />
            <span className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] tabular-nums">
              {myReviews.length}
            </span>
            <span className="text-[11px] text-[#A8A8B3]">Reviews</span>
          </button>
        </div>
      </section>

      {/* Gold-Icon Profile Menu List — each section opens as a Full-Screen Card */}
      <section className="glass-panel rounded-[26px] px-4 sm:px-6 py-1.5 divide-y divide-white/[0.08]">
        {[
          {
            id: 'downloads' as const,
            label: 'My Downloads',
            icon: Download,
            count: historyItems.length > 0 ? historyItems.length : undefined,
          },
          {
            id: 'saved' as const,
            label: 'Saved Apps',
            icon: Bookmark,
            count: savedItems.length > 0 ? savedItems.length : undefined,
          },
          {
            id: 'reviews' as const,
            label: 'My Reviews',
            icon: Star,
            count: myReviews.length > 0 ? myReviews.length : undefined,
          },
          {
            id: 'notifications' as const,
            label: 'Notifications',
            icon: Bell,
            count: visibleNotifications.length > 0 ? visibleNotifications.length : undefined,
            alert: visibleNotifications.length > 0,
          },
          {
            id: 'settings' as const,
            label: 'Settings',
            icon: Settings,
          },
          {
            id: 'about' as const,
            label: `About ${BRAND.name}`,
            icon: Info,
            metaText: `v${appVersion}`,
          },
        ].map((row) => {
          const Icon = row.icon;
          const active = openPanel === row.id;
          return (
            <button
              key={row.id}
              type="button"
              onClick={() => openCardPanel(row.id)}
              aria-haspopup="dialog"
              aria-expanded={active}
              className="w-full py-3.5 sm:py-4 flex items-center gap-3.5 text-left group min-h-[48px]"
            >
              <Icon className="w-5 h-5 text-[#F4CF6A] shrink-0" strokeWidth={1.9} />
              <span
                className={`text-sm sm:text-[15px] font-medium flex-1 transition-colors ${
                  active ? 'text-[#F4CF6A]' : 'text-[#F7F7FA] group-hover:text-[#F4CF6A]'
                }`}
              >
                {row.label}
              </span>
              {row.metaText && (
                <span
                  data-testid="app-version"
                  className="font-mono text-[11px] text-[#F4CF6A] tabular-nums"
                >
                  {row.metaText}
                </span>
              )}
              {row.count !== undefined && (
                <span
                  className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums ${
                    row.alert
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/[0.08] text-[#F4CF6A]'
                  }`}
                >
                  {row.count}
                </span>
              )}
              <ArrowRight className="w-4 h-4 text-[#A8A8B3] group-hover:translate-x-0.5 group-hover:text-[#F4CF6A] transition-transform" />
            </button>
          );
        })}

        <Link
          to="/developer"
          className="w-full py-3.5 sm:py-4 flex items-center gap-3.5 group min-h-[48px]"
        >
          <Code2 className="w-5 h-5 text-[#F4CF6A] shrink-0" strokeWidth={1.9} />
          <span className="text-sm sm:text-[15px] font-medium text-[#F7F7FA] group-hover:text-[#F4CF6A] flex-1 transition-colors">
            Developer Console
          </span>
          <ArrowRight className="w-4 h-4 text-[#A8A8B3] group-hover:translate-x-0.5 group-hover:text-[#F4CF6A] transition-transform" />
        </Link>

        {user.role === 'admin' && (
          <Link
            to="/admin"
            className="w-full py-3.5 sm:py-4 flex items-center gap-3.5 group min-h-[48px]"
          >
            <ShieldCheck className="w-5 h-5 text-[#F4CF6A] shrink-0" strokeWidth={1.9} />
            <span className="text-sm sm:text-[15px] font-medium text-[#F4CF6A] flex-1">
              Admin Console
            </span>
            <ArrowRight className="w-4 h-4 text-[#F4CF6A] group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}

        <Link
          to="/policy"
          className="w-full py-3.5 sm:py-4 flex items-center gap-3.5 group min-h-[48px]"
        >
          <HelpCircle className="w-5 h-5 text-[#F4CF6A] shrink-0" strokeWidth={1.9} />
          <span className="text-sm sm:text-[15px] font-medium text-[#F7F7FA] group-hover:text-[#F4CF6A] flex-1 transition-colors">
            Help &amp; Support
          </span>
          <ArrowRight className="w-4 h-4 text-[#A8A8B3] group-hover:translate-x-0.5 group-hover:text-[#F4CF6A] transition-transform" />
        </Link>
      </section>

      {/* Sign Out Button */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={async () => {
            await signOut();
            notify('Signed out.', 'info');
            navigate('/');
          }}
          className="px-6 py-2.5 rounded-full glass-subtle text-xs font-semibold text-[#F7F7FA] hover:text-rose-300 hover:border-rose-400/40 transition-colors inline-flex items-center gap-2 min-h-[42px]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Compact Developer Identity Strip -> opens Full-Screen About Card */}
      <button
        type="button"
        onClick={() => openCardPanel('about')}
        className="w-full glass-subtle rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:border-[#F4CF6A]/40 transition-colors"
      >
        <div className="min-w-0">
          <p className="text-[11px] text-[#A8A8B3]">Developed By</p>
          <p
            data-testid="developer-name"
            className="font-display text-xs sm:text-sm font-bold text-[#F7F7FA] truncate"
          >
            {BRAND.developerName}
          </p>
        </div>
        <span className="text-xs font-semibold text-[#F4CF6A] inline-flex items-center gap-1 shrink-0">
          <span>About App</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </button>

      {/* Full-Screen Card Modals for Every Profile Section */}
      <ProfileCardModal
        open={openPanel === 'downloads'}
        title="My Downloads"
        subtitle={`${historyItems.length} outbound redirect${historyItems.length === 1 ? '' : 's'}`}
        icon={<Download className="w-4.5 h-4.5" />}
        onClose={closeCardPanel}
      >
        {historyItems.length > 0 ? (
          <div className="divide-y divide-white/[0.08]">
            {historyItems.map((entry) => {
              const matched = apps.find((a) => a.id === entry.appId);
              return (
                <div
                  key={entry.id}
                  className="py-3.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIconTile
                      glyph={matched?.iconGlyph || 'download'}
                      iconUrl={matched?.iconUrl}
                      name={entry.appName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/apps/${entry.appSlug}`}
                        onClick={closeCardPanel}
                        className="font-semibold text-[#F7F7FA] hover:text-[#F4CF6A] inline-flex items-center gap-1.5 truncate max-w-full"
                      >
                        <span className="truncate">{entry.appName}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#A8A8B3] shrink-0" />
                      </Link>
                      <p className="text-xs text-[#A8A8B3] truncate">
                        v{entry.versionName} · {entry.hostDomain}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-[#74747F] shrink-0 tabular-nums">
                    {formatDate(entry.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 text-center space-y-3">
            <Download className="w-9 h-9 text-[#F4CF6A] mx-auto opacity-80" />
            <p className="text-sm font-semibold text-[#F7F7FA]">No external download links opened yet</p>
            <p className="text-xs text-[#A8A8B3] max-w-xs mx-auto">
              Apps you launch to their authorized download page will appear here for quick access.
            </p>
            <Link
              to="/explore"
              onClick={closeCardPanel}
              className="gold-button inline-flex px-5 py-2.5 rounded-full text-xs font-semibold"
            >
              Explore Apps
            </Link>
          </div>
        )}
      </ProfileCardModal>

      <ProfileCardModal
        open={openPanel === 'saved'}
        title="Saved Apps"
        subtitle={`${savedItems.length} bookmarked listing${savedItems.length === 1 ? '' : 's'}`}
        icon={<Bookmark className="w-4.5 h-4.5" />}
        onClose={closeCardPanel}
      >
        {savedItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {savedItems.map((item) => {
              const target = apps.find((a) => a.id === item.appId);
              return (
                <div
                  key={item.appId}
                  className="glass-subtle rounded-2xl p-3.5 flex items-center gap-3"
                >
                  <AppIconTile
                    glyph={item.iconGlyph}
                    iconUrl={target?.iconUrl || item.iconUrl}
                    name={item.name}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/apps/${item.slug}`}
                      onClick={closeCardPanel}
                      className="text-sm font-semibold text-[#F7F7FA] hover:text-[#F4CF6A] truncate block"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-[#A8A8B3] truncate">{item.developerName}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name} from saved apps`}
                    onClick={() => {
                      if (target) toggleWishlist(target);
                    }}
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#A8A8B3] hover:text-rose-400 hover:bg-white/[0.04] transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 text-center space-y-3">
            <Bookmark className="w-9 h-9 text-[#F4CF6A] mx-auto opacity-80" />
            <p className="text-sm font-semibold text-[#F7F7FA]">Your saved list is empty</p>
            <p className="text-xs text-[#A8A8B3] max-w-xs mx-auto">
              Bookmark apps while browsing to save them right here.
            </p>
            <Link
              to="/explore"
              onClick={closeCardPanel}
              className="gold-button inline-flex px-5 py-2.5 rounded-full text-xs font-semibold"
            >
              Browse Catalog
            </Link>
          </div>
        )}
        <UserCollectionsSection />
      </ProfileCardModal>

      <ProfileCardModal
        open={openPanel === 'reviews'}
        title="My Reviews"
        subtitle={`${myReviews.length} review${myReviews.length === 1 ? '' : 's'} submitted`}
        icon={<Star className="w-4.5 h-4.5" />}
        onClose={closeCardPanel}
      >
        {myReviews.length > 0 ? (
          <div className="space-y-3.5">
            {myReviews.map((review) => {
              const target = apps.find((a) => a.id === review.appId);
              return (
                <div
                  key={review.id}
                  className="glass-subtle rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    {target ? (
                      <Link
                        to={`/apps/${target.slug}`}
                        onClick={closeCardPanel}
                        className="text-sm font-semibold text-[#F7F7FA] hover:text-[#F4CF6A] truncate"
                      >
                        {target.name}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold text-[#F7F7FA]">App listing</span>
                    )}
                    <span className="text-xs text-[#F4CF6A] inline-flex items-center gap-1 tabular-nums shrink-0">
                      <Star className="w-3.5 h-3.5 fill-[#F4CF6A]" />
                      <span>{review.rating}.0</span>
                      <span className="text-[#74747F] ml-1">· {formatDate(review.createdAt)}</span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#A8A8B3] leading-relaxed">
                    {review.comment}
                  </p>
                  {review.developerReply && (
                    <div className="pt-2 border-t border-white/[0.06] text-xs space-y-0.5">
                      <p className="text-[11px] font-semibold text-[#F4CF6A]">Developer Reply</p>
                      <p className="text-[#A8A8B3]">{review.developerReply.text}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 text-center space-y-3">
            <Star className="w-9 h-9 text-[#F4CF6A] mx-auto opacity-80" />
            <p className="text-sm font-semibold text-[#F7F7FA]">No reviews posted yet</p>
            <p className="text-xs text-[#A8A8B3] max-w-xs mx-auto">
              Share feedback on apps you have tried from any app details page.
            </p>
          </div>
        )}
      </ProfileCardModal>

      <ProfileCardModal
        open={openPanel === 'notifications'}
        title="Notifications"
        subtitle={`${visibleNotifications.length} update${visibleNotifications.length === 1 ? '' : 's'}`}
        icon={<Bell className="w-4.5 h-4.5" />}
        onClose={closeCardPanel}
      >
        {visibleNotifications.length > 0 ? (
          <div className="space-y-3">
            {visibleNotifications.map((item) => {
              const safePath = toSafeInternalPath(item.linkPath);
              return (
                <div
                  key={item.id}
                  className="glass-subtle rounded-2xl p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F7F7FA] truncate">{item.title}</p>
                    <span className="text-[11px] text-[#74747F] shrink-0">
                      {item.category} · {formatRelativeDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#A8A8B3] leading-relaxed">{item.body}</p>
                  {safePath && (
                    <Link
                      to={safePath}
                      onClick={closeCardPanel}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4CF6A] hover:underline pt-1"
                    >
                      <span>Open link</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-16 text-center space-y-2">
            <Bell className="w-9 h-9 text-[#F4CF6A] mx-auto opacity-80" />
            <p className="text-sm font-semibold text-[#F7F7FA]">You’re all caught up</p>
            <p className="text-xs text-[#A8A8B3]">No active alerts or release notices right now.</p>
          </div>
        )}
      </ProfileCardModal>

      <ProfileCardModal
        open={openPanel === 'settings'}
        title="Settings"
        subtitle="Appearance, discovery preferences, privacy & account data"
        icon={<Settings className="w-4.5 h-4.5" />}
        onClose={closeCardPanel}
      >
        {renderSettingsCardContent()}
      </ProfileCardModal>

      <ProfileCardModal
        open={openPanel === 'about'}
        title={`About ${BRAND.name}`}
        subtitle={`Version v${appVersion} · ${BRAND.developerName}`}
        icon={<Info className="w-4.5 h-4.5" />}
        onClose={closeCardPanel}
      >
        <AboutAppSection variant="profile" isAdmin={user.role === 'admin'} />
      </ProfileCardModal>
    </div>
  );
}
