import { useState, useMemo } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  GraduationCap,
  Brain,
  BookOpen,
  CalendarDays,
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
import { useAdmin } from "@/hooks/useAdmin";
import { useViewMode } from "@/components/admin/AdminViewSwitcher";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { FEATURES } from "@/lib/tiers";
import { prefetchHandlers, prefetchRoute } from "@/utils/routePrefetch";

const FEEDBACK_HREF = "__feedback__" as const;

interface MobileNavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  features?: readonly string[];
}

// Sales Playbooks lands on the hub at /library/playbooks. The hub shows all
// seven section cards (scripts / servicing / objections / playbooks / flows /
// concept-cards / case-vault); the FC picks which one to open.
const SALES_PLAYBOOK_ROUTES = [
  "/library/playbooks",
  "/sales-playbooks",
  "/scripts",
  "/servicing",
  "/objections",
  "/playbooks",
  "/flows",
  "/concept-cards",
  "/case-vault",
  "/drawings-playbook",
];

const PRIMARY_ITEMS: MobileNavItem[] = [
  {
    name: "Learning",
    href: "/learning-track",
    icon: GraduationCap,
    features: [FEATURES.EXPLORER_TRACK, FEATURES.PRE_RNF_TRACK, FEATURES.POST_RNF_TRACK],
  },
  { name: "Library", href: "/library", icon: BookOpen, features: [FEATURES.PRODUCTS, FEATURES.QUESTION_BANKS] },
  { name: "Exams", href: "/cmfas-exams", icon: GraduationCap, features: [FEATURES.CMFAS] },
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
  { name: "Feedback", href: FEEDBACK_HREF, icon: MessageSquarePlus, color: "text-slate-600", bg: "bg-slate-100 dark:bg-slate-900/40" },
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { isAdmin } = useAdmin();
  const { isViewingAsUser } = useViewMode();
  const { canAny, isAdminBypass } = useFeatureAccess();
  const showAdmin = isAdmin && !isViewingAsUser;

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
      if (!item.features) return true;
      if (isAdminBypass) return true;
      return canAny(item.features as any);
    });
    return showAdmin ? [...filtered, ...ADMIN_LINKS] : filtered;
  }, [canAny, isAdminBypass, showAdmin, visiblePrimary]);

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t border-border z-40 safe-area-pb">
        <div className="flex items-stretch justify-around">
          {visiblePrimary.map((item) => {
            // Sales tab is active on the hub or any Sales Playbooks sub-route.
            const isSales = item.name === "Sales";
            const effectiveHref = item.href;
            const inSales = SALES_PLAYBOOK_ROUTES.some((r) => location.pathname.startsWith(r));
            const isActive = (() => {
              if (isSales) return inSales;
              // /library/playbooks belongs to the Sales tab; Library lights up there only when Sales is hidden.
              if (inSales && visiblePrimary.some((i) => i.name === "Sales")) return false;
              if (item.href === "/") return location.pathname === "/";
              return location.pathname.startsWith(item.href);
            })();

            return (
              <NavLink
                key={item.name}
                to={effectiveHref}
                {...prefetchHandlers(effectiveHref)}
                className={cn(
                  "relative flex flex-col items-center justify-center px-1 py-2 min-h-[56px] flex-1 transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary" />
                )}
                <item.icon className={cn("h-5 w-5 mb-0.5 transition-all duration-200", isActive && "scale-110 drop-shadow-sm")} />
                <span className={cn("text-[10px] font-medium leading-none transition-all duration-200", isActive ? "font-semibold" : "")}>
                  {item.name}
                </span>
              </NavLink>
            );
          })}

          {/* More tab */}
          <button
            onClick={() => setSheetOpen(true)}
            className={cn(
              "relative flex flex-col items-center justify-center px-1 py-2 min-h-[56px] flex-1 transition-colors",
              sheetOpen ? "text-primary" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {sheetOpen && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary" />
            )}
            <Grid3X3 className="h-5 w-5 mb-0.5" />
            <span className="text-[10px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Quick Links Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-10">
          <SheetHeader className="pb-4">
            <SheetTitle className="text-base">Quick Links</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-4 gap-3">
            {visibleQuickLinks.map((item) => (
              <button
                key={item.name}
                type="button"
                onMouseEnter={() => item.href !== FEEDBACK_HREF && prefetchRoute(item.href)}
                onTouchStart={() => item.href !== FEEDBACK_HREF && prefetchRoute(item.href)}
                onClick={() => {
                  if (item.href === FEEDBACK_HREF) {
                    setFeedbackOpen(true);
                    setSheetOpen(false);
                    return;
                  }
                  navigate(item.href);
                  setSheetOpen(false);
                }}
                className="flex flex-col items-center gap-2 group active:scale-95 transition-transform"
              >
                <div className={cn(
                  "h-12 w-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105",
                  item.bg
                )}>
                  <item.icon className={cn("h-5 w-5", item.color)} />
                </div>
                <span className="text-[11px] font-medium text-foreground text-center leading-tight">{item.name}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <FeedbackModal open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </>
  );
}
