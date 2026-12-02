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

// The first render builds the whole library: ~0.5s alone, over 5s in a loaded full-suite run.
describe("CuratedObjectionsLibrary search", { timeout: 20_000 }, () => {
  afterEach(() => vi.restoreAllMocks());

  it("counts only the objections the search matches on each chip, and dims empty chips in place", () => {
    renderLibrary("company");
    expect(screen.getByRole("button", { name: "All (2)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cost of delay / time (0)" })).toBeDisabled();
    // No objections at all in this family, so no chip.
    expect(screen.queryByRole("button", { name: /^Recruitment-specific/ })).not.toBeInTheDocument();
  });

  it("finds the already-have-policies objection when the prospect means company group cover", () => {
    renderLibrary("company");
    expect(screen.getByText('"I already have policies"')).toBeInTheDocument();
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
