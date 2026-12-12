import { Link } from "react-router-dom";
import { useMemo } from "react";
import {
  TrendingUp,
  Shield,
  Heart,
  Clock,
  Stethoscope,
  ArrowRight,
  BookOpen,
  Star,
  Package,
  Layers,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageLoadError } from "@/components/PageLoadError";
import { getCategorySlug } from "@/utils/slugUtils";
import {
  invalidateCategoriesCache,
  useCategories,
  useProductCategoryCounts,
  getCategoryChildren,
} from "@/hooks/useProducts";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { useAdmin } from "@/hooks/useAdmin";
import { useSortOrderPersister } from "@/hooks/useSortOrderPersister";
import { useHeldLoading } from "@/hooks/useHeldLoading";
import { FEATURES } from "@/lib/tiers";
import { SortableGrid, SortableItem } from "@/components/admin/SortableGrid";
import { cn } from "@/lib/utils";

const SUPPLEMENTARY_TRAINING_CATEGORY_ID = "5ef0b17f-a19f-4859-8349-3e4959620e94";

type CategoryVisual = {
  icon: LucideIcon;
  gradient: string;
};

const VISUAL_BY_NAME: Record<string, CategoryVisual> = {
  "core products": { icon: Star, gradient: "from-yellow-500 to-amber-600" },
  "core training": { icon: GraduationCap, gradient: "from-amber-500 to-orange-600" },
  "investment products": { icon: TrendingUp, gradient: "from-emerald-500 to-green-600" },
  "endowment products": { icon: Shield, gradient: "from-blue-500 to-blue-600" },
  "whole life products": { icon: Heart, gradient: "from-rose-500 to-red-600" },
  "term products": { icon: Clock, gradient: "from-orange-500 to-amber-600" },
  "medical insurance": { icon: Stethoscope, gradient: "from-violet-500 to-purple-600" },
  "medical insurance products": { icon: Stethoscope, gradient: "from-violet-500 to-purple-600" },
  "supplementary products": { icon: Layers, gradient: "from-sky-500 to-indigo-600" },
  "supplementary training": { icon: BookOpen, gradient: "from-teal-500 to-cyan-600" },
};

const DEFAULT_VISUAL: CategoryVisual = {
  icon: Package,
  gradient: "from-slate-500 to-slate-700",
};

const START_HERE_IDS = new Set<string>([
  "f47ac10b-58cc-4372-a567-0e02b2c3d479",
]);

const HIDDEN_FROM_GRID_IDS = new Set<string>([
  "be7504d3-e88b-4107-aae2-f8027fd884e0",
]);

function getVisual(name: string): CategoryVisual {
  return VISUAL_BY_NAME[name.trim().toLowerCase()] ?? DEFAULT_VISUAL;
}

