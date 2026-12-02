import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DayQuiz, type QuizProgressAdapter } from "./DayQuiz";
import type { QuizQuestion } from "@/features/first-60-days/types";

const auth = vi.hoisted(() => ({ user: { id: "user-a" } as { id: string } | null }));
vi.mock("@/hooks/useSimplifiedAuth", () => ({ useSimplifiedAuth: () => ({ user: auth.user }) }));

vi.mock("@/hooks/first-60-days/useFirst60DaysProgress", () => ({
  useFirst60DaysProgress: () => ({ recordQuiz: vi.fn(), isQuizPassed: () => false, getDay: () => undefined }),
}));

const questions: QuizQuestion[] = [1, 2, 3].map((n) => ({
  index: n,
  question: `Question text ${n}`,
  options: [
    { key: "A", text: `Right ${n}`, correct: true },
    { key: "B", text: `Wrong ${n}`, correct: false },
  ],
}));

const progress: QuizProgressAdapter = {
  recordQuiz: vi.fn(),
  isQuizPassed: () => false,
  getDay: () => undefined,
};

const renderQuiz = () =>
  render(
    <MemoryRouter>
      <DayQuiz dayNumber={1} questions={questions} progress={progress} />
    </MemoryRouter>,
  );

describe("DayQuiz (F25)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    auth.user = { id: "user-a" };
    window.scrollTo = vi.fn() as typeof window.scrollTo; // jsdom has no scrolling
  });

  it("picks up at the next question after the learner leaves and comes back", () => {
    const first = renderQuiz();
    fireEvent.click(screen.getByLabelText(/Right 1/));
    fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
    fireEvent.click(screen.getByRole("button", { name: /Next question/ }));
    expect(screen.getByText(/Question 2 of 3/)).toBeTruthy();
    first.unmount(); // learner taps Learning, then comes back to the quiz

    renderQuiz();
    expect(screen.getByText(/Question 2 of 3/)).toBeTruthy();
    expect(screen.getByText("Question text 2")).toBeTruthy();
    expect(screen.getByText("1").nextSibling?.textContent).toBe(" correct");
  });

  it("starts fresh once the quiz is finished", () => {
    const first = renderQuiz();
    for (const n of [1, 2, 3]) {
      fireEvent.click(screen.getByLabelText(new RegExp(`Right ${n}`)));
      fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
      fireEvent.click(screen.getByRole("button", { name: n === 3 ? /See results/ : /Next question/ }));
    }
    first.unmount();

    renderQuiz();
    expect(screen.getByText(/Question 1 of 3/)).toBeTruthy();
  });

  const answerFirstQuestion = () => {
    fireEvent.click(screen.getByLabelText(/Right 1/));
    fireEvent.click(screen.getByRole("button", { name: /Submit answer/ }));
    fireEvent.click(screen.getByRole("button", { name: /Next question/ }));
  };

  it("does not hand one learner's place to another learner on the same tab", () => {
    const first = renderQuiz();
    answerFirstQuestion();
    first.unmount();

    auth.user = { id: "user-b" };
    renderQuiz();
    expect(screen.getByText(/Question 1 of 3/)).toBeTruthy();
  });

  it.each([
    ["a place past the last question", { total: 3, idx: 3, correct: 0 }],
    ["more right answers than questions answered", { total: 3, idx: 1, correct: 2 }],
    ["a place saved for a quiz of another length", { total: 5, idx: 2, correct: 1 }],
    ["a place with no quiz length", { idx: 2, correct: 1 }],
    ["a fractional place", { total: 3, idx: 1.5, correct: 1 }],
  ])("starts at Question 1 when the saved place is %s", (_label, bad) => {
    const first = renderQuiz();
    answerFirstQuestion();
    first.unmount();
    const [key] = Object.keys(sessionStorage).filter((k) => k.startsWith("day-quiz:"));
    sessionStorage.setItem(key, JSON.stringify(bad));

    renderQuiz();
    expect(screen.getByText(/Question 1 of 3/)).toBeTruthy();
  });
});
