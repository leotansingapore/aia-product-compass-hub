import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { splitPointRows, POINT_ROWS } from "@/pages/Leaderboard";

describe("leaderboard points rules by tier", () => {
  it("shows an Explorer only what First 14 Days can earn, and names the tier that opens the rest", () => {
    const { now, later } = splitPointRows("explorer");
    expect(now.map((r) => r.activity)).toEqual(["First 14 Days, day completed"]);
    expect(later).toHaveLength(POINT_ROWS.length - 1);
    expect(later.find((r) => r.activity === "Next 60 Days, day completed")?.opensAt).toBe("post_rnf");
    expect(later.find((r) => r.activity === "Assignment submitted")?.opensAt).toBe("papers_taker");
  });

  it("shows admins every rule", () => {
    expect(splitPointRows(null).now).toHaveLength(POINT_ROWS.length);
    expect(splitPointRows(null).later).toHaveLength(0);
  });
});
