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

import { useAdminStudyProgress } from "@/hooks/useAdminStudyProgress";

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
