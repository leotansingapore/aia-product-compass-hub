import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { myProfileKey, useMyName } from "./useMyName";

const profile = vi.hoisted(() => ({ row: null as Record<string, string | null> | null }));

vi.mock("@/hooks/useSimplifiedAuth", () => ({
  useSimplifiedAuth: () => ({ user: { id: "u1", email: "qa-hub-new-2@example.com" } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: profile.row, error: null }) }) }),
    }),
  },
}));

let client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
beforeEach(() => {
  client = new QueryClient();
});

describe("useMyName", () => {
  it("takes the name and initial from the profile, not the email", async () => {
    profile.row = { display_name: "darren ng", first_name: null, last_name: null };
    const lower = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(lower.result.current.name).toBe("darren ng"));

    profile.row = { display_name: "Darren Ng", first_name: null, last_name: null };
    client = new QueryClient();
    const { result } = renderHook(() => useMyName(), { wrapper });
    // Blank while loading: no email local part flashes first.
    expect(result.current).toEqual({ name: "", initial: "" });
    await waitFor(() => expect(result.current.name).toBe("Darren Ng"));
    expect(result.current.initial).toBe("D");
  });

  it("shows a name saved from /account or the profile sheet at once, without a refetch", async () => {
    profile.row = { display_name: "Darren Ng", first_name: null, last_name: null };
    const { result } = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(result.current.name).toBe("Darren Ng"));
    // The exact call ProfileSection and ProfileSheet make after a save.
    act(() => {
      client.setQueriesData({ queryKey: myProfileKey("u1") }, { user_id: "u1", display_name: "Darren Tan", first_name: null, last_name: null });
    });
    await waitFor(() => expect(result.current.name).toBe("Darren Tan"));
  });

  it("falls back to first and last name, then the email", async () => {
    profile.row = { display_name: null, first_name: "Rachel", last_name: "Lim" };
    const named = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(named.result.current.name).toBe("Rachel Lim"));
    expect(named.result.current.initial).toBe("R");

    profile.row = null;
    client = new QueryClient();
    const bare = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(bare.result.current.name).toBe("Qa-hub-new-2"));
    expect(bare.result.current.initial).toBe("Q");
  });

  it("skips a blank or spaces-only display name", async () => {
    profile.row = { display_name: "   ", first_name: "Rachel", last_name: "Lim" };
    const spaces = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(spaces.result.current.name).toBe("Rachel Lim"));
    expect(spaces.result.current.initial).toBe("R");

    profile.row = { display_name: "", first_name: " ", last_name: null };
    client = new QueryClient();
    const empty = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(empty.result.current.name).toBe("Qa-hub-new-2"));
    expect(empty.result.current.initial).toBe("Q");
  });
});
