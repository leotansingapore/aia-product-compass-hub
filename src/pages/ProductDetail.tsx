import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Eye, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { ProductHeader } from "@/components/product-detail/ProductHeader";
import { ProductUsefulLinks } from "@/components/product-detail/ProductUsefulLinks";
import {
  ProductMasteryCallout,
  getProductMasteryWeek,
} from "@/components/product-mastery/ProductMasteryCallout";

import { FloatingAIChat } from "@/components/product-detail/FloatingAIChat";
import { ProductSyncButton } from "@/components/product-detail/ProductSyncButton";
import { ProductModuleCourseLayout, type ProductExtraTab } from "@/components/product-detail/ProductModuleCourseLayout";
import UccSalesInfo from "@/components/product-detail/UccSalesInfo";
import { ProductContinueLearning } from "@/components/product-detail/ProductContinueLearning";
import { SubModulesSection } from "@/components/product-detail/SubModulesSection";
import { VideoEditingInterface } from "@/components/video-editing/VideoEditingInterface";
import { moduleIdToProductId } from "@/data/cmfasModuleData";
import { useVideoManagement } from "@/hooks/useVideoManagement";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { BookmarkButton } from "@/components/BookmarkButton";
import { LessonProgressChip } from "@/components/product-detail/LessonProgressChip";
import { PersonalNotes } from "@/components/PersonalNotes";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ProtectedSection } from "@/components/ProtectedSection";
import { ProtectedPage } from "@/components/ProtectedPage";
import { RequireProductTier } from "@/components/RequireProductTier";
import { PageLoadError } from "@/components/PageLoadError";
import { PageLayout } from "@/components/layout/PageLayout";
import { useProductDetail } from "@/hooks/useProductDetail";
import { useAdmin } from "@/hooks/useAdmin";
import type { TrainingVideo } from "@/hooks/useProducts";
import { getVideoSlug } from "@/utils/slugUtils";
import { countUsefulLinks } from "@/lib/useful-links";

const PRODUCTS_WITH_EXAMS = new Set([
  'pro-achiever', 'core-pro-achiever',
  'platinum-wealth-venture', 'core-platinum-wealth-venture',
  'healthshield-gold-max', 'core-healthshield-gold-max',
  'pro-lifetime-protector', 'core-pro-lifetime-protector',
  'solitaire-pa', 'core-solitaire-pa',
  'ultimate-critical-cover', 'core-ultimate-critical-cover',
]);
const PRODUCTS_WITH_STUDY = new Set([
  'pro-achiever', 'core-pro-achiever',
  'platinum-wealth-venture', 'core-platinum-wealth-venture',
  'healthshield-gold-max', 'core-healthshield-gold-max',
  'pro-lifetime-protector', 'core-pro-lifetime-protector',
  'solitaire-pa', 'core-solitaire-pa',
  'ultimate-critical-cover', 'core-ultimate-critical-cover',
]);

// Map core product IDs to their original slug for study/exam routes
const getOriginalSlug = (id: string) => id.replace(/^core-/, '');

// Legacy Supplementary-category product slugs → their Core Products twin.
// The Supplementary duplicates are unpublished; redirect any stale links so
// learners land on the canonical Core version (which also credits the
// leaderboard). Study pages keep their own `/study` routes — only bare
// `/product/<legacy>` and `/product/<legacy>/<pageId>` redirect.
const LEGACY_TO_CORE_SLUG: Record<string, string> = {
  'pro-achiever': 'core-pro-achiever',
  'pro-lifetime-protector': 'core-pro-lifetime-protector',
  'platinum-wealth-venture': 'core-platinum-wealth-venture',
  'healthshield-gold-max': 'core-healthshield-gold-max',
  'solitaire-pa': 'core-solitaire-pa',
  'ultimate-critical-cover': 'core-ultimate-critical-cover',
};

// CMFAS lesson products — surface the ActionStepsEditor only for these.
const CMFAS_PRODUCT_IDS = new Set<string>(Object.values(moduleIdToProductId));

// Product slugs that get a "Sales info" sales-cheatsheet tab in addition to
// the standard course-content/resources/my-notes tabs.
const UCC_PRODUCT_IDS = new Set<string>([
  'ultimate-critical-cover',
  'core-ultimate-critical-cover',
]);

