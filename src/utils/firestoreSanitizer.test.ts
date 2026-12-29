import assert from 'node:assert/strict';
import test from 'node:test';
import type { AppListing } from '../types/app';
import type { PlatformSettings } from '../types/moderation';
import {
  findAppRuleViolation,
  formatFirestoreErrorMessage,
  sanitizeAppForFirestore,
  sanitizePendingChangesForFirestore,
  sanitizeSettingsForFirestore,
} from './firestoreSanitizer';

function makeValidApp(overrides: Record<string, unknown> = {}): AppListing {
  return {
    id: 'app-test-1',
    slug: 'test-app',
    packageName: 'com.example.testapp',
    name: 'Test App',
    shortDescription: 'A valid short description for testing.',
    fullDescription: 'Full description for test app.',
    categorySlug: 'tools',
    tags: ['tools', 'utility'],
    iconGlyph: 'layers',
    screenshots: [],
    developerId: 'uid-dev-1',
    developerName: 'Test Studio',
    developerVerified: true,
    currentVersion: {
      versionName: '1.0.0',
      versionCode: 100,
      releasedAt: '2026-12-01T00:00:00.000Z',
      fileSizeLabel: '12 MB',
      minAndroid: 'Android 8+',
      changelog: 'Initial release.',
    },
    externalDownload: {
      url: 'https://example.com/releases/test.apk',
      hostDomain: 'example.com',
      sourceLabel: 'Official Site',
      sourceType: 'official_site',
      authorizationNote: 'Official HTTPS link provided by publisher.',
      linkHealth: 'ok',
      lastVerifiedAt: '2026-12-01T00:00:00.000Z',
    },
    permissionsSummary: ['Internet'],
    status: 'published',
    featured: false,
    featuredRank: null,
    avgRating: 4.5,
    ratingCount: 10,
    clickCount: 25,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    publishedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as AppListing;
}

test('sanitizeAppForFirestore strips unknown legacy keys and repairs invalid optional fields', () => {
  const dirty = makeValidApp({
    legacyExtraField: 'should-be-removed',
    anotherUnknown: 123,
    iconUrl: '',
    heroImage: 'http://insecure.example/banner.png',
    privacyPolicyUrl: 'not-a-url',
    ageRating: '',
    iconAccent: 'a',
    featuredRank: 0,
    avgRating: 9.2,
    ratingCount: 3.9,
    clickCount: -5,
    screenshots: [
      'http://insecure.example/1.png',
      'HTTPS://cdn.example.com/shot1.png',
      '/src/assets/images/demo.jpg',
    ],
    currentVersion: {
      versionName: '1.0.0',
      versionCode: 0,
      releasedAt: '',
      fileSizeLabel: '',
      minAndroid: '',
      changelog: 'x'.repeat(1500),
      sha256: 'short-invalid-hash',
    },
    externalDownload: {
      url: 'HTTPS://github.com/org/repo/releases/download/v1/app.apk',
      hostDomain: 'a'.repeat(250),
      sourceLabel: '',
      sourceType: 'bogus_type',
      authorizationNote: 'short',
      linkHealth: 'weird',
      lastVerifiedAt: '',
    },
    tags: Array.from({ length: 14 }, (_, i) => `tag-${i}`),
    searchTokens: Array.from({ length: 200 }, (_, i) => `tok${i}`),
  });

  const clean = sanitizeAppForFirestore(dirty);
  const keys = Object.keys(clean);
  assert.ok(!keys.includes('legacyExtraField'));
  assert.ok(!keys.includes('anotherUnknown'));
  assert.equal('iconUrl' in clean, false);
  assert.equal('heroImage' in clean, false);
  assert.equal('privacyPolicyUrl' in clean, false);
  assert.equal('ageRating' in clean, false);
  assert.equal('iconAccent' in clean, false);
  assert.equal(clean.featuredRank, null);
  assert.equal(clean.avgRating, 5);
  assert.equal(clean.ratingCount, 3);
  assert.equal(clean.clickCount, 0);
  assert.deepEqual(clean.screenshots, [
    'https://cdn.example.com/shot1.png',
    '/src/assets/images/demo.jpg',
  ]);
  assert.equal(clean.currentVersion.versionCode, 1);
  assert.equal(clean.currentVersion.changelog.length, 1200);
  assert.equal('sha256' in clean.currentVersion, false);
  assert.equal(
    clean.externalDownload.url,
    'https://github.com/org/repo/releases/download/v1/app.apk',
  );
  assert.equal(clean.externalDownload.hostDomain.length, 200);
  assert.equal(clean.externalDownload.sourceType, 'official_site');
  assert.ok(clean.externalDownload.authorizationNote.length >= 8);
  assert.equal(clean.externalDownload.linkHealth, 'ok');
  assert.equal(clean.tags.length, 10);
  assert.equal(clean.searchTokens?.length, 160);
  assert.equal(findAppRuleViolation(clean), null);
});

test('sanitizeAppForFirestore preserves valid 64-char sha256 and valid https URLs', () => {
  const validHash = 'a'.repeat(64);
  const app = makeValidApp({
    iconUrl: 'https://cdn.example.com/icon.png',
    heroImage: 'https://cdn.example.com/hero.png',
    privacyPolicyUrl: 'https://example.com/privacy',
    featuredRank: 3,
    currentVersion: {
      versionName: '2.0.0',
      versionCode: 200,
      releasedAt: '2026-12-01T00:00:00.000Z',
      fileSizeLabel: '20 MB',
      minAndroid: 'Android 10+',
      changelog: 'Valid update.',
      sha256: validHash,
    },
  });

  const clean = sanitizeAppForFirestore(app);
  assert.equal(clean.iconUrl, 'https://cdn.example.com/icon.png');
  assert.equal(clean.heroImage, 'https://cdn.example.com/hero.png');
  assert.equal(clean.privacyPolicyUrl, 'https://example.com/privacy');
  assert.equal(clean.featuredRank, 3);
  assert.equal(clean.currentVersion.sha256, validHash);
  assert.equal(findAppRuleViolation(clean), null);
});

test('findAppRuleViolation detects short externalDownload URLs and unknown keys', () => {
  assert.equal(findAppRuleViolation(makeValidApp()), null);
  assert.equal(
    findAppRuleViolation(
      makeValidApp({
        externalDownload: {
          ...makeValidApp().externalDownload,
          url: 'https://a.b',
        },
      }),
    ),
    'externalDownload.url',
  );
  assert.equal(
    findAppRuleViolation(makeValidApp({ ghostField: true })),
    'unknownKey:ghostField',
  );
});

test('sanitizePendingChangesForFirestore drops empty strings and unknown keys', () => {
  const clean = sanitizePendingChangesForFirestore({
    submittedAt: '2026-12-01T00:00:00.000Z',
    externalDownloadUrl: 'HTTPS://example.com/new.apk',
    iconUrl: '',
    heroImage: 'http://bad.example/hero.png',
    sha256: '',
    versionCode: 5,
    extraField: 'drop-me',
  } as never);

  assert.ok(clean);
  assert.equal(clean.externalDownloadUrl, 'https://example.com/new.apk');
  assert.equal('iconUrl' in clean, false);
  assert.equal('heroImage' in clean, false);
  assert.equal('sha256' in clean, false);
  assert.equal('extraField' in clean, false);
  assert.equal(clean.versionCode, 5);
});

test('sanitizeSettingsForFirestore clamps strings and strips unknown keys', () => {
  const dirty = {
    blockedDomains: ['Bit.ly', 'bit.ly', '   '],
    submissionsOpen: true,
    announcementBanner: 'B'.repeat(400),
    heroTitle: 'T'.repeat(200),
    heroSubtitle: 'S'.repeat(350),
    aboutIntro: 'I'.repeat(800),
    aboutMission: 'M'.repeat(800),
    supportEmail: 'e'.repeat(160),
    officialWebsite: 'http://insecure.example',
    unknownSetting: 'remove-me',
  } as unknown as PlatformSettings;

  const clean = sanitizeSettingsForFirestore(dirty);
  assert.deepEqual(clean.blockedDomains, ['bit.ly']);
  assert.equal(clean.announcementBanner.length, 240);
  assert.equal(clean.heroTitle?.length, 120);
  assert.equal(clean.heroSubtitle?.length, 240);
  assert.equal(clean.aboutIntro?.length, 600);
  assert.equal(clean.aboutMission?.length, 600);
  assert.equal(clean.supportEmail?.length, 120);
  assert.equal(clean.officialWebsite, '');
  assert.equal('unknownSetting' in clean, false);
});

test('formatFirestoreErrorMessage surfaces non-PII diagnostic context without leaking email or UID', () => {
  const raw = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    authInfo: {
      userId: 'secret-uid-12345',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerIds: ['google.com'],
    },
    operationType: 'write',
    path: 'apps/app-1798545281116-31uwb8',
    diagnostic: 'status=published, tokenVerified=true, hasEmail=true, isOwnerEmail=false',
  });
  const msg = formatFirestoreErrorMessage(new Error(raw), 'Fallback', { userRole: 'admin' });
  assert.ok(msg.includes('write apps/app-1798545281116-31uwb8'));
  assert.ok(msg.includes('emailVerified=true'));
  assert.ok(msg.includes('role=admin'));
  assert.ok(msg.includes('isOwnerEmail=false'));
  assert.ok(!msg.includes('secret-uid-12345'));
});
