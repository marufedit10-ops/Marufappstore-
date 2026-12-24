import { CATEGORIES, normalizeCategorySlug } from '../config/brand';
import type { AppListing, AppReview, DownloadLogEntry } from '../types/app';
import type { AppReport, AuditLog } from '../types/moderation';
import type { DeveloperApplication, UserProfile } from '../types/user';

export type TimeframeRange = '7D' | '30D' | '90D' | '1Y';

export interface ChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  count: number;
}

export interface DownloadSeriesResult {
  points: ChartPoint[];
  totalInRange: number;
  peakCount: number;
}

export interface CatalogHealthResult {
  percentage: number;
  healthyCount: number;
  publishedCount: number;
  openReports: number;
  statusLabel: string;
}

export interface ActivityItem {
  id: string;
  kind: 'app' | 'user' | 'review' | 'download' | 'report' | 'developer' | 'audit';
  title: string;
  subtitle: string;
  timestamp: string;
  iconUrl?: string;
  iconGlyph?: string;
  rating?: number;
}

export interface CategoryMetric {
  count: number;
  publishedCount: number;
  clicks: number;
  avgRating: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfDayUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function dayKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeDownloadSeries(
  logs: DownloadLogEntry[],
  range: TimeframeRange,
  now: Date = new Date(),
): DownloadSeriesResult {
  const today = startOfDayUtc(now);
  const validLogs = logs
    .map((entry) => ({ entry, time: new Date(entry.createdAt) }))
    .filter(({ time }) => !Number.isNaN(time.getTime()));

  if (range === '7D') {
    const counts = new Map<string, number>();
    const points: ChartPoint[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const k = dayKey(d);
      counts.set(k, 0);
      points.push({
        key: k,
        label: WEEKDAYS[d.getUTCDay()],
        fullLabel: `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`,
        count: 0,
      });
    }
    for (const { time } of validLogs) {
      const k = dayKey(time);
      if (counts.has(k)) {
        counts.set(k, (counts.get(k) || 0) + 1);
      }
    }
    let totalInRange = 0;
    let peakCount = 0;
    for (const p of points) {
      const val = counts.get(p.key) || 0;
      p.count = val;
      totalInRange += val;
      if (val > peakCount) peakCount = val;
    }
    return { points, totalInRange, peakCount };
  }

  if (range === '30D') {
    // 6 buckets of 5 days each across 30 days for clean chart readability
    const bucketCounts = [0, 0, 0, 0, 0, 0];
    const startMs = today.getTime() - 29 * 86_400_000;
    const points: ChartPoint[] = Array.from({ length: 6 }, (_, idx) => {
      const bucketEnd = new Date(startMs + (idx * 5 + 4) * 86_400_000);
      const clampedEnd = bucketEnd.getTime() > today.getTime() ? today : bucketEnd;
      const bucketStart = new Date(startMs + idx * 5 * 86_400_000);
      return {
        key: `d30-${idx}`,
        label: `${MONTHS[clampedEnd.getUTCMonth()]} ${clampedEnd.getUTCDate()}`,
        fullLabel: `${MONTHS[bucketStart.getUTCMonth()]} ${bucketStart.getUTCDate()} – ${MONTHS[clampedEnd.getUTCMonth()]} ${clampedEnd.getUTCDate()}`,
        count: 0,
      };
    });

    for (const { time } of validLogs) {
      const t = startOfDayUtc(time).getTime();
      if (t < startMs || t > today.getTime()) continue;
      const diffDays = Math.floor((t - startMs) / 86_400_000);
      const bucketIdx = Math.min(5, Math.max(0, Math.floor(diffDays / 5)));
      bucketCounts[bucketIdx] += 1;
    }

    let totalInRange = 0;
    let peakCount = 0;
    for (let i = 0; i < points.length; i += 1) {
      points[i].count = bucketCounts[i];
      totalInRange += bucketCounts[i];
      if (bucketCounts[i] > peakCount) peakCount = bucketCounts[i];
    }
    return { points, totalInRange, peakCount };
  }

  if (range === '90D') {
    // 6 buckets of 15 days each across 90 days
    const bucketCounts = [0, 0, 0, 0, 0, 0];
    const startMs = today.getTime() - 89 * 86_400_000;
    const points: ChartPoint[] = Array.from({ length: 6 }, (_, idx) => {
      const bucketEnd = new Date(startMs + (idx * 15 + 14) * 86_400_000);
      const clampedEnd = bucketEnd.getTime() > today.getTime() ? today : bucketEnd;
      const bucketStart = new Date(startMs + idx * 15 * 86_400_000);
      return {
        key: `d90-${idx}`,
        label: `${MONTHS[clampedEnd.getUTCMonth()]} ${clampedEnd.getUTCDate()}`,
        fullLabel: `${MONTHS[bucketStart.getUTCMonth()]} ${bucketStart.getUTCDate()} – ${MONTHS[clampedEnd.getUTCMonth()]} ${clampedEnd.getUTCDate()}`,
        count: 0,
      };
    });

    for (const { time } of validLogs) {
      const t = startOfDayUtc(time).getTime();
      if (t < startMs || t > today.getTime()) continue;
      const diffDays = Math.floor((t - startMs) / 86_400_000);
      const bucketIdx = Math.min(5, Math.max(0, Math.floor(diffDays / 15)));
      bucketCounts[bucketIdx] += 1;
    }

    let totalInRange = 0;
    let peakCount = 0;
    for (let i = 0; i < points.length; i += 1) {
      points[i].count = bucketCounts[i];
      totalInRange += bucketCounts[i];
      if (bucketCounts[i] > peakCount) peakCount = bucketCounts[i];
    }
    return { points, totalInRange, peakCount };
  }

  // 1Y: last 12 calendar months
  const monthCounts = new Map<string, number>();
  const points: ChartPoint[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    const k = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    monthCounts.set(k, 0);
    points.push({
      key: k,
      label: MONTHS[d.getUTCMonth()],
      fullLabel: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
      count: 0,
    });
  }

  for (const { time } of validLogs) {
    const k = `${time.getUTCFullYear()}-${String(time.getUTCMonth() + 1).padStart(2, '0')}`;
    if (monthCounts.has(k)) {
      monthCounts.set(k, (monthCounts.get(k) || 0) + 1);
    }
  }

  let totalInRange = 0;
  let peakCount = 0;
  for (const p of points) {
    const val = monthCounts.get(p.key) || 0;
    p.count = val;
    totalInRange += val;
    if (val > peakCount) peakCount = val;
  }
  return { points, totalInRange, peakCount };
}

export function computeCatalogHealth(
  apps: AppListing[],
  reports: AppReport[],
): CatalogHealthResult {
  const published = apps.filter((a) => a.status === 'published');
  const openReports = reports.filter(
    (r) => r.status === 'open' || r.status === 'investigating',
  ).length;

  if (published.length === 0) {
    return {
      percentage: 0,
      healthyCount: 0,
      publishedCount: 0,
      openReports,
      statusLabel: 'No published listings',
    };
  }

  const healthyCount = published.filter(
    (a) => a.externalDownload.linkHealth === 'ok' && a.visible !== false,
  ).length;
  // Penalize modestly if open reports exist, floored at 0
  const rawPct = Math.round((healthyCount / published.length) * 100);
  const reportPenalty = Math.min(25, openReports * 5);
  const percentage = Math.max(0, Math.min(100, rawPct - reportPenalty));

  let statusLabel = 'All Links Verified';
  if (openReports > 0) {
    statusLabel = `${openReports} Open ${openReports === 1 ? 'Report' : 'Reports'}`;
  } else if (healthyCount < published.length) {
    statusLabel = `${published.length - healthyCount} Hidden or Flagged`;
  }

  return {
    percentage,
    healthyCount,
    publishedCount: published.length,
    openReports,
    statusLabel,
  };
}

export function buildRecentActivities(
  input: {
    auditLogs: AuditLog[];
    apps: AppListing[];
    users: UserProfile[];
    reports: AppReport[];
    downloadLogs: DownloadLogEntry[];
    reviews: AppReview[];
    developerApplications: DeveloperApplication[];
  },
  maxItems: number = 8,
): ActivityItem[] {
  const items: ActivityItem[] = [];
  const appMap = new Map(input.apps.map((a) => [a.id, a]));

  for (const log of input.auditLogs.slice(0, 10)) {
    items.push({
      id: `act-audit-${log.id}`,
      kind: 'audit',
      title: log.summary,
      subtitle: `Admin · ${log.actorName}`,
      timestamp: log.createdAt,
    });
  }

  for (const app of input.apps.slice(0, 8)) {
    items.push({
      id: `act-app-${app.id}`,
      kind: 'app',
      title:
        app.status === 'pending_review'
          ? `New app submitted: ${app.name}`
          : app.pendingChanges
            ? `Update proposed: ${app.name}`
            : `Catalog listing: ${app.name}`,
      subtitle: `${app.developerName} · v${app.currentVersion.versionName}`,
      timestamp: app.updatedAt || app.createdAt,
      iconUrl: app.iconUrl,
      iconGlyph: app.iconGlyph,
    });
  }

  for (const usr of input.users.slice(0, 6)) {
    items.push({
      id: `act-user-${usr.uid}`,
      kind: 'user',
      title: `Account active: ${usr.displayName}`,
      subtitle: `${usr.role} · ${usr.email}`,
      timestamp: usr.createdAt,
    });
  }

  for (const rev of input.reviews.slice(0, 6)) {
    const app = appMap.get(rev.appId);
    items.push({
      id: `act-rev-${rev.id}`,
      kind: 'review',
      title: `New review on ${app?.name || 'App'} (${rev.rating}/5)`,
      subtitle: `${rev.userName} — "${rev.comment.slice(0, 56)}${rev.comment.length > 56 ? '…' : ''}"`,
      timestamp: rev.updatedAt || rev.createdAt,
      rating: rev.rating,
    });
  }

  for (const rep of input.reports.slice(0, 6)) {
    items.push({
      id: `act-rep-${rep.id}`,
      kind: 'report',
      title: `Report (${rep.type.replace('_', ' ')}): ${rep.appName}`,
      subtitle: `By ${rep.reporterName} · ${rep.status}`,
      timestamp: rep.createdAt,
    });
  }

  for (const dl of input.downloadLogs.slice(0, 6)) {
    items.push({
      id: `act-dl-${dl.id}`,
      kind: 'download',
      title: `Download click: ${dl.appName} v${dl.versionName}`,
      subtitle: dl.hostDomain,
      timestamp: dl.createdAt,
    });
  }

  for (const devReq of input.developerApplications.slice(0, 5)) {
    items.push({
      id: `act-dev-${devReq.uid}`,
      kind: 'developer',
      title: `Developer request: ${devReq.studioName}`,
      subtitle: `${devReq.applicantName} · ${devReq.status}`,
      timestamp: devReq.submittedAt,
    });
  }

  return items
    .filter((item) => !Number.isNaN(new Date(item.timestamp).getTime()))
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, maxItems);
}

export function computeCategoryMetrics(apps: AppListing[]): Record<string, CategoryMetric> {
  const result: Record<string, CategoryMetric> = {};
  for (const cat of CATEGORIES) {
    result[cat.slug] = { count: 0, publishedCount: 0, clicks: 0, avgRating: 0 };
  }

  const ratingSums: Record<string, { sum: number; rated: number }> = {};

  for (const app of apps) {
    const slug = normalizeCategorySlug(app.categorySlug);
    if (!result[slug]) {
      result[slug] = { count: 0, publishedCount: 0, clicks: 0, avgRating: 0 };
    }
    result[slug].count += 1;
    if (app.status === 'published' && app.visible !== false) {
      result[slug].publishedCount += 1;
    }
    result[slug].clicks += app.clickCount || 0;
    if (app.avgRating > 0) {
      if (!ratingSums[slug]) ratingSums[slug] = { sum: 0, rated: 0 };
      ratingSums[slug].sum += app.avgRating;
      ratingSums[slug].rated += 1;
    }
  }

  for (const [slug, stats] of Object.entries(ratingSums)) {
    if (stats.rated > 0) {
      result[slug].avgRating = Math.round((stats.sum / stats.rated) * 10) / 10;
    }
  }

  return result;
}
