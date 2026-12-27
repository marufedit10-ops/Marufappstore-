import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Crown,
  Download,
  Flame,
  Gamepad2,
  GitCompareArrows,
  Layers,
  LayoutGrid,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { getCategoryMeta } from '../config/brand';
import { useStore } from '../contexts/StoreContext';
import { communityRepo } from '../services/communityRepository';
import { filterAndSortApps, formatDate } from '../utils/catalog';
import { resolveAppOfTheDay } from '../utils/premiumFeatures';
import type { CuratedCollection, HomepageSectionKey } from '../types/moderation';
import { MarufCubeSculpture } from '../components/brand/HeroSculptures';
import { AppIconTile } from '../components/apps/AppIconTile';
import { SmartMediaImage } from '../components/apps/SmartMediaImage';
import { SponsoredSection } from '../components/promotions/SponsoredShowcase';

const POPULAR_ORBS = [
  { label: 'Games', to: '/search?type=game', icon: Gamepad2, gold: false },
  { label: 'Apps', to: '/search?type=app', icon: LayoutGrid, gold: false },
  { label: 'Top', to: '/search?sort=rating', icon: Star, gold: true },
  { label: 'Verified', to: '/search?verified=1', icon: Crown, gold: true },
] as const;

export function HomePage() {
  const {
    apps,
    settings,
    featureFlags,
    homepageSections,
    appOfTheDay,
    isAppLiveNow,
  } = useStore();
  const [collections, setCollections] = useState<CuratedCollection[]>([]);

  useEffect(() => {
    if (!featureFlags.curatedCollections) return;
    let mounted = true;
    void communityRepo.fetchPublicCollections().then((data) => {
      if (mounted) setCollections(data);
    });
    return () => {
      mounted = false;
    };
  }, [featureFlags.curatedCollections]);

  const visibleApps = useMemo(() => apps.filter(isAppLiveNow), [apps, isAppLiveNow]);

  const dailySpotlight = useMemo(() => {
    if (!featureFlags.appOfTheDay) return null;
    return resolveAppOfTheDay(visibleApps, appOfTheDay);
  }, [appOfTheDay, featureFlags.appOfTheDay, visibleApps]);

  const hotPicks = useMemo(() => {
    const curated = visibleApps.filter((a) => a.featured || a.trending);
    const ranked = filterAndSortApps(curated.length > 0 ? curated : visibleApps, {
      sortBy: 'popular',
      publishedOnly: true,
    });
    return ranked.slice(0, 4);
  }, [visibleApps]);

  const recentlyUpdated = useMemo(
    () =>
      [...visibleApps]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 6),
    [visibleApps],
  );

  const freshReleases = useMemo(
    () =>
      [...visibleApps]
        .sort(
          (a, b) =>
            new Date(b.publishedAt || b.createdAt).getTime() -
            new Date(a.publishedAt || a.createdAt).getTime(),
        )
        .slice(0, 6),
    [visibleApps],
  );

  const discoveryLinks = useMemo(
    () =>
      [
        featureFlags.aiAssistant && {
          to: '/assistant',
          label: 'App Assistant',
          desc: 'Match live catalog listings',
          icon: Sparkles,
        },
        featureFlags.appComparison && {
          to: '/compare',
          label: 'Compare Apps',
          desc: 'Side-by-side up to 4',
          icon: GitCompareArrows,
        },
        featureFlags.curatedCollections && {
          to: '/collections',
          label: 'Collections',
          desc: 'Curated themed shelves',
          icon: Layers,
        },
        featureFlags.updateTimeline && {
          to: '/timeline',
          label: 'Update Timeline',
          desc: 'Latest release notes',
          icon: Clock,
        },
        featureFlags.communityRequests && {
          to: '/requests',
          label: 'Community Requests',
          desc: 'Suggest & upvote ideas',
          icon: MessageSquarePlus,
        },
      ].filter(Boolean) as Array<{
        to: string;
        label: string;
        desc: string;
        icon: typeof Sparkles;
      }>,
    [featureFlags],
  );

  const sectionRenderers: Record<HomepageSectionKey, () => ReactNode> = {
    hero: () => (
      <section className="maruf-hero-surface relative rounded-[20px] sm:rounded-[28px] overflow-hidden px-4 py-4 sm:px-10 sm:py-10 lg:px-12 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 w-[60%] h-[190%] rotate-[24deg] bg-gradient-to-b from-white/[0.06] via-transparent to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-1/4 w-[48%] h-[140%] -rotate-[18deg] bg-gradient-to-t from-[#D9A438]/[0.09] via-transparent to-transparent"
        />

        <div className="relative z-10 flex flex-row items-center justify-between gap-3 sm:gap-8">
          <div className="min-w-0 flex-1 sm:max-w-lg space-y-1.5 sm:space-y-4 text-left">
            <h1 className="font-display text-[1.18rem] sm:text-[clamp(1.75rem,4vw,3rem)] font-bold leading-[1.12] sm:leading-[1.08] tracking-tight text-[#F7F7FA]">
              <span className="block font-semibold text-[#F7F7FA]/95">Welcome to</span>
              <span className="block gold-text-gradient mt-0.5">MARUF APP STORE</span>
            </h1>
            <p className="text-[11px] sm:text-[15px] text-[#A8A8B3] leading-snug sm:leading-relaxed max-w-md line-clamp-2 sm:line-clamp-none">
              {settings.heroSubtitle ||
                'Discover your favorite Android apps & games with direct verified external sources.'}
            </p>
            <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-2 sm:gap-3">
              <Link
                to="/explore"
                className="gold-outline-button inline-flex items-center gap-1.5 sm:gap-2 px-3.5 py-1.5 sm:px-5 sm:py-2.5 rounded-full text-[11px] sm:text-sm font-semibold whitespace-nowrap"
              >
                <span>Explore Now</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
              <Link
                to="/search"
                className="text-[11px] sm:text-sm font-medium text-[#A8A8B3] hover:text-[#F4CF6A] px-1.5 py-1.5 sm:px-2 sm:py-2 transition-colors whitespace-nowrap"
              >
                Search
              </Link>
            </div>
          </div>

          <div className="shrink-0">
            <MarufCubeSculpture />
          </div>
        </div>
      </section>
    ),

    home_banner: () => <SponsoredSection placement="home_banner" variant="banner" />,

    app_of_the_day: () => {
      if (!dailySpotlight) return null;
      const { app, tagline } = dailySpotlight;
      const meta = getCategoryMeta(app.categorySlug);
      return (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[15px] sm:text-xl font-semibold text-[#F7F7FA] inline-flex items-center gap-1.5 sm:gap-2">
              <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-[#F4CF6A]" aria-hidden="true" />
              <span>App of the Day</span>
            </h2>
            <Link
              to={`/apps/${app.slug}`}
              className="inline-flex items-center gap-1 text-[11px] sm:text-sm font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Inspect</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </Link>
          </div>
          <Link
            to={`/apps/${app.slug}`}
            className="group gold-rimmed-panel rounded-[22px] sm:rounded-[26px] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <AppIconTile
              glyph={app.iconGlyph}
              iconUrl={app.iconUrl}
              name={app.name}
              size="lg"
              goldAccent
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base sm:text-xl font-bold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                  {app.name}
                </h3>
                {app.developerVerified && (
                  <ShieldCheck className="w-4 h-4 text-[#F4CF6A] shrink-0" aria-label="Verified publisher" />
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#E4E4EA] line-clamp-2">{tagline}</p>
              <p className="text-[11px] text-[#A8A8B3]">
                {meta.name} · {app.developerName} · v{app.currentVersion.versionName}
                {app.avgRating > 0 ? ` · ${app.avgRating.toFixed(1)} ★` : ''}
              </p>
            </div>
            <span className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0">
              <span>View Release</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </section>
      );
    },

    popular_orbs: () => (
      <section className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-[15px] sm:text-xl font-semibold text-[#F7F7FA] inline-flex items-center gap-1.5 sm:gap-2">
            <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-[#F4CF6A] fill-[#F4CF6A]/25" aria-hidden="true" />
            <span>Popular Categories</span>
          </h2>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-[11px] sm:text-sm font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
          >
            <span>See All</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:gap-5 max-w-2xl lg:max-w-3xl">
          {POPULAR_ORBS.map((orb) => {
            const Icon = orb.icon;
            return (
              <Link
                key={orb.label}
                to={orb.to}
                className="group flex flex-col items-center gap-1.5 sm:gap-2.5 text-center"
              >
                <div
                  className={`w-[54px] h-[54px] sm:w-[82px] sm:h-[82px] rounded-full flex items-center justify-center border transition-all duration-200 group-hover:-translate-y-1 ${
                    orb.gold ? 'maruf-orb-gold' : 'maruf-orb'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 sm:w-8 sm:h-8 transition-transform duration-200 group-hover:scale-105 ${
                      orb.gold ? 'text-[#F4CF6A] fill-[#F4CF6A]/20' : 'text-[#F7F7FA]'
                    }`}
                    strokeWidth={1.7}
                  />
                </div>
                <span className="text-[11px] sm:text-sm font-medium text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors">
                  {orb.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    ),

    hot_picks: () => (
      <div className="space-y-5 sm:space-y-8">
        <section className="space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[15px] sm:text-xl font-semibold text-[#F7F7FA] inline-flex items-center gap-1.5 sm:gap-2">
              <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-[#F4CF6A] fill-[#F4CF6A]/25" aria-hidden="true" />
              <span>Hot Picks</span>
            </h2>
            <Link
              to="/search?sort=popular"
              className="inline-flex items-center gap-1 text-[11px] sm:text-sm font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
            >
              <span>See All</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </Link>
          </div>

          {hotPicks.length > 0 ? (
            <div
              className={`grid gap-2.5 sm:gap-4 ${
                hotPicks.length === 1 ? 'grid-cols-1 max-w-3xl' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {hotPicks.map((app) => {
                const meta = getCategoryMeta(app.categorySlug);
                const showSize =
                  app.sizeVerified &&
                  app.currentVersion.fileSizeLabel &&
                  app.currentVersion.fileSizeLabel !== 'Varies';
                const artwork = app.iconUrl || app.heroImage || app.screenshots?.[0];

                return (
                  <div
                    key={app.id}
                    className="group glass-panel glass-panel-hover rounded-[18px] sm:rounded-[24px] p-2.5 sm:p-4 flex items-center gap-2.5 sm:gap-4"
                  >
                    <Link
                      to={`/apps/${app.slug}`}
                      className="relative w-[56px] h-[56px] sm:w-[92px] sm:h-[92px] rounded-[13px] sm:rounded-[18px] overflow-hidden shrink-0 border border-white/12 bg-[#141418] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.85)]"
                    >
                      {artwork ? (
                        <SmartMediaImage
                          src={artwork}
                          alt={`${app.name} artwork`}
                          fallbackLabel={app.name}
                          loading="eager"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <AppIconTile
                            glyph={app.iconGlyph}
                            name={app.name}
                            size="lg"
                            goldAccent={app.featured}
                          />
                        </div>
                      )}
                    </Link>

                    <Link to={`/apps/${app.slug}`} className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-[13px] sm:text-base font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors truncate">
                          {app.name}
                        </h3>
                        {app.developerVerified && (
                          <ShieldCheck
                            className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0"
                            aria-label="Verified publisher"
                          />
                        )}
                      </div>
                      <p className="text-[11px] sm:text-xs text-[#A8A8B3] truncate">
                        {meta.name} · {app.developerName}
                      </p>
                      <div className="flex items-center gap-2.5 sm:gap-3 text-[11px] sm:text-xs text-[#F7F7FA] pt-0.5 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F4CF6A] fill-[#F4CF6A]" aria-hidden="true" />
                          <span>{app.avgRating > 0 ? app.avgRating.toFixed(1) : 'New'}</span>
                        </span>
                        <span className="text-[#A8A8B3] font-mono text-[10px] sm:text-[11px]">
                          {showSize ? app.currentVersion.fileSizeLabel : `v${app.currentVersion.versionName}`}
                        </span>
                      </div>
                    </Link>

                    <Link
                      to={`/go/${app.slug}`}
                      aria-label={`Download ${app.name}`}
                      className="w-9 h-9 sm:w-12 sm:h-12 rounded-full border-2 border-[#F4CF6A]/75 bg-[#D9A438]/10 text-[#F4CF6A] hover:bg-[#F4CF6A] hover:text-[#09090B] transition-all flex items-center justify-center shrink-0 shadow-[0_0_20px_-6px_rgba(244,207,106,0.5)]"
                    >
                      <Download className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.2} />
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="glass-panel rounded-[20px] sm:rounded-[24px] p-6 sm:p-8 text-center space-y-1.5 sm:space-y-2">
              <p className="text-xs sm:text-sm font-medium text-[#F7F7FA]">No published apps yet</p>
              <p className="text-[11px] sm:text-xs text-[#A8A8B3]">
                Approved external app links will appear in Hot Picks as soon as they are published.
              </p>
            </div>
          )}
        </section>

        <SponsoredSection placement="spotlight" variant="spotlight" />
        <SponsoredSection placement="home_featured" variant="featured_grid" />
      </div>
    ),

    curated_collections: () => {
      if (!featureFlags.curatedCollections || collections.length === 0) return null;
      return (
        <section className="space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[15px] sm:text-xl font-semibold text-[#F7F7FA] inline-flex items-center gap-1.5 sm:gap-2">
              <Layers className="w-4 h-4 sm:w-5 sm:h-5 text-[#F4CF6A]" aria-hidden="true" />
              <span>Curated Collections</span>
            </h2>
            <Link
              to="/collections"
              className="inline-flex items-center gap-1 text-[11px] sm:text-sm font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
            >
              <span>See All</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {collections.slice(0, 4).map((col) => (
              <Link
                key={col.id}
                to="/collections"
                className={`group rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 transition-colors ${
                  col.accent === 'gold' ? 'gold-rimmed-panel' : 'glass-panel glass-panel-hover'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-sm sm:text-base font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                    {col.title}
                  </h3>
                  <p className="text-xs text-[#A8A8B3] line-clamp-2">
                    {col.description || `${col.appIds.length} curated apps`}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#F4CF6A] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      );
    },

    recently_updated: () => {
      if (recentlyUpdated.length <= hotPicks.length) return null;
      return (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F7F7FA]">
              Recently Updated
            </h2>
            <Link
              to={featureFlags.updateTimeline ? '/timeline' : '/search?sort=recent'}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
            >
              <span>{featureFlags.updateTimeline ? 'Timeline' : 'See All'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentlyUpdated.map((app) => {
              const meta = getCategoryMeta(app.categorySlug);
              return (
                <Link
                  key={app.id}
                  to={`/apps/${app.slug}`}
                  className="group glass-subtle glass-panel-hover rounded-2xl p-3.5 flex items-center gap-3"
                >
                  <AppIconTile
                    glyph={app.iconGlyph}
                    iconUrl={app.iconUrl}
                    name={app.name}
                    size="md"
                    goldAccent={app.featured}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                      {app.name}
                    </h3>
                    <p className="text-xs text-[#A8A8B3] truncate">
                      {meta.name} · v{app.currentVersion.versionName} · {formatDate(app.updatedAt)}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#74747F] group-hover:text-[#F4CF6A] shrink-0 transition-colors" />
                </Link>
              );
            })}
          </div>
        </section>
      );
    },

    fresh_releases: () => {
      if (
        freshReleases.length <= hotPicks.length ||
        !freshReleases.some((app, idx) => recentlyUpdated[idx]?.id !== app.id)
      ) {
        return null;
      }
      return (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F7F7FA]">
              Recently Added
            </h2>
            <Link
              to="/search?sort=recent"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
            >
              <span>See All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {freshReleases.map((app) => {
              const meta = getCategoryMeta(app.categorySlug);
              return (
                <Link
                  key={app.id}
                  to={`/apps/${app.slug}`}
                  className="group glass-subtle glass-panel-hover rounded-2xl p-3.5 flex items-center gap-3"
                >
                  <AppIconTile
                    glyph={app.iconGlyph}
                    iconUrl={app.iconUrl}
                    name={app.name}
                    size="md"
                    goldAccent={app.featured}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                      {app.name}
                    </h3>
                    <p className="text-xs text-[#A8A8B3] truncate">
                      {meta.name} · v{app.currentVersion.versionName}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#74747F] group-hover:text-[#F4CF6A] shrink-0 transition-colors" />
                </Link>
              );
            })}
          </div>
        </section>
      );
    },

    discovery_hub: () => {
      if (discoveryLinks.length === 0) return null;
      return (
        <section className="space-y-3 sm:space-y-4">
          <h2 className="font-display text-[15px] sm:text-xl font-semibold text-[#F7F7FA]">
            Discover More
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {discoveryLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group glass-subtle glass-panel-hover rounded-2xl p-3.5 flex flex-col gap-2"
                >
                  <Icon className="w-4.5 h-4.5 text-[#F4CF6A]" />
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[#74747F] leading-snug">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      );
    },
  };

  return (
    <div className="max-w-[1200px] mx-auto px-3.5 sm:px-6 pt-3 sm:pt-7 space-y-5 sm:space-y-10 page-enter">
      {settings.announcementBanner && (
        <div className="glass-subtle rounded-xl sm:rounded-2xl px-3.5 py-2 sm:px-4 sm:py-3 text-[11px] sm:text-sm text-[#F4CF6A] text-center">
          {settings.announcementBanner}
        </div>
      )}

      {homepageSections
        .filter((s) => s.enabled)
        .map((s) => {
          const render = sectionRenderers[s.key];
          return render ? <Fragment key={s.key}>{render()}</Fragment> : null;
        })}
    </div>
  );
}
