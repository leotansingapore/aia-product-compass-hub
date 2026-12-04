import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const breakdown = (attempts: number, best_score_pct: number) => ({
  product_id: "pro-achiever",
  product_title: "Pro Achiever",
  attempts,
  best_score: attempts ? 27 : 0,
  best_total: attempts ? 36 : 0,
  best_score_pct,
  avg_score_pct: best_score_pct,
  last_attempt: attempts ? "2026-11-01T00:00:00Z" : null,
  mastered_count: 0,
  study_total: 0,
});

vi.mock("@/hooks/useAdminQuizScores", () => ({
  useAdminQuizScores: () => ({
    loading: false,
    error: null,
    refetch: vi.fn(),
    stats: [
      { user_id: "u1", display_name: "Taker One", email: "one@example.test", product_breakdown: [breakdown(2, 75)] },
      // the hook pads non-takers with zero-attempt stubs
      { user_id: "u2", display_name: "Never Sat", email: "two@example.test", product_breakdown: [breakdown(0, 0)] },
      { user_id: "u3", display_name: "Also Never", email: "three@example.test", product_breakdown: [breakdown(0, 0)] },
    ],
  }),
}));

import { ProAchieverLeaderboard } from "./ProAchieverLeaderboard";

describe("ProAchieverLeaderboard", () => {
  it("counts and ranks only people who sat the exam", () => {
    render(<ProAchieverLeaderboard />);
    expect(screen.getByText("Taker One")).toBeTruthy();
    expect(screen.queryByText("Never Sat")).toBeNull();
    expect(screen.queryByText("Also Never")).toBeNull();
    const takers = screen.getByText("Total Takers").parentElement!;
    expect(takers.textContent).toBe("1Total Takers");
    expect(screen.getByText("Avg Best Score").parentElement!.textContent).toBe("75%Avg Best Score");
  });
});
