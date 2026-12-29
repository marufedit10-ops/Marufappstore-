import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  AlertTriangle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { useToast } from '../contexts/ToastContext';
import { evaluateDownloadLinkPolicy, toSafeHref } from '../utils/urlValidator';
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
  const [checkNote, setCheckNote] = useState('Checking destination URL format and policy rules...');

  const app = apps.find((a) => a.slug === slug && a.status === 'published');
  const policy = app
    ? evaluateDownloadLinkPolicy(
        app.externalDownload.url,
        settings.blockedDomains,
        settings.allowedDownloadDomains || [],
        Boolean(settings.enforceDownloadAllowlist),
      )
    : null;
  const safeDownloadHref = toSafeHref(policy?.normalizedUrl);

  const verifyDestination = useCallback(async () => {
    if (!app || !policy) return;
    if (!policy.valid || !policy.normalizedUrl || !safeDownloadHref) {
      setCheckState('blocked');
      setCheckNote(policy.error || 'This destination URL failed security validation.');
      return;
    }

    const targetUrl = policy.normalizedUrl;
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
        'HTTPS format verified and host responded. Cross-origin rules prevent inspecting third-party HTTP status codes, redirects, or file contents inside this app.',
      );
    } catch {
      setCheckState('unreachable');
      setCheckNote(
        `Could not reach ${app.externalDownload.hostDomain} from this device right now. The external site may be offline, blocking automated checks, or your connection may be interrupted.`,
      );
    } finally {
      window.clearTimeout(timer);
    }
  }, [app?.id, app?.externalDownload.hostDomain, policy?.valid, policy?.normalizedUrl, policy?.error, safeDownloadHref]);

  useEffect(() => {
    void verifyDestination();
  }, [verifyDestination]);

  if (!app || !policy) {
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
    if (!policy.valid || !safeDownloadHref) return;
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
              <p className="text-[11px] sm:text-xs font-medium text-[#F4CF6A]">External Download</p>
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
              checkState === 'blocked' || policy.riskLevel === 'high'
                ? 'border-rose-400/35 bg-rose-500/10'
                : checkState === 'unreachable' || policy.riskLevel === 'medium'
                  ? 'border-amber-400/35 bg-amber-500/10'
                  : 'border-white/10 bg-black/45'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#F7F7FA] flex items-center gap-2 break-all min-w-0">
                {checkState === 'checking' && (
                  <Loader2 className="w-4 h-4 text-[#F4CF6A] animate-spin shrink-0" />
                )}
                {checkState === 'ready' && policy.riskLevel === 'low' && (
                  <ShieldCheck className="w-4.5 h-4.5 text-[#F4CF6A] shrink-0" />
                )}
                {(checkState === 'unreachable' || checkState === 'blocked' || policy.riskLevel !== 'low') &&
                  checkState !== 'checking' && (
                    <AlertTriangle
                      className={`w-4.5 h-4.5 shrink-0 ${
                        checkState === 'blocked' || policy.riskLevel === 'high'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }`}
                    />
                  )}
                <span className="truncate">{app.externalDownload.hostDomain}</span>
              </p>

              <div className="flex items-center gap-2 shrink-0">
                {policy.trustedByAllowlist && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                    Policy Approved Host
                  </span>
                )}
                {checkState !== 'blocked' && (
                  <button
                    type="button"
                    disabled={checkState === 'checking'}
                    onClick={() => void verifyDestination()}
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F4CF6A] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${checkState === 'checking' ? 'animate-spin' : ''}`} />
                    <span>Retry Check</span>
                  </button>
                )}
              </div>
            </div>

            <p className="font-mono text-[11px] text-[#74747F] break-all">
              {policy.normalizedUrl || app.externalDownload.url}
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

          {/* Policy Warnings & External Hosting Notice */}
          {policy.warnings.length > 0 && (
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 space-y-1.5 text-[11px] sm:text-xs ${
                policy.riskLevel === 'high'
                  ? 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                  : policy.riskLevel === 'medium'
                    ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                    : 'border-white/[0.08] bg-white/[0.03] text-[#A8A8B3]'
              }`}
            >
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>External Hosting Safety Check</span>
              </p>
              <ul className="list-disc pl-5 space-y-1 leading-relaxed">
                {policy.warnings.map((warn, idx) => (
                  <li key={idx}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-xs text-[#A8A8B3] leading-relaxed">
            You are being redirected to an external download provider. Query parameters and download tokens supplied by the publisher are preserved unchanged.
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

          <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 sm:p-4 text-[11px] sm:text-xs text-[#A8A8B3] leading-relaxed space-y-1">
            <p className="font-semibold text-[#F7F7FA]">Before installing any APK</p>
            <p>
              MARUF APP STORE does not host APK files, run automated malware scanning, or bypass Android&apos;s built-in package installer. Verify the destination domain matches the publisher, compare the SHA-256 checksum if provided, and review Android Play Protect warnings before installing.
            </p>
          </div>

          {policy.valid && safeDownloadHref ? (
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-1">
              <a
                href={safeDownloadHref}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                onClick={handleContinue}
                className={`flex-1 py-2.5 sm:py-3.5 px-5 sm:px-6 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 ${
                  policy.riskLevel === 'high'
                    ? 'bg-rose-500/20 border border-rose-400/50 text-rose-100 hover:bg-rose-500/30'
                    : 'gold-button'
                }`}
              >
                {launching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Redirecting...</span>
                  </>
                ) : (
                  <>
                    <span>{clicked ? 'Open Download Again' : 'Continue to Download'}</span>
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
              Redirect blocked by security validator: {policy.error || 'Unsafe destination URL.'}
            </div>
          )}

          {clicked && (
            <p className="text-xs text-[#F4CF6A] text-center">
              External link opened. Check your browser downloads tab for real progress and review Android&apos;s security prompts before installing.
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
