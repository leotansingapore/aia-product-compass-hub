import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { useUrlFilters } from "./useUrlFilters";

const at = (url: string) => ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
);

describe("useUrlFilters", () => {
  it("one set() writes and clears several keys together, keeping the others", () => {
    const { result } = renderHook(() => useUrlFilters(), { wrapper: at("/list?case=x&q=old&play=A") });
    act(() => result.current[1]({ q: "", play: "", product: "APA" }));
    expect(result.current[0].toString()).toBe("case=x&product=APA");
  });
});
