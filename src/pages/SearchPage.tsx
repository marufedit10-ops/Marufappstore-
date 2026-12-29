import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Flame,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../config/brand';
import { useStore } from '../contexts/StoreContext';
import { isAppVisible } from '../utils/catalog';
import {
  getSearchSuggestions,
  searchAppsIntelligent,
} from '../utils/intelligentSearch';
import { recordLocalSearchQuery } from '../utils/searchAnalytics';
import {
  clearRecentSearches,
  loadRecentSearches,
  loadUserPreferences,
  PREFS_UPDATED_EVENT,
  saveRecentSearch,
} from '../utils/userPreferences';
import type { DiscoverySortOption } from '../types/moderation';
import { AppCard } from '../components/apps/AppCard';
import { AppIconTile } from '../components/apps/AppIconTile';
import { CategoryIcon } from '../components/apps/CategoryIcon';
import { RecommendedAppsShelf } from '../components/apps/RecommendedAppsShelf';
import { SponsoredSection } from '../components/promotions/SponsoredShowcase';

const FALLBACK_TERMS = [
  { label: 'Action Games', query: 'action', icon: 'flame', accent: '#F4CF6A' },
  { label: 'Tools & Utilities', query: 'tools', icon: 'wrench', accent: '#93C5FD' },
  { label: 'Music & Audio', query: 'music-audio', icon: 'music', accent: '#C084FC' },
  { label: 'Photography', query: 'photography', icon: 'camera', accent: '#F9A8D4' },
];

