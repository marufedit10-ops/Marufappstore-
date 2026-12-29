import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  KeyRound,
  AlertTriangle,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import {
  firebaseProjectId,
  firestoreDatabaseId,
  isAppCheckConfigured,
  isAppCheckInitialized,
} from '../../config/firebase';
import { formatDate } from '../../utils/catalog';
import {
  classifyAuditAction,
  clearLocalSecurityEvents,
  formatAuditLogsCsv,
  loadLocalSecurityEvents,
} from '../../utils/securityAudit';

export function AdminSecurityPanel() {
  const { user, mfaEnrolled, authProviderIds, lastSignInTime, reauthenticateCurrentUser } = useAuth();
  const { auditLogs, settings, updateSettings } = useStore();
  const { notify } = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'auth' | 'app' | 'payment' | 'permission' | 'settings'>('all');
  const [resultFilter, setResultFilter] = useState<'all' | 'success' | 'warning' | 'denied'>('all');
  const [localEvents, setLocalEvents] = useState(() => loadLocalSecurityEvents());
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthing, setReauthing] = useState(false);

  const [allowlistDraft, setAllowlistDraft] = useState(() =>
    (settings.allowedDownloadDomains || []).join(', '),
  );
  const [enforceAllowlist, setEnforceAllowlist] = useState(() =>
    Boolean(settings.enforceDownloadAllowlist),
  );

  const usesPasswordProvider = authProviderIds.includes('password');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const cat = classifyAuditAction(log.action);
      const res = log.result || 'success';
      if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
      if (resultFilter !== 'all' && res !== resultFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.actorId.toLowerCase().includes(q) ||
        log.targetId.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, categoryFilter, resultFilter, search]);

  const stats = useMemo(() => {
    const warnings = auditLogs.filter((l) => l.result === 'warning' || l.result === 'denied').length;
    const urlChanges = auditLogs.filter((l) => l.action === 'app.download_url_changed').length;
    const failedLocal = localEvents.filter((e) => e.result === 'denied' || e.kind === 'auth.signin_failed').length;
    return {
      totalAudits: auditLogs.length,
      warnings,
      urlChanges,
      failedLocal,
    };
  }, [auditLogs, localEvents]);

  const handleExportCsv = () => {
    const csv = formatAuditLogsCsv(filteredLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `maruf-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredLogs.length} audit log records to CSV.`, 'success');
  };

  const handleExportJson = () => {
    const json = JSON.stringify(filteredLogs, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `maruf-audit-logs-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredLogs.length} audit log records to JSON.`, 'success');
  };

  const handleReauth = async () => {
    setReauthing(true);
    try {
      const res = await reauthenticateCurrentUser(usesPasswordProvider ? reauthPassword : undefined);
      setLocalEvents(loadLocalSecurityEvents());
      if (!res.ok) {
        notify(res.error || 'Re-authentication failed.', 'error');
        return;
      }
      setReauthPassword('');
      notify('Admin session re-authenticated successfully.', 'success');
    } finally {
      setReauthing(false);
    }
  };

  const handleSaveAllowlist = async () => {
    const cleaned = Array.from(
      new Set(
        allowlistDraft
          .split(/[\n,]+/)
          .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
          .filter(Boolean),
      ),
    );
    const res = await updateSettings({
      ...settings,
      allowedDownloadDomains: cleaned,
      enforceDownloadAllowlist: enforceAllowlist,
    });
    if (!res.ok) {
      notify(res.error || 'Could not save download domain policy.', 'error');
      return;
    }
    setAllowlistDraft(cleaned.join(', '));
    notify('External download domain policy updated and logged.', 'success');
  };

  const consoleBase = `https://console.firebase.google.com/project/${firebaseProjectId}`;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F7F7FA]">Security Monitoring & Audit Logs</h1>
          <p className="text-xs text-[#A8A8B3]">
            Immutable admin audit trail, download link policy, auth posture, and browser session event monitor for{' '}
            <span className="font-mono text-[#F4CF6A]">{firebaseProjectId}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-medium text-[#F7F7FA] hover:border-[#F4CF6A]/45 hover:text-[#F4CF6A] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-medium text-[#F7F7FA] hover:border-[#F4CF6A]/45 hover:text-[#F4CF6A] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#A8A8B3]">Audit Records</p>
          <p className="text-2xl font-bold text-[#F7F7FA] tabular-nums">{stats.totalAudits}</p>
          <p className="text-[11px] text-[#74747F]">Append-only in Firestore</p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#A8A8B3]">Warnings / Denied</p>
          <p className="text-2xl font-bold text-amber-300 tabular-nums">{stats.warnings}</p>
          <p className="text-[11px] text-[#74747F]">Sensitive or flagged events</p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#A8A8B3]">APK URL Changes</p>
          <p className="text-2xl font-bold text-[#F4CF6A] tabular-nums">{stats.urlChanges}</p>
          <p className="text-[11px] text-[#74747F]">Tracked download edits</p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-[#A8A8B3]">Local Failed Auth</p>
          <p className="text-2xl font-bold text-rose-300 tabular-nums">{stats.failedLocal}</p>
          <p className="text-[11px] text-[#74747F]">This browser session only</p>
        </div>
      </div>

      {/* Posture + Policy Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Admin Account & Firebase Posture */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4.5 h-4.5 text-[#F4CF6A]" />
            <h2 className="text-base font-semibold text-[#F7F7FA]">Admin Security Posture</h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="glass-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#A8A8B3]">Admin Email Verified</span>
              <span className={user?.emailVerified ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                {user?.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </div>

            <div className="glass-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#A8A8B3]">Two-Factor Auth (MFA)</span>
              <span className={`font-semibold ${mfaEnrolled ? 'text-emerald-300' : 'text-amber-300'}`}>
                {mfaEnrolled ? 'Enrolled' : 'Not Enrolled (Console setup)'}
              </span>
            </div>

            <div className="glass-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#A8A8B3]">Firebase App Check</span>
              <span
                className={`font-semibold ${
                  isAppCheckInitialized
                    ? 'text-emerald-300'
                    : isAppCheckConfigured
                      ? 'text-amber-300'
                      : 'text-[#A8A8B3]'
                }`}
              >
                {isAppCheckInitialized
                  ? 'Initialized (reCAPTCHA v3)'
                  : isAppCheckConfigured
                    ? 'Key set, check Console'
                    : 'Not configured yet'}
              </span>
            </div>

            <div className="glass-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#A8A8B3]">Last Sign-In</span>
              <span className="font-mono text-[#F7F7FA]">
                {lastSignInTime ? formatDate(lastSignInTime) : 'Active session'}
              </span>
            </div>

            <div className="glass-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[#A8A8B3]">Firestore Database</span>
              <span className="font-mono text-[#F7F7FA] truncate max-w-[240px]" title={firestoreDatabaseId}>
                {firestoreDatabaseId}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
            <p className="text-xs font-semibold text-[#F7F7FA] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#F4CF6A]" />
              <span>Re-authenticate Session</span>
            </p>
            {usesPasswordProvider && (
              <input
                type="password"
                value={reauthPassword}
                onChange={(e) => setReauthPassword(e.target.value)}
                placeholder="Enter current password to re-verify"
                className="glass-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            )}
            <button
              type="button"
              disabled={reauthing}
              onClick={() => void handleReauth()}
              className="gold-button inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reauthing ? 'animate-spin' : ''}`} />
              <span>{reauthing ? 'Verifying...' : 'Re-authenticate Now'}</span>
            </button>
          </div>

          <div className="pt-2 border-t border-white/[0.08] flex flex-wrap gap-2">
            <a
              href={`${consoleBase}/authentication/settings`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#F4CF6A] hover:underline"
            >
              <span>Auth & MFA Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`${consoleBase}/appcheck`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#F4CF6A] hover:underline"
            >
              <span>App Check Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={`${consoleBase}/firestore/backups`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#F4CF6A] hover:underline"
            >
              <span>Firestore Backups</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* External Download Domain Allowlist Policy */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4.5 h-4.5 text-[#F4CF6A]" />
            <h2 className="text-base font-semibold text-[#F7F7FA]">Download Domain Allowlist Policy</h2>
          </div>
          <p className="text-xs text-[#A8A8B3] leading-relaxed">
            Optionally define trusted publisher hostnames (comma or newline separated, e.g.,{' '}
            <span className="font-mono text-[#F7F7FA]">github.com, gitlab.com</span>). Subdomains are matched automatically.
            When enforcement is off, unlisted hosts trigger a warning on the download confirmation page.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="admin-allowlist-domains" className="text-xs font-medium text-[#A8A8B3]">
              Approved Publisher Domains (optional)
            </label>
            <textarea
              id="admin-allowlist-domains"
              rows={4}
              value={allowlistDraft}
              onChange={(e) => setAllowlistDraft(e.target.value)}
              placeholder="github.com, f-droid.org, releases.yourstudio.com"
              className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono resize-none"
            />
          </div>

          <label className="flex items-center justify-between gap-3 text-xs text-[#F7F7FA] cursor-pointer glass-subtle rounded-xl px-4 py-3">
            <span>Strictly block downloads outside allowlist (when list is non-empty)</span>
            <input
              type="checkbox"
              checked={enforceAllowlist}
              onChange={(e) => setEnforceAllowlist(e.target.checked)}
              className="accent-[#D9A438] w-4 h-4 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={handleSaveAllowlist}
            className="gold-button px-4 py-2.5 rounded-xl text-xs font-semibold"
          >
            Save Domain Policy
          </button>

          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-[11px] text-amber-100 leading-relaxed flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
            <span>
              Honest notice: This client-side web app cannot malware-scan APK binaries. It enforces HTTPS, domain policy, redirect-param inspection, and SHA-256 display. Full binary scanning requires a server-side service (e.g., VirusTotal API via Cloud Functions).
            </span>
          </div>
        </div>
      </div>

      {/* Immutable Firestore Audit Logs */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#F7F7FA]">
            Immutable Audit Logs ({filteredLogs.length} / {auditLogs.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#74747F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter actor, action, target..."
                className="glass-input rounded-xl pl-8 pr-3 py-1.5 text-xs w-52"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(
                  e.target.value as 'all' | 'auth' | 'app' | 'payment' | 'permission' | 'settings',
                )
              }
              className="glass-input rounded-xl px-2.5 py-1.5 text-xs"
            >
              <option value="all" className="bg-[#121216]">All Categories</option>
              <option value="auth" className="bg-[#121216]">Auth</option>
              <option value="app" className="bg-[#121216]">Apps & URLs</option>
              <option value="payment" className="bg-[#121216]">Payments & Promo</option>
              <option value="permission" className="bg-[#121216]">Roles & Devs</option>
              <option value="settings" className="bg-[#121216]">Settings</option>
            </select>

            <select
              value={resultFilter}
              onChange={(e) =>
                setResultFilter(e.target.value as 'all' | 'success' | 'warning' | 'denied')
              }
              className="glass-input rounded-xl px-2.5 py-1.5 text-xs"
            >
              <option value="all" className="bg-[#121216]">All Results</option>
              <option value="success" className="bg-[#121216]">Success</option>
              <option value="warning" className="bg-[#121216]">Warning</option>
              <option value="denied" className="bg-[#121216]">Denied</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="border-b border-white/[0.08] text-[#74747F]">
              <tr>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-3 font-medium">Result</th>
                <th className="py-3 px-3 font-medium">Actor / ID</th>
                <th className="py-3 px-3 font-medium">Target</th>
                <th className="py-3 px-3 font-medium">Summary & Metadata</th>
                <th className="py-3 px-4 font-medium text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredLogs.slice(0, 120).map((log) => {
                const res = log.result || 'success';
                return (
                  <tr key={log.id} className="align-top">
                    <td className="py-3 px-4 font-mono text-[#F4CF6A] whitespace-nowrap">{log.action}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          res === 'denied'
                            ? 'text-rose-300'
                            : res === 'warning'
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                        }`}
                      >
                        {res === 'success' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <ShieldAlert className="w-3 h-3" />
                        )}
                        {res}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-[#F7F7FA]">{log.actorName}</p>
                      <p className="font-mono text-[10px] text-[#74747F] truncate max-w-[140px]" title={log.actorId}>
                        {log.actorId}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <p className="text-[#A8A8B3]">{log.targetType}</p>
                      <p className="font-mono text-[10px] text-[#74747F] truncate max-w-[130px]" title={log.targetId}>
                        {log.targetId}
                      </p>
                    </td>
                    <td className="py-3 px-3 space-y-1 max-w-[320px]">
                      <p className="text-[#F7F7FA]/90 leading-relaxed">{log.summary}</p>
                      {log.metadata && (
                        <p className="font-mono text-[10px] text-[#A8A8B3] break-all bg-black/30 rounded px-2 py-1">
                          {JSON.stringify(log.metadata)}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-[#74747F] whitespace-nowrap">
                      {formatDate(log.createdAt)}
                    </td>
                  </tr>
                );
              })}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-[#74747F]">
                    No audit records match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Browser Session Auth & Failed Login Activity */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F7F7FA]">
              Browser Auth & Failed Login Monitor ({localEvents.length})
            </h2>
            <p className="text-[11px] text-[#74747F]">
              Records sign-in, failed login, reset, rate-limit, and re-auth events in this browser only. Server-wide brute-force logs require Firebase Identity Platform / Cloud Logging.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocalEvents(loadLocalSecurityEvents())}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 text-[11px] text-[#F7F7FA] hover:border-[#F4CF6A]/45"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearLocalSecurityEvents();
                setLocalEvents([]);
                notify('Cleared local browser auth event buffer.', 'info');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 text-[11px] text-[#A8A8B3] hover:text-rose-300 hover:border-rose-400/40"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="border-b border-white/[0.08] text-[#74747F]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Event</th>
                <th className="py-2.5 px-3 font-medium">Result</th>
                <th className="py-2.5 px-3 font-medium">Actor</th>
                <th className="py-2.5 px-3 font-medium">Summary</th>
                <th className="py-2.5 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {localEvents.slice(0, 30).map((evt) => (
                <tr key={evt.id}>
                  <td className="py-2.5 px-4 font-mono text-[#F4CF6A] whitespace-nowrap">{evt.kind}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span
                      className={
                        evt.result === 'denied'
                          ? 'text-rose-300 font-semibold'
                          : evt.result === 'warning'
                            ? 'text-amber-300 font-semibold'
                            : 'text-emerald-300 font-semibold'
                      }
                    >
                      {evt.result}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#A8A8B3] truncate max-w-[160px]">{evt.actorLabel}</td>
                  <td className="py-2.5 px-3 text-[#F7F7FA]/90">{evt.summary}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[11px] text-[#74747F] whitespace-nowrap">
                    {formatDate(evt.createdAt)}
                  </td>
                </tr>
              ))}
              {localEvents.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#74747F]">
                    No local auth events recorded in this browser yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
