import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Clock,
  Download,
  EyeOff,
  History,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import type { DiscoverySortOption } from '../../types/moderation';
import {
  clearRecentSearches,
  clearRecentlyViewed,
  loadRecentSearches,
  loadRecentlyViewed,
  loadUserPreferences,
  PREFS_UPDATED_EVENT,
  saveUserPreferences,
  togglePreferredCategory,
  type RecentlyViewedApp,
  type UserDiscoveryPreferences,
} from '../../utils/userPreferences';
import { AppIconTile } from '../apps/AppIconTile';

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ id, label, description, checked, disabled = false, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-white/[0.06] last:border-b-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <label
          htmlFor={id}
          className={`block text-sm font-medium ${disabled ? 'text-[#74747F]' : 'text-[#F7F7FA]'}`}
        >
          {label}
        </label>
        <p className="text-xs text-[#A8A8B3] leading-relaxed">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 w-11 h-6 rounded-full shrink-0 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CF6A]/60 ${
          disabled
            ? 'bg-white/[0.04] border-white/10 opacity-50 cursor-not-allowed'
            : checked
              ? 'bg-[#D9A438] border-[#F4CF6A]'
              : 'bg-white/[0.08] border-white/18 hover:border-white/30'
        }`}
      >
        <span
          aria-hidden="true"
          className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  );
}

export function DiscoverySettingsPanel() {
  const { user, signOut } = useAuth();
  const {
    settings,
    dataRequests,
    savePrivacySettings,
    exportMyAccountData,
    requestAccountDeletion,
  } = useStore();
  const { notify } = useToast();

  const buildFallback = () => ({
    defaultSort: settings.defaultSort || 'popular',
    personalizedRecommendations: settings.enablePersonalizedRecommendations !== false,
    appUpdateNotifications: settings.defaultReleaseNotifications !== false,
  });

  const [prefs, setPrefs] = useState<UserDiscoveryPreferences>(() =>
    loadUserPreferences(buildFallback()),
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedApp[]>(() =>
    loadRecentlyViewed(),
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteNote, setDeleteNote] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);

  useEffect(() => {
    const sync = () => {
      setPrefs(
        loadUserPreferences({
          defaultSort: settings.defaultSort || 'popular',
          personalizedRecommendations: settings.enablePersonalizedRecommendations !== false,
          appUpdateNotifications: settings.defaultReleaseNotifications !== false,
        }),
      );
      setRecentSearches(loadRecentSearches());
      setRecentlyViewed(loadRecentlyViewed());
    };
    sync();
    window.addEventListener(PREFS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, sync);
  }, [
    settings.defaultSort,
    settings.enablePersonalizedRecommendations,
    settings.defaultReleaseNotifications,
  ]);

  const updatePrefs = (patch: Partial<UserDiscoveryPreferences>, message?: string) => {
    const next = saveUserPreferences({ ...prefs, ...patch });
    setPrefs(next);
    if (message) notify(message, 'success');
    const syncsToCloud =
      user &&
      (patch.profileVisibility !== undefined ||
        patch.personalizedRecommendations !== undefined ||
        patch.saveSearchHistory !== undefined ||
        patch.trackRecentlyViewed !== undefined ||
        patch.notificationsEnabled !== undefined ||
        patch.appUpdateNotifications !== undefined ||
        patch.analyticsConsent !== undefined ||
        patch.dataSharingOptIn !== undefined);
    if (syncsToCloud) {
      setSavingCloud(true);
      void savePrivacySettings({
        profileVisibility: next.profileVisibility,
        personalizedRecommendations: next.personalizedRecommendations,
        saveSearchHistory: next.saveSearchHistory,
        trackRecentlyViewed: next.trackRecentlyViewed,
        notificationsEnabled: next.notificationsEnabled,
        appUpdateNotifications: next.appUpdateNotifications,
        analyticsConsent: next.analyticsConsent,
        dataSharingOptIn: next.dataSharingOptIn,
      })
        .then((res) => {
          if (!res.ok) notify(res.error || 'Could not sync privacy settings.', 'error');
        })
        .finally(() => setSavingCloud(false));
    }
  };

  const handleExportData = () => {
    const res = exportMyAccountData();
    if (!res.ok || !res.json || !res.filename) {
      notify(res.error || 'Unable to export data right now.', 'error');
      return;
    }
    const blob = new Blob([res.json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = res.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('Your account data export has been downloaded.', 'success');
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      const res = await requestAccountDeletion(deleteNote);
      if (!res.ok) {
        notify(res.message, 'error');
        return;
      }
      notify(res.message, res.deleted ? 'info' : 'success');
      setDeleteConfirmOpen(false);
      setDeleteNote('');
      if (res.deleted) {
        await signOut();
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const myOpenDeletionReq = user
    ? dataRequests.find(
        (r) => r.userId === user.uid && r.requestType === 'deletion' && r.status === 'pending',
      )
    : undefined;

  const globalRecDisabled = settings.enablePersonalizedRecommendations === false;

  return (
    <div className="space-y-6 pt-5 border-t border-white/[0.08]">
      {/* App Discovery & Sorting */}
      <div className="space-y-3.5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#F4CF6A]" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
            App Discovery
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <label htmlFor="pref-default-sort" className="block text-sm font-medium text-[#F7F7FA]">
              Default app sorting
            </label>
            <p className="text-xs text-[#A8A8B3]">
              Applied automatically when browsing Search without a custom sort.
            </p>
          </div>
          <select
            id="pref-default-sort"
            value={prefs.defaultSort}
            onChange={(e) =>
              updatePrefs(
                { defaultSort: e.target.value as DiscoverySortOption },
                'Default app sorting updated.',
              )
            }
            className="glass-input rounded-xl px-3.5 py-2 text-xs font-medium min-w-[170px]"
          >
            <option value="popular" className="bg-[#121216]">Most Popular</option>
            <option value="rating" className="bg-[#121216]">Highest Rated</option>
            <option value="recent" className="bg-[#121216]">Recently Updated</option>
          </select>
        </div>

        <div className="space-y-2 pt-1">
          <p className="text-sm font-medium text-[#F7F7FA]">Preferred categories</p>
          <p className="text-xs text-[#A8A8B3]">
            Select categories you want prioritized in your Recommended for You shelf.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {CATEGORIES.map((cat) => {
              const active = prefs.preferredCategories.includes(cat.slug);
              return (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updatePrefs({
                      preferredCategories: togglePreferredCategory(
                        prefs.preferredCategories,
                        cat.slug,
                      ),
                    })
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    active
                      ? 'border-[#F4CF6A]/70 bg-[#D9A438]/20 text-[#F4CF6A]'
                      : 'border-white/12 bg-white/[0.03] text-[#A8A8B3] hover:text-[#F7F7FA] hover:border-white/25'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-1">
          <ToggleRow
            id="pref-personalized-recs"
            label="Personalized recommendations"
            description={
              globalRecDisabled
                ? 'Disabled platform-wide by an administrator.'
                : 'Show a Recommended for You shelf based on your preferred categories and recent activity.'
            }
            checked={!globalRecDisabled && prefs.personalizedRecommendations}
            disabled={globalRecDisabled}
            onChange={(val) =>
              updatePrefs(
                { personalizedRecommendations: val },
                val ? 'Personalized recommendations enabled.' : 'Personalized recommendations paused.',
              )
            }
          />
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="space-y-2 pt-5 border-t border-white/[0.08]">
        <div className="flex items-center gap-2 pb-1">
          <Bell className="w-4 h-4 text-[#F4CF6A]" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
            Notifications
          </h3>
        </div>
        <ToggleRow
          id="pref-notifications-enabled"
          label="Show platform notifications"
          description="Display announcements, security alerts, and release notices in your bell menu and Profile."
          checked={prefs.notificationsEnabled}
          onChange={(val) =>
            updatePrefs(
              { notificationsEnabled: val },
              val ? 'Notifications enabled.' : 'Notifications muted.',
            )
          }
        />
        <ToggleRow
          id="pref-update-notifications"
          label="App update notifications"
          description="Include new app release and version update alerts."
          checked={prefs.notificationsEnabled && prefs.appUpdateNotifications}
          disabled={!prefs.notificationsEnabled}
          onChange={(val) =>
            updatePrefs(
              { appUpdateNotifications: val },
              val ? 'App update alerts enabled.' : 'App update alerts hidden.',
            )
          }
        />
      </div>

      {/* Privacy & Security Controls */}
      <div className="space-y-3 pt-5 border-t border-white/[0.08]">
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F4CF6A]" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
              Privacy &amp; Security
            </h3>
          </div>
          {user && (
            <span className="text-[11px] text-[#A8A8B3]">
              {savingCloud ? 'Saving...' : 'Synced to account'}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-white/[0.06]">
          <div>
            <label htmlFor="pref-profile-visibility" className="block text-sm font-medium text-[#F7F7FA]">
              Profile visibility
            </label>
            <p className="text-xs text-[#A8A8B3]">
              Choose whether your account display identity is marked public or private. Emails are never shown publicly.
            </p>
          </div>
          <select
            id="pref-profile-visibility"
            value={prefs.profileVisibility}
            onChange={(e) =>
              updatePrefs(
                { profileVisibility: e.target.value as 'public' | 'private' },
                `Profile visibility set to ${e.target.value}.`,
              )
            }
            className="glass-input rounded-xl px-3.5 py-2 text-xs font-medium min-w-[150px]"
          >
            <option value="public" className="bg-[#121216]">Public</option>
            <option value="private" className="bg-[#121216]">Private</option>
          </select>
        </div>

        <ToggleRow
          id="pref-track-viewed"
          label="Save recently viewed apps"
          description="Stored locally on this device only to help you revisit apps and tailor suggestions."
          checked={prefs.trackRecentlyViewed}
          onChange={(val) => updatePrefs({ trackRecentlyViewed: val })}
        />
        <ToggleRow
          id="pref-save-search"
          label="Save search history"
          description="Keep recent search queries on this device for quick reuse."
          checked={prefs.saveSearchHistory}
          onChange={(val) => updatePrefs({ saveSearchHistory: val })}
        />
        <ToggleRow
          id="pref-analytics-consent"
          label="Optional analytics consent"
          description="Allow anonymous sponsored-listing impression and click counters. Turn off to skip optional promotion event writes."
          checked={prefs.analyticsConsent}
          onChange={(val) =>
            updatePrefs(
              { analyticsConsent: val },
              val ? 'Optional analytics enabled.' : 'Optional analytics disabled.',
            )
          }
        />
        <ToggleRow
          id="pref-data-sharing"
          label="Optional data sharing preference"
          description="Default is off. We do not sell personal data or share data with third-party ad networks."
          checked={prefs.dataSharingOptIn}
          onChange={(val) =>
            updatePrefs(
              { dataSharingOptIn: val },
              val ? 'Preference saved.' : 'Data sharing kept off.',
            )
          }
        />

        <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
          <EyeOff className="w-3.5 h-3.5 text-[#F4CF6A]" aria-hidden="true" />
          <Link to="/policy#privacy" className="text-[#F4CF6A] hover:underline font-medium">
            Read Full Privacy Policy
          </Link>
        </div>
      </div>

      {/* Search History Management */}
      <div className="space-y-3 pt-5 border-t border-white/[0.08]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#F4CF6A]" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-[#F7F7FA]">
              Search History ({recentSearches.length})
            </h3>
          </div>
          <button
            type="button"
            disabled={recentSearches.length === 0}
            onClick={() => {
              clearRecentSearches();
              setRecentSearches([]);
              notify('Search history cleared.', 'info');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A8A8B3] hover:text-rose-300 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
        {recentSearches.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <Link
                key={term}
                to={`/search?q=${encodeURIComponent(term)}`}
                className="px-3 py-1 rounded-lg border border-white/12 bg-white/[0.03] text-xs text-[#F7F7FA] hover:border-[#F4CF6A]/55 hover:text-[#F4CF6A] transition-colors"
              >
                {term}
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#74747F]">No saved searches on this device.</p>
        )}
      </div>

      {/* Recently Viewed Apps */}
      <div className="space-y-3 pt-5 border-t border-white/[0.08]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#F4CF6A]" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-[#F7F7FA]">
              Recently Viewed Apps ({recentlyViewed.length})
            </h3>
          </div>
          <button
            type="button"
            disabled={recentlyViewed.length === 0}
            onClick={() => {
              clearRecentlyViewed();
              setRecentlyViewed([]);
              notify('Recently viewed history cleared.', 'info');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A8A8B3] hover:text-rose-300 disabled:opacity-40 disabled:pointer-events-none transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
        {recentlyViewed.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recentlyViewed.map((item) => (
              <Link
                key={item.appId}
                to={`/apps/${item.slug}`}
                className="glass-subtle glass-panel-hover rounded-xl p-2.5 flex items-center gap-3"
              >
                <AppIconTile
                  glyph={item.iconGlyph}
                  iconUrl={item.iconUrl}
                  name={item.name}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#F7F7FA] truncate">{item.name}</p>
                  <p className="text-[11px] text-[#A8A8B3] truncate">{item.developerName}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#74747F] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#74747F]" aria-hidden="true" />
            <span>Apps you open will appear here when local tracking is enabled.</span>
          </p>
        )}
      </div>

      {/* Account Data Management (signed-in users) */}
      {user && (
        <div className="space-y-4 pt-5 border-t border-white/[0.08]">
          <div className="space-y-1">
            <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
              Account Data Management
            </h3>
            <p className="text-xs text-[#A8A8B3] leading-relaxed">
              Account: <span className="text-[#F7F7FA]">{user.displayName}</span> ({user.email}) · Role:{' '}
              <span className="capitalize text-[#F4CF6A]">{user.role}</span>.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportData}
              className="gold-outline-button px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download My Data (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => setDeleteConfirmOpen((v) => !v)}
              className="px-4 py-2 rounded-full border border-rose-400/35 bg-rose-500/10 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 transition-colors inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Request Account Deletion</span>
            </button>
          </div>

          {myOpenDeletionReq && (
            <p className="text-xs text-amber-300">
              Pending deletion request submitted on {new Date(myOpenDeletionReq.createdAt).toLocaleDateString()}.
            </p>
          )}

          {deleteConfirmOpen && (
            <div className="glass-subtle rounded-2xl p-4 space-y-3 border border-rose-400/25">
              <p className="text-xs text-[#F7F7FA] font-semibold">
                Confirm Account Deletion
              </p>
              <p className="text-xs text-[#A8A8B3] leading-relaxed">
                This removes your user profile, saved apps, developer profile (if any), and local history. For security, legal, or accounting reasons, immutable audit logs, completed payment records, and moderation/abuse reports may be retained. Admin accounts submit a reviewable deletion request instead of self-deleting.
              </p>
              <textarea
                rows={2}
                maxLength={500}
                value={deleteNote}
                onChange={(e) => setDeleteNote(e.target.value)}
                placeholder="Optional reason or note"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs resize-none"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => void handleDeleteAccount()}
                  className="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 disabled:opacity-50 transition-colors"
                >
                  {deletingAccount ? 'Processing...' : 'Yes, Delete / Request Deletion'}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(false)}
                  className="px-4 py-2 rounded-full border border-white/15 text-xs text-[#A8A8B3] hover:text-[#F7F7FA]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
