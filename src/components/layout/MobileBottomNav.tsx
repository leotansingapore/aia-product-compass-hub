import { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SALES_PLAYBOOK_ROUTES, inSection } from "./navRoutes";
import {
  Home,
  GraduationCap,
  Brain,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Grid3X3,
  Bookmark,
  MessageCircle,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
  Trophy,
  TrendingUp,
  Pencil,
  Archive,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FeedbackModal } from "@/components/FeedbackButton";
import { GlobalSearchTrigger, openGlobalSearch } from "@/components/GlobalSearch";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { useViewMode } from "@/components/admin/AdminViewSwitcher";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { FEATURES } from "@/lib/tiers";
import { prefetchHandlers, prefetchRoute } from "@/utils/routePrefetch";
import { prefersReducedMotion } from "@/lib/accessibility-utils";
import { useFocusModeByTask } from "@/components/assistant/assistantVisibility";
import { CountBadge, useAdminNeedsYou } from "@/components/admin/NeedsYouStrip";

const TEXT_INPUT = /^(text|search|email|url|tel|password|number|date|datetime-local|month|time|week)$/;

/** True while a text field has focus: the phone keyboard is up and the bar would only take space above it. */
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = document.activeElement;
      setTyping(
        el instanceof HTMLTextAreaElement ||
          (el instanceof HTMLInputElement && TEXT_INPUT.test(el.type)) ||
          (el instanceof HTMLElement && el.isContentEditable),
      );
    };
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, []);
  return typing;
}

/**
 * Tucks the bar away while reading down a page; any scroll up, the top and the end of the page bring it back.
 * Only scrolls that follow a swipe, wheel or key count, so a restored scroll position never hides it.
 */
function useTuckOnScroll(resetKey: string) {
  const [tucked, setTucked] = useState(false);
  const armed = useRef(false);
  useEffect(() => {
    setTucked(false);
    armed.current = false;
  }, [resetKey]);
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const arm = () => (armed.current = true);
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 2;
        if (y < 64 || atEnd || (armed.current && lastY - y > 8)) setTucked(false);
        else if (armed.current && y - lastY > 8) setTucked(true);
        else if (armed.current) return; // small moves add up until they pass 8px
        lastY = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    for (const t of ["touchmove", "wheel", "keydown"]) window.addEventListener(t, arm, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      for (const t of ["touchmove", "wheel", "keydown"]) window.removeEventListener(t, arm);
      cancelAnimationFrame(frame);
    };
  }, []);
  return [tucked, setTucked] as const;
}

type TabMemory = Record<string, { url: string; y: number }>;

/**
 * Remembers where each tab was left (its URL and scroll) so switching back lands there.
 * URL state stays the source of truth; this only adds the scroll position on top.
 * shortcut: memory lives for the browser tab session only, reload starts every tab fresh.
 */
function useTabMemory(activeTab: string | null, url: string) {
  const memory = useRef<TabMemory>({});
  // Layout effect: the old listener must be gone before the next page's height clamps scrollY.
  useLayoutEffect(() => {
    if (!activeTab) return;
    const save = () => (memory.current[activeTab] = { url, y: window.scrollY });
    save();
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [activeTab, url]);
  return memory;
}

/** After a tab switch, scrolls back to the remembered spot once the page is tall enough (up to 1s, or until the user touches). */
function useRestoreTabScroll(key: string, y: number | undefined) {
  useEffect(() => {
    if (!y) return;
    let frame = 0;
    let tries = 0;
    const stop = () => cancelAnimationFrame(frame);
    const go = () => {
      window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) > 2 && ++tries < 60) frame = requestAnimationFrame(go);
    };
    frame = requestAnimationFrame(go);
    window.addEventListener("touchstart", stop, { passive: true, once: true });
    window.addEventListener("wheel", stop, { passive: true, once: true });
    return () => {
      stop();
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("wheel", stop);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Icon pop plus a 10ms buzz on tap. Vibrate exists on Android Chrome only; both stay off under Reduce Motion. */
function tapFeedback(el: HTMLElement) {
  if (prefersReducedMotion()) return;
  el.querySelector("svg")?.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }],
    { duration: 240, easing: "ease-out" },
  );
  if ("vibrate" in navigator) navigator.vibrate(10);
}

