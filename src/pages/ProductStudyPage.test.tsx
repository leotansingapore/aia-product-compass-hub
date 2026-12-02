import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

const bank = Array.from({ length: 30 }, (_, i) => ({
  id: `q${i}`,
  question: `Question ${i}`,
  options: ["a", "b", "c", "d"],
  correct: 0,
  explanation: "",
  category: i < 15 ? ("product-facts" as const) : ("sales-angles" as const),
}));

vi.mock("@/hooks/useQuestionBank", () => ({ useQuestionBank: () => ({ data: bank, isLoading: false, error: null }) }));
const mocks = vi.hoisted(() => ({ progress: new Map<string, unknown>() }));
vi.mock("@/hooks/useQuestionProgress", () => ({
  QUESTION_MASTERY_STREAK: 2,
  useQuestionProgress: () => ({ progressByQuestion: mocks.progress, recordAnswer: vi.fn() }),
}));
vi.mock("@/hooks/useAdmin", () => ({ useAdmin: () => ({ isActualAdmin: false }) }));
vi.mock("@/components/ProtectedPage", () => ({ ProtectedPage: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/layout/PageLayout", () => ({ PageLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/study/StudyResourcesSidebar", () => ({ StudyResourcesSidebar: () => null }));
vi.mock("@/components/study/StudyQuiz", () => ({
  loadWeakQuestions: () => ({}),
  StudyQuiz: ({ questions }: { questions: unknown[] }) => <p>Quiz with {questions.length} questions</p>,
}));

import { ProductStudyPage } from "./ProductStudyPage";

const renderPage = () =>
  render(
    <MemoryRouter>
      <ProductStudyPage productSlug="test-product" productTitle="Test" backRoute="/" backLabel="Back" pageId="test" />
    </MemoryRouter>,
  );

describe("ProductStudyPage setup", () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.progress = new Map();
  });

  it("starts a round of 10 in one tap, with the pickers folded under Options", () => {
    renderPage();
    expect(screen.queryByLabelText("Mode")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Start 10 questions" }));
    expect(screen.getByText("Quiz with 10 questions")).toBeInTheDocument();
  });

  it("shows the mode, category and round pickers once Options is opened", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Options" }));
    expect(screen.getByLabelText("Mode")).toHaveValue("fresh");
    expect(screen.getByLabelText("Category")).toHaveValue("all");
    expect(screen.getByLabelText("This round")).toHaveValue("10");
  });

  it("goes back to the one-tap default after a Weak topics drill", () => {
    // 4 product-facts answers at 25% and 8 sales-angles answers all right: 12 seen, 18 unseen.
    const answer = (i: number, right: boolean) =>
      mocks.progress.set(`q${i}`, { question_id: `q${i}`, total_attempts: 1, total_correct: right ? 1 : 0, mastered: false, consecutive_correct: right ? 1 : 0 });
    for (let i = 0; i < 4; i++) answer(i, i === 0);
    for (let i = 15; i < 23; i++) answer(i, true);
    renderPage();

    fireEvent.click(screen.getAllByRole("button", { name: /^Drill / })[0]);
    expect(screen.getByText("Quiz with 4 questions")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Back to Study Menu/ }));
    expect(screen.getByRole("button", { name: "Start 10 questions" })).toBeInTheDocument();
  });
});
