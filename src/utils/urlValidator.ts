import { DEFAULT_BLOCKED_DOMAINS } from '../config/security';

export interface UrlValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  hostDomain?: string;
}

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;
const PACKAGE_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
const SHA256_REGEX = /^[a-fA-F0-9]{64}$/;

/**
 * Validates external download and website URLs.
 * Enforces HTTPS, rejects credentials, raw IPs, local hosts, and blocked URL shorteners.
 */
export function validateExternalUrl(
  rawUrl: string,
  extraBlockedDomains: readonly string[] = [],
): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL is required.' };
  }
  if (trimmed.length > 1024) {
    return { valid: false, error: 'URL must be under 1,024 characters.' };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'URL cannot contain spaces.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid full URL starting with https://.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only secure HTTPS URLs (https://) are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs with embedded credentials are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.') || host === 'localhost' || host.endsWith('.local')) {
    return { valid: false, error: 'Enter a valid public domain name.' };
  }

  if (IPV4_REGEX.test(host) || host.startsWith('[')) {
    return { valid: false, error: 'Raw IP addresses are not permitted as download sources.' };
  }

  const blockedSet = new Set(
    [...DEFAULT_BLOCKED_DOMAINS, ...extraBlockedDomains].map((d) => d.trim().toLowerCase()),
  );

  for (const blocked of blockedSet) {
    if (blocked && (host === blocked || host.endsWith(`.${blocked}`))) {
      return {
        valid: false,
        error: `Shortened or blocked domain "${host}" is not allowed. Use the direct official source URL.`,
      };
    }
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostDomain: host,
  };
}

export function validatePackageName(raw: string): { valid: boolean; error?: string } {
  const value = raw.trim();
  if (!value) {
    return { valid: false, error: 'Android package name is required.' };
  }
  if (!PACKAGE_NAME_REGEX.test(value)) {
    return {
      valid: false,
      error: 'Use reverse-domain format like com.studio.appname (letters, numbers, underscores).',
    };
  }
  return { valid: true };
}

export function validateSha256(raw: string): { valid: boolean; error?: string } {
  const value = raw.trim();
  if (!value) return { valid: true };
  if (!SHA256_REGEX.test(value)) {
    return { valid: false, error: 'SHA-256 must be exactly 64 hexadecimal characters.' };
  }
  return { valid: true };
}

export function validateImageUrl(
  rawUrl: string,
  extraBlockedDomains: readonly string[] = [],
  label = 'Image URL',
): UrlValidationResult {
  const base = validateExternalUrl(rawUrl, extraBlockedDomains);
  if (!base.valid || !base.normalizedUrl) {
    return base.valid
      ? base
      : { valid: false, error: `${label}: ${base.error}` };
  }

  let pathname = '';
  try {
    pathname = new URL(base.normalizedUrl).pathname.toLowerCase();
  } catch {
    return { valid: false, error: `${label}: Invalid URL format.` };
  }

  const forbiddenExtensions = [
    '.apk',
    '.xapk',
    '.apks',
    '.exe',
    '.msi',
    '.zip',
    '.rar',
    '.7z',
    '.tar',
    '.gz',
    '.bat',
    '.sh',
    '.html',
    '.htm',
    '.php',
    '.js',
  ];
  if (forbiddenExtensions.some((ext) => pathname.endsWith(ext))) {
    return {
      valid: false,
      error: `${label}: URL points to an unsupported or executable file type instead of an image.`,
    };
  }

  return base;
}

export function extractDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'external source';
  }
}

/**
 * Sanitizes a dynamic external URL before rendering into <a href>.
 * Strictly enforces https:// and rejects executable schemes (javascript:, data:, vbscript:, http:).
 */
export function toSafeHref(rawUrl?: string | null): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1024 || /\s/.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    if (parsed.username || parsed.password) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Ensures notification or UI navigation paths are single-slash relative routes, preventing open redirects.
 */
export function toSafeInternalPath(rawPath?: string | null): string | undefined {
  if (!rawPath || typeof rawPath !== 'string') return undefined;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.length > 200) return undefined;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return undefined;
  }
  return trimmed;
}

