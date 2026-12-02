import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SimulationQuiz } from "./SimulationQuiz";

const q = (n: number) => ({
  question: `Question text ${n}`,
  options: ["a", "b", "c", "d"],
  correct: 0,
  explanation: "",
  category: "product-facts" as const,
});

describe("SimulationQuiz scroll on a new question", () => {
  it("brings the timer and progress bar back on screen, not only the question card", () => {
    const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    render(
      <SimulationQuiz questions={[q(1), q(2)]} productSlug="test-sim" productTitle="Test" onExit={() => {}} />,
    );
    rect.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^Question 2,/ }));

    const measured = rect.mock.contexts as HTMLElement[];
    expect(measured.some((el) => el.textContent?.includes("Time remaining") && el.textContent.includes("Question text 2"))).toBe(true);
    vi.restoreAllMocks();
  });
});
