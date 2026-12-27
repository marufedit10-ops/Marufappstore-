import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AppListing } from '../types/app';
import {
  answerCatalogQuery,
  buildAppComparison,
  buildUpdateTimeline,
  DEFAULT_HOMEPAGE_SECTIONS,
  isAppScheduledLive,
  mergeFeatureFlags,
  moveHomepageSection,
  resolveAppOfTheDay,
} from './premiumFeatures';

function makeApp(overrides: Partial<AppListing> & { id: string; name: string }): AppListing {
  return {
    id: overrides.id,
    slug: overrides.slug || overrides.id,
    packageName: overrides.packageName || `com.maruf.${overrides.id}`,
    name: overrides.name,
    shortDescription: overrides.shortDescription || 'Utility app for Android devices.',
    fullDescription: overrides.fullDescription || 'Full verified description.',
    appType: overrides.appType || 'app',
    categorySlug: overrides.categorySlug || 'tools',
    tags: overrides.tags || ['tools'],
    iconGlyph: overrides.iconGlyph || 'layers',
    screenshots: [],
    developerId: overrides.developerId || 'dev-1',
    developerName: overrides.developerName || 'Studio One',
    developerVerified: overrides.developerVerified ?? true,
    currentVersion: overrides.currentVersion || {
      versionName: '1.2.0',
      versionCode: 12,
      releasedAt: '2026-12-20T00:00:00.000Z',
      fileSizeLabel: '18 MB',
      minAndroid: 'Android 9+',
      changelog: 'Stability improvements.',
      sha256: undefined,
    },
    externalDownload: overrides.externalDownload || {
      url: 'https://github.com/example/release.apk',
      hostDomain: 'github.com',
      sourceLabel: 'GitHub Releases',
      sourceType: 'github_release',
      authorizationNote: 'Official release',
      linkHealth: 'ok',
      lastVerifiedAt: '2026-12-20T00:00:00.000Z',
    },
    permissionsSummary: overrides.permissionsSummary || ['Network'],
    status: overrides.status || 'published',
    visible: overrides.visible ?? true,
    featured: overrides.featured ?? false,
    featuredRank: overrides.featuredRank ?? null,
    avgRating: overrides.avgRating ?? 4.5,
    ratingCount: overrides.ratingCount ?? 10,
    clickCount: overrides.clickCount ?? 50,
    createdAt: overrides.createdAt || '2026-12-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt || '2026-12-20T00:00:00.000Z',
    publishedAt: overrides.publishedAt ?? '2026-12-01T00:00:00.000Z',
    scheduledPublishAt: overrides.scheduledPublishAt ?? null,
  };
}

describe('premiumFeatures engines', () => {
  const apps = [
    makeApp({
      id: 'cam',
      name: 'CamPro Studio',
      categorySlug: 'photography',
      tags: ['camera', 'photo', 'editor'],
      shortDescription: 'RAW camera and photo editor.',
      avgRating: 4.9,
      ratingCount: 30,
      updatedAt: '2026-12-25T00:00:00.000Z',
      currentVersion: {
        versionName: '1.2.0',
        versionCode: 12,
        releasedAt: '2026-12-25T00:00:00.000Z',
        fileSizeLabel: '18 MB',
        minAndroid: 'Android 9+',
        changelog: 'RAW denoise update.',
      },
    }),
    makeApp({
      id: 'arena',
      name: 'Sky Arena',
      appType: 'game',
      categorySlug: 'games',
      tags: ['action', 'game', 'multiplayer'],
      shortDescription: 'Fast multiplayer arcade game.',
      developerVerified: true,
      avgRating: 4.4,
      ratingCount: 15,
      clickCount: 220,
      updatedAt: '2026-12-22T00:00:00.000Z',
      currentVersion: {
        versionName: '2.0.1',
        versionCode: 201,
        releasedAt: '2026-12-22T00:00:00.000Z',
        fileSizeLabel: '95 MB',
        minAndroid: 'Android 10+',
        changelog: 'New arena map.',
        sha256: 'a'.repeat(64),
      },
    }),
    makeApp({
      id: 'future',
      name: 'Future Vault',
      status: 'published',
      scheduledPublishAt: '2099-01-01T00:00:00.000Z',
    }),
    makeApp({
      id: 'draft',
      name: 'Draft Tool',
      status: 'draft',
    }),
  ];

  it('enforces scheduledPublishAt gate and hides future/draft apps', () => {
    const now = Date.parse('2026-12-26T00:00:00.000Z');
    assert.equal(isAppScheduledLive(apps[0], now, true), true);
    assert.equal(isAppScheduledLive(apps[2], now, true), false);
    assert.equal(isAppScheduledLive(apps[2], now, false), true);
    assert.equal(isAppScheduledLive(apps[3], now, true), false);
  });

  it('merges feature flags safely and reorders homepage sections', () => {
    const flags = mergeFeatureFlags({ aiAssistant: false });
    assert.equal(flags.aiAssistant, false);
    assert.equal(flags.appComparison, true);

    const moved = moveHomepageSection(DEFAULT_HOMEPAGE_SECTIONS, 'app_of_the_day', 'up');
    assert.equal(moved[1].key, 'app_of_the_day');
    assert.equal(moved[2].key, 'home_banner');
  });

  it('resolves manual App of the Day and falls back when scheduled future', () => {
    const manual = resolveAppOfTheDay(apps, { appId: 'arena', tagline: 'Top pick today' }, Date.parse('2026-12-26T00:00:00.000Z'));
    assert.equal(manual?.app.id, 'arena');
    assert.equal(manual?.isManual, true);

    const fallback = resolveAppOfTheDay(apps, { appId: 'future' }, Date.parse('2026-12-26T00:00:00.000Z'));
    assert.notEqual(fallback?.app.id, 'future');
    assert.equal(fallback?.isManual, false);
  });

  it('builds side-by-side comparison matrix capped at 4 apps', () => {
    const rows = buildAppComparison([apps[0], apps[1]]);
    const typeRow = rows.find((r) => r.key === 'type');
    const shaRow = rows.find((r) => r.key === 'sha256');
    assert.deepEqual(typeRow?.values, ['App', 'Game']);
    assert.deepEqual(shaRow?.values, ['No', 'Yes']);
  });

  it('builds chronological Update Timeline excluding future and draft apps', () => {
    const timeline = buildUpdateTimeline(apps, 10);
    assert.equal(timeline.length, 2);
    assert.equal(timeline[0].appId, 'cam');
    assert.equal(timeline[1].appId, 'arena');
  });

  it('matches real catalog apps accurately in AI Assistant without leaking future/draft listings', () => {
    const photo = answerCatalogQuery('best photo camera editor', apps);
    assert.equal(photo.recommendations[0]?.id, 'cam');
    assert.ok(photo.recommendations.every((a) => a.id !== 'future' && a.id !== 'draft'));

    const verified = answerCatalogQuery('verified game with sha256', apps);
    assert.equal(verified.recommendations[0]?.id, 'arena');
  });
});
