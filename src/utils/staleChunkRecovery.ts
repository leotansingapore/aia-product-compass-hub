/**
 * Cache-busting reload helper. When a new deploy lands, the previous dynamic
 * chunks referenced by the currently-loaded `index.html` may 404 or return
 * stale bytes — that throws one of the messages in STALE_CHUNK_PATTERNS. This
 * util clears caches and reloads with a fresh query param. A session-scoped
 * counter caps retries so we never hard-loop.
 */
const STALE_CHUNK_RELOAD_KEY = "stale-chunk-reload-attempts";
const STALE_CHUNK_RELOAD_LIMIT = 2;
const STALE_CHUNK_RELOAD_PARAM = "__app_refresh";
const STALE_CHUNK_QUIET_MS = 30_000;

// Match Vite's exact dynamic-import error strings. Earlier versions of this
// list included bare substrings like "dynamically imported module" and
// "module script failed" which false-matched arbitrary third-party library
// rejections containing the word "module" — that would trigger a global
// `window.location.replace` mid-navigation. The fragments below are exact
// Vite / browser messages.
const STALE_CHUNK_PATTERNS = [
  "Failed to fetch dynamically imported module",
  "Importing a module script failed",
  "error loading dynamically imported module",
  // A missing hashed asset is rewritten to index.html by the SPA fallback, so
  // the browser gets 200 text/html where it expected JS and refuses to execute
  // it. Same root cause as a 404 chunk, completely different message.
  "expected a javascript module script",
  "expected a javascript-or-wasm module script",
];

/**
 * A stale chunk does not always reject. When the module resolves but its
 * namespace is missing (or missing the named export), the failure surfaces as
 * `Cannot read properties of undefined (reading 'WelcomeModal')` — Safari says
 * `undefined is not an object (evaluating 't.WelcomeModal')`. That message
 * matches none of the patterns above, so recovery never ran and the user was
 * parked on the error boundary until they manually reloaded.
 *
 * This is deliberately NOT part of `isStaleChunkError`: the shape is common to
 * ordinary null-reference bugs, and a global listener treating those as stale
 * chunks would reload the app on unrelated errors. Only `lazyWithRetry` uses
 * it, where the only thing being dereferenced is a freshly-imported chunk's
 * namespace.
 */
const NAMESPACE_DEREF_PATTERNS = [
  /cannot read propert(?:y|ies) of undefined \(reading '[^']+'\)/i,
  /undefined is not an object \(evaluating '[^']*\.[^']+'\)/i,
  /cannot read propert(?:y|ies) of null \(reading '[^']+'\)/i,
];

export function isChunkNamespaceError(error: unknown): boolean {
  const message = getErrorMessage(error);
  return NAMESPACE_DEREF_PATTERNS.some((re) => re.test(message));
}

function getErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    return typeof message === "string" ? message : String(message ?? "");
  }
  return String(error ?? "");
}

async function clearBrowserCaches() {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const cacheKeys = await window.caches.keys();
    await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
  } catch {
    // Ignore cache-API failures; the cache-busting URL param below is the main
    // recovery path.
  }
}

export function isStaleChunkError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  // Ad blockers block the analytics chunk by name. That is not a stale deploy,
  // and reloading for it looped forever. (Safari's message has no URL; the cap covers it.)
  if (message.includes("posthog")) return false;
  return STALE_CHUNK_PATTERNS.some((pattern) => message.includes(pattern.toLowerCase()));
}

// One failed chunk reaches several listeners (the global ones, the error
// overlay, lazyWithRetry); they share one reload instead of each using up an attempt.
let reloadPending = false;

/** `force` is for a reload the user asked for, which ignores the cap. */
export function recoverFromStaleChunk(force = false): boolean {
  if (typeof window === "undefined") return false;
  // Offline, a reload only swaps the app for the browser's offline page; lazyWithRetry loads the chunk once back online.
  // shortcut: a connection that reports online but reaches nothing still reloads; probe the server first if that shows up.
  if (!navigator.onLine && !force) return false;
  if (reloadPending) return true;

  const attempts = Number(sessionStorage.getItem(STALE_CHUNK_RELOAD_KEY) ?? "0");
  // Stay capped. Clearing the count here let the next listener start the loop again.
  if (attempts >= STALE_CHUNK_RELOAD_LIMIT && !force) return false;

  reloadPending = true;
  const nextAttempt = attempts + 1;
  sessionStorage.setItem(STALE_CHUNK_RELOAD_KEY, String(nextAttempt));

  const url = new URL(window.location.href);
  url.searchParams.set(STALE_CHUNK_RELOAD_PARAM, `${Date.now()}-${nextAttempt}`);

  void clearBrowserCaches().finally(() => {
    window.location.replace(url.toString());
  });

  return true;
}

/** Runs at boot. A manual load starts fresh; a recovery reload keeps its count. */
export function resetStaleChunkRecovery(): void {
  if (typeof window === "undefined") return;

  const url = new URL(window.location.href);
  if (!url.searchParams.has(STALE_CHUNK_RELOAD_PARAM)) {
    sessionStorage.removeItem(STALE_CHUNK_RELOAD_KEY);
    return;
  }

  // Clearing the count on every boot let a chunk that never loads (blocked by
  // an extension or a proxy) reload the page forever. Once the reloaded page
  // has run quietly for a while the recovery worked, so free the count for the
  // next deploy; a capped count stays until the user reloads by hand.
  window.setTimeout(() => {
    const attempts = Number(sessionStorage.getItem(STALE_CHUNK_RELOAD_KEY) ?? "0");
    if (attempts < STALE_CHUNK_RELOAD_LIMIT) sessionStorage.removeItem(STALE_CHUNK_RELOAD_KEY);
  }, STALE_CHUNK_QUIET_MS);

  url.searchParams.delete(STALE_CHUNK_RELOAD_PARAM);
  window.history.replaceState({}, document.title, url.toString());
}

export function installStaleChunkRecovery(): void {
  if (typeof window === "undefined") return;

  const handleErrorLike = (value: unknown) => {
    if (isStaleChunkError(value)) {
      recoverFromStaleChunk();
    }
  };

  window.addEventListener("error", (event) => {
    handleErrorLike(event.error ?? event.message);
  });

  window.addEventListener("unhandledrejection", (event) => {
    handleErrorLike(event.reason);
  });

  // Vite dispatches this when a production import() fails. Never call
  // preventDefault here: Vite then swallows the rejection and the import
  // RESOLVES to undefined, so lazyWithRetry has nothing to retry and React.lazy
  // crashes reading `undefined.default`. Letting it reject keeps the retry path.
  window.addEventListener("vite:preloadError", (event) => {
    handleErrorLike((event as Event & { payload?: unknown }).payload);
  });
}
