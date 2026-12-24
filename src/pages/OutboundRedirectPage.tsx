import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { useToast } from '../contexts/ToastContext';
import { validateExternalUrl } from '../utils/urlValidator';
import { AppIconTile } from '../components/apps/AppIconTile';
import { RecommendedAppsShelf } from '../components/apps/RecommendedAppsShelf';

type CheckState = 'checking' | 'ready' | 'unreachable' | 'blocked';

export function OutboundRedirectPage() {
  const { slug } = useParams();
  const { apps, settings, recordDownloadClick } = useStore();
  const { notify } = useToast();

  const [copied, setCopied] = useState(false);
  const [clicked, setClicked] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [checkState, setCheckState] = useState<CheckState>('checking');
  const [checkNote, setCheckNote] = useState('Checking destination URL format and reachability...');

  const app = apps.find((a) => a.slug === slug && a.status === 'published');
  const safety = app
    ? validateExternalUrl(app.externalDownload.url, settings.blockedDomains)
    : null;

  const verifyDestination = useCallback(async () => {
    if (!app || !safety) return;
    if (!safety.valid || !safety.normalizedUrl) {
      setCheckState('blocked');
      setCheckNote(safety.error || 'This destination URL failed security validation.');
      return;
    }

    const targetUrl = safety.normalizedUrl;
    setCheckState('checking');
    setCheckNote(`Verifying reachability of ${app.externalDownload.hostDomain}...`);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(targetUrl, {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      });
      setCheckState('ready');
      setCheckNote(
        'HTTPS format verified and host responded. Cross-origin rules prevent inspecting third-party HTTP status codes or download byte progress inside this app.',
      );
    } catch {
      setCheckState('unreachable');
      setCheckNote(
        `Could not reach ${app.externalDownload.hostDomain} from this device right now. The external site may be offline, blocking automated checks, or your connection may be interrupted.`,
      );
    } finally {
      window.clearTimeout(timer);
    }
  }, [app?.id, app?.externalDownload.hostDomain, safety?.valid, safety?.normalizedUrl, safety?.error]);

  useEffect(() => {
    void verifyDestination();
  }, [verifyDestination]);

  if (!app || !safety) {
    return (
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 pt-16 text-center space-y-5">
        <h1 className="text-2xl font-semibold text-[#F7F7FA]">Redirect unavailable</h1>
        <p className="text-sm text-[#A8A8B3]">
          This external download link is inactive, pending review, or has been suspended.
        </p>
        <Link
          to="/explore"
          className="gold-button inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Directory</span>
        </Link>
      </div>
    );
  }

  const showVerifiedSize =
    app.sizeVerified &&
    app.currentVersion.fileSizeLabel &&
    app.currentVersion.fileSizeLabel !== 'Varies';

  const handleCopyHash = async () => {
    if (!app.currentVersion.sha256) return;
    try {
      await navigator.clipboard.writeText(app.currentVersion.sha256);
      setCopied(true);
      notify('SHA-256 checksum copied.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Copy the hash text manually.', 'info');
    }
  };

  const handleContinue = () => {
    if (!safety.valid) return;
    setLaunching(true);
    if (!clicked) {
      recordDownloadClick(app);
      setClicked(true);
    }
    notify(`Opening ${app.externalDownload.hostDomain} in your browser...`, 'info');
    window.setTimeout(() => setLaunching(false), 1200);
  };

  return (
    <div className="max-w-[760px] mx-auto px-3.5 sm:px-6 pt-4 sm:pt-14 space-y-5 sm:space-y-8 page-enter">
      <div>
        <Link
        to={`/apps/${app.slug}`}
        className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-medium text-[#A8A8B3] hover:text-[#F7F7FA] mb-3.5 sm:mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to {app.name}</span>
      </Link>

      <div className="glass-panel rounded-[20px] sm:rounded-3xl p-4 sm:p-10 space-y-4 sm:space-y-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <AppIconTile
            glyph={app.iconGlyph}
            iconUrl={app.iconUrl}
            name={app.name}
            size="lg"
            goldAccent
          />
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-[#F4CF6A]">Smart Download Handoff</p>
            <h1 className="text-lg sm:text-2xl font-semibold text-[#F7F7FA] truncate">{app.name}</h1>
            <p className="text-[11px] sm:text-xs text-[#A8A8B3] font-mono">
              v{app.currentVersion.versionName}
              {showVerifiedSize ? ` · ${app.currentVersion.fileSizeLabel} (verified)` : ''}
            </p>
          </div>
        </div>

        <div className="liquid-divider" />

        {/* Verification & Reachability Status */}
        <div
          className={`rounded-2xl border p-4 space-y-2.5 ${
            checkState === 'blocked'
              ? 'border-rose-400/35 bg-rose-500/10'
              : checkState === 'unreachable'
                ? 'border-amber-400/35 bg-amber-500/10'
                : 'border-white/10 bg-black/45'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#F7F7FA] flex items-center gap-2 break-all min-w-0">
              {checkState === 'checking' && (
                <Loader2 className="w-4 h-4 text-[#F4CF6A] animate-spin shrink-0" />
              )}
              {checkState === 'ready' && (
                <ShieldCheck className="w-4.5 h-4.5 text-[#F4CF6A] shrink-0" />
              )}
              {(checkState === 'unreachable' || checkState === 'blocked') && (
                <AlertTriangle
                  className={`w-4.5 h-4.5 shrink-0 ${
                    checkState === 'blocked' ? 'text-rose-400' : 'text-amber-300'
                  }`}
                />
              )}
              <span className="truncate">{app.externalDownload.hostDomain}</span>
            </p>

            {checkState !== 'blocked' && (
              <button
                type="button"
                disabled={checkState === 'checking'}
                onClick={() => void verifyDestination()}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F4CF6A] hover:underline disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${checkState === 'checking' ? 'animate-spin' : ''}`} />
                <span>Retry Check</span>
              </button>
            )}
          </div>

          <p className="font-mono text-[11px] text-[#74747F] break-all">
            {app.externalDownload.url}
          </p>

          <p
            className={`text-xs leading-relaxed ${
              checkState === 'blocked'
                ? 'text-rose-200'
                : checkState === 'unreachable'
                  ? 'text-amber-100'
                  : 'text-[#A8A8B3]'
            }`}
          >
            {checkNote}
          </p>
        </div>

        <p className="text-xs text-[#A8A8B3] leading-relaxed">
          {app.externalDownload.authorizationNote}
        </p>

        {app.currentVersion.sha256 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A8A8B3]">Publisher SHA-256 Checksum</span>
              <button
                type="button"
                onClick={handleCopyHash}
                className="inline-flex items-center gap-1 text-[#F4CF6A] hover:text-white transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="font-mono text-[11px] text-[#A8A8B3] bg-black/40 border border-white/[0.06] rounded-lg p-3 break-all">
              {app.currentVersion.sha256}
            </p>
          </div>
        )}

        <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 sm:p-4 text-[11px] sm:text-xs text-[#A8A8B3] leading-relaxed">
          MARUF APP STORE does not host APK files or auto-install packages. Downloads open directly on the authorized external HTTPS site in your browser, where you can monitor actual transfer progress and verify the file before installing.
        </div>

        {safety.valid ? (
          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-1">
            <a
              href={safety.normalizedUrl}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              onClick={handleContinue}
              className="gold-button flex-1 py-2.5 sm:py-3.5 px-5 sm:px-6 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              {launching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Redirecting...</span>
                </>
              ) : (
                <>
                  <span>{clicked ? 'Open Source Again' : 'Continue to Download Source'}</span>
                  <ExternalLink className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </>
              )}
            </a>
            <Link
              to={`/apps/${app.slug}`}
              className="px-5 py-3.5 rounded-full border border-white/15 text-sm font-medium text-[#F7F7FA] hover:border-white/30 transition-colors text-center"
            >
              Cancel
            </Link>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-xs text-rose-200">
            Redirect blocked by security validator: {safety.error}
          </div>
        )}

        {clicked && (
          <p className="text-xs text-[#F4CF6A] text-center">
            External link opened. Check your browser downloads tab for real progress and verify the APK signature before installing on Android.
          </p>
        )}
      </div>
      </div>

      {/* Recommended apps shown below the APK download handoff */}
      <RecommendedAppsShelf
        title="Recommended for You"
        excludeAppId={app.id}
        contextCategorySlug={app.categorySlug}
        maxItems={6}
        showDownloadButton
        includeSponsoredSuggested
      />
    </div>
  );
}
