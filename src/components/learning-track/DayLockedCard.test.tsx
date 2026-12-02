import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DayLockedCard } from "./DayLockedCard";
import { LearningTrackJourneyNav } from "./LearningTrackJourneyNav";
import { FEATURES } from "@/lib/tiers";

vi.mock("@/hooks/useUserTier", () => ({ useUserTier: () => ({ tier: "explorer" }) }));
vi.mock("@/hooks/useFeatureAccess", () => ({
  useFeatureAccess: () => ({ can: (f: string) => f === FEATURES.EXPLORER_TRACK }),
}));
vi.mock("@/hooks/useTierRequests", () => ({
  useMyTierRequests: () => ({ pendingRequest: null, createRequest: vi.fn(), isCreating: false }),
}));

describe("locks say what opens them (F16, F97)", () => {
  it("a locked day several days ahead sends the learner to the day they can do now", () => {
    // Days 1 to 3 are open: the learner is on Day 3 and taps Day 8.
    render(
      <MemoryRouter>
        <DayLockedCard dayNumber={8} basePath="/t" rule="mark the day before it complete" isUnlocked={(d) => d <= 3} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading").textContent).toBe("Day 8 opens after Day 7");
    expect(screen.getByText(/You're on Day 3\./)).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/t/day/3");
  });

  it("the next day just points back one day", () => {
    render(
      <MemoryRouter>
        <DayLockedCard dayNumber={4} basePath="/t" rule="mark the day before it complete" isUnlocked={(d) => d <= 3} />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/You're on Day/)).toBeNull();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/t/day/3");
  });

  it("an Explorer tapping the Post-RNF stage gets the Post-RNF rule, not the Papers-taker one", () => {
    render(
      <MemoryRouter initialEntries={["/learning-track/first-14-days"]}>
        <LearningTrackJourneyNav />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Post-RNF/ }));
    // "Papers-taker" sits in its own span so it never breaks at the hyphen, so match the heading's full name.
    expect(screen.getByRole("heading", { name: "Post-RNF comes after Papers-taker" })).toBeTruthy();
    expect(screen.queryByText(/Papers-taker unlocks after First 14 Days/)).toBeNull();
  });
});
