import { useEffect, useRef, useState } from "react";

/** Loaders fade in after `delay` (the `[animation-delay:250ms]` class). Once one is on screen it stays at
 *  least `min` ms, so a load that ends just after it appears does not flash it. A load that ends before
 *  `delay` never shows it, so fast loads are not slowed. */
export function useHeldLoading(loading: boolean, delay = 250, min = 350): boolean {
  const [shownAt, setShownAt] = useState<number | null>(null);
  // The newest render's value, also from a render React threw away while a lazy child loaded: that render never
  // ran the cleanup below, so without this the timer would mark a loader that was never on screen as shown.
  const latest = useRef(loading);
  latest.current = loading;
  useEffect(() => {
    if (loading) {
      if (shownAt !== null) return; // already on screen: keep the first time it appeared
      const t = setTimeout(() => latest.current && setShownAt(Date.now()), delay);
      return () => clearTimeout(t);
    }
    if (shownAt === null) return;
    const t = setTimeout(() => setShownAt(null), Math.max(0, shownAt + min - Date.now()));
    return () => clearTimeout(t);
  }, [loading, shownAt, delay, min]);
  return loading || (shownAt !== null && Date.now() - shownAt < min);
}