export function ProductsGrid() {
  const {
    categories,
    loading: categoriesLoading,
    fetching: categoriesFetching,
    error: categoriesError,
    refetch: refetchCategories,
  } = useCategories();
  // Previously this called `useAllProducts()` which selects `*` from products —
  // including the heavy `training_videos` JSONB blob (rich content + transcripts
  // for every video) just to compute category badge counts. Swapping to
  // `useProductCategoryCounts` drops the payload from megabytes to <10KB.
  const { countsByCategory, loading: productsLoading } = useProductCategoryCounts();
  const { can } = useFeatureAccess();
  const { isAdmin } = useAdmin();
  const persistCategoryOrder = useSortOrderPersister("categories");
  const canSupplementaryTraining = can(FEATURES.SUPPLEMENTARY_TRAINING);
  // Only real admins (not impersonating a tier) can reorder. The library is
  // shared across every tier — if we let impersonated views reorder we'd be
  // writing tier-specific opinions into a global sort_order. `useAdmin` already
  // returns false when impersonating, so this is the right gate.
  const canReorder = isAdmin;

  const productCountByCategory = countsByCategory;

  const topLevel = useMemo(
    () =>
      categories
        .filter((c) => c.parent_id === null && !HIDDEN_FROM_GRID_IDS.has(c.id))
        .filter(
          (c) =>
            c.id !== SUPPLEMENTARY_TRAINING_CATEGORY_ID || canSupplementaryTraining,
        )
        .sort(
          (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
        ),
    [categories, canSupplementaryTraining],
  );

  const getRolledUpCount = (categoryId: string): number => {
    const direct = productCountByCategory[categoryId] || 0;
    const childSum = getCategoryChildren(categoryId, categories).reduce(
      (sum, child) => sum + (productCountByCategory[child.id] || 0),
      0,
    );
    return direct + childSum;
  };

  // Sum counts across categories — same number as `allProducts.length` would
  // have given, but derived from the slim counts map.
  const totalProducts = Object.values(countsByCategory).reduce((s, n) => s + n, 0);
  const loading = categoriesLoading || productsLoading;
  const showSkeleton = useHeldLoading(loading && topLevel.length === 0);

  if (categoriesError && topLevel.length === 0) {
    return (
      <PageLoadError
        inline
        title="Couldn't load the product catalog. Check your connection and try again."
        retrying={categoriesFetching}
        onRetry={() => void refetchCategories()}
      />
    );
  }

  return (
    <div className="animate-fade-in">
      <p className="text-sm text-muted-foreground mb-4 sm:mb-6 max-w-3xl">
        {!categoriesLoading && (
          <span className="font-medium text-foreground">
            {topLevel.length} categor{topLevel.length !== 1 ? "ies" : "y"}
          </span>
        )}
        {!loading && totalProducts > 0 ? (
          <> · {totalProducts} product{totalProducts !== 1 ? "s" : ""} in the catalog</>
        ) : loading ? (
          <>{categoriesLoading ? "Loading catalog…" : " · loading catalog…"}</>
        ) : null}
      </p>

      {showSkeleton && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 animate-in fade-in fill-mode-both [animation-delay:250ms]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 rounded-lg border bg-muted/30 animate-pulse" />
          ))}
        </div>
      )}

      {!showSkeleton && (
      <SortableGrid
        orderedIds={topLevel.map((c) => c.id)}
        enabled={canReorder}
        onReorder={(ids) =>
          persistCategoryOrder(ids, () => {
            invalidateCategoriesCache();
            void refetchCategories();
          })
        }
      >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 items-stretch">
        {topLevel.map((category) => {
          const visual = getVisual(category.name);
          const Icon = visual.icon;
          const count = getRolledUpCount(category.id);
          const children = getCategoryChildren(category.id, categories);
          const isParent = children.length > 0;
          const isStartHere = START_HERE_IDS.has(category.id);

          return (
            <SortableItem key={category.id} id={category.id} enabled={canReorder}>
            <Link
              to={`/category/${getCategorySlug(category.name)}`}
              // a native link drag would cancel the admin long-press reorder
              draggable={!canReorder}
              aria-label={`Open ${category.name}`}
              className={cn(
                "group w-full text-left rounded-lg border border-border bg-card",
                "hover:border-primary/30 hover:shadow-md transition-all duration-200",
                "p-4 sm:p-5",
                "h-full min-h-[17.5rem] sm:min-h-[18.5rem] flex flex-col",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              )}
            >
              <div className="flex flex-1 min-h-0 items-start gap-4">
                <div
                  className={cn(
                    "shrink-0 h-12 w-12 rounded-xl flex items-center justify-center",
                    "bg-gradient-to-br shadow-md border border-white/10",
                    visual.gradient,
                    "group-hover:scale-105 transition-transform duration-200",
                  )}
                >
                  <Icon className="h-6 w-6 text-white" aria-hidden />
                </div>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <span
                    title={category.name}
                    className="font-semibold text-foreground line-clamp-2 leading-snug [overflow-wrap:anywhere]"
                  >
                    {category.name}
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {isStartHere && (
                      <Badge variant="default" className="h-5 shrink-0 px-1.5 text-[10px] font-medium">
                        Start here
                      </Badge>
                    )}
                    {isParent && (
                      <Badge variant="outline" className="h-5 shrink-0 px-1.5 text-[10px] font-normal">
                        {children.length} sub-categor{children.length !== 1 ? "ies" : "y"}
                      </Badge>
                    )}
                    {loading ? (
                      <Badge variant="secondary" className="h-5 shrink-0 px-1.5 text-[10px]">
                        …
                      </Badge>
                    ) : count === 0 ? (
                      <Badge variant="outline" className="h-5 shrink-0 px-1.5 text-[10px] font-normal text-muted-foreground">
                        Coming soon
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="h-5 shrink-0 px-1.5 text-[10px]">
                        {count} product{count !== 1 ? "s" : ""}
                      </Badge>
                    )}
                  </div>
                  <p
                    title={category.description}
                    className="mt-2 flex-1 line-clamp-4 text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere] sm:min-h-[5.25rem]"
                  >
                    {category.description}
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "mt-auto pt-3 border-t border-border/60",
                  "flex items-center justify-between gap-2",
                  "text-xs font-medium text-primary",
                )}
              >
                <span className="group-hover:underline underline-offset-2">
                  {isParent ? "Browse sub-categories" : "Browse category"}
                </span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </div>
            </Link>
            </SortableItem>
          );
        })}
      </div>
      </SortableGrid>
      )}
      {canReorder && topLevel.length > 1 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Tip: long-press any category to reorder.
        </p>
      )}
    </div>
  );
}
