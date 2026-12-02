import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTabScrollHints } from "./useTabScrollHints";

describe("useTabScrollHints", () => {
  it("re-measures when the tab row resizes and stops watching on unmount", () => {
    let onResize = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(cb: () => void) {
          onResize = cb;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const el = document.createElement("div");
    const { result, unmount } = renderHook(() => useTabScrollHints({ current: el }));
    expect(result.current.canScrollRight).toBe(false);

    // The row narrows (rotation, split view) so the tabs now overflow.
    Object.defineProperty(el, "clientWidth", { value: 200, configurable: true });
    Object.defineProperty(el, "scrollWidth", { value: 600, configurable: true });
    act(() => onResize());
    expect(result.current.canScrollRight).toBe(true);

    unmount();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
