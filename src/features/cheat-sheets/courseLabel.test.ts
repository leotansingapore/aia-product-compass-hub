import { describe, expect, it } from "vitest";
import { courseLabel } from "./content";

describe("courseLabel", () => {
  it("gives one sentence-case label for both spellings of a course", () => {
    expect(courseLabel({ course: "next-60-days", section: "next-60-days" })).toBe("Next 60 days");
    expect(courseLabel({ course: "your-next-60-days", section: "next-60-days" })).toBe("Next 60 days");
  });
  it("falls back to the section when the sheet names no course", () => {
    expect(courseLabel({ course: undefined, section: "product-mastery" })).toBe("Product mastery");
  });
});
