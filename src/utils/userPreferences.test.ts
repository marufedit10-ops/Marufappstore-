import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_USER_PREFERENCES,
  appendRecentSearch,
  appendRecentlyViewed,
  filterVisibleNotifications,
  sanitizePreferences,
  togglePreferredCategory,
} from './userPreferences';
import type { PlatformNotification } from '../types/moderation';

test('sanitizePreferences falls back cleanly on invalid payloads', () => {
  const result = sanitizePreferences(
    {
      defaultSort: 'invalid-sort',
      preferredCategories: ['Action', 'action', '', 42, 'Tools'],
      personalizedRecommendations: false,
      appUpdateNotifications: 'yes',
    },
    { defaultSort: 'rating' },
  );
  assert.equal(result.defaultSort, 'rating');
  assert.deepEqual(result.preferredCategories, ['action', 'tools']);
  assert.equal(result.personalizedRecommendations, false);
  assert.equal(result.appUpdateNotifications, true);
});

test('togglePreferredCategory adds and removes normalized slugs without duplicates', () => {
  const added = togglePreferredCategory([], 'Tools');
  assert.deepEqual(added, ['tools']);
  const addedSecond = togglePreferredCategory(added, 'action');
  assert.deepEqual(addedSecond, ['tools', 'action']);
  const removed = togglePreferredCategory(addedSecond, 'TOOLS');
  assert.deepEqual(removed, ['action']);
});

test('appendRecentlyViewed respects privacy opt-out and deduplicates by appId', () => {
  const first = {
    appId: 'a1',
    slug: 'app-1',
    name: 'App 1',
    developerName: 'Dev',
    categorySlug: 'tools',
    iconGlyph: 'box',
    viewedAt: '2026-12-24T00:00:00Z',
  };
  const second = { ...first, appId: 'a2', slug: 'app-2', name: 'App 2' };

  assert.deepEqual(appendRecentlyViewed([first], second, false), [first]);
  const updated = appendRecentlyViewed([first, second], { ...first, name: 'App 1 New' }, true);
  assert.equal(updated.length, 2);
  assert.equal(updated[0].appId, 'a1');
  assert.equal(updated[0].name, 'App 1 New');
});

test('appendRecentSearch respects consent toggle and minimum term length', () => {
  assert.deepEqual(appendRecentSearch(['tools'], 'music', false), ['tools']);
  assert.deepEqual(appendRecentSearch(['tools'], 'a', true), ['tools']);
  assert.deepEqual(appendRecentSearch(['tools', 'games'], 'Tools', true), ['Tools', 'games']);
});

test('filterVisibleNotifications respects global and release update toggles', () => {
  const notifs: PlatformNotification[] = [
    { id: '1', title: 'Update', body: 'New v2', category: 'release', createdAt: '2026-12-24T00:00:00Z' },
    { id: '2', title: 'Notice', body: 'Security', category: 'security', createdAt: '2026-12-24T00:00:00Z' },
  ];

  assert.equal(filterVisibleNotifications(notifs, DEFAULT_USER_PREFERENCES).length, 2);
  assert.equal(
    filterVisibleNotifications(notifs, { notificationsEnabled: false, appUpdateNotifications: true })
      .length,
    0,
  );
  const noUpdates = filterVisibleNotifications(notifs, {
    notificationsEnabled: true,
    appUpdateNotifications: false,
  });
  assert.equal(noUpdates.length, 1);
  assert.equal(noUpdates[0].id, '2');
});
