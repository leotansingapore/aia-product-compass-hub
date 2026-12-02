import { describe, expect, it } from "vitest";
import { render, renderHook } from "@testing-library/react";
import { InlineQuiz } from "./InlineQuiz";
import { useAssistantHiddenByTask } from "@/components/assistant/assistantVisibility";
import type { QuizConfig } from "@/hooks/useProducts";

const quiz = (questions: unknown[]) => ({ questions, pass_threshold: null }) as unknown as QuizConfig;

describe("InlineQuiz and the AI button", () => {
  it("leaves the button alone for a quiz with no questions yet", () => {
    const dock = renderHook(() => useAssistantHiddenByTask());
    render(<InlineQuiz title="Check" quizConfig={quiz([])} onComplete={() => {}} />);
    expect(dock.result.current).toBe(false);
  });

  it("hides it while a real quiz is open", () => {
    const dock = renderHook(() => useAssistantHiddenByTask());
    const q = { question: "2 + 2?", options: ["3", "4"], correct_index: 1 };
    const view = render(<InlineQuiz title="Check" quizConfig={quiz([q])} onComplete={() => {}} />);
    expect(dock.result.current).toBe(true);
    view.unmount();
    expect(dock.result.current).toBe(false);
  });
});
