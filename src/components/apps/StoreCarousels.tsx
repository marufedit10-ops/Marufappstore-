import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Star, ShieldCheck, Download } from 'lucide-react';
import type { AppListing } from '../../types/app';
import { getCategoryMeta, type CategoryDefinition } from '../../config/brand';
import { AppIconTile } from './AppIconTile';
import { CategoryIcon } from './CategoryIcon';
import { SmartMediaImage, type DetectedOrientation } from './SmartMediaImage';

/**
 * Renders a 16:9 promotional banner image without cropping square logos or portrait screenshots.
 * Landscape images fill cleanly with object-cover; square/portrait images display uncropped
 * over a soft, blurred atmospheric backdrop of the same artwork.
 */
function AdaptiveBannerMedia({
  src,
  alt,
  fallbackLabel,
  fallbackSubLabel,
}: {
  src?: string;
  alt: string;
  fallbackLabel: string;
  fallbackSubLabel: string;
}) {
  const [orientation, setOrientation] = useState<DetectedOrientation>('landscape');
  const isNonLandscape = Boolean(src) && orientation !== 'landscape';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#141418]">
      {isNonLandscape && src && (
        <>
          <img
            src={src}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover scale-105 blur-md opacity-50"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-black/30" />
        </>
      )}
      <SmartMediaImage
        src={src}
        alt={alt}
        fallbackLabel={fallbackLabel}
        fallbackSubLabel={fallbackSubLabel}
        onAspectDetected={(o) => setOrientation(o)}
        className={
          isNonLandscape
            ? 'relative z-[1] w-full h-full object-contain p-3 sm:p-4 drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)] transition-transform duration-500 ease-out group-hover/media:scale-[1.03]'
            : 'w-full h-full object-cover transition-transform duration-500 ease-out group-hover/media:scale-[1.03]'
        }
      />
    </div>
  );
}

