import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useBackCloses } from "./useBackCloses";

describe("useBackCloses", () => {
  it("Back closes an open overlay without leaving the page", async () => {
    const close = vi.fn();
    const url = location.href;
    renderHook(() => useBackCloses(true, close));
    expect(history.state?.overlay).toBeTruthy();
    history.back();
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(location.href).toBe(url);
    expect(history.state?.overlay).toBeUndefined();
  });

  it("closing in place drops its history entry", async () => {
    const close = vi.fn();
    const { rerender } = renderHook(({ open }) => useBackCloses(open, close), { initialProps: { open: true } });
    const depth = history.length;
    expect(history.state?.overlay).toBeTruthy();
    rerender({ open: false });
    await waitFor(() => expect(history.state?.overlay).toBeUndefined());
    expect(history.length).toBe(depth); // the entry is behind us now, not a new one
    expect(close).not.toHaveBeenCalled();
  });
});
