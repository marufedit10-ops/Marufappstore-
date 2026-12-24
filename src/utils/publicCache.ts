export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  cachedAt: number;
}

const CACHE_PREFIX = 'maruf_pub_cache_v1:';
const FORBIDDEN_PREFIXES = [
  'user',
  'wishlist',
  'report',
  'audit',
  'payment',
  'downloadlog',
  'private',
  'data_request',
  'submission',
  'dev_private',
];

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export function isAllowedPublicCacheKey(key: string): boolean {
  const clean = key.trim().toLowerCase();
  if (!clean) return false;
  return !FORBIDDEN_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function getCachedPublic<T>(key: string, now = Date.now()): T | null {
  if (!isAllowedPublicCacheKey(key)) return null;

  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem) {
    if (mem.expiresAt > now) return mem.value;
    memoryCache.delete(key);
  }

  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= now) {
      localStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    memoryCache.set(key, parsed);
    return parsed.value;
  } catch {
    return null;
  }
}

export function setCachedPublic<T>(
  key: string,
  value: T,
  ttlMs: number,
  now = Date.now(),
): void {
  if (!isAllowedPublicCacheKey(key)) {
    throw new Error(`Refusing to cache non-public key: ${key}`);
  }
  const entry: CacheEntry<T> = {
    value,
    cachedAt: now,
    expiresAt: now + Math.max(1000, ttlMs),
  };
  memoryCache.set(key, entry);

  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function invalidatePublicCache(keyPrefix: string): void {
  for (const k of Array.from(memoryCache.keys())) {
    if (k === keyPrefix || k.startsWith(keyPrefix)) {
      memoryCache.delete(k);
    }
  }
  if (typeof window === 'undefined') return;
  try {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const storageKey = localStorage.key(i);
      if (!storageKey || !storageKey.startsWith(CACHE_PREFIX)) continue;
      const logical = storageKey.slice(CACHE_PREFIX.length);
      if (logical === keyPrefix || logical.startsWith(keyPrefix)) {
        localStorage.removeItem(storageKey);
      }
    }
  } catch {
    // ignore
  }
}

export function invalidateAllPublicCaches(): void {
  memoryCache.clear();
  if (typeof window === 'undefined') return;
  try {
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const storageKey = localStorage.key(i);
      if (storageKey && storageKey.startsWith(CACHE_PREFIX)) {
        localStorage.removeItem(storageKey);
      }
    }
  } catch {
    // ignore
  }
}

export async function fetchWithPublicCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  options?: {
    bypassCache?: boolean;
    onHit?: () => void;
  },
): Promise<T> {
  if (!options?.bypassCache) {
    const cached = getCachedPublic<T>(key);
    if (cached !== null) {
      options?.onHit?.();
      return cached;
    }
  }

  const pending = inFlight.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const promise = fetcher()
    .then((data) => {
      if (isAllowedPublicCacheKey(key)) {
        setCachedPublic(key, data, ttlMs);
      }
      return data;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}
