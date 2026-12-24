import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRecentActivities,
  computeCatalogHealth,
  computeCategoryMetrics,
  computeDownloadSeries,
} from './adminAnalytics';
import type { AppListing, DownloadLogEntry } from '../types/app';
import type { AppReport } from '../types/moderation';

function makeApp(overrides: Partial<AppListing> = {}): AppListing {
  return {
    id: 'app-1',
    slug: 'app-1',
    packageName: 'com.example.one',
    name: 'Example App',
    shortDescription: 'Example description for testing purposes',
    fullDescription: 'Full description',
    categorySlug: 'tools',
    tags: [],
    iconGlyph: 'layers',
    screenshots: [],
    developerId: 'dev-1',
    developerName: 'Dev Studio',
    developerVerified: true,
    currentVersion: {
      versionName: '1.0.0',
      versionCode: 100,
      releasedAt: '2026-12-20T00:00:00.000Z',
      fileSizeLabel: '12 MB',
      minAndroid: 'Android 8+',
      changelog: 'Initial',
    },
    externalDownload: {
      url: 'https://example.com/app.apk',
      hostDomain: 'example.com',
      sourceLabel: 'Official',
      sourceType: 'official_site',
      authorizationNote: 'Authorized publisher distribution',
      linkHealth: 'ok',
      lastVerifiedAt: '2026-12-20T00:00:00.000Z',
    },
    permissionsSummary: [],
    status: 'published',
    visible: true,
    featured: false,
    featuredRank: null,
    avgRating: 4.5,
    ratingCount: 2,
    clickCount: 15,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    publishedAt: '2026-12-10T00:00:00.000Z',
    ...overrides,
  };
}

function makeLog(id: string, createdAt: string): DownloadLogEntry {
  return {
    id,
    appId: 'app-1',
    appName: 'Example App',
    appSlug: 'app-1',
    versionName: '1.0.0',
    hostDomain: 'example.com',
    userId: 'user-1',
    createdAt,
  };
}

test('computeDownloadSeries buckets 7D accurately and handles empty logs with zero values', () => {
  const now = new Date('2026-12-24T12:00:00.000Z');
  const empty = computeDownloadSeries([], '7D', now);
  assert.equal(empty.points.length, 7);
  assert.equal(empty.totalInRange, 0);
  assert.equal(empty.peakCount, 0);

  const logs = [
    makeLog('1', '2026-12-24T08:00:00.000Z'),
    makeLog('2', '2026-12-24T09:00:00.000Z'),
    makeLog('3', '2026-12-22T11:00:00.000Z'),
    makeLog('4', '2026-11-01T11:00:00.000Z'), // outside 7D
  ];
  const res = computeDownloadSeries(logs, '7D', now);
  assert.equal(res.totalInRange, 3);
  assert.equal(res.peakCount, 2);
  assert.equal(res.points[6].count, 2);
  assert.equal(res.points[4].count, 1);
});

test('computeDownloadSeries supports 30D, 90D, and 1Y ranges', () => {
  const now = new Date('2026-12-24T12:00:00.000Z');
  const logs = [
    makeLog('1', '2026-12-23T10:00:00.000Z'),
    makeLog('2', '2026-11-10T10:00:00.000Z'),
    makeLog('3', '2026-04-05T10:00:00.000Z'),
  ];
  const r30 = computeDownloadSeries(logs, '30D', now);
  const r90 = computeDownloadSeries(logs, '90D', now);
  const r1y = computeDownloadSeries(logs, '1Y', now);

  assert.equal(r30.points.length, 6);
  assert.equal(r30.totalInRange, 1);
  assert.equal(r90.points.length, 6);
  assert.equal(r90.totalInRange, 2);
  assert.equal(r1y.points.length, 12);
  assert.equal(r1y.totalInRange, 3);
});

test('computeCatalogHealth reflects true published ratio and open reports without fake numbers', () => {
  const emptyHealth = computeCatalogHealth([], []);
  assert.equal(emptyHealth.percentage, 0);
  assert.equal(emptyHealth.publishedCount, 0);

  const healthyApp = makeApp({ id: 'a1' });
  const hiddenApp = makeApp({ id: 'a2', visible: false });
  const healthyResult = computeCatalogHealth([healthyApp, hiddenApp], []);
  assert.equal(healthyResult.healthyCount, 1);
  assert.equal(healthyResult.publishedCount, 2);
  assert.equal(healthyResult.percentage, 50);

  const report: AppReport = {
    id: 'rep-1',
    appId: 'a1',
    appName: 'Example App',
    appSlug: 'app-1',
    reporterId: 'u1',
    reporterName: 'Tester',
    type: 'broken_link',
    details: 'Broken link report details here',
    status: 'open',
    createdAt: '2026-12-24T00:00:00.000Z',
  };
  const penalized = computeCatalogHealth([healthyApp], [report]);
  assert.equal(penalized.openReports, 1);
  assert.equal(penalized.percentage, 95);
});

test('buildRecentActivities sorts merged activities newest first and respects maxItems', () => {
  const activities = buildRecentActivities(
    {
      auditLogs: [
        {
          id: 'aud-1',
          actorId: 'admin',
          actorName: 'Admin',
          action: 'app.approved',
          targetType: 'app',
          targetId: 'app-1',
          summary: 'Approved Example App',
          createdAt: '2026-12-24T10:00:00.000Z',
        },
      ],
      apps: [makeApp({ updatedAt: '2026-12-23T10:00:00.000Z' })],
      users: [],
      reports: [],
      downloadLogs: [makeLog('dl-1', '2026-12-24T11:30:00.000Z')],
      reviews: [],
      developerApplications: [],
    },
    2,
  );
  assert.equal(activities.length, 2);
  assert.equal(activities[0].kind, 'download');
  assert.equal(activities[1].kind, 'audit');
});

test('computeCategoryMetrics normalizes legacy slugs and sums clicks', () => {
  const metrics = computeCategoryMetrics([
    makeApp({ id: 'a1', categorySlug: 'utilities', clickCount: 40, avgRating: 4.8 }),
    makeApp({ id: 'a2', categorySlug: 'tools', clickCount: 60, avgRating: 4.2 }),
  ]);
  assert.equal(metrics.tools.count, 2);
  assert.equal(metrics.tools.clicks, 100);
  assert.equal(metrics.tools.avgRating, 4.5);
});
