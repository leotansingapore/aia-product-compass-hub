import { lazy, Suspense, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkDropLeadingH1 } from "@/lib/remarkDropLeadingH1";
// rehype-slug auto-generates id="..." on every heading so in-page #anchor
// links (e.g. from the Case Vault "Read full case" button) resolve correctly.
// It is small enough not to need code-splitting.
import rehypeSlug from "rehype-slug";
type PluggableList = any[];
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DayLockedCard } from "@/components/learning-track/DayLockedCard";
import { LessonEndSentinel } from "@/components/learning-track/LessonEndSentinel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDayTabJump } from "@/hooks/useDayTabJump";
import { cn } from "@/lib/utils";
import { dayMarkdownComponents } from "@/components/first-60-days/dayMarkdownComponents";
import { PageJumpIndex } from "@/components/navigation/PageJumpIndex";
import { useScrollToHash } from "@/hooks/useScrollToHash";
import { loadDay, prefetchDay } from "@/features/product-mastery-track/content";
import { DAY_SUMMARIES } from "@/features/product-mastery-track/summaries";
import type { Day } from "@/features/product-mastery-track/types";
import { useProductMasteryProgress } from "@/hooks/product-mastery-track/useProductMasteryProgress";
import { readMinutes } from "@/lib/readMinutes";
import { useAdmin } from "@/hooks/useAdmin";

const DayQuiz = lazy(() =>
  import("@/components/first-60-days/DayQuiz").then((m) => ({ default: m.DayQuiz })),
);

function TabFallback() {
  return (
    <div className="flex min-h-[160px] items-center justify-center text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-2">
        <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-primary/60" />
        Loading…
      </span>
    </div>
  );
}

let rehypeRawPromise: Promise<PluggableList> | null = null;
function loadRehypeRaw(): Promise<PluggableList> {
  if (!rehypeRawPromise) {
    rehypeRawPromise = Promise.all([
      import("rehype-raw"),
      import("rehype-sanitize"),
      import("@/lib/markdown-sanitize"),
    ]).then(([raw, sanitize, schemaMod]) => [
      raw.default,
      [sanitize.default, schemaMod.markdownSanitizeSchema] as const,
    ] as unknown as PluggableList);
  }
  return rehypeRawPromise;
}

