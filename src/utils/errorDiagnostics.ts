const PRELOAD_RETRY_KEY = 'maruf_preload_retry_v1';
const PRELOAD_RETRY_COOLDOWN_MS = 60_000;

let installed = false;

function sanitizeErrorLabel(value: unknown): string {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`.slice(0, 240);
  }
  if (typeof value === 'string') {
    return value.slice(0, 240);
  }
  return 'Unknown runtime error';
}

function canAttemptPreloadRecovery(): boolean {
  try {
    const raw = sessionStorage.getItem(PRELOAD_RETRY_KEY);
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs)) return true;
    return Date.now() - lastTs > PRELOAD_RETRY_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markPreloadRecovery(): void {
  try {
    sessionStorage.setItem(PRELOAD_RETRY_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

/**
 * Installs lightweight global runtime diagnostics and a single-shot stale-asset
 * recovery guard (`vite:preloadError`) without logging tokens, credentials, or PII.
 */
export function installErrorDiagnostics(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('error', (event) => {
    const msg = event.message || '';
    if (!msg || msg === 'ResizeObserver loop limit exceeded') return;
    console.error('[MARUF runtime error]', sanitizeErrorLabel(event.error || msg));
  });

  window.addEventListener('unhandledrejection', (event) => {
    console.error('[MARUF unhandled rejection]', sanitizeErrorLabel(event.reason));
  });

  window.addEventListener('vite:preloadError', (event) => {
    // Prevent Vite from throwing an unrecoverable error when a stale index.html requests removed chunks after redeploy.
    event.preventDefault();
    if (canAttemptPreloadRecovery()) {
      markPreloadRecovery();
      window.location.reload();
    } else {
      console.error('[MARUF preload error] Stale bundle chunk could not be loaded.');
    }
  });
}
