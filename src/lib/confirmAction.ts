/** What an in-app confirm asks: the title names the action and its object, the description its consequence. */
export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button; false for undoable actions (copy, revert). Defaults to true. */
  destructive?: boolean;
}

type Show = (req: ConfirmRequest, resolve: (ok: boolean) => void) => void;
let show: Show | null = null;

/** Called by ConfirmActionHost, mounted once at the app root. */
export function setConfirmHost(fn: Show | null) {
  show = fn;
}

/**
 * In-app replacement for window.confirm: opens the house ConfirmActionDialog and resolves true only when its
 * confirm button is pressed (Cancel, Escape or a click outside resolve false).
 */
export function confirmAction(req: ConfirmRequest): Promise<boolean> {
  // No host mounted (a component rendered on its own): ask natively rather than never resolve.
  if (!show) return Promise.resolve(window.confirm(`${req.title}\n\n${req.description}`));
  return new Promise((resolve) => show!(req, resolve));
}
