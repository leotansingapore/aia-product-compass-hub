import { describe, it, expect, vi, beforeEach } from "vitest";

const calls: { table: string; select: string }[] = [];
let result: { data: unknown; error: unknown } = { data: [], error: null };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: () => Promise.reject(new Error("RPC must not be used for admin names")),
    from: (table: string) => ({
      select: (select: string) => {
        calls.push({ table, select });
        return { order: () => ({ range: () => Promise.resolve(result) }) };
      },
    }),
  },
}));

import { resolveNames } from "@/hooks/useAssignmentTracker";

beforeEach(() => {
  calls.length = 0;
});

describe("resolveNames (admin tracker learner names)", () => {
  it("reads names from profiles with the admin-screen fallback", async () => {
    result = {
      data: [
        { user_id: "a", display_name: "Alice Tan", first_name: null, last_name: null, email: "a@x.sg" },
        { user_id: "b", display_name: " ", first_name: "Ben", last_name: "Lim", email: "b@x.sg" },
        { user_id: "c", display_name: null, first_name: null, last_name: null, email: "c@x.sg" },
        { user_id: "z", display_name: "Not asked for", first_name: null, last_name: null, email: null },
      ],
      error: null,
    };
    const names = await resolveNames(["a", "b", "c", "missing"]);
    expect(calls[0].table).toBe("profiles");
    expect(names).toEqual({ a: "Alice Tan", b: "Ben Lim", c: "c@x.sg" });
  });

  it("throws when profiles cannot be read, so the screen shows Retry instead of ID codes", async () => {
    result = { data: null, error: new Error("network") };
    await expect(resolveNames(["a"])).rejects.toThrow("network");
  });

  it("skips the read when there are no learners", async () => {
    expect(await resolveNames([])).toEqual({});
    expect(calls).toHaveLength(0);
  });
});
