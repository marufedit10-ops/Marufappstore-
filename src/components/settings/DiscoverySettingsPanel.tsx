import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Clock,
  EyeOff,
  History,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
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
  const { settings } = useStore();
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
  };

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

      {/* Privacy & History Controls */}
      <div className="space-y-2 pt-5 border-t border-white/[0.08]">
        <div className="flex items-center gap-2 pb-1">
          <EyeOff className="w-4 h-4 text-[#F4CF6A]" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-[#F7F7FA]">
            Privacy & Local Activity
          </h3>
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
    </div>
  );
}
