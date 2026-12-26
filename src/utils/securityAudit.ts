import type { AuditLog } from '../types/moderation';

export const SECURITY_EVENTS_LOCAL_KEY = 'maruf_security_events_v1';
const MAX_LOCAL_SECURITY_EVENTS = 120;

export type AuditResult = 'success' | 'denied' | 'warning';

export type SecurityEventKind =
  | 'auth.signin_success'
  | 'auth.signin_failed'
  | 'auth.admin_signin'
  | 'auth.signout'
  | 'auth.password_reset_requested'
  | 'auth.reauth_success'
  | 'auth.reauth_failed'
  | 'auth.rate_limited'
  | 'access.denied'
  | 'download.link_warning';

export interface LocalSecurityEvent {
  id: string;
  kind: SecurityEventKind;
  actorId: string;
  actorLabel: string;
  result: AuditResult;
  summary: string;
  createdAt: string;
}

export interface PasswordCheckResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  error?: string;
}

export function validateStrongPassword(password: string): PasswordCheckResult {
  if (!password || password.length < 8) {
    return {
      valid: false,
      score: 0,
      label: 'Too weak',
      error: 'Password must be at least 8 characters long.',
    };
  }
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const hasLong = password.length >= 12;

  const points = [hasLower, hasUpper, hasDigit, hasSymbol, hasLong].filter(Boolean).length;
  const score = Math.min(4, Math.max(1, points - (hasLong ? 0 : 0))) as 0 | 1 | 2 | 3 | 4;

  if (!hasDigit || (!hasLower && !hasUpper)) {
    return {
      valid: false,
      score: 1,
      label: 'Weak',
      error: 'Include both letters and at least one number.',
    };
  }

  const label: PasswordCheckResult['label'] =
    score >= 4 ? 'Very strong' : score === 3 ? 'Strong' : 'Fair';

  return { valid: true, score, label };
}

export function sanitizeAuditMetadata(
  raw?: Record<string, string | number | boolean | null | undefined>,
): Record<string, string | number | boolean> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, string | number | boolean> = {};
  const entries = Object.entries(raw).slice(0, 16);
  for (const [rawKey, rawVal] of entries) {
    if (rawVal === undefined || rawVal === null) continue;
    const key = rawKey.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 48);
    if (!key) continue;
    // Never persist secrets, passwords, or tokens in audit metadata
    if (/pass|secret|token|key|credential|cookie/i.test(key)) continue;
    if (typeof rawVal === 'string') {
      out[key] = rawVal.replace(/[\r\n]/g, ' ').slice(0, 180);
    } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      out[key] = rawVal;
    } else if (typeof rawVal === 'boolean') {
      out[key] = rawVal;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export interface ActionRateLimiter {
  check: (key: string, nowMs?: number) => { allowed: boolean; retryAfterSec: number };
  record: (key: string, nowMs?: number) => { allowed: boolean; remaining: number; retryAfterSec: number };
  reset: (key: string) => void;
}

/**
 * Client-side sliding-window guard to discourage accidental bursts and brute-force attempts
 * in the browser UI. Does not replace server-side rate limiting.
 */
export function createActionRateLimiter(
  maxAttempts: number,
  windowMs: number,
): ActionRateLimiter {
  const buckets = new Map<string, number[]>();

  const prune = (key: string, nowMs: number): number[] => {
    const existing = buckets.get(key) || [];
    const active = existing.filter((t) => nowMs - t < windowMs);
    if (active.length > 0) buckets.set(key, active);
    else buckets.delete(key);
    return active;
  };

  return {
    check(key: string, nowMs = Date.now()) {
      const active = prune(key, nowMs);
      if (active.length >= maxAttempts) {
        const oldest = active[0];
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (nowMs - oldest)) / 1000));
        return { allowed: false, retryAfterSec };
      }
      return { allowed: true, retryAfterSec: 0 };
    },
    record(key: string, nowMs = Date.now()) {
      const active = prune(key, nowMs);
      if (active.length >= maxAttempts) {
        const oldest = active[0];
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (nowMs - oldest)) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
      }
      active.push(nowMs);
      buckets.set(key, active);
      return {
        allowed: true,
        remaining: Math.max(0, maxAttempts - active.length),
        retryAfterSec: 0,
      };
    },
    reset(key: string) {
      buckets.delete(key);
    },
  };
}

