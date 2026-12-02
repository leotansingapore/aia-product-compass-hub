import { useEffect, useRef, type RefObject } from "react";

/** Sticky top bar (h-14) plus a little air. */
const TOP_BAR_CLEARANCE = 64;

/**
 * Brings a step's card back under the top bar when the step changes.
 *
 * Phones scroll the window, and a new question or slide is the same element with
 * new content, so it opened at the old offset: the question above the screen and
 * only the last answer showing. Scrolls up only, and only the window; an inner
 * scroll box is the caller's to reset.
 *
 * Skips the mount, so browser Back or a resumed session keeps the position the
 * browser restored. Pass `scrollOnMount` when the mount is a fresh start the
 * learner just tapped (Start, Retake), which still opens at the old offset.
 */
export function useScrollStepIntoView(
  ref: RefObject<HTMLElement>,
  stepKey: unknown,
  scrollOnMount = false,
): void {
  const mounted = useRef(false);
  useEffect(() => {
    const isMount = !mounted.current;
    mounted.current = true;
    if (isMount && !scrollOnMount) return;
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - TOP_BAR_CLEARANCE;
    if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
  }, [stepKey]); // eslint-disable-line react-hooks/exhaustive-deps
}
