import { describe, it, expect, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useFirst14DaysProgress } from "./useFirst14DaysProgress";
import { useLearnerLeaderboard } from "@/hooks/useLearnerLeaderboard";

// F18/F21: after Day 1 was marked complete the hub's rank card still showed
// 0 pts until a reload. The board query must refetch when the learner comes
// back to a page that shows it.

const USER = "user-1";
let points = 0;
const rpc = vi.fn(async () => ({
  data: [{ user_id: USER, total_points: points, days_active: points ? 1 : 0 }],
  error: null,
}));

vi.mock("@/hooks/useSimplifiedAuth", () => ({
  useSimplifiedAuth: () => ({ user: { id: "user-1" } }),
}));
vi.mock("@/hooks/useAdmin", () => ({
  useAdmin: () => ({ isActualAdmin: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...(args as [])),
    from: () => ({
      select: () => ({ eq: () => Promise.resolve({ data: [], error: null }) }),
      upsert: () => {
        points = 5; // the server now counts Day 1
        return Promise.resolve({ data: null, error: null });
      },
    }),
    functions: { invoke: () => Promise.resolve({ error: null }) },
  },
}));

describe("leaderboard after a First 14 Days completion", () => {
  it("shows the new points when the rank card mounts again", async () => {
    localStorage.setItem("first-14-days-migration-done", "1");
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    // Hub: with 0 pts the learner is not on the board yet.
    const board = renderHook(() => useLearnerLeaderboard(USER, "explorer"), { wrapper });
    await waitFor(() => expect(board.result.current.data).toEqual([]));
    board.unmount(); // learner opens Day 1

    const progress = renderHook(() => useFirst14DaysProgress(), { wrapper });
    await waitFor(() => expect(progress.result.current.isLoading).toBe(false));
    await act(() => progress.result.current.markDayComplete(1));

    // Back on the hub: the card refetches instead of showing the cached 0 pts.
    const again = renderHook(() => useLearnerLeaderboard(USER, "explorer"), { wrapper });
    await waitFor(() => expect(again.result.current.data?.[0].totalPoints).toBe(5));
  });
});