export function SearchPage() {
  const { apps, settings, isAppLiveNow, hasMoreApps, loadingMoreApps, loadMoreApps } = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);
  const [defaultSortPref, setDefaultSortPref] = useState<DiscoverySortOption>(
    () => loadUserPreferences({ defaultSort: settings.defaultSort || 'popular' }).defaultSort,
  );
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const sync = () => {
      setRecentSearches(loadRecentSearches());
      setDefaultSortPref(
        loadUserPreferences({ defaultSort: settings.defaultSort || 'popular' }).defaultSort,
      );
    };
    sync();
    window.addEventListener(PREFS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, sync);
  }, [settings.defaultSort]);

  const query = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'all';
  const appType = (searchParams.get('type') as 'all' | 'app' | 'game') || 'all';
  const sortRaw = searchParams.get('sort');
  const sortBy: DiscoverySortOption =
    sortRaw === 'popular' || sortRaw === 'rating' || sortRaw === 'recent'
      ? sortRaw
      : defaultSortPref;
  const verifiedOnly = searchParams.get('verified') === '1';

  const [draft, setDraft] = useState(query);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || value === '0') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const commitSearch = (term: string) => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const clean = term.trim();
    setDraft(clean);
    setSuggestionsOpen(false);
    updateParam('q', clean || null);
    if (clean.length >= 2) {
      setRecentSearches(saveRecentSearch(clean));
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    setSuggestionsOpen(true);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      updateParam('q', value.trim() || null);
    }, 220);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    commitSearch(draft);
  };

  const visibleApps = useMemo(
    () => apps.filter((a) => isAppVisible(a) && isAppLiveNow(a)),
    [apps, isAppLiveNow],
  );

  const intelligent = useMemo(
    () =>
      searchAppsIntelligent(visibleApps, query, {
        categorySlug: category,
        appType,
        config: settings.searchConfig,
        isLiveCheck: isAppLiveNow,
      }),
    [visibleApps, query, category, appType, settings.searchConfig, isAppLiveNow],
  );

  const directResults = useMemo(() => {
    let list = intelligent.exactOrRelevant.map((r) => r.app);
    if (verifiedOnly) {
      list = list.filter((a) => a.developerVerified);
    }
    // Preserve relevance order when actively searching unless user explicitly overrides sort
    if (!query.trim() || sortRaw) {
      if (sortBy === 'popular') {
        list = [...list].sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0));
      } else if (sortBy === 'rating') {
        list = [...list].sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
      } else if (sortBy === 'recent') {
        list = [...list].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      }
    }
    return list;
  }, [intelligent.exactOrRelevant, verifiedOnly, query, sortRaw, sortBy]);

  const similarApps = useMemo(() => {
    const seen = new Set(directResults.map((a) => a.id));
    let list = intelligent.similarApps.map((r) => r.app).filter((a) => !seen.has(a.id));
    if (verifiedOnly) {
      list = list.filter((a) => a.developerVerified);
    }
    return list;
  }, [intelligent.similarApps, directResults, verifiedOnly]);

  const bestMatchApp = useMemo(() => {
    if (!query.trim() || !intelligent.bestMatch) return null;
    if (verifiedOnly && !intelligent.bestMatch.app.developerVerified) return null;
    return intelligent.bestMatch.app;
  }, [query, intelligent.bestMatch, verifiedOnly]);

  // Record completed search query once per session (zero per-keystroke Firestore writes)
  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) return;
    const isZero = directResults.length === 0 && similarApps.length === 0;
    recordLocalSearchQuery(clean, isZero);
  }, [query, directResults.length, similarApps.length]);

  const popularApps = useMemo(
    () =>
      visibleApps
        .slice()
        .sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0))
        .slice(0, 5),
    [visibleApps],
  );

  const suggestions = useMemo(() => {
    const q = draft.trim();
    if (!suggestionsOpen || q.length < 1) return [];
    return getSearchSuggestions(visibleApps, q, settings.searchConfig, 6);
  }, [draft, suggestionsOpen, visibleApps, settings.searchConfig]);

  const isBrowsingOverview =
    !query &&
    category === 'all' &&
    appType === 'all' &&
    !verifiedOnly &&
    !searchParams.has('sort');

  const activeCategoryName = category !== 'all' ? getCategoryMeta(category).name : null;

  return (
    <div className="max-w-[920px] mx-auto px-3.5 sm:px-6 pt-3 sm:pt-7 space-y-4 sm:space-y-8 page-enter">
      <h1 className="sr-only">Search apps and games</h1>
      {/* Top Search Row matching Panel 4 */}
      <form onSubmit={handleSubmit} className="relative flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="md:hidden w-9 h-9 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="relative flex-1">
          <label htmlFor="global-search-input" className="sr-only">
            Search apps and games
          </label>
          <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#A8A8B3] absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="global-search-input"
            type="search"
            value={draft}
            autoComplete="off"
            onFocus={() => setSuggestionsOpen(true)}
            onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 160)}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder="Search apps, games, keywords (English or বাংলা)..."
            className="glass-input w-full rounded-full pl-9 sm:pl-11 pr-9 sm:pr-11 py-2.5 sm:py-3.5 text-xs sm:text-[15px]"
          />
          {(draft || query) && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setDraft('');
                setSuggestionsOpen(false);
                updateParam('q', null);
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A8A8B3] hover:text-[#F7F7FA] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Search suggestions"
              className="absolute left-0 right-0 mt-2 z-20 glass-panel rounded-2xl p-2 space-y-0.5"
            >
              {suggestions.map((s, idx) =>
                s.type === 'app' && s.slug ? (
                  <Link
                    key={`${s.type}-${s.slug}-${idx}`}
                    to={`/apps/${s.slug}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setSuggestionsOpen(false)}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors text-sm"
                  >
                    <span className="font-medium text-[#F7F7FA] truncate inline-flex items-center gap-2">
                      <Search className="w-3.5 h-3.5 text-[#74747F] shrink-0" />
                      <span>{s.text}</span>
                    </span>
                    <span className="text-[11px] text-[#A8A8B3] shrink-0">App</span>
                  </Link>
                ) : s.type === 'category' && s.slug ? (
                  <button
                    key={`${s.type}-${s.slug}-${idx}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSuggestionsOpen(false);
                      updateParam('category', s.slug || null);
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors text-sm text-left"
                  >
                    <span className="font-medium text-[#F7F7FA] truncate">{s.text}</span>
                    <span className="text-[11px] text-[#F4CF6A] shrink-0">Category</span>
                  </button>
                ) : (
                  <button
                    key={`${s.type}-${s.text}-${idx}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => commitSearch(s.text)}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl hover:bg-white/[0.06] transition-colors text-sm text-left"
                  >
                    <span className="font-medium text-[#F4CF6A] truncate inline-flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Did you mean “{s.text}”?</span>
                    </span>
                    <span className="text-[11px] text-[#A8A8B3] shrink-0">Suggestion</span>
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      </form>

      {isBrowsingOverview ? (
        <div className="space-y-5 sm:space-y-7">
          {/* Recent Searches matching Panel 4 */}
          {recentSearches.length > 0 && (
            <section className="space-y-2.5 sm:space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[13px] sm:text-base font-semibold text-[#F7F7FA]">
                  Recent Searches
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    clearRecentSearches();
                    setRecentSearches([]);
                  }}
                  className="text-[11px] sm:text-xs font-medium text-[#A8A8B3] hover:text-[#F4CF6A] transition-colors"
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => commitSearch(term)}
                    className="px-3 py-1 sm:px-4 sm:py-1.5 rounded-full border border-white/18 bg-white/[0.03] text-[11px] sm:text-sm text-[#F7F7FA]/90 hover:border-[#F4CF6A]/55 hover:text-[#F4CF6A] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          <RecommendedAppsShelf
            title="Recommended for You"
            maxItems={6}
            showDownloadButton
            includeSponsoredSuggested
          />

          <section className="space-y-2.5 sm:space-y-3.5">
            <h2 className="font-display text-[15px] sm:text-lg font-semibold text-[#F7F7FA] inline-flex items-center gap-1.5 sm:gap-2">
              <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-[#F4CF6A] fill-[#F4CF6A]/25" aria-hidden="true" />
              <span>Popular Searches</span>
            </h2>

            <div className="space-y-2 sm:space-y-2.5">
              {popularApps.map((app) => (
                <Link
                  key={app.id}
                  to={`/apps/${app.slug}`}
                  className="group glass-panel glass-panel-hover rounded-[15px] sm:rounded-[20px] px-3 py-2 sm:px-4 sm:py-3 flex items-center gap-2.5 sm:gap-3.5"
                >
                  <AppIconTile
                    glyph={app.iconGlyph}
                    iconUrl={app.iconUrl}
                    name={app.name}
                    size="sm"
                    goldAccent={app.featured}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] sm:text-[15px] font-medium text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors truncate">
                      {app.name}
                    </p>
                    <p className="text-[10.5px] sm:text-[11px] text-[#A8A8B3] truncate">
                      {app.developerName}
                    </p>
                  </div>
                  <TrendingUp
                    className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#A8A8B3] group-hover:text-[#F4CF6A] shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                </Link>
              ))}

              {FALLBACK_TERMS.map((item) => (
                <Link
                  key={item.query}
                  to={`/search?category=${encodeURIComponent(item.query)}`}
                  className="group glass-subtle glass-panel-hover rounded-[15px] sm:rounded-[20px] px-3 py-2 sm:px-4 sm:py-3 flex items-center gap-2.5 sm:gap-3.5"
                >
                  <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-[10px] sm:rounded-[12px] bg-white/[0.06] border border-white/12 flex items-center justify-center shrink-0">
                    <CategoryIcon name={item.icon} color={item.accent} className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-[13px] sm:text-[15px] font-medium text-[#F7F7FA] group-hover:text-[#F4CF6A] transition-colors flex-1 truncate">
                    {item.label}
                  </span>
                  <TrendingUp
                    className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#A8A8B3] group-hover:text-[#F4CF6A] shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </section>

          <SponsoredSection placement="search_sponsored" variant="search_row" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Active filter bar */}
          <div className="glass-subtle rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Filter by type"
                value={appType}
                onChange={(e) => updateParam('type', e.target.value)}
                className="glass-input rounded-lg px-3 py-1.5 text-xs"
              >
                <option value="all" className="bg-[#121216]">All Types</option>
                <option value="game" className="bg-[#121216]">Games</option>
                <option value="app" className="bg-[#121216]">Apps</option>
              </select>

              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => updateParam('category', e.target.value)}
                className="glass-input rounded-lg px-3 py-1.5 text-xs"
              >
                <option value="all" className="bg-[#121216]">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug} className="bg-[#121216]">
                    {c.name}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 text-xs text-[#A8A8B3] hover:text-[#F7F7FA] transition-colors cursor-pointer select-none px-1">
                <span className="relative inline-flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => updateParam('verified', e.target.checked ? '1' : '0')}
                    className="peer appearance-none w-4 h-4 rounded border border-white/20 bg-white/[0.04] checked:bg-[#D9A438] checked:border-[#F4CF6A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4CF6A]/50"
                  />
                  <Check className="w-3 h-3 text-[#050507] stroke-[3] pointer-events-none absolute opacity-0 peer-checked:opacity-100 transition-opacity" />
                </span>
                <span>Verified only</span>
              </label>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#74747F]" aria-hidden="true" />
                <select
                  aria-label="Sort results"
                  value={sortRaw || (query.trim() ? 'popular' : sortBy)}
                  onChange={(e) => updateParam('sort', e.target.value)}
                  className="glass-input rounded-lg px-3 py-1.5 text-xs"
                >
                  <option value="popular" className="bg-[#121216]">Most Popular</option>
                  <option value="rating" className="bg-[#121216]">Highest Rated</option>
                  <option value="recent" className="bg-[#121216]">Recently Updated</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraft('');
                  setSearchParams({}, { replace: true });
                }}
                className="inline-flex items-center gap-1 text-xs text-[#F4CF6A] hover:underline px-2 py-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Typo Correction Banner */}
          {intelligent.didYouMean && query.trim() && (
            <div className="glass-subtle rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <p className="text-[#A8A8B3]">
                Did you mean{' '}
                <button
                  type="button"
                  onClick={() => commitSearch(intelligent.didYouMean!)}
                  className="font-semibold text-[#F4CF6A] hover:underline"
                >
                  “{intelligent.didYouMean}”
                </button>
                ?
              </p>
            </div>
          )}

          <p className="text-xs text-[#A8A8B3] tabular-nums">
            Showing {directResults.length} {directResults.length === 1 ? 'result' : 'results'}
            {activeCategoryName ? ` in ${activeCategoryName}` : ''}
            {query ? ` for “${query}”` : ''}
          </p>

          <SponsoredSection
            placement="search_sponsored"
            query={query}
            categorySlug={category}
            appType={appType}
            variant="search_row"
          />

          {/* Best Match Spotlight */}
          {bestMatchApp && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F4CF6A]">
                Best Match
              </h2>
              <Link
                to={`/apps/${bestMatchApp.slug}`}
                className="gold-rimmed-panel rounded-2xl p-4 sm:p-5 flex items-center gap-4 hover:brightness-110 transition-all"
              >
                <AppIconTile
                  glyph={bestMatchApp.iconGlyph}
                  iconUrl={bestMatchApp.iconUrl}
                  name={bestMatchApp.name}
                  size="lg"
                  goldAccent
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-base sm:text-lg font-bold text-[#F7F7FA] truncate">
                    {bestMatchApp.name}
                  </p>
                  <p className="text-xs text-[#A8A8B3] line-clamp-2">
                    {bestMatchApp.shortDescription}
                  </p>
                  <p className="text-[11px] text-[#F4CF6A]">
                    {bestMatchApp.developerName} · {getCategoryMeta(bestMatchApp.categorySlug).name}
                  </p>
                </div>
                <span className="gold-button hidden sm:inline-flex px-4 py-2 rounded-full text-xs font-semibold shrink-0">
                  View App
                </span>
              </Link>
            </section>
          )}

          {/* Direct / Relevant Results */}
          {directResults.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {directResults
                .filter((app) => !bestMatchApp || app.id !== bestMatchApp.id || directResults.length === 1)
                .map((app) => (
                  <AppCard key={app.id} app={app} showImage={Boolean(app.heroImage)} />
                ))}
            </div>
          ) : similarApps.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 sm:p-12 text-center space-y-5">
              <div className="space-y-2">
                <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
                  No matching listings found
                </h2>
                <p className="text-sm text-[#A8A8B3] max-w-md mx-auto">
                  {visibleApps.length === 0
                    ? 'No apps are published yet. New verified releases will appear here soon.'
                    : 'Try another keyword, check spelling, or explore popular apps below.'}
                </p>
              </div>
              {popularApps.length > 0 && (
                <div className="text-left space-y-2.5 pt-2 max-w-lg mx-auto">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F4CF6A] text-center">
                    Recommended Apps
                  </p>
                  <div className="space-y-2">
                    {popularApps.slice(0, 3).map((app) => (
                      <Link
                        key={app.id}
                        to={`/apps/${app.slug}`}
                        className="glass-subtle glass-panel-hover rounded-xl px-3.5 py-2.5 flex items-center gap-3"
                      >
                        <AppIconTile
                          glyph={app.iconGlyph}
                          iconUrl={app.iconUrl}
                          name={app.name}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#F7F7FA] truncate">{app.name}</p>
                          <p className="text-[11px] text-[#A8A8B3] truncate">{app.developerName}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setDraft('');
                  setSearchParams({}, { replace: true });
                }}
                className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold"
              >
                Back to Search
              </button>
            </div>
          ) : null}

          {/* Clearly Labeled Similar Apps Section (never claims identity with another brand) */}
          {similarApps.length > 0 && (
            <section className="space-y-3 pt-2">
              <div className="space-y-0.5">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#F7F7FA]">
                  Similar Apps
                </h2>
                <p className="text-xs text-[#A8A8B3]">
                  Related apps in this category available on MARUF APP STORE.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {similarApps.map((app) => (
                  <AppCard key={app.id} app={app} showImage={Boolean(app.heroImage)} />
                ))}
              </div>
            </section>
          )}

          {hasMoreApps && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMoreApps}
                onClick={() => void loadMoreApps()}
                className="gold-outline-button px-6 py-2.5 rounded-full text-xs font-semibold disabled:opacity-50"
              >
                {loadingMoreApps ? 'Loading more apps...' : 'Load More Apps'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