const FEEDBACK_HREF = "__feedback__" as const;

interface MobileNavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  features?: readonly string[];
}

// Sales Playbooks lands on the hub at /library/playbooks. The hub shows all
// seven section cards (scripts / servicing / objections / playbooks / flows /
// concept-cards / case-vault); the FC picks which one to open. Its routes: navRoutes.ts.

// Four tabs plus More keeps the bar at five slots. Exams lives in More: papers-takers
// also reach it from "Your exams" on the Learning page, and post-RNF consultants are past it.
const PRIMARY_ITEMS: MobileNavItem[] = [
  {
    name: "Learning",
    href: "/learning-track",
    icon: GraduationCap,
    features: [FEATURES.EXPLORER_TRACK, FEATURES.PRE_RNF_TRACK, FEATURES.POST_RNF_TRACK],
  },
  { name: "Library", href: "/library", icon: BookOpen, features: [FEATURES.PRODUCTS, FEATURES.QUESTION_BANKS] },
  // Sales Playbooks — daily-use for both pre-RNF and post-RNF FCs. Lands on
  // the hub at /library/playbooks where the FC picks a section (scripts /
  // servicing / objections / playbooks / flows / concept-cards / case-vault).
  {
    name: "Sales",
    href: "/library/playbooks",
    icon: TrendingUp,
    features: [FEATURES.SALES_PLAYBOOKS, FEATURES.PLAYBOOKS, FEATURES.SCRIPTS],
  },
  { name: "Board", href: "/leaderboard", icon: Trophy },
];

interface QuickLink {
  name: string;
  href: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  features?: readonly string[];
}

