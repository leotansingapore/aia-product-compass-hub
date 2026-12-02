import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import ProductExam from "./ProductExam";

const q = (id: string, category: string) => ({ id, question: id, options: ["a", "b"], correct: 0, explanation: "", category });
const questions = [q("1", "product-facts"), q("2", "product-facts"), q("3", "roleplay"), q("4", "compliance")];

vi.mock("@/hooks/useQuestionBank", () => ({ useQuestionBank: () => ({ data: questions, isLoading: false, error: null }) }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/hooks/useQuestionProgress", () => ({ useQuestionProgress: () => ({ recordAnswer: vi.fn() }) }));
vi.mock("@/components/ProtectedPage", () => ({ ProtectedPage: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/layout/PageLayout", () => ({ PageLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/study/StudyQuiz", () => ({ StudyQuiz: () => null }));
vi.mock("@/components/study/SimulationQuiz", () => ({ SimulationQuiz: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/questionBankStore", () => ({ getSimSession: () => null, clearSimSession: vi.fn(), upsertReviewItem: vi.fn() }));

describe("ProductExam intro", () => {
  it("shows a topic chip for every category, so the chips add up to the question count", () => {
    render(
      <MemoryRouter initialEntries={["/product/pro-achiever/exam"]}>
        <Routes>
          <Route path="/product/:productSlugOrId/exam" element={<ProductExam />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("2 Product Facts")).toBeInTheDocument();
    expect(screen.getByText("1 Roleplay")).toBeInTheDocument();
    expect(screen.getByText("1 Compliance")).toBeInTheDocument();
    expect(screen.queryByText(/^0 /)).not.toBeInTheDocument();
  });
});
