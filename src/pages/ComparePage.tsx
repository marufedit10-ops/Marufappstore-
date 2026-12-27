import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, GitCompareArrows, Plus, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { buildAppComparison } from '../utils/premiumFeatures';
import { AppIconTile } from '../components/apps/AppIconTile';

const MAX_COMPARE = 4;

export function ComparePage() {
  const { apps, featureFlags, isAppLiveNow } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickerValue, setPickerValue] = useState('');

  const liveApps = useMemo(() => apps.filter(isAppLiveNow), [apps, isAppLiveNow]);

  useEffect(() => {
    const param = searchParams.get('apps');
    if (!param) return;
    const requested = param
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const validIds = requested
      .map((key) => liveApps.find((a) => a.id === key || a.slug === key)?.id)
      .filter((id): id is string => Boolean(id));
    if (validIds.length > 0) {
      setSelectedIds(Array.from(new Set(validIds)).slice(0, MAX_COMPARE));
    }
  }, [liveApps, searchParams]);

  const selectedApps = useMemo(
    () =>
      selectedIds
        .map((id) => liveApps.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [liveApps, selectedIds],
  );

  const availableApps = useMemo(
    () => liveApps.filter((a) => !selectedIds.includes(a.id)),
    [liveApps, selectedIds],
  );

  const rows = useMemo(() => buildAppComparison(selectedApps), [selectedApps]);

  const syncUrl = (nextIds: string[]) => {
    setSelectedIds(nextIds);
    if (nextIds.length > 0) {
      setSearchParams({ apps: nextIds.join(',') }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const addApp = () => {
    if (!pickerValue || selectedIds.length >= MAX_COMPARE) return;
    if (selectedIds.includes(pickerValue)) return;
    syncUrl([...selectedIds, pickerValue]);
    setPickerValue('');
  };

  const removeApp = (id: string) => {
    syncUrl(selectedIds.filter((item) => item !== id));
  };

  if (!featureFlags.appComparison) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 pt-10 page-enter">
        <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
          <GitCompareArrows className="w-8 h-8 text-[#F4CF6A] mx-auto" />
          <h1 className="font-display text-xl font-semibold text-[#F7F7FA]">
            App Comparison is currently disabled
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
      <div className="gold-rimmed-panel rounded-[24px] p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl border border-[#F4CF6A]/40 bg-[#D9A438]/10 flex items-center justify-center shrink-0">
            <GitCompareArrows className="w-5 h-5 text-[#F4CF6A]" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F7FA]">
              Compare Apps
            </h1>
            <p className="text-sm text-[#A8A8B3]">
              Compare up to 4 published listings side by side across version, size, Android requirement, ratings, SHA-256 availability, and external source host.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            value={pickerValue}
            onChange={(e) => setPickerValue(e.target.value)}
            disabled={selectedIds.length >= MAX_COMPARE || availableApps.length === 0}
            aria-label="Choose an app to compare"
            className="flex-1 rounded-2xl bg-[#0D0D11] border border-white/12 px-4 py-3 text-sm text-[#F7F7FA] focus:outline-none focus:border-[#F4CF6A]/60 disabled:opacity-50"
          >
            <option value="">
              {selectedIds.length >= MAX_COMPARE
                ? 'Maximum 4 apps selected'
                : 'Select a published app or game...'}
            </option>
            {availableApps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name} — v{app.currentVersion.versionName} ({app.categorySlug})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addApp}
            disabled={!pickerValue || selectedIds.length >= MAX_COMPARE}
            className="gold-button inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => syncUrl([])}
              className="glass-subtle hover:border-white/25 px-4 py-3 rounded-2xl text-xs font-medium text-[#A8A8B3] hover:text-[#F7F7FA] cursor-pointer"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {selectedApps.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F7F7FA]">No apps selected yet</p>
          <p className="text-xs text-[#A8A8B3]">
            Pick 2 to 4 listings above, or click Compare on any app details page.
          </p>
        </div>
      ) : (
        <div className="glass-panel rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08]">
                  <th className="p-4 text-xs font-semibold text-[#A8A8B3] uppercase tracking-wider w-44">
                    Attribute
                  </th>
                  {selectedApps.map((app) => (
                    <th key={app.id} className="p-4 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <Link to={`/apps/${app.slug}`} className="flex items-center gap-2.5 min-w-0 group">
                          <AppIconTile
                            glyph={app.iconGlyph}
                            iconUrl={app.iconUrl}
                            name={app.name}
                            size="sm"
                            goldAccent={app.featured}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="text-sm font-semibold text-[#F7F7FA] group-hover:text-[#F4CF6A] truncate">
                                {app.name}
                              </span>
                              {app.developerVerified && (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#F4CF6A] shrink-0" />
                              )}
                            </div>
                            <span className="text-[11px] text-[#A8A8B3] block truncate">
                              {app.developerName}
                            </span>
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeApp(app.id)}
                          aria-label={`Remove ${app.name}`}
                          className="p-1 rounded-lg text-[#74747F] hover:text-[#F7F7FA] hover:bg-white/10 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-b border-white/[0.06] last:border-b-0">
                    <td className="p-4 text-xs font-medium text-[#A8A8B3]">{row.label}</td>
                    {row.values.map((val, idx) => (
                      <td
                        key={`${row.key}-${selectedApps[idx]?.id || idx}`}
                        className="p-4 text-sm text-[#F7F7FA] font-medium tabular-nums"
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="p-4 text-xs font-medium text-[#A8A8B3]">Listing Page</td>
                  {selectedApps.map((app) => (
                    <td key={`cta-${app.id}`} className="p-4">
                      <Link
                        to={`/apps/${app.slug}`}
                        className="gold-outline-button inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold"
                      >
                        View App <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
