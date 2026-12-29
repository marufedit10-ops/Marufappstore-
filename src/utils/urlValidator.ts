import { DEFAULT_BLOCKED_DOMAINS } from '../config/security';

export interface UrlValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  hostDomain?: string;
}

export type DownloadRiskLevel = 'low' | 'medium' | 'high';

export interface DownloadLinkPolicyResult extends UrlValidationResult {
  riskLevel: DownloadRiskLevel;
  trustedByAllowlist: boolean;
  warnings: string[];
  suspiciousRedirectDetected: boolean;
  punycodeDetected: boolean;
}

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;
const DECIMAL_OR_HEX_IP_REGEX = /^(0x[0-9a-f]+|\d+)$/i;
const OCTAL_IP_REGEX = /^0[0-7]*(\.0?[0-7]+){1,3}$/;
const PACKAGE_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/;
const SHA256_REGEX = /^[a-fA-F0-9]{64}$/;
const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;
export const MAX_HTTPS_URL_LENGTH = 2048;

const DANGEROUS_DOWNLOAD_EXTENSIONS = [
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.vbe',
  '.sh',
  '.bash',
  '.js',
  '.jse',
  '.wsf',
  '.hta',
  '.scr',
  '.pif',
  '.reg',
  '.jar',
  '.php',
  '.html',
  '.htm',
];

const REDIRECT_PARAM_KEYS = new Set([
  'url',
  'redirect',
  'redirect_uri',
  'redirect_url',
  'redir',
  'goto',
  'next',
  'target',
  'dest',
  'destination',
  'return',
  'return_url',
  'continue',
  'link',
  'forward',
]);

function matchesDomainList(host: string, domains: readonly string[]): boolean {
  const normalizedHost = host.trim().toLowerCase();
  for (const raw of domains) {
    const d = raw.trim().toLowerCase().replace(/^\*\./, '');
    if (d && (normalizedHost === d || normalizedHost.endsWith(`.${d}`))) {
      return true;
    }
  }
  return false;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Inspects query parameters for suspicious open-redirect patterns or nested unsafe schemes.
 */
export function checkSuspiciousRedirectUrl(parsed: URL): string | null {
  for (const [rawKey, rawVal] of parsed.searchParams.entries()) {
    const key = rawKey.trim().toLowerCase();
    const decodedOnce = safeDecode(rawVal).trim();
    const decodedTwice = safeDecode(decodedOnce).trim();
    const candidates = [decodedOnce, decodedTwice];

    for (const candidate of candidates) {
      const lower = candidate.toLowerCase();
      if (
        lower.startsWith('javascript:') ||
        lower.startsWith('data:') ||
        lower.startsWith('vbscript:') ||
        lower.startsWith('file:') ||
        lower.startsWith('intent:') ||
        lower.startsWith('market:')
      ) {
        return `Suspicious nested URI scheme detected in query parameter "${rawKey}".`;
      }
      if (REDIRECT_PARAM_KEYS.has(key)) {
        if (lower.startsWith('http://')) {
          return `Insecure HTTP redirect target detected in parameter "${rawKey}".`;
        }
        if (lower.startsWith('https://') || lower.startsWith('//')) {
          try {
            const nested = new URL(lower.startsWith('//') ? `https:${lower}` : lower);
            const nestedHost = nested.hostname.toLowerCase();
            if (nestedHost && nestedHost !== parsed.hostname.toLowerCase()) {
              return `External redirect parameter "${rawKey}" forwards to a different host (${nestedHost}).`;
            }
          } catch {
            return `Malformed redirect target detected in parameter "${rawKey}".`;
          }
        }
      }
    }
  }
  return null;
}

/**
 * Validates external download and website URLs.
 * Enforces HTTPS, default port, rejects credentials, raw/encoded IPs, local hosts,
 * dangerous executable extensions, and blocked URL shorteners.
 */
export function validateExternalUrl(
  rawUrl: string,
  extraBlockedDomains: readonly string[] = [],
): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL is required.' };
  }
  if (trimmed.length < 12) {
    return { valid: false, error: 'Enter a valid full URL starting with https:// (at least 12 characters).' };
  }
  if (trimmed.length > MAX_HTTPS_URL_LENGTH) {
    return { valid: false, error: `URL must be under ${MAX_HTTPS_URL_LENGTH.toLocaleString('en-US')} characters.` };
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

  if (parsed.port && parsed.port !== '443') {
    return { valid: false, error: 'Non-standard network ports are not allowed on external URLs.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.') || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return { valid: false, error: 'Enter a valid public domain name.' };
  }

  if (
    IPV4_REGEX.test(host) ||
    host.startsWith('[') ||
    DECIMAL_OR_HEX_IP_REGEX.test(host) ||
    OCTAL_IP_REGEX.test(host)
  ) {
    return { valid: false, error: 'Raw or encoded IP addresses are not permitted as download sources.' };
  }

  if (
    matchesDomainList(host, DEFAULT_BLOCKED_DOMAINS) ||
    matchesDomainList(host, extraBlockedDomains)
  ) {
    return {
      valid: false,
      error: `Shortened or blocked domain "${host}" is not allowed. Use the direct official source URL.`,
    };
  }

  const lowerPath = parsed.pathname.toLowerCase();
  const matchedDangerousExt = DANGEROUS_DOWNLOAD_EXTENSIONS.find((ext) => lowerPath.endsWith(ext));
  if (matchedDangerousExt) {
    return {
      valid: false,
      error: `Links pointing directly to "${matchedDangerousExt}" executable or script files are blocked.`,
    };
  }

  const normalizedUrl = parsed.toString();
  if (normalizedUrl.length > MAX_HTTPS_URL_LENGTH) {
    return {
      valid: false,
      error: `URL exceeds ${MAX_HTTPS_URL_LENGTH.toLocaleString('en-US')} characters after encoding.`,
    };
  }

  return {
    valid: true,
    normalizedUrl,
    hostDomain: host,
  };
}

