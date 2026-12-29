import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  DatabaseBackup,
  Layers,
  LayoutTemplate,
  MessageSquarePlus,
  Plus,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import { communityRepo } from '../../services/communityRepository';
import {
  DEFAULT_FEATURE_FLAGS,
  moveHomepageSection,
} from '../../utils/premiumFeatures';
import type {
  CuratedCollection,
  FeatureFlags,
  FeatureRequestRecord,
  FeatureRequestStatus,
} from '../../types/moderation';
import { formatDate } from '../../utils/catalog';

const FLAG_META: Array<{ key: keyof FeatureFlags; label: string; desc: string }> = [
  { key: 'aiAssistant', label: 'MARUF App Assistant', desc: 'Local catalog-matching assistant at /assistant.' },
  { key: 'appComparison', label: 'App Comparison', desc: 'Side-by-side comparison matrix at /compare.' },
  { key: 'appOfTheDay', label: 'App of the Day', desc: 'Daily spotlight card on the Home page.' },
  { key: 'curatedCollections', label: 'Curated Collections', desc: 'Admin-curated shelves at /collections and Home.' },
  { key: 'updateTimeline', label: 'Update Timeline', desc: 'Cross-app release changelog feed at /timeline.' },
  { key: 'userCollections', label: 'User Custom Collections', desc: 'Private custom app lists in user Profiles.' },
  { key: 'developerPortfolio', label: 'Developer Portfolios', desc: 'Non-PII public studio pages at /developer/:uid.' },
  { key: 'communityRequests', label: 'Community Requests', desc: 'Feature/app request board with upvoting at /requests.' },
  { key: 'scheduledPublishing', label: 'Scheduled Publishing', desc: 'Gate visibility of published apps by scheduledPublishAt.' },
];

