import { describe, it, expect } from "vitest";
import { onlyMarksRead } from "./progressPatch";

describe("onlyMarksRead", () => {
  it("is true for a write that only sets read_at", () => {
    expect(onlyMarksRead({ read_at: "2026-12-02T00:00:00Z" })).toBe(true);
  });

  it("is false when the write also carries quiz or other progress", () => {
    expect(onlyMarksRead({ read_at: "x", quiz_passed_at: "y" })).toBe(false);
    expect(onlyMarksRead({ quiz_score: 80 })).toBe(false);
    expect(onlyMarksRead({})).toBe(false);
  });
});