/**
 * Evaluates an external APK download link against blocklists, optional Admin allowlist,
 * redirect-parameter heuristics, and punycode/IDN homograph checks.
 * Never claims an APK is malware-free.
 */
export function evaluateDownloadLinkPolicy(
  rawUrl: string,
  extraBlockedDomains: readonly string[] = [],
  allowedDomains: readonly string[] = [],
  enforceAllowlist = false,
): DownloadLinkPolicyResult {
  const base = validateExternalUrl(rawUrl, extraBlockedDomains);
  if (!base.valid || !base.normalizedUrl || !base.hostDomain) {
    return {
      ...base,
      riskLevel: 'high',
      trustedByAllowlist: false,
      warnings: base.error ? [base.error] : ['URL failed security validation.'],
      suspiciousRedirectDetected: false,
      punycodeDetected: false,
    };
  }

  const parsed = new URL(base.normalizedUrl);
  const warnings: string[] = [];
  let suspiciousRedirectDetected = false;
  let punycodeDetected = false;
  let riskLevel: DownloadRiskLevel = 'low';

  const redirectWarning = checkSuspiciousRedirectUrl(parsed);
  if (redirectWarning) {
    suspiciousRedirectDetected = true;
    warnings.push(redirectWarning);
    riskLevel = 'high';
  }

  if (base.hostDomain.includes('xn--')) {
    punycodeDetected = true;
    warnings.push('Internationalized (punycode) domain detected. Double-check the publisher hostname.');
    if (riskLevel === 'low') riskLevel = 'medium';
  }

  const cleanAllowlist = allowedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean);
  const trustedByAllowlist = cleanAllowlist.length > 0 && matchesDomainList(base.hostDomain, cleanAllowlist);

  if (cleanAllowlist.length > 0 && !trustedByAllowlist) {
    if (enforceAllowlist) {
      return {
        valid: false,
        error: `Domain "${base.hostDomain}" is not on the Admin-approved download domain allowlist.`,
        normalizedUrl: base.normalizedUrl,
        hostDomain: base.hostDomain,
        riskLevel: 'high',
        trustedByAllowlist: false,
        warnings: [
          ...warnings,
          `Domain "${base.hostDomain}" is outside the enforced Admin allowlist.`,
        ],
        suspiciousRedirectDetected,
        punycodeDetected,
      };
    }
    warnings.push(
      `External host "${base.hostDomain}" is not on the Admin-verified domain list. Verify the publisher before installing.`,
    );
    if (riskLevel === 'low') riskLevel = 'medium';
  }

  if (cleanAllowlist.length === 0 && riskLevel === 'low') {
    warnings.push(
      'External links are checked for HTTPS format and policy rules only. Files are not malware-scanned by this store.',
    );
  }

  return {
    valid: true,
    normalizedUrl: base.normalizedUrl,
    hostDomain: base.hostDomain,
    riskLevel,
    trustedByAllowlist,
    warnings,
    suspiciousRedirectDetected,
    punycodeDetected,
  };
}

