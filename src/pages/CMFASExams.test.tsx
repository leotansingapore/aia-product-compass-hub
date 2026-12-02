import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";

const checklist = { hasHydrated: false, done: new Set<string>() };
vi.mock("@/hooks/useChecklistProgress", () => ({
  useChecklistProgress: () => ({
    hasHydrated: checklist.hasHydrated,
    isItemCompleted: (id: string) => checklist.done.has(id),
  }),
}));
vi.mock("@/hooks/useProducts", () => ({
  useCategories: () => ({ categories: [{ id: "c1", name: "CMFAS", published: true }], loading: false, refetch: vi.fn() }),
  invalidateCategoriesCache: vi.fn(),
}));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ isAdmin: () => false }) }));
const tierState = { tier: "papers_taker" };
vi.mock("@/hooks/useUserTier", () => ({ useUserTier: () => ({ tier: tierState.tier }) }));
vi.mock("@/components/admin/AdminViewSwitcher", () => ({ useViewMode: () => ({ isViewingAsUser: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/layout/PageLayout", () => ({ PageLayout: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/ProtectedPage", () => ({ ProtectedPage: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/learning-track/LearningTrackJourneyNav", () => ({ LearningTrackJourneyNav: () => null }));
vi.mock("@/components/cmfas/CMFASWorkspaceBackdrop", () => ({ CMFASWorkspaceBackdrop: () => null }));
vi.mock("@/components/cmfas/CMFASHubChatFAB", () => ({ CMFASHubChatFAB: () => null }));
vi.mock("@/components/cmfas/workspace-views/StudyDeskView", () => ({ StudyDeskView: () => null }));
vi.mock("@/components/cmfas/workspace-views/PracticeView", () => ({ PracticeView: () => <p>practice view</p> }));
vi.mock("@/components/cmfas/workspace-views/PapersView", () => ({ PapersView: () => null }));
vi.mock("@/components/cmfas/workspace-views/StudyTipsView", () => ({ StudyTipsView: () => null }));
vi.mock("@/components/cmfas/workspace-views/SyllabusView", () => ({ SyllabusView: () => null }));
vi.mock("@/components/admin/CreateModuleForm", () => ({ CreateModuleForm: () => null }));
vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });

import CMFASExams from "./CMFASExams";

const renderPractice = (path = "/cmfas-exams/practice") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/cmfas-exams/:workspaceMode" element={<CMFASExams />} />
      </Routes>
    </MemoryRouter>,
  );

describe("CMFAS locked tabs on reload or deep link", () => {
  it("waits for saved progress instead of showing 0 of 5 steps", () => {
    checklist.hasHydrated = false;
    checklist.done = new Set();
    renderPractice();
    expect(screen.queryByText(/of 5 steps/)).toBeNull();
  });

  it("shows the lock once progress has loaded and Get ready is not done", () => {
    checklist.hasHydrated = true;
    checklist.done = new Set(["welcome"]);
    renderPractice();
    expect(screen.getByText(/You have done 1 of 5 steps/)).toBeInTheDocument();
  });

  it("opens the tab for a learner who finished Get ready", () => {
    checklist.hasHydrated = true;
    checklist.done = new Set(["welcome", "create-student-account", "access-question-bank", "register-m9-exam", "first-practice"]);
    renderPractice();
    expect(screen.getByText("practice view")).toBeInTheDocument();
  });

  it("opens the question bank after step 3 while lecture videos stay locked", () => {
    checklist.hasHydrated = true;
    checklist.done = new Set(["welcome", "create-student-account", "access-question-bank"]);
    renderPractice();
    expect(screen.getByText("practice view")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Question bank, locked" })).toBeNull();
    // The drill tip only shows once the question bank is open.
    expect(screen.getByText("Drill questions, not videos.")).toBeInTheDocument();
  });

  it("keeps lecture videos locked until all 5 steps are done", () => {
    checklist.hasHydrated = true;
    checklist.done = new Set(["welcome", "create-student-account", "access-question-bank"]);
    renderPractice("/cmfas-exams/lecture-videos");
    expect(screen.getByText(/You have done 3 of 5 steps/)).toBeInTheDocument();
  });

  it("hides the drill tip while the question bank is still locked", () => {
    checklist.hasHydrated = true;
    checklist.done = new Set(["welcome"]);
    renderPractice();
    expect(screen.queryByText("Drill questions, not videos.")).toBeNull();
  });
});

describe("CMFAS exams for a licensed consultant", () => {
  it("links Post-RNF users to their product question banks at the top", () => {
    checklist.hasHydrated = true;
    checklist.done = new Set();
    tierState.tier = "post_rnf";
    renderPractice("/cmfas-exams/today");
    expect(screen.getByRole("link", { name: /Product question banks/ })).toHaveAttribute("href", "/library/question-banks");
  });

  it("does not show that link to someone still taking the papers", () => {
    tierState.tier = "papers_taker";
    renderPractice("/cmfas-exams/today");
    expect(screen.queryByRole("link", { name: /Product question banks/ })).toBeNull();
  });
});
