import { memo, useMemo } from "react";
import { Link, NavLink, matchPath, useLocation } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  Brain,
  MessageCircle,
  Bookmark,
  Shield,
  Trophy,
  TrendingUp,
} from "lucide-react";
import { FINTERNSHIP_LOGO_NAVY } from "@/constants/branding";
import { cn } from "@/lib/utils";
import { GlobalSearchTrigger } from "@/components/GlobalSearch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { useMyName } from "@/hooks/useMyName";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useAdmin } from "@/hooks/useAdmin";
import { FEATURES } from "@/lib/tiers";

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
  /** The word under the icon on tablets, where the full title does not fit. */
  short?: string;
  features?: readonly string[];
  adminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    title: "My Learning",
    short: "Learning",
    url: "/learning-track",
    icon: GraduationCap,
    features: [FEATURES.EXPLORER_TRACK, FEATURES.PRE_RNF_TRACK, FEATURES.POST_RNF_TRACK],
  },
  { title: "Leaderboard", url: "/leaderboard", icon: Trophy },
  { title: "Library", url: "/library", icon: BookOpen, features: [FEATURES.PRODUCTS, FEATURES.QUESTION_BANKS] },
  // Sales Playbooks hub — daily-use surface for both pre-RNF and post-RNF
  // FCs. Sidebar + mobile nav already linked here; the desktop TopNav was
  // missing the entry which made it invisible on the laptop view.
  {
    title: "Sales Playbooks",
    short: "Playbooks",
    url: "/library/playbooks",
    icon: TrendingUp,
    features: [FEATURES.SALES_PLAYBOOKS, FEATURES.PLAYBOOKS, FEATURES.SCRIPTS],
  },
  { title: "Roleplay", url: "/roleplay", icon: MessageCircle, features: [FEATURES.ROLEPLAY] },
  { title: "Exams", url: "/cmfas-exams", icon: GraduationCap, features: [FEATURES.CMFAS] },
  { title: "Bookmarks", url: "/bookmarks", icon: Bookmark, features: [FEATURES.BOOKMARKS] },
  { title: "Admin", url: "/admin", icon: Shield, adminOnly: true },
];

// `shrink-0` + `whitespace-nowrap` keep labels on a single line even when the
// nav is over-full at md (768px) widths — items overflow horizontally instead
// of wrapping into two lines (which looked broken on the FINternship logo +
// 6-item row at 768-900px). Outer container scrolls horizontally if needed.
// Below xl (iPads, small laptops) a short word sits under the icon; xl+ puts the full title beside it.
// At lg the full titles ran 156px past the row and hid Bookmarks behind a sideways scroll.
const LINK_BASE =
  "shrink-0 inline-flex flex-col xl:flex-row items-center gap-0.5 xl:gap-1.5 px-1.5 xl:px-3 py-1 xl:py-1.5 rounded-lg text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground whitespace-nowrap";
// High-contrast mode drops the tint, so the open item fills with Highlight (no text backplate on its label), as the phone bar does.
const LINK_ACTIVE =
  "bg-primary/10 text-primary font-semibold forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] [&_span]:forced-color-adjust-none";

// Routes that should light up the "Sales Playbooks" TopNav entry. Mirrors
// the matching logic in AppSidebar.tsx so the desktop top-nav stays in sync
// with the sidebar — opening /scripts or /case-vault from anywhere highlights
// the Sales Playbooks parent entry instead of showing no active item.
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

export const TopNav = memo(function TopNav({
  onProfileClick,
}: {
  onProfileClick?: () => void;
}) {
  const { user } = useSimplifiedAuth();
  const { initial } = useMyName();
  const { canAny, isAdminBypass } = useFeatureAccess();
  const { isAdmin: isAdminUser } = useAdmin();
  const location = useLocation();

  const visibleItems = useMemo(() => {
    return ALL_NAV_ITEMS.filter((item) => {
      if (item.adminOnly) return isAdminUser;
      if (!item.features) return true;
      if (isAdminBypass) return true;
      return canAny(item.features as any);
    });
  }, [isAdminUser, isAdminBypass, canAny]);

  // Custom active-state for items whose default NavLink prefix-match isn't
  // enough — Sales Playbooks needs to stay active on every sub-route.
  const isItemActive = (item: NavItem, defaultActive: boolean) => {
    const inSales = SALES_PLAYBOOK_ROUTES.some((r) => location.pathname.startsWith(r));
    if (item.url === "/library/playbooks") return inSales;
    // /library/playbooks belongs to Sales Playbooks; Library lights up there only when that entry is hidden.
    if (item.url === "/library" && inSales && visibleItems.some((i) => i.url === "/library/playbooks")) return false;
    return defaultActive;
  };

  return (
    <nav className="sticky top-0 z-40 hidden md:flex h-14 items-center border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-2 md:px-3 lg:px-4 gap-1">
      {/* Logo */}
      <NavLink
        to="/"
        className="flex items-center gap-2 shrink-0 mr-2 xl:mr-4 hover:opacity-80 transition-opacity"
      >
        <img
          src={FINTERNSHIP_LOGO_NAVY}
          alt="FINternship"
          className="h-7 xl:h-8 w-auto object-contain dark:brightness-0 dark:invert"
          decoding="async"
        />
      </NavLink>

      {/* Nav links — horizontal scroll if over-full at narrow md widths so
          labels stay on one line instead of wrapping. */}
      <div className="flex min-w-0 flex-1 items-center xl:gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {visibleItems.map((item) => {
          // Own match, not NavLink's: its prefix match had Library and Sales Playbooks both announce current page.
          const lit = isItemActive(item, !!matchPath({ path: item.url, end: item.url === "/" }, location.pathname));
          return (
            <Link
              key={item.title}
              to={item.url}
              title={item.title}
              aria-current={lit ? "page" : undefined}
              className={cn(LINK_BASE, lit && LINK_ACTIVE)}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {/* Icons alone left iPad learners guessing (two share the cap icon), so every width shows a word. */}
              <span className="hidden xl:inline">{item.title}</span>
              <span className="text-[11px] leading-tight xl:hidden">{item.short ?? item.title}</span>
            </Link>
          );
        })}
      </div>

      {/* Right side */}
      <div className="flex shrink-0 items-center gap-1 md:gap-2">
        <GlobalSearchTrigger />
        <ThemeToggle />
        <button
          type="button"
          onClick={() => onProfileClick?.()}
          // Larger 44x44 hit target (WCAG min) with padding so the click area
          // extends well beyond the visible 32px avatar — much easier to hit
          // near the edge of the viewport.
          className="flex h-11 w-11 items-center justify-center rounded-full ring-offset-background transition-all hover:bg-accent focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          aria-label="Open profile"
        >
          <Avatar className="h-8 w-8 pointer-events-none">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
              {initial}
            </AvatarFallback>
          </Avatar>
        </button>
      </div>
    </nav>
  );
});
