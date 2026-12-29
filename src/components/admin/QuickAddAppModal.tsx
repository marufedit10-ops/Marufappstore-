import { useEffect, useState, type FormEvent } from 'react';
import { X, PlusCircle, Save } from 'lucide-react';
import { CATEGORIES } from '../../config/brand';
import type { AppListing } from '../../types/app';
import type { SubmitAppInput, UpdateAppAdminInput } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';

interface QuickAddAppModalProps {
  open: boolean;
  editingApp?: AppListing | null;
  onClose: () => void;
  onCreate: (input: SubmitAppInput) => Promise<{ ok: boolean; error?: string }>;
  onUpdate: (appId: string, input: UpdateAppAdminInput) => Promise<{ ok: boolean; error?: string }>;
}

export function QuickAddAppModal({
  open,
  editingApp,
  onClose,
  onCreate,
  onUpdate,
}: QuickAddAppModalProps) {
  const { notify } = useToast();
  const isEditing = Boolean(editingApp);

  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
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
  const [iconUrl, setIconUrl] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [screenshotsRaw, setScreenshotsRaw] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState('');
  const [alternativeNamesRaw, setAlternativeNamesRaw] = useState('');
  const [searchKeywordsRaw, setSearchKeywordsRaw] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingApp) {
      setName(editingApp.name);
      setPackageName(editingApp.packageName);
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
      setIconUrl(editingApp.iconUrl || '');
      setHeroImage(editingApp.heroImage || '');
      setScreenshotsRaw(editingApp.screenshots.join('\n'));
      setExternalUrl(editingApp.externalDownload.url);
      setPrivacyPolicyUrl(editingApp.privacyPolicyUrl || '');
      setAlternativeNamesRaw((editingApp.alternativeNames || []).join(', '));
      setSearchKeywordsRaw((editingApp.searchKeywords || []).join(', '));
    } else {
      setName('');
      setPackageName('');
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
      setIconUrl('');
      setHeroImage('');
      setScreenshotsRaw('');
      setExternalUrl('');
      setPrivacyPolicyUrl('');
      setAlternativeNamesRaw('');
      setSearchKeywordsRaw('');
    }
    setSaving(false);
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const screenshots = screenshotsRaw
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const alternativeNames = alternativeNamesRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const searchKeywords = searchKeywordsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (isEditing && editingApp) {
        const res = await onUpdate(editingApp.id, {
          name,
          shortDescription,
          fullDescription,
          categorySlug,
          appType,
          iconUrl,
          heroImage,
          screenshots,
          externalUrl,
          privacyPolicyUrl: privacyPolicyUrl.trim() || undefined,
          versionName,
          versionCode: Number(versionCode) || 1,
          fileSizeLabel,
          minAndroid,
          changelog,
          ageRating,
          sizeVerified,
          alternativeNames,
          searchKeywords,
        });
        if (!res.ok) {
          notify(res.error || 'Could not update listing.', 'error');
          return;
        }
        notify(`Updated ${name.trim()}.`, 'success');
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
        tags: Array.from(new Set([categorySlug, appType, ...searchKeywords])).slice(0, 6),
        iconGlyph: 'layers',
        iconUrl,
        heroImage,
        versionName,
        versionCode: Number(versionCode) || 1,
        fileSizeLabel,
        sizeVerified,
        ageRating,
        minAndroid,
        changelog,
        externalUrl,
        privacyPolicyUrl: privacyPolicyUrl.trim() || undefined,
        permissionsSummary: ['See publisher page for permissions'],
        screenshots,
        alternativeNames,
        searchKeywords,
      });
      if (!res.ok) {
        notify(res.error || 'Could not publish listing.', 'error');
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

      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-panel rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div>
            <h2 id="quick-app-modal-title" className="text-xl font-semibold text-[#F7F7FA]">
              {isEditing ? `Edit ${editingApp?.name}` : 'Add App to MARUF Store'}
            </h2>
            <p className="text-xs text-[#A8A8B3] mt-0.5">
              Register an authorized external HTTPS download source (no APK hosting).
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="admin-app-name" className="text-xs font-medium text-[#A8A8B3]">
                App Name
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
                Package ID
              </label>
              <input
                id="admin-app-pkg"
                type="text"
                required
                disabled={isEditing}
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="com.studio.appname"
                className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono disabled:opacity-55"
              />
            </div>
          </div>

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
              Short Tagline
            </label>
            <input
              id="admin-app-short"
              type="text"
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Concise one-line summary shown on storefront cards"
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

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="admin-app-ver" className="text-xs font-medium text-[#A8A8B3]">
                Version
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
                Version Code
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="admin-app-icon" className="text-xs font-medium text-[#A8A8B3]">
                App Icon URL (optional HTTPS)
              </label>
              <input
                id="admin-app-icon"
                type="url"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="https://.../icon.png"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono"
              />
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

          <div className="space-y-1">
            <label htmlFor="admin-app-screens" className="text-xs font-medium text-[#A8A8B3]">
              Screenshot URLs (optional, one per line or comma-separated)
            </label>
            <textarea
              id="admin-app-screens"
              rows={2}
              value={screenshotsRaw}
              onChange={(e) => setScreenshotsRaw(e.target.value)}
              placeholder="https://.../screen1.png"
              className="glass-input w-full rounded-xl px-3.5 py-2 text-xs font-mono resize-none"
            />
          </div>

          {isEditing && (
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
          )}

          <label className="inline-flex items-center gap-2 text-xs text-[#F7F7FA] cursor-pointer">
            <input
              type="checkbox"
              checked={sizeVerified}
              onChange={(e) => setSizeVerified(e.target.checked)}
              className="accent-[#D9A438] w-4 h-4"
            />
            <span>Mark file size as verified</span>
          </label>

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
