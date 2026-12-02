import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CuratedObjectionsLibrary } from "./CuratedObjectionsLibrary";

const renderLibrary = (query: string) =>
  render(
    <MemoryRouter>
      <CuratedObjectionsLibrary query={query} onQueryChange={() => {}} />
    </MemoryRouter>,
  );

describe("CuratedObjectionsLibrary search", () => {
  afterEach(() => vi.restoreAllMocks());

  it("counts only the objections the search matches on each chip, and hides empty chips", () => {
    renderLibrary("company");
    expect(screen.getByRole("button", { name: "All (1)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Cost of delay \/ time/ })).not.toBeInTheDocument();
  });

  it("brings the results back under the search box when a new search starts far down the list", () => {
    const scrollBy = vi.fn();
    window.scrollBy = scrollBy as unknown as typeof window.scrollBy;
    const { rerender } = renderLibrary("money");
    // The chips row now sits 500 px above the screen.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: -500 } as DOMRect);
    rerender(
      <MemoryRouter>
        <CuratedObjectionsLibrary query="company" onQueryChange={() => {}} />
      </MemoryRouter>,
    );
    expect(scrollBy).toHaveBeenCalledWith(0, -500);
  });
});
