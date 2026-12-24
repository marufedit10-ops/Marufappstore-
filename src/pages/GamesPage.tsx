import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Flame, Sparkles, LayoutGrid, ShieldCheck, ArrowRight } from 'lucide-react';
import { GAME_CATEGORIES } from '../config/brand';
import { useAuth } from '../contexts/AuthContext';
import { useStore } from '../contexts/StoreContext';
import { filterAndSortApps, inferAppType, isAppVisible } from '../utils/catalog';
import {
  PromoBannerCarousel,
  StackedAppCarousel,
  CategoryGridSection,
} from '../components/apps/StoreCarousels';

type GamesChip = 'top' | 'trending' | 'new' | 'categories';

export function GamesPage() {
  const { user } = useAuth();
  const { apps, settings } = useStore();
  const [chip, setChip] = useState<GamesChip>('top');

  const visibleAll = useMemo(() => apps.filter(isAppVisible), [apps]);
  const gameListings = useMemo(
    () => visibleAll.filter((a) => inferAppType(a) === 'game'),
    [visibleAll],
  );
  // Blend cross-store highlights gracefully when the catalog has only a few games so the screen never feels barren
  const bannerPool = useMemo(() => {
    const gamesFeatured = gameListings.filter((a) => a.featured || a.trending);
    if (gamesFeatured.length >= 2) return gamesFeatured.slice(0, 5);
    const combined = [...gamesFeatured, ...visibleAll.filter((a) => a.featured || a.trending)];
    const unique = Array.from(new Map(combined.map((item) => [item.id, item])).values());
    return unique.slice(0, 5);
  }, [gameListings, visibleAll]);

  const popularGames = useMemo(
    () => filterAndSortApps(gameListings, { sortBy: 'popular', publishedOnly: true }),
    [gameListings],
  );
  const topRatedGames = useMemo(
    () => filterAndSortApps(gameListings, { sortBy: 'rating', publishedOnly: true }),
    [gameListings],
  );
  const recentGames = useMemo(
    () => filterAndSortApps(gameListings, { sortBy: 'recent', publishedOnly: true }),
    [gameListings],
  );
  const suggestedCross = useMemo(
    () => filterAndSortApps(visibleAll, { sortBy: 'popular', publishedOnly: true }).slice(0, 9),
    [visibleAll],
  );
  const newReleases = useMemo(
    () => filterAndSortApps(visibleAll, { sortBy: 'recent', publishedOnly: true }).slice(0, 9),
    [visibleAll],
  );
  const trendingList = useMemo(
    () => visibleAll.filter((a) => a.trending).slice(0, 9),
    [visibleAll],
  );

  const gameCounts = useMemo(() => {
    const map: Record<string, number> = {};
    gameListings.forEach((a) => {
      map[a.categorySlug] = (map[a.categorySlug] || 0) + 1;
    });
    return map;
  }, [gameListings]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-4 sm:pt-7 space-y-7 sm:space-y-9 page-enter">
      {settings.announcementBanner && (
        <div className="glass-subtle rounded-2xl px-4 py-3 text-xs sm:text-sm text-[#DFC27D] text-center">
          {settings.announcementBanner}
        </div>
      )}

      {/* Horizontal Filter Chips matching Screenshot 1 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: 'top' as const, label: 'Top charts', icon: Trophy },
          { id: 'trending' as const, label: 'Trending', icon: Flame },
          { id: 'new' as const, label: 'New releases', icon: Sparkles },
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

      {/* Hero Promotional Banner Carousel */}
      {bannerPool.length > 0 ? (
        <PromoBannerCarousel apps={bannerPool} />
      ) : (
        <section className="hero-editorial-dark relative rounded-[28px] overflow-hidden border border-white/12 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)] min-h-[260px] sm:min-h-[300px] flex items-end">
          <img
            src="/src/assets/images/hero_liquid_glass_1798063239855.jpg"
            alt="MARUF APP STORE showcase artwork"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#07070A]/94 via-[#07070A]/78 to-[#07070A]/30"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#07070A]/90 via-transparent to-transparent"
          />
          <div className="relative z-10 p-7 sm:p-11 space-y-4 max-w-2xl">
            <p className="text-xs font-medium tracking-[0.14em] text-[#DFC27D]">
              MARUF APP STORE
            </p>
            <h1 className="text-3xl sm:text-5xl font-semibold text-white leading-[1.1] tracking-tight">
              {settings.heroTitle || 'Verified apps & games. Direct sources.'}
            </h1>
            <p className="text-sm sm:text-[15px] text-white/78 max-w-xl leading-relaxed">
              {settings.heroSubtitle ||
                'Discover Android releases and continue straight to each publisher’s authorized HTTPS download page. No APK files are hosted here.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/search"
                className="gold-button px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
              >
                <span>Browse Categories</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="px-4 py-2.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs sm:text-sm font-medium text-white hover:border-[#C9A962]/60 transition-colors"
                >
                  Open Admin Console
                </Link>
              )}
            </div>
            <p className="text-[11px] text-white/60 inline-flex items-center gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#DFC27D]" />
              <span>
                {user?.role === 'admin'
                  ? 'Use the Admin Console to seed sample listings or approve developer submissions.'
                  : 'Zero APK hosting — verified external publisher sources only.'}
              </span>
            </p>
          </div>
        </section>
      )}

      {chip === 'categories' ? (
        <CategoryGridSection
          title="Explore games"
          categories={GAME_CATEGORIES}
          counts={gameCounts}
        />
      ) : chip === 'trending' ? (
        <StackedAppCarousel
          title="Trending right now"
          subtitle="Highlighted releases across MARUF APP STORE"
          apps={trendingList.length > 0 ? trendingList : suggestedCross}
          viewAllTo="/search?sort=popular"
        />
      ) : chip === 'new' ? (
        <StackedAppCarousel
          title="New & recently updated"
          subtitle="Latest approved external links"
          apps={newReleases}
          viewAllTo="/search?sort=recent"
        />
      ) : (
        <>
          <StackedAppCarousel
            title="Suggested for you"
            subtitle="Curated Android discovery with authorized sources"
            apps={suggestedCross}
            viewAllTo="/search"
          />

          {popularGames.length > 0 && (
            <StackedAppCarousel
              title="Popular Games"
              apps={popularGames}
              viewAllTo="/search?type=game&sort=popular"
            />
          )}

          {topRatedGames.length > 0 && (
            <StackedAppCarousel
              title="Top Rated Games"
              apps={topRatedGames}
              viewAllTo="/search?type=game&sort=rating"
            />
          )}

          {recentGames.length > 0 && (
            <StackedAppCarousel
              title="Recently Updated"
              apps={recentGames}
              viewAllTo="/search?sort=recent"
            />
          )}

          <CategoryGridSection
            title="Explore game categories"
            categories={GAME_CATEGORIES}
            counts={gameCounts}
          />
        </>
      )}
    </div>
  );
}