function getProductExtraTabs(productId: string): ProductExtraTab[] {
  if (UCC_PRODUCT_IDS.has(productId)) {
    return [
      {
        value: 'sales-info',
        label: 'Sales info',
        content: <UccSalesInfo />,
      },
    ];
  }
  return [];
}

export default function ProductDetail() {
  const {
    product,
    loading,
    error,
    retry,
    fetching,
    productId,
    handleUpdate,
    handleBack,
    breadcrumbs,
    categoryName
  } = useProductDetail();

  const { productSlugOrId, pageId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin } = useAdmin();
  // Admins read the lesson like a learner first; Edit (?edit=1) switches to the editor (triage design call 3).
  // In the URL, not state: opening the editor moves to the first lesson's route, which remounts this page.
  const [searchParams, setSearchParams] = useSearchParams();
  const editing = searchParams.get("edit") === "1";
  const isAdminMode = isAdmin && editing;
  // Reorders, new folders and unsaved edits live in the editor, so closing it loses them: ask first.
  const [editorPending, setEditorPending] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  useEffect(() => {
    if (!isAdminMode || !editorPending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isAdminMode, editorPending]);

  const coreRedirect = productSlugOrId ? LEGACY_TO_CORE_SLUG[productSlugOrId] : undefined;

  useEffect(() => {
    if (coreRedirect) {
      const dest = pageId ? `/product/${coreRedirect}/${pageId}` : `/product/${coreRedirect}`;
      navigate(dest, { replace: true });
    }
  }, [coreRedirect, pageId, navigate]);

  const [editingIndexFromUrl, setEditingIndexFromUrl] = useState<number | null>(null);


  // Video management setup for admins - auto-syncs to AI knowledge base after save
  const handleVideoSave = useCallback(async (updatedVideos: TrainingVideo[]) => {
    await handleUpdate('training_videos', updatedVideos);
    
    // Auto-sync to AI knowledge base (fire-and-forget, admin only)
    if (isAdminMode && product?.id) {
      toast({ title: "Syncing training videos to AI…" });
      supabase.functions.invoke("process-knowledge", {
        body: { action: "sync_training_videos", product_id: product.id },
      }).then(({ data, error }) => {
        if (error) throw error;
        toast({ title: "AI knowledge base updated ✓", description: `${data?.chunks_created ?? 0} chunks synced` });
      }).catch((e: any) => {
        console.error("Auto-sync to AI failed:", e);
        toast({ title: "AI sync failed", description: e.message, variant: "destructive" });
      });
    }
  }, [handleUpdate, isAdminMode, product?.id]);

  const videoManagement = useVideoManagement({
    initialVideos: product?.training_videos || [],
    onSave: handleVideoSave,
    productId: product?.id
  });

  const existingCategories = Array.from(
    new Set(
      (product?.training_videos || [])
        .map(v => v.category)
        .filter(Boolean)
    )
  );

  // Update URL when editing index changes in admin mode
  const handleEditingIndexChange = (index: number | null) => {
    const currentVideos = videoManagement.editVideos.length > 0 
      ? videoManagement.editVideos 
      : product?.training_videos || [];
      
    if (isAdminMode && currentVideos.length > 0) {
      if (index !== null && currentVideos[index]) {
        const video = currentVideos[index];
        const slug = getVideoSlug(video.title);
        navigate(`/product/${productSlugOrId}/${slug}${location.search}`, { replace: true });
      } else {
        navigate(`/product/${productSlugOrId}${location.search}`, { replace: true });
      }
    }
    setEditingIndexFromUrl(index);
  };

  // Resolve the URL slug to an editing index when the URL/product loads.
  // Deliberately NOT depending on `videoManagement.editVideos` — every local
  // edit (adding a resource link, typing a title, etc.) mutates editVideos,
  // which would re-run this effect. If an in-flight edit lands while pageId
  // resolves to -1 for a beat (e.g., user renames a page whose slug hasn't
  // been committed to the URL yet), we'd then hit the `else if` auto-redirect
  // and boot the admin back to the first page mid-edit.
  useEffect(() => {
    if (!isAdminMode) return;
    const serverVideos = product?.training_videos || [];
    if (serverVideos.length === 0) return;

    if (pageId) {
      const index = serverVideos.findIndex(v => getVideoSlug(v.title) === pageId);
      if (index !== -1) {
        setEditingIndexFromUrl(prev => (prev === index ? prev : index));
      }
    } else if (editingIndexFromUrl === null) {
      const firstVideo = serverVideos[0];
      const slug = getVideoSlug(firstVideo.title);
      navigate(`/product/${productSlugOrId}/${slug}${location.search}`, { replace: true });
      setEditingIndexFromUrl(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, isAdminMode, productSlugOrId, navigate, product?.training_videos?.length]);

  // Memoized so this isn't recalculated on every parent render (e.g. each
  // keystroke in the AI chat input would re-walk the folder structure).
  const resourceCount = useMemo(() => countUsefulLinks(product?.useful_links), [product?.useful_links]);

  if (loading) {
    return <SkeletonLoader type="product" />;
  }

  // The fetch failed — don't tell the learner the course doesn't exist.
  if (error) {
    return (
      <PageLayout
        title="Couldn't load this module | FINternship"
        description="The module could not be loaded."
      >
        <PageLoadError
          title="Couldn't load this module"
          retrying={fetching}
          onRetry={() => retry()}
          secondaryAction={
            <Button variant="ghost" size="sm" onClick={handleBack}>
              Return to Dashboard
            </Button>
          }
        />
      </PageLayout>
    );
  }

  if (!product) {
    return (
      <PageLayout
        title="Product Not Found | FINternship"
        description="The requested product could not be found."
      >
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Product Not Found</h1>
            <Button onClick={handleBack}>Return to Dashboard</Button>
          </div>
        </div>
      </PageLayout>
    );
  }

  const hasStudyProduct = PRODUCTS_WITH_STUDY.has(product.id);
  const hasExamProduct = PRODUCTS_WITH_EXAMS.has(product.id);
  const showContinueLearning = hasStudyProduct || hasExamProduct;
  const continueOriginalSlug = getOriginalSlug(product.id);
  const setEditing = (on: boolean) =>
    setSearchParams(
      (p) => {
        if (on) p.set("edit", "1");
        else p.delete("edit");
        return p;
      },
      { replace: true },
    );
  const toggleEditing = () => {
    if (editing && editorPending) setConfirmDiscard(true);
    else setEditing(!editing);
  };
  const discardAndClose = () => {
    videoManagement.handleCancel();
    setEditorPending(false);
    setEditing(false);
  };
  const editLabel = (
    <>
      {editing ? <Eye className="mr-1.5 h-4 w-4" /> : <Pencil className="mr-1.5 h-4 w-4" />}
      {editing ? "Done editing" : "Edit"}
    </>
  );

  return (
    <ProtectedPage pageId="product-detail">
      {/* `pageId` above is a page-level flag; this is the per-product
          `visible_tiers` allow-list that the category grid already filters on. */}
      <RequireProductTier visibleTiers={product.visible_tiers}>
      <PageLayout
        title={`${product?.title || 'Product Details'} - FINternship Learning Platform`}
        description={`Learn about ${product?.title || 'this product'} - ${product?.description || 'Complete product information including benefits, features, training videos, and AI assistance for financial advisors.'}`}
      >
        <ProductHeader
          productTitle={product.title}
          categoryName={categoryName}
          description={product.description || ''}
          breadcrumbs={breadcrumbs}
          actions={
            <>
              {!isAdminMode && (
                <LessonProgressChip
                  productId={product.id}
                  totalLessons={product?.training_videos?.length ?? 0}
                  onDarkSurface
                />
              )}
              {isAdminMode && (
                <ProductSyncButton
                  productId={product.id}
                  productName={product.title}
                  onDarkSurface
                />
              )}
              {isAdmin && (
                <Button variant="heroOutline" size="sm" className="font-medium" onClick={toggleEditing}>
                  {editLabel}
                </Button>
              )}
              <BookmarkButton productId={product.id} onDarkSurface />
            </>
          }
          onTitleEdit={isAdminMode ? (newTitle) => handleUpdate('title', newTitle) : undefined}
          onDescriptionEdit={isAdminMode ? (newDesc) => handleUpdate('description', newDesc) : undefined}
        />
        
        <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Close the editor without saving?</AlertDialogTitle>
              <AlertDialogDescription>
                Some changes are not saved yet, such as a new order or a new folder. Keep editing to save them, or discard them.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={discardAndClose}>
                Discard changes
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Floating AI Assistant Chat - outside containing div to ensure fixed positioning works */}
        <FloatingAIChat
          productId={product.id}
          productName={product.title}
        />

        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-4 md:py-8 md:pb-10 animate-fade-in">
          {/* The hero (and its Edit button) is hidden on phones. */}
          {isAdmin && (
            <div className="flex justify-end sm:hidden">
              <Button variant="outline" size="sm" className="min-h-10 font-medium" onClick={toggleEditing}>
                {editLabel}
              </Button>
            </div>
          )}

          {/* Product Mastery Track callout — only on core products */}
          {getProductMasteryWeek(productSlugOrId) !== undefined && (
            <div className="pt-4 sm:pt-2">
              <ProductMasteryCallout productSlug={productSlugOrId} />
            </div>
          )}

          {/* Training Videos Section */}
          <ProtectedSection sectionId="product_videos">
            <div className="pt-4 sm:pt-8">
              {isAdminMode ? (
                <ErrorBoundary>
                  <VideoEditingInterface
                    editVideos={videoManagement.editVideos}
                    editingIndex={editingIndexFromUrl ?? videoManagement.editingIndex}
                    newVideo={videoManagement.newVideo}
                    saving={videoManagement.saving}
                    existingCategories={existingCategories}
                    hasContentChanges={videoManagement.hasContentChanges}
                    onEditingIndexChange={handleEditingIndexChange}
                    onUpdateVideo={videoManagement.updateVideo}
                    onSetEditVideos={videoManagement.setEditVideos}
                    onRemoveVideo={videoManagement.removeVideo}
                    onMoveVideo={videoManagement.moveVideo}
                    onNewVideoChange={videoManagement.setNewVideo}
                    onAddVideo={videoManagement.addVideo}
                    onAddQuiz={videoManagement.addQuiz}
                    onAddAssignment={videoManagement.addAssignment}
                    onSave={videoManagement.handleSave}
                    onCancel={() => videoManagement.handleCancel()}
                    onCreateCategory={videoManagement.addEmptyFolder}
                    showActionSteps={product ? CMFAS_PRODUCT_IDS.has(product.id) : false}
                    onPendingChange={setEditorPending}
                  />
                </ErrorBoundary>
              ) : (
                <ProductModuleCourseLayout
                  productId={product.id}
                  productTitle={product.title}
                  videos={product?.training_videos || []}
                  defaultTab="course-content"
                  hasStudy={hasStudyProduct}
                  hasExam={hasExamProduct}
                  originalSlug={continueOriginalSlug}
                  resourceCount={resourceCount}
                  extraTabs={getProductExtraTabs(product.id)}
                  activeLessonSlug={pageId}
                  onActiveLessonChange={(slug) => {
                    if (slug && slug !== pageId) {
                      // Keep ?tab= and ?q= when moving between lessons.
                      navigate(`/product/${productSlugOrId}/${slug}${location.search}`, { replace: true });
                    }
                  }}
                  tabResources={
                    <ProductUsefulLinks
                      links={product.useful_links || []}
                      onUpdate={handleUpdate}
                      productId={productId}
                    />
                  }
                  tabMyNotes={
                    <ProtectedSection sectionId="product_notes">
                      <PersonalNotes productId={product.id} />
                    </ProtectedSection>
                  }
                />
              )}
            </div>
          </ProtectedSection>

          {showContinueLearning && (
            <ProductContinueLearning
              variant="card"
              hasStudy={hasStudyProduct}
              hasExam={hasExamProduct}
              originalSlug={continueOriginalSlug}
            />
          )}

          {/* Sub-modules Section */}
          <SubModulesSection parentProductId={product.id} />

        </div>
      </PageLayout>
      </RequireProductTier>
    </ProtectedPage>
  );
}