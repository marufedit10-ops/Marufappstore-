import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Crown, Gamepad2, LayoutGrid, Search } from 'lucide-react';
import { APP_CATEGORIES, GAME_CATEGORIES, normalizeCategorySlug } from '../config/brand';
import { useStore } from '../contexts/StoreContext';
import { inferAppType, isAppVisible } from '../utils/catalog';
import { MarufFolderSculpture } from '../components/brand/HeroSculptures';
import { CategoryIcon } from '../components/apps/CategoryIcon';
import { SponsoredSection } from '../components/promotions/SponsoredShowcase';

type ExploreTab = 'featured' | 'games' | 'apps';

export function ExplorePage() {
  const { apps } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<ExploreTab>('featured');

  const visibleApps = useMemo(() => apps.filter(isAppVisible), [apps]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    let gamesTotal = 0;
    let appsTotal = 0;
    visibleApps.forEach((a) => {
      const slug = normalizeCategorySlug(a.categorySlug);
      map[slug] = (map[slug] || 0) + 1;
      if (inferAppType(a) === 'game') gamesTotal += 1;
      else appsTotal += 1;
    });
    return { map, gamesTotal, appsTotal };
  }, [visibleApps]);

  const featuredTiles = useMemo(
    () => [
      {
        key: 'games',
        title: 'Games',
        count: counts.gamesTotal,
        to: '/search?type=game',
        icon: 'gamepad' as const,
        accent: '#E2E8FF',
      },
      {
        key: 'apps',
        title: 'Apps',
        count: counts.appsTotal,
        to: '/search?type=app',
        icon: 'apps' as const,
        accent: '#E2E8FF',
      },
      {
        key: 'entertainment',
        title: 'Entertainment',
        count: counts.map['entertainment'] || 0,
        to: '/search?category=entertainment',
        iconName: 'clapperboard',
        accent: '#F4CF6A',
      },
      {
        key: 'tools',
        title: 'Tools',
        count: counts.map['tools'] || 0,
        to: '/search?category=tools',
        iconName: 'wrench',
        accent: '#93C5FD',
      },
      {
        key: 'education',
        title: 'Education',
        count: counts.map['education'] || 0,
        to: '/search?category=education',
        iconName: 'book',
        accent: '#E2E8F0',
      },
      {
        key: 'lifestyle',
        title: 'Lifestyle',
        count: counts.map['lifestyle'] || 0,
        to: '/search?category=lifestyle',
        iconName: 'sparkles',
        accent: '#E2E8F0',
      },
      {
        key: 'music-audio',
        title: 'Music',
        count: counts.map['music-audio'] || 0,
        to: '/search?category=music-audio',
        iconName: 'music',
        accent: '#C084FC',
      },
      {
        key: 'photography',
        title: 'Photography',
        count: counts.map['photography'] || 0,
        to: '/search?category=photography',
        iconName: 'camera',
        accent: '#F9A8D4',
      },
      {
        key: 'business',
        title: 'Business',
        count: counts.map['business'] || 0,
        to: '/search?category=business',
        iconName: 'briefcase',
        accent: '#7DD3FC',
      },
    ],
    [counts],
  );

  const activeCategories = tab === 'games' ? GAME_CATEGORIES : APP_CATEGORIES;

  return (
    <div className="max-w-[1160px] mx-auto px-3.5 sm:px-6 pt-3 sm:pt-7 space-y-4 sm:space-y-8 page-enter">
      {/* Original Category Header */}
      <div className="flex items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="md:hidden w-8.5 h-8.5 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:border-[#F4CF6A]/45 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="font-display text-lg sm:text-2xl font-semibold text-[#F7F7FA]">
            Categories
          </h1>
        </div>

        <Link
          to="/search"
          aria-label="Search categories and apps"
          className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
        >
          <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
        </Link>
      </div>

      {/* Hero Banner with 3D Glowing Gold Folder */}
      <section className="maruf-hero-surface relative rounded-[20px] sm:rounded-[28px] overflow-hidden px-4 py-3.5 sm:px-10 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 w-[55%] h-[190%] rotate-[22deg] bg-gradient-to-b from-white/[0.05] via-transparent to-transparent"
        />
        <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-8">
          <div className="space-y-1 sm:space-y-2 max-w-md min-w-0">
            <h2 className="font-display text-lg sm:text-4xl font-bold text-[#F7F7FA] leading-tight">
              Explore <span className="gold-text-gradient block sm:inline">Categories</span>
            </h2>
            <p className="text-[11px] sm:text-sm text-[#A8A8B3] leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
              Find your favorite Android apps and games organized by category.
            </p>
          </div>
          <MarufFolderSculpture />
        </div>
      </section>

      {/* Segmented filter tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'featured' as const, label: 'All Highlights' },
          { id: 'games' as const, label: 'Games' },
          { id: 'apps' as const, label: 'Apps' },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] sm:text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#F4CF6A]/50 bg-[#D9A438]/18 text-[#F4CF6A]'
                  : 'glass-subtle text-[#A8A8B3] hover:text-[#F7F7FA]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 3x3 Glossy 3D Glass Category Tiles matching Panel 2 */}
      {tab === 'featured' ? (
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4">
          {featuredTiles.map((tile) => (
            <Link
              key={tile.key}
              to={tile.to}
              className="group glass-panel glass-panel-hover rounded-[16px] sm:rounded-[22px] px-1.5 py-2.5 sm:p-5 flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2.5 min-h-[88px] sm:min-h-[146px]"
            >
              <div className="maruf-icon-well w-9 h-9 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl border flex items-center justify-center group-hover:scale-105 transition-transform">
                {tile.icon === 'gamepad' ? (
                  <Gamepad2 className="w-[18px] h-[18px] sm:w-7 sm:h-7 text-[#F7F7FA]" strokeWidth={1.8} />
                ) : tile.icon === 'apps' ? (
                  <LayoutGrid className="w-[18px] h-[18px] sm:w-7 sm:h-7 text-[#F7F7FA]" strokeWidth={1.8} />
                ) : (
                  <CategoryIcon
                    name={tile.iconName || 'grid'}
                    color={tile.accent}
                    className="w-[18px] h-[18px] sm:w-7 sm:h-7"
                  />
                )}
              </div>
              <div className="space-y-0.5 min-w-0 w-full">
                <p className="font-display text-[10.5px] sm:text-[15px] font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors leading-tight truncate">
                  {tile.title}
                </p>
                <p className="text-[9.5px] sm:text-xs text-[#A8A8B3] tabular-nums truncate">
                  {tile.count > 0 ? `${tile.count} ${tile.count === 1 ? 'listing' : 'listings'}` : 'Browse'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-4">
          {activeCategories.map((cat) => {
            const count = counts.map[cat.slug] || 0;
            return (
              <Link
                key={cat.slug}
                to={`/search?category=${encodeURIComponent(cat.slug)}`}
                className="group glass-panel glass-panel-hover rounded-[16px] sm:rounded-[22px] px-1.5 py-2.5 sm:p-5 flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2.5 min-h-[88px] sm:min-h-[144px]"
              >
                <div className="maruf-icon-well w-9 h-9 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl border flex items-center justify-center group-hover:scale-105 transition-transform">
                  <CategoryIcon name={cat.icon} color={cat.accent} className="w-[18px] h-[18px] sm:w-7 sm:h-7" />
                </div>
                <div className="space-y-0.5 min-w-0 w-full">
                  <p className="font-display text-[10.5px] sm:text-[15px] font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors leading-tight truncate">
                    {cat.name}
                  </p>
                  <p className="text-[9.5px] sm:text-xs text-[#A8A8B3] tabular-nums truncate">
                    {count > 0 ? `${count} ${count === 1 ? 'listing' : 'listings'}` : 'Browse'}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Sponsored Category Featured Apps */}
      <SponsoredSection
        placement="category_featured"
        appType={tab === 'featured' ? 'all' : tab === 'games' ? 'game' : 'app'}
        variant="featured_grid"
      />

      {/* Gold Crown Verified Releases Spotlight Bar matching Panel 2 */}
      <Link
        to="/search?verified=1"
        className="group glass-panel glass-panel-hover rounded-[18px] sm:rounded-[24px] px-3.5 py-3 sm:px-5 sm:py-4 flex items-center gap-3 sm:gap-4 border-[#F4CF6A]/22"
      >
        <div className="maruf-icon-well-gold w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border flex items-center justify-center shrink-0">
          <Crown className="w-4.5 h-4.5 sm:w-6 sm:h-6 text-[#F4CF6A] fill-[#F4CF6A]/30" strokeWidth={1.8} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[13px] sm:text-base font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors">
            Verified Releases
          </h3>
          <p className="text-[11px] sm:text-xs text-[#A8A8B3] truncate">
            Get curated apps directly from verified publishers
          </p>
        </div>
        <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#F4CF6A] shrink-0 transition-transform group-hover:translate-x-1" />
      </Link>
    </div>
  );
}
