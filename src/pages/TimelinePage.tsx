import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { buildUpdateTimeline } from '../utils/premiumFeatures';
import { formatDate } from '../utils/catalog';
import { getCategoryMeta } from '../config/brand';
import { AppIconTile } from '../components/apps/AppIconTile';

export function TimelinePage() {
  const { apps, featureFlags, isAppLiveNow } = useStore();

  const timeline = useMemo(
    () => buildUpdateTimeline(apps.filter(isAppLiveNow), 40),
    [apps, isAppLiveNow],
  );

  if (!featureFlags.updateTimeline) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-10 page-enter">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <Clock className="w-8 h-8 text-[#F4CF6A] mx-auto" />
          <h1 className="font-display text-xl font-semibold text-[#F7F7FA]">
            Update Timeline is currently disabled
          </h1>
          <Link to="/explore" className="gold-outline-button inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold">
            Explore Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 page-enter">
      <div className="gold-rimmed-panel rounded-[24px] p-6 sm:p-8 flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl border border-[#F4CF6A]/40 bg-[#D9A438]/10 flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5 text-[#F4CF6A]" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
            Update Timeline
          </h1>
          <p className="text-sm text-[#A8A8B3]">
            Chronological log of the latest versions and release notes published across MARUF APP STORE.
          </p>
        </div>
      </div>

      {timeline.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#A8A8B3]">
          No release updates published yet.
        </div>
      ) : (
        <div className="relative space-y-4 before:absolute before:left-[23px] before:top-4 before:bottom-4 before:w-px before:bg-white/[0.1]">
          {timeline.map((entry) => {
            const meta = getCategoryMeta(entry.categorySlug);
            return (
              <Link
                key={`${entry.appId}-${entry.versionName}`}
                to={`/apps/${entry.slug}`}
                className="group relative flex items-start gap-4 glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 ml-0"
              >
                <div className="shrink-0 z-10">
                  <AppIconTile
                    glyph={entry.iconGlyph}
                    iconUrl={entry.iconUrl}
                    name={entry.name}
                    size="md"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors">
                      {entry.name}
                    </h2>
                    <span className="text-[11px] font-mono text-[#F4CF6A]">
                      v{entry.versionName} · {formatDate(entry.updatedAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A8A8B3]">
                    {meta.name} · {entry.developerName}
                  </p>
                  <p className="text-xs sm:text-sm text-[#E4E4EA] leading-relaxed line-clamp-3">
                    {entry.changelog}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#74747F] group-hover:text-[#F4CF6A] shrink-0 mt-1" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
