import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, Globe, ShieldCheck, Star, User } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { communityRepo, type PublicDeveloperSummary } from '../services/communityRepository';
import { getCategoryMeta } from '../config/brand';
import { AppIconTile } from '../components/apps/AppIconTile';
import { toSafeHref } from '../utils/urlValidator';

export function DeveloperPortfolioPage() {
  const { uid } = useParams<{ uid: string }>();
  const { apps, featureFlags, isAppLiveNow } = useStore();
  const [summary, setSummary] = useState<PublicDeveloperSummary | null>(null);

  useEffect(() => {
    if (!uid) return;
    let mounted = true;
    void communityRepo.fetchPublicDeveloper(uid).then((data) => {
      if (mounted) setSummary(data);
    });
    return () => {
      mounted = false;
    };
  }, [uid]);

  const devApps = useMemo(
    () => apps.filter((a) => a.developerId === uid && isAppLiveNow(a)),
    [apps, isAppLiveNow, uid],
  );

  const stats = useMemo(() => {
    const totalClicks = devApps.reduce((acc, a) => acc + (a.clickCount || 0), 0);
    const rated = devApps.filter((a) => a.ratingCount > 0);
    const avgRating =
      rated.length > 0 ? rated.reduce((acc, a) => acc + a.avgRating, 0) / rated.length : 0;
    return { totalClicks, avgRating, verifiedCount: devApps.filter((a) => a.developerVerified).length };
  }, [devApps]);

  if (!featureFlags.developerPortfolio) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-10 page-enter">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <User className="w-8 h-8 text-[#F4CF6A] mx-auto" />
          <h1 className="font-display text-xl font-semibold text-[#F7F7FA]">
            Developer Portfolios are currently disabled
          </h1>
          <Link to="/explore" className="gold-outline-button inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold">
            Explore Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const displayName =
    summary?.studioName || summary?.displayName || devApps[0]?.developerName || 'Publisher';
  const safeWebsite = toSafeHref(summary?.websiteUrl);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 page-enter">
      <div className="gold-rimmed-panel rounded-[24px] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl border border-[#F4CF6A]/40 bg-[#D9A438]/10 flex items-center justify-center shrink-0 overflow-hidden">
              {summary?.profilePictureUrl ? (
                <img
                  src={toSafeHref(summary.profilePictureUrl) || ''}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-6 h-6 text-[#F4CF6A]" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
                  {displayName}
                </h1>
                {stats.verifiedCount > 0 && (
                  <ShieldCheck className="w-5 h-5 text-[#F4CF6A]" aria-label="Verified publisher" />
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#A8A8B3]">
                {summary?.shortBio || 'Public publisher portfolio on MARUF APP STORE (no private contact emails shown).'}
              </p>
              {summary?.country && (
                <p className="text-xs text-[#74747F] inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" /> {summary.country}
                </p>
              )}
            </div>
          </div>
          {safeWebsite && (
            <a
              href={safeWebsite}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="gold-outline-button inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold shrink-0"
            >
              <span>Official Website</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-2 border-t border-white/[0.08]">
          <div>
            <p className="text-xs text-[#A8A8B3]">Published Apps</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-[#F7F7FA] tabular-nums">
              {devApps.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#A8A8B3]">Outbound Clicks</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-[#F7F7FA] tabular-nums">
              {stats.totalClicks}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#A8A8B3]">Avg Rating</p>
            <p className="font-display text-xl sm:text-2xl font-bold text-[#F4CF6A] tabular-nums">
              {stats.avgRating > 0 ? stats.avgRating.toFixed(1) : '—'}
            </p>
          </div>
        </div>
      </div>

      {devApps.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F7F7FA]">No published listings found</p>
          <p className="text-xs text-[#A8A8B3]">
            This publisher has no currently live listings in the public catalog.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {devApps.map((app) => {
            const meta = getCategoryMeta(app.categorySlug);
            return (
              <Link
                key={app.id}
                to={`/apps/${app.slug}`}
                className="group glass-panel glass-panel-hover rounded-2xl p-4 flex items-center gap-3.5"
              >
                <AppIconTile
                  glyph={app.iconGlyph}
                  iconUrl={app.iconUrl}
                  name={app.name}
                  size="md"
                  goldAccent={app.featured}
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                      {app.name}
                    </h2>
                    {app.developerVerified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-[#A8A8B3] truncate">
                    {meta.name} · v{app.currentVersion.versionName}
                  </p>
                  <p className="text-[11px] text-[#A8A8B3] inline-flex items-center gap-1 tabular-nums">
                    <Star className="w-3 h-3 text-[#F4CF6A] fill-[#F4CF6A]" />
                    <span>{app.avgRating > 0 ? app.avgRating.toFixed(1) : 'New'}</span>
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#74747F] group-hover:text-[#F4CF6A] shrink-0" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
