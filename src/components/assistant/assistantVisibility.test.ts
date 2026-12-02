import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { isAssistantHiddenRoute, useAssistantHiddenByTask, useHideAssistantWhile } from "./assistantVisibility";

describe("floating AI button visibility", () => {
  it("hides while any quiz is running and comes back when the last one ends", () => {
    const dock = renderHook(() => useAssistantHiddenByTask());
    expect(dock.result.current).toBe(false);

    const quizA = renderHook(({ on }) => useHideAssistantWhile(on), { initialProps: { on: true } });
    const quizB = renderHook(({ on }) => useHideAssistantWhile(on), { initialProps: { on: true } });
    expect(dock.result.current).toBe(true);

    act(() => quizA.rerender({ on: false }));
    expect(dock.result.current).toBe(true);
    act(() => quizB.unmount());
    expect(dock.result.current).toBe(false);
  });

  it("stays off admin routes and on learner routes", () => {
    for (const p of ["/admin", "/admin/users", "/learning-track/admin/first-60-days", "/team-progress", "/cmfas-exams/manage"]) {
      expect(isAssistantHiddenRoute(p), p).toBe(true);
    }
    for (const p of ["/", "/learning-track/first-14-days/day/1", "/cmfas-exams", "/administrator-guide", "/library"]) {
      expect(isAssistantHiddenRoute(p), p).toBe(false);
    }
  });
});
