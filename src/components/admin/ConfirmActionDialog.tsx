import { useEffect, useRef, useState, type ReactNode } from "react";
import { setConfirmHost, type ConfirmRequest } from "@/lib/confirmAction";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_VISIBLE_ITEMS = 8;

interface ConfirmActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What the action does and what it cannot undo. */
  description: ReactNode;
  /**
   * The exact rows the action will touch (emails, question titles…). Shown so an
   * admin can see *who* is affected instead of only a count.
   */
  items?: string[];
  itemsLabel?: string;
  confirmLabel: string;
  /** Names what staying means ("Keep answering"); bare "Cancel" by default. */
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

/**
 * Confirmation dialog for destructive admin actions.
 *
 * Replaces `window.confirm`, which is unstyled, count-only, blocks the main
 * thread and is suppressible by the browser. Modelled on the AlertDialog in
 * PlatformControls.
 */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  items,
  itemsLabel = "Affected",
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = true,
  onConfirm,
}: ConfirmActionDialogProps) {
  const opener = useRef<HTMLElement | null>(null);
  const visible = items?.slice(0, MAX_VISIBLE_ITEMS) ?? [];
  const overflow = (items?.length ?? 0) - visible.length;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        // Opened from state, not an AlertDialogTrigger, so Radix has nothing to refocus: hand focus back to the opener.
        onOpenAutoFocus={() => { opener.current = document.activeElement as HTMLElement | null; }}
        onCloseAutoFocus={(e) => {
          if (opener.current?.isConnected) { e.preventDefault(); opener.current.focus(); }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center justify-center gap-2 sm:justify-start">
            <AlertCircle
              className={cn("h-5 w-5", destructive ? "text-destructive" : "text-amber-500")}
            />
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {items && items.length > 0 && (
          <div className="rounded-md border bg-muted/40 p-3">
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">
              {itemsLabel} ({items.length})
            </div>
            <ul className="max-h-48 space-y-0.5 overflow-y-auto text-sm">
              {visible.map((item, i) => (
                <li key={`${item}-${i}`} className="truncate">
                  {item}
                </li>
              ))}
            </ul>
            {overflow > 0 && (
              <div className="mt-1.5 text-xs text-muted-foreground">+{overflow} more</div>
            )}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className={cn(
              destructive &&
                "bg-destructive text-destructive-foreground hover:bg-destructive/90",
            )}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Shows the dialog for confirmAction(); mount once at the app root. */
export function ConfirmActionHost() {
  const [req, setReq] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    setConfirmHost((next, resolve) => {
      resolver.current?.(false); // a second ask replaces an unanswered one
      resolver.current = resolve;
      setReq(next);
      setOpen(true);
    });
    return () => setConfirmHost(null);
  }, []);

  const settle = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpen(false);
  };

  // req stays set after closing so the dialog keeps its text while it animates out.
  if (!req) return null;
  return (
    <ConfirmActionDialog
      {...req}
      open={open}
      onOpenChange={(o) => { if (!o) settle(false); }}
      onConfirm={() => settle(true)}
    />
  );
}