const QUICK_LINKS: QuickLink[] = [
  // Library first: Cheat Sheets and Tools are open to every tier, and without
  // this a learner who has no Library tab below could reach them only through
  // Search. Hidden when the Library tab is already in the bottom bar.
  { name: "Library", href: "/library", icon: BookOpen, color: "text-primary", bg: "bg-primary/10" },
  { name: "Exams", href: "/cmfas-exams", icon: ClipboardCheck, color: "text-sky-600", bg: "bg-sky-50 dark:bg-sky-950/30", features: [FEATURES.CMFAS] },
  // Daily-use learning surfaces — direct deep-links so mobile FCs reach the
  // current curriculum in 1 tap instead of bouncing through /learning-track →
  // /pre-rnf/assignments → card click. Desktop has these in the sidebar.
  { name: "First 60 Days", href: "/learning-track/first-60-days", icon: CalendarDays, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30", features: [FEATURES.PRE_RNF_TRACK] },
  { name: "Next 60 Days", href: "/learning-track/next-60-days", icon: CalendarDays, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/30", features: [FEATURES.POST_RNF_TRACK] },
  { name: "Product Mastery", href: "/learning-track/product-mastery", icon: Sparkles, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/30", features: [FEATURES.PRE_RNF_TRACK] },
  // Sales Playbooks sub-tabs surfaced individually so post-RNF consultants can
  // deep-link to the exact tool they need (Concept Cards for drilling drawings,
  // Case Vault for browsing real-prospect receipts).
  { name: "Concept Cards", href: "/concept-cards", icon: Pencil, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30", features: [FEATURES.CONCEPT_CARDS] },
  { name: "Case Vault", href: "/case-vault", icon: Archive, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/30", features: [FEATURES.CASE_VAULT] },
  { name: "Question Banks", href: "/library/question-banks", icon: Brain, color: "text-indigo-500", bg: "bg-indigo-50 dark:bg-indigo-950/30", features: [FEATURES.QUESTION_BANKS] },
  { name: "Roleplay", href: "/roleplay", icon: MessageCircle, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-950/30", features: [FEATURES.ROLEPLAY] },
  { name: "Bookmarks", href: "/bookmarks", icon: Bookmark, color: "text-rose-500", bg: "bg-rose-50 dark:bg-rose-950/30", features: [FEATURES.BOOKMARKS] },
  { name: "Feedback", href: FEEDBACK_HREF, icon: MessageSquarePlus, color: "text-muted-foreground", bg: "bg-muted" },
];

const ADMIN_LINKS: QuickLink[] = [
  // "/" is the admin dashboard; for learners it only redirects to the Learning tab.
  { name: "Dashboard", href: "/", icon: Home, color: "text-primary", bg: "bg-primary/10" },
  {
    name: "Admin Dashboard",
    href: "/admin",
    icon: ShieldCheck,
    color: "text-red-500",
    bg: "bg-red-50 dark:bg-red-950/30",
  },
  {
    name: "Track Admin",
    href: "/learning-track/admin",
    icon: GraduationCap,
    color: "text-amber-500",
    bg: "bg-amber-50 dark:bg-amber-950/30",
  },
];

export function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  // The More sheet is its own history entry, so phone and browser Back close it before leaving the page.
  const sheetOpen = !!(location.state as { moreSheet?: boolean } | null)?.moreSheet;
  const setSheetOpen = (open: boolean) => {
    if (open && !sheetOpen) navigate(location, { state: { ...(location.state as object | null), moreSheet: true } });
    else if (!open && sheetOpen) navigate(-1);
  };
  // Rotating past the breakpoint unmounts the bar with the sheet open; drop its entry so the next Back is not a dead step.
  useEffect(() => () => {
    if ((history.state?.usr as { moreSheet?: boolean } | null)?.moreSheet) history.back();
  }, []);
  // Search and Feedback push their own Back entry, so they open once the sheet's entry is gone.
  const closeSheetThen = (next: () => void) => {
    window.addEventListener("popstate", () => next(), { once: true });
    setSheetOpen(false);
  };
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // Signed-out visitors get the bar on public pages, but search and Feedback only work signed in.
  const { user } = useSimplifiedAuth();
  const moreRef = useRef<HTMLButtonElement>(null);
  const { isAdmin } = useAdmin();
  const { isViewingAsUser } = useViewMode();
  const { canAny, isAdminBypass, permissionsLoading } = useFeatureAccess();
  const showAdmin = isAdmin && !isViewingAsUser;
  // Tier requests and feedback waiting on an admin: a dot on More, the count on Admin Dashboard inside it.
  const needsYou = useAdminNeedsYou(showAdmin);
  const pending = showAdmin ? needsYou.tierRequests + needsYou.feedback : 0;
  // Focus mode: quizzes, exam simulations, live roleplay calls and typing get the whole screen.
  const taskFocus = useFocusModeByTask();
  const typing = useTyping();
  const hidden = taskFocus || typing;
  const [tucked, setTucked] = useTuckOnScroll(location.key);
  const away = hidden || tucked;
  // Phone list toolbars (.tuck-with-nav in index.css) tuck with the bar while reading down.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-nav-tucked", tucked);
    return () => document.documentElement.removeAttribute("data-nav-tucked");
  }, [tucked]);
  // Buttons parked above the bar (.bottom-above-nav) drop down with it.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-nav-away", away);
    return () => document.documentElement.removeAttribute("data-nav-away");
  }, [away]);

  const visiblePrimary = useMemo(() => {
    return PRIMARY_ITEMS.filter((item) => {
      if (!item.features) return true;
      if (isAdminBypass) return true;
      return canAny(item.features as any);
    });
  }, [canAny, isAdminBypass]);

  const visibleQuickLinks = useMemo(() => {
    const filtered = QUICK_LINKS.filter((item) => {
      if (item.href === "/library" && visiblePrimary.some((p) => p.href === "/library")) return false;
      if (item.href === FEEDBACK_HREF && !user) return false;
      if (!item.features) return true;
      if (isAdminBypass) return true;
      return canAny(item.features as any);
    });
    return showAdmin ? [...filtered, ...ADMIN_LINKS] : filtered;
  }, [canAny, isAdminBypass, showAdmin, visiblePrimary, user]);

  // Sales owns /library/playbooks and its sub-routes; Library lights up there only when Sales is hidden.
  const inSales = SALES_PLAYBOOK_ROUTES.some((r) => location.pathname.startsWith(r));
  const hasSales = visiblePrimary.some((i) => i.name === "Sales");
  const isTabActive = (item: MobileNavItem) => {
    if (item.name === "Sales") return inSales;
    if (inSales && hasSales) return false;
    return inSection(item.href, location.pathname);
  };
  const activeIndex = visiblePrimary.findIndex(isTabActive);
  const tabMemory = useTabMemory(activeIndex >= 0 ? visiblePrimary[activeIndex].name : null, location.pathname + location.search + location.hash);
  useRestoreTabScroll(location.key, (location.state as { tabScrollY?: number } | null)?.tabScrollY);
  // The sheet entry this page belongs to, most specific first ("/" would match every path).
  const currentLink = visibleQuickLinks
    .filter((l) => l.href !== FEEDBACK_HREF && (l.href === "/" ? location.pathname === "/" : inSection(l.href, location.pathname)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  // More lights up while its sheet is open, or on a page that only More links to.
  const inMore = activeIndex < 0 && !!currentLink;
  const moreActive = sheetOpen || inMore;
  const slots = visiblePrimary.length + 1;
  const indicatorIndex = sheetOpen ? slots - 1 : activeIndex >= 0 ? activeIndex : moreActive ? slots - 1 : -1;

  // lit: the lozenge sits under this tab (on More while the sheet is open, not on the page's own tab).
  const tabClass = (active: boolean, lit: boolean) =>
    cn(
      "relative z-10 flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[22px] px-1 transition-colors duration-200",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active ? "text-primary" : "text-muted-foreground active:text-foreground",
      // No text backplate on the lit label, or high-contrast mode paints a block over it.
      lit && "forced-colors:text-[HighlightText] [&_span]:forced-color-adjust-none",
    );

  return (
    <>
      <nav
        aria-label="Main"
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)]",
          "transition-[transform,opacity,visibility] duration-300 ease-out",
          away && "translate-y-full opacity-0",
          // Tucked stays focusable and comes back on focus; focus mode takes it out of the tab order.
          hidden && "invisible",
          // First sign-in on a device: no remembered tier yet, so wait for it instead of showing Explorer's 3 tabs and re-laying to 5.
          permissionsLoading && "invisible",
        )}
        onFocus={() => setTucked(false)}
      >
        <div className="pointer-events-auto relative mx-auto flex max-w-md rounded-[28px] border border-border/70 bg-background/80 p-1.5 shadow-lg shadow-black/10 backdrop-blur-xl dark:shadow-black/40">
          {/* One lozenge slides between tabs instead of each tab fading its own highlight in. */}
          <span
            // A new tab count changes the slot width, so start in place rather than slide across the bar.
            key={slots}
            aria-hidden
            // High-contrast mode drops author backgrounds; a system-colour fill keeps it, and rings stay for focus.
            className="absolute inset-y-1.5 left-1.5 rounded-[22px] bg-primary/10 transition-[transform,opacity] duration-300 ease-out forced-colors:bg-[Highlight]"
            style={{
              width: `calc((100% - 0.75rem) / ${slots})`,
              transform: `translateX(${Math.max(indicatorIndex, 0) * 100}%)`,
              opacity: indicatorIndex < 0 ? 0 : 1,
            }}
          />
          {visiblePrimary.map((item, i) => {
            const isActive = i === activeIndex;
            const saved = isActive ? undefined : tabMemory.current[item.name];
            return (
              <Link
                key={item.name}
                to={saved?.url ?? item.href}
                aria-current={isActive ? "page" : undefined}
                {...prefetchHandlers(item.href)}
                onClick={(e) => {
                  tapFeedback(e.currentTarget);
                  if (!isActive) {
                    // Back to where this tab was left; the scroll is read now, not at render.
                    const last = tabMemory.current[item.name];
                    if (!last) return;
                    e.preventDefault();
                    navigate(last.url, { state: { tabScrollY: last.y } });
                    return;
                  }
                  // Active tab: first tap scrolls to the top, the next returns to the tab's first screen.
                  e.preventDefault();
                  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
                  else navigate(item.href, { replace: true });
                }}
                className={tabClass(isActive, i === indicatorIndex)}
              >
                <item.icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden />
                <span className={cn("whitespace-nowrap text-[11px] leading-none", isActive ? "font-semibold" : "font-medium")}>{item.name}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={(e) => {
              tapFeedback(e.currentTarget);
              setSheetOpen(true);
            }}
            ref={moreRef}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            aria-current={inMore ? "page" : undefined}
            className={tabClass(moreActive, indicatorIndex === slots - 1)}
          >
            <span className="relative">
              <Grid3X3 className="h-5 w-5" strokeWidth={moreActive ? 2.25 : 1.75} aria-hidden />
              {pending > 0 && (
                <span aria-hidden className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-700 ring-2 ring-background forced-colors:bg-[CanvasText]" />
              )}
            </span>
            <span className={cn("whitespace-nowrap text-[11px] leading-none", moreActive ? "font-semibold" : "font-medium")}>
              More
              {pending > 0 && <span className="sr-only">, {pending} pending</span>}
            </span>
          </button>
        </div>
      </nav>

      {/* Quick Links Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          // With large text on a small phone the sheet outgrows the screen; it scrolls instead of losing its title and close.
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl pb-10 data-[state=open]:duration-300"
          // No Radix trigger, so hand focus back to More ourselves, unless search or a new page already took it.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (document.activeElement === document.body) moreRef.current?.focus();
          }}
        >
          <SheetHeader className="pb-4">
            <SheetTitle className="text-base">Quick Links</SheetTitle>
          </SheetHeader>
          {/* Search within thumb reach; the sheet steps aside first, then search opens. */}
          {user && (
            <div
              className="mb-4"
              onClickCapture={(e) => {
                e.stopPropagation();
                closeSheetThen(openGlobalSearch);
              }}
            >
              <GlobalSearchTrigger variant="bar" />
            </div>
          )}
          <div className="grid grid-cols-4 gap-3">
            {visibleQuickLinks.map((item) => (
              <button
                key={item.name}
                type="button"
                aria-current={item === currentLink ? "page" : undefined}
                onMouseEnter={() => item.href !== FEEDBACK_HREF && prefetchRoute(item.href)}
                onTouchStart={() => item.href !== FEEDBACK_HREF && prefetchRoute(item.href)}
                onClick={() => {
                  if (item.href === FEEDBACK_HREF) {
                    closeSheetThen(() => setFeedbackOpen(true));
                    return;
                  }
                  // Replacing the sheet's entry keeps Back from reopening it; replace skips the app's scroll reset.
                  navigate(item.href, { replace: true });
                  window.scrollTo(0, 0);
                }}
                className="flex flex-col items-center gap-2 group active:scale-95 transition-transform"
              >
                <div className={cn(
                  "relative h-12 w-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105",
                  item.bg,
                  // The page you are on: a ring plus a bolder label, as the bar's lozenge plus label. Outline survives high-contrast mode.
                  item === currentLink && "outline outline-2 outline-offset-2 outline-primary"
                )}>
                  <item.icon className={cn("h-5 w-5", item.color)} strokeWidth={item === currentLink ? 2.25 : 2} />
                  {item.href === "/admin" && (
                    // Read after the name instead, so it is "Admin Dashboard, 6 pending".
                    <span aria-hidden className="absolute -right-2.5 -top-1.5">
                      <CountBadge count={pending} />
                    </span>
                  )}
                </div>
                {/* break-normal: the app-wide span rule would split "Dashboard" mid-word in a narrow cell. */}
                <span className={cn("break-normal text-[11px] text-center leading-tight", item === currentLink ? "font-semibold text-primary" : "font-medium text-foreground")}>
                  {item.name}
                  {item.href === "/admin" && pending > 0 && <span className="sr-only">, {pending} pending</span>}
                </span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <FeedbackModal open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </>
  );
}
