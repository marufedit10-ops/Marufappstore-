export const DEFAULT_BLOCKED_DOMAINS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'shorturl.at',
  'cutt.ly',
  'is.gd',
  'rb.gy',
  'ow.ly',
] as const;

export const ALLOWED_SOURCE_TYPES = [
  { value: 'official_site', label: 'Official Developer Website' },
  { value: 'github_release', label: 'GitHub Releases' },
  { value: 'authorized_mirror', label: 'Authorized Distribution Mirror' },
  { value: 'other_authorized', label: 'Other Authorized Source' },
] as const;

export const REPORT_TYPES = [
  { value: 'broken_link', label: 'Broken or Expired Link' },
  { value: 'unauthorized_link', label: 'Unauthorized Distribution Source' },
  { value: 'malware_suspicion', label: 'Suspicious or Unsafe File' },
  { value: 'fake_app', label: 'Impersonation or Fake App' },
  { value: 'copyright_dmca', label: 'Copyright / DMCA Takedown' },
  { value: 'other', label: 'Other Issue' },
] as const;

export const FIELD_LIMITS = {
  appNameMin: 2,
  appNameMax: 64,
  shortDescMax: 120,
  fullDescMax: 2400,
  commentMax: 600,
  reportDetailsMin: 8,
  reportDetailsMax: 1000,
  maxScreenshots: 6,
} as const;
