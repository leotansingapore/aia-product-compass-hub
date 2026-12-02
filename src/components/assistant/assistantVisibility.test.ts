import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { act, render, renderHook } from "@testing-library/react";
import { isAssistantHiddenRoute, useAssistantHiddenByTask, useHideAssistantWhile } from "./assistantVisibility";
import { ProtectedAdminPage } from "@/components/ProtectedAdminPage";

vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({ isMasterAdmin: () => true, hasRole: () => true, loading: false }),
}));
vi.mock("@/hooks/useSimplifiedAuth", () => ({ useSimplifiedAuth: () => ({ user: { id: "u1" } }) }));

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

  it("hides on any page behind the admin guard, whatever its URL", () => {
    const dock = renderHook(() => useAssistantHiddenByTask());
    const page = render(
      createElement(MemoryRouter, { initialEntries: ["/product/pro-achiever/manage-videos"] }, createElement(ProtectedAdminPage, null, "videos")),
    );
    expect(dock.result.current).toBe(true);
    page.unmount();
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
