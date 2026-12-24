import { useState } from 'react';
import {
  Activity,
  Database,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { firebaseProjectId, firestoreDatabaseId } from '../../config/firebase';
import { useStore } from '../../contexts/StoreContext';
import { useToast } from '../../contexts/ToastContext';
import {
  getFirebaseMetricsSnapshot,
  resetFirebaseMetrics,
  type FirebaseMetricsSnapshot,
} from '../../utils/firebaseMetrics';
import { invalidateAllPublicCaches } from '../../utils/publicCache';
import { formatDate } from '../../utils/catalog';

export function AdminFirebaseMonitorPanel() {
  const { dataRequests, updateDataRequestStatusAdmin } = useStore();
  const { notify } = useToast();
  const [snapshot, setSnapshot] = useState<FirebaseMetricsSnapshot>(() =>
    getFirebaseMetricsSnapshot(),
  );
  const [busyReqId, setBusyReqId] = useState<string | null>(null);

  const refreshMetrics = () => {
    setSnapshot(getFirebaseMetricsSnapshot());
  };

  const handleClearCache = () => {
    invalidateAllPublicCaches();
    notify('Public catalog & settings caches cleared.', 'info');
  };

  const handleResetCounters = () => {
    resetFirebaseMetrics();
    refreshMetrics();
    notify('Session telemetry counters reset.', 'info');
  };

  const consoleBase = `https://console.firebase.google.com/project/${firebaseProjectId}/firestore/databases/${firestoreDatabaseId}`;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#F7F7FA]">Firebase Monitoring</h1>
          <p className="text-xs text-[#A8A8B3]">
            Live in-memory session telemetry for <span className="font-mono text-[#F4CF6A]">{firebaseProjectId}</span> (zero extra Firestore writes).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshMetrics}
            className="gold-outline-button px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleClearCache}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-semibold text-[#F7F7FA] hover:border-[#F4CF6A]/45 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Public Cache</span>
          </button>
          <button
            type="button"
            onClick={handleResetCounters}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-semibold text-[#A8A8B3] hover:text-[#F7F7FA] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Counters</span>
          </button>
        </div>
      </div>

      {/* Real Session KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Queries', value: snapshot.totalQueries },
          { label: 'Docs Read', value: snapshot.totalDocsRead },
          { label: 'Cache Hits', value: snapshot.totalCacheHits },
          { label: 'Cache Hit Ratio', value: `${snapshot.cacheHitRatio}%` },
          { label: 'Writes', value: snapshot.totalWrites },
          { label: 'Avg Query Time', value: `${snapshot.avgQueryMs} ms` },
        ].map((card) => (
          <div key={card.label} className="glass-panel rounded-2xl p-4 space-y-1">
            <p className="text-[11px] text-[#A8A8B3]">{card.label}</p>
            <p className="text-xl font-bold text-[#F7F7FA] tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Honest Limitation Notice + Direct Firebase Console Links */}
      <div className="gold-rimmed-panel rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
            <Database className="w-4 h-4 text-[#F4CF6A]" />
            <span>Project-Wide Billing &amp; Usage Note</span>
          </p>
          <p className="text-xs text-[#A8A8B3] leading-relaxed max-w-2xl">
            These numbers reflect only the current browser session. Organization-wide daily reads/writes, Firestore storage size, network egress, and billing totals must be viewed in the Firebase Console. Firebase Storage is not enabled in this app (external HTTPS image &amp; download links only).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href={`${consoleBase}/usage`}
            target="_blank"
            rel="noopener noreferrer"
            className="gold-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span>Open Usage</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={`${consoleBase}/rules`}
            target="_blank"
            rel="noopener noreferrer"
            className="gold-outline-button px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span>Security Rules</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Per-Collection Breakdown */}
      <div className="glass-panel rounded-3xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#F4CF6A]" />
            <span>Session Activity by Collection</span>
          </h2>
          <span className="text-[11px] text-[#74747F] tabular-nums">
            Errors: {snapshot.totalErrors}
          </span>
        </div>
        {snapshot.byCollection.length > 0 ? (
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="border-b border-white/[0.08] text-[#74747F]">
              <tr>
                <th className="py-3 px-5 font-medium">Collection</th>
                <th className="py-3 px-4 font-medium">Queries</th>
                <th className="py-3 px-4 font-medium">Docs Read</th>
                <th className="py-3 px-4 font-medium">Cache Hits</th>
                <th className="py-3 px-4 font-medium">Writes</th>
                <th className="py-3 px-4 font-medium">Errors</th>
                <th className="py-3 px-5 font-medium text-right">Avg ms</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {snapshot.byCollection.map((row) => (
                <tr key={row.collection}>
                  <td className="py-3 px-5 font-mono text-[#F4CF6A]">{row.collection}</td>
                  <td className="py-3 px-4 tabular-nums">{row.reads}</td>
                  <td className="py-3 px-4 tabular-nums">{row.docsRead}</td>
                  <td className="py-3 px-4 tabular-nums text-emerald-400">{row.cacheHits}</td>
                  <td className="py-3 px-4 tabular-nums">{row.writes}</td>
                  <td className={`py-3 px-4 tabular-nums ${row.errors > 0 ? 'text-rose-400' : 'text-[#A8A8B3]'}`}>
                    {row.errors}
                  </td>
                  <td className="py-3 px-5 text-right tabular-nums text-[#A8A8B3]">
                    {row.callCount > 0 ? Math.round(row.totalDurationMs / row.callCount) : 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-6 text-xs text-[#A8A8B3]">No Firestore operations recorded yet in this session.</p>
        )}
      </div>

      {/* Recent Errors */}
      {snapshot.recentErrors.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 space-y-3 border border-rose-400/20">
          <h2 className="text-sm font-semibold text-rose-300">
            Recent Errors ({snapshot.recentErrors.length})
          </h2>
          <div className="space-y-2">
            {snapshot.recentErrors.map((err, idx) => (
              <div key={`${err.timestamp}-${idx}`} className="glass-subtle rounded-xl p-3 text-xs space-y-0.5">
                <p className="font-mono text-rose-300">
                  {err.collection} · {err.operation}
                </p>
                <p className="text-[#A8A8B3] break-words">{err.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Privacy Data Requests Queue */}
      <div className="glass-panel rounded-3xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F7F7FA] inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F4CF6A]" />
            <span>Account Data &amp; Deletion Requests ({dataRequests.length})</span>
          </h2>
        </div>
        {dataRequests.length > 0 ? (
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="border-b border-white/[0.08] text-[#74747F]">
              <tr>
                <th className="py-3 px-5 font-medium">User</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Note</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {dataRequests.map((req) => (
                <tr key={req.id}>
                  <td className="py-3 px-5">
                    <p className="text-[#F7F7FA] font-medium">{req.userEmail}</p>
                    <p className="font-mono text-[10px] text-[#74747F]">{req.userId}</p>
                  </td>
                  <td className="py-3 px-4 capitalize text-[#F4CF6A]">{req.requestType}</td>
                  <td className="py-3 px-4 capitalize">{req.status}</td>
                  <td className="py-3 px-4 text-[#A8A8B3] max-w-[220px] truncate">{req.note || '—'}</td>
                  <td className="py-3 px-4 text-[#74747F] tabular-nums whitespace-nowrap">
                    {formatDate(req.createdAt)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    {req.status === 'pending' ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyReqId === req.id}
                          onClick={async () => {
                            setBusyReqId(req.id);
                            const res = await updateDataRequestStatusAdmin(req.id, 'completed');
                            setBusyReqId(null);
                            if (res.ok) notify('Request marked completed.', 'success');
                            else notify(res.error || 'Failed to update request.', 'error');
                          }}
                          className="gold-outline-button px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Complete</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyReqId === req.id}
                          onClick={async () => {
                            setBusyReqId(req.id);
                            const res = await updateDataRequestStatusAdmin(req.id, 'cancelled');
                            setBusyReqId(null);
                            if (res.ok) notify('Request cancelled.', 'info');
                            else notify(res.error || 'Failed to update request.', 'error');
                          }}
                          className="px-2.5 py-1 rounded-full border border-white/15 text-[11px] text-[#A8A8B3] hover:text-rose-300 inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#74747F]">Closed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-6 text-xs text-[#A8A8B3]">No account data or deletion requests logged.</p>
        )}
      </div>
    </section>
  );
}
