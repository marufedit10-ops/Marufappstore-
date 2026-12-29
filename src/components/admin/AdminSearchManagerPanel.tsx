import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
import type { AppListing } from '../../types/app';
import type {
  PlatformSettings,
  SearchConfig,
  SearchRankingWeights,
  SearchSynonymGroup,
} from '../../types/moderation';
import {
  DEFAULT_CATEGORY_KEYWORDS,
  DEFAULT_RANKING_WEIGHTS,
  DEFAULT_SYNONYM_GROUPS,
  mergeSearchConfig,
} from '../../utils/intelligentSearch';
import {
  clearLocalSearchStats,
  loadLocalSearchStats,
} from '../../utils/searchAnalytics';
import { useToast } from '../../contexts/ToastContext';

interface AdminSearchManagerPanelProps {
  apps: AppListing[];
  settings: PlatformSettings;
  onUpdateSettings: (next: PlatformSettings) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAppSearchMeta: (
    appId: string,
    meta: { alternativeNames: string[]; searchKeywords: string[] },
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function AdminSearchManagerPanel({
  apps,
  settings,
  onUpdateSettings,
  onUpdateAppSearchMeta,
}: AdminSearchManagerPanelProps) {
  const { notify } = useToast();
  const initial = useMemo(() => mergeSearchConfig(settings.searchConfig), [settings.searchConfig]);

  const [synonyms, setSynonyms] = useState<SearchSynonymGroup[]>(initial.synonyms);
  const [catKeywords, setCatKeywords] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        CATEGORIES.map((c) => [c.slug, (initial.categoryKeywords[c.slug] || []).join(', ')]),
      ),
  );
  const [weights, setWeights] = useState<SearchRankingWeights>(initial.rankingWeights);

  // Add new synonym group draft
  const [newCanonical, setNewCanonical] = useState('');
  const [newTerms, setNewTerms] = useState('');

