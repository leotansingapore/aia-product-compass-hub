import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** The page's visible main heading, else its innermost <main> (the admin shell nests one main inside another). */
function pageTarget(): HTMLElement | null {
  const mains = document.querySelectorAll("main");
  const main = mains[mains.length - 1] as HTMLElement | undefined;
  // Some pages hide their h1 on phones (display:none cannot take focus), so take the first one that renders.
  const h1 = [...(main?.querySelectorAll<HTMLElement>("h1") ?? [])].find((h) => h.getClientRects().length > 0);
  return h1 ?? main ?? null;
}

function focusTarget(el: HTMLElement) {
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.setAttribute("data-route-focus", ""); // index.css: no ring, a heading or <main> is not a control
  el.focus({ preventScroll: true }); // the shell restores each tab's scroll; focus must not move it
}

/**
 * Skip link plus route-change announcer (React Router has none). On a new pathname, focus moves to the page's
 * heading and a polite live region, present from load, reads it. Focus stays put when it is still on a control
 * inside the page (in-page tab links are routes here) or inside an open dialog. Query and hash changes are filters
 * and overlays, so they never trigger it. Redirects (REPLACE) never start one, so a redirect on first load leaves
 * the skip link as the first Tab stop, but they carry on one a click started (/learning-track lands on a sub-route).
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const navType = useNavigationType();
  const first = useRef(true);
  const pending = useRef(false);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (navType !== "REPLACE") pending.current = true;
    if (!pending.current) return;
    let tries = 0;
    const id = window.setInterval(() => {
      const target = pageTarget();
      const heading = target?.tagName === "H1";
      // Lazy pages render their heading late: wait up to about 2s for it before settling for <main>.
      if (!heading && ++tries < 20) return;
      window.clearInterval(id);
      pending.current = false;
      const active = document.activeElement as HTMLElement | null;
      const stayed = active && active !== document.body && (active.closest("main") || active.closest("[role=dialog]"));
      if (!target || stayed) return;
      focusTarget(target);
      setMessage((heading ? target.textContent?.trim() : "") || document.title);
    }, 100);
    return () => window.clearInterval(id);
    // Pathname only: overlays and filters push or replace the query, and must not move focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <>
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          const target = pageTarget();
          if (target) focusTarget(target);
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {message}
      </div>
    </>
  );
}
