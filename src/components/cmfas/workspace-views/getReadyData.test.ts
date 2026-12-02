import { describe, it, expect } from "vitest";
import { getReadyProgressLabel } from "./getReadyData";
import { GET_READY_SLIDES } from "./getReadySlideContent";

describe("Get ready progress line", () => {
  it("names the step and the slide in one line", () => {
    const slide = GET_READY_SLIDES.find((s) => s.sectionId === "access-question-bank" && s.indexWithinSection === 2)!;
    expect(getReadyProgressLabel(slide)).toBe("Step 3 of 5, slide 2 of 6");
  });

  it("drops the slide count for a one-slide step", () => {
    expect(getReadyProgressLabel(GET_READY_SLIDES[0])).toBe("Step 1 of 5");
  });
});
