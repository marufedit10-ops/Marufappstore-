import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAverageRating, filterAndSortApps, slugify } from './catalog';

const SAMPLE = [
  {
    name: 'Alpha Camera',
    shortDescription: 'RAW manual photo capture',
    developerName: 'Kuro Lab',
    categorySlug: 'photography',
    tags: ['raw', 'camera'],
    packageName: 'com.kuro.alpha',
    clickCount: 500,
    avgRating: 4.5,
    updatedAt: '2026-12-01T00:00:00.000Z',
    status: 'published',
    developerVerified: true,
  },
  {
    name: 'Beta Vault',
    shortDescription: 'Offline encrypted keys',
    developerName: 'Maruf Desk',
    categorySlug: 'security',
    tags: ['vault', '2fa'],
    packageName: 'org.maruf.vault',
    clickCount: 1200,
    avgRating: 5.0,
    updatedAt: '2026-12-10T00:00:00.000Z',
    status: 'published',
    developerVerified: true,
  },
  {
    name: 'Pending Utility',
    shortDescription: 'Awaiting approval',
    developerName: 'Indie Dev',
    categorySlug: 'utilities',
    tags: ['tool'],
    packageName: 'com.indie.pending',
    clickCount: 10,
    avgRating: 0,
    updatedAt: '2026-12-12T00:00:00.000Z',
    status: 'pending_review',
    developerVerified: false,
  },
];

test('slugify generates clean lowercase URL slugs', () => {
  assert.equal(slugify('MARUF App Store 2.0!'), 'maruf-app-store-2-0');
});

test('computeAverageRating rounds to one decimal place', () => {
  assert.equal(computeAverageRating([]), 0);
  assert.equal(computeAverageRating([5, 4, 5]), 4.7);
});

test('filterAndSortApps excludes non-published listings and filters by category/query', () => {
  const pub = filterAndSortApps(SAMPLE, { sortBy: 'popular' });
  assert.equal(pub.length, 2);
  assert.equal(pub[0].name, 'Beta Vault');

  const photo = filterAndSortApps(SAMPLE, { category: 'photography' });
  assert.equal(photo.length, 1);
  assert.equal(photo[0].name, 'Alpha Camera');

  const search = filterAndSortApps(SAMPLE, { query: 'maruf.vault' });
  assert.equal(search.length, 1);
  assert.equal(search[0].name, 'Beta Vault');
});
