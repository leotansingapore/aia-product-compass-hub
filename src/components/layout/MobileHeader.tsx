import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, User } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlobalSearchTrigger } from "@/components/GlobalSearch";
import { AvatarWithProgress } from "@/components/profile/AvatarWithProgress";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { useMyName } from "@/hooks/useMyName";
import { cn } from "@/lib/utils";
import { logicalParent } from "./navRoutes";

const HEADER_HEIGHT = 56; // h-14

/**
 * The page's own h1: its text becomes the header title, and while a visible one sits below the header the header
 * title stays out of the way, so it slides in only once the big heading scrolls under it.
 * Headings below the first screen (a section deep in a long page) do not count.
 */
function usePageHeading(pathname: string) {
  const [text, setText] = useState<string | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    // Innermost <main>: the admin shell's outer one (SidebarInset) also holds this header and its own h1.
    const mains = document.querySelectorAll("main");
    const main = mains[mains.length - 1];
    if (!main) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const h1 = main.querySelector("h1");
      const rect = h1?.getBoundingClientRect();
      // sr-only headings are 1px boxes: they name the page but never scroll into view.
      const shown = !!rect && rect.height > 1;
      const counts = !!h1 && (!shown || rect!.top + window.scrollY < window.innerHeight);
      setText(counts ? h1!.textContent?.trim() || null : null);
      setOnScreen(counts && shown && rect!.bottom > HEADER_HEIGHT);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    schedule();
    // Pages render their heading after data loads, so watch the page as well as the scroll.
    const observer = new MutationObserver(schedule);
    observer.observe(main, { childList: true, subtree: true });
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);
  return { text, onScreen };
}

interface MobileHeaderProps {
  title?: string;
  rightAction?: React.ReactNode;
  showBackButton?: boolean;
  onAvatarClick?: () => void;
}

export function MobileHeader({
  title,
  rightAction,
  showBackButton = true,
  onAvatarClick,
}: MobileHeaderProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Safe auth hook
  let user: any = null;
  try {
    const auth = useSimplifiedAuth();
    user = auth.user;
  } catch {}
  const { initial } = useMyName();
  const heading = usePageHeading(location.pathname);
  // A fixed title is not the page's heading, so it never steps aside for it.
  const collapsed = !title && heading.onScreen;

  const getPageTitle = () => {
    if (title) return title;
    if (heading.text) return heading.text;
    const path = location.pathname;
    if (path === "/") return "Home";
    if (path === "/search") return "Search";
    if (path === "/cmfas-exams") return "CMFAS Exams";
    if (path === "/bookmarks") return "Bookmarks";
    if (path === "/my-account") return "My Account";
    if (path.startsWith("/cmfas/module/")) {
      const module = path.split("/").pop();
      return module?.toUpperCase() || "CMFAS Module";
    }
    if (path.startsWith("/category/")) return "Products";
    if (path.startsWith("/product/")) return "Product Details";
    if (path.startsWith("/learning-track")) return "Learning";
    return "FINternship";
  };

  // Top-level pages where back should go home instead of history.back().
  // `/objections` and `/servicing` were missing even though they are Sales
  // Playbooks hub tabs, structurally identical to `/scripts` and the other tabs
  // already listed — the list had drifted as tabs were added. Same for the
  // primary nav destinations `/library`, `/leaderboard` and `/sales-playbooks`.
  const topLevelPages = [
    '/learning-track', '/bookmarks', '/cmfas-exams', '/roleplay', '/my-account',
    '/library', '/leaderboard', '/sales-playbooks',
    // Sales Playbooks hub tabs — all siblings of each other
    '/scripts', '/servicing', '/objections', '/playbooks', '/flows',
    '/concept-cards', '/case-vault', '/drawings-playbook', '/appointment-flows',
    // Where the Learning tab and its in-page track tabs land (/post-rnf redirects to its last view)
    '/learning-track/first-14-days', '/learning-track/pre-rnf/assignments',
    '/learning-track/post-rnf/next-60-days', '/learning-track/post-rnf/assignments',
  ];
  // Library and Leaderboard sub-tabs (/library/products, /leaderboard/weekly) are siblings too.
  const isTopLevel =
    location.pathname === '/' ||
    topLevelPages.includes(location.pathname) ||
    /^\/(library|leaderboard)\/[^/]+$/.test(location.pathname);

  // Tab roots get no back arrow: the bottom bar is the way between them, and Back would only mean "home".
  const handleBack = () => {
    // `location.key` is the literal string "default" only for the very first
    // entry of a session, i.e. the page was opened cold — deep link, bookmark,
    // refresh, or RouteTracker restoring the last route. There is no in-app
    // history behind it, so `history.back()` either does nothing or throws the
    // consultant out of the app entirely. (Observed: Back on /objections landed
    // on the public marketing page.) Go to the screen's parent instead (a script
    // to Scripts, a lesson to its track); signed out, the parents need a sign-in,
    // so home.
    // The key stops being "default" after any replace (sign-in redirect, a
    // ?param write) while there is still nothing behind it; React Router's
    // history.state.idx stays 0 on the tab's first app entry, so check that.
    if (!(window.history.state?.idx > 0)) {
      navigate(user ? logicalParent(location.pathname) : '/');
    } else {
      window.history.back();
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
      <div className="flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {showBackButton && !isTopLevel && (
            <Button variant="ghost" size="icon" onClick={handleBack} className="shrink-0" aria-label="Go back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <h1
            aria-hidden={collapsed || undefined}
            className={cn(
              "font-semibold text-sm sm:text-base truncate transition-[opacity,transform] duration-200 ease-out",
              collapsed && "translate-y-1 opacity-0",
            )}
          >
            {getPageTitle()}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {user && <GlobalSearchTrigger />}
          <ThemeToggle />
          {rightAction}
          {user && (
            <button
              onClick={() => {
                if (onAvatarClick) {
                  onAvatarClick();
                } else {
                  navigate('/my-account');
                }
              }}
              className="shrink-0 rounded-full ring-offset-background transition-all hover:ring-2 hover:ring-primary hover:ring-offset-2 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              aria-label="My Profile"
            >
              <AvatarWithProgress size={32} initials={initial} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