export function PromoBannerCarousel({ apps }: { apps: AppListing[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  if (apps.length === 0) return null;

  const scrollBy = (dir: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: dir * 480, behavior: 'smooth' });
  };

  return (
    <div className="relative group/banner">
      {apps.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Scroll banners left"
            onClick={() => scrollBy(-1)}
            className="hidden md:flex absolute left-3 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full glass-panel items-center justify-center text-[#F5F5F7] opacity-0 group-hover/banner:opacity-100 hover:border-[#C9A962]/50 transition-all"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Scroll banners right"
            onClick={() => scrollBy(1)}
            className="hidden md:flex absolute right-3 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full glass-panel items-center justify-center text-[#F5F5F7] opacity-0 group-hover/banner:opacity-100 hover:border-[#C9A962]/50 transition-all"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      <div
        ref={scrollerRef}
        className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {apps.map((app) => {
          const meta = getCategoryMeta(app.categorySlug);
          const featureImg = app.heroImage || app.screenshots?.[0];
          const extraShots = app.screenshots?.length || 0;
          return (
            <div
              key={app.id}
              className="snap-start shrink-0 w-[90vw] sm:w-[460px] lg:w-[530px] glass-panel glass-panel-hover rounded-[26px] overflow-hidden flex flex-col"
            >
              <Link
                to={`/apps/${app.slug}`}
                className="relative aspect-[16/9] w-full overflow-hidden bg-[#141418] block group/media"
              >
                <AdaptiveBannerMedia
                  src={featureImg}
                  alt={`${app.name} feature graphic`}
                  fallbackLabel={app.name}
                  fallbackSubLabel={meta.name}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15 z-[2]"
                />
                {(app.trending || app.featured) && (
                  <span className="absolute top-3.5 left-3.5 z-[3] px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-[#C9A962]/40 text-[11px] font-semibold text-[#DFC27D]">
                    {app.trending ? 'Trending' : 'Featured'}
                  </span>
                )}
                {extraShots > 1 && (
                  <span className="absolute top-3.5 right-3.5 z-[3] px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-medium text-white/90 tabular-nums">
                    {extraShots} shots
                  </span>
                )}
              </Link>

              <div className="p-3.5 sm:p-4 flex items-center gap-3">
                <Link to={`/apps/${app.slug}`} className="shrink-0">
                  <AppIconTile
                    glyph={app.iconGlyph}
                    iconUrl={app.iconUrl}
                    name={app.name}
                    size="md"
                    goldAccent={app.featured}
                  />
                </Link>
                <Link to={`/apps/${app.slug}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-sm sm:text-[15px] font-semibold text-[#F5F5F7] truncate">
                      {app.name}
                    </span>
                    {app.developerVerified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#C9A962] shrink-0" aria-label="Verified publisher" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#A1A1AA] mt-0.5 truncate tabular-nums">
                    <span className="truncate">{app.developerName}</span>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <span>{meta.name}</span>
                    {app.avgRating > 0 && (
                      <>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span className="inline-flex items-center gap-0.5 text-[#F5F5F7]">
                          {app.avgRating.toFixed(1)}
                          <Star className="w-2.5 h-2.5 text-[#C9A962] fill-[#C9A962]" />
                        </span>
                      </>
                    )}
                  </div>
                </Link>
                <Link
                  to={`/go/${app.slug}`}
                  className="gold-button px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="sm:hidden">Get</span>
                  <span className="hidden sm:inline">Download</span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface StackedAppCarouselProps {
  title: string;
  subtitle?: string;
  apps: AppListing[];
  viewAllTo?: string;
}

export function StackedAppCarousel({
  title,
  subtitle,
  apps,
  viewAllTo,
}: StackedAppCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  if (apps.length === 0) return null;

  const columns: AppListing[][] = [];
  for (let i = 0; i < apps.length; i += 3) {
    columns.push(apps.slice(i, i + 3));
  }

  const scrollBy = (dir: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: dir * 390, behavior: 'smooth' });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-semibold text-[#F5F5F7] tracking-tight truncate">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-[#A1A1AA] mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {columns.length > 2 && (
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Scroll ${title} left`}
                onClick={() => scrollBy(-1)}
                className="w-8 h-8 rounded-full glass-subtle flex items-center justify-center text-[#A1A1AA] hover:text-[#DFC27D] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={`Scroll ${title} right`}
                onClick={() => scrollBy(1)}
                className="w-8 h-8 rounded-full glass-subtle flex items-center justify-center text-[#A1A1AA] hover:text-[#DFC27D] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          {viewAllTo && (
            <Link
              to={viewAllTo}
              aria-label={`View all ${title}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#DFC27D] hover:text-white transition-colors whitespace-nowrap shrink-0 p-1"
            >
              <span className="hidden sm:inline">View all</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {columns.map((col, colIdx) => (
          <div
            key={colIdx}
            className="snap-start shrink-0 w-[86vw] sm:w-[340px] lg:w-[375px] flex flex-col gap-2.5"
          >
            {col.map((app) => {
              const meta = getCategoryMeta(app.categorySlug);
              const showSize =
                app.sizeVerified &&
                app.currentVersion.fileSizeLabel &&
                app.currentVersion.fileSizeLabel !== 'Varies';
              return (
                <div
                  key={app.id}
                  className="flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-white/[0.045] transition-colors group"
                >
                  <Link to={`/apps/${app.slug}`} className="shrink-0">
                    <AppIconTile
                      glyph={app.iconGlyph}
                      iconUrl={app.iconUrl}
                      name={app.name}
                      size="md"
                      goldAccent={app.featured}
                    />
                  </Link>
                  <Link to={`/apps/${app.slug}`} className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <h3 className="text-[14px] sm:text-[15px] font-medium text-[#F5F5F7] group-hover:text-[#DFC27D] transition-colors truncate">
                        {app.name}
                      </h3>
                      {app.developerVerified && (
                        <ShieldCheck className="w-3.5 h-3.5 text-[#C9A962] shrink-0" aria-label="Verified publisher" />
                      )}
                    </div>
                    <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                      {app.developerName} · {meta.name}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-[#71717A] mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-0.5 text-[#A1A1AA]">
                        {app.avgRating > 0 ? app.avgRating.toFixed(1) : 'New'}
                        <Star className="w-2.5 h-2.5 text-[#C9A962] fill-[#C9A962]" />
                      </span>
                      {showSize && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{app.currentVersion.fileSizeLabel}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">v{app.currentVersion.versionName}</span>
                    </div>
                  </Link>
                  <Link
                    to={`/go/${app.slug}`}
                    className="px-3.5 py-1.5 rounded-full border border-white/15 text-[11px] font-semibold text-[#DFC27D] hover:border-[#C9A962]/60 hover:bg-[#C9A962]/15 transition-colors whitespace-nowrap shrink-0"
                  >
                    Get
                  </Link>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

export function CategoryGridSection({
  title,
  categories,
  counts,
}: {
  title: string;
  categories: CategoryDefinition[];
  counts?: Record<string, number>;
}) {
  return (
    <section className="space-y-3.5">
      <h2 className="text-lg font-semibold text-[#F5F5F7] tracking-tight">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {categories.map((cat) => {
          const count = counts?.[cat.slug] ?? 0;
          return (
            <Link
              key={cat.slug}
              to={`/search?category=${encodeURIComponent(cat.slug)}`}
              className="glass-subtle glass-panel-hover rounded-2xl px-4 py-4 flex items-center justify-between gap-2 min-h-[72px]"
            >
              <div className="min-w-0">
                <p className="text-[13px] sm:text-sm font-medium text-[#F5F5F7] truncate">
                  {cat.name}
                </p>
                {count > 0 && (
                  <p className="text-[11px] text-[#71717A] tabular-nums mt-0.5">
                    {count} {count === 1 ? 'listing' : 'listings'}
                  </p>
                )}
              </div>
              <div className="w-9 h-9 rounded-xl bg-white/[0.04] flex items-center justify-center shrink-0">
                <CategoryIcon name={cat.icon} color={cat.accent} className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
