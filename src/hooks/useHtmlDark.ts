import { useSyncExternalStore } from "react";

// index.html sets the class before paint (stored choice, else the phone's theme, live); this mirrors it.
const subscribe = (onChange: () => void) => {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
};
const isDark = () => document.documentElement.classList.contains("dark");

/** True while <html> carries the `dark` class. */
export const useHtmlDark = () => useSyncExternalStore(subscribe, isDark, () => false);
