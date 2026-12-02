import { useEffect, useState, type RefObject } from "react";

/**
 * Edge fade and arrow cue for a sideways-scrolling tab row: a hidden scrollbar
 * gave no hint that more tabs sat past the screen edge. `recheckKey` re-measures
 * when the tabs change.
 */
export function useTabScrollHints(ref: RefObject<HTMLElement>, recheckKey?: unknown) {
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref, recheckKey]);

  const maskClass =
    canScrollLeft && canScrollRight
      ? "[mask-image:linear-gradient(to_right,transparent,black_56px,black_calc(100%-56px),transparent)]"
      : canScrollRight
        ? "[mask-image:linear-gradient(to_right,black_calc(100%-56px),transparent)]"
        : canScrollLeft
          ? "[mask-image:linear-gradient(to_right,transparent,black_56px)]"
          : undefined;

  return { canScrollRight, maskClass };
}
