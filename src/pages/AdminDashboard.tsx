import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { PlatformControls } from '@/components/admin/PlatformControls';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Pencil, ArrowRight, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTabScrollHints } from '@/hooks/useTabScrollHints';
import { NeedsYouStrip, CountBadge, useAdminNeedsYou } from '@/components/admin/NeedsYouStrip';

// Each admin panel is heavy (data tables, charts, mutations). The dashboard
// has 10 tabs but a single visit only ever uses 1–2 of them. Lazy-load each
// so an admin opening "users" doesn't pay for VideoProgress + QuizScores +
// StudyProgress + Leaderboard + QuestionBank + Tier + Feedback + Categories.
const UnifiedUserDirectory = lazy(() => import('@/components/admin/UnifiedUserDirectory').then(m => ({ default: m.UnifiedUserDirectory })));
const VideoProgressPanel = lazy(() => import('@/components/admin/VideoProgressPanel').then(m => ({ default: m.VideoProgressPanel })));
const QuizScoresPanel = lazy(() => import('@/components/admin/QuizScoresPanel').then(m => ({ default: m.QuizScoresPanel })));
const StudyProgressPanel = lazy(() => import('@/components/admin/StudyProgressPanel').then(m => ({ default: m.StudyProgressPanel })));
const FeedbackPanel = lazy(() => import('@/components/admin/FeedbackPanel').then(m => ({ default: m.FeedbackPanel })));
const ProAchieverLeaderboard = lazy(() => import('@/components/admin/ProAchieverLeaderboard').then(m => ({ default: m.ProAchieverLeaderboard })));
const QuestionBankManager = lazy(() => import('@/components/admin/QuestionBankManager').then(m => ({ default: m.QuestionBankManager })));
const TierRequestsPanel = lazy(() => import('@/components/admin/TierRequestsPanel').then(m => ({ default: m.TierRequestsPanel })));
const CategoryTreeEditor = lazy(() => import('@/components/admin/CategoryTreeEditor').then(m => ({ default: m.CategoryTreeEditor })));

const PanelFallback = () => (
  <div className="space-y-3">
    <div className="h-8 w-48 animate-pulse rounded bg-muted/40" />
    <div className="h-64 w-full animate-pulse rounded bg-muted/30" />
  </div>
);
import { Users, Video, Brain, MessageSquare, Trophy, BookOpen, GraduationCap, BarChart3, Inbox, FolderTree, LineChart } from 'lucide-react';
import { useStickyTab } from '@/hooks/useStickyTab';
import { useSimplifiedAuth } from '@/hooks/useSimplifiedAuth';
import { isProductAnalyticsAdmin } from '@/lib/productAnalyticsAccess';
import { ProductAnalyticsPanel } from '@/components/product-analytics/ProductAnalyticsPanel';

const ADMIN_TABS = ['users', 'video-progress', 'performance', 'question-bank', 'leaderboard', 'tier-requests', 'feedback', 'categories', 'product'] as const;

