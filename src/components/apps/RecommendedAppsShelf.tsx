import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Sparkles, Star } from 'lucide-react';
import { getCategoryMeta, normalizeCategorySlug } from '../../config/brand';
import { useStore } from '../../contexts/StoreContext';
import { isAppVisible } from '../../utils/catalog';
import {
  loadRecentlyViewed,
  loadUserPreferences,
  PREFS_UPDATED_EVENT,
} from '../../utils/userPreferences';
import { AppIconTile } from './AppIconTile';
import { SponsoredSection } from '../promotions/SponsoredShowcase';

interface RecommendedAppsShelfProps {
  title?: string;
  excludeAppId?: string;
  contextCategorySlug?: string;
  maxItems?: number;
  showDownloadButton?: boolean;
  includeSponsoredSuggested?: boolean;
}

export function RecommendedAppsShelf({
  title = 'Recommended for You',
  excludeAppId,
  contextCategorySlug,
  maxItems = 6,
  showDownloadButton = false,
  includeSponsoredSuggested = false,
}: RecommendedAppsShelfProps) {
  const { apps, settings } = useStore();
  const [prefsTick, setPrefsTick] = useState(0);

  useEffect(() => {
    const onPrefs = () => setPrefsTick((t) => t + 1);
    window.addEventListener(PREFS_UPDATED_EVENT, onPrefs);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, onPrefs);
  }, []);

  const userPrefs = useMemo(
    () =>
      loadUserPreferences({
        defaultSort: settings.defaultSort || 'popular',
        personalizedRecommendations: settings.enablePersonalizedRecommendations !== false,
        appUpdateNotifications: settings.defaultReleaseNotifications !== false,
      }),
    [
      prefsTick,
      settings.defaultSort,
      settings.enablePersonalizedRecommendations,
      settings.defaultReleaseNotifications,
    ],
  );

  const recommendedApps = useMemo(() => {
    if (
      settings.enablePersonalizedRecommendations === false ||
      !userPrefs.personalizedRecommendations
    ) {
      return [];
    }

    const candidates = apps.filter(
      (a) => isAppVisible(a) && (!excludeAppId || a.id !== excludeAppId),
    );
    if (candidates.length === 0) return [];

    const recentCats = new Set(
      loadRecentlyViewed().map((item) => normalizeCategorySlug(item.categorySlug)),
    );
    const preferredCats = new Set([
      ...userPrefs.preferredCategories.map(normalizeCategorySlug),
      ...recentCats,
      ...(contextCategorySlug ? [normalizeCategorySlug(contextCategorySlug)] : []),
    ]);

    const scoreApp = (app: (typeof candidates)[number]) => {
      const cat = normalizeCategorySlug(app.categorySlug);
      const catBoost = preferredCats.has(cat) ? 1000 : 0;
      const contextBoost =
        contextCategorySlug && cat === normalizeCategorySlug(contextCategorySlug) ? 500 : 0;
      const featuredBoost = app.featured ? 120 : 0;
      const ratingScore = (app.avgRating || 0) * 20;
      const popularityScore = Math.min(app.clickCount || 0, 200);
      return catBoost + contextBoost + featuredBoost + ratingScore + popularityScore;
    };

    return [...candidates]
      .sort(
        (a, b) =>
          scoreApp(b) - scoreApp(a) ||
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .slice(0, maxItems);
  }, [
    apps,
    contextCategorySlug,
    excludeAppId,
    maxItems,
    prefsTick,
    settings.enablePersonalizedRecommendations,
    userPrefs,
  ]);

  if (recommendedApps.length === 0 && !includeSponsoredSuggested) {
    return null;
  }

  return (
    <div className="space-y-4">
      {includeSponsoredSuggested && (
        <SponsoredSection
          placement="suggested_for_you"
          categorySlug={contextCategorySlug}
          variant="suggested_strip"
        />
      )}

      {recommendedApps.length > 0 && (
        <section aria-label={title} className="space-y-2.5 sm:space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[14.5px] sm:text-lg font-semibold text-[#F7F7FA] inline-flex items-center gap-1.5 sm:gap-2">
              <Sparkles className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#F4CF6A]" aria-hidden="true" />
              <span>{title}</span>
            </h2>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Preferences</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </Link>
          </div>

          <div
            className={`grid gap-2.5 sm:gap-3.5 ${
              recommendedApps.length === 1
                ? 'grid-cols-1 max-w-md'
                : recommendedApps.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {recommendedApps.map((app) => {
              const meta = getCategoryMeta(app.categorySlug);
              return (
                <div
                  key={app.id}
                  className="group glass-subtle glass-panel-hover rounded-[15px] sm:rounded-2xl p-2.5 sm:p-3 flex items-center gap-2.5 sm:gap-3"
                >
                  <Link
                    to={`/apps/${app.slug}`}
                    className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1"
                  >
                    <AppIconTile
                      glyph={app.iconGlyph}
                      iconUrl={app.iconUrl}
                      name={app.name}
                      size="md"
                      goldAccent={app.featured}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[13px] sm:text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                        {app.name}
                      </h3>
                      <p className="text-[10.5px] sm:text-[11px] text-[#A8A8B3] truncate">
                        {meta.name} · v{app.currentVersion.versionName}
                      </p>
                      {app.avgRating > 0 && (
                        <p className="text-[10.5px] sm:text-[11px] text-[#F4CF6A] inline-flex items-center gap-1 mt-0.5 tabular-nums">
                          <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#F4CF6A]" aria-hidden="true" />
                          <span>{app.avgRating.toFixed(1)}</span>
                        </p>
                      )}
                    </div>
                  </Link>

                  {showDownloadButton ? (
                    <Link
                      to={`/go/${app.slug}`}
                      aria-label={`Download ${app.name}`}
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#F4CF6A]/65 bg-[#D9A438]/10 text-[#F4CF6A] hover:bg-[#F4CF6A] hover:text-[#09090B] transition-all flex items-center justify-center shrink-0"
                    >
                      <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={2.2} />
                    </Link>
                  ) : (
                    <Link
                      to={`/apps/${app.slug}`}
                      aria-label={`Open ${app.name}`}
                      className="text-[#74747F] group-hover:text-[#F4CF6A] shrink-0 transition-colors p-1"
                    >
                      <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