export type DownloadProviderId =
  | 'github'
  | 'mediafire'
  | 'telegram'
  | 'google_drive'
  | 'dropbox'
  | 'mega'
  | 'sourceforge'
  | 'direct_apk'
  | 'external_https';

export interface DetectedDownloadHost {
  providerId: DownloadProviderId;
  hostDomain: string;
  sourceType: 'official_site' | 'github_release' | 'authorized_mirror' | 'other_authorized';
  sourceLabel: string;
  defaultAuthorizationNote: string;
}

export interface UniversalDownloadValidationResult extends DownloadLinkPolicyResult {
  detected?: DetectedDownloadHost;
}

/**
 * Classifies an HTTPS download URL into a schema-compatible sourceType/label without
 * forcing developers to choose providers manually or displaying promotional badges to users.
 */
export function detectDownloadHost(rawUrl: string): DetectedDownloadHost | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase().slice(0, 200);
    const cleanDomain = host.replace(/^www\./, '').slice(0, 120);
    const lowerPath = parsed.pathname.toLowerCase();

    if (cleanDomain === 'github.com' || cleanDomain.endsWith('.github.com') || cleanDomain === 'objects.githubusercontent.com') {
      return {
        providerId: 'github',
        hostDomain: host,
        sourceType: 'github_release',
        sourceLabel: 'GitHub',
        defaultAuthorizationNote: 'Direct HTTPS release link provided by the app publisher.',
      };
    }
    if (cleanDomain === 'mediafire.com' || cleanDomain.endsWith('.mediafire.com')) {
      return {
        providerId: 'mediafire',
        hostDomain: host,
        sourceType: 'authorized_mirror',
        sourceLabel: 'External File Host',
        defaultAuthorizationNote: 'Direct HTTPS download link provided by the app publisher.',
      };
    }
    if (cleanDomain === 't.me' || cleanDomain === 'telegram.me' || cleanDomain.endsWith('.telegram.org')) {
      return {
        providerId: 'telegram',
        hostDomain: host,
        sourceType: 'other_authorized',
        sourceLabel: 'External Channel',
        defaultAuthorizationNote: 'Direct HTTPS distribution link provided by the app publisher.',
      };
    }
    if (cleanDomain === 'drive.google.com' || cleanDomain === 'drive.usercontent.google.com') {
      return {
        providerId: 'google_drive',
        hostDomain: host,
        sourceType: 'authorized_mirror',
        sourceLabel: 'Cloud Drive',
        defaultAuthorizationNote: 'Direct HTTPS download link provided by the app publisher.',
      };
    }
    if (cleanDomain === 'dropbox.com' || cleanDomain.endsWith('.dropbox.com') || cleanDomain === 'dl.dropboxusercontent.com') {
      return {
        providerId: 'dropbox',
        hostDomain: host,
        sourceType: 'authorized_mirror',
        sourceLabel: 'Cloud Storage',
        defaultAuthorizationNote: 'Direct HTTPS download link provided by the app publisher.',
      };
    }
    if (cleanDomain === 'mega.nz' || cleanDomain.endsWith('.mega.nz')) {
      return {
        providerId: 'mega',
        hostDomain: host,
        sourceType: 'authorized_mirror',
        sourceLabel: 'Cloud Storage',
        defaultAuthorizationNote: 'Direct HTTPS download link provided by the app publisher.',
      };
    }
    if (cleanDomain === 'sourceforge.net' || cleanDomain.endsWith('.sourceforge.net')) {
      return {
        providerId: 'sourceforge',
        hostDomain: host,
        sourceType: 'authorized_mirror',
        sourceLabel: 'Release Mirror',
        defaultAuthorizationNote: 'Direct HTTPS download link provided by the app publisher.',
      };
    }
    if (lowerPath.endsWith('.apk') || lowerPath.endsWith('.xapk') || lowerPath.endsWith('.apks') || lowerPath.endsWith('.aab')) {
      return {
        providerId: 'direct_apk',
        hostDomain: host,
        sourceType: 'official_site',
        sourceLabel: cleanDomain,
        defaultAuthorizationNote: 'Direct HTTPS package URL provided by the app publisher.',
      };
    }
    return {
      providerId: 'external_https',
      hostDomain: host,
      sourceType: 'official_site',
      sourceLabel: cleanDomain,
      defaultAuthorizationNote: 'Direct HTTPS download link provided by the app publisher.',
    };
  } catch {
    return null;
  }
}