export default function AdminDashboard() {
  // The tab lives in the URL, so a link to ?tab=feedback switches tabs even when the dashboard is already open.
  const [tab, setTab] = useStickyTab('tab', 'admin-tab', ADMIN_TABS, 'users');
  const needsYou = useAdminNeedsYou();
  const tabListRef = useRef<HTMLDivElement>(null);
  // The tab row scrolls sideways when it does not fit, so a link to a later tab (?tab=feedback) opened with it out of sight.
  useEffect(() => {
    const list = tabListRef.current;
    const active = list?.querySelector<HTMLElement>('[data-state="active"]');
    if (list && active) list.scrollLeft = active.offsetLeft - list.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [tab]);
  // Product is the developer's view of which screens get opened. Gated on the
  // developer's account, not admin_role: the academy's admins did not ask
  // for it, and the SQL behind it answers only the same account.
  const { user } = useSimplifiedAuth();
  const showProduct = isProductAnalyticsAdmin(user?.id);
  const { canScrollRight, maskClass } = useTabScrollHints(tabListRef, showProduct);

  return (
    <AdminLayout
      title="Admin Dashboard"
      description="Unified user management dashboard for registration to activation."
    >
      <NeedsYouStrip className="mb-4" />

      {/* Admin shortcut cards — for tools that don't fit the tabbed dashboard. */}
      <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Link
          to="/team-progress"
          className="group rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 hover:from-primary/10 hover:to-primary/20 p-4 transition-all"
        >
          <div className="flex items-start gap-3">
            <div className="shrink-0 h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <h3 className="font-semibold text-sm">Team Progress</h3>
                <ArrowRight className="h-3.5 w-3.5 text-primary opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Every consultant's tracks, assignments, trainings and question bank at one glance, with per-person drill-down.
              </p>
            </div>
          </div>
        </Link>
        <Link
          to="/admin/assign-drawings"
          className="group rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 hover:from-primary/10 hover:to-primary/20 p-4 transition-all"
        >
          <div className="flex items-start gap-3">
            <div className="shrink-0 h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center">
              <Pencil className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <h3 className="font-semibold text-sm">Assign Drawings</h3>
                <ArrowRight className="h-3.5 w-3.5 text-primary opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Bind enhanced handwritten photos to concept cards. Side-by-side picker.
              </p>
            </div>
          </div>
        </Link>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <div className="relative -mx-1 sm:mx-0 mb-4 sm:mb-6">
          <TabsList ref={tabListRef} className={cn("w-full h-auto gap-0 !bg-transparent !p-0 border-b border-border rounded-none justify-start flex overflow-x-auto scrollbar-none px-1 sm:px-0", maskClass)}>
          <TabsTrigger
            value="users"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <Users className="h-4 w-4 shrink-0" />
            <span>User Management</span>
          </TabsTrigger>
          <TabsTrigger
            value="video-progress"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <Video className="h-4 w-4 shrink-0" />
            <span>Video Progress</span>
          </TabsTrigger>
          <TabsTrigger
            value="performance"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span>Performance</span>
          </TabsTrigger>
          <TabsTrigger
            value="question-bank"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>Question Bank</span>
          </TabsTrigger>
          <TabsTrigger
            value="leaderboard"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <Trophy className="h-4 w-4 shrink-0" />
            <span>Leaderboard</span>
          </TabsTrigger>
          <TabsTrigger
            value="tier-requests"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <Inbox className="h-4 w-4 shrink-0" />
            <span>Tier Requests</span>
            <CountBadge count={needsYou.tierRequests} />
          </TabsTrigger>
          <TabsTrigger
            value="feedback"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            <span>Feedback</span>
            <CountBadge count={needsYou.feedback} />
          </TabsTrigger>
          <TabsTrigger
            value="categories"
            className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
          >
            <FolderTree className="h-4 w-4 shrink-0" />
            <span>Categories</span>
          </TabsTrigger>
          {showProduct && (
            <TabsTrigger
              value="product"
              className="flex items-center gap-1.5 flex-none rounded-none whitespace-nowrap border-b-2 border-transparent bg-transparent px-4 py-2.5 text-muted-foreground shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-primary data-[state=active]:shadow-none hover:text-foreground"
            >
              <LineChart className="h-4 w-4 shrink-0" />
              <span>Product</span>
            </TabsTrigger>
          )}
          </TabsList>
          {canScrollRight && (
            <button
              type="button"
              aria-label="Scroll tabs right"
              onClick={() => tabListRef.current?.scrollBy({ left: 200, behavior: 'smooth' })}
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center bg-background/90 backdrop-blur-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        <TabsContent value="users">
          <Suspense fallback={<PanelFallback />}><UnifiedUserDirectory /></Suspense>
        </TabsContent>

        <TabsContent value="video-progress">
          <Suspense fallback={<PanelFallback />}><VideoProgressPanel /></Suspense>
        </TabsContent>

        <TabsContent value="performance">
          <Tabs defaultValue="quizzes">
            <TabsList className="mb-4 h-9 min-h-0 p-1 bg-muted/50 w-auto inline-flex gap-0.5">
              <TabsTrigger
                value="quizzes"
                className="flex items-center gap-1.5 h-7 px-3 text-xs rounded-sm data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <Brain className="h-3.5 w-3.5 shrink-0" />
                Quizzes
              </TabsTrigger>
              <TabsTrigger
                value="study"
                className="flex items-center gap-1.5 h-7 px-3 text-xs rounded-sm data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                Study Progress
              </TabsTrigger>
            </TabsList>
            <TabsContent value="quizzes">
              <Suspense fallback={<PanelFallback />}><QuizScoresPanel /></Suspense>
            </TabsContent>
            <TabsContent value="study">
              <Suspense fallback={<PanelFallback />}><StudyProgressPanel /></Suspense>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="question-bank">
          <Suspense fallback={<PanelFallback />}><QuestionBankManager /></Suspense>
        </TabsContent>

        <TabsContent value="leaderboard">
          <Suspense fallback={<PanelFallback />}><ProAchieverLeaderboard /></Suspense>
        </TabsContent>

        <TabsContent value="tier-requests">
          <Suspense fallback={<PanelFallback />}><TierRequestsPanel /></Suspense>
        </TabsContent>

        <TabsContent value="feedback">
          <Suspense fallback={<PanelFallback />}><FeedbackPanel /></Suspense>
        </TabsContent>

        <TabsContent value="categories">
          <Suspense fallback={<PanelFallback />}><CategoryTreeEditor /></Suspense>
        </TabsContent>

        {showProduct && (
          <TabsContent value="product">
            <ProductAnalyticsPanel />
          </TabsContent>
        )}
      </Tabs>

      {/* Rarely used and affects every user, so it sits below the daily work. */}
      <div className="mt-8">
        <PlatformControls />
      </div>
    </AdminLayout>
  );
}
