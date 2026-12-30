import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ScopedMemoryCache,
  areValuesEqual,
  chunkItems,
  computeStoreAuthKey,
  consumeCooldown,
} from './quotaOptimizer';

test('computeStoreAuthKey ignores profile-only edits and changes on role/uid/status shifts', () => {
  assert.equal(computeStoreAuthKey(null), 'guest');

  const base = {
    uid: 'u1',
    role: 'developer' as const,
    developerStatus: 'approved' as const,
    emailVerified: true,
    displayName: 'Alice',
  };
  const sameAuthDiffProfile = {
    ...base,
    displayName: 'Alice Studio',
  };
  assert.equal(computeStoreAuthKey(base), computeStoreAuthKey(sameAuthDiffProfile));

  assert.notEqual(
    computeStoreAuthKey(base),
    computeStoreAuthKey({ ...base, role: 'admin' }),
  );
  assert.notEqual(
    computeStoreAuthKey(base),
    computeStoreAuthKey({ ...base, developerStatus: 'suspended' }),
  );
  assert.notEqual(
    computeStoreAuthKey(base),
    computeStoreAuthKey({ ...base, emailVerified: false }),
  );
});

test('areValuesEqual detects no-op edits regardless of object key order', () => {
  const a = {
    submissionsOpen: true,
    blockedDomains: ['bit.ly', 't.co'],
    featureFlags: { aiAssistant: true, appComparison: false },
  };
  const b = {
    featureFlags: { appComparison: false, aiAssistant: true },
    blockedDomains: ['bit.ly', 't.co'],
    submissionsOpen: true,
  };
  assert.equal(areValuesEqual(a, b), true);
  assert.equal(
    areValuesEqual(a, { ...b, blockedDomains: ['bit.ly'] }),
    false,
  );
});

test('consumeCooldown throttles repeat calls within window and allows after expiry', () => {
  const mem = new Map<string, number>();
  assert.equal(
    consumeCooldown('imp_c1', 60_000, { nowMs: 100_000, memoryMap: mem }),
    true,
  );
  assert.equal(
    consumeCooldown('imp_c1', 60_000, { nowMs: 120_000, memoryMap: mem }),
    false,
  );
  assert.equal(
    consumeCooldown('imp_c1', 60_000, { nowMs: 165_000, memoryMap: mem }),
    true,
  );
});

test('ScopedMemoryCache expires entries by TTL and evicts oldest beyond capacity', () => {
  const cache = new ScopedMemoryCache<string>(4);
  cache.set('k1', 'v1', 5_000, 1_000);
  assert.equal(cache.get('k1', 3_000), 'v1');
  assert.equal(cache.get('k1', 6_500), null);

  cache.set('a', '1', 60_000, 10_000);
  cache.set('b', '2', 60_000, 10_000);
  cache.set('c', '3', 60_000, 10_000);
  cache.set('d', '4', 60_000, 10_000);
  cache.set('e', '5', 60_000, 10_000);
  assert.equal(cache.get('a', 10_500), null);
  assert.equal(cache.get('e', 10_500), '5');

  cache.invalidate('b');
  assert.equal(cache.get('b', 10_500), null);
});

test('chunkItems splits large write arrays within Firestore writeBatch limits', () => {
  const items = Array.from({ length: 850 }, (_, i) => i);
  const chunks = chunkItems(items, 400);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 400);
  assert.equal(chunks[1].length, 400);
  assert.equal(chunks[2].length, 50);
});
