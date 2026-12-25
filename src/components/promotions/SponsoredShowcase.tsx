import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Crown, Download, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { getCategoryMeta } from '../../config/brand';
import { useStore } from '../../contexts/StoreContext';
import { usePromotions } from '../../contexts/PromotionContext';
import type { PromotionPlacementId } from '../../types/promotion';
import { filterActiveSponsoredForPlacement, type LiveSponsoredSlot } from '../../utils/promotionEngine';
import { AppIconTile } from '../apps/AppIconTile';
import { SmartMediaImage } from '../apps/SmartMediaImage';

interface SponsoredSectionProps {
  placement: PromotionPlacementId;
  categorySlug?: string;
  query?: string;
  appType?: 'all' | 'app' | 'game';
  variant?: 'banner' | 'spotlight' | 'featured_grid' | 'suggested_strip' | 'search_row';
}

export function SponsoredSection({
  placement,
  categorySlug,
  query,
  appType,
  variant = 'featured_grid',
}: SponsoredSectionProps) {
  const { apps } = useStore();
  const {
    campaigns,
    placements,
    settings,
    trackSponsoredImpression,
    trackSponsoredClick,
  } = usePromotions();

  const slots = useMemo(
    () =>
      filterActiveSponsoredForPlacement(campaigns, apps, placements, settings, placement, {
        categorySlug,
        query,
        appType,
      }),
    [campaigns, apps, placements, settings, placement, categorySlug, query, appType],
  );

  // Fire deduplicated impressions when live sponsored slots are rendered
  const slotIdsKey = slots.map((s) => `${s.campaign.id}:${s.app.id}:${placement}`).join('|');
  useEffect(() => {
    if (slots.length === 0) return;
    for (const slot of slots) {
      trackSponsoredImpression(slot.campaign, placement, slot.app.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotIdsKey]);

  if (slots.length === 0) return null;

  if (variant === 'banner') {
    const primary = slots[0];
    const bannerArt =
      primary.campaign.bannerImageUrl ||
      primary.app.heroImage ||
      primary.app.screenshots?.[0];
    return (
      <section aria-label="Promotional Banner" className="space-y-3">
        <div className="grid grid-cols-1 gap-4">
          {slots.slice(0, 2).map((slot) => (
            <SponsoredBannerCard
              key={`${slot.campaign.id}:${slot.app.id}`}
              slot={slot}
              artUrl={
                slot.campaign.id === primary.campaign.id && slot.app.id === primary.app.id
                  ? bannerArt
                  : slot.campaign.bannerImageUrl || slot.app.heroImage || slot.app.screenshots?.[0]
              }
              onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
            />
          ))}
        </div>
      </section>
    );
  }

  if (variant === 'spotlight') {
    return (
      <section aria-label="Spotlight Promotion" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-[#D9A438]/18 border border-[#F4CF6A]/45 text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A] shrink-0">
              Sponsored
            </span>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F7F7FA] inline-flex items-center gap-2 truncate">
              <Crown className="w-5 h-5 text-[#F4CF6A] shrink-0" aria-hidden="true" />
              <span className="truncate">Spotlight Promotion</span>
            </h2>
          </div>
        </div>

        <div className={`grid gap-4 ${slots.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
          {slots.map((slot) => {
            const art = slot.campaign.bannerImageUrl || slot.app.heroImage || slot.app.screenshots?.[0];
            const meta = getCategoryMeta(slot.app.categorySlug);
            return (
              <div
                key={`${slot.campaign.id}:${slot.app.id}`}
                className="group gold-rimmed-panel rounded-[26px] overflow-hidden flex flex-col sm:flex-row items-stretch"
              >
                {art && (
                  <Link
                    to={`/apps/${slot.app.slug}`}
                    onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                    className="sm:w-[230px] aspect-[16/9] sm:aspect-auto shrink-0 relative overflow-hidden bg-[#141418]"
                  >
                    <SmartMediaImage
                      src={art}
                      alt={`${slot.app.name} spotlight`}
                      fallbackLabel={slot.app.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-3 min-w-0">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
                        Sponsored · Spotlight
                      </span>
                      <span className="text-[11px] text-[#A8A8B3] truncate">{meta.name}</span>
                    </div>

                    <Link
                      to={`/apps/${slot.app.slug}`}
                      onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                      className="flex items-center gap-3"
                    >
                      <AppIconTile
                        glyph={slot.app.iconGlyph}
                        iconUrl={slot.app.iconUrl}
                        name={slot.app.name}
                        size="md"
                        goldAccent
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-base sm:text-lg font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                          {slot.campaign.bannerHeadline || slot.app.name}
                        </h3>
                        <p className="text-xs text-[#A8A8B3] truncate inline-flex items-center gap-1">
                          <span>{slot.app.developerName}</span>
                          {slot.app.developerVerified && (
                            <ShieldCheck className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0" />
                          )}
                        </p>
                      </div>
                    </Link>

                    <p className="text-xs text-[#A8A8B3] line-clamp-2 leading-relaxed">
                      {slot.campaign.bannerSubtitle || slot.app.shortDescription}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F7F7FA] tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[#F4CF6A] fill-[#F4CF6A]" />
                      <span>{slot.app.avgRating > 0 ? slot.app.avgRating.toFixed(1) : 'New'}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/apps/${slot.app.slug}`}
                        onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                        className="px-3.5 py-1.5 rounded-full glass-subtle text-xs font-medium text-[#F7F7FA] hover:border-[#F4CF6A]/50 transition-colors"
                      >
                        Details
                      </Link>
                      <Link
                        to={`/go/${slot.app.slug}`}
                        onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                        className="gold-button px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Get</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (variant === 'suggested_strip') {
    return (
      <section aria-label="Sponsored Suggested for You" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/15 text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A] shrink-0">
              Sponsored
            </span>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F7F7FA] truncate">
              Suggested for You
            </h2>
          </div>
        </div>

        <div className="flex items-stretch gap-3.5 overflow-x-auto no-scrollbar pb-1">
          {slots.map((slot) => {
            const meta = getCategoryMeta(slot.app.categorySlug);
            return (
              <div
                key={`${slot.campaign.id}:${slot.app.id}`}
                className="group shrink-0 w-[268px] sm:w-[290px] glass-panel glass-panel-hover rounded-[22px] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Link
                    to={`/apps/${slot.app.slug}`}
                    onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                    className="shrink-0"
                  >
                    <AppIconTile
                      glyph={slot.app.iconGlyph}
                      iconUrl={slot.app.iconUrl}
                      name={slot.app.name}
                      size="md"
                      goldAccent
                    />
                  </Link>
                  <Link
                    to={`/apps/${slot.app.slug}`}
                    onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                    className="min-w-0 flex-1"
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A] block">
                      Sponsored
                    </span>
                    <h3 className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                      {slot.app.name}
                    </h3>
                    <p className="text-[11px] text-[#A8A8B3] truncate">
                      {meta.name} · {slot.app.developerName}
                    </p>
                  </Link>
                </div>

                <p className="text-xs text-[#A8A8B3] line-clamp-2">{slot.app.shortDescription}</p>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                  <span className="inline-flex items-center gap-1 text-xs text-[#F7F7FA] tabular-nums">
                    <Star className="w-3.5 h-3.5 text-[#F4CF6A] fill-[#F4CF6A]" />
                    <span>{slot.app.avgRating > 0 ? slot.app.avgRating.toFixed(1) : 'New'}</span>
                  </span>
                  <Link
                    to={`/go/${slot.app.slug}`}
                    onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
                    className="px-3.5 py-1.5 rounded-full gold-button text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    <span>Get</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (variant === 'search_row') {
    return (
      <section aria-label="Search Results Sponsored" className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-[#D9A438]/18 border border-[#F4CF6A]/45 text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
            Sponsored
          </span>
          <h2 className="font-display text-sm sm:text-base font-semibold text-[#F7F7FA]">
            Search Results · Sponsored
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {slots.map((slot) => (
            <SponsoredCompactCard
              key={`${slot.campaign.id}:${slot.app.id}`}
              slot={slot}
              onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
            />
          ))}
        </div>
      </section>
    );
  }

  // Default: featured_grid (used on home_featured & category_featured)
  const heading =
    placement === 'category_featured' ? 'Category Featured Apps' : 'Featured Promotions';

  return (
    <section aria-label={heading} className="space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="px-2 py-0.5 rounded-md bg-[#D9A438]/18 border border-[#F4CF6A]/45 text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A] shrink-0">
          Sponsored
        </span>
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F7F7FA] inline-flex items-center gap-2 truncate">
          <Sparkles className="w-4.5 h-4.5 text-[#F4CF6A] shrink-0" aria-hidden="true" />
          <span className="truncate">{heading}</span>
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {slots.map((slot) => (
          <SponsoredCompactCard
            key={`${slot.campaign.id}:${slot.app.id}`}
            slot={slot}
            onClick={() => trackSponsoredClick(slot.campaign, placement, slot.app.id)}
          />
        ))}
      </div>
    </section>
  );
}

function SponsoredBannerCard({
  slot,
  artUrl,
  onClick,
}: {
  slot: LiveSponsoredSlot;
  artUrl?: string;
  onClick: () => void;
}) {
  const meta = getCategoryMeta(slot.app.categorySlug);
  return (
    <div className="group gold-rimmed-panel rounded-[26px] overflow-hidden relative">
      <div className="flex flex-col md:flex-row items-stretch">
        {artUrl && (
          <Link
            to={`/apps/${slot.app.slug}`}
            onClick={onClick}
            className="md:w-[44%] aspect-[16/9] md:aspect-auto relative overflow-hidden bg-[#141418] shrink-0"
          >
            <SmartMediaImage
              src={artUrl}
              alt={`${slot.app.name} promotional banner`}
              fallbackLabel={slot.app.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
        )}

        <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-[#D9A438]/20 border border-[#F4CF6A]/45 text-[10px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
                Sponsored
              </span>
              <span className="text-xs text-[#A8A8B3]">{meta.name}</span>
            </div>

            <Link to={`/apps/${slot.app.slug}`} onClick={onClick} className="block space-y-1">
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors truncate">
                {slot.campaign.bannerHeadline || slot.app.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#A8A8B3] line-clamp-2 leading-relaxed">
                {slot.campaign.bannerSubtitle || slot.app.shortDescription}
              </p>
            </Link>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
            <Link to={`/apps/${slot.app.slug}`} onClick={onClick} className="flex items-center gap-2.5 min-w-0">
              <AppIconTile
                glyph={slot.app.iconGlyph}
                iconUrl={slot.app.iconUrl}
                name={slot.app.name}
                size="sm"
                goldAccent
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F7F7FA] truncate">{slot.app.name}</p>
                <p className="text-[11px] text-[#A8A8B3] truncate">{slot.app.developerName}</p>
              </div>
            </Link>

            <Link
              to={`/go/${slot.app.slug}`}
              onClick={onClick}
              className="gold-button px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <span>Download</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function SponsoredCompactCard({
  slot,
  onClick,
}: {
  slot: LiveSponsoredSlot;
  onClick: () => void;
}) {
  const meta = getCategoryMeta(slot.app.categorySlug);
  const showSize =
    slot.app.sizeVerified &&
    slot.app.currentVersion.fileSizeLabel &&
    slot.app.currentVersion.fileSizeLabel !== 'Varies';

  return (
    <div className="group glass-panel glass-panel-hover rounded-[22px] p-4 flex items-center gap-3.5 border-[#F4CF6A]/22">
      <Link to={`/apps/${slot.app.slug}`} onClick={onClick} className="shrink-0">
        <AppIconTile
          glyph={slot.app.iconGlyph}
          iconUrl={slot.app.iconUrl}
          name={slot.app.name}
          size="md"
          goldAccent
        />
      </Link>

      <Link to={`/apps/${slot.app.slug}`} onClick={onClick} className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="px-1.5 py-0.5 rounded bg-[#D9A438]/18 border border-[#F4CF6A]/40 text-[9px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
            Sponsored
          </span>
          <h3 className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
            {slot.app.name}
          </h3>
          {slot.app.developerVerified && (
            <ShieldCheck className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0" />
          )}
        </div>
        <p className="text-xs text-[#A8A8B3] truncate">
          {meta.name} · {slot.app.developerName}
        </p>
        <div className="flex items-center gap-2.5 text-[11px] text-[#F7F7FA] tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium">
            <Star className="w-3 h-3 text-[#F4CF6A] fill-[#F4CF6A]" />
            <span>{slot.app.avgRating > 0 ? slot.app.avgRating.toFixed(1) : 'New'}</span>
          </span>
          <span className="text-[#A8A8B3] font-mono">
            {showSize ? slot.app.currentVersion.fileSizeLabel : `v${slot.app.currentVersion.versionName}`}
          </span>
        </div>
      </Link>

      <Link
        to={`/go/${slot.app.slug}`}
        onClick={onClick}
        aria-label={`Download ${slot.app.name}`}
        className="w-10 h-10 rounded-full border-2 border-[#F4CF6A]/75 bg-[#D9A438]/10 text-[#F4CF6A] hover:bg-[#F4CF6A] hover:text-[#09090B] transition-all flex items-center justify-center shrink-0"
      >
        <Download className="w-4 h-4" />
      </Link>
    </div>
  );
}
