import { describe, expect, it } from "vitest";
import { logicalParent } from "./navRoutes";

describe("logicalParent", () => {
  it.each([
    ["/scripts/abc", "/scripts"],
    ["/scripts/course", "/scripts"],
    ["/servicing/abc", "/servicing"],
    ["/case-vault/abc", "/case-vault"],
    ["/playbooks/abc", "/playbooks"],
    ["/flows/view/abc", "/flows"],
    ["/roleplay/feedback/abc", "/roleplay"],
    ["/cheat-sheets/first-60-days/week-01", "/library/cheat-sheets"],
    ["/category/life", "/library"],
    ["/product/pro-achiever", "/library"],
    ["/product/pro-achiever/study", "/product/pro-achiever"],
    ["/product/pro-achiever/video/v1", "/product/pro-achiever"],
    ["/product/pro-achiever/exam", "/question-banks"],
    ["/cmfas/module/m1", "/cmfas-exams"],
    ["/cmfas/module/m1/video/v1", "/cmfas/module/m1"],
    ["/cmfas/chat/m1", "/cmfas-exams"],
    ["/learning-track/first-60-days/day/3", "/learning-track/first-60-days"],
    ["/learning-track/first-60-days/recap/1", "/learning-track/first-60-days"],
    ["/learning-track/pre-rnf/assignments/audience-differentiation/tool/personality", "/learning-track/pre-rnf/assignments"],
    ["/learning-track/pre-rnf/assignments/marketing-kit/tool", "/learning-track/pre-rnf/assignments"],
    ["/learning-track/tools/content-studio", "/learning-track/tools"],
    ["/learning-track/admin/assignments", "/"],
    ["/learning-track/post-rnf/aia-training/courses/c1", "/learning-track/post-rnf/aia-training/courses"],
    ["/admin/assign-drawings", "/admin"],
    ["/changelog", "/"],
  ])("%s -> %s", (from, to) => expect(logicalParent(from)).toBe(to));
});
