import type { SearchQueryStat } from '../types/moderation';
import { normalizeSearchText } from './intelligentSearch';

const STORAGE_KEY = 'maruf_search_analytics_v1';
const MAX_LOCAL_QUERIES = 120;
const sessionRecordedKeys = new Set<string>();

/**
 * Generates a deterministic Firestore-safe document ID for a normalized query.
 */
export function buildSearchQueryDocId(normalizedQuery: string): string {
  const clean = normalizedQuery
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (clean.length >= 2) return `q-${clean}`;
  // Fallback hash for Bangla / non-ASCII queries so IDs stay strictly [a-zA-Z0-9_-]+
  let hash = 2166136261;
  for (let i = 0; i < normalizedQuery.length; i += 1) {
    hash ^= normalizedQuery.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `q-uni-${(hash >>> 0).toString(36)}`;
}

export function loadLocalSearchStats(): SearchQueryStat[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is SearchQueryStat => Boolean(x && typeof x === 'object' && typeof (x as SearchQueryStat).normalizedQuery === 'string'))
      .sort((a, b) => b.count - a.count);
  } catch {
    return [];
  }
}

function saveLocalSearchStats(list: SearchQueryStat[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_LOCAL_QUERIES)));
  } catch {
    // Storage quota or restricted browser context
  }
}

/**
 * Records a completed search query once per session (zero per-keystroke writes).
 * Returns the updated stat entry if this was a newly counted session query, or null if skipped.
 */
export function recordLocalSearchQuery(rawQuery: string, zeroResult: boolean): SearchQueryStat | null {
  const trimmed = rawQuery.trim().slice(0, 80);
  const normalized = normalizeSearchText(trimmed);
  if (normalized.length < 2) return null;

  const dedupeKey = `${normalized}:${zeroResult ? '0' : '1'}`;
  if (sessionRecordedKeys.has(dedupeKey)) return null;
  sessionRecordedKeys.add(dedupeKey);

  const id = buildSearchQueryDocId(normalized);
  const now = new Date().toISOString();
  const list = loadLocalSearchStats();
  const existing = list.find((s) => s.id === id);

  let updated: SearchQueryStat;
  let nextList: SearchQueryStat[];
  if (existing) {
    updated = {
      ...existing,
      query: trimmed,
      count: existing.count + 1,
      zeroResultCount: existing.zeroResultCount + (zeroResult ? 1 : 0),
      lastSearchedAt: now,
    };
    nextList = list.map((s) => (s.id === id ? updated : s));
  } else {
    updated = {
      id,
      query: trimmed,
      normalizedQuery: normalized,
      count: 1,
      zeroResultCount: zeroResult ? 1 : 0,
      lastSearchedAt: now,
    };
    nextList = [updated, ...list];
  }

  nextList.sort((a, b) => b.count - a.count || b.lastSearchedAt.localeCompare(a.lastSearchedAt));
  saveLocalSearchStats(nextList);
  return updated;
}

export function clearLocalSearchStats(): void {
  sessionRecordedKeys.clear();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}

export function mergeSearchQueryStats(
  remote: readonly SearchQueryStat[],
  local: readonly SearchQueryStat[],
): SearchQueryStat[] {
  const map = new Map<string, SearchQueryStat>();
  for (const item of remote) {
    map.set(item.id, item);
  }
  for (const item of local) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
    } else if (item.count > existing.count || item.lastSearchedAt > existing.lastSearchedAt) {
      map.set(item.id, {
        ...existing,
        count: Math.max(existing.count, item.count),
        zeroResultCount: Math.max(existing.zeroResultCount, item.zeroResultCount),
        lastSearchedAt: item.lastSearchedAt > existing.lastSearchedAt ? item.lastSearchedAt : existing.lastSearchedAt,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || b.lastSearchedAt.localeCompare(a.lastSearchedAt));
}
