import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, ImagePlus, Save, Send, Trash2, X } from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
import type { SubmitAppInput } from '../../contexts/StoreContext';
import type { AppListing, ExternalSourceType } from '../../types/app';
import { AppIconTile, ICON_GLYPH_OPTIONS } from '../apps/AppIconTile';
import { SmartMediaImage, type DetectedOrientation } from '../apps/SmartMediaImage';

interface DeveloperAppEditorModalProps {
  app: AppListing | null;
  isAdmin?: boolean;
  onClose: () => void;
  onSave: (
    appId: string,
    input: SubmitAppInput & { submitForReview: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  onSuccess: (message: string) => void;
}

const SOURCE_TYPE_OPTIONS: { value: ExternalSourceType; label: string }[] = [
  { value: 'official_site', label: 'Official Site' },
  { value: 'github_release', label: 'GitHub Release' },
  { value: 'authorized_mirror', label: 'Authorized Mirror' },
  { value: 'other_authorized', label: 'Other Authorized' },
];

export function DeveloperAppEditorModal({
  app,
  isAdmin = false,
  onClose,
  onSave,
  onSuccess,
}: DeveloperAppEditorModalProps) {
  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [appType, setAppType] = useState<'app' | 'game'>('app');
  const [categorySlug, setCategorySlug] = useState<string>(CATEGORIES[0].slug);
  const [iconGlyph, setIconGlyph] = useState('layers');
  const [iconUrl, setIconUrl] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [screenshotDraft, setScreenshotDraft] = useState('');
  const [screenshotsList, setScreenshotsList] = useState<string[]>([]);
  const [shotOrientations, setShotOrientations] = useState<Record<string, DetectedOrientation>>({});
  const [ageRating, setAgeRating] = useState('');
  const [sizeVerified, setSizeVerified] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('100');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [minAndroid, setMinAndroid] = useState('Android 9+');
  const [changelog, setChangelog] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceType, setSourceType] = useState<ExternalSourceType>('official_site');
  const [authorizationNote, setAuthorizationNote] = useState('');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState('');
  const [sha256, setSha256] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [permissionsInput, setPermissionsInput] = useState('');
  const [altNamesInput, setAltNamesInput] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!app) return;
    const pc = app.status === 'published' && !isAdmin ? app.pendingChanges : null;
    setName(pc?.name || app.name);
    setPackageName(pc?.packageName || app.packageName);
    setAppType(pc?.appType || app.appType || 'app');
    setCategorySlug(pc?.categorySlug || app.categorySlug);
    setIconGlyph(pc?.iconGlyph || app.iconGlyph || 'layers');
    setIconUrl(pc?.iconUrl || app.iconUrl || '');
    setHeroImage(pc?.heroImage || app.heroImage || '');
    setScreenshotDraft('');
    setScreenshotsList(pc?.screenshots && pc.screenshots.length > 0 ? pc.screenshots : app.screenshots || []);
    setShotOrientations({});
    setAgeRating(pc?.ageRating || app.ageRating || '');
    setSizeVerified(pc?.sizeVerified !== undefined ? pc.sizeVerified : Boolean(app.sizeVerified));
    setShortDescription(pc?.shortDescription || app.shortDescription);
    setFullDescription(pc?.fullDescription || app.fullDescription);
    setVersionName(pc?.versionName || app.currentVersion.versionName);
    setVersionCode(String(pc?.versionCode || app.currentVersion.versionCode));
    setFileSizeLabel(pc?.fileSizeLabel || app.currentVersion.fileSizeLabel);
    setMinAndroid(pc?.minAndroid || app.currentVersion.minAndroid);
    setChangelog(pc?.changelog ?? app.currentVersion.changelog);
    setExternalUrl(pc?.externalDownloadUrl || app.externalDownload.url);
    setSourceLabel(pc?.sourceLabel || app.externalDownload.sourceLabel || '');
    setSourceType(pc?.sourceType || app.externalDownload.sourceType || 'official_site');
    setAuthorizationNote(pc?.authorizationNote || app.externalDownload.authorizationNote || '');
    setPrivacyPolicyUrl(pc?.privacyPolicyUrl || app.privacyPolicyUrl || '');
    setSha256(pc?.sha256 || app.currentVersion.sha256 || '');
    setTagsInput((pc?.tags && pc.tags.length > 0 ? pc.tags : app.tags).join(', '));
    setPermissionsInput(
      (pc?.permissionsSummary && pc.permissionsSummary.length > 0
        ? pc.permissionsSummary
        : app.permissionsSummary
      ).join(', '),
    );
    setAltNamesInput(
      (pc?.alternativeNames && pc.alternativeNames.length > 0
        ? pc.alternativeNames
        : app.alternativeNames || []
      ).join(', '),
    );
    setKeywordsInput(
      (pc?.searchKeywords && pc.searchKeywords.length > 0
        ? pc.searchKeywords
        : app.searchKeywords || []
      ).join(', '),
    );
    setSaving(false);
    setError(null);
  }, [app, isAdmin]);

  if (!app) return null;

  const isPublished = app.status === 'published';
  const feedbackText = app.rejectionReason || app.adminNote;

  const handleAction = async (submitForReview: boolean, e?: FormEvent) => {
    e?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const extraDraftShots = screenshotDraft
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const mergedScreenshots = Array.from(new Set([...screenshotsList, ...extraDraftShots])).slice(0, 8);
      const res = await onSave(app.id, {
        name,
        packageName,
        appType,
        categorySlug,
        iconGlyph,
        iconUrl: iconUrl.trim() || undefined,
        heroImage: heroImage.trim() || undefined,
        screenshots: mergedScreenshots,
        ageRating: ageRating.trim() || undefined,
        sizeVerified,
        shortDescription,
        fullDescription,
        versionName,
        versionCode: Number(versionCode) || 1,
        fileSizeLabel: fileSizeLabel || 'Varies',
        minAndroid,
        changelog,
        externalUrl,
        sourceLabel: sourceLabel.trim() || undefined,
        sourceType,
        authorizationNote: authorizationNote.trim() || undefined,
        privacyPolicyUrl: privacyPolicyUrl.trim() || undefined,
        sha256,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        permissionsSummary: permissionsInput.split(',').map((p) => p.trim()).filter(Boolean),
        alternativeNames: altNamesInput.split(',').map((s) => s.trim()).filter(Boolean),
        searchKeywords: keywordsInput.split(',').map((s) => s.trim()).filter(Boolean),
        submitForReview,
      });

      if (!res.ok) {
        setError(res.error || 'Could not save listing changes.');
        return;
      }

      onSuccess(
        isPublished && !isAdmin
          ? `Full update for ${name.trim()} submitted for admin review. Your live listing remains active.`
          : isPublished && isAdmin && submitForReview
            ? `Saved live changes for ${name.trim()}.`
            : submitForReview
              ? `${name.trim()} submitted for admin review.`
              : `Draft saved for ${name.trim()}.`,
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-edit-app-title"
    >
      <div className="glass-panel rounded-3xl w-full max-w-3xl p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h2 id="dev-edit-app-title" className="text-lg sm:text-xl font-semibold text-[#F7F7FA]">
              {isPublished ? 'Edit Published App' : 'Edit & Resubmit'} · {app.name}
            </h2>
            <p className="text-xs text-[#A8A8B3] mt-0.5 capitalize">
              Current status: {app.status.replace('_', ' ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app editor"
            className="text-[#74747F] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isPublished && !isAdmin && (
          <div className="rounded-2xl bg-[#D9A438]/10 border border-[#F4CF6A]/25 p-3.5 text-xs text-[#DFC27D] leading-relaxed">
            You can edit every field of this published app. Changes are staged for admin approval so the current live listing stays online safely until reviewed.
          </div>
        )}

        {feedbackText && (
          <div className="rounded-2xl bg-rose-500/12 border border-rose-400/30 p-4 flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <div>
              <p className="font-semibold text-rose-300">Moderator Feedback</p>
              <p className="mt-0.5 leading-relaxed">{feedbackText}</p>
            </div>
          </div>
        )}

        <form onSubmit={(e) => handleAction(true, e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">App Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Package Name *</label>
            <input
              type="text"
              required
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Listing Type</label>
            <select
              value={appType}
              onChange={(e) => setAppType(e.target.value as 'app' | 'game')}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm"
            >
              <option value="app" className="bg-[#121216]">App</option>
              <option value="game" className="bg-[#121216]">Game</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Category</label>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug} className="bg-[#121216]">
                  {c.group === 'game' ? 'Game · ' : ''}{c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 flex items-center gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
            <AppIconTile
              glyph={iconGlyph}
              iconUrl={iconUrl.trim() || undefined}
              name={name || app.name}
              size="md"
              goldAccent
            />
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#A8A8B3]">App Icon HTTPS URL</label>
                <input
                  type="url"
                  value={iconUrl}
                  onChange={(e) => setIconUrl(e.target.value)}
                  placeholder="https://cdn.example.com/icon.png"
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#A8A8B3]">Fallback Glyph</label>
                <select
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

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Feature Banner HTTPS URL</label>
            <input
              type="url"
              value={heroImage}
              onChange={(e) => setHeroImage(e.target.value)}
              placeholder="https://cdn.example.com/banner.jpg"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
            />
          </div>

          {/* Screenshots */}
          <div className="sm:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#A8A8B3]">Screenshots ({screenshotsList.length}/8)</label>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={screenshotDraft}
                onChange={(e) => setScreenshotDraft(e.target.value)}
                placeholder="Paste HTTPS screenshot URL(s)"
                className="glass-input flex-1 rounded-xl px-3 py-2 text-xs font-mono"
              />
              <button
                type="button"
                disabled={screenshotsList.length >= 8 || !screenshotDraft.trim()}
                onClick={() => {
                  const incoming = screenshotDraft
                    .split(/[\n,]/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  if (incoming.length === 0) return;
                  setScreenshotsList((prev) => Array.from(new Set([...prev, ...incoming])).slice(0, 8));
                  setScreenshotDraft('');
                }}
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
                          setShotOrientations((prev) => (prev[url] === o ? prev : { ...prev, [url]: o }))
                        }
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setScreenshotsList((prev) => prev.filter((_, i) => i !== idx))}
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

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Short Description *</label>
            <input
              type="text"
              required
              maxLength={120}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Full Description</label>
            <textarea
              rows={3}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-sm resize-none"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Download URL *</label>
            <input
              type="url"
              required
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://example.com/app.apk or supported HTTPS link"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
            />
            <p className="text-[11px] text-[#74747F]">
              Supports direct HTTPS APK links, GitHub Releases, MediaFire, Telegram, Google Drive, Dropbox, and MEGA.
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Source Label</label>
            <input
              type="text"
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g. Official Site / GitHub Releases"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Source Type</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as ExternalSourceType)}
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
            >
              {SOURCE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#121216]">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Authorization Note</label>
            <input
              type="text"
              value={authorizationNote}
              onChange={(e) => setAuthorizationNote(e.target.value)}
              placeholder="Direct signed release hosted by the official publisher."
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Privacy Policy URL (optional HTTPS)</label>
            <input
              type="url"
              value={privacyPolicyUrl}
              onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
              placeholder="https://yourstudio.example/privacy"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
            />
          </div>

          <div className="grid grid-cols-2 sm:col-span-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A8A8B3]">Version *</label>
              <input
                type="text"
                required
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A8A8B3]">Code *</label>
              <input
                type="number"
                min={1}
                required
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A8A8B3]">Size</label>
              <input
                type="text"
                value={fileSizeLabel}
                onChange={(e) => setFileSizeLabel(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#A8A8B3]">Min Android</label>
              <input
                type="text"
                value={minAndroid}
                onChange={(e) => setMinAndroid(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Tags (comma-separated)</label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Age Rating</label>
            <input
              type="text"
              value={ageRating}
              onChange={(e) => setAgeRating(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Permissions Summary (comma-separated)</label>
            <input
              type="text"
              value={permissionsInput}
              onChange={(e) => setPermissionsInput(e.target.value)}
              placeholder="Internet, Camera, Storage"
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Alternative Search Names</label>
            <input
              type="text"
              value={altNamesInput}
              onChange={(e) => setAltNamesInput(e.target.value)}
              placeholder="Optional aliases (comma-separated)"
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">Search Keywords</label>
            <input
              type="text"
              value={keywordsInput}
              onChange={(e) => setKeywordsInput(e.target.value)}
              placeholder="Optional keywords (comma-separated)"
              className="glass-input w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">SHA-256 (optional)</label>
            <input
              type="text"
              value={sha256}
              onChange={(e) => setSha256(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-[#A8A8B3]">What&apos;s New / Changelog</label>
            <textarea
              rows={2}
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs resize-none"
            />
          </div>

          <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-[#A8A8B3] cursor-pointer">
            <input
              type="checkbox"
              checked={sizeVerified}
              onChange={(e) => setSizeVerified(e.target.checked)}
              className="w-4 h-4 accent-[#C9A962]"
            />
            <span>I verified the APK file size entered above</span>
          </label>

          {error && (
            <p role="alert" className="text-xs text-rose-400 sm:col-span-2">
              {error}
            </p>
          )}

          <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-[#A8A8B3] hover:text-white"
            >
              Cancel
            </button>
            {(!isPublished || isAdmin) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleAction(false)}
                className="px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold text-[#F7F7FA] hover:border-white/35 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Draft'}</span>
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="gold-button px-5 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'Saving...'
                  : isPublished && isAdmin
                    ? 'Save Live Changes'
                    : isPublished
                      ? 'Submit Update for Review'
                      : app.status === 'rejected' || app.status === 'changes_requested'
                        ? 'Resubmit for Review'
                        : 'Submit for Review'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
