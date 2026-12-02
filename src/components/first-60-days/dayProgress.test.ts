import { describe, it, expect } from "vitest";
import { dayProgressPct } from "./dayProgress";

describe("dayProgressPct (F26)", () => {
  it("is 0% when the day has just been opened", () => {
    expect(dayProgressPct(false, false, false)).toBe(0);
    expect(dayProgressPct(true, false, false)).toBe(0);
  });
  it("counts the reflection and the quiz", () => {
    expect(dayProgressPct(true, true, false)).toBe(50);
    expect(dayProgressPct(true, true, true)).toBe(100);
    expect(dayProgressPct(false, false, true)).toBe(100);
  });
});
