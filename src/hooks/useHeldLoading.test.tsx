import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Suspense } from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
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

  it("a load that ends in a render a lazy page suspends never holds a loader that was not on screen", async () => {
    let ready = false;
    let resolve!: () => void;
    const chunk = new Promise<void>((r) => (resolve = () => ((ready = true), r())));
    const Page = () => {
      if (!ready) throw chunk;
      return <p>page</p>;
    };
    const Gate = ({ loading }: { loading: boolean }) => (useHeldLoading(loading) ? <p>loader</p> : <Page />);
    const tree = (loading: boolean) => <Suspense fallback={<p>fallback</p>}><Gate loading={loading} /></Suspense>;
    const { rerender } = render(tree(true));
    act(() => vi.advanceTimersByTime(200));
    rerender(tree(false)); // the page chunk is not loaded yet, so React throws this render away
    act(() => vi.advanceTimersByTime(100)); // past the 250 ms mark the loader would have appeared at
    await act(async () => resolve());
    expect(screen.queryByText("loader")).toBeNull();
    expect(screen.getByText("page")).toBeTruthy();
  });
});