function useRehypePlugins(enabled: boolean): { plugins: PluggableList; ready: boolean } {
  // rehype-slug always runs so heading anchors resolve, even when there is
  // no raw HTML to sanitize. Bigger plugins (rehype-raw + rehype-sanitize)
  // are still lazy-loaded only when the markdown contains raw HTML.
  const [plugins, setPlugins] = useState<PluggableList>([rehypeSlug]);
  const [ready, setReady] = useState(!enabled);
  useEffect(() => {
    if (!enabled) {
      setPlugins([rehypeSlug]);
      setReady(true);
      return;
    }
    setReady(false);
    let cancelled = false;
    loadRehypeRaw().then((p) => {
      if (!cancelled) {
        setPlugins([rehypeSlug, ...(p as PluggableList)]);
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return { plugins, ready };
}

const BASE_PATH = "/learning-track/product-mastery";

// Hoisted to module level so the array identity is stable across renders.
// react-markdown caches its parse pipeline per plugins-array reference; a new
// `[remarkGfm]` on each render would invalidate the cache and re-parse the
// entire day markdown (some days are 60-80KB with tables + mermaid) — 200-400ms
// of wasted work per tab switch on the day page.
const REMARK_PLUGINS = [remarkGfm, remarkDropLeadingH1];

export default function ProductMasteryDay() {
  const { dayNumber: raw } = useParams<{ dayNumber: string }>();
  const dayNumber = Number(raw);
  const navigate = useNavigate();

  const [day, setDay] = useState<Day | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("read");
  const { tabsRef, goToTab } = useDayTabJump(setActiveTab);
  const progress = useProductMasteryProgress();
  const { markRead, isQuizPassed, isDayComplete, isUnlocked, isLoading: progressLoading } = progress;
  const { isActualAdmin } = useAdmin();
  const unlocked = isActualAdmin || isUnlocked(dayNumber);
  const [showStickyQuiz, setShowStickyQuiz] = useState(false);

  useEffect(() => {
    setActiveTab("read");
  }, [dayNumber]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setDay(undefined);
    loadDay(dayNumber)
      .then((d) => {
        if (!cancelled) {
          setDay(d);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dayNumber]);

  const { plugins: dayRehypePlugins, ready: dayRehypeReady } = useRehypePlugins(
    Boolean(day?.hasRawHtml),
  );

  // Scroll to a #hash anchor once the markdown has finished rendering. This is
  // how the Case Vault "Read full case" button and global-search section hits
  // land directly on the heading. The shared hook also handles the
  // rehype-sanitize `user-content-` id clobber on raw-HTML days.
  useScrollToHash(Boolean(day) && dayRehypeReady);

  const completed = isDayComplete(dayNumber);
  const quizPassed = isQuizPassed(dayNumber);
  const noQuizDay = day !== undefined && day.quiz.length === 0;
  const canAdvance = quizPassed || (noQuizDay && completed);

  useEffect(() => {
    if (!day) return;
    const handle = window.setTimeout(() => prefetchDay(dayNumber + 1), 1200);
    return () => window.clearTimeout(handle);
  }, [day, dayNumber]);

  // Sticky "Take the quiz" CTA appears once the learner scrolls past
  // ~55% of the page, while they're not already on the Quiz tab and
  // haven't passed it yet. Days with no quiz questions skip the prompt.
  useEffect(() => {
    if (!day || activeTab === "quiz" || quizPassed || day.quiz.length === 0) {
      setShowStickyQuiz(false);
      return;
    }
    const onScroll = () => {
      const docEl = document.documentElement;
      const total = docEl.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setShowStickyQuiz(false);
        return;
      }
      const past = window.scrollY / total > 0.55;
      setShowStickyQuiz(past);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [day, activeTab, quizPassed]);

  // Moving on to the quiz counts as having read the day, like reaching its end.
  const goToQuiz = () => {
    markRead(dayNumber);
    goToTab("quiz");
  };

  // Gate on BOTH the markdown chunk AND the progress query. If we render the
  // lock screen on a stale-empty progress map, the user sees a phantom "Day
  // locked" pointing them back to the previous day — which the previous day's
  // quiz then reads as unattempted (progress still empty) so they get forced
  // to redo a quiz they already passed.
  if (loading || progressLoading || !day) {
    if (loading || progressLoading) {
      return (
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="h-48 animate-pulse rounded-2xl bg-muted/50" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-muted/40" />
          <div className="h-64 animate-pulse rounded-2xl bg-muted/30" />
        </div>
      );
    }
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-muted-foreground">Day not found.</p>
        <Button asChild variant="link" className="mt-2">
          <Link to={BASE_PATH}>Back to Product Mastery hub</Link>
        </Button>
      </div>
    );
  }

  if (!unlocked) {
    return <DayLockedCard dayNumber={dayNumber} basePath={BASE_PATH} rule="pass the quiz on the day before it" isUnlocked={isUnlocked} />;
  }

  const idx = DAY_SUMMARIES.findIndex((d) => d.dayNumber === dayNumber);
  const prev = idx > 0 ? DAY_SUMMARIES[idx - 1] : undefined;
  const next = idx >= 0 && idx < DAY_SUMMARIES.length - 1 ? DAY_SUMMARIES[idx + 1] : undefined;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 sm:space-y-6 sm:px-0" data-testid="product-mastery-day">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
      >
        <Link to={BASE_PATH} className="transition-colors hover:text-primary">
          Product Mastery
        </Link>
        <span className="text-muted-foreground/40">/</span>
        <span>Week {day.week}</span>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-foreground">Day {day.dayNumber}</span>
      </nav>

      <section className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-card shadow-card">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          aria-hidden
          style={{
            backgroundImage:
              "radial-gradient(ellipse at top right, hsl(var(--primary) / 0.18), transparent 55%), radial-gradient(ellipse at bottom left, hsl(var(--accent) / 0.18), transparent 55%)",
          }}
        />
        {/* Title, day count and read time only (F120). */}
        <div className="relative p-4 sm:p-8">
          <div className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:gap-x-3 sm:text-[11px] sm:tracking-[0.18em]">
              <span className="text-primary">Day {day.dayNumber} of {DAY_SUMMARIES.length}</span>
              <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
              <span>{readMinutes(day.markdown)} min read</span>
            </div>
            <Helmet><title>{`${day.title} | Product Mastery Track`}</title></Helmet>
            <h1 className="font-serif text-[1.4rem] font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
              {day.title}
            </h1>
          </div>
        </div>
      </section>

      <Tabs ref={tabsRef} value={activeTab} onValueChange={setActiveTab} className="w-full scroll-mt-4">
        <TabsList className="inline-flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-xl border border-border/60 bg-card/80 p-1 shadow-sm backdrop-blur">
          <TabsTrigger
            value="read"
            className="gap-1.5 rounded-lg px-3.5 py-2 min-h-11 sm:min-h-0 text-sm font-medium text-muted-foreground transition-all data-[state=active]:bg-gradient-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-elegant"
          >
            <BookOpen className="h-4 w-4" />
            Read
          </TabsTrigger>
          <TabsTrigger
            value="quiz"
            className="gap-1.5 rounded-lg px-3.5 py-2 min-h-11 sm:min-h-0 text-sm font-medium text-muted-foreground transition-all data-[state=active]:bg-gradient-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-elegant"
          >
            <ClipboardCheck className="h-4 w-4" />
            Quiz
            {day.quiz.length > 0 && (
              <span className="ml-1 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground">
                {day.quiz.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="read" className="mt-5">
          {/* These days run 14–30 phone screens with 20–44 headings and had no
              search, contents list or in-page navigation at all. */}
          <PageJumpIndex
            containerSelector="[data-day-body]"
            ready={dayRehypeReady && !!day.markdown}
            label="a section"
          />
          <Card className="border-border/60 shadow-card">
            <CardContent data-day-body className="lesson-measure prose prose-sm max-w-none px-4 py-5 dark:prose-invert sm:prose-base sm:px-8 sm:py-8">
              {dayRehypeReady ? (
                <ReactMarkdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={dayRehypePlugins} components={dayMarkdownComponents}>
                  {day.markdown}
                </ReactMarkdown>
              ) : (
                <div className="space-y-3">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-muted/70" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted/60" />
                </div>
              )}
            </CardContent>
          </Card>
          {dayRehypeReady && <LessonEndSentinel key={dayNumber} onSeen={() => markRead(dayNumber)} />}
        </TabsContent>

        <TabsContent value="quiz" className="mt-5">
          <Suspense fallback={<TabFallback />}>
            <DayQuiz
              dayNumber={dayNumber}
              questions={day.quiz}
              progress={progress}
              basePath={BASE_PATH}
            />
          </Suspense>
        </TabsContent>
      </Tabs>

      {/* Bottom-of-page quiz CTA — visible inside the Read tab so learners
          don't have to scroll back up after reading the markdown. */}
      {activeTab === "read" && day.quiz.length > 0 && !quizPassed && (
        <div className="flex justify-center">
          <Button
            size="lg"
            onClick={goToQuiz}
            className="gap-2 bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95"
          >
            <ClipboardCheck className="h-5 w-5" />
            Take the quiz ({day.quiz.length} questions)
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* No-quiz day fallback CTA — surface the Mark Complete path so learners
          aren't structurally capped on reflection / graduation modules. */}
      {activeTab === "read" && noQuizDay && !completed && (
        <div className="flex justify-center">
          <Button
            size="lg"
            onClick={goToQuiz}
            className="gap-2 bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95"
          >
            <CheckCircle2 className="h-5 w-5" />
            Mark this day complete to unlock Day {dayNumber + 1}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
        {prev ? (
          <Button
            variant="ghost"
            onClick={() => navigate(`${BASE_PATH}/day/${prev.dayNumber}`)}
            onMouseEnter={() => prefetchDay(prev.dayNumber)}
            className="group -ml-3 gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                Previous
              </span>
              <span className="text-sm font-medium">Day {prev.dayNumber}</span>
            </span>
          </Button>
        ) : (
          <span />
        )}
        {next && (
          <Button
            variant={canAdvance ? "default" : "secondary"}
            disabled={!canAdvance}
            aria-label={
              canAdvance
                ? `Go to Day ${next.dayNumber}`
                : noQuizDay
                  ? `Mark Day ${dayNumber} complete on the Quiz tab to unlock Day ${next.dayNumber}`
                  : `Pass today's quiz to unlock Day ${next.dayNumber}`
            }
            onClick={() => canAdvance && navigate(`${BASE_PATH}/day/${next.dayNumber}`)}
            onMouseEnter={() => canAdvance && prefetchDay(next.dayNumber)}
            className={cn(
              "group max-w-[60%] gap-2 whitespace-normal text-left sm:max-w-none",
              canAdvance && "bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95",
            )}
          >
            {canAdvance ? (
              <>
                <span className="flex flex-col items-end leading-tight">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/80">
                    Up next
                  </span>
                  <span className="text-sm font-medium">Day {next.dayNumber}</span>
                </span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </>
            ) : (
              <span className="text-xs leading-snug sm:text-sm">
                {noQuizDay
                  ? `Mark complete on the Quiz tab to unlock Day ${next.dayNumber}`
                  : `Pass the quiz to unlock Day ${next.dayNumber}`}
              </span>
            )}
          </Button>
        )}
      </div>

      {/* Sticky "Take the quiz" CTA — appears once the learner scrolls deep
          into the Read content, quiz still pending, and the day actually
          has questions. Sits above the mobile bottom nav; the right padding
          keeps its button out from under the AI launcher below lg. */}
      {showStickyQuiz && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-above-nav z-30 pl-3 pr-20 sm:pl-4 md:bottom-4 md:pr-24 lg:pr-4"
          aria-live="polite"
        >
          <div className="pointer-events-auto mx-auto max-w-3xl">
            <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-background/95 p-2 pl-4 shadow-elegant backdrop-blur">
              <ClipboardCheck className="h-5 w-5 shrink-0 text-primary" />
              <p className="flex-1 text-sm font-medium leading-snug">
                <span className="hidden sm:inline">Ready to lock today in? </span>
                Take the quiz to unlock Day {dayNumber + 1}.
              </p>
              <Button
                size="sm"
                onClick={goToQuiz}
                className="shrink-0 gap-1.5 bg-gradient-primary text-primary-foreground hover:opacity-95"
              >
                Take the quiz
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
