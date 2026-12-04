import { describe, expect, it } from "vitest";
import { isLessonPage } from "./isLessonPage";

describe("isLessonPage", () => {
  it("matches lesson detail pages", () => {
    for (const p of [
      "/learning-track/first-60-days/day/5",
      "/learning-track/next-60-days/day/12",
      "/learning-track/product-mastery/day/3",
      "/learning-track/first-14-days/day/2",
      "/learning-track/first-60-days/recap/1",
      "/learning-track/first-60-days/reference/cst-risks-script-full",
      "/learning-track/post-rnf/assignments/assignment-01",
      "/learning-track/pre-rnf/assignments/assignment-02/tool",
      "/learning-track/pre-rnf/worksheets/timetable",
    ]) expect(isLessonPage(p), p).toBe(true);
  });
  it("leaves hubs and lists alone", () => {
    for (const p of [
      "/learning-track",
      "/learning-track/first-60-days",
      "/learning-track/next-60-days",
      "/learning-track/pre-rnf/assignments",
      "/learning-track/post-rnf/assignments",
      "/learning-track/post-rnf/aia-training",
      "/learning-track/pre-rnf/worksheets",
    ]) expect(isLessonPage(p), p).toBe(false);
  });
});
