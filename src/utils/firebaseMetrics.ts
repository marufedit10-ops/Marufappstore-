export interface FirebaseMetricError {
  collection: string;
  operation: string;
  message: string;
  timestamp: string;
}

export interface CollectionMetric {
  collection: string;
  reads: number;
  docsRead: number;
  cacheHits: number;
  writes: number;
  errors: number;
  totalDurationMs: number;
  callCount: number;
}

export interface FirebaseMetricsSnapshot {
  sessionStartedAt: string;
  totalQueries: number;
  totalDocsRead: number;
  totalCacheHits: number;
  totalWrites: number;
  totalErrors: number;
  avgQueryMs: number;
  byCollection: CollectionMetric[];
  recentErrors: FirebaseMetricError[];
  cacheHitRatio: number;
}

const sessionStartedAt = new Date().toISOString();
const collections = new Map<string, CollectionMetric>();
const recentErrors: FirebaseMetricError[] = [];

function ensure(collection: string): CollectionMetric {
  const existing = collections.get(collection);
  if (existing) return existing;
  const created: CollectionMetric = {
    collection,
    reads: 0,
    docsRead: 0,
    cacheHits: 0,
    writes: 0,
    errors: 0,
    totalDurationMs: 0,
    callCount: 0,
  };
  collections.set(collection, created);
  return created;
}

export function recordFirebaseRead(
  collection: string,
  docsRead: number,
  durationMs: number,
): void {
  const m = ensure(collection);
  m.reads += 1;
  m.docsRead += Math.max(0, docsRead);
  m.totalDurationMs += Math.max(0, durationMs);
  m.callCount += 1;
}

export function recordFirebaseCacheHit(collection: string): void {
  const m = ensure(collection);
  m.cacheHits += 1;
}

export function recordFirebaseWrite(collection: string, durationMs = 0): void {
  const m = ensure(collection);
  m.writes += 1;
  if (durationMs > 0) {
    m.totalDurationMs += durationMs;
    m.callCount += 1;
  }
}

export function recordFirebaseError(
  collection: string,
  operation: string,
  error: unknown,
): void {
  const m = ensure(collection);
  m.errors += 1;
  const message = error instanceof Error ? error.message : String(error);
  recentErrors.unshift({
    collection,
    operation,
    message: message.slice(0, 220),
    timestamp: new Date().toISOString(),
  });
  if (recentErrors.length > 20) recentErrors.length = 20;
}

export function getFirebaseMetricsSnapshot(): FirebaseMetricsSnapshot {
  const byCollection = Array.from(collections.values()).sort(
    (a, b) => b.docsRead + b.writes - (a.docsRead + a.writes),
  );
  let totalQueries = 0;
  let totalDocsRead = 0;
  let totalCacheHits = 0;
  let totalWrites = 0;
  let totalErrors = 0;
  let totalDurationMs = 0;
  let totalTimedCalls = 0;

  for (const item of byCollection) {
    totalQueries += item.reads;
    totalDocsRead += item.docsRead;
    totalCacheHits += item.cacheHits;
    totalWrites += item.writes;
    totalErrors += item.errors;
    totalDurationMs += item.totalDurationMs;
    totalTimedCalls += item.callCount;
  }

  const readAttempts = totalQueries + totalCacheHits;
  return {
    sessionStartedAt,
    totalQueries,
    totalDocsRead,
    totalCacheHits,
    totalWrites,
    totalErrors,
    avgQueryMs: totalTimedCalls > 0 ? Math.round(totalDurationMs / totalTimedCalls) : 0,
    byCollection,
    recentErrors: [...recentErrors],
    cacheHitRatio: readAttempts > 0 ? Math.round((totalCacheHits / readAttempts) * 100) : 0,
  };
}

export function resetFirebaseMetrics(): void {
  collections.clear();
  recentErrors.length = 0;
}
