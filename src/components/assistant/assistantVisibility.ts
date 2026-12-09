import { useEffect, useSyncExternalStore } from "react";

// How many mounted quizzes or simulations are running right now, and how many of them want the whole screen.
let running = 0;
let focusing = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Hide the floating AI button while `active`: a quiz or simulation in progress, or a page showing its own AI button.
 * `focus` also tucks the phone tab bar away (focus mode) until the task ends or the page closes.
 */
export function useHideAssistantWhile(active: boolean, focus = false) {
  useEffect(() => {
    if (!active) return;
    running += 1;
    if (focus) focusing += 1;
    emit();
    return () => {
      running -= 1;
      if (focus) focusing -= 1;
      emit();
    };
  }, [active, focus]);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => running > 0;
const focusSnapshot = () => focusing > 0;

/** True while any quiz or simulation has asked the AI button to step aside. */
export function useAssistantHiddenByTask() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** True while a quiz, exam simulation or live roleplay call has asked for focus mode. */
export function useFocusModeByTask() {
  return useSyncExternalStore(subscribe, focusSnapshot, focusSnapshot);
}

/** Admin tables fill the screen edge to edge, so the button stays off every admin route. */
export const isAssistantHiddenRoute = (pathname: string) =>
  /^\/(admin|learning-track\/admin|team-progress|cmfas-exams\/manage)(\/|$)/.test(pathname);
