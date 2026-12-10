import { useEffect, useRef } from "react";
import type { NavigateFunction } from "react-router-dom";

/**
 * Phone and browser Back close an open overlay before they leave the page.
 * Opening pushes a same-URL history entry that React Router never sees; Back pops it and calls close.
 * Closing in place (X, Escape, backdrop) drops the entry again. Links inside use leaveOverlay.
 * Opening one of these right after closing another must wait for the popstate (see MobileBottomNav).
 */
export function useBackCloses(open: boolean, close: () => void): void {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const mark = `${Date.now()}-${Math.random()}`;
    history.pushState({ ...history.state, overlay: mark }, "");
    // Close when Back leaves our entry, not when it returns to it from a page opened past it.
    const onPop = () => {
      if (history.state?.overlay !== mark) closeRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (history.state?.overlay === mark) history.back();
    };
  }, [open]);
}

/** Go to a page from inside an overlay: take the overlay's entry so Back skips the closed overlay. */
export function leaveOverlay(navigate: NavigateFunction, href: string): void {
  navigate(href, { replace: history.state?.overlay != null });
  // Replace skips the app's scroll reset (useScrollToTopOnNav); hash links still scroll via useScrollToHash.
  window.scrollTo(0, 0);
}
