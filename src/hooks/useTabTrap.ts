import { useEffect, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Keeps keyboard Tab inside a full-screen view while `active`, so focus never lands on the header, sidebar or tab bar
 * hidden under it. The list is read on every Tab because the view's buttons change. A sheet or menu opened on top
 * (portaled outside the view) keeps its own focus handling. Focus goes back to whatever had it when the view closes.
 */
export function useTabTrap(ref: RefObject<HTMLElement>, active = true) {
  useEffect(() => {
    if (!active) return;
    const opener = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current;
      if (e.key !== "Tab" || e.defaultPrevented || !root) return;
      const current = document.activeElement;
      const inside = !!current && root.contains(current);
      if (!inside && current?.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return;
      const nodes = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (n) => !n.closest('[inert], [aria-hidden="true"]') && (n.checkVisibility?.() ?? true),
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey ? !inside || current === first : !inside || current === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener instanceof HTMLElement && opener !== document.body && document.contains(opener)) opener.focus();
    };
  }, [ref, active]);
}
