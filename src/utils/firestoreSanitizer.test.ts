import assert from 'node:assert/strict';
import test from 'node:test';
import type { AppListing, AppSubmissionRecord, AppVersionRecord } from '../types/app';
import type { PlatformSettings } from '../types/moderation';
import type { DeveloperRecord } from '../types/user';
import {
  findAppRuleViolation,
  findAppSubmissionRuleViolation,
  findDeveloperRecordRuleViolation,
  formatFirestoreErrorMessage,
  sanitizeAppForFirestore,
  sanitizeAppSubmissionForFirestore,
  sanitizeAppVersionForFirestore,
  sanitizeDeveloperRecordForFirestore,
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

test('admin direct-publish and lifecycle payloads pass sanitizeAppForFirestore and rule mirror checks', () => {
  const now = '2026-12-29T16:22:08.496Z';
  const adminCreatePublished = makeValidApp({
    id: 'app-1798561328496-fuuqsf',
    appType: 'app',
    tags: ['tools', 'app'],
    screenshots: [],
    developerId: 'xuaMa09tsnfSBryE9iKIdfFevMR2',
    developerName: 'Maruf Admin',
    developerVerified: true,
    sizeVerified: true,
    ageRating: '3+',
    visible: true,
    status: 'published',
    featured: false,
    trending: false,
    featuredRank: null,
    avgRating: 0,
    ratingCount: 0,
    clickCount: 0,
    createdAt: now,
    updatedAt: now,
    publishedAt: now,
    searchTokens: ['test', 'app'],
  });
  const cleanPublished = sanitizeAppForFirestore(adminCreatePublished);
  assert.equal(cleanPublished.status, 'published');
  assert.equal(cleanPublished.publishedAt, now);
  assert.equal(findAppRuleViolation(cleanPublished), null);

  const suspended = sanitizeAppForFirestore({
    ...cleanPublished,
    status: 'suspended',
    previousStatus: 'published',
    adminNote: 'Temporarily suspended for link verification.',
  });
  assert.equal(findAppRuleViolation(suspended), null);

  const archived = sanitizeAppForFirestore({
    ...cleanPublished,
    status: 'archived',
    previousStatus: 'published',
    visible: false,
    softDeleted: true,
    archivedAt: now,
    deletedAt: now,
    deletedBy: 'xuaMa09tsnfSBryE9iKIdfFevMR2',
  });
  assert.equal(findAppRuleViolation(archived), null);

  const devDraft = sanitizeAppForFirestore({
    ...cleanPublished,
    status: 'pending_review',
    publishedAt: null,
    developerId: 'dev-uid-123',
  });
  assert.equal(findAppRuleViolation(devDraft), null);
});

test('findAppRuleViolation catches invalid appType, previousStatus, nested keys, array items, and pendingChanges', () => {
  assert.equal(
    findAppRuleViolation(makeValidApp({ appType: 'widget' })),
    'appType',
  );
  assert.equal(
    findAppRuleViolation(makeValidApp({ previousStatus: 'deleted' })),
    'previousStatus',
  );
  assert.equal(
    findAppRuleViolation(makeValidApp({ pendingChanges: { submittedAt: '' } })),
    'pendingChanges.submittedAt',
  );
  assert.equal(
    findAppRuleViolation(
      makeValidApp({
        pendingChanges: {
          submittedAt: '2026-12-29T10:00:00.000Z',
          externalDownloadUrl: 'http://insecure.example/app.apk',
        } as never,
      }),
    ),
    'pendingChanges.externalDownloadUrl',
  );
  assert.equal(
    findAppRuleViolation(
      makeValidApp({
        pendingChanges: {
          submittedAt: '2026-12-29T10:00:00.000Z',
          unknownNested: true,
        } as never,
      }),
    ),
    'pendingChanges.unknownKey:unknownNested',
  );
  assert.equal(
    findAppRuleViolation(
      makeValidApp({
        currentVersion: {
          ...makeValidApp().currentVersion,
          extraVerKey: 'nope',
        } as never,
      }),
    ),
    'currentVersion.unknownKey:extraVerKey',
  );
  assert.equal(
    findAppRuleViolation(
      makeValidApp({
        externalDownload: {
          ...makeValidApp().externalDownload,
          extraExtKey: 'nope',
        } as never,
      }),
    ),
    'externalDownload.unknownKey:extraExtKey',
  );
  assert.equal(
    findAppRuleViolation(makeValidApp({ tags: ['valid', 42] as never })),
    'tags',
  );
  assert.equal(
    findAppRuleViolation(
      makeValidApp({
        id: 'app-1798563818303-8nfnip',
        status: 'published',
        developerId: 'xuaMa09tsnfSBryE9iKIdfFevMR2',
      }),
    ),
    null,
  );
});

test('firestore.rules enforces trusted server-side admin verification, developer isolation, payment guards, and no open writes', async () => {
  const fs = await import('node:fs');
  const rulesText = fs.readFileSync('firestore.rules', 'utf8');
  assert.equal(/allow\s+(read,\s*)?write\s*:\s*if\s*true\s*;/.test(rulesText), false);
  assert.ok(rulesText.includes('function hasAdminCustomClaim()'));
  assert.ok(rulesText.includes('function hasAdminRoleDoc()'));
  assert.ok(rulesText.includes("request.auth.uid == 'xuaMa09tsnfSBryE9iKIdfFevMR2'"));
  assert.ok(rulesText.includes("incoming().status in ['draft', 'pending_review']"));
  assert.ok(rulesText.includes('incoming().developerId == request.auth.uid'));
  assert.ok(rulesText.includes("&& get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'"));
  // Ensure payment/promotion approval fields cannot be self-approved by developers
  assert.ok(rulesText.includes("incoming().paymentStatus in ['unpaid', 'pending']"));
  assert.ok(rulesText.includes('incoming().adminApproved == false'));
  assert.ok(rulesText.includes("incoming().status in ['draft', 'pending_payment']"));
});

test('sanitizeAppSubmissionForFirestore and sanitizeAppVersionForFirestore clamp fields to rules bounds', () => {
  const dirtySub: AppSubmissionRecord = {
    id: 'sub-1798563818303-abc',
    appId: 'app-1798563818303-8nfnip',
    appName: 'A'.repeat(110),
    packageName: 'com.example.demo',
    developerId: 'dev-uid-1',
    developerName: 'D'.repeat(140),
    submissionType: 'initial',
    versionName: '1.0.0',
    versionCode: 0,
    externalUrl: 'HTTPS://github.com/org/app/releases/download/v1.0/app.apk',
    status: 'pending_review',
    reviewedBy: 'R'.repeat(150),
    submittedAt: '2026-12-29T10:00:00.000Z',
  };
  const cleanSub = sanitizeAppSubmissionForFirestore(dirtySub);
  assert.equal(cleanSub.appName.length, 80);
  assert.equal(cleanSub.developerName.length, 100);
  assert.equal(cleanSub.versionCode, 1);
  assert.equal(cleanSub.reviewedBy?.length, 120);
  assert.equal(
    cleanSub.externalUrl,
    'https://github.com/org/app/releases/download/v1.0/app.apk',
  );
  assert.equal(findAppSubmissionRuleViolation(cleanSub), null);

  const dirtyVer: AppVersionRecord = {
    id: 'ver-100-123',
    versionName: '1.0.0',
    versionCode: 0,
    externalUrl: 'HTTPS://example.com/releases/v1.apk',
    hostDomain: 'example.com',
    fileSizeLabel: '',
    changelog: 'C'.repeat(1400),
    sha256: 'not-valid',
    status: 'deprecated',
    createdAt: '',
  };
  const cleanVer = sanitizeAppVersionForFirestore(dirtyVer);
  assert.equal(cleanVer.versionCode, 1);
  assert.equal(cleanVer.fileSizeLabel, 'Varies');
  assert.equal(cleanVer.changelog.length, 1200);
  assert.equal('sha256' in cleanVer, false);
  assert.equal(cleanVer.externalUrl, 'https://example.com/releases/v1.apk');
});

test('sanitizeDeveloperRecordForFirestore strips invalid optional URLs and validates rules', () => {
  const dirtyDev: DeveloperRecord = {
    uid: 'uid-dev-123',
    displayName: 'Studio One',
    shortBio: 'Building clean Android tools',
    fullDescription: 'Independent Android software studio.',
    email: 'studio@example.com',
    developerType: 'individual',
    country: 'BD',
    contactInfo: '+8801700000000',
    profilePictureUrl: '',
    bannerImageUrl: 'http://insecure.example/banner.png',
    websiteUrl: 'HTTPS://studio.example.com',
    socialLinks: {
      github: 'HTTPS://github.com/studio',
      twitter: 'invalid-url',
    },
    status: 'active',
    submissionRestricted: false,
    createdAt: '2026-12-29T10:00:00.000Z',
    updatedAt: '2026-12-29T10:00:00.000Z',
  };
  const cleanDev = sanitizeDeveloperRecordForFirestore(dirtyDev);
  assert.equal('profilePictureUrl' in cleanDev, false);
  assert.equal('bannerImageUrl' in cleanDev, false);
  assert.equal(cleanDev.websiteUrl, 'https://studio.example.com');
  assert.equal(cleanDev.socialLinks?.github, 'https://github.com/studio');
  assert.equal(cleanDev.socialLinks?.twitter, undefined);
  assert.equal(findDeveloperRecordRuleViolation(cleanDev), null);
});

test('sanitizePendingChangesForFirestore preserves full app edit fields and passes rule validation', () => {
  const fullPending = sanitizePendingChangesForFirestore({
    name: 'Edited App Pro',
    packageName: 'com.studio.editedpro',
    appType: 'game',
    categorySlug: 'action',
    iconGlyph: 'gamepad-2',
    tags: ['action', 'offline', 'multiplayer'],
    permissionsSummary: ['Internet', 'Storage'],
    minAndroid: 'Android 10+',
    ageRating: '12+',
    sizeVerified: true,
    authorizationNote: 'Updated official release hosted by publisher.',
    alternativeNames: ['Edited Pro', 'EP Game'],
    searchKeywords: ['action game', 'offline'],
    externalDownloadUrl: 'HTTPS://github.com/studio/app/releases/download/v2/app.apk',
    hostDomain: 'github.com',
    sourceLabel: 'GitHub Releases',
    sourceType: 'github_release',
    shortDescription: 'Completely updated game listing with new engine.',
    fullDescription: 'Full updated description for the second major release.',
    versionName: '2.0.0',
    versionCode: 200,
    fileSizeLabel: '64 MB',
    changelog: 'New maps, bug fixes, and improved FPS.',
    submittedAt: '2026-12-30T00:00:00.000Z',
  });

  assert.ok(fullPending);
  assert.equal(fullPending.name, 'Edited App Pro');
  assert.equal(fullPending.packageName, 'com.studio.editedpro');
  assert.equal(fullPending.appType, 'game');
  assert.equal(fullPending.categorySlug, 'action');
  assert.equal(fullPending.iconGlyph, 'gamepad-2');
  assert.deepEqual(fullPending.tags, ['action', 'offline', 'multiplayer']);
  assert.deepEqual(fullPending.permissionsSummary, ['Internet', 'Storage']);
  assert.equal(fullPending.minAndroid, 'Android 10+');
  assert.equal(fullPending.ageRating, '12+');
  assert.equal(fullPending.sizeVerified, true);
  assert.equal(fullPending.externalDownloadUrl, 'https://github.com/studio/app/releases/download/v2/app.apk');

  const appWithPending = makeValidApp({ pendingChanges: fullPending });
  assert.equal(findAppRuleViolation(appWithPending), null);
});

test('sanitizeAppForFirestore omits cleared optional URL and ageRating fields', () => {
  const cleared = sanitizeAppForFirestore(
    makeValidApp({
      iconUrl: undefined,
      heroImage: undefined,
      privacyPolicyUrl: undefined,
      ageRating: undefined,
    }),
  );
  assert.equal('iconUrl' in cleared, false);
  assert.equal('heroImage' in cleared, false);
  assert.equal('privacyPolicyUrl' in cleared, false);
  assert.equal('ageRating' in cleared, false);
  assert.equal(findAppRuleViolation(cleared), null);
});

