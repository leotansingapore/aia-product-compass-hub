import { describe, expect, it } from "vitest";
import { resolveRelativeDocLink as r } from "./dayMarkdownComponents";

describe("resolveRelativeDocLink", () => {
  it("routes a folder-named day link to that track", () => {
    expect(r("../../next-60-days/week-8/day-43.md", "/learning-track/post-rnf/assignments/assignment-02")).toEqual({ to: "/learning-track/next-60-days/day/43" });
    expect(r("../../first-60-days/week-3/day-18.md", "/learning-track/next-60-days/day/5")).toEqual({ to: "/learning-track/first-60-days/day/18" });
  });

  it("keeps a bare day link in the track being read", () => {
    expect(r("week-7/day-39.md", "/learning-track/next-60-days/day/12")).toEqual({ to: "/learning-track/next-60-days/day/39" });
    expect(r("./day-02.md#phase-5b", "/learning-track/product-mastery/day/1")).toEqual({ to: "/learning-track/product-mastery/day/2" });
    expect(r("../week-9/day-52.md", "/learning-track/first-60-days/day/50")).toEqual({ to: "/learning-track/first-60-days/day/52" });
  });

  it("sends assignment links to the right stage", () => {
    expect(r("../../next-60-days/assignments/assignment-08.md", "/learning-track/first-60-days/day/5")).toEqual({ to: "/learning-track/post-rnf/assignments/assignment-08" });
    expect(r("../assignments/assignment-2.md", "/learning-track/first-60-days/day/9")).toEqual({ to: "/learning-track/pre-rnf/assignments/assignment-02" });
  });

  it("drops links with no web route and ignores absolute ones", () => {
    expect(r("../cheat-sheets/index.md", "/learning-track/next-60-days/day/3")).toEqual({ plain: true });
    expect(r("../_source-supplementary/x.md", "/learning-track/first-60-days/day/3")).toEqual({ plain: true });
    expect(r("./_source-supplementary/appointment-setting-product/README.md", "/cheat-sheets/core-training/appointment-setting")).toEqual({ plain: true });
    expect(r("/case-vault", "/learning-track/first-60-days/day/3")).toBeNull();
    expect(r("https://example.com/day-3.md", "/learning-track/first-60-days/day/3")).toBeNull();
  });

  it("sends the drawings playbook doc to its page", () => {
    expect(r("../../product-mastery-track/_drawings-playbook.md", "/cheat-sheets/core-training/concept-drawings")).toEqual({ to: "/drawings-playbook" });
  });
});
