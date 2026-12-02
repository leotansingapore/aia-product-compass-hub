import { afterEach, describe, expect, it } from "vitest";
import { act, render, renderHook, waitFor } from "@testing-library/react";
import { useHtmlDark } from "./useHtmlDark";
import { Toaster, toast } from "@/components/ui/sonner";

const root = document.documentElement;
afterEach(() => root.classList.remove("dark"));

describe("useHtmlDark", () => {
  it("follows the dark class on <html> as it changes", async () => {
    const { result } = renderHook(() => useHtmlDark());
    expect(result.current).toBe(false);
    act(() => root.classList.add("dark"));
    await waitFor(() => expect(result.current).toBe(true));
    act(() => root.classList.remove("dark"));
    await waitFor(() => expect(result.current).toBe(false));
  });

  it("toasts take the page's theme, not the phone's", async () => {
    // a dark phone with "light" stored: the theme script leaves <html> without the class
    window.matchMedia = ((q: string) => ({ matches: q.includes("dark"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
    const { container } = render(<Toaster />);
    act(() => { toast("Saved"); });
    await waitFor(() => expect(container.ownerDocument.querySelector("[data-sonner-toaster]")?.getAttribute("data-theme")).toBe("light"));
    act(() => root.classList.add("dark"));
    await waitFor(() => expect(container.ownerDocument.querySelector("[data-sonner-toaster]")?.getAttribute("data-theme")).toBe("dark"));
  });
});
