import { useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, PlusCircle, Save, Trash2, X } from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
import type { AppListing, AppStatus, ExternalSourceType, LinkHealth } from '../../types/app';
import type { SubmitAppInput, UpdateAppAdminInput } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import { AppIconTile, ICON_GLYPH_OPTIONS } from '../apps/AppIconTile';
import { SmartMediaImage, type DetectedOrientation } from '../apps/SmartMediaImage';

interface QuickAddAppModalProps {
  open: boolean;
  editingApp?: AppListing | null;
  onClose: () => void;
  onCreate: (input: SubmitAppInput) => Promise<{ ok: boolean; error?: string; app?: AppListing }>;
  onUpdate: (
    appId: string,
    input: UpdateAppAdminInput,
  ) => Promise<{ ok: boolean; error?: string; app?: AppListing }>;
  onUpdated?: (app: AppListing) => void;
}

const SOURCE_TYPE_OPTIONS: { value: ExternalSourceType; label: string }[] = [
  { value: 'official_site', label: 'Official Site' },
  { value: 'github_release', label: 'GitHub Release' },
  { value: 'authorized_mirror', label: 'Authorized Mirror' },
  { value: 'other_authorized', label: 'Other Authorized' },
];

const APP_STATUS_OPTIONS: { value: AppStatus; label: string }[] = [
  { value: 'published', label: 'Published' },
  { value: 'pending_review', label: 'Pending Review' },
  { value: 'draft', label: 'Draft' },
  { value: 'changes_requested', label: 'Changes Requested' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'archived', label: 'Archived' },
];

