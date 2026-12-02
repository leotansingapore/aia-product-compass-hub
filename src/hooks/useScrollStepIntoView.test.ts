import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useScrollStepIntoView } from "./useScrollStepIntoView";

/** A card whose top sits `viewportTop` px from the top of the screen. */
function cardAt(viewportTop: number) {
  const el = document.createElement("div");
  el.getBoundingClientRect = () => ({ top: viewportTop } as DOMRect);
  return { current: el };
}

describe("useScrollStepIntoView", () => {
  let scrollTo: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true, writable: true });
  });

  it("brings the next question's card back under the top bar when the page was scrolled past it", () => {
    // Scrolled 600 px down; the card starts 200 px from the page top, so it is 400 px above the screen.
    (window as { scrollY: number }).scrollY = 600;
    const ref = cardAt(-400);
    const { rerender } = renderHook(({ step }) => useScrollStepIntoView(ref, step), { initialProps: { step: 0 } });
    scrollTo.mockClear();
    rerender({ step: 1 });
    expect(scrollTo).toHaveBeenCalledWith(0, 200 - 64);
  });

  it("keeps the position the browser restored on Back: no scroll on mount", () => {
    (window as { scrollY: number }).scrollY = 600;
    renderHook(() => useScrollStepIntoView(cardAt(-400), 0));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("scrolls on mount for a fresh start the learner just tapped", () => {
    (window as { scrollY: number }).scrollY = 600;
    renderHook(() => useScrollStepIntoView(cardAt(-400), 0, true));
    expect(scrollTo).toHaveBeenCalledWith(0, 200 - 64);
  });

  it("leaves the page alone when the card top is already on screen", () => {
    (window as { scrollY: number }).scrollY = 0;
    const ref = cardAt(300);
    const { rerender } = renderHook(({ step }) => useScrollStepIntoView(ref, step), { initialProps: { step: 0 } });
    rerender({ step: 1 });
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