export function loadLocalSecurityEvents(): LocalSecurityEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SECURITY_EVENTS_LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is LocalSecurityEvent =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as LocalSecurityEvent).id === 'string' &&
          typeof (item as LocalSecurityEvent).kind === 'string' &&
          typeof (item as LocalSecurityEvent).summary === 'string',
      )
      .slice(0, MAX_LOCAL_SECURITY_EVENTS);
  } catch {
    return [];
  }
}

export function recordLocalSecurityEvent(
  event: Omit<LocalSecurityEvent, 'id' | 'createdAt'>,
): LocalSecurityEvent[] {
  const entry: LocalSecurityEvent = {
    id: `sec-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    kind: event.kind,
    actorId: event.actorId.slice(0, 128),
    actorLabel: event.actorLabel.slice(0, 80),
    result: event.result,
    summary: event.summary.replace(/[\r\n]/g, ' ').slice(0, 300),
    createdAt: new Date().toISOString(),
  };
  const current = loadLocalSecurityEvents();
  const next = [entry, ...current].slice(0, MAX_LOCAL_SECURITY_EVENTS);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SECURITY_EVENTS_LOCAL_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function clearLocalSecurityEvents(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SECURITY_EVENTS_LOCAL_KEY);
  } catch {
    // ignore
  }
}

export function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ');
  // Guard against spreadsheet formula injection (=, +, -, @, tab)
  const safe = /^[=+\-@\t]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatAuditLogsCsv(logs: readonly AuditLog[]): string {
  const header = ['ID', 'Timestamp', 'ActorID', 'ActorName', 'Action', 'TargetType', 'TargetID', 'Result', 'Summary', 'Metadata']
    .map(escapeCsvCell)
    .join(',');
  const rows = logs.map((log) =>
    [
      log.id,
      log.createdAt,
      log.actorId,
      log.actorName,
      log.action,
      log.targetType,
      log.targetId,
      log.result || 'success',
      log.summary,
      log.metadata ? JSON.stringify(log.metadata) : '',
    ]
      .map((cell) => escapeCsvCell(String(cell ?? '')))
      .join(','),
  );
  return [header, ...rows].join('\n');
}

export function mapAuthErrorMessage(error: unknown, fallback = 'Authentication failed. Please try again.'): string {
  const msg = error instanceof Error ? error.message : String(error || '');
  const code = (error as { code?: string } | null)?.code || '';
  const combined = `${code} ${msg}`.toLowerCase();

  if (combined.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console → marufappstore → Authentication → Settings → Authorized domains.`;
  }
  if (combined.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled yet in Firebase Console. Use Google Sign-In above, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (
    combined.includes('invalid-credential') ||
    combined.includes('wrong-password') ||
    combined.includes('user-not-found')
  ) {
    return 'Invalid email or password.';
  }
  if (combined.includes('invalid-email')) {
    return 'Enter a valid email address.';
  }
  if (combined.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try signing in or resetting your password.';
  }
  if (combined.includes('weak-password')) {
    return 'Choose a stronger password (at least 8 characters with letters and numbers).';
  }
  if (combined.includes('too-many-requests')) {
    return 'Too many attempts detected. Please wait a few minutes before trying again.';
  }
  if (combined.includes('user-disabled')) {
    return 'This account has been disabled by an administrator.';
  }
  if (combined.includes('requires-recent-login')) {
    return 'For your security, please re-authenticate before completing this sensitive action.';
  }
  if (combined.includes('popup-closed-by-user') || combined.includes('cancelled-popup-request')) {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (combined.includes('network-request-failed')) {
    return 'Network error. Check your internet connection and try again.';
  }
  return fallback;
}

export function classifyAuditAction(action: string): 'auth' | 'app' | 'payment' | 'permission' | 'settings' | 'other' {
  const a = action.toLowerCase();
  if (a.startsWith('auth.') || a.includes('login') || a.includes('reauth')) return 'auth';
  if (a.includes('payment') || a.includes('promo') || a.includes('campaign')) return 'payment';
  if (a.includes('admin') || a.includes('role') || a.includes('suspend') || a.includes('restrict') || a.includes('developer')) return 'permission';
  if (a.startsWith('settings.')) return 'settings';
  if (a.startsWith('app.') || a.includes('download_url')) return 'app';
  return 'other';
}
