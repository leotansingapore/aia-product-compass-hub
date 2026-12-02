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
vi.mock("@/hooks/useQuestionProgress", () => ({
  QUESTION_MASTERY_STREAK: 2,
  useQuestionProgress: () => ({ progressByQuestion: new Map(), recordAnswer: vi.fn() }),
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
  beforeEach(() => localStorage.clear());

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
});
