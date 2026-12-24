import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Bookmark,
  Code2,
  Download,
  ExternalLink,
  HelpCircle,
  LogOut,
  Moon,
  Settings,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { formatDate, formatRelativeDate } from '../utils/catalog';
import {
  filterVisibleNotifications,
  loadUserPreferences,
  PREFS_UPDATED_EVENT,
} from '../utils/userPreferences';
import { AppIconTile } from '../components/apps/AppIconTile';
import { MarufLogoMark } from '../components/brand/MarufLogoMark';
import { AboutAppSection } from '../components/brand/AboutAppSection';
import { DiscoverySettingsPanel } from '../components/settings/DiscoverySettingsPanel';

type ProfilePanel = 'downloads' | 'saved' | 'reviews' | 'notifications' | 'settings' | null;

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
  const [guestSettingsOpen, setGuestSettingsOpen] = useState(false);
  const [prefsTick, setPrefsTick] = useState(0);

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

  const togglePanel = (panel: Exclude<ProfilePanel, null>) => {
    setOpenPanel((prev) => (prev === panel ? null : panel));
  };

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
            className="w-full py-3 sm:py-4 flex items-center gap-3 sm:gap-3.5 text-left hover:text-[#F4CF6A] transition-colors"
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
            className="w-full py-3 sm:py-4 flex items-center gap-3 sm:gap-3.5 hover:text-[#F4CF6A] transition-colors"
          >
            <Code2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Developer Console
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </Link>

          <button
            type="button"
            aria-expanded={guestSettingsOpen}
            onClick={() => setGuestSettingsOpen((v) => !v)}
            className="w-full py-3 sm:py-4 flex items-center gap-3 sm:gap-3.5 text-left hover:text-[#F4CF6A] transition-colors"
          >
            <Settings className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Settings
            </span>
            <ArrowRight
              className={`w-4 h-4 text-[#A8A8B3] transition-transform ${
                guestSettingsOpen ? 'rotate-90 text-[#F4CF6A]' : ''
              }`}
            />
          </button>

          <Link
            to="/policy"
            className="w-full py-3 sm:py-4 flex items-center gap-3 sm:gap-3.5 hover:text-[#F4CF6A] transition-colors"
          >
            <HelpCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0" />
            <span className="text-[13px] sm:text-sm font-medium text-[#F7F7FA] flex-1">
              Help & Support
            </span>
            <ArrowRight className="w-4 h-4 text-[#A8A8B3]" />
          </Link>
        </div>

        {guestSettingsOpen && (
          <section className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-5 page-enter">
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              Discovery & Privacy Settings
            </h2>
            <DiscoverySettingsPanel />
          </section>
        )}

        <AboutAppSection variant="profile" isAdmin={false} />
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
      {/* Centered Glowing Gold-Ring Profile Hero matching Panel 5 */}
      <section className="relative pt-1 sm:pt-2 pb-1 sm:pb-2 text-center space-y-3 sm:space-y-4">
        <button
          type="button"
          aria-label="Open settings"
          onClick={() => togglePanel('settings')}
          className="absolute right-0 top-1 w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
        >
          <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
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

        {/* Gold-Rimmed 3-Column Glass Stats Bar matching Panel 5 */}
        <div className="gold-rimmed-panel rounded-[18px] sm:rounded-[22px] py-2.5 sm:py-4 px-2 grid grid-cols-3 divide-x divide-white/[0.1] mt-3 sm:mt-4">
          <button
            type="button"
            onClick={() => togglePanel('saved')}
            className="flex flex-col items-center gap-0.5 px-2 hover:opacity-90 transition-opacity"
          >
            <Bookmark className="w-4 h-4 text-[#F4CF6A] mb-0.5" />
            <span className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] tabular-nums">
              {savedItems.length}
            </span>
            <span className="text-[11px] text-[#A8A8B3]">Saved</span>
          </button>

          <button
            type="button"
            onClick={() => togglePanel('downloads')}
            className="flex flex-col items-center gap-0.5 px-2 hover:opacity-90 transition-opacity"
          >
            <Download className="w-4 h-4 text-[#F4CF6A] mb-0.5" />
            <span className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] tabular-nums">
              {historyItems.length}
            </span>
            <span className="text-[11px] text-[#A8A8B3]">Downloads</span>
          </button>

          <button
            type="button"
            onClick={() => togglePanel('reviews')}
            className="flex flex-col items-center gap-0.5 px-2 hover:opacity-90 transition-opacity"
          >
            <Star className="w-4 h-4 text-[#F4CF6A] fill-[#F4CF6A]/40 mb-0.5" />
            <span className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] tabular-nums">
              {myReviews.length}
            </span>
            <span className="text-[11px] text-[#A8A8B3]">Reviews</span>
          </button>
        </div>
      </section>

      {/* Gold-Icon Disclosure Menu List matching Panel 5 */}
      <section className="glass-panel rounded-[26px] px-4 sm:px-6 py-1.5 divide-y divide-white/[0.08]">
        {[
          {
            id: 'downloads' as const,
            label: 'My Downloads',
            icon: Download,
            badge: historyItems.length > 0 ? historyItems.length : undefined,
          },
          {
            id: 'saved' as const,
            label: 'Saved Apps',
            icon: Bookmark,
            badge: savedItems.length > 0 ? savedItems.length : undefined,
          },
          {
            id: 'reviews' as const,
            label: 'My Reviews',
            icon: Star,
            badge: myReviews.length > 0 ? myReviews.length : undefined,
          },
          {
            id: 'notifications' as const,
            label: 'Notifications',
            icon: Bell,
            badge: visibleNotifications.length > 0 ? visibleNotifications.length : undefined,
            alert: visibleNotifications.length > 0,
          },
          {
            id: 'settings' as const,
            label: 'Settings',
            icon: Settings,
          },
        ].map((row) => {
          const Icon = row.icon;
          const active = openPanel === row.id;
          return (
            <button
              key={row.id}
              type="button"
              onClick={() => togglePanel(row.id)}
              aria-expanded={active}
              className="w-full py-4 flex items-center gap-3.5 text-left group"
            >
              <Icon className="w-5 h-5 text-[#F4CF6A] shrink-0" strokeWidth={1.9} />
              <span
                className={`text-sm sm:text-[15px] font-medium flex-1 transition-colors ${
                  active ? 'text-[#F4CF6A]' : 'text-[#F7F7FA] group-hover:text-[#F4CF6A]'
                }`}
              >
                {row.label}
              </span>
              {row.badge !== undefined && (
                <span
                  className={`min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums ${
                    row.alert
                      ? 'bg-rose-500 text-white'
                      : 'bg-white/[0.08] text-[#F4CF6A]'
                  }`}
                >
                  {row.badge}
                </span>
              )}
              <ArrowRight
                className={`w-4 h-4 text-[#A8A8B3] transition-transform ${
                  active ? 'rotate-90 text-[#F4CF6A]' : 'group-hover:translate-x-0.5 group-hover:text-[#F4CF6A]'
                }`}
              />
            </button>
          );
        })}

        <Link
          to="/developer"
          className="w-full py-4 flex items-center gap-3.5 group"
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
            className="w-full py-4 flex items-center gap-3.5 group"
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
          className="w-full py-4 flex items-center gap-3.5 group"
        >
          <HelpCircle className="w-5 h-5 text-[#F4CF6A] shrink-0" strokeWidth={1.9} />
          <span className="text-sm sm:text-[15px] font-medium text-[#F7F7FA] group-hover:text-[#F4CF6A] flex-1 transition-colors">
            Help & Support
          </span>
          <ArrowRight className="w-4 h-4 text-[#A8A8B3] group-hover:translate-x-0.5 group-hover:text-[#F4CF6A] transition-transform" />
        </Link>
      </section>

      {/* Expandable Active Detail Panel */}
      {openPanel === 'downloads' && (
        <section className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-4 page-enter">
          <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">My Downloads</h2>
          {historyItems.length > 0 ? (
            <div className="divide-y divide-white/[0.08]">
              {historyItems.map((entry) => (
                <div key={entry.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/apps/${entry.appSlug}`}
                      className="font-medium text-[#F7F7FA] hover:text-[#F4CF6A] inline-flex items-center gap-1.5 truncate"
                    >
                      <span>{entry.appName}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#A8A8B3]" />
                    </Link>
                    <p className="text-xs text-[#A8A8B3]">
                      v{entry.versionName} · {entry.hostDomain}
                    </p>
                  </div>
                  <span className="text-xs text-[#74747F] shrink-0 tabular-nums">
                    {formatDate(entry.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#A8A8B3]">No external download links opened yet.</p>
          )}
        </section>
      )}

      {openPanel === 'saved' && (
        <section className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-4 page-enter">
          <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">Saved Apps</h2>
          {savedItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {savedItems.map((item) => {
                const target = apps.find((a) => a.id === item.appId);
                return (
                  <div key={item.appId} className="glass-subtle rounded-2xl p-3.5 flex items-center gap-3">
                    <AppIconTile
                      glyph={item.iconGlyph}
                      iconUrl={target?.iconUrl || item.iconUrl}
                      name={item.name}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/apps/${item.slug}`}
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
                      className="text-[#A8A8B3] hover:text-rose-400 p-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#A8A8B3]">Your saved list is empty. Bookmark apps to find them here.</p>
          )}
        </section>
      )}

      {openPanel === 'reviews' && (
        <section className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-4 page-enter">
          <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">My Reviews</h2>
          {myReviews.length > 0 ? (
            <div className="space-y-3">
              {myReviews.map((review) => {
                const target = apps.find((a) => a.id === review.appId);
                return (
                  <div key={review.id} className="glass-subtle rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F7F7FA]">
                        {target?.name || 'App listing'}
                      </span>
                      <span className="text-xs text-[#F4CF6A] inline-flex items-center gap-1 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#F4CF6A]" />
                        {review.rating}.0
                      </span>
                    </div>
                    <p className="text-xs text-[#A8A8B3] leading-relaxed">{review.comment}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#A8A8B3]">You haven’t posted any reviews yet.</p>
          )}
        </section>
      )}

      {openPanel === 'notifications' && (
        <section className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-4 page-enter">
          <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">Notifications</h2>
          {visibleNotifications.length > 0 ? (
            <div className="space-y-3">
              {visibleNotifications.map((item) => (
                <div key={item.id} className="glass-subtle rounded-2xl p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F7F7FA] truncate">{item.title}</p>
                    <span className="text-[11px] text-[#74747F] shrink-0">
                      {formatRelativeDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A8A8B3] leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#A8A8B3]">You’re all caught up.</p>
          )}
        </section>
      )}

      {openPanel === 'settings' && (
        <section className="glass-panel rounded-[24px] p-5 sm:p-6 space-y-6 page-enter">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">Appearance</h2>
              <p className="text-xs text-[#A8A8B3]">Switch between Obsidian Dark and Pearl Light modes.</p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="gold-outline-button px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
          </div>

          <DiscoverySettingsPanel />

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
              className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto shrink-0"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{user.role === 'user' ? 'Become a Developer' : 'Open Developer Console'}</span>
            </Link>
          </div>
        </section>
      )}

      {/* Sign Out Button */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={async () => {
            await signOut();
            notify('Signed out.', 'info');
            navigate('/');
          }}
          className="px-6 py-2.5 rounded-full glass-subtle text-xs font-semibold text-[#F7F7FA] hover:text-rose-300 hover:border-rose-400/40 transition-colors inline-flex items-center gap-2"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Profile Basic Information & Developer Information */}
      <AboutAppSection variant="profile" isAdmin={user.role === 'admin'} />
    </div>
  );
}
