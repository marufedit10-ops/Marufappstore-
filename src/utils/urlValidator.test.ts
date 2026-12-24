import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateExternalUrl,
  validateImageUrl,
  validatePackageName,
  validateSha256,
} from './urlValidator';

test('accepts valid direct HTTPS release URLs', () => {
  const res = validateExternalUrl('https://github.com/example/app/releases/tag/v1.0.0');
  assert.equal(res.valid, true);
  assert.equal(res.hostDomain, 'github.com');
});

test('rejects insecure HTTP, javascript, data, and credential URLs', () => {
  assert.equal(validateExternalUrl('http://example.com/app.apk').valid, false);
  assert.equal(validateExternalUrl('javascript:alert(1)').valid, false);
  assert.equal(validateExternalUrl('data:text/html,hi').valid, false);
  assert.equal(validateExternalUrl('https://user:pass@example.com/app.apk').valid, false);
});

test('rejects raw IP addresses, localhost, and blocked URL shorteners', () => {
  assert.equal(validateExternalUrl('https://127.0.0.1/app.apk').valid, false);
  assert.equal(validateExternalUrl('https://localhost/app.apk').valid, false);
  assert.equal(validateExternalUrl('https://bit.ly/3abcXYZ').valid, false);
  assert.equal(validateExternalUrl('https://custom-bad.example/file', ['custom-bad.example']).valid, false);
});

test('validates Android package names', () => {
  assert.equal(validatePackageName('com.kurooptics.camera').valid, true);
  assert.equal(validatePackageName('org.maruf.app_v2').valid, true);
  assert.equal(validatePackageName('invalidpackage').valid, false);
  assert.equal(validatePackageName('123.bad.name').valid, false);
});

test('validates optional SHA-256 hex checksums', () => {
  assert.equal(validateSha256('').valid, true);
  assert.equal(
    validateSha256('4a7f9c12e8b301d55a6e42f9b108c7d231e45f6098ab72cd4ef19a03b5c6d8e1').valid,
    true,
  );
  assert.equal(validateSha256('too-short').valid, false);
  assert.equal(validateSha256('z'.repeat(64)).valid, false);
});

test('validates HTTPS image URLs and rejects binary/html file links', () => {
  assert.equal(validateImageUrl('https://cdn.example.com/assets/logo.webp').valid, true);
  assert.equal(validateImageUrl('https://images.unsplash.com/photo-12345?auto=format&w=800').valid, true);
  assert.equal(validateImageUrl('http://cdn.example.com/logo.png').valid, false);
  assert.equal(validateImageUrl('https://cdn.example.com/release/app-v1.apk').valid, false);
  assert.equal(validateImageUrl('https://cdn.example.com/setup.exe').valid, false);
  assert.equal(validateImageUrl('https://cdn.example.com/landing.html').valid, false);
});

import { toSafeHref, toSafeInternalPath } from './urlValidator';

test('toSafeHref accepts strict https URLs and blocks dangerous schemes', () => {
  assert.equal(toSafeHref('https://studio.example/release.apk'), 'https://studio.example/release.apk');
  assert.equal(toSafeHref('javascript:alert(1)'), undefined);
  assert.equal(toSafeHref('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(toSafeHref('http://insecure.example/page'), undefined);
  assert.equal(toSafeHref('https://user:pass@example.com/secret'), undefined);
});

test('toSafeInternalPath blocks external schemes and protocol-relative open redirects', () => {
  assert.equal(toSafeInternalPath('/policy'), '/policy');
  assert.equal(toSafeInternalPath('//evil.example/phish'), undefined);
  assert.equal(toSafeInternalPath('https://evil.example'), undefined);
  assert.equal(toSafeInternalPath('javascript:alert(1)'), undefined);
});

