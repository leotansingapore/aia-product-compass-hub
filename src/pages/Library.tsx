import { useLayoutEffect, useMemo, useRef } from "react";
import { Navigate, NavLink, Outlet, useLocation, useMatch } from "react-router-dom";
import { BookOpen, Brain, FileText, TrendingUp, Wrench } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageLayout } from "@/components/layout/PageLayout";
import { BrandedPageHeader } from "@/components/layout/BrandedPageHeader";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { FEATURES, type FeatureKey } from "@/lib/tiers";
import { cn } from "@/lib/utils";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { useHeldLoading } from "@/hooks/useHeldLoading";

type LibraryTab = {
  slug: "products" | "question-banks" | "cheat-sheets" | "playbooks" | "tools";
  label: string;
  icon: LucideIcon;
  path: string;
  /** Tier feature required to open the tab. Omitted = available to every tier. */
  feature?: FeatureKey;
};

export const LIBRARY_TABS: ReadonlyArray<LibraryTab> = [
  { slug: "products", label: "Products", icon: BookOpen, path: "/library/products", feature: FEATURES.PRODUCTS },
  { slug: "question-banks", label: "Question Banks", icon: Brain, path: "/library/question-banks", feature: FEATURES.QUESTION_BANKS },
  { slug: "cheat-sheets", label: "Cheat Sheets", icon: FileText, path: "/library/cheat-sheets" },
  { slug: "playbooks", label: "Sales Playbooks", icon: TrendingUp, path: "/library/playbooks", feature: FEATURES.SALES_PLAYBOOKS },
  { slug: "tools", label: "Tools", icon: Wrench, path: "/library/tools" },
] as const;

/** The Library tabs the given access checker can actually open. */
export function visibleLibraryTabs(can: (feature: FeatureKey) => boolean): ReadonlyArray<LibraryTab> {
  return LIBRARY_TABS.filter((tab) => !tab.feature || can(tab.feature));
}

// Legacy query-param URLs that the rest of the app may still link to.
// Map them to the new path-based URLs so we keep one canonical location per
// surface but don't break any saved bookmarks or stale nav entries.
const LEGACY_QUERY_TAB_TO_SLUG: Record<string, LibraryTab["slug"]> = {
  products: "products",
  banks: "question-banks",
  "question-banks": "question-banks",
  "cheat-sheets": "cheat-sheets",
  playbooks: "playbooks",
  tools: "tools",
};

export default function Library() {
  const location = useLocation();
  const indexMatch = useMatch("/library");
  const { can, permissionsLoading } = useFeatureAccess();

  // If somebody hits /library?tab=banks (the old URL shape), bounce them to
  // the canonical /library/<slug> URL so the address bar matches the tab.
  const legacyQueryRedirect = useMemo(() => {
    if (!indexMatch) return null;
    const params = new URLSearchParams(location.search);
    const queryTab = params.get("tab");
    if (!queryTab) return null;
    const slug = LEGACY_QUERY_TAB_TO_SLUG[queryTab];
    return slug ? `/library/${slug}` : null;
  }, [indexMatch, location.search]);

  const showLoader = useHeldLoading(!!indexMatch && permissionsLoading);
  if (legacyQueryRedirect) {
    return <Navigate to={legacyQueryRedirect} replace />;
  }

  // Bare /library lands on the first tab this tier can actually open, so a
  // user without Products access doesn't get bounced straight back out.
  if (indexMatch) {
    if (showLoader) return <SkeletonLoader type="page" />;
    const firstTab = visibleLibraryTabs(can)[0] ?? LIBRARY_TABS[2];
    return <Navigate to={firstTab.path} replace />;
  }

  const openTab = LIBRARY_TABS.find((t) => location.pathname.startsWith(t.path));

  return (
    <PageLayout
      title={openTab ? `${openTab.label} | Library | FINternship` : "Library | FINternship"}
      description="Product categories, question banks, cheat sheets, and the sales playbooks hub, all in one place."
    >
      <BrandedPageHeader
        title="Library"
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Library" },
        ]}
      />

      <div className="mx-auto max-w-7xl px-2 sm:px-4 md:px-6 py-4 sm:py-8 pb-20 sm:pb-8">
        <LibraryTabBar />
        <div className="mt-4 sm:mt-6">
          <Outlet />
        </div>
      </div>
    </PageLayout>
  );
}

function LibraryTabBar() {
  // Underline-style horizontal tab bar that scrolls sideways when the
  // viewport is narrower than the row of tabs — avoids the uneven 3+2
  // wrap that a grid produced at ~640-1024px with 5 tabs.
  // Tabs whose destination is tier-gated are dropped rather than rendered as
  // guaranteed redirects.
  const { can } = useFeatureAccess();
  const tabs = visibleLibraryTabs(can);
  const { pathname } = useLocation();
  const stripRef = useRef<HTMLDivElement>(null);

  // Center the lit section in the strip (the phone Sales tab opens Sales Playbooks, the last one, off screen).
  // Moves the strip only; scrollIntoView would also scroll the page and undo the tab's restored position.
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const lit = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !lit) return;
    const s = strip.getBoundingClientRect(), l = lit.getBoundingClientRect();
    strip.scrollLeft += l.left + l.width / 2 - (s.left + s.width / 2);
  }, [pathname, tabs.length]);

  return (
    <nav
      aria-label="Library sections"
      className="-mx-2 sm:mx-0 border-b"
    >
      <div ref={stripRef} className="flex w-full flex-nowrap items-center gap-1 overflow-x-auto px-2 sm:gap-2 sm:px-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.slug}
              to={tab.path}
              className={({ isActive }) =>
                cn(
                  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-medium transition-colors",
                  // Inside the tab, or the strip's scroll box clips the focus ring (and the high-contrast outline) to one edge.
                  "focus-visible:outline-none focus-visible:-outline-offset-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  isActive
                    ? "border-primary text-foreground"
                    : // High-contrast mode paints transparent borders, so closed tabs take the page color and only the open one keeps its line.
                      "text-muted-foreground hover:text-foreground forced-colors:border-[Canvas]",
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden />
              <span>{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

