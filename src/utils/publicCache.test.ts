import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCachedPublic,
  invalidatePublicCache,
  isAllowedPublicCacheKey,
  setCachedPublic,
} from './publicCache';

test('isAllowedPublicCacheKey blocks private/PII prefixes and allows public catalog keys', () => {
  assert.equal(isAllowedPublicCacheKey('published_apps_v1'), true);
  assert.equal(isAllowedPublicCacheKey('platform_settings'), true);
  assert.equal(isAllowedPublicCacheKey('promo_packages'), true);
  assert.equal(isAllowedPublicCacheKey('app_reviews_app1'), true);
  assert.equal(isAllowedPublicCacheKey('app_versions_app1'), true);
  assert.equal(isAllowedPublicCacheKey('public_dev_u1'), true);
  assert.equal(isAllowedPublicCacheKey('dev_private_u1'), false);
  assert.equal(isAllowedPublicCacheKey('users_profile'), false);
  assert.equal(isAllowedPublicCacheKey('wishlists_123'), false);
  assert.equal(isAllowedPublicCacheKey('payments_admin'), false);
  assert.equal(isAllowedPublicCacheKey('audit_logs'), false);
  assert.equal(isAllowedPublicCacheKey('downloadLogs_u1'), false);
});

test('setCachedPublic rejects private keys and expires public entries accurately', () => {
  assert.throws(() => setCachedPublic('users_abc', { email: 'x' }, 10_000));
  const now = 1_000_000;
  setCachedPublic('test_pub_apps', [{ id: 'a1' }], 5_000, now);
  assert.deepEqual(getCachedPublic('test_pub_apps', now + 2_000), [{ id: 'a1' }]);
  assert.equal(getCachedPublic('test_pub_apps', now + 6_000), null);
});

test('invalidatePublicCache clears matching prefix entries cleanly', () => {
  const now = 2_000_000;
  setCachedPublic('apps_list_1', [1], 30_000, now);
  setCachedPublic('apps_list_2', [2], 30_000, now);
  setCachedPublic('notifications', ['n1'], 30_000, now);
  invalidatePublicCache('apps_list');
  assert.equal(getCachedPublic('apps_list_1', now + 100), null);
  assert.equal(getCachedPublic('apps_list_2', now + 100), null);
  assert.deepEqual(getCachedPublic('notifications', now + 100), ['n1']);
});
