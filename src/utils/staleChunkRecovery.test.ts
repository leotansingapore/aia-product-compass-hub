import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Regression: a chunk that fails on every load (blocked by an extension or a
 * proxy) reloaded the page every half second, forever. Boot cleared the attempt
 * count, and hitting the cap cleared it too, so the cap of 2 never held.
 */
type Mod = typeof import("./staleChunkRecovery");
const KEY = "stale-chunk-reload-attempts";

// Each boot gets a fresh module, as a real page load does.
async function boot(path: string): Promise<Mod> {
  history.replaceState({}, "", path);
  vi.resetModules();
  const m = await import("./staleChunkRecovery");
  m.resetStaleChunkRecovery();
  return m;
}

// The global listener, the error overlay and lazyWithRetry all react to one failure.
const failOnce = (m: Mod) =>
  [m.recoverFromStaleChunk(), m.recoverFromStaleChunk(), m.recoverFromStaleChunk()].some(Boolean);

describe("stale chunk reload cap", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {}); // jsdom: navigation not implemented
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("a chunk that never loads stops after 2 reloads", async () => {
    let reloads = 0;
    let m = await boot("/scripts");
    while (failOnce(m) && reloads < 10) {
      reloads += 1;
      m = await boot(`/scripts?__app_refresh=${reloads}`);
    }
    expect(reloads).toBe(2);
    expect(location.search).toBe(""); // the param is stripped
  });

  it("a manual reload starts a fresh count", async () => {
    sessionStorage.setItem(KEY, "2");
    const m = await boot("/scripts");
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(m.recoverFromStaleChunk()).toBe(true);
  });

  it("frees the count once a recovered page runs quietly, but a capped one stays capped", async () => {
    vi.useFakeTimers();
    sessionStorage.setItem(KEY, "1");
    await boot("/scripts?__app_refresh=1");
    vi.advanceTimersByTime(30_000);
    expect(sessionStorage.getItem(KEY)).toBeNull();

    sessionStorage.setItem(KEY, "2");
    const m = await boot("/scripts?__app_refresh=2");
    vi.advanceTimersByTime(30_000);
    expect(m.recoverFromStaleChunk()).toBe(false);
    expect(m.recoverFromStaleChunk(true)).toBe(true); // the user's own Refresh still works
  });

  it("offline, it does not reload into the browser's offline page and spends no attempt", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const m = await boot("/learning-track");
    expect(m.recoverFromStaleChunk()).toBe(false);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(m.recoverFromStaleChunk(true)).toBe(true); // the user's own Refresh still works
  });
});

describe("blocked analytics chunk", () => {
  it("is not a stale deploy, but an app chunk still is", async () => {
    const m = await import("./staleChunkRecovery");
    const blocked = "Failed to fetch dynamically imported module: https://academy.finternship.com/assets/posthog-PAvvtB8x.js";
    const stale = "Failed to fetch dynamically imported module: https://academy.finternship.com/assets/Scripts-a1b2c3.js";
    expect(m.isStaleChunkError(new Error(blocked))).toBe(false);
    expect(m.isStaleChunkError(new Error(stale))).toBe(true);
  });
});
