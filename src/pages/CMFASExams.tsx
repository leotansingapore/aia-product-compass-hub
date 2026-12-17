import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ExternalLink, EyeOff, MoreVertical, Plus, Settings } from "lucide-react";
import { toast } from "sonner";

import { PageLayout, StructuredData } from "@/components/layout/PageLayout";
import { ProtectedPage } from "@/components/ProtectedPage";
import { SkeletonLoader } from "@/components/SkeletonLoader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { LearningTrackJourneyNav } from "@/components/learning-track/LearningTrackJourneyNav";
import { CMFASWorkspaceBackdrop } from "@/components/cmfas/CMFASWorkspaceBackdrop";
import {
  CMFASWorkspaceTabs,
  buildNavSpec,
  type WorkspaceMode,
} from "@/components/cmfas/CMFASWorkspaceNav";
import { CMFASHubChatFAB } from "@/components/cmfas/CMFASHubChatFAB";
import { StudyDeskView } from "@/components/cmfas/workspace-views/StudyDeskView";
import { READY_STEP_IDS } from "@/components/cmfas/workspace-views/getReadyData";
import { PapersView } from "@/components/cmfas/workspace-views/PapersView";
import { PracticeView } from "@/components/cmfas/workspace-views/PracticeView";
import { LockedSectionView } from "@/components/cmfas/workspace-views/LockedSectionView";
import { StudyTipsView } from "@/components/cmfas/workspace-views/StudyTipsView";
import { SyllabusView } from "@/components/cmfas/workspace-views/SyllabusView";
import { BookExamView } from "@/components/cmfas/workspace-views/BookExamView";
import { cmfasRoom } from "@/components/cmfas/cmfasTheme";
import { CreateModuleForm } from "@/components/admin/CreateModuleForm";

import { useChecklistProgress } from "@/hooks/useChecklistProgress";
import { useCategories, invalidateCategoriesCache } from "@/hooks/useProducts";
import { usePermissions } from "@/hooks/usePermissions";
import { useUserTier } from "@/hooks/useUserTier";
import { useViewMode } from "@/components/admin/AdminViewSwitcher";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const WORKSPACE_MODES: WorkspaceMode[] = ["today", "lecture-videos", "practice", "study-tips", "syllabus", "book-exam"];

/** Legacy slug aliases — bookmarks of the old `/cmfas-exams/papers` URL should
 *  still resolve. Looked up before the `isWorkspaceMode` check. */
const LEGACY_PATH_ALIASES: Record<string, WorkspaceMode> = {
  papers: "lecture-videos",
};

function isWorkspaceMode(value: string | null | undefined): value is WorkspaceMode {
  return value != null && (WORKSPACE_MODES as string[]).includes(value);
}

