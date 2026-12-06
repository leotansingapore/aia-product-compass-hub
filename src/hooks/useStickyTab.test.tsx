import { afterEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useStickyTab } from "./useStickyTab";

const VIEWS = ["recommended", "checklist"] as const;
const KEY = "test-sticky-view";

function setup(url: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>;
  return renderHook(() => {
    const [view, setView] = useStickyTab("view", KEY, VIEWS, "recommended");
    return { view, setView, search: useLocation().search };
  }, { wrapper });
}

afterEach(() => localStorage.clear());

describe("useStickyTab", () => {
  it("opens on the default, then on the last pick", () => {
    const first = setup("/page");
    expect(first.result.current.view).toBe("recommended");
    act(() => first.result.current.setView("checklist"));
    expect(first.result.current.view).toBe("checklist");
    expect(first.result.current.search).toBe("?view=checklist");

    expect(setup("/page").result.current.view).toBe("checklist");
  });

  it("a link's value wins over the saved pick; unknown values fall back", () => {
    localStorage.setItem(KEY, "checklist");
    expect(setup("/page?view=recommended").result.current.view).toBe("recommended");
    expect(setup("/page?view=nonsense").result.current.view).toBe("checklist");
    localStorage.setItem(KEY, "nonsense");
    expect(setup("/page").result.current.view).toBe("recommended");
  });

  it("keeps the default out of the URL and leaves other params alone", () => {
    const { result } = setup("/page?q=cpf&view=checklist");
    act(() => result.current.setView("recommended"));
    expect(result.current.search).toBe("?q=cpf");
    expect(localStorage.getItem(KEY)).toBe("recommended");
  });
});
