import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Step } from "@/components/learning-track/RecommendedOrder";

let steps: Step[] = [];
vi.mock("@/components/learning-track/RecommendedOrder", () => ({
  default: () => <div>path</div>,
  PreRnfTopCard: () => <div>top card</div>,
  useRecommendedSteps: () => steps,
}));
vi.mock("@/pages/learning-track/First60DaysAssignments", () => ({ default: () => <div>assignments grid</div> }));
vi.mock("@/components/learning-track/StudentProgressChecklist", () => ({ default: () => null }));
vi.mock("@/components/GlobalSearch", () => ({ GlobalSearchTrigger: () => null }));
vi.mock("@/components/dashboard/ContinueDrillingCard", () => ({ ContinueDrillingCard: () => null }));

import PreRnfTrack from "./PreRnf";

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/learning-track/pre-rnf/assignments" element={<PreRnfTrack />} />
        <Route path="/learning-track/pre-rnf/assignments/:itemId" element={<PreRnfTrack />} />
      </Routes>
    </MemoryRouter>,
  );

describe("Pre-RNF landing (layout shift, 2026-12)", () => {
  beforeEach(() => { steps = []; });

  it("keeps the assignments grid out until the path above it has loaded", () => {
    renderAt("/learning-track/pre-rnf/assignments");
    expect(screen.queryByText("assignments grid")).toBeNull();
  });

  it("shows the grid once the path is there", () => {
    steps = [{ key: "a1", kind: "assignment", title: "A1", done: false, to: "/x" }];
    renderAt("/learning-track/pre-rnf/assignments");
    expect(screen.getByText("assignments grid")).toBeTruthy();
  });

  it("opens an assignment straight away without waiting for the path", () => {
    renderAt("/learning-track/pre-rnf/assignments/assignment-01");
    expect(screen.getByText("assignments grid")).toBeTruthy();
    expect(screen.queryByText("top card")).toBeNull();
  });
});