export default function CMFASExams() {
  const navigate = useNavigate();
  const { isAdmin } = usePermissions();
  const { tier } = useUserTier();
  const { isViewingAsUser } = useViewMode();
  const isAdminUser = isAdmin() && !isViewingAsUser;

  const [searchParams, setSearchParams] = useSearchParams();
  /** Workspace mode now lives in the URL path: `/cmfas-exams/:workspaceMode`.
   *  Bare `/cmfas-exams` resolves to the default "today" study desk. */
  const { workspaceMode: pathMode } = useParams<{ workspaceMode?: string }>();

  // Resolve CMFAS category (for admin publish/edit) ---------------------------
  const { categories, loading: categoriesLoading, refetch: refetchCategories } = useCategories();
  const cmfasCategory = useMemo(
    () => categories.find((c) => c.name.toLowerCase() === "cmfas"),
    [categories],
  );
  const categoryId = cmfasCategory?.id;

  // Ready-checklist progress --------------------------------------------------
  const { isItemCompleted, hasHydrated: checklistHydrated } = useChecklistProgress();
  const readyProgress = useMemo(() => {
    const done = READY_STEP_IDS.filter((id) => isItemCompleted(id)).length;
    return { done, total: READY_STEP_IDS.length };
  }, [isItemCompleted]);
  const readyComplete = readyProgress.done >= readyProgress.total;
  // Step 3 sets up CMFAS Prep, so the question bank opens there; lecture videos wait for all 5.
  const questionBankOpen = readyComplete || isItemCompleted("access-question-bank");

  /** Bare `/cmfas-exams` lands on Setup (study desk) until onboarding is
   *  complete, then flips to Study tips — the daily-use surface. Mirrors the
   *  nav-rail reorder so the rail and the landing page stay in sync. */
  const defaultWorkspaceMode: WorkspaceMode = readyComplete ? "study-tips" : "today";
  const activeMode: WorkspaceMode = isWorkspaceMode(pathMode) ? pathMode : defaultWorkspaceMode;

  // Legacy back-compat: bookmarks of `/cmfas-exams?mode=papers` (and friends)
  // land here from before unique URLs existed. Rewrite to the matching
  // path-based URL so the address bar reflects the page the learner is on.
  useEffect(() => {
    const legacyMode = searchParams.get("mode");
    if (!legacyMode) return;
    // `?mode=ready` was retired as a surface — strip it.
    if (legacyMode === "ready") {
      const next = new URLSearchParams(searchParams);
      next.delete("mode");
      setSearchParams(next, { replace: true });
      return;
    }
    const resolved: WorkspaceMode | null = isWorkspaceMode(legacyMode)
      ? legacyMode
      : (LEGACY_PATH_ALIASES[legacyMode] ?? null);
    if (resolved) {
      const next = new URLSearchParams(searchParams);
      next.delete("mode");
      const qs = next.toString();
      const target =
        resolved === defaultWorkspaceMode
          ? `/cmfas-exams${qs ? `?${qs}` : ""}`
          : `/cmfas-exams/${resolved}${qs ? `?${qs}` : ""}`;
      navigate(target, { replace: true });
    }
  }, [searchParams, setSearchParams, navigate, defaultWorkspaceMode]);

  /** Navigate to a workspace mode. Used by the tabs and by in-app links. */
  const setMode = useCallback(
    (mode: WorkspaceMode) => {
      const path =
        mode === defaultWorkspaceMode ? "/cmfas-exams" : `/cmfas-exams/${mode}`;
      navigate(path, { replace: true });
    },
    [navigate, defaultWorkspaceMode],
  );

  // Admin: publish-toggle on the CMFAS category ------------------------------
  const [createModuleOpen, setCreateModuleOpen] = useState(false);

  const handleTogglePublished = async () => {
    if (!categoryId || !cmfasCategory) return;
    const next = !cmfasCategory.published;
    // `.select("id")`: an RLS-blocked update returns `error === null` with zero
    // affected rows, so an error-only check would toast success for a change
    // that never landed.
    const { data: updated, error } = await supabase
      .from("categories")
      .update({ published: next })
      .eq("id", categoryId)
      .select("id");
    if (error || !updated?.length) {
      toast.error("Failed to update publish status", {
        description: error?.message ?? "The change wasn't saved. You may not have permission.",
      });
      console.error("Toggle CMFAS category publish failed", { categoryId, error });
      return;
    }
    toast.success(next ? "Category published" : "Category unpublished");
    invalidateCategoriesCache();
    refetchCategories();
  };

  // Nav spec + locked-click handler ------------------------------------------
  const navGroups = useMemo(
    () => buildNavSpec({ readyProgress, readyComplete, questionBankOpen }),
    [readyProgress, readyComplete, questionBankOpen],
  );
  // Legacy aliases (`/cmfas-exams/papers` -> `/cmfas-exams/lecture-videos`) and
  // unknown path segments. Aliases redirect to the canonical URL; unknown
  // segments silently rewrite to the study desk.
  useEffect(() => {
    if (pathMode == null) return;
    const alias = LEGACY_PATH_ALIASES[pathMode];
    if (alias) {
      navigate(`/cmfas-exams/${alias}`, { replace: true });
      return;
    }
    if (!isWorkspaceMode(pathMode)) {
      navigate("/cmfas-exams", { replace: true });
    }
  }, [pathMode, navigate]);

  // Loading / missing category ----------------------------------------------
  const structuredData: StructuredData = {
    "@context": "https://schema.org" as const,
    "@type": "Course",
    name: "CMFAS Exam Preparation",
    description:
      "Comprehensive CMFAS exam preparation materials including modules M9, M9A, HI, RES5, practice tests, and study materials.",
    url: `${window.location.origin}${window.location.pathname}`,
    courseMode: "online",
    educationalLevel: "professional",
  };

  if (categoriesLoading) {
    return (
      <PageLayout
        title="CMFAS Exam Preparation | FINternship"
        description="Prepare for your CMFAS exams with structured modules, videos, and AI tutoring."
        className={cn("min-h-screen min-h-dvh", cmfasRoom.canvas, cmfasRoom.text)}
      >
        <div className="mx-auto max-w-7xl px-3 sm:px-4 md:px-6 py-6">
          <SkeletonLoader type="category" />
        </div>
      </PageLayout>
    );
  }

  if (!cmfasCategory) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">CMFAS category not found</h1>
          <p className="text-muted-foreground mb-4">
            Expected a category named "CMFAS" in the database but none was found.
          </p>
          <button onClick={() => navigate("/")} className="text-primary hover:underline">
            Go back to home
          </button>
        </div>
      </div>
    );
  }

  const renderActiveView = () => {
    // A locked tab says so in place, with a button back to Get ready.
    if (
      (activeMode === "practice" && !questionBankOpen) ||
      (activeMode === "lecture-videos" && !readyComplete)
    ) {
      // Before progress loads every step reads as not done: a finished learner would see "0 of 5".
      if (!checklistHydrated) return <SkeletonLoader type="card" />;
      return (
        <LockedSectionView
          section={activeMode}
          isStepDone={isItemCompleted}
          onContinue={() => setMode("today")}
        />
      );
    }
    switch (activeMode) {
      case "study-tips":
        return <StudyTipsView />;
      case "practice":
        return <PracticeView />;
      case "lecture-videos":
        return <PapersView />;
      case "syllabus":
        return <SyllabusView />;
      case "book-exam":
        return <BookExamView />;
      default:
        return <StudyDeskView onSelectWorkspaceMode={setMode} />;
    }
  };

  return (
    <ProtectedPage pageId="cmfas-exams">
      <PageLayout
        title="CMFAS Exam Preparation - FINternship"
        description="Prepare for CMFAS M9, M9A, HI, RES5 with modules, question bank, AI tutor, and focus tooling."
        keywords="CMFAS exam, capital markets, financial advisory, certification, exam preparation"
        structuredData={structuredData}
        className={cn(
          "flex md:min-h-dvh flex-col",
          "lg:h-[calc(100dvh-3.5rem)] lg:max-h-[calc(100dvh-3.5rem)] lg:min-h-0 lg:overflow-hidden",
          cmfasRoom.canvas,
          cmfasRoom.text,
        )}
      >
        <LearningTrackJourneyNav activeKey="papers_taker" />
        <div
          className={cn(
            "relative flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden",
            cmfasRoom.canvas,
            cmfasRoom.text,
          )}
        >
          <CMFASWorkspaceBackdrop />

          {/* Admin draft banner — pinned above the workspace */}
          {isAdminUser && cmfasCategory.published === false && (
            <div
              className={cn(
                "relative z-20 flex items-center justify-between gap-3 border-b px-4 py-2",
                cmfasRoom.brassBorderSoft,
                "bg-card/90 backdrop-blur-sm",
              )}
            >
              <div className={cn("flex items-center gap-2 text-xs", cmfasRoom.textMuted)}>
                <EyeOff className="h-3.5 w-3.5" />
                <span>Draft: only visible to admins</span>
              </div>
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="cmfas-publish-toggle"
                  className={cn("hidden text-xs sm:inline", cmfasRoom.textMuted)}
                >
                  Published
                </Label>
                <Switch
                  id="cmfas-publish-toggle"
                  checked={cmfasCategory.published ?? false}
                  onCheckedChange={handleTogglePublished}
                />
              </div>
            </div>
          )}

          {/* Workspace header: study tip, then the section tabs sitting on the bottom border */}
          <header
            className={cn(
              "relative z-20 shrink-0 border-b bg-card/90 backdrop-blur-sm",
              cmfasRoom.brassBorderSoft,
            )}
          >
            <div className="mx-auto w-full max-w-[min(100%,80rem)] px-4 sm:px-6 md:px-10">
              <div className="flex flex-col items-start gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                {/* Telling a learner to drill questions while the question bank is still locked reads as a contradiction. */}
                {questionBankOpen && (
                  <p className={cn("max-w-[75ch] text-xs leading-relaxed sm:text-sm", cmfasRoom.textMuted)}>
                    <span className={cn("font-semibold", cmfasRoom.text)}>Drill questions, not videos.</span>{" "}
                    The fastest way to pass is to spam practice questions and read the explanation after each one. Skip the lecture videos and reading the textbook cover to cover.
                  </p>
                )}
                <div className="flex shrink-0 flex-wrap gap-2">
                  {/* Licensed consultants come here to drill the products they sell, not to start the exam path. */}
                  {tier === "post_rnf" && (
                    <Link
                      to="/library/question-banks"
                      className={cn(
                        "inline-flex h-9 shrink-0 items-center rounded-md border px-3 text-xs font-semibold transition-colors",
                        cmfasRoom.brassBorder,
                        cmfasRoom.brassText,
                        "bg-card hover:bg-primary/10",
                      )}
                    >
                      Product question banks
                    </Link>
                  )}
                  <a
                    href="https://app.cmfas-exams-prep.com/login"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors",
                      cmfasRoom.brassBorder,
                      cmfasRoom.brassText,
                      "bg-card hover:bg-primary/10",
                    )}
                  >
                    Practise on CMFAS Prep
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </div>
              </div>
              <div className="-ml-3 mt-2 flex items-center gap-3">
                <CMFASWorkspaceTabs
                  groups={navGroups}
                  activeMode={activeMode}
                  onModeChange={setMode}
                />
                {isAdminUser && categoryId && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        // h-11 on mobile (44px WCAG), compact h-8 on sm+.
                        className={cn("h-11 shrink-0 gap-1.5 touch-manipulation sm:h-8", cmfasRoom.brassBorder, cmfasRoom.text)}
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                        Admin
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52 bg-background z-50">
                      <DropdownMenuItem asChild className="cursor-pointer">
                        <Link to="/cmfas-exams/manage">
                          <Settings className="mr-2 h-4 w-4" />
                          Manage content
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={() => setCreateModuleOpen(true)}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        New module
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="cursor-pointer"
                        onClick={handleTogglePublished}
                      >
                        {cmfasCategory.published
                          ? "Unpublish category"
                          : "Publish category"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
          </header>

          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
            <main
              className={cn(
                "relative min-h-0 min-w-0 flex-1",
                activeMode === "today"
                  ? "overflow-y-auto lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden"
                  : "overflow-y-auto",
              )}
            >
              <div
                className={cn(
                  "relative mx-auto w-full max-w-[min(100%,80rem)]",
                  "px-4 pt-5 sm:px-6 md:px-10 lg:pt-6",
                  activeMode === "today"
                    ? "flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden pb-6"
                    : "pb-10",
                )}
              >
                {renderActiveView()}
              </div>
            </main>
          </div>
        </div>

        {isAdminUser && categoryId && (
          <Sheet open={createModuleOpen} onOpenChange={setCreateModuleOpen}>
            <SheetContent
              side="right"
              className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md data-[state=open]:duration-300"
            >
              <SheetHeader className="text-left">
                <SheetTitle>Create new module</SheetTitle>
                <SheetDescription>
                  You can add videos, quizzes, and content on the next screen.
                </SheetDescription>
              </SheetHeader>
              <CreateModuleForm
                categoryId={categoryId}
                variant="embedded"
                onModuleCreated={refetchCategories}
                onEmbeddedClose={() => setCreateModuleOpen(false)}
                getModuleUrl={(slug) => `/cmfas/module/${slug.replace(/-module$/, "")}`}
              />
            </SheetContent>
          </Sheet>
        )}

        <CMFASHubChatFAB />
      </PageLayout>
    </ProtectedPage>
  );
}
