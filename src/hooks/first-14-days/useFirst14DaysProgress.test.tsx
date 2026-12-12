import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useFirst14DaysProgress } from "./useFirst14DaysProgress";

/**
 * These tests originally exercised an older version of the hook that wrote
 * progress to localStorage directly. The hook has since been migrated to
 * Supabase (every write goes through `upsertMutation.mutate` against
 * `first_14_days_progress`, and `if (!userId) return;` short-circuits every
 * mutator when there's no signed-in user — including `markDayComplete` and
 * `reset`).
 *
 * The localStorage key is now only consulted for one-shot legacy migration
 * on first sign-in (see `migrateLegacyIfNeeded`).
 *
 * What the tests below cover today:
 *   - The hook mounts cleanly in a no-auth context (the only case that uses
 *     pure React Query + no network).
 *   - `isUnlocked(1)` defaults to true (Day 1 is always open for prospects).
 *   - All other days are locked until progress data unlocks them, which now
 *     requires a Supabase round-trip we deliberately don't simulate here.
 *
 * A full integration test against a mocked Supabase upsert chain would need
 * to model the optimistic update + query invalidation cycle, which is more
 * useful as an e2e Playwright test than a unit test. Tracked as a follow-up.
 */

// Signed out with an empty answer unless a test says otherwise.
const net = vi.hoisted(() => ({ user: null as { id: string } | null, fail: false }));

vi.mock("@/hooks/useSimplifiedAuth", () => ({
  useSimplifiedAuth: () => ({ user: net.user }),
}));
vi.mock("@/hooks/useAdmin", () => ({
  useAdmin: () => ({ isActualAdmin: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          range: () => Promise.resolve(net.fail ? { data: null, error: { message: "network down" } } : { data: [], error: null }),
        }),
      }),
      upsert: () => Promise.resolve({ data: null, error: null }),
      delete: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
    }),
  },
}));

const STORAGE_KEY = "first-14-days-progress-v1";

beforeEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
});

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

describe("useFirst14DaysProgress — unauthenticated boot", () => {
  it("mounts without throwing when there's no signed-in user", () => {
    const { result } = renderHook(() => useFirst14DaysProgress(), { wrapper });
    expect(result.current).toBeTruthy();
    expect(typeof result.current.isUnlocked).toBe("function");
    expect(typeof result.current.isDayComplete).toBe("function");
    expect(typeof result.current.completedCount).toBe("function");
    expect(typeof result.current.markDayComplete).toBe("function");
  });

  it("Day 1 is unlocked by default; days 2–14 are locked until progress comes back from Supabase", () => {
    const { result } = renderHook(() => useFirst14DaysProgress(), { wrapper });
    expect(result.current.isUnlocked(1)).toBe(true);
    for (let d = 2; d <= 14; d++) {
      expect(result.current.isUnlocked(d)).toBe(false);
    }
    expect(result.current.completedCount()).toBe(0);
  });

  it("markDayComplete is a no-op without auth — guards against accidental anonymous writes", async () => {
    const { result } = renderHook(() => useFirst14DaysProgress(), { wrapper });
    // Calling it without a user should not throw and should leave state untouched.
    await act(async () => {
      await result.current.markDayComplete(1);
      await result.current.markDayComplete(2);
    });
    expect(result.current.completedCount()).toBe(0);
    expect(result.current.isDayComplete(1)).toBe(false);
    expect(result.current.isUnlocked(2)).toBe(false);
  });
});

describe("useFirst14DaysProgress — failed load", () => {
  afterEach(() => {
    net.user = null;
    net.fail = false;
  });

  it("reports a failed load instead of passing it off as no progress, and clears it once Retry succeeds", async () => {
    net.user = { id: "u1" };
    net.fail = true;
    const { result } = renderHook(() => useFirst14DaysProgress(), { wrapper });
    await waitFor(() => expect(result.current.loadFailed).toBe(true));

    net.fail = false;
    await act(async () => {
      await result.current.retryLoad();
    });
    await waitFor(() => expect(result.current.loadFailed).toBe(false));
  });
});
