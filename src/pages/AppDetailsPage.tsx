import { useState, useEffect, useMemo, useRef, type FormEvent } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Star,
  Copy,
  Check,
  Flag,
  AlertTriangle,
  Download,
  Edit3,
  GitCompareArrows,
  Share2,
  X,
} from 'lucide-react';
import { getCategoryMeta } from '../config/brand';
import { useStore } from '../contexts/StoreContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatCount, formatDate, inferAppType, isAppVisible } from '../utils/catalog';
import { toSafeHref } from '../utils/urlValidator';
import { recordRecentlyViewed } from '../utils/userPreferences';
import { AppIconTile } from '../components/apps/AppIconTile';
import { SmartMediaImage, type DetectedOrientation } from '../components/apps/SmartMediaImage';
import { ReportModal } from '../components/common/ReportModal';
import { QuickAddAppModal } from '../components/admin/QuickAddAppModal';
import { DeveloperAppEditorModal } from '../components/developer/DeveloperAppEditorModal';

export function AppDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    apps,
    reviews,
    appVersions,
    loadReviewsForApp,
    loadVersionsForApp,
    isWishlisted,
    toggleWishlist,
    submitReview,
    replyToReview,
    featureFlags,
    submitNewApp,
    updateAppAdmin,
    editOrResubmitAppDev,
  } = useStore();
  const { user } = useAuth();
  const { notify } = useToast();

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [sourceExpanded, setSourceExpanded] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activeDot, setActiveDot] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [orientations, setOrientations] = useState<Record<string, DetectedOrientation>>({});
  const galleryRef = useRef<HTMLDivElement>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const app = apps.find((a) => a.slug === slug);

  const allMedia = useMemo(() => {
    if (!app) return [];
    return Array.from(new Set([app.heroImage, ...app.screenshots].filter((u): u is string => Boolean(u))));
  }, [app]);

  useEffect(() => {
    if (app?.id) {
      void loadReviewsForApp(app.id);
      void loadVersionsForApp(app.id);
      if (app.status === 'published') {
        recordRecentlyViewed({
          appId: app.id,
          slug: app.slug,
          name: app.name,
          developerName: app.developerName,
          categorySlug: app.categorySlug,
          iconGlyph: app.iconGlyph,
          iconUrl: app.iconUrl,
          viewedAt: new Date().toISOString(),
        });
      }
    }
  }, [app?.id, app?.status, app?.slug, app?.name, app?.developerName, app?.categorySlug, app?.iconGlyph, app?.iconUrl, loadReviewsForApp, loadVersionsForApp]);

  useEffect(() => {
    if (lightboxIndex === null || allMedia.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % allMedia.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + allMedia.length) % allMedia.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [allMedia.length, lightboxIndex]);

  const similarApps = useMemo(() => {
    if (!app) return [];
    const targetType = inferAppType(app);
    return apps
      .filter(
        (other) =>
          other.id !== app.id &&
          isAppVisible(other) &&
          (other.categorySlug === app.categorySlug || inferAppType(other) === targetType),
      )
      .slice(0, 6);
  }, [app, apps]);

  if (!app || (app.status !== 'published' && user?.role !== 'admin' && user?.uid !== app.developerId)) {
    return (
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 pt-16 text-center space-y-5">
        <h1 className="text-2xl font-semibold text-[#F7F7FA]">Listing unavailable</h1>
        <p className="text-sm text-[#A8A8B3]">
          This listing may have been removed, hidden, suspended, or is still awaiting moderation.
        </p>
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 gold-button px-5 py-2.5 rounded-full text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Categories</span>
        </Link>
      </div>
    );
  }

  const categoryMeta = getCategoryMeta(app.categorySlug);
  const appType = inferAppType(app);
  const showVerifiedSize =
    app.sizeVerified && app.currentVersion.fileSizeLabel && app.currentVersion.fileSizeLabel !== 'Varies';
  const hasSupportedAndroid =
    Boolean(app.currentVersion.minAndroid) &&
    app.currentVersion.minAndroid.trim().toLowerCase() !== 'varies' &&
    app.currentVersion.minAndroid.trim().toLowerCase() !== 'unknown';
  const versionHistory = (appVersions[app.id] || []).filter(
    (v) => v.status !== 'rejected' && v.versionName !== app.currentVersion.versionName,
  );
  const appReviews = reviews
    .filter((r) => r.appId === app.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const saved = isWishlisted(app.id);
  const canReply = user?.role === 'admin' || user?.uid === app.developerId;
  const fullTextLong = (app.fullDescription || '').length > 210;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/apps/${app.slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: app.name, text: app.shortDescription, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      notify('App link copied to clipboard.', 'success');
    } catch {
      notify('Copy the URL from your browser bar to share.', 'info');
    }
  };

  const handleCopyHash = async () => {
    if (!app.currentVersion.sha256) return;
    try {
      await navigator.clipboard.writeText(app.currentVersion.sha256);
      setCopiedHash(true);
      notify('SHA-256 checksum copied.', 'success');
      window.setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      notify('Select the hash text directly to copy.', 'info');
    }
  };

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = submitReview(app.id, rating, comment);
    if (!res.ok) {
      setReviewError(res.error || 'Unable to submit review.');
      return;
    }
    setReviewError(null);
    setComment('');
    notify('Your review has been saved.', 'success');
  };

  const handleReplySubmit = (reviewId: string) => {
    const text = replyDrafts[reviewId] || '';
    const res = replyToReview(reviewId, text);
    if (!res.ok) {
      notify(res.error || 'Reply cannot be empty.', 'error');
      return;
    }
    setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
    notify('Developer reply posted.', 'success');
  };

  const handleGalleryScroll = () => {
    const el = galleryRef.current;
    if (!el || allMedia.length <= 1) return;
    const ratio = el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth);
    setActiveDot(Math.min(allMedia.length - 1, Math.round(ratio * (allMedia.length - 1))));
  };

  return (
    <div className="max-w-[960px] mx-auto px-3.5 sm:px-6 pt-3 sm:pt-7 space-y-4 sm:space-y-7 page-enter">
      {/* Top Action Bar matching Panel 3 */}
      <div className="flex items-center justify-between gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:border-[#F4CF6A]/45 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {canReply && (
            <button
              type="button"
              aria-label={`Edit ${app.name}`}
              title="Edit this app listing"
              onClick={() => setEditOpen(true)}
              className="h-8.5 sm:h-10 px-3 sm:px-3.5 rounded-full glass-subtle border border-[#F4CF6A]/35 text-[#F4CF6A] hover:bg-[#D9A438]/15 hover:border-[#F4CF6A]/60 flex items-center gap-1.5 text-xs font-semibold transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Edit App</span>
            </button>
          )}
          {featureFlags.appComparison && (
            <Link
              to={`/compare?apps=${encodeURIComponent(app.id)}`}
              aria-label="Compare app"
              title="Compare this app"
              className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
            >
              <GitCompareArrows className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          )}
          <button
            type="button"
            aria-label="Share app link"
            onClick={handleShare}
            className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full glass-subtle flex items-center justify-center text-[#F7F7FA] hover:text-[#F4CF6A] hover:border-[#F4CF6A]/45 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            type="button"
            aria-label={saved ? 'Remove from saved apps' : 'Save app'}
            onClick={() => {
              toggleWishlist(app);
              notify(
                saved ? `Removed ${app.name} from saved apps.` : `Saved ${app.name}.`,
                'success',
              );
            }}
            className={`w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center transition-colors ${
              saved
                ? 'border-[#F4CF6A]/55 bg-[#D9A438]/20 text-[#F4CF6A]'
                : 'glass-subtle text-[#F7F7FA] hover:border-[#F4CF6A]/45'
            }`}
          >
            <Bookmark className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${saved ? 'fill-[#F4CF6A]' : ''}`} />
          </button>
          <button
            type="button"
            aria-label="Report app or link"
            onClick={() => setReportOpen(true)}
            className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-full glass-subtle flex items-center justify-center text-[#A8A8B3] hover:text-rose-300 transition-colors"
          >
            <Flag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {app.status !== 'published' && (
        <div className="glass-subtle rounded-2xl px-4 py-3 text-xs text-[#F4CF6A] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Previewing non-public listing ({app.status.replace('_', ' ')}). Only admins and the owning developer can view this page.
          </span>
        </div>
      )}

      {/* App Identity Header */}
      <section className="flex items-center gap-3 sm:gap-5">
        <AppIconTile
          glyph={app.iconGlyph}
          iconUrl={app.iconUrl}
          name={app.name}
          size="xl"
          goldAccent
        />
        <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
          <h1 className="font-display text-lg sm:text-3xl font-bold tracking-tight text-[#F7F7FA] leading-tight">
            {app.name}
          </h1>
          <Link
            to={
              featureFlags.developerPortfolio
                ? `/developer/${encodeURIComponent(app.developerId)}`
                : `/search?q=${encodeURIComponent(app.developerName)}`
            }
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#F4CF6A] hover:underline"
          >
            <span>{app.developerName}</span>
            {app.developerVerified && (
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F4CF6A]" aria-label="Verified publisher" />
            )}
          </Link>
          <p className="text-[11px] sm:text-xs text-[#A8A8B3] truncate">
            {categoryMeta.name} · External source ({app.externalDownload.hostDomain})
          </p>
        </div>
      </section>

      {/* 3-Column Metrics Row matching Panel 3 */}
      <section className="grid grid-cols-3 items-center py-1.5 sm:py-2 text-center divide-x divide-white/[0.1]">
        <div className="px-1.5 sm:px-2 space-y-0.5">
          <p className="font-display text-[13px] sm:text-base font-bold text-[#F7F7FA] inline-flex items-center gap-1 tabular-nums">
            <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F4CF6A] fill-[#F4CF6A]" />
            <span>{app.avgRating > 0 ? app.avgRating.toFixed(1) : 'New'}</span>
          </p>
          <p className="text-[10px] sm:text-[11px] text-[#A8A8B3] tabular-nums">
            ({formatCount(app.ratingCount)} {app.ratingCount === 1 ? 'review' : 'reviews'})
          </p>
        </div>

        <div className="px-1.5 sm:px-2 space-y-0.5">
          <p className="font-display text-[13px] sm:text-base font-bold text-[#F7F7FA] inline-flex items-center gap-1 tabular-nums">
            <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F4CF6A]" />
            <span>{showVerifiedSize ? app.currentVersion.fileSizeLabel : formatCount(app.clickCount)}</span>
          </p>
          <p className="text-[10px] sm:text-[11px] text-[#A8A8B3]">
            {showVerifiedSize ? 'Verified size' : 'Downloads'}
          </p>
        </div>

        <div className="px-1.5 sm:px-2 space-y-0.5">
          <p className="font-display text-[13px] sm:text-base font-bold text-[#F7F7FA]">
            {app.ageRating ? (
              <span className="inline-block px-1.5 sm:px-2 py-0.5 rounded bg-white text-[#09090B] text-[10px] sm:text-[11px] font-bold font-mono leading-tight">
                {app.ageRating}
              </span>
            ) : (
              <span className="font-mono text-xs sm:text-sm">v{app.currentVersion.versionName}</span>
            )}
          </p>
          <p className="text-[10px] sm:text-[11px] text-[#A8A8B3]">
            {app.ageRating ? `Rated for ${app.ageRating}` : 'Current version'}
          </p>
        </div>
      </section>

      {app.externalDownload.linkHealth === 'reported' && (
        <div className="rounded-xl sm:rounded-2xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2.5 sm:px-4 sm:py-3 text-[11px] sm:text-xs text-amber-200 flex items-start gap-2 sm:gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>A visitor reported an issue with this external link. Moderator review is pending.</span>
        </div>
      )}

      {/* Full-Width Liquid Gold Download CTA matching Panel 3 */}
      <section className="space-y-2 sm:space-y-2.5">
        <Link
          to={`/go/${app.slug}`}
          className="gold-button w-full py-2.5 sm:py-3.5 px-5 sm:px-6 rounded-full text-sm sm:text-[15px] font-bold inline-flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4 sm:w-4.5 sm:h-4.5" strokeWidth={2.4} />
          <span>Download</span>
        </Link>

        <div className="flex items-center justify-between gap-3 px-1">
          <p className="text-[11px] text-[#74747F]">
            You are being redirected to an external download provider.
          </p>
          <button
            type="button"
            aria-expanded={sourceExpanded}
            onClick={() => setSourceExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F4CF6A] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Release info</span>
            {sourceExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {sourceExpanded && (
          <div className="gold-rimmed-panel rounded-2xl p-5 space-y-4 text-xs page-enter">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#F4CF6A] inline-flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>External Download</span>
              </span>
              <span className="text-[#A8A8B3]">
                Last checked {formatDate(app.externalDownload.lastVerifiedAt)}
              </span>
            </div>
            <p className="text-[#A8A8B3] leading-relaxed">
              This listing links directly to an external HTTPS download provider chosen by the publisher. Files are not hosted on MARUF APP STORE.
            </p>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-white/[0.08]">
              <div>
                <dt className="text-[#74747F]">Version</dt>
                <dd className="font-mono text-[#F7F7FA] mt-0.5">{app.currentVersion.versionName}</dd>
              </div>
              <div>
                <dt className="text-[#74747F]">Compatibility</dt>
                <dd className="text-[#F7F7FA] mt-0.5">{app.currentVersion.minAndroid}</dd>
              </div>
              <div>
                <dt className="text-[#74747F]">Updated</dt>
                <dd className="text-[#F7F7FA] mt-0.5">{formatDate(app.updatedAt)}</dd>
              </div>
            </dl>
            {toSafeHref(app.privacyPolicyUrl) && (
              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <span className="text-[#74747F]">Developer Privacy Policy</span>
                <a
                  href={toSafeHref(app.privacyPolicyUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#F4CF6A] hover:underline font-medium"
                >
                  <span>View Policy</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
            {app.currentVersion.sha256 && (
              <div className="pt-3 border-t border-white/[0.08] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#74747F]">Publisher SHA-256</span>
                  <button
                    type="button"
                    onClick={handleCopyHash}
                    className="inline-flex items-center gap-1 text-[#F4CF6A] hover:underline"
                  >
                    {copiedHash ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="font-mono text-[11px] text-[#A8A8B3] break-all bg-black/40 rounded-lg p-2.5">
                  {app.currentVersion.sha256}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Signature Glass-Rimmed Screenshot Carousel + Pagination Dots matching Panel 3 */}
      {allMedia.length > 0 && (
        <section className="space-y-3">
          <div
            ref={galleryRef}
            onScroll={handleGalleryScroll}
            className="flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1"
          >
            {allMedia.map((imgUrl, idx) => {
              const orient = orientations[imgUrl];
              const isNonLandscape = orient && orient !== 'landscape';
              const frameClass =
                allMedia.length === 1
                  ? 'w-full aspect-[16/9] max-h-[420px]'
                  : orient === 'portrait'
                    ? 'w-[155px] sm:w-[210px] aspect-[9/16]'
                    : orient === 'square'
                      ? 'w-[210px] sm:w-[250px] aspect-square'
                      : 'w-[82vw] sm:w-[370px] aspect-[16/9]';
              return (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className={`group relative snap-start shrink-0 ${frameClass} rounded-[20px] overflow-hidden border border-white/22 bg-[#141418] hover:border-[#F4CF6A]/65 transition-all shadow-[0_14px_34px_-16px_rgba(0,0,0,0.85)]`}
                >
                  {isNonLandscape && allMedia.length === 1 && (
                    <>
                      <img
                        src={imgUrl}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-55"
                      />
                      <div aria-hidden="true" className="absolute inset-0 bg-black/25" />
                    </>
                  )}
                  <SmartMediaImage
                    src={imgUrl}
                    alt={`${app.name} preview ${idx + 1}`}
                    fallbackLabel={app.name}
                    loading="eager"
                    onAspectDetected={(o) =>
                      setOrientations((prev) => (prev[imgUrl] === o ? prev : { ...prev, [imgUrl]: o }))
                    }
                    className={
                      isNonLandscape && allMedia.length === 1
                        ? 'relative z-[1] w-full h-full object-contain p-4 drop-shadow-[0_14px_32px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover:scale-[1.02]'
                        : 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]'
                    }
                  />
                </button>
              );
            })}
          </div>

          {allMedia.length > 1 && (
            <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
              {allMedia.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === activeDot ? 'w-4 bg-[#F4CF6A]' : 'w-1.5 bg-white/30'
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Clean About this App & What's New Sections directly on obsidian surface */}
      <section className="space-y-6 pt-2">
        <div className="space-y-2.5">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA]">
            About this {appType === 'game' ? 'Game' : 'App'}
          </h2>
          <p className="text-sm sm:text-[15px] text-[#F7F7FA]/90 leading-relaxed">
            {app.shortDescription}
          </p>
          <p
            className={`text-sm text-[#A8A8B3] leading-relaxed whitespace-pre-line ${
              !aboutExpanded && fullTextLong ? 'line-clamp-3' : ''
            }`}
          >
            {app.fullDescription}
          </p>
          {fullTextLong && (
            <button
              type="button"
              onClick={() => setAboutExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4CF6A] hover:underline pt-0.5"
            >
              <span>{aboutExpanded ? 'Show Less' : 'Read More'}</span>
              {aboutExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        <div className="liquid-divider" />

        <div className="space-y-2">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#F7F7FA]">
            What’s New
          </h3>
          <p className="text-xs text-[#A8A8B3] tabular-nums">
            Version {app.currentVersion.versionName} · {formatDate(app.currentVersion.releasedAt)}
          </p>
          <p className="text-sm text-[#F7F7FA]/85 leading-relaxed">
            {app.currentVersion.changelog}
          </p>
        </div>

        <div className="liquid-divider" />

        {/* Verified App Information Grid */}
        <div className="space-y-3">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#F7F7FA]">
            App Information
          </h3>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4 text-xs">
            <div className="glass-subtle rounded-xl p-3 space-y-0.5">
              <dt className="text-[#74747F]">Category</dt>
              <dd className="text-[#F7F7FA] font-medium">{categoryMeta.name}</dd>
            </div>
            <div className="glass-subtle rounded-xl p-3 space-y-0.5">
              <dt className="text-[#74747F]">Current Version</dt>
              <dd className="font-mono text-[#F7F7FA] font-medium">v{app.currentVersion.versionName}</dd>
            </div>
            <div className="glass-subtle rounded-xl p-3 space-y-0.5">
              <dt className="text-[#74747F]">Last Updated</dt>
              <dd className="text-[#F7F7FA] font-medium tabular-nums">{formatDate(app.updatedAt)}</dd>
            </div>
            {showVerifiedSize && (
              <div className="glass-subtle rounded-xl p-3 space-y-0.5">
                <dt className="text-[#74747F]">Verified File Size</dt>
                <dd className="font-mono text-[#F4CF6A] font-medium">{app.currentVersion.fileSizeLabel}</dd>
              </div>
            )}
            {hasSupportedAndroid && (
              <div className="glass-subtle rounded-xl p-3 space-y-0.5">
                <dt className="text-[#74747F]">Supported Android</dt>
                <dd className="text-[#F7F7FA] font-medium">{app.currentVersion.minAndroid}</dd>
              </div>
            )}
            {app.packageName && (
              <div className="glass-subtle rounded-xl p-3 space-y-0.5">
                <dt className="text-[#74747F]">Package ID</dt>
                <dd className="font-mono text-[#F7F7FA] font-medium break-all">{app.packageName}</dd>
              </div>
            )}
            <div className="glass-subtle rounded-xl p-3 space-y-0.5">
              <dt className="text-[#74747F]">External Source</dt>
              <dd className="text-[#F7F7FA] font-medium break-all">{app.externalDownload.hostDomain}</dd>
            </div>
          </dl>
        </div>

        {/* Version History (only shown when real archived version records exist) */}
        {versionHistory.length > 0 && (
          <>
            <div className="liquid-divider" />
            <div className="space-y-3">
              <h3 className="font-display text-base sm:text-lg font-bold text-[#F7F7FA]">
                Version History
              </h3>
              <div className="space-y-2.5">
                {versionHistory.slice(0, 10).map((ver) => (
                  <div key={ver.id} className="glass-subtle rounded-xl p-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#F4CF6A]">
                        v{ver.versionName}
                      </span>
                      <span className="text-[#74747F] tabular-nums">
                        {formatDate(ver.createdAt)}
                      </span>
                    </div>
                    {ver.changelog && (
                      <p className="text-xs text-[#A8A8B3] leading-relaxed">{ver.changelog}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {app.permissionsSummary.length > 0 && (
          <>
            <div className="liquid-divider" />
            <div className="space-y-2">
              <h3 className="font-display text-base font-bold text-[#F7F7FA]">Declared Permissions</h3>
              <ul className="space-y-1.5 text-sm text-[#A8A8B3]">
                {app.permissionsSummary.map((perm) => (
                  <li key={perm} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F4CF6A]" aria-hidden="true" />
                    <span>{perm}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </section>

      {/* Ratings & Reviews */}
      <section className="glass-panel rounded-[26px] p-5 sm:p-7 space-y-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#F7F7FA]">Ratings & Reviews</h2>
          <span className="text-xs text-[#A8A8B3] tabular-nums">
            {appReviews.length} {appReviews.length === 1 ? 'review' : 'reviews'}
          </span>
        </div>

        {user ? (
          <form onSubmit={handleReviewSubmit} className="space-y-4 pb-6 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#A8A8B3] mr-2">Your rating</span>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`Rate ${value} out of 5 stars`}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-5 h-5 ${
                      value <= rating ? 'text-[#F4CF6A] fill-[#F4CF6A]' : 'text-[#52525B]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience with this release or its external download source..."
              className="glass-input w-full rounded-xl px-4 py-3 text-sm resize-none"
            />
            {reviewError && <p className="text-xs text-rose-400">{reviewError}</p>}
            <button
              type="submit"
              className="gold-button px-5 py-2.5 rounded-full text-xs font-semibold"
            >
              Post Review
            </button>
          </form>
        ) : (
          <p className="text-sm text-[#A8A8B3] pb-4 border-b border-white/[0.08]">
            <Link to="/auth" className="text-[#F4CF6A] hover:underline font-medium">
              Sign in
            </Link>{' '}
            to rate this listing and write a review.
          </p>
        )}

        {appReviews.length > 0 ? (
          <div className="space-y-5">
            {appReviews.map((review) => (
              <article
                key={review.id}
                className="space-y-2 pb-5 border-b border-white/[0.06] last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-[#F7F7FA]">{review.userName}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#F4CF6A] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#F4CF6A] text-[#F4CF6A]" />
                      {review.rating}.0
                    </span>
                  </div>
                  <span className="text-xs text-[#74747F]">{formatDate(review.updatedAt)}</span>
                </div>
                <p className="text-sm text-[#A8A8B3] leading-relaxed">{review.comment}</p>

                {review.developerReply && (
                  <div className="mt-2.5 ml-3 pl-3.5 py-2 text-xs space-y-1 bg-white/[0.03] rounded-xl pr-3">
                    <p className="font-semibold text-[#F4CF6A]">
                      Publisher Reply · {formatDate(review.developerReply.repliedAt)}
                    </p>
                    <p className="text-[#A8A8B3]">{review.developerReply.text}</p>
                  </div>
                )}

                {canReply && !review.developerReply && (
                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={replyDrafts[review.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [review.id]: e.target.value }))
                      }
                      placeholder="Write publisher reply..."
                      className="glass-input flex-1 rounded-lg px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleReplySubmit(review.id)}
                      className="px-3.5 py-1.5 rounded-full border border-white/15 text-xs font-medium text-[#F7F7FA] hover:border-[#F4CF6A]/50"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[#74747F]">No reviews yet. Be the first to review this release.</p>
        )}
      </section>

      {/* Similar Listings */}
      {similarApps.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[#F7F7FA]">
            More like this
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {similarApps.map((other) => (
              <Link
                key={other.id}
                to={`/apps/${other.slug}`}
                className="glass-subtle glass-panel-hover rounded-2xl p-3 flex items-center gap-3"
              >
                <AppIconTile
                  glyph={other.iconGlyph}
                  iconUrl={other.iconUrl}
                  name={other.name}
                  size="md"
                  goldAccent={other.featured}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#F7F7FA] truncate">{other.name}</p>
                  <p className="text-xs text-[#A8A8B3] truncate">{other.developerName}</p>
                </div>
                <span className="text-xs text-[#F4CF6A] inline-flex items-center gap-1 shrink-0 tabular-nums">
                  <Star className="w-3 h-3 fill-[#F4CF6A]" />
                  {other.avgRating > 0 ? other.avgRating.toFixed(1) : 'New'}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {lightboxIndex !== null && allMedia[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/94 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxIndex(null)}
        >
          <span className="absolute top-5 left-5 px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-white/90 tabular-nums">
            {lightboxIndex + 1} / {allMedia.length}
          </span>
          <button
            type="button"
            aria-label="Close preview"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {allMedia.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + allMedia.length) % allMedia.length);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % allMedia.length);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <img
            src={allMedia[lightboxIndex]}
            alt={`${app.name} preview ${lightboxIndex + 1}`}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-[92vw] max-h-[84vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      <ReportModal app={app} open={reportOpen} onClose={() => setReportOpen(false)} />

      {user?.role === 'admin' ? (
        <QuickAddAppModal
          open={editOpen}
          editingApp={app}
          onClose={() => setEditOpen(false)}
          onCreate={(input) => submitNewApp(input)}
          onUpdate={(appId, input) => updateAppAdmin(appId, input)}
          onUpdated={(updatedApp) => {
            if (updatedApp.slug && updatedApp.slug !== slug) {
              navigate(`/apps/${updatedApp.slug}`, { replace: true });
            }
          }}
        />
      ) : (
        <DeveloperAppEditorModal
          app={editOpen && canReply ? app : null}
          isAdmin={false}
          onClose={() => setEditOpen(false)}
          onSave={editOrResubmitAppDev}
          onSuccess={(msg) => notify(msg, 'success')}
        />
      )}
    </div>
  );
}