  // Per-app keywords & alternative names editor
  const [selectedAppId, setSelectedAppId] = useState<string>(apps[0]?.id || '');
  const selectedApp = useMemo(() => apps.find((a) => a.id === selectedAppId) || null, [apps, selectedAppId]);
  const [altDraft, setAltDraft] = useState<string>((apps[0]?.alternativeNames || []).join(', '));
  const [kwDraft, setKwDraft] = useState<string>((apps[0]?.searchKeywords || []).join(', '));
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingGlobal, setSavingGlobal] = useState(false);

  // Popular & zero-result local session-deduplicated queries
  const [queryStats, setQueryStats] = useState(loadLocalSearchStats);

  useEffect(() => {
    setSynonyms(initial.synonyms);
    setCatKeywords(
      Object.fromEntries(
        CATEGORIES.map((c) => [c.slug, (initial.categoryKeywords[c.slug] || []).join(', ')]),
      ),
    );
    setWeights(initial.rankingWeights);
  }, [initial]);

  useEffect(() => {
    if (!selectedAppId && apps.length > 0) {
      setSelectedAppId(apps[0].id);
      setAltDraft((apps[0].alternativeNames || []).join(', '));
      setKwDraft((apps[0].searchKeywords || []).join(', '));
    }
  }, [apps, selectedAppId]);

  const handleSelectApp = (appId: string) => {
    setSelectedAppId(appId);
    const target = apps.find((a) => a.id === appId);
    setAltDraft((target?.alternativeNames || []).join(', '));
    setKwDraft((target?.searchKeywords || []).join(', '));
  };

  const handleSaveAppMeta = async () => {
    if (!selectedApp || savingMeta) return;
    setSavingMeta(true);
    try {
      const alternativeNames = altDraft.split(',').map((s) => s.trim()).filter(Boolean);
      const searchKeywords = kwDraft.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await onUpdateAppSearchMeta(selectedApp.id, {
        alternativeNames,
        searchKeywords,
      });
      if (!res.ok) {
        notify(res.error || 'Could not update search metadata.', 'error');
        return;
      }
      notify(`Saved search aliases & keywords for ${selectedApp.name}.`, 'success');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAddSynonym = () => {
    const canonical = newCanonical.trim().toLowerCase();
    const terms = Array.from(
      new Set([canonical, ...newTerms.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)]),
    );
    if (!canonical || terms.length < 2) {
      notify('Enter a primary term and at least one synonym.', 'error');
      return;
    }
    const group: SearchSynonymGroup = {
      id: `syn-${Date.now().toString(36)}`,
      canonical,
      terms,
    };
    setSynonyms((prev) => [group, ...prev]);
    setNewCanonical('');
    setNewTerms('');
  };

  const handleSaveGlobalConfig = async () => {
    if (savingGlobal) return;
    setSavingGlobal(true);
    try {
      const categoryKeywords: Record<string, string[]> = {};
      for (const cat of CATEGORIES) {
        const list = (catKeywords[cat.slug] || '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 20);
        if (list.length > 0) categoryKeywords[cat.slug] = list;
      }
      const nextSearchConfig: SearchConfig = {
        synonyms: synonyms.slice(0, 40),
        categoryKeywords,
        rankingWeights: weights,
        updatedAt: new Date().toISOString(),
      };
      const res = await onUpdateSettings({
        ...settings,
        searchConfig: nextSearchConfig,
      });
      if (!res.ok) {
        notify(res.error || 'Could not save search settings to database.', 'error');
        return;
      }
      notify('Search ranking, synonyms, and category keywords saved.', 'success');
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleResetDefaults = () => {
    setSynonyms(DEFAULT_SYNONYM_GROUPS);
    setCatKeywords(
      Object.fromEntries(
        CATEGORIES.map((c) => [c.slug, (DEFAULT_CATEGORY_KEYWORDS[c.slug] || []).join(', ')]),
      ),
    );
    setWeights(DEFAULT_RANKING_WEIGHTS);
    notify('Restored default search settings. Click Save to apply.', 'info');
  };

  const zeroResultQueries = queryStats.filter((q) => q.zeroResultCount > 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#F7F7FA] inline-flex items-center gap-2">
            <Search className="w-5 h-5 text-[#F4CF6A]" />
            <span>Search Management</span>
          </h1>
          <p className="text-xs text-[#A8A8B3]">
            Manage per-app aliases, search keywords, global synonyms, ranking weights, and query insights.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-medium text-[#A8A8B3] hover:text-white inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Defaults</span>
          </button>
          <button
            type="button"
            disabled={savingGlobal}
            onClick={() => void handleSaveGlobalConfig()}
            className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingGlobal ? 'Saving...' : 'Save Search Config'}</span>
          </button>
        </div>
      </div>

      {/* 1. Per-App Search Keywords & Alternative Names */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F7F7FA]">Per-App Keywords &amp; Alternative Names</h2>
          <p className="text-xs text-[#A8A8B3]">
            Add aliases (e.g. “BS Tournament”) or search keywords to improve discovery for specific apps.
          </p>
        </div>
        {apps.length === 0 ? (
          <p className="text-xs text-[#74747F]">No apps in catalog yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="space-y-1 md:col-span-2">
              <label htmlFor="admin-search-app-select" className="text-xs font-medium text-[#A8A8B3]">
                Select App
              </label>
              <select
                id="admin-search-app-select"
                value={selectedAppId}
                onChange={(e) => handleSelectApp(e.target.value)}
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {apps.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#121216]">
                    {a.name} ({a.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="admin-search-altnames" className="text-xs font-medium text-[#A8A8B3]">
                Alternative Names (comma-separated)
              </label>
              <input
                id="admin-search-altnames"
                type="text"
                value={altDraft}
                onChange={(e) => setAltDraft(e.target.value)}
                placeholder="e.g. BS Tournament, Khelo BD"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="admin-search-keywords" className="text-xs font-medium text-[#A8A8B3]">
                Search Keywords (comma-separated)
              </label>
              <input
                id="admin-search-keywords"
                type="text"
                value={kwDraft}
                onChange={(e) => setKwDraft(e.target.value)}
                placeholder="e.g. esports, battle game, match"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="button"
                disabled={savingMeta || !selectedApp}
                onClick={() => void handleSaveAppMeta()}
                className="gold-button px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingMeta ? 'Saving...' : 'Save App Search Metadata'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Global Synonyms */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F7F7FA]">Global Synonyms &amp; Bilingual Terms</h2>
          <p className="text-xs text-[#A8A8B3]">
            Group equivalent English and Bangla terms so searches match naturally.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={newCanonical}
            onChange={(e) => setNewCanonical(e.target.value)}
            placeholder="Primary term (e.g. video)"
            className="glass-input rounded-xl px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={newTerms}
            onChange={(e) => setNewTerms(e.target.value)}
            placeholder="Synonyms (comma-separated)"
            className="glass-input rounded-xl px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleAddSynonym}
            className="px-3.5 py-2 rounded-xl border border-[#F4CF6A]/45 text-xs font-semibold text-[#F4CF6A] hover:bg-[#D9A438]/10 inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Group</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[280px] overflow-y-auto pr-1">
          {synonyms.map((group) => (
            <div
              key={group.id}
              className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 flex items-start justify-between gap-2"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#F4CF6A]">{group.canonical}</p>
                <p className="text-[11px] text-[#A8A8B3] break-words">
                  {group.terms.join(', ')}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Remove synonym group ${group.canonical}`}
                onClick={() => setSynonyms((prev) => prev.filter((g) => g.id !== group.id))}
                className="text-[#74747F] hover:text-rose-400 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Ranking Weights */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#F7F7FA]">Search Ranking Weights</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {(
            [
              ['exactName', 'Exact Name'],
              ['prefixName', 'Prefix Name'],
              ['alternativeName', 'Alias Name'],
              ['partialName', 'Partial Name'],
              ['keyword', 'Keywords'],
              ['category', 'Category'],
              ['typoFuzzy', 'Typo Match'],
              ['ratingBoost', 'Rating Boost'],
              ['popularityBoost', 'Popularity Boost'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <label htmlFor={`weight-${key}`} className="text-[11px] text-[#A8A8B3] block">
                {label}
              </label>
              <input
                id={`weight-${key}`}
                type="number"
                min={0}
                max={3000}
                value={weights[key]}
                onChange={(e) =>
                  setWeights((prev) => ({
                    ...prev,
                    [key]: Math.max(0, Math.min(3000, Number(e.target.value) || 0)),
                  }))
                }
                className="glass-input w-full rounded-lg px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 4. Category Keywords */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#F7F7FA]">Category Search Keywords</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[280px] overflow-y-auto pr-1">
          {CATEGORIES.map((cat) => (
            <div key={cat.slug} className="space-y-1">
              <label htmlFor={`cat-kw-${cat.slug}`} className="text-[11px] text-[#A8A8B3] block">
                {cat.name}
              </label>
              <input
                id={`cat-kw-${cat.slug}`}
                type="text"
                value={catKeywords[cat.slug] || ''}
                onChange={(e) =>
                  setCatKeywords((prev) => ({ ...prev, [cat.slug]: e.target.value }))
                }
                className="glass-input w-full rounded-lg px-3 py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 5. Popular & Zero-Result Queries (Zero Firestore write spam) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F7F7FA]">Popular Queries (This Browser)</h2>
            {queryStats.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearLocalSearchStats();
                  setQueryStats([]);
                }}
                className="text-[11px] text-[#A8A8B3] hover:text-rose-300"
              >
                Clear
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#74747F]">
            Session-deduplicated locally to avoid per-keystroke Firestore writes.
          </p>
          {queryStats.length === 0 ? (
            <p className="text-xs text-[#74747F]">No recorded searches yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {queryStats.slice(0, 12).map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-white/[0.03]"
                >
                  <span className="text-[#F7F7FA] truncate">{q.query}</span>
                  <span className="text-[#F4CF6A] font-mono tabular-nums">{q.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#F7F7FA]">Zero-Result Queries</h2>
          <p className="text-[11px] text-[#74747F]">
            Review unmatched searches to add aliases, keywords, or synonyms above.
          </p>
          {zeroResultQueries.length === 0 ? (
            <p className="text-xs text-[#74747F]">No zero-result queries recorded yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {zeroResultQueries.slice(0, 12).map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-400/20"
                >
                  <span className="text-rose-200 truncate">{q.query}</span>
                  <span className="text-rose-300 font-mono tabular-nums">{q.zeroResultCount}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
