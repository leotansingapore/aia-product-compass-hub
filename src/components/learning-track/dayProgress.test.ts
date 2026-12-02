import { describe, it, expect } from "vitest";
import { dayProgressPct } from "./dayProgress";

const day = { completed: false, hasReflection: false, reflectionSubmitted: false, hasQuiz: true, quizPassed: false };

describe("dayProgressPct (F26)", () => {
  it("is 0% when the day has just been opened", () => {
    expect(dayProgressPct(day)).toBe(0);
    expect(dayProgressPct({ ...day, hasReflection: true })).toBe(0);
  });
  it("counts the reflection and the quiz", () => {
    expect(dayProgressPct({ ...day, hasReflection: true, reflectionSubmitted: true })).toBe(50);
    expect(dayProgressPct({ ...day, hasReflection: true, reflectionSubmitted: true, quizPassed: true })).toBe(100);
    expect(dayProgressPct({ ...day, quizPassed: true })).toBe(100);
  });
  it("counts only the steps a day without a quiz has (Day 60)", () => {
    expect(dayProgressPct({ ...day, hasQuiz: false, hasReflection: true, reflectionSubmitted: true })).toBe(100);
    expect(dayProgressPct({ ...day, hasQuiz: false, hasReflection: true, reflectionSubmitted: true, completed: true })).toBe(100);
  });
  it("is 100% once the day is complete, even when an admin skipped its steps", () => {
    expect(dayProgressPct({ ...day, hasReflection: true, completed: true })).toBe(100);
    expect(dayProgressPct({ ...day, hasQuiz: false, completed: true })).toBe(100);
  });
});
