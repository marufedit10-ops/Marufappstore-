import type { UserProfile } from '../types/user';

/**
 * Computes a primitive auth key for context loading effects so profile-only
 * mutations (privacy settings, developer bio/website) never re-trigger full
 * catalog or admin Firestore reads.
 */
export function computeStoreAuthKey(
  user: Pick<UserProfile, 'uid' | 'role' | 'developerStatus' | 'emailVerified'> | null | undefined,
): string {
  if (!user) return 'guest';
  return `${user.uid}|${user.role}|${user.developerStatus}|${user.emailVerified ? '1' : '0'}`;
}

/**
 * Stable JSON serialization for deterministic equality comparisons on settings/configs
 * so unchanged saves skip Firestore write + audit log overhead.
 */
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) {
        sorted[key] = canonicalize(v);
      }
    }
    return sorted;
  }
  return value;
}

export function areValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  return JSON.stringify(canonicalize(a)) === JSON.stringify(canonicalize(b));
}

/**
 * Checks whether a time-based cooldown has elapsed for a given key using
 * an optional in-memory map plus browser storage (`localStorage` or `sessionStorage`).
 * Returns `true` and records the new timestamp if the action should proceed;
 * returns `false` if still within cooldown.
 */
export function consumeCooldown(
  key: string,
  cooldownMs: number,
  options?: {
    nowMs?: number;
    storage?: 'session' | 'local';
    memoryMap?: Map<string, number>;
  },
): boolean {
  const nowMs = options?.nowMs ?? Date.now();
  const memMap = options?.memoryMap;

  if (memMap) {
    const prevMem = memMap.get(key) ?? 0;
    if (prevMem > 0 && nowMs - prevMem < cooldownMs) {
      return false;
    }
  }

  let storageObj: Storage | null = null;
  if (typeof window !== 'undefined') {
    try {
      storageObj = options?.storage === 'local' ? window.localStorage : window.sessionStorage;
      const raw = storageObj.getItem(key);
      if (raw) {
        const prev = Number(raw);
        if (Number.isFinite(prev) && prev > 0 && nowMs - prev < cooldownMs) {
          memMap?.set(key, prev);
          return false;
        }
      }
    } catch {
      storageObj = null;
    }
  }

  memMap?.set(key, nowMs);
  if (storageObj) {
    try {
      storageObj.setItem(key, String(nowMs));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return true;
}

/**
 * Bounded per-key in-memory TTL cache for private user-scoped data
 * (never persisted to shared localStorage).
 */
export class ScopedMemoryCache<T> {
  private readonly entries = new Map<string, { value: T; expiresAt: number }>();
  private readonly maxEntries: number;

  constructor(maxEntries = 32) {
    this.maxEntries = Math.max(4, maxEntries);
  }

  get(key: string, now = Date.now()): T | null {
    const hit = this.entries.get(key);
    if (!hit) return null;
    if (hit.expiresAt <= now) {
      this.entries.delete(key);
      return null;
    }
    return hit.value;
  }

  set(key: string, value: T, ttlMs: number, now = Date.now()): void {
    if (this.entries.size >= this.maxEntries && !this.entries.has(key)) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }
    this.entries.set(key, {
      value,
      expiresAt: now + Math.max(1000, ttlMs),
    });
  }

  invalidate(keyPrefix?: string): void {
    if (!keyPrefix) {
      this.entries.clear();
      return;
    }
    for (const key of Array.from(this.entries.keys())) {
      if (key === keyPrefix || key.startsWith(keyPrefix)) {
        this.entries.delete(key);
      }
    }
  }
}

/**
 * Splits an array into fixed-size chunks for bounded Firestore writeBatch commits (max 500 ops).
 */
export function chunkItems<T>(items: readonly T[], chunkSize = 400): T[][] {
  const safeSize = Math.max(1, Math.min(500, Math.floor(chunkSize)));
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    out.push(items.slice(i, i + safeSize));
  }
  return out;
}
