import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ShieldCheck, Download } from 'lucide-react';
import type { AppListing } from '../../types/app';
import { getCategoryMeta } from '../../config/brand';
import { formatCount } from '../../utils/catalog';
import { AppIconTile } from './AppIconTile';
import { SmartMediaImage, type DetectedOrientation } from './SmartMediaImage';

interface AppCardProps {
  app: AppListing;
  showImage?: boolean;
}

export function AppCard({ app, showImage = false }: AppCardProps) {
  const [orientation, setOrientation] = useState<DetectedOrientation>('landscape');
  const categoryName = getCategoryMeta(app.categorySlug).name;
  const showSize =
    app.sizeVerified &&
    app.currentVersion.fileSizeLabel &&
    app.currentVersion.fileSizeLabel !== 'Varies';
  const featureImg = app.heroImage || app.screenshots?.[0];
  const isNonLandscape = Boolean(featureImg) && orientation !== 'landscape';

  return (
    <div className="group glass-panel glass-panel-hover rounded-[22px] overflow-hidden flex flex-col h-full">
      {showImage && featureImg && (
        <Link
          to={`/apps/${app.slug}`}
          className="relative aspect-[16/9] w-full overflow-hidden bg-[#141418] border-b border-white/[0.08] block"
        >
          {isNonLandscape && (
            <>
              <img
                src={featureImg}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover scale-105 blur-md opacity-45"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-black/25" />
            </>
          )}
          <SmartMediaImage
            src={featureImg}
            alt={`${app.name} feature graphic`}
            fallbackLabel={app.name}
            fallbackSubLabel={categoryName}
            onAspectDetected={(o) => setOrientation(o)}
            className={
              isNonLandscape
                ? 'relative z-[1] w-full h-full object-contain p-2.5 drop-shadow-[0_10px_22px_rgba(0,0,0,0.6)] transition-transform duration-500 ease-out group-hover:scale-[1.03]'
                : 'w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]'
            }
          />
        </Link>
      )}

      <div className="p-3 sm:p-5 flex flex-col flex-1 gap-2.5 sm:gap-3.5">
        <div className="flex items-start gap-2.5 sm:gap-3">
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
            <div className="flex items-center gap-1.5">
              <h3 className="text-[13.5px] sm:text-[15px] font-semibold text-[#F5F5F7] truncate group-hover:text-[#DFC27D] transition-colors">
                {app.name}
              </h3>
              {app.developerVerified && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#C9A962] shrink-0" aria-label="Verified publisher" />
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-[#A1A1AA] truncate mt-0.5">{app.developerName}</p>
            <p className="text-[10.5px] sm:text-[11px] text-[#71717A] truncate mt-0.5">{categoryName}</p>
          </Link>
          <Link
            to={`/go/${app.slug}`}
            className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-full gold-button text-[10.5px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1 mt-0.5"
          >
            <Download className="w-3 h-3" />
            <span>Get</span>
          </Link>
        </div>

        <Link
          to={`/apps/${app.slug}`}
          className="text-[11.5px] sm:text-sm text-[#A1A1AA] leading-relaxed line-clamp-2 flex-1"
        >
          {app.shortDescription}
        </Link>

        <div className="pt-2.5 sm:pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#A1A1AA] tabular-nums">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="font-mono text-[#F5F5F7]/85">v{app.currentVersion.versionName}</span>
            {showSize && (
              <>
                <span aria-hidden="true" className="opacity-35">·</span>
                <span>{app.currentVersion.fileSizeLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 text-[#F5F5F7]">
              <Star className="w-3.5 h-3.5 text-[#C9A962] fill-[#C9A962]" aria-hidden="true" />
              {app.avgRating > 0 ? app.avgRating.toFixed(1) : 'New'}
            </span>
            <span aria-hidden="true" className="opacity-35">·</span>
            <span>{formatCount(app.clickCount)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
