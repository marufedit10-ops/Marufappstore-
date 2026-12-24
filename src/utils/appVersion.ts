export interface AppVersionSources {
  buildVersion?: string | null;
  bridgeVersion?: string | null;
  globalVersion?: string | null;
  metaVersion?: string | null;
  userAgent?: string | null;
}

const SEMVER_LIKE = /^[vV]?(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z.-]+)?)$/;
const UA_VERSION_RE = /MarufAppStore\/(\d+(?:\.\d+){1,3}(?:-[0-9A-Za-z.-]+)?)/i;
const PLACEHOLDER_EMAIL_DOMAINS = ['.example', '.local', '.invalid', '.test'];

export function normalizeVersion(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim();
  const match = cleaned.match(SEMVER_LIKE);
  return match ? match[1] : null;
}

export function resolveInstalledAppVersion(sources: AppVersionSources): string {
  const fromBridge = normalizeVersion(sources.bridgeVersion);
  if (fromBridge) return fromBridge;

  const fromGlobal = normalizeVersion(sources.globalVersion);
  if (fromGlobal) return fromGlobal;

  const fromMeta = normalizeVersion(sources.metaVersion);
  if (fromMeta) return fromMeta;

  if (sources.userAgent && typeof sources.userAgent === 'string') {
    const uaMatch = sources.userAgent.match(UA_VERSION_RE);
    if (uaMatch?.[1]) return uaMatch[1];
  }

  return normalizeVersion(sources.buildVersion) || '0.0.0';
}

export function getInstalledAppVersion(): string {
  const buildVersion = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : null;
  if (typeof window === 'undefined') {
    return resolveInstalledAppVersion({ buildVersion });
  }

  const win = window as Window & {
    AndroidBridge?: { getAppVersion?: () => unknown };
    Android?: { getAppVersion?: () => unknown };
    MARUF_APP_VERSION?: unknown;
  };

  let bridgeVersion: string | null = null;
  try {
    const rawBridge =
      win.AndroidBridge?.getAppVersion?.() ?? win.Android?.getAppVersion?.();
    if (typeof rawBridge === 'string') bridgeVersion = rawBridge;
  } catch {
    bridgeVersion = null;
  }

  const globalVersion =
    typeof win.MARUF_APP_VERSION === 'string' ? win.MARUF_APP_VERSION : null;

  const metaEl = document.querySelector('meta[name="app-version"]');
  const metaVersion = metaEl?.getAttribute('content') || null;

  return resolveInstalledAppVersion({
    buildVersion,
    bridgeVersion,
    globalVersion,
    metaVersion,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
  });
}

export function getConfiguredSupportEmail(candidate?: string | null): string | null {
  if (!candidate || typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed || !trimmed.includes('@') || /\s/.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();
  if (lower.endsWith('@example.com') || lower.endsWith('@example.org')) return null;
  if (PLACEHOLDER_EMAIL_DOMAINS.some((suffix) => lower.endsWith(suffix))) return null;
  return trimmed;
}