export function AdminPremiumManagerPanel() {
  const {
    apps,
    settings,
    featureFlags,
    homepageSections,
    appOfTheDay,
    updateSettings,
    setAppScheduledPublishAdmin,
  } = useStore();
  const { notify } = useToast();

  const [aotdAppId, setAotdAppId] = useState(appOfTheDay.appId || '');
  const [aotdTagline, setAotdTagline] = useState(appOfTheDay.tagline || '');

  const [collections, setCollections] = useState<CuratedCollection[]>([]);
  const [requests, setRequests] = useState<FeatureRequestRecord[]>([]);
  const [newColTitle, setNewColTitle] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColAccent, setNewColAccent] = useState<'gold' | 'silver'>('gold');
  const [newColApps, setNewColApps] = useState<string[]>([]);
  const [scheduleDrafts, setScheduleDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setAotdAppId(appOfTheDay.appId || '');
    setAotdTagline(appOfTheDay.tagline || '');
  }, [appOfTheDay.appId, appOfTheDay.tagline]);

  useEffect(() => {
    void communityRepo.fetchAllCollectionsAdmin().then(setCollections).catch(() => {});
    void communityRepo.fetchFeatureRequests({ bypassCache: true }).then(setRequests).catch(() => {});
  }, []);

  const publishedApps = apps.filter((a) => a.status === 'published');

  const toggleFlag = async (key: keyof FeatureFlags) => {
    const nextFlags: FeatureFlags = {
      ...DEFAULT_FEATURE_FLAGS,
      ...featureFlags,
      [key]: !featureFlags[key],
    };
    const res = await updateSettings({ ...settings, featureFlags: nextFlags });
    if (!res.ok) {
      notify(res.error || 'Could not update feature toggle.', 'error');
      return;
    }
    notify(`${key} ${nextFlags[key] ? 'enabled' : 'disabled'}.`, 'success');
  };

  const toggleSection = async (key: (typeof homepageSections)[number]['key']) => {
    const nextSections = homepageSections.map((s) =>
      s.key === key ? { ...s, enabled: !s.enabled } : s,
    );
    const res = await updateSettings({ ...settings, homepageSections: nextSections });
    if (!res.ok) {
      notify(res.error || 'Could not update homepage layout.', 'error');
      return;
    }
    notify('Homepage layout updated.', 'success');
  };

  const reorderSection = async (key: (typeof homepageSections)[number]['key'], dir: 'up' | 'down') => {
    const nextSections = moveHomepageSection(homepageSections, key, dir);
    const res = await updateSettings({ ...settings, homepageSections: nextSections });
    if (!res.ok) {
      notify(res.error || 'Could not reorder homepage section.', 'error');
    }
  };

  const saveAppOfTheDay = async () => {
    const res = await updateSettings({
      ...settings,
      appOfTheDay: {
        appId: aotdAppId || null,
        tagline: aotdTagline.trim().slice(0, 160),
        featuredDate: new Date().toISOString().slice(0, 10),
      },
    });
    if (!res.ok) {
      notify(res.error || 'Could not save App of the Day.', 'error');
      return;
    }
    notify('App of the Day saved.', 'success');
  };

  const handleCreateCollection = async (e: FormEvent) => {
    e.preventDefault();
    const title = newColTitle.trim();
    if (title.length < 2) {
      notify('Enter a collection title (2+ chars).', 'error');
      return;
    }
    const now = new Date().toISOString();
    const record: CuratedCollection = {
      id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.slice(0, 80),
      description: newColDesc.trim().slice(0, 300),
      appIds: newColApps.slice(0, 40),
      accent: newColAccent,
      active: true,
      sortOrder: collections.length,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await communityRepo.saveCuratedCollection(record);
      setCollections((prev) => [...prev, record]);
      setNewColTitle('');
      setNewColDesc('');
      setNewColApps([]);
      notify('Curated collection published.', 'success');
    } catch {
      notify('Could not save collection.', 'error');
    }
  };

  const toggleCollectionActive = async (col: CuratedCollection) => {
    const updated: CuratedCollection = {
      ...col,
      active: !col.active,
      updatedAt: new Date().toISOString(),
    };
    try {
      await communityRepo.saveCuratedCollection(updated);
      setCollections((prev) => prev.map((c) => (c.id === col.id ? updated : c)));
    } catch {
      notify('Unable to update collection status.', 'error');
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    try {
      await communityRepo.deleteCuratedCollection(colId);
      setCollections((prev) => prev.filter((c) => c.id !== colId));
      notify('Collection deleted.', 'info');
    } catch {
      notify('Unable to delete collection.', 'error');
    }
  };

  const handleUpdateRequest = async (req: FeatureRequestRecord, status: FeatureRequestStatus) => {
    const note = noteDrafts[req.id] !== undefined ? noteDrafts[req.id] : req.adminNote || '';
    try {
      await communityRepo.updateFeatureRequestAdmin(req.id, { status, adminNote: note });
      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status, adminNote: note } : r)),
      );
      notify(`Request marked ${status}.`, 'success');
    } catch {
      notify('Unable to update request.', 'error');
    }
  };

  const handleDeleteRequest = async (reqId: string) => {
    try {
      await communityRepo.deleteFeatureRequestAdmin(reqId);
      setRequests((prev) => prev.filter((r) => r.id !== reqId));
      notify('Request deleted.', 'info');
    } catch {
      notify('Unable to delete request.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Feature Toggle Manager */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-[#F4CF6A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              Feature Toggle Manager
            </h2>
            <p className="text-xs text-[#A8A8B3]">
              Turn storefront capabilities on or off globally in Firestore `platformSettings/general`.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {FLAG_META.map((item) => {
            const on = featureFlags[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleFlag(item.key)}
                className={`text-left rounded-2xl p-3.5 border transition-colors flex items-start justify-between gap-3 ${
                  on
                    ? 'border-[#F4CF6A]/45 bg-[#D9A438]/10'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold text-[#F7F7FA]">{item.label}</p>
                  <p className="text-[11px] text-[#A8A8B3] leading-snug">{item.desc}</p>
                </div>
                {on ? (
                  <ToggleRight className="w-5 h-5 text-[#F4CF6A] shrink-0" />
                ) : (
                  <ToggleLeft className="w-5 h-5 text-[#74747F] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Homepage Layout Manager */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <LayoutTemplate className="w-5 h-5 text-[#F4CF6A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              Homepage Layout Manager
            </h2>
            <p className="text-xs text-[#A8A8B3]">
              Reorder and toggle visibility of Home Page sections without code deploys.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          {homepageSections.map((sec, idx) => (
            <div
              key={sec.key}
              className="glass-subtle rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-[11px] font-mono text-[#74747F] w-5 tabular-nums">
                  {idx + 1}.
                </span>
                <span className={`text-sm font-medium truncate ${sec.enabled ? 'text-[#F7F7FA]' : 'text-[#74747F] line-through'}`}>
                  {sec.label}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => reorderSection(sec.key, 'up')}
                  aria-label={`Move ${sec.label} up`}
                  className="p-1.5 rounded-lg border border-white/10 text-[#A8A8B3] hover:text-[#F4CF6A] disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === homepageSections.length - 1}
                  onClick={() => reorderSection(sec.key, 'down')}
                  aria-label={`Move ${sec.label} down`}
                  className="p-1.5 rounded-lg border border-white/10 text-[#A8A8B3] hover:text-[#F4CF6A] disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${
                    sec.enabled
                      ? 'border-[#F4CF6A]/50 bg-[#D9A438]/15 text-[#F4CF6A]'
                      : 'border-white/12 text-[#74747F]'
                  }`}
                >
                  {sec.enabled ? 'Shown' : 'Hidden'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. App of the Day Manager */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-[#F4CF6A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              App of the Day
            </h2>
            <p className="text-xs text-[#A8A8B3]">
              Manually spotlight a published app, or leave blank to auto-pick the top-rated featured listing.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={aotdAppId}
            onChange={(e) => setAotdAppId(e.target.value)}
            className="rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2.5 text-sm text-[#F7F7FA]"
          >
            <option value="">Auto-pick top-rated featured app</option>
            {publishedApps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name} (v{app.currentVersion.versionName})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={aotdTagline}
            onChange={(e) => setAotdTagline(e.target.value)}
            maxLength={160}
            placeholder="Optional spotlight tagline..."
            className="rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2.5 text-sm text-[#F7F7FA] placeholder:text-[#74747F]"
          />
        </div>
        <button
          type="button"
          onClick={saveAppOfTheDay}
          className="gold-button px-5 py-2 rounded-full text-xs font-semibold"
        >
          Save App of the Day
        </button>
      </section>

      {/* 4. Curated Collections CRUD */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-[#F4CF6A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              Curated App Collections
            </h2>
            <p className="text-xs text-[#A8A8B3]">
              Build themed shelves backed by `app_collections` in Firestore.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateCollection} className="glass-subtle rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={newColTitle}
              onChange={(e) => setNewColTitle(e.target.value)}
              placeholder="Collection title (e.g. Verified Utilities)"
              maxLength={80}
              className="sm:col-span-2 rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2 text-xs text-[#F7F7FA]"
            />
            <select
              value={newColAccent}
              onChange={(e) => setNewColAccent(e.target.value as 'gold' | 'silver')}
              className="rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2 text-xs text-[#F7F7FA]"
            >
              <option value="gold">Gold Accent</option>
              <option value="silver">Silver Glass</option>
            </select>
          </div>
          <input
            type="text"
            value={newColDesc}
            onChange={(e) => setNewColDesc(e.target.value)}
            placeholder="Short description..."
            maxLength={300}
            className="w-full rounded-xl bg-[#0D0D11] border border-white/12 px-3.5 py-2 text-xs text-[#F7F7FA]"
          />
          <div className="flex flex-wrap gap-1.5">
            {publishedApps.slice(0, 18).map((app) => {
              const selected = newColApps.includes(app.id);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() =>
                    setNewColApps((prev) =>
                      selected ? prev.filter((id) => id !== app.id) : [...prev, app.id],
                    )
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] border ${
                    selected
                      ? 'border-[#F4CF6A]/60 bg-[#D9A438]/15 text-[#F4CF6A]'
                      : 'border-white/10 text-[#A8A8B3]'
                  }`}
                >
                  {app.name}
                </button>
              );
            })}
          </div>
          <button
            type="submit"
            className="gold-button inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" /> Create Collection
          </button>
        </form>

        <div className="space-y-2">
          {collections.map((col) => (
            <div
              key={col.id}
              className="glass-subtle rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F7F7FA] truncate">
                  {col.title} <span className="text-xs font-normal text-[#A8A8B3]">({col.appIds.length} apps)</span>
                </p>
                {col.description && <p className="text-xs text-[#74747F] truncate">{col.description}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleCollectionActive(col)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${
                    col.active ? 'border-[#F4CF6A]/50 text-[#F4CF6A]' : 'border-white/12 text-[#74747F]'
                  }`}
                >
                  {col.active ? 'Active' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteCollection(col.id)}
                  aria-label={`Delete ${col.title}`}
                  className="p-1.5 rounded-lg text-[#74747F] hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Scheduled Publishing */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="w-5 h-5 text-[#F4CF6A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              Scheduled Publishing
            </h2>
            <p className="text-xs text-[#A8A8B3]">
              Set a future release timestamp (`scheduledPublishAt`) so published apps go live automatically at the chosen time.
            </p>
          </div>
        </div>
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {publishedApps.map((app) => {
            const draft =
              scheduleDrafts[app.id] !== undefined
                ? scheduleDrafts[app.id]
                : app.scheduledPublishAt
                  ? app.scheduledPublishAt.slice(0, 16)
                  : '';
            return (
              <div
                key={app.id}
                className="glass-subtle rounded-2xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F7F7FA] truncate">{app.name}</p>
                  <p className="text-[11px] text-[#74747F]">
                    {app.scheduledPublishAt
                      ? `Scheduled: ${formatDate(app.scheduledPublishAt)}`
                      : 'Live immediately'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="datetime-local"
                    value={draft}
                    onChange={(e) => setScheduleDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))}
                    className="rounded-lg bg-[#0D0D11] border border-white/12 px-2.5 py-1 text-[11px] text-[#F7F7FA]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAppScheduledPublishAdmin(app.id, draft || null);
                      notify(draft ? 'Schedule saved.' : 'Schedule cleared.', 'success');
                    }}
                    className="gold-outline-button px-2.5 py-1 rounded-lg text-[11px] font-semibold"
                  >
                    Save
                  </button>
                  {app.scheduledPublishAt && (
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleDrafts((prev) => ({ ...prev, [app.id]: '' }));
                        setAppScheduledPublishAdmin(app.id, null);
                        notify('Schedule cleared.', 'info');
                      }}
                      className="text-[11px] text-[#A8A8B3] hover:text-[#F7F7FA]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Community Feature Requests Moderation */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <MessageSquarePlus className="w-5 h-5 text-[#F4CF6A]" />
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
              Community Requests Moderation ({requests.length})
            </h2>
            <p className="text-xs text-[#A8A8B3]">
              Triage user suggestions, add official responses, or remove spam.
            </p>
          </div>
        </div>
        {requests.length === 0 ? (
          <p className="text-xs text-[#74747F]">No community feature requests yet.</p>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div key={req.id} className="glass-subtle rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#F7F7FA]">
                      {req.title}{' '}
                      <span className="text-xs text-[#F4CF6A] font-normal">({req.voteCount} votes)</span>
                    </p>
                    <p className="text-xs text-[#A8A8B3]">{req.details}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRequest(req.id)}
                    aria-label={`Delete ${req.title}`}
                    className="p-1.5 text-[#74747F] hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={noteDrafts[req.id] !== undefined ? noteDrafts[req.id] : req.adminNote || ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    placeholder="Admin response note..."
                    maxLength={500}
                    className="flex-1 rounded-xl bg-[#0D0D11] border border-white/12 px-3 py-1.5 text-xs text-[#F7F7FA]"
                  />
                  <select
                    value={req.status}
                    onChange={(e) => void handleUpdateRequest(req, e.target.value as FeatureRequestStatus)}
                    className="rounded-xl bg-[#0D0D11] border border-white/12 px-3 py-1.5 text-xs text-[#F7F7FA]"
                  >
                    <option value="open">Open</option>
                    <option value="planned">Planned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. Backup & Recovery Visibility */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-2">
        <div className="flex items-center gap-2.5">
          <DatabaseBackup className="w-5 h-5 text-[#F4CF6A]" />
          <h2 className="font-display text-lg font-semibold text-[#F7F7FA]">
            Backup &amp; Recovery Status
          </h2>
        </div>
        <p className="text-xs text-[#A8A8B3] leading-relaxed">
          Automated Firestore backups and Point-in-Time Recovery (PITR) are managed in Google Cloud / Firebase Console for project <span className="font-mono text-[#F4CF6A]">marufappstore</span> (database <span className="font-mono text-[#F7F7FA]">ai-studio-dd1e83ff-02c8-444c-b58b-0180e9432272</span>). Client-side web code cannot verify whether scheduled Console backups are active—see <span className="font-mono text-[#F7F7FA]">docs/SECURITY_AND_RECOVERY.md</span> for exact setup and restore commands.
        </p>
      </section>
    </div>
  );
}
