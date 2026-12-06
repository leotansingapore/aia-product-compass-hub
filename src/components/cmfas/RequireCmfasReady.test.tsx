import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequireCmfasReady } from "./RequireCmfasReady";
import { READY_STEP_IDS } from "./workspace-views/getReadyData";

const state = { done: new Set<string>(), admin: false };
vi.mock("@/hooks/useChecklistProgress", () => ({
  useChecklistProgress: () => ({ hasHydrated: true, isItemCompleted: (id: string) => state.done.has(id) }),
}));
vi.mock("@/hooks/useFeatureAccess", () => ({
  useFeatureAccess: () => ({ isAdminBypass: state.admin, permissionsLoading: false }),
}));

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/cmfas/module/:moduleId" element={<RequireCmfasReady><p>paper</p></RequireCmfasReady>} />
        <Route path="/cmfas/module/:moduleId/video/:slug" element={<RequireCmfasReady><p>video</p></RequireCmfasReady>} />
      </Routes>
    </MemoryRouter>,
  );

describe("RequireCmfasReady", () => {
  beforeEach(() => {
    state.done = new Set(["welcome", "create-student-account"]);
    state.admin = false;
  });

  it("locks a paper and its videos until Get ready is done", () => {
    open("/cmfas/module/m9");
    expect(screen.queryByText("paper")).toBeNull();
    expect(screen.getByText("Lecture videos open after Get ready")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue step 3 of 5" })).toBeTruthy();
  });

  it("locks a video link too", () => {
    open("/cmfas/module/m9a/video/intro");
    expect(screen.queryByText("video")).toBeNull();
  });

  it("opens once every Get ready step is done", () => {
    state.done = new Set(READY_STEP_IDS);
    open("/cmfas/module/m9");
    expect(screen.getByText("paper")).toBeTruthy();
  });

  it("never locks the onboarding module or an admin", () => {
    open("/cmfas/module/onboarding");
    expect(screen.getByText("paper")).toBeTruthy();
    state.admin = true;
    open("/cmfas/module/hi");
    expect(screen.getAllByText("paper")).toHaveLength(2);
  });
});
