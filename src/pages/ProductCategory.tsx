import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarDays, ChevronRight, GraduationCap, Sparkles } from "lucide-react";
import { LearningTrackJourneyNav } from "@/components/learning-track/LearningTrackJourneyNav";
import { ProtectedSection } from "@/components/ProtectedSection";
import { CreateModuleForm } from "@/components/admin/CreateModuleForm";
import { usePermissions } from "@/hooks/usePermissions";
import { useViewMode } from "@/components/admin/AdminViewSwitcher";
import { EnhancedSearchBar } from "@/components/EnhancedSearchBar";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { PageLayout, StructuredData } from "@/components/layout/PageLayout";
import { PageLoadError } from "@/components/PageLoadError";
import { BrandedPageHeader } from "@/components/layout/BrandedPageHeader";
import { ProductsGrid } from "@/components/category/ProductsGrid";
import { ChildCategoriesGrid } from "@/components/category/ChildCategoriesGrid";
import { getCategorySlug } from "@/utils/slugUtils";
import { useProductCategory } from "@/hooks/useProductCategory";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { FEATURES } from "@/lib/tiers";
import { supabase } from "@/integrations/supabase/client";
import {
  invalidateCategoriesCache,
  useCategories,
  useProductCategoryCounts,
  getCategoryChildren,
} from "@/hooks/useProducts";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useBatchVideoProgress } from "@/hooks/useBatchVideoProgress";
import { cn } from "@/lib/utils";

// Frozen so a future writer can't accidentally mutate the module-scope
// singleton (`productCountByChild` reads from it on every leaf-category
// render — a stray `EMPTY_COUNT_MAP[id] = n` would leak across pages).
const EMPTY_COUNT_MAP: Record<string, number> = Object.freeze({});

// Category slugs that should share the learning-track page shell — no
// BrandedPageHeader, JourneyNav rail at top, content constrained to
// max-w-3xl — so hopping between these and /learning-track/* doesn't
// jolt the user with a different layout.
const LEARNING_TRACK_LAYOUT_SLUGS = new Set([
  "core-training",
  "core-products",
  "supplementary-products",
  "supplementary-training",
]);

// Helper function to get category info for backward compatibility
function getCategoryInfo(categoryId: string) {
  const categoryInfo = {
    investment: {
      title: "Investment Products",
      description:
        "Grow your wealth with our range of investment-linked and guaranteed products",
      icon: "📈",
    },
    endowment: {
      title: "Endowment Products",
      description:
        "Balanced solutions combining savings and protection for your financial goals",
      icon: "💰",
    },
    "whole-life": {
      title: "Whole Life Products",
      description:
        "Lifelong protection with cash value accumulation and estate planning benefits",
      icon: "🛡️",
    },
    term: {
      title: "Term Products",
      description:
        "Affordable life protection for specific periods and life stages",
      icon: "⏳",
    },
    medical: {
      title: "Medical Insurance Products",
      description: "Comprehensive health protection for you and your family",
      icon: "🏥",
    },
  };

  return categoryInfo[categoryId as keyof typeof categoryInfo];
}

