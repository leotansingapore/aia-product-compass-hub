import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

// One learner studied one product only: 4 of its 10 study questions mastered.
// Every other product has 90 questions they never touched.
const TABLES: Record<string, unknown[]> = {
  profiles: [{ user_id: "u1", display_name: "Alice Tan", email: "a@x.sg", first_name: null, last_name: null }],
  user_question_progress: [
    ...Array.from({ length: 4 }, (_, i) => ({ user_id: "u1", product_slug: "pro-achiever", mastered: true, last_answered_at: "2026-12-01T00:00:00Z", question_id: `m${i}` })),
    { user_id: "u1", product_slug: "pro-achiever", mastered: false, last_answered_at: "2026-12-01T00:00:00Z", question_id: "n0" },
  ],
  question_bank_questions: [
    ...Array.from({ length: 10 }, (_, i) => ({ id: `pa${i}`, product_slug: "pro-achiever" })),
    ...Array.from({ length: 90 }, (_, i) => ({ id: `hs${i}`, product_slug: "healthshield-gold-max" })),
  ],
};

vi.mock("@/integrations/supabase/client", () => {
  const builder = (table: string) => {
    const result = { data: TABLES[table] ?? [], error: null };
    const b: Record<string, unknown> = {
      then: (resolve: (r: typeof result) => unknown, reject: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    for (const m of ["select", "eq", "order", "range"]) b[m] = () => b;
    return b;
  };
  return { supabase: { from: builder } };
});

import { useAdminStudyProgress, pickTopPerformers } from "@/hooks/useAdminStudyProgress";

describe("useAdminStudyProgress mastery", () => {
  it("counts only the products the learner has studied", async () => {
    const { result } = renderHook(() => useAdminStudyProgress());
    await waitFor(() => expect(result.current.loading).toBe(false));
    const [alice] = result.current.stats;
    // 4 of the 10 questions in the one product studied, not 4 of all 100.
    expect(alice.total_questions).toBe(10);
    expect(alice.mastery_pct).toBe(40);
  });
});

describe("pickTopPerformers", () => {
  const s = (id: string, total_mastered: number, mastery_pct: number) => ({ id, total_mastered, mastery_pct });

  it("keeps a learner with 1 of 300 mastered, whose rounded percent is 0", () => {
    expect(pickTopPerformers([s("one", 1, 0), s("none", 0, 0)]).map((p) => p.id)).toEqual(["one"]);
  });

  it("ranks by questions mastered first, then by percent", () => {
    const top = pickTopPerformers([s("tiny-full", 10, 100), s("big", 500, 83), s("mid-a", 50, 40), s("mid-b", 50, 90)]);
    expect(top.map((p) => p.id)).toEqual(["big", "mid-b", "mid-a"]);
  });
});
