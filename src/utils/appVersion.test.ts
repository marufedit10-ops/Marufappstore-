import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getConfiguredSupportEmail,
  normalizeVersion,
  resolveInstalledAppVersion,
} from './appVersion';

test('normalizeVersion strips leading v and rejects invalid strings', () => {
  assert.equal(normalizeVersion('v1.2.3'), '1.2.3');
  assert.equal(normalizeVersion('2.4'), '2.4');
  assert.equal(normalizeVersion('1.0.0-beta.1'), '1.0.0-beta.1');
  assert.equal(normalizeVersion('invalid'), null);
  assert.equal(normalizeVersion(''), null);
});

test('resolveInstalledAppVersion prioritizes native bridge, global, meta, UA, then build', () => {
  assert.equal(
    resolveInstalledAppVersion({
      bridgeVersion: 'v2.1.0',
      globalVersion: '1.9.0',
      metaVersion: '1.8.0',
      userAgent: 'Mozilla/5.0 MarufAppStore/1.7.0',
      buildVersion: '0.0.0',
    }),
    '2.1.0',
  );
  assert.equal(
    resolveInstalledAppVersion({
      globalVersion: '1.9.0',
      userAgent: 'Mozilla/5.0 MarufAppStore/1.7.0',
      buildVersion: '0.0.0',
    }),
    '1.9.0',
  );
  assert.equal(
    resolveInstalledAppVersion({
      metaVersion: '1.8.2',
      buildVersion: '0.0.0',
    }),
    '1.8.2',
  );
  assert.equal(
    resolveInstalledAppVersion({
      userAgent: 'Mozilla/5.0 Android 14 MarufAppStore/1.4.5 WebView',
      buildVersion: '0.0.0',
    }),
    '1.4.5',
  );
  assert.equal(resolveInstalledAppVersion({ buildVersion: '0.0.0' }), '0.0.0');
});

test('getConfiguredSupportEmail hides empty and placeholder addresses', () => {
  assert.equal(getConfiguredSupportEmail(''), null);
  assert.equal(getConfiguredSupportEmail('security@marufappstore.example'), null);
  assert.equal(getConfiguredSupportEmail('admin@marufappstore.local'), null);
  assert.equal(getConfiguredSupportEmail('support@example.com'), null);
  assert.equal(getConfiguredSupportEmail('not-an-email'), null);
  assert.equal(
    getConfiguredSupportEmail('support@maruftechnology.com'),
    'support@maruftechnology.com',
  );
});
