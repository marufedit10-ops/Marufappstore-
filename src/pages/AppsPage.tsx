import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Star, Clock, LayoutGrid, ArrowRight, ShieldCheck } from 'lucide-react';
import { APP_CATEGORIES } from '../config/brand';
import { useStore } from '../contexts/StoreContext';
import { filterAndSortApps, inferAppType, isAppVisible } from '../utils/catalog';
import {
  PromoBannerCarousel,
  StackedAppCarousel,
  CategoryGridSection,
} from '../components/apps/StoreCarousels';

type AppsChip = 'top' | 'featured' | 'recent' | 'categories';

export function AppsPage() {
  const { apps, settings } = useStore();
  const [chip, setChip] = useState<AppsChip>('top');

  const visibleApps = useMemo(
    () => apps.filter((a) => isAppVisible(a) && inferAppType(a) === 'app'),
    [apps],
  );
  const featuredBanners = useMemo(() => {
    const f = visibleApps.filter((a) => a.featured || a.trending);
    return (f.length > 0 ? f : visibleApps).slice(0, 5);
  }, [visibleApps]);
  const popular = useMemo(
    () => filterAndSortApps(visibleApps, { sortBy: 'popular', publishedOnly: true }),
    [visibleApps],
  );
  const topRated = useMemo(
    () => filterAndSortApps(visibleApps, { sortBy: 'rating', publishedOnly: true }),
    [visibleApps],
  );
  const recent = useMemo(
    () => filterAndSortApps(visibleApps, { sortBy: 'recent', publishedOnly: true }),
    [visibleApps],
  );
  const recommended = useMemo(
    () => [...topRated].filter((a) => a.developerVerified).slice(0, 9),
    [topRated],
  );

  const appCounts = useMemo(() => {
    const map: Record<string, number> = {};
    visibleApps.forEach((a) => {
      map[a.categorySlug] = (map[a.categorySlug] || 0) + 1;
    });
    return map;
  }, [visibleApps]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 sm:pt-7 space-y-7 sm:space-y-9 page-enter">
      {settings.announcementBanner && (
        <div className="glass-subtle rounded-2xl px-4 py-3 text-xs sm:text-sm text-[#DFC27D] text-center">
          {settings.announcementBanner}
        </div>
      )}

      {/* Filter chips matching Screenshot 2 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: 'top' as const, label: 'Top charts', icon: Trophy },
          { id: 'featured' as const, label: 'Featured', icon: Star },
          { id: 'recent' as const, label: 'Recently updated', icon: Clock },
          { id: 'categories' as const, label: 'Categories', icon: LayoutGrid },
        ].map((item) => {
          const Icon = item.icon;
          const active = chip === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setChip(item.id)}
              className={`px-4 py-2 rounded-full text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 border transition-colors ${
                active
                  ? 'bg-[#C9A962]/18 border-[#C9A962]/45 text-[#DFC27D]'
                  : 'glass-subtle border-white/10 text-[#F5F5F7]/85 hover:border-[#C9A962]/35'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {featuredBanners.length > 0 ? (
        <PromoBannerCarousel apps={featuredBanners} />
      ) : (
        <section className="glass-panel rounded-[26px] p-7 sm:p-10 space-y-4">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#F5F5F7]">Android Apps Directory</h1>
          <p className="text-sm text-[#A1A1AA] max-w-xl leading-relaxed">
            No published apps yet. Approved external release links will appear here once seeded or submitted by verified developers.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/search"
              className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2"
            >
              <span>Explore Categories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <p className="text-[11px] text-[#71717A] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C9A962]" />
              <span>Zero APK hosting — external authorized sources only.</span>
            </p>
          </div>
        </section>
      )}

      {chip === 'categories' ? (
        <CategoryGridSection
          title="Explore apps"
          categories={APP_CATEGORIES}
          counts={appCounts}
        />
      ) : chip === 'featured' ? (
        <StackedAppCarousel
          title="Featured Apps"
          subtitle="Editorial highlights with direct publisher links"
          apps={visibleApps.filter((a) => a.featured)}
          viewAllTo="/search?type=app"
        />
      ) : chip === 'recent' ? (
        <StackedAppCarousel
          title="Recently Updated"
          subtitle="Fresh version links reviewed by moderators"
          apps={recent}
          viewAllTo="/search?type=app&sort=recent"
        />
      ) : (
        <>
          <StackedAppCarousel
            title="Suggested for you"
            apps={popular.slice(0, 9)}
            viewAllTo="/search?type=app"
          />

          {recommended.length > 0 && (
            <StackedAppCarousel
              title="Recommended for you"
              apps={recommended}
              viewAllTo="/search?type=app&verified=1"
            />
          )}

          {recent.length > 0 && (
            <StackedAppCarousel
              title="Recently Updated"
              apps={recent.slice(0, 9)}
              viewAllTo="/search?type=app&sort=recent"
            />
          )}

          {topRated.length > 0 && (
            <StackedAppCarousel
              title="Top Rated Apps"
              apps={topRated.slice(0, 9)}
              viewAllTo="/search?type=app&sort=rating"
            />
          )}

          <CategoryGridSection
            title="Explore app categories"
            categories={APP_CATEGORIES}
            counts={appCounts}
          />
        </>
      )}
    </div>
  );
}
