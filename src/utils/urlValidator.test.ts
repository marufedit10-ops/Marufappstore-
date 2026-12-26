import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDownloadLinkPolicy,
  toSafeHref,
  toSafeInternalPath,
  toSafeMailto,
  validateExternalUrl,
  validateImageUrl,
} from './urlValidator';
import {
  classifyAuditAction,
  createActionRateLimiter,
  escapeCsvCell,
  formatAuditLogsCsv,
  mapAuthErrorMessage,
  sanitizeAuditMetadata,
  validateStrongPassword,
} from './securityAudit';

describe('urlValidator security checks', () => {
  it('accepts valid HTTPS release URLs', () => {
    const res = validateExternalUrl('https://github.com/org/repo/releases/latest/app.apk');
    assert.equal(res.valid, true);
    assert.equal(res.hostDomain, 'github.com');
  });

  it('blocks HTTP, credentials, raw IPs, encoded IPs, and non-standard ports', () => {
    assert.equal(validateExternalUrl('http://example.com/app.apk').valid, false);
    assert.equal(validateExternalUrl('https://user:pass@example.com/app.apk').valid, false);
    assert.equal(validateExternalUrl('https://127.0.0.1/app.apk').valid, false);
    assert.equal(validateExternalUrl('https://0x7f000001/app.apk').valid, false);
    assert.equal(validateExternalUrl('https://example.com:8443/app.apk').valid, false);
    assert.equal(validateExternalUrl('https://bit.ly/abcd').valid, false);
  });

  it('blocks executable/script download extensions while allowing .apk', () => {
    assert.equal(validateExternalUrl('https://example.com/release/app.apk').valid, true);
    assert.equal(validateExternalUrl('https://example.com/release/setup.exe').valid, false);
    assert.equal(validateExternalUrl('https://example.com/release/dropper.sh').valid, false);
    assert.equal(validateExternalUrl('https://example.com/release/page.html').valid, false);
  });

  it('blocks SVG and APK files for image URLs', () => {
    assert.equal(validateImageUrl('https://cdn.example.com/icon.png').valid, true);
    assert.equal(validateImageUrl('https://cdn.example.com/icon.svg').valid, false);
    assert.equal(validateImageUrl('https://cdn.example.com/app.apk').valid, false);
  });

  it('detects suspicious open-redirect parameters and punycode hosts', () => {
    const redir = evaluateDownloadLinkPolicy(
      'https://safe.example.com/get?redirect=https://evil.example.org/payload.apk',
    );
    assert.equal(redir.suspiciousRedirectDetected, true);
    assert.equal(redir.riskLevel, 'high');

    const nestedJs = evaluateDownloadLinkPolicy(
      'https://safe.example.com/get?url=javascript%3Aalert(1)',
    );
    assert.equal(nestedJs.suspiciousRedirectDetected, true);
    assert.equal(nestedJs.riskLevel, 'high');

    const puny = evaluateDownloadLinkPolicy('https://xn--pypal-4ve.com/app.apk');
    assert.equal(puny.punycodeDetected, true);
    assert.equal(puny.riskLevel, 'medium');
  });

  it('enforces admin-managed allowlist policy when enabled', () => {
    const warnOnly = evaluateDownloadLinkPolicy(
      'https://unlisted.example.com/app.apk',
      [],
      ['github.com'],
      false,
    );
    assert.equal(warnOnly.valid, true);
    assert.equal(warnOnly.trustedByAllowlist, false);
    assert.equal(warnOnly.riskLevel, 'medium');

    const enforced = evaluateDownloadLinkPolicy(
      'https://unlisted.example.com/app.apk',
      [],
      ['github.com'],
      true,
    );
    assert.equal(enforced.valid, false);
    assert.equal(enforced.riskLevel, 'high');

    const allowed = evaluateDownloadLinkPolicy(
      'https://objects.github.com/app.apk',
      [],
      ['github.com'],
      true,
    );
    assert.equal(allowed.valid, true);
    assert.equal(allowed.trustedByAllowlist, true);
    assert.equal(allowed.riskLevel, 'low');
  });

  it('sanitizes dynamic href, mailto, and internal paths', () => {
    assert.equal(toSafeHref('javascript:alert(1)'), undefined);
    assert.equal(toSafeHref('http://example.com'), undefined);
    assert.equal(toSafeHref('https://maruf.example.com/'), 'https://maruf.example.com/');
    assert.equal(toSafeMailto('support@maruf.example.com'), 'mailto:support@maruf.example.com');
    assert.equal(toSafeMailto('bad@evil.com?bcc=victim@x.com'), undefined);
    assert.equal(toSafeInternalPath('//evil.com'), undefined);
    assert.equal(toSafeInternalPath('/apps/demo'), '/apps/demo');
  });
});

describe('securityAudit helpers', () => {
  it('enforces strong password rules', () => {
    assert.equal(validateStrongPassword('123456').valid, false);
    assert.equal(validateStrongPassword('abcdefgh').valid, false);
    assert.equal(validateStrongPassword('Pass1234').valid, true);
    assert.equal(validateStrongPassword('Str0ng!Passphrase').score, 4);
  });

  it('strips sensitive keys from audit metadata', () => {
    const clean = sanitizeAuditMetadata({
      oldDomain: 'a.example.com',
      newDomain: 'b.example.com',
      password: 'should-never-be-saved',
      apiToken: 'secret',
      count: 2,
      ok: true,
    });
    assert.deepEqual(clean, {
      oldDomain: 'a.example.com',
      newDomain: 'b.example.com',
      count: 2,
      ok: true,
    });
  });

  it('throttles repeated actions with sliding-window rate limiter', () => {
    const limiter = createActionRateLimiter(3, 10_000);
    assert.equal(limiter.record('admin@test.com', 0).allowed, true);
    assert.equal(limiter.record('admin@test.com', 1000).allowed, true);
    assert.equal(limiter.record('admin@test.com', 2000).allowed, true);
    const blocked = limiter.record('admin@test.com', 3000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfterSec, 7);
    assert.equal(limiter.check('admin@test.com', 10_500).allowed, true);
    limiter.reset('admin@test.com');
    assert.equal(limiter.check('admin@test.com', 10_500).allowed, true);
  });

  it('prevents CSV formula injection in exported audit logs', () => {
    assert.equal(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
    const csv = formatAuditLogsCsv([
      {
        id: 'aud-1',
        actorId: 'u1',
        actorName: '+Admin',
        action: 'app.download_url_changed',
        targetType: 'app',
        targetId: 'app-1',
        summary: 'Changed download host',
        result: 'warning',
        metadata: { oldHost: 'old.example.com' },
        createdAt: '2026-12-26T00:00:00.000Z',
      },
    ]);
    assert.ok(csv.includes('"\'+Admin"'));
    assert.equal(classifyAuditAction('app.download_url_changed'), 'app');
    assert.equal(classifyAuditAction('auth.admin_signin'), 'auth');
    assert.equal(classifyAuditAction('payment.verified'), 'payment');
  });

  it('maps raw Firebase Auth errors to safe user-facing text without leaking account existence', () => {
    const err = Object.assign(new Error('Firebase: Error (auth/user-not-found).'), {
      code: 'auth/user-not-found',
    });
    assert.equal(mapAuthErrorMessage(err), 'Invalid email or password.');
  });
});
