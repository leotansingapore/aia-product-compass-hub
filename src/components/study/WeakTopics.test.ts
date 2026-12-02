import { describe, it, expect } from "vitest";
import { weakTopicStats } from "./WeakTopics";
import type { QuestionProgressRow } from "@/hooks/useQuestionProgress";
import type { QuizQuestion } from "@/types/questionBank";

const q = (id: string, category: QuizQuestion["category"]): QuizQuestion =>
  ({ id, question: id, options: [], correct: 0, explanation: "", category }) as QuizQuestion;

const row = (question_id: string, total_attempts: number, total_correct: number) =>
  [question_id, { question_id, total_attempts, total_correct } as QuestionProgressRow] as const;

const bank = [q("a", "product-facts"), q("b", "product-facts"), q("c", "objection-handling"), q("d", "closing")];

describe("weakTopicStats", () => {
  it("stays empty until the learner has 10 answers", () => {
    expect(weakTopicStats(bank, new Map([row("a", 5, 5), row("c", 4, 1)]))).toEqual([]);
  });

  it("gives accuracy per category, weakest first, skipping unanswered categories", () => {
    const stats = weakTopicStats(bank, new Map([row("a", 4, 4), row("b", 2, 1), row("c", 4, 1)]));
    expect(stats).toEqual([
      { category: "objection-handling", answers: 4, correct: 1, percent: 25 },
      { category: "product-facts", answers: 6, correct: 5, percent: 83 },
    ]);
  });
});