export function QuickAddAppModal({
  open,
  editingApp,
  onClose,
  onCreate,
  onUpdate,
  onUpdated,
}: QuickAddAppModalProps) {
  const { notify } = useToast();
  const isEditing = Boolean(editingApp);

  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [slug, setSlug] = useState('');
  const [categorySlug, setCategorySlug] = useState('tools');
  const [appType, setAppType] = useState<'app' | 'game'>('app');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('100');
  const [fileSizeLabel, setFileSizeLabel] = useState('24 MB');
  const [ageRating, setAgeRating] = useState('3+');
  const [sizeVerified, setSizeVerified] = useState(true);
  const [minAndroid, setMinAndroid] = useState('Android 8+');
  const [changelog, setChangelog] = useState('Initial catalog release.');
  const [sha256, setSha256] = useState('');
  const [iconGlyph, setIconGlyph] = useState('layers');
  const [iconUrl, setIconUrl] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [screenshotDraft, setScreenshotDraft] = useState('');
  const [screenshotsList, setScreenshotsList] = useState<string[]>([]);
  const [shotOrientations, setShotOrientations] = useState<Record<string, DetectedOrientation>>({});
  const [externalUrl, setExternalUrl] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceType, setSourceType] = useState<ExternalSourceType>('official_site');
  const [authorizationNote, setAuthorizationNote] = useState('');
  const [linkHealth, setLinkHealth] = useState<LinkHealth>('ok');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [permissionsRaw, setPermissionsRaw] = useState('See publisher page for permissions');
  const [developerName, setDeveloperName] = useState('');
  const [developerVerified, setDeveloperVerified] = useState(true);
  const [status, setStatus] = useState<AppStatus>('published');
  const [visible, setVisible] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [trending, setTrending] = useState(false);
  const [featuredRankRaw, setFeaturedRankRaw] = useState('');
  const [alternativeNamesRaw, setAlternativeNamesRaw] = useState('');
  const [searchKeywordsRaw, setSearchKeywordsRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingApp) {
      setName(editingApp.name);
      setPackageName(editingApp.packageName);
      setSlug(editingApp.slug);
      setCategorySlug(editingApp.categorySlug);
      setAppType(editingApp.appType || 'app');
      setShortDescription(editingApp.shortDescription);
      setFullDescription(editingApp.fullDescription);
      setVersionName(editingApp.currentVersion.versionName);
      setVersionCode(String(editingApp.currentVersion.versionCode));
      setFileSizeLabel(editingApp.currentVersion.fileSizeLabel);
      setAgeRating(editingApp.ageRating || '');
      setSizeVerified(Boolean(editingApp.sizeVerified));
      setMinAndroid(editingApp.currentVersion.minAndroid);
      setChangelog(editingApp.currentVersion.changelog);
      setSha256(editingApp.currentVersion.sha256 || '');
      setIconGlyph(editingApp.iconGlyph || 'layers');
      setIconUrl(editingApp.iconUrl || '');
      setHeroImage(editingApp.heroImage || '');
      setScreenshotDraft('');
      setScreenshotsList(editingApp.screenshots || []);
      setShotOrientations({});
      setExternalUrl(editingApp.externalDownload.url);
      setSourceLabel(editingApp.externalDownload.sourceLabel || '');
      setSourceType(editingApp.externalDownload.sourceType || 'official_site');
      setAuthorizationNote(editingApp.externalDownload.authorizationNote || '');
      setLinkHealth(editingApp.externalDownload.linkHealth || 'ok');
      setPrivacyPolicyUrl(editingApp.privacyPolicyUrl || '');
      setTagsRaw((editingApp.tags || []).join(', '));
      setPermissionsRaw((editingApp.permissionsSummary || []).join(', '));
      setDeveloperName(editingApp.developerName || '');
      setDeveloperVerified(Boolean(editingApp.developerVerified));
      setStatus(editingApp.status);
      setVisible(editingApp.visible !== false);
      setFeatured(Boolean(editingApp.featured));
      setTrending(Boolean(editingApp.trending));
      setFeaturedRankRaw(
        typeof editingApp.featuredRank === 'number' ? String(editingApp.featuredRank) : '',
      );
      setAlternativeNamesRaw((editingApp.alternativeNames || []).join(', '));
      setSearchKeywordsRaw((editingApp.searchKeywords || []).join(', '));
    } else {
      setName('');
      setPackageName('');
      setSlug('');
      setCategorySlug('tools');
      setAppType('app');
      setShortDescription('');
      setFullDescription('');
      setVersionName('1.0.0');
      setVersionCode('100');
      setFileSizeLabel('24 MB');
      setAgeRating('3+');
      setSizeVerified(true);
      setMinAndroid('Android 8+');
      setChangelog('Initial catalog release.');
      setSha256('');
      setIconGlyph('layers');
      setIconUrl('');
      setHeroImage('');
      setScreenshotDraft('');
      setScreenshotsList([]);
      setShotOrientations({});
      setExternalUrl('');
      setSourceLabel('');
      setSourceType('official_site');
      setAuthorizationNote('');
      setLinkHealth('ok');
      setPrivacyPolicyUrl('');
      setTagsRaw('');
      setPermissionsRaw('See publisher page for permissions');
      setDeveloperName('');
      setDeveloperVerified(true);
      setStatus('published');
      setVisible(true);
      setFeatured(false);
      setTrending(false);
      setFeaturedRankRaw('');
      setAlternativeNamesRaw('');
      setSearchKeywordsRaw('');
    }
    setSaving(false);
    setFormError(null);
  }, [open, editingApp]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parseCsv = (raw: string): string[] =>
    Array.from(
      new Set(
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );

  const handleAddScreenshots = () => {
    const incoming = screenshotDraft
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    setScreenshotsList((prev) => Array.from(new Set([...prev, ...incoming])).slice(0, 8));
    setScreenshotDraft('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      const extraDraftShots = screenshotDraft
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const screenshots = Array.from(new Set([...screenshotsList, ...extraDraftShots])).slice(0, 8);
      const tags = parseCsv(tagsRaw);
      const permissionsSummary = parseCsv(permissionsRaw);
      const alternativeNames = parseCsv(alternativeNamesRaw);
      const searchKeywords = parseCsv(searchKeywordsRaw);
      const parsedRank = featuredRankRaw.trim()
        ? Math.min(100, Math.max(1, Math.floor(Number(featuredRankRaw))))
        : null;

      if (isEditing && editingApp) {
        const res = await onUpdate(editingApp.id, {
          name,
          packageName,
          slug: slug.trim() || undefined,
          shortDescription,
          fullDescription,
          categorySlug,
          appType,
          iconGlyph,
          iconUrl,
          heroImage,
          screenshots,
          externalUrl,
          sourceLabel: sourceLabel.trim() || undefined,
          sourceType,
          authorizationNote: authorizationNote.trim() || undefined,
          linkHealth,
          privacyPolicyUrl: privacyPolicyUrl.trim() || undefined,
          versionName,
          versionCode: Number(versionCode) || 1,
          fileSizeLabel,
          minAndroid,
          changelog,
          sha256: sha256.trim(),
          tags,
          permissionsSummary,
          developerName: developerName.trim() || undefined,
          developerVerified,
          status,
          visible,
          featured,
          trending,
          featuredRank: Number.isFinite(parsedRank) ? parsedRank : null,
          ageRating,
          sizeVerified,
          alternativeNames,
          searchKeywords,
        });
        if (!res.ok) {
          const msg = res.error || 'Could not update listing.';
          setFormError(msg);
          notify(msg, 'error');
          return;
        }
        notify(`Saved all changes for ${name.trim()}.`, 'success');
        if (res.app && onUpdated) {
          onUpdated(res.app);
        }
        onClose();
        return;
      }

      const res = await onCreate({
        name,
        packageName,
        shortDescription,
        fullDescription,
        categorySlug,
        appType,
        tags:
          tags.length > 0
            ? tags.slice(0, 6)
            : Array.from(new Set([categorySlug, appType, ...searchKeywords])).slice(0, 6),
        iconGlyph,
        iconUrl,
        heroImage,
        versionName,
        versionCode: Number(versionCode) || 1,
        fileSizeLabel,
        sizeVerified,
        ageRating,
        minAndroid,
        changelog,
        sha256: sha256.trim() || undefined,
        externalUrl,
        sourceLabel: sourceLabel.trim() || undefined,
        sourceType,
        authorizationNote: authorizationNote.trim() || undefined,
        privacyPolicyUrl: privacyPolicyUrl.trim() || undefined,
        permissionsSummary:
          permissionsSummary.length > 0
            ? permissionsSummary
            : ['See publisher page for permissions'],
        screenshots,
        alternativeNames,
        searchKeywords,
      });
      if (!res.ok) {
        const msg = res.error || 'Could not publish listing.';
        setFormError(msg);
        notify(msg, 'error');
        return;
      }
      notify(`Published ${name.trim()} to catalog.`, 'success');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-app-modal-title"
    >
      <button
        type="button"
        aria-label="Close app form modal"
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-y-auto glass-panel rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 id="quick-app-modal-title" className="text-xl font-semibold text-[#F7F7FA]">
              {isEditing ? `Edit App · ${editingApp?.name}` : 'Add App to MARUF Store'}
            </h2>
            <p className="text-xs text-[#A8A8B3] mt-0.5">
              {isEditing
                ? 'Edit every field of this listing, including package ID, version, download source, media, and visibility.'
                : 'Register an authorized external HTTPS download source (no APK hosting).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#A8A8B3] hover:text-[#F7F7FA]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Identity & Classification */}
          <div className="space-y-3.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
              Identity & Listing Info
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="admin-app-name" className="text-xs font-medium text-[#A8A8B3]">
                  App Name *
                </label>
                <input
                  id="admin-app-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aurora Studio Pro"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-app-pkg" className="text-xs font-medium text-[#A8A8B3]">
                  Package ID *
                </label>
                <input
                  id="admin-app-pkg"
                  type="text"
                  required
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="com.studio.appname"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
            </div>

            {isEditing && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="admin-app-slug" className="text-xs font-medium text-[#A8A8B3]">
                    URL Slug
                  </label>
                  <input
                    id="admin-app-slug"
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="my-app-slug"
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="admin-app-dev" className="text-xs font-medium text-[#A8A8B3]">
                    Developer / Publisher Name
                  </label>
                  <input
                    id="admin-app-dev"
                    type="text"
                    value={developerName}
                    onChange={(e) => setDeveloperName(e.target.value)}
                    placeholder="Publisher Studio"
                    className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="admin-app-cat" className="text-xs font-medium text-[#A8A8B3]">
                  Category
                </label>
                <select
                  id="admin-app-cat"
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2.5 text-xs"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.slug} value={cat.slug} className="bg-[#121216]">
                      {cat.name} ({cat.group})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-app-type" className="text-xs font-medium text-[#A8A8B3]">
                  Section
                </label>
                <select
                  id="admin-app-type"
                  value={appType}
                  onChange={(e) => setAppType(e.target.value as 'app' | 'game')}
                  className="glass-input w-full rounded-xl px-3 py-2.5 text-xs"
                >
                  <option value="app" className="bg-[#121216]">App</option>
                  <option value="game" className="bg-[#121216]">Game</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-app-age" className="text-xs font-medium text-[#A8A8B3]">
                  Age Rating
                </label>
                <input
                  id="admin-app-age"
                  type="text"
                  value={ageRating}
                  onChange={(e) => setAgeRating(e.target.value)}
                  placeholder="3+, 12+, 16+"
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-app-short" className="text-xs font-medium text-[#A8A8B3]">
                Short Tagline (10–160 chars) *
              </label>
              <input
                id="admin-app-short"
                type="text"
                required
                minLength={10}
                maxLength={160}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Concise one-line summary shown on storefront cards (10–160 chars)"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-app-full" className="text-xs font-medium text-[#A8A8B3]">
                Full Description
              </label>
              <textarea
                id="admin-app-full"
                rows={3}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                placeholder="Detailed overview, capabilities, and release notes..."
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm resize-none"
              />
            </div>
          </div>

          {/* Media & Icon Preview */}
          <div className="space-y-3.5 pt-3 border-t border-white/[0.08]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
              Icon, Banner & Screenshots
            </h3>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
              <AppIconTile
                glyph={iconGlyph}
                iconUrl={iconUrl.trim() || undefined}
                name={name || editingApp?.name || 'App'}
                size="md"
                goldAccent
              />
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="admin-app-icon" className="text-[11px] font-medium text-[#A8A8B3]">
                    App Icon URL (optional HTTPS)
                  </label>
                  <input
                    id="admin-app-icon"
                    type="url"
                    value={iconUrl}
                    onChange={(e) => setIconUrl(e.target.value)}
                    placeholder="https://.../icon.png"
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="admin-app-glyph" className="text-[11px] font-medium text-[#A8A8B3]">
                    Fallback Icon Glyph
                  </label>
                  <select
                    id="admin-app-glyph"
                    value={iconGlyph}
                    onChange={(e) => setIconGlyph(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs capitalize"
                  >
                    {ICON_GLYPH_OPTIONS.map((g) => (
                      <option key={g} value={g} className="bg-[#121216] capitalize">
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-app-hero" className="text-xs font-medium text-[#A8A8B3]">
                Feature Banner URL (optional HTTPS)
              </label>
              <input
                id="admin-app-hero"
                type="url"
                value={heroImage}
                onChange={(e) => setHeroImage(e.target.value)}
                placeholder="https://.../banner.jpg"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="admin-app-screens" className="text-xs font-medium text-[#A8A8B3]">
                  Screenshots ({screenshotsList.length}/8)
                </label>
                {screenshotsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setScreenshotsList([])}
                    className="text-[11px] text-rose-300 hover:text-rose-200"
                  >
                    Clear all
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  id="admin-app-screens"
                  type="text"
                  value={screenshotDraft}
                  onChange={(e) => setScreenshotDraft(e.target.value)}
                  placeholder="Paste HTTPS screenshot URL(s), comma-separated"
                  className="glass-input flex-1 rounded-xl px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={screenshotsList.length >= 8 || !screenshotDraft.trim()}
                  onClick={handleAddScreenshots}
                  className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-semibold text-[#F4CF6A] disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
              {screenshotsList.length > 0 && (
                <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {screenshotsList.map((url, idx) => {
                    const orient = shotOrientations[url] || 'landscape';
                    const dims =
                      orient === 'portrait'
                        ? 'w-[84px] aspect-[9/17]'
                        : orient === 'square'
                          ? 'w-[100px] aspect-square'
                          : 'w-[160px] aspect-[16/9]';
                    return (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative shrink-0 ${dims} rounded-xl overflow-hidden border border-white/12 bg-[#141418]`}
                      >
                        <SmartMediaImage
                          src={url}
                          alt={`Screenshot ${idx + 1}`}
                          fallbackLabel="Invalid"
                          onAspectDetected={(o) =>
                            setShotOrientations((prev) =>
                              prev[url] === o ? prev : { ...prev, [url]: o },
                            )
                          }
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Remove screenshot ${idx + 1}`}
                          onClick={() =>
                            setScreenshotsList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white hover:bg-rose-600 flex items-center justify-center"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Release & External APK Download Source */}
          <div className="space-y-3.5 pt-3 border-t border-white/[0.08]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
              APK Download Source & Version
            </h3>

            <div className="space-y-1">
              <label htmlFor="admin-app-url" className="text-xs font-medium text-[#F4CF6A]">
                Download URL *
              </label>
              <input
                id="admin-app-url"
                type="url"
                required
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://example.com/app.apk or supported HTTPS link"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
              />
              <p className="text-[11px] text-[#74747F]">
                Supports direct HTTPS APK URLs, GitHub Releases, MediaFire, Telegram, Google Drive, Dropbox, and MEGA.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="admin-app-source-label" className="text-xs font-medium text-[#A8A8B3]">
                  Source Label
                </label>
                <input
                  id="admin-app-source-label"
                  type="text"
                  value={sourceLabel}
                  onChange={(e) => setSourceLabel(e.target.value)}
                  placeholder="e.g. GitHub Releases"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-source-type" className="text-xs font-medium text-[#A8A8B3]">
                  Source Type
                </label>
                <select
                  id="admin-app-source-type"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as ExternalSourceType)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {SOURCE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#121216]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              {isEditing && (
                <div className="space-y-1">
                  <label htmlFor="admin-app-health" className="text-xs font-medium text-[#A8A8B3]">
                    Link Health
                  </label>
                  <select
                    id="admin-app-health"
                    value={linkHealth}
                    onChange={(e) => setLinkHealth(e.target.value as LinkHealth)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="ok" className="bg-[#121216]">Healthy (OK)</option>
                    <option value="reported" className="bg-[#121216]">Reported</option>
                    <option value="dead" className="bg-[#121216]">Dead / Broken</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="admin-app-authnote" className="text-xs font-medium text-[#A8A8B3]">
                  Authorization Note
                </label>
                <input
                  id="admin-app-authnote"
                  type="text"
                  value={authorizationNote}
                  onChange={(e) => setAuthorizationNote(e.target.value)}
                  placeholder="Official signed release link provided by publisher."
                  className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-privacy" className="text-xs font-medium text-[#A8A8B3]">
                  Privacy Policy URL (optional HTTPS)
                </label>
                <input
                  id="admin-app-privacy"
                  type="url"
                  value={privacyPolicyUrl}
                  onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
                  placeholder="https://.../privacy-policy"
                  className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label htmlFor="admin-app-ver" className="text-xs font-medium text-[#A8A8B3]">
                  Version *
                </label>
                <input
                  id="admin-app-ver"
                  type="text"
                  required
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-vcode" className="text-xs font-medium text-[#A8A8B3]">
                  Version Code *
                </label>
                <input
                  id="admin-app-vcode"
                  type="number"
                  min={1}
                  required
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-size" className="text-xs font-medium text-[#A8A8B3]">
                  Size Label
                </label>
                <input
                  id="admin-app-size"
                  type="text"
                  value={fileSizeLabel}
                  onChange={(e) => setFileSizeLabel(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-min" className="text-xs font-medium text-[#A8A8B3]">
                  Min Android
                </label>
                <input
                  id="admin-app-min"
                  type="text"
                  value={minAndroid}
                  onChange={(e) => setMinAndroid(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-app-sha" className="text-xs font-medium text-[#A8A8B3]">
                SHA-256 Checksum (optional 64-char hex)
              </label>
              <input
                id="admin-app-sha"
                type="text"
                value={sha256}
                onChange={(e) => setSha256(e.target.value)}
                placeholder="Optional verified APK SHA-256 checksum"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-app-changelog" className="text-xs font-medium text-[#A8A8B3]">
                What&apos;s New / Changelog
              </label>
              <textarea
                id="admin-app-changelog"
                rows={2}
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="Release notes and changes in this version..."
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs resize-none"
              />
            </div>
          </div>

          {/* Tags, Permissions, SEO & Status */}
          <div className="space-y-3.5 pt-3 border-t border-white/[0.08]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#F4CF6A]">
              Metadata, Search & Publishing Status
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="admin-app-tags" className="text-xs font-medium text-[#A8A8B3]">
                  Tags (comma-separated)
                </label>
                <input
                  id="admin-app-tags"
                  type="text"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="tools, utility, offline, no-ads"
                  className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-perms" className="text-xs font-medium text-[#A8A8B3]">
                  Permissions Summary (comma-separated)
                </label>
                <input
                  id="admin-app-perms"
                  type="text"
                  value={permissionsRaw}
                  onChange={(e) => setPermissionsRaw(e.target.value)}
                  placeholder="Internet, Storage, Notifications"
                  className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="admin-app-altnames" className="text-xs font-medium text-[#A8A8B3]">
                  Alternative Search Names (comma-separated)
                </label>
                <input
                  id="admin-app-altnames"
                  type="text"
                  value={alternativeNamesRaw}
                  onChange={(e) => setAlternativeNamesRaw(e.target.value)}
                  placeholder="e.g. BS Tournament, Khelo BD"
                  className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="admin-app-keywords" className="text-xs font-medium text-[#A8A8B3]">
                  Search Keywords (comma-separated)
                </label>
                <input
                  id="admin-app-keywords"
                  type="text"
                  value={searchKeywordsRaw}
                  onChange={(e) => setSearchKeywordsRaw(e.target.value)}
                  placeholder="e.g. esports, battle game, tournament"
                  className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
                />
              </div>
            </div>

            {isEditing && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label htmlFor="admin-app-status" className="text-xs font-medium text-[#A8A8B3]">
                    Listing Status
                  </label>
                  <select
                    id="admin-app-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AppStatus)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {APP_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-[#121216]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="admin-app-rank" className="text-xs font-medium text-[#A8A8B3]">
                    Featured Rank (optional 1–100)
                  </label>
                  <input
                    id="admin-app-rank"
                    type="number"
                    min={1}
                    max={100}
                    value={featuredRankRaw}
                    onChange={(e) => setFeaturedRankRaw(e.target.value)}
                    placeholder="Auto"
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sizeVerified}
                  onChange={(e) => setSizeVerified(e.target.checked)}
                  className="accent-[#D9A438] w-4 h-4"
                />
                <span>Mark file size as verified</span>
              </label>

              {isEditing && (
                <>
                  <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={(e) => setVisible(e.target.checked)}
                      className="accent-[#D9A438] w-4 h-4"
                    />
                    <span>Visible in store</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={developerVerified}
                      onChange={(e) => setDeveloperVerified(e.target.checked)}
                      className="accent-[#D9A438] w-4 h-4"
                    />
                    <span>Verified publisher</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                      className="accent-[#D9A438] w-4 h-4"
                    />
                    <span>Featured</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={trending}
                      onChange={(e) => setTrending(e.target.checked)}
                      className="accent-[#D9A438] w-4 h-4"
                    />
                    <span>Trending</span>
                  </label>
                </>
              )}
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            >
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-medium text-[#A8A8B3] hover:text-[#F7F7FA]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {isEditing ? <Save className="w-3.5 h-3.5" /> : <PlusCircle className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish App'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
