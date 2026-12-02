import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FEATURES, TIER_META } from "@/lib/tiers";

const sheet = (section: string, slug: string, title: string) => ({ section, slug, title, description: "", tags: [] });

vi.mock("@/features/cheat-sheets/content", async (orig) => ({
  ...(await orig<typeof import("@/features/cheat-sheets/content")>()),
  getAllSheets: () =>
    Promise.resolve([
      sheet("first-60-days", "week-01", "Week 1"),
      sheet("product-mastery", "pa", "Pro Achiever"),
    ]),
}));

// An Explorer: the Pre-RNF track (First 60 Days) is closed, everything else open.
vi.mock("@/hooks/useFeatureAccess", () => ({
  useFeatureAccess: () => ({
    can: (f: string) => f !== FEATURES.PRE_RNF_TRACK,
    lowestTierFor: () => "papers_taker",
  }),
}));

import { CheatSheetsList } from "./CheatSheetsList";

describe("CheatSheetsList locks (triage design call 1)", () => {
  it("marks a closed course's sheets with the tier that opens them, and leaves open ones alone", async () => {
    render(<MemoryRouter><CheatSheetsList /></MemoryRouter>);
    const label = TIER_META.papers_taker.label;
    expect(await screen.findByText(`Opens at ${label}`)).toBeTruthy();
    expect(screen.getByRole("link", { name: `Week 1, opens at ${label}` }).getAttribute("href")).toBe(
      "/cheat-sheets/first-60-days/week-01",
    );
    expect(screen.getByRole("link", { name: /Pro Achiever/ }).getAttribute("aria-label")).toBeNull();
  });
});