/**
 * Validates any universal HTTPS download URL (MediaFire, Telegram, GitHub, Google Drive,
 * Dropbox, MEGA, direct APK, or official HTTPS publisher URL) while preserving exact query
 * parameters/tokens and blocking dangerous schemes or cross-host open redirects.
 */
export function validateUniversalDownloadUrl(
  rawUrl: string,
  extraBlockedDomains: readonly string[] = [],
  allowedDomains: readonly string[] = [],
  enforceAllowlist = false,
): UniversalDownloadValidationResult {
  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('intent:') ||
    lower.startsWith('blob:')
  ) {
    return {
      valid: false,
      error: 'Unsafe URL scheme blocked. Only direct HTTPS (https://) links are permitted.',
      riskLevel: 'high',
      trustedByAllowlist: false,
      warnings: ['Unsafe URI scheme blocked.'],
      suspiciousRedirectDetected: false,
      punycodeDetected: false,
    };
  }

  const result = evaluateDownloadLinkPolicy(
    trimmed,
    extraBlockedDomains,
    allowedDomains,
    enforceAllowlist,
  );
  if (!result.valid || !result.normalizedUrl) {
    return result;
  }

  // Reject cross-host open-redirect query parameters at submission time so redirect bypasses cannot sneak in
  if (result.suspiciousRedirectDetected) {
    return {
      ...result,
      valid: false,
      error: result.warnings[0] || 'Suspicious redirect query parameter detected in download URL.',
    };
  }

  // Preserve original trimmed URL (normalizing only the scheme prefix to lowercase https://)
  // so exact query tokens/casing remain intact while always satisfying Firestore's ^https:// rule.
  const schemeNormalized = trimmed.replace(/^https:\/\//i, 'https://');
  const detected = detectDownloadHost(result.normalizedUrl) || undefined;
  return {
    ...result,
    normalizedUrl: schemeNormalized,
    detected,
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
    '.aab',
    '.svg',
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
      error: `${label}: URL points to an unsupported or potentially unsafe file type instead of a raster image.`,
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
  if (!trimmed || trimmed.length > MAX_HTTPS_URL_LENGTH || /\s/.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    if (parsed.username || parsed.password) return undefined;
    if (parsed.port && parsed.port !== '443') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Validates an email address before constructing a mailto: href, blocking header injection.
 */
export function toSafeMailto(rawEmail?: string | null): string | undefined {
  if (!rawEmail || typeof rawEmail !== 'string') return undefined;
  const trimmed = rawEmail.trim();
  if (!trimmed || trimmed.length > 160 || !EMAIL_REGEX.test(trimmed)) return undefined;
  if (/[\r\n?&#]/.test(trimmed)) return undefined;
  return `mailto:${trimmed}`;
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
