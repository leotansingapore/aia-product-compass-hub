import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { StudyDeskStepFlow } from "./StudyDeskStepFlow";

const done = new Set(["welcome", "create-student-account"]);
vi.mock("@/hooks/useChecklistProgress", () => ({
  useChecklistProgress: () => ({ isItemCompleted: (id: string) => done.has(id), hasHydrated: true }),
}));
vi.mock("@/hooks/useSlideSubmissions", () => ({
  useSlideSubmissions: () => ({
    submissions: new Map(),
    hasHydrated: true,
    isSubmitted: () => false,
    submitSlide: async () => {},
    getScreenshotSignedUrl: async () => null,
  }),
}));
vi.mock("@/hooks/useScrollStepIntoView", () => ({ useScrollStepIntoView: () => {} }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

describe("Get ready progress line", () => {
  it("opens a list of the 5 steps with done states and jumps back to a finished step", async () => {
    render(
      <MemoryRouter initialEntries={["/cmfas-exams/today"]}>
        <Routes>
          <Route
            path="/cmfas-exams/today/:slideSlug?"
            element={<StudyDeskStepFlow onSelectWorkspaceMode={() => {}} roomEyebrow="Get ready" roomTitle="Get ready" />}
          />
        </Routes>
      </MemoryRouter>,
    );
    const line = await screen.findByTestId("get-ready-progress");
    expect(line).toHaveAttribute("aria-live", "polite");
    expect(line).toHaveTextContent(/^Step 3 of 5/);

    fireEvent.click(line);
    const steps = within(screen.getByRole("list", { name: "Get ready steps" })).getAllByRole("listitem").map((li) => li.querySelector("button")!);
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveTextContent(/Read the welcome briefing.*done/);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    // The number shows once, in the label.
    expect(steps[2].textContent).toMatch(/^3\. Unlock the question bank/);
    expect(steps[3]).toBeDisabled();
    expect(steps[4]).toBeDisabled();

    fireEvent.click(steps[0]);
    expect(await screen.findByTestId("get-ready-progress")).toHaveTextContent(/^Step 1 of 5/);
  });
});
