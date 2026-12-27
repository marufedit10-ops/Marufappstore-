import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, ShieldCheck } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { communityRepo } from '../services/communityRepository';
import type { CuratedCollection } from '../types/moderation';
import { AppIconTile } from '../components/apps/AppIconTile';
import { getCategoryMeta } from '../config/brand';

export function CollectionsPage() {
  const { apps, featureFlags, isAppLiveNow } = useStore();
  const [collections, setCollections] = useState<CuratedCollection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!featureFlags.curatedCollections) {
      setLoading(false);
      return;
    }
    let mounted = true;
    void communityRepo
      .fetchPublicCollections()
      .then((data) => {
        if (mounted) setCollections(data);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [featureFlags.curatedCollections]);

  if (!featureFlags.curatedCollections) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-10 page-enter">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <Layers className="w-8 h-8 text-[#F4CF6A] mx-auto" />
          <h1 className="font-display text-xl font-semibold text-[#F7F7FA]">
            Curated Collections are currently disabled
          </h1>
          <Link to="/explore" className="gold-outline-button inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold">
            Explore Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 space-y-6 page-enter">
      <div className="gold-rimmed-panel rounded-[24px] p-6 sm:p-8 flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl border border-[#F4CF6A]/40 bg-[#D9A438]/10 flex items-center justify-center shrink-0">
          <Layers className="w-5 h-5 text-[#F4CF6A]" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
            Curated Collections
          </h1>
          <p className="text-sm text-[#A8A8B3]">
            Themed shelves hand-picked by MARUF APP STORE administrators featuring verified Android listings.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#A8A8B3]">
          Loading curated collections...
        </div>
      ) : collections.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F7F7FA]">No curated collections published yet</p>
          <p className="text-xs text-[#A8A8B3]">
            Administrators can create and organize themed shelves inside Admin Console → Premium Controls.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {collections.map((col) => {
            const matchedApps = col.appIds
              .map((id) => apps.find((a) => a.id === id && isAppLiveNow(a)))
              .filter((a): a is NonNullable<typeof a> => Boolean(a));

            return (
              <section
                key={col.id}
                className={`${
                  col.accent === 'gold' ? 'gold-rimmed-panel' : 'glass-panel'
                } rounded-3xl p-5 sm:p-6 space-y-4`}
              >
                <div className="space-y-1">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F7F7FA]">
                    {col.title}
                  </h2>
                  {col.description && (
                    <p className="text-xs sm:text-sm text-[#A8A8B3]">{col.description}</p>
                  )}
                </div>

                {matchedApps.length === 0 ? (
                  <p className="text-xs text-[#74747F]">
                    No live listings currently match this collection.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {matchedApps.map((app) => {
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
                            goldAccent={col.accent === 'gold' || app.featured}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate transition-colors">
                                {app.name}
                              </h3>
                              {app.developerVerified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-[#A8A8B3] truncate">
                              {meta.name} · v{app.currentVersion.versionName}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#74747F] group-hover:text-[#F4CF6A] shrink-0" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