export default function ProductCategory() {
  const navigate = useNavigate();
  const {
    categorySlugOrId,
    categoryId,
    category,
    products: filteredProducts,
    loading,
    error,
    fetching,
    searchQuery,
    refetch,
    refetchCategories,
    handleSearch,
    handleProductClick,
    clearFilters,
  } = useProductCategory();
  // Hooks below previously sat AFTER the CMFAS / supplementary-training
  // early returns — which is a Rules of Hooks violation. If the route param
  // changed between renders such that the early return only fires on some
  // renders, React would see a different hook count and crash. Pulled all
  // hooks up here; the early-return guards now live below the hook block.
  const { can, permissionsLoading } = useFeatureAccess();
  const { isAdmin: rawIsAdmin } = usePermissions();
  const { isViewingAsUser } = useViewMode();
  const isAdmin = () => rawIsAdmin() && !isViewingAsUser;
  const useLearningTrackShell = LEARNING_TRACK_LAYOUT_SLUGS.has(
    categorySlugOrId ?? "",
  );

  // Nested categories: if the current category is a parent (has children),
  // render the children as a sub-category grid instead of products.
  const { categories: allCategories } = useCategories();
  const childCategories = useMemo(
    () => (categoryId ? getCategoryChildren(categoryId, allCategories) : []),
    [categoryId, allCategories],
  );
  const visibleChildCategories = useMemo(
    () =>
      isViewingAsUser
        ? childCategories.filter((c) => c.published !== false)
        : childCategories,
    [isViewingAsUser, childCategories],
  );
  const isParentCategory = visibleChildCategories.length > 0;
  // Only fetch the count map when we'll actually render child cards.
  // Previously this used `useAllProducts()` which selects `*` (pulling the
  // entire `training_videos` JSONB blob — rich content + transcripts — for
  // every product) just to compute counts. The slim hook does a single
  // `select('category_id')` that's typically <10KB vs. multiple MB.
  const { countsByCategory } = useProductCategoryCounts();
  const productCountByChild = isParentCategory ? countsByCategory : EMPTY_COUNT_MAP;

  // Resolve parent chain for breadcrumbs when viewing a child category
  const parentCategory = category?.parent_id
    ? allCategories.find((c) => c.id === category.parent_id)
    : undefined;

  // Filter out unpublished products when viewing as user
  const visibleProducts = useMemo(
    () =>
      isViewingAsUser
        ? filteredProducts.filter((p) => p.published !== false)
        : filteredProducts,
    [isViewingAsUser, filteredProducts],
  );

  const [createModuleOpen, setCreateModuleOpen] = useState(false);

  // Batch-fetch video completion progress for all visible products. Skip the
  // work for parent categories — they show child cards, not the products grid.
  const productIds = useMemo(
    () => (isParentCategory ? [] : visibleProducts.map((p) => p.id)),
    [isParentCategory, visibleProducts],
  );
  const videoCountsByProduct = useMemo(
    () =>
      isParentCategory
        ? {}
        : Object.fromEntries(
            // Listing query now returns `training_videos_count` (generated
            // column) instead of the heavy `training_videos` JSONB blob.
            visibleProducts.map((p) => [p.id, p.training_videos_count ?? 0]),
          ),
    [isParentCategory, visibleProducts],
  );
  const batchProgress = useBatchVideoProgress(productIds, videoCountsByProduct);
  const completionMap = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(batchProgress).map(([id, p]) => [id, p.percentage]),
      ),
    [batchProgress],
  );

  const handleEditProduct = async (
    productId: string,
    data: {
      title: string;
      description: string;
      tags: string[];
      highlights: string[];
      visible_tiers: string[] | null;
    },
  ) => {
    // `.select("id")` on every write below: an RLS-blocked update/delete comes
    // back as `error === null` with ZERO affected rows, so checking only
    // `error` reports "Module updated" for a change that never landed. An
    // empty result is a failure. Same pattern as `useProductUpdate`.
    const { data: updated, error } = await supabase
      .from("products")
      .update({
        title: data.title,
        description: data.description,
        tags: data.tags,
        highlights: data.highlights,
        visible_tiers: data.visible_tiers,
      })
      .eq("id", productId)
      .select("id");

    if (error || !updated?.length) {
      toast.error("Failed to update module", {
        description: error?.message ?? "The change wasn't saved. You may not have permission.",
      });
      console.error("Update module failed", { productId, error });
    } else {
      toast.success("Module updated");
      refetch();
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const { data: deleted, error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId)
      .select("id");

    if (error || !deleted?.length) {
      toast.error("Failed to delete module", {
        description: error?.message ?? "Nothing was deleted. You may not have permission.",
      });
      console.error("Delete module failed", { productId, error });
    } else {
      toast.success("Module deleted");
      refetch();
    }
  };

  const handleToggleProductPublish = async (
    productId: string,
    newPublished: boolean,
  ) => {
    const { data: updated, error } = await supabase
      .from("products")
      .update({ published: newPublished })
      .eq("id", productId)
      .select("id");
    if (error || !updated?.length) {
      toast.error("Failed to update product status", {
        description: error?.message ?? "The change wasn't saved. You may not have permission.",
      });
      console.error("Toggle product publish failed", { productId, error });
    } else {
      toast.success(newPublished ? "Product published" : "Product unpublished");
      refetch();
    }
  };

  const handleCategoryTitleEdit = async (newTitle: string) => {
    if (!categoryId) return;
    // Strip emoji prefix if present (e.g. "📈 Investment Products" -> "Investment Products")
    const cleanTitle = newTitle
      .replace(/^\p{Emoji_Presentation}\s*/u, "")
      .trim();
    if (!cleanTitle) return;
    const { data: updated, error } = await supabase
      .from("categories")
      .update({ name: cleanTitle })
      .eq("id", categoryId)
      .select("id");
    if (error || !updated?.length) {
      toast.error("Failed to update category title", {
        description: error?.message ?? "The change wasn't saved. You may not have permission.",
      });
      console.error("Update category title failed", { categoryId, error });
    } else {
      toast.success("Category title updated");
      refetchCategories();
    }
  };

  const handleCategoryDescriptionEdit = async (newDescription: string) => {
    if (!categoryId) return;
    const { data: updated, error } = await supabase
      .from("categories")
      .update({ description: newDescription })
      .eq("id", categoryId)
      .select("id");
    if (error || !updated?.length) {
      toast.error("Failed to update category description", {
        description: error?.message ?? "The change wasn't saved. You may not have permission.",
      });
      console.error("Update category description failed", { categoryId, error });
    } else {
      toast.success("Category description updated");
      refetchCategories();
    }
  };

  const handleTogglePublished = async () => {
    if (!categoryId) return;
    const newPublished = !category?.published;
    const { data: updated, error } = await supabase
      .from("categories")
      .update({ published: newPublished })
      .eq("id", categoryId)
      .select("id");
    if (error || !updated?.length) {
      toast.error("Failed to update publish status", {
        description: error?.message ?? "The change wasn't saved. You may not have permission.",
      });
      console.error("Toggle category publish failed", { categoryId, error });
    } else {
      toast.success(
        newPublished ? "Category published" : "Category unpublished",
      );
      invalidateCategoriesCache();
      refetchCategories();
    }
  };

  // Get category info for meta tags
  const categoryInfo = getCategoryInfo(categoryId || "");

  // Guard returns sit BELOW the hooks block (hooks must run in the same
  // order on every render). CMFAS has a dedicated page at /cmfas-exams.
  if (
    categorySlugOrId === "cmfas" ||
    category?.name?.toLowerCase() === "cmfas"
  ) {
    return <Navigate to="/cmfas-exams" replace />;
  }

  // Supplementary training is gated by its own feature key on top of `products`,
  // so explorers (and any tier without the feature) can't reach it via URL even
  // though `/category/*` itself only requires `products`.
  const isSupplementaryTraining =
    categorySlugOrId === "supplementary-training" ||
    category?.name?.toLowerCase() === "supplementary training" ||
    category?.name?.toLowerCase() === "appointment flows";
  if (
    isSupplementaryTraining &&
    !permissionsLoading &&
    !can(FEATURES.SUPPLEMENTARY_TRAINING)
  ) {
    return <Navigate to="/" replace />;
  }

  if (loading) {
    return <SkeletonLoader type="category" />;
  }

  // A failed fetch also leaves `category` undefined — say so honestly instead
  // of claiming the category doesn't exist.
  if (error) {
    return (
      <PageLoadError
        title="Couldn't load this category"
        retrying={fetching}
        onRetry={() => {
          refetchCategories();
          refetch();
        }}
        secondaryAction={
          <Button variant="ghost" size="sm" onClick={() => navigate("/categories")} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Categories
          </Button>
        }
      />
    );
  }

  if (!category) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="font-serif text-2xl font-bold mb-2">Category not found</h1>
          <p className="text-sm text-muted-foreground mb-6">
            The category <span className="font-mono">{categorySlugOrId}</span> doesn&apos;t exist.
          </p>
          <Button onClick={() => navigate("/categories")} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Categories
          </Button>
        </div>
      </div>
    );
  }

  const structuredData: StructuredData = {
    "@context": "https://schema.org" as const,
    "@type": "CollectionPage",
    name: `${categoryInfo?.title || "Product Category"} Training`,
    description:
      categoryInfo?.description ||
      "Professional financial product training resources",
    url: `${window.location.origin}${window.location.pathname}`,
    isPartOf: {
      "@type": "WebSite",
      name: "FINternship Learning Platform",
      url: window.location.origin,
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: visibleProducts.length,
      itemListElement: visibleProducts.slice(0, 10).map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Course",
          name: product.title,
          description: product.description || `Learn about ${product.title}`,
          url: `${window.location.origin}/product/${product.id}`,
          courseMode: "online",
          educationalLevel: "professional",
        },
      })),
    },
  };

  return (
    <PageLayout
      title={`${categoryInfo?.title || "Product Category"} - Training & Resources | FINternship`}
      description={`Master ${categoryInfo?.title.toLowerCase() || "products"} with comprehensive training resources. ${categoryInfo?.description || "Professional insurance and investment solutions"} featuring expert guides, training videos, and AI assistance.`}
      keywords={`${categoryInfo?.title.toLowerCase() || "products"}, financial advisor training, product knowledge, insurance training, investment education`}
      structuredData={structuredData}
      openGraph={{
        title: `${categoryInfo?.title || "Product Category"} - Training & Resources | FINternship`,
        description: `Master ${categoryInfo?.title.toLowerCase() || "products"} with comprehensive training resources and expert guidance.`,
        type: "section",
      }}
    >
      {/* Categories in LEARNING_TRACK_LAYOUT_SLUGS are Papers-taker training
          surfaces (siblings of First 60 Days / Product Mastery). Show the
          journey rail so learners see where they are and can hop to the
          other Pre-RNF phase pages, and skip the BrandedPageHeader for
          parity with the learning-track pages (PreRnf / First60Days) so
          navigating between siblings doesn't jolt the user with a different
          shell. */}
      {useLearningTrackShell ? (
        <LearningTrackJourneyNav activeKey="papers_taker" />
      ) : (
        <BrandedPageHeader
          title={category.name}
          titlePrefix={categoryInfo?.icon ? `${categoryInfo.icon} ` : undefined}
          subtitle={category.description || categoryInfo?.description}
          breadcrumbs={[
            { label: "Home", href: "/" },
            { label: "Product Categories", href: "/categories" },
            ...(parentCategory
              ? [
                  {
                    label: parentCategory.name,
                    href: `/category/${getCategorySlug(parentCategory.name)}`,
                  },
                ]
              : []),
            { label: category.name },
          ]}
          onTitleEdit={isAdmin() ? handleCategoryTitleEdit : undefined}
          onSubtitleEdit={isAdmin() ? handleCategoryDescriptionEdit : undefined}
        />
      )}

      <div
        className={cn(
          "mx-auto px-2 sm:px-4 md:px-6 py-2 sm:py-4 md:py-8",
          useLearningTrackShell && "max-w-3xl sm:px-0 md:px-0 pt-4 pb-10",
        )}
      >
        {/* Sibling-page nav — mirrors the 3-card pattern used on First 60
            Days / Assignments / Product Mastery hubs so every Pre-RNF
            training surface (Core Training, Core Products, Supplementary
            Products / Training) lets learners hop between CMFAS, First 60
            Days, and Product Mastery. */}
        {/* Hidden on phones: the three cards pushed the product list ~400px down, and Exams,
            Learning and the stage bar above already reach all three. */}
        {useLearningTrackShell && (
          <div className="hidden sm:block mb-6 space-y-2.5">
            <Link
              to="/cmfas-exams"
              className="group relative flex items-center gap-3 sm:gap-4 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-3 sm:p-5 transition-all hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">Required</p>
                <h3 className="text-sm sm:text-base font-bold font-serif leading-snug">CMFAS Exams</h3>
                <p className="text-xs text-muted-foreground line-clamp-1">Study modules, videos, and the AI tutor that prepare you to clear the papers.</p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>

            <Link
              to="/learning-track/first-60-days"
              className="group relative flex items-center gap-3 sm:gap-4 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-3 sm:p-5 transition-all hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <CalendarDays className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">Required</p>
                <h3 className="text-sm sm:text-base font-bold font-serif leading-snug">First 60 Days</h3>
                <p className="text-xs text-muted-foreground line-clamp-1">The day-by-day curriculum that builds your foundation as a financial consultant.</p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>

            <Link
              to="/learning-track/product-mastery"
              className="group relative flex items-center gap-3 sm:gap-4 rounded-2xl border border-border/60 bg-gradient-to-r from-muted/40 via-muted/20 to-transparent p-3 sm:p-5 transition-all hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary">
                <Sparkles className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Optional</p>
                <h3 className="text-sm sm:text-base font-bold font-serif leading-snug">Product Mastery Track</h3>
                <p className="text-xs text-muted-foreground line-clamp-1">7 weeks, one core product per week. Five days per product, 10-question quiz per day.</p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          </div>
        )}

        {/* Draft Banner */}
        {isAdmin() && category.published === false && (
          <div className="mb-3 sm:mb-6 flex items-center justify-between rounded-lg border border-dashed border-muted-foreground/30 bg-muted/50 px-3 sm:px-4 py-2 sm:py-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
              <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Draft: only visible to admins</span>
            </div>
            <div className="flex items-center gap-2">
              <Label
                htmlFor="category-publish-toggle"
                className="text-xs sm:text-sm cursor-pointer text-muted-foreground hidden sm:inline"
              >
                Published
              </Label>
              <Switch
                id="category-publish-toggle"
                checked={category.published ?? false}
                onCheckedChange={handleTogglePublished}
              />
            </div>
          </div>
        )}

        {/* Sticky Search + admin new module (hidden when showing sub-categories).
            The offset is `top-[57px] md:top-12`, not `top-0`: top-0 pinned this
            where the app header already sits, so once you scrolled, 40px of the
            search box sat under the header and the box was not clickable at all.
            57px is the mobile header, 48px (h-12) the desktop one; z stays below
            the header's z-40. */}
        {!isParentCategory && (
          <div className="mb-3 sm:mb-6 md:mb-8 tuck-with-nav sticky top-[57px] md:top-12 z-20 bg-background/95 backdrop-blur-sm -mx-2 sm:-mx-4 md:-mx-6 px-2 sm:px-4 md:px-6 py-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
              <div className="min-w-0 flex-1">
                <EnhancedSearchBar
                  onSearch={handleSearch}
                  placeholder={`Search ${category.name.toLowerCase()}...`}
                />
              </div>
              {isAdmin() && categoryId && (
                <Button
                  type="button"
                  className="h-11 w-full shrink-0 gap-2 sm:h-10 sm:w-auto"
                  onClick={() => setCreateModuleOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  New module
                </Button>
              )}
            </div>
          </div>
        )}

        {isParentCategory ? (
          <ChildCategoriesGrid
            parentName={category.name}
            subCategories={visibleChildCategories}
            productCounts={productCountByChild}
            onReorderSaved={refetchCategories}
          />
        ) : (
          <ProductsGrid
            products={visibleProducts}
            categoryName={category.name}
            onProductClick={handleProductClick}
            onClearFilters={clearFilters}
            onEditProduct={handleEditProduct}
            onDeleteProduct={handleDeleteProduct}
            onTogglePublish={handleToggleProductPublish}
            onNestingChange={refetch}
            onReorderSaved={refetch}
            completionMap={completionMap}
            searchQuery={searchQuery}
          />
        )}

        {isAdmin() && categoryId && (
          <Sheet open={createModuleOpen} onOpenChange={setCreateModuleOpen}>
            <SheetContent
              side="right"
              className="flex w-full flex-col gap-0 sm:max-w-md overflow-y-auto data-[state=open]:duration-300"
            >
              <SheetHeader className="text-left">
                <SheetTitle>Create new module</SheetTitle>
                <SheetDescription>
                  You can add training content after creating it.
                </SheetDescription>
              </SheetHeader>
              <CreateModuleForm
                categoryId={categoryId}
                variant="embedded"
                onModuleCreated={refetch}
                onEmbeddedClose={() => setCreateModuleOpen(false)}
              />
            </SheetContent>
          </Sheet>
        )}
      </div>
    </PageLayout>
  );
}
