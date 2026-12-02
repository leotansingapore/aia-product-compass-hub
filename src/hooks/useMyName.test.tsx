import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useMyName } from "./useMyName";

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

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe("useMyName", () => {
  it("takes the name and initial from the profile, not the email", async () => {
    profile.row = { display_name: "Darren Ng", first_name: null, last_name: null };
    const { result } = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(result.current.name).toBe("Darren Ng"));
    expect(result.current.initial).toBe("D");
  });

  it("falls back to first and last name, then the email", async () => {
    profile.row = { display_name: null, first_name: "Rachel", last_name: "Lim" };
    const named = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(named.result.current.name).toBe("Rachel Lim"));
    expect(named.result.current.initial).toBe("R");

    profile.row = null;
    const bare = renderHook(() => useMyName(), { wrapper });
    await waitFor(() => expect(bare.result.current.name).toBe("qa-hub-new-2"));
    expect(bare.result.current.initial).toBe("Q");
  });
});
