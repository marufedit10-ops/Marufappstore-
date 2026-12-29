import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AppListing } from '../types/app';
import {
  computeSearchTokens,
  damerauLevenshtein,
  findDidYouMeanSuggestion,
  getSearchSuggestions,
  searchAppsIntelligent,
} from './intelligentSearch';

function makeApp(overrides: Partial<AppListing>): AppListing {
  return {
    id: overrides.id || 'app-1',
    slug: overrides.slug || 'sample-app',
    packageName: overrides.packageName || 'com.example.app',
    name: overrides.name || 'Sample App',
    shortDescription: overrides.shortDescription || 'Helpful Android application for daily use.',
    fullDescription: overrides.fullDescription || 'Helpful Android application for daily use.',
    appType: overrides.appType || 'app',
    categorySlug: overrides.categorySlug || 'tools',
    tags: overrides.tags || [],
    iconGlyph: 'layers',
    screenshots: [],
    developerId: 'dev-1',
    developerName: 'Test Studio',
    developerVerified: true,
    currentVersion: {
      versionName: '1.0.0',
      versionCode: 100,
      releasedAt: '2026-01-01T00:00:00Z',
      fileSizeLabel: '12 MB',
      minAndroid: 'Android 9+',
      changelog: 'Initial release',
    },
    externalDownload: {
      url: 'https://github.com/example/app/releases/tag/v1.0.0',
      hostDomain: 'github.com',
      sourceLabel: 'GitHub',
      sourceType: 'github_release',
      authorizationNote: 'Official publisher release link.',
      linkHealth: 'ok',
      lastVerifiedAt: '2026-01-01T00:00:00Z',
    },
    permissionsSummary: [],
    status: 'published',
    visible: true,
    featured: false,
    featuredRank: null,
    avgRating: 4.5,
    ratingCount: 10,
    clickCount: 100,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    publishedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const SAMPLE_CATALOG: AppListing[] = [
  makeApp({
    id: 'app-bs',
    slug: 'bs-khelo-bangladesh',
    name: 'BS KHELO BANGLADESH',
    appType: 'game',
    categorySlug: 'action',
    shortDescription: 'Esports tournament competition and battle game matches for Bangladesh gamers.',
    tags: ['esports', 'tournament', 'competition'],
    alternativeNames: ['BS Tournament', 'Khelo BD'],
    searchKeywords: ['battle game', 'tournament app', 'match'],
    clickCount: 500,
  }),
  makeApp({
    id: 'app-dekho',
    slug: 'dekhotube',
    name: 'DekhoTube',
    appType: 'app',
    categorySlug: 'media',
    shortDescription: 'Fast video streaming player for watching creator clips and HD movies.',
    tags: ['video', 'streaming', 'player'],
    clickCount: 320,
  }),
  makeApp({
    id: 'app-fb',
    slug: 'facebook',
    name: 'Facebook',
    categorySlug: 'social',
    shortDescription: 'Connect with friends, groups, and community updates.',
    tags: ['social', 'chat'],
    clickCount: 900,
  }),
  makeApp({
    id: 'app-ig',
    slug: 'instagram',
    name: 'Instagram',
    categorySlug: 'social',
    shortDescription: 'Share photos, stories, and short videos with followers.',
    tags: ['photo', 'social'],
    clickCount: 800,
  }),
  makeApp({
    id: 'app-wa',
    slug: 'whatsapp',
    name: 'WhatsApp',
    categorySlug: 'social',
    shortDescription: 'Fast private messaging and voice calls.',
    tags: ['chat', 'messaging'],
    clickCount: 1000,
  }),
  makeApp({
    id: 'app-photo',
    slug: 'photo-editor-pro',
    name: 'Photo Editor Pro',
    categorySlug: 'photography',
    shortDescription: 'Clean image filters, crop tools, and camera editing studio.',
    tags: ['photo', 'editor', 'camera'],
    clickCount: 410,
  }),
  makeApp({
    id: 'app-draft',
    slug: 'hidden-draft-game',
    name: 'BS KHELO SECRET DRAFT',
    status: 'draft',
    appType: 'game',
    categorySlug: 'action',
  }),
  makeApp({
    id: 'app-archived',
    slug: 'archived-video-app',
    name: 'Archived Tube App',
    status: 'archived',
    softDeleted: true,
    categorySlug: 'media',
  }),
  makeApp({
    id: 'app-suspended',
    slug: 'suspended-app',
    name: 'Suspended WhatsApp Clone',
    status: 'suspended',
    categorySlug: 'social',
  }),
];

describe('intelligentSearch', () => {
  it('finds BS KHELO BANGLADESH across exact, partial, typo, and related queries', () => {
    for (const q of ['BS KHELO BANGLADESH', 'BS KHELO', 'BS KHELA', 'KHELO BANGLADESH', 'BS Tournament', 'Tournament App']) {
      const res = searchAppsIntelligent(SAMPLE_CATALOG, q);
      assert.ok(res.exactOrRelevant.length > 0, `Expected results for "${q}"`);
      assert.equal(res.exactOrRelevant[0].app.id, 'app-bs', `Expected BS KHELO BANGLADESH first for "${q}"`);
    }
  });

  it('places DekhoTube under Similar Apps for YouTube without falsely claiming it is YouTube', () => {
    const res = searchAppsIntelligent(SAMPLE_CATALOG, 'YouTube');
    assert.equal(
      res.exactOrRelevant.some((r) => r.app.id === 'app-dekho'),
      false,
      'DekhoTube must not be returned as an exact/direct match for YouTube',
    );
    assert.equal(
      res.similarApps.some((r) => r.app.id === 'app-dekho'),
      true,
      'DekhoTube should appear under Similar Apps for YouTube',
    );
    assert.equal(res.similarApps.find((r) => r.app.id === 'app-dekho')?.matchReason, 'similar_app');
  });

  it('handles common typos using bounded Damerau-Levenshtein matching', () => {
    assert.equal(damerauLevenshtein('facebok', 'facebook', 2), 1);
    assert.equal(damerauLevenshtein('instgram', 'instagram', 2), 1);
    assert.equal(damerauLevenshtein('whatsap', 'whatsapp', 2), 1);

    assert.equal(searchAppsIntelligent(SAMPLE_CATALOG, 'Facebok').exactOrRelevant[0]?.app.id, 'app-fb');
    assert.equal(searchAppsIntelligent(SAMPLE_CATALOG, 'Instgram').exactOrRelevant[0]?.app.id, 'app-ig');
    assert.equal(searchAppsIntelligent(SAMPLE_CATALOG, 'Whatsap').exactOrRelevant[0]?.app.id, 'app-wa');
    assert.equal(searchAppsIntelligent(SAMPLE_CATALOG, 'Phot editor').exactOrRelevant[0]?.app.id, 'app-photo');
    const gamingRes = searchAppsIntelligent(SAMPLE_CATALOG, 'Gamming');
    assert.ok(
      gamingRes.exactOrRelevant.some((r) => r.app.id === 'app-bs') ||
      gamingRes.similarApps.some((r) => r.app.id === 'app-bs'),
      'Expected Gamming to surface BS KHELO BANGLADESH',
    );
  });

  it('supports category intelligence and Bangla/mixed Bangla-English queries', () => {
    for (const q of ['Esports', 'Competition', 'Battle game', 'খেলা', 'বাংলাদেশ', 'BS খেলা', 'ফটো এডিটর', 'ভিডিও']) {
      const res = searchAppsIntelligent(SAMPLE_CATALOG, q);
      assert.ok(
        res.exactOrRelevant.length > 0 || res.similarApps.length > 0,
        `Expected matches for "${q}"`,
      );
    }
    assert.equal(searchAppsIntelligent(SAMPLE_CATALOG, 'ফটো এডিটর').exactOrRelevant[0]?.app.id, 'app-photo');
    assert.equal(searchAppsIntelligent(SAMPLE_CATALOG, 'BS খেলা').exactOrRelevant[0]?.app.id, 'app-bs');
  });

  it('strictly excludes draft, archived, and suspended apps from public search', () => {
    const res = searchAppsIntelligent(SAMPLE_CATALOG, 'BS KHELO');
    assert.equal(res.exactOrRelevant.some((r) => r.app.id === 'app-draft'), false);

    const vidRes = searchAppsIntelligent(SAMPLE_CATALOG, 'Tube');
    assert.equal(vidRes.exactOrRelevant.some((r) => r.app.id === 'app-archived'), false);
    assert.equal(vidRes.similarApps.some((r) => r.app.id === 'app-archived'), false);

    const waRes = searchAppsIntelligent(SAMPLE_CATALOG, 'WhatsApp');
    assert.equal(waRes.exactOrRelevant.some((r) => r.app.id === 'app-suspended'), false);
  });

  it('returns Did You Mean suggestion for misspellings and empty lists for gibberish', () => {
    assert.equal(findDidYouMeanSuggestion(SAMPLE_CATALOG, 'Facebok'), 'Facebook');
    const none = searchAppsIntelligent(SAMPLE_CATALOG, 'zxqvbnm12345');
    assert.equal(none.exactOrRelevant.length, 0);
    assert.equal(none.similarApps.length, 0);
  });

  it('generates autocomplete suggestions and bounded search tokens', () => {
    const suggestions = getSearchSuggestions(SAMPLE_CATALOG, 'Facebok');
    assert.ok(suggestions.some((s) => s.text.toLowerCase().includes('facebook')));

    const tokens = computeSearchTokens(SAMPLE_CATALOG[0]);
    assert.ok(tokens.length > 0 && tokens.length <= 80);
    assert.ok(tokens.includes('bangladesh'));
    assert.ok(tokens.includes('tournament'));
  });

  it('ranks exact name match above prefix, alternative name, and keyword matches', () => {
    const list = [
      makeApp({ id: 'kw', name: 'Arena Hub', searchKeywords: ['pulse'], clickCount: 900 }),
      makeApp({ id: 'alt', name: 'Signal Lab', alternativeNames: ['pulse'], clickCount: 900 }),
      makeApp({ id: 'pre', name: 'Pulse Studio', clickCount: 900 }),
      makeApp({ id: 'exact', name: 'Pulse', clickCount: 10 }),
    ];
    const res = searchAppsIntelligent(list, 'Pulse');
    assert.deepEqual(
      res.exactOrRelevant.map((r) => r.app.id),
      ['exact', 'pre', 'alt', 'kw'],
    );
  });
});
