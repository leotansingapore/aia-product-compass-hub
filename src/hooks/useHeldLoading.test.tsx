import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useHeldLoading } from "./useHeldLoading";

describe("useHeldLoading", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const run = () => renderHook(({ loading }) => useHeldLoading(loading), { initialProps: { loading: true } });

  it("a load that ends before the loader appears shows content at once", () => {
    const { result, rerender } = run();
    act(() => vi.advanceTimersByTime(200));
    rerender({ loading: false });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(false);
  });

  it("a loader that has just appeared stays 350 ms, then gives way", () => {
    const { result, rerender } = run();
    act(() => vi.advanceTimersByTime(300)); // on screen since 250
    rerender({ loading: false });
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(250)); // 550 ms: on screen 300 of its 350
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(60));
    expect(result.current).toBe(false);
  });

  it("a loader on screen longer than 350 ms goes when the load ends", () => {
    const { result, rerender } = run();
    act(() => vi.advanceTimersByTime(300)); // re-renders with the loader on screen
    act(() => vi.advanceTimersByTime(400)); // on screen 450 ms
    rerender({ loading: false });
    expect(result.current).toBe(false);
  });

  it("a new load during the hold keeps the loader", () => {
    const { result, rerender } = run();
    act(() => vi.advanceTimersByTime(300));
    rerender({ loading: false });
    act(() => vi.advanceTimersByTime(100));
    rerender({ loading: true });
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(true);
  });
});
