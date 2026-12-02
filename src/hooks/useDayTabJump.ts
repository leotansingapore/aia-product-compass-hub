import { useRef } from "react";

/**
 * Opens a tab on a day page and scrolls to the tab bar, not the page top:
 * on a phone the hero and the day's video push the tabs below the fold.
 */
export function useDayTabJump(setTab: (tab: string) => void) {
  const tabsRef = useRef<HTMLDivElement>(null);
  const goToTab = (tab: string) => {
    setTab(tab);
    if (tabsRef.current) tabsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return { tabsRef, goToTab };
}
