import { Suspense, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkDropLeadingH1 } from "@/lib/remarkDropLeadingH1";
import rehypeSlug from "rehype-slug";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Pencil,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DayLockedCard } from "@/components/learning-track/DayLockedCard";
import { PageLoadError } from "@/components/PageLoadError";
import { DayDoneSummary } from "@/components/learning-track/DayDoneSummary";
import { LessonEndSentinel } from "@/components/learning-track/LessonEndSentinel";
import { readMinutes } from "@/lib/readMinutes";
import { cn } from "@/lib/utils";
import { useScrollToHash } from "@/hooks/useScrollToHash";
import { dayMarkdownComponents } from "@/components/first-60-days/dayMarkdownComponents";
import { loadDay, loadWeekReadme } from "@/features/first-14-days/content";
import { convertImageEmbeds } from "@/features/first-60-days/parse";
import { fileChangedSinceEdit, shownSource } from "@/features/first-14-days/edits";
import { useDayEdits } from "@/hooks/first-14-days/useDayEdits";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { prefetchRoute } from "@/utils/routePrefetch";
import { DAY_SUMMARIES, TOTAL_DAYS } from "@/features/first-14-days/summaries";
import type { Day } from "@/features/first-14-days/types";
import { useFirst14DaysProgress } from "@/hooks/first-14-days/useFirst14DaysProgress";
import { useAdmin } from "@/hooks/useAdmin";
import { useUserTier } from "@/hooks/useUserTier";
import {
  lessonMarkdownComponents,
  ONBOARDING_CALL_URL,
  trackOnboardingCallClick,
} from "@/components/first-14-days/lessonMarkdown";

// Admin-only editors (tiptap is ~140 KB gzip): learners never download them.
const DayEditor = lazyWithRetry(() => import("@/components/first-14-days/DayEditor").then((m) => ({ default: m.DayEditor })));
const InlineLessonEditor = lazyWithRetry(() =>
  import("@/components/first-14-days/InlineLessonEditor").then((m) => ({ default: m.InlineLessonEditor })),
);

function WeekWrapup({ weekNumber }: { weekNumber: number }) {
  const [body, setBody] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadWeekReadme(weekNumber)
      .then((b) => {
        if (!cancelled) {
          setBody(b ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [weekNumber]);

  if (loading) return null;
  if (!body) return null;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-card shadow-card">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.4]"
        aria-hidden
        style={{
          backgroundImage:
            "radial-gradient(ellipse at top right, hsl(var(--primary) / 0.14), transparent 55%), radial-gradient(ellipse at bottom left, hsl(var(--accent) / 0.12), transparent 55%)",
        }}
      />
      <div className="relative px-5 py-5 sm:px-8 sm:py-8">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">
          <Sparkles className="h-3 w-3" />
          Week {weekNumber} wrap-up
        </div>
        <article className="lesson-measure prose prose-sm max-w-none dark:prose-invert prose-headings:font-serif prose-a:text-primary prose-img:rounded-lg">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={dayMarkdownComponents}>
            {body}
          </ReactMarkdown>
        </article>
      </div>
    </section>
  );
}

export default function First14DaysDay() {
  const { dayNumber: raw } = useParams<{ dayNumber: string }>();
  const dayNumber = Number(raw);
  const navigate = useNavigate();

  const [day, setDay] = useState<Day | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // The day just marked complete on this visit, for the "Day N done" summary (F126).
  const [justCompleted, setJustCompleted] = useState<number | null>(null);
  const {
    isDayComplete,
    isUnlocked,
    markRead,
    markDayComplete,
    isActualAdmin: isProgressAdmin,
    unmarkDayCompleteAsAdmin,
    isLoading: progressLoading,
    loadFailed,
    retryLoad,
    retrying,
  } = useFirst14DaysProgress();
  const { isActualAdmin, isAdmin } = useAdmin();
  // Admin edits made in the app override the lesson file; a failed read falls back to the file.
  const { edits, isLoading: editsLoading } = useDayEdits(dayNumber);
  // Admin editing, inline on the page or as markdown with version history. It lives in the
  // URL (?edit=inline|markdown) so a reload or a phone/desktop layout switch keeps it open.
  const [searchParams, setSearchParams] = useSearchParams();
  const editParam = searchParams.get("edit");
  const editMode = isAdmin && (editParam === "inline" || editParam === "markdown") ? editParam : null;
  const editing = editMode !== null;
  const setEditMode = (mode: "inline" | "markdown" | null) =>
    setSearchParams(
      (p) => {
        if (mode) p.set("edit", mode);
        else p.delete("edit");
        return p;
      },
      { replace: true },
    );
  const { tier } = useUserTier();
  // Explorers (prospects) unlock each day by completing the one before.
  // Papers-takers and Post-RNF have already committed — First 14 Days is
  // reference reading for them, so every day is open.
  const bypassGate = isActualAdmin || tier !== "explorer";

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

  const completed = isDayComplete(dayNumber);
  const unlocked = bypassGate || isUnlocked(dayNumber);
  useScrollToHash(Boolean(day) && unlocked);

  // Warm the next day (lesson text and edit check) while this one is read, so
  // "Mark complete and continue" opens it from cache. First 60 does the same.
  useEffect(() => {
    if (!day || dayNumber >= TOTAL_DAYS) return;
    const handle = window.setTimeout(() => prefetchRoute(`/learning-track/first-14-days/day/${dayNumber + 1}`), 1200);
    return () => window.clearTimeout(handle);
  }, [day, dayNumber]);

  // Gate on BOTH the markdown chunk AND the progress query. If we render the
  // lock screen on a stale-empty progress map, the user sees a phantom "Day
  // locked" pointing them back to the previous day, which then reads as not
  // done (progress still empty) so they get asked to complete it again.
  if (loading || progressLoading || editsLoading || !day) {
    if (loading || progressLoading || editsLoading) {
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
          <Link to="/learning-track/first-14-days">Back to 14-day hub</Link>
        </Button>
      </div>
    );
  }

  if (!unlocked) {
    // Without progress the lock is a guess: offer Retry, not "Day N opens after Day N-1".
    if (loadFailed) return <div className="mx-auto max-w-xl"><PageLoadError inline title="Couldn't load your progress. Check your connection and try again." onRetry={() => void retryLoad()} retrying={retrying} /></div>;
    return <DayLockedCard dayNumber={dayNumber} basePath="/learning-track/first-14-days" rule="mark the day before it complete" isUnlocked={isUnlocked} />;
  }

  const idx = DAY_SUMMARIES.findIndex((d) => d.dayNumber === dayNumber);
  const prev = idx > 0 ? DAY_SUMMARIES[idx - 1] : undefined;
  const next = idx >= 0 && idx < DAY_SUMMARIES.length - 1 ? DAY_SUMMARIES[idx + 1] : undefined;

  // The hook rolls back and toasts on a failed write; stay on the day then.
  const completeDay = async () => {
    setSaving(true);
    try {
      await markDayComplete(dayNumber);
      setJustCompleted(dayNumber);
    } catch {
      // Already surfaced by the hook's onError toast.
    } finally {
      setSaving(false);
    }
  };
  const lessonMarkdown = edits.length ? convertImageEmbeds(shownSource(edits, day.source)) : day.markdown;
  const appEdit = edits[0]?.markdown != null ? edits[0] : undefined;

  const showDone = justCompleted === dayNumber && completed;

  // Week wrap-up on Day 7 (end of Week 1) and Day 14 (end of Week 2).
  const isLastDayOfWeek = dayNumber === 7 || dayNumber === 14;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16 md:pb-0" data-testid="first-14-days-day">
      {/* Breadcrumbs */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
      >
        <Link
          to="/learning-track/first-14-days"
          className="transition-colors hover:text-primary"
        >
          14-day hub
        </Link>
        <span className="text-muted-foreground/40">/</span>
        <span>Week {day.week}</span>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-foreground">Day {day.dayNumber}</span>
      </nav>

      {/* Editorial hero */}
      <section className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-card shadow-card">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          aria-hidden
          style={{
            backgroundImage:
              "radial-gradient(ellipse at top right, hsl(var(--primary) / 0.18), transparent 55%), radial-gradient(ellipse at bottom left, hsl(var(--accent) / 0.18), transparent 55%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]"
          aria-hidden
          style={{
            backgroundImage:
              "linear-gradient(to right, hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--foreground)) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        {/* Title, day count and read time only (F120). */}
        <div className="relative p-5 sm:p-8">
          <div className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:gap-x-3 sm:text-[11px] sm:tracking-[0.18em]">
              <span className="text-primary">Day {day.dayNumber} of {TOTAL_DAYS}</span>
              <span className="h-1 w-1 rounded-full bg-muted-foreground/40" />
              <span>{readMinutes(lessonMarkdown)} min read</span>
            </div>
            <Helmet><title>{`${day.title} | Your First 14 Days`}</title></Helmet>
            <h1 className="font-serif text-[1.625rem] font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
              {day.title}
            </h1>

            {day.frontmatter.big_idea && (
              <blockquote className="rounded-lg bg-muted/60 px-4 py-3 italic text-sm text-muted-foreground leading-relaxed">
                {day.frontmatter.big_idea}
              </blockquote>
            )}

            {isAdmin && !editing && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => setEditMode("inline")} className="gap-1.5">
                  <Pencil className="h-3.5 w-3.5" />
                  Edit lesson
                </Button>
                {appEdit && (
                  <span className="text-xs text-muted-foreground">
                    Edited in the app, {new Date(appEdit.created_at).toLocaleDateString("en-SG", { day: "numeric", month: "short" })}
                  </span>
                )}
              </div>
            )}

            {isProgressAdmin && completed && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => unmarkDayCompleteAsAdmin(dayNumber)}
                  className="gap-1.5 border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin: Unmark day
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {isAdmin && !editing && fileChangedSinceEdit(edits, day.source) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <span>The lesson file changed in the code after this day was edited in the app. Learners still see the app edit.</span>
          <Button size="sm" variant="outline" onClick={() => setEditMode("markdown")}>
            Review in the editor
          </Button>
        </div>
      )}

      {editMode === "inline" ? (
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted/30" />}>
          <InlineLessonEditor
            dayNumber={dayNumber}
            fileSource={day.source}
            onExit={() => setEditMode(null)}
            onOpenMarkdown={() => setEditMode("markdown")}
          />
        </Suspense>
      ) : editMode === "markdown" ? (
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted/30" />}>
          <DayEditor dayNumber={dayNumber} fileSource={day.source} onClose={() => setEditMode(null)} />
        </Suspense>
      ) : (
        <Card className="border-border/60 shadow-card">
          <CardContent className="lesson-measure prose prose-sm max-w-none px-5 py-6 dark:prose-invert sm:prose-base sm:px-8 sm:py-8">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkDropLeadingH1]} rehypePlugins={[rehypeSlug]} components={lessonMarkdownComponents}>
              {lessonMarkdown}
            </ReactMarkdown>
          </CardContent>
        </Card>
      )}
      {!editing && <LessonEndSentinel key={dayNumber} onSeen={() => markRead(dayNumber)} />}

      {/* Day 14 ends the course: the next step is a call with Leo. */}
      {dayNumber === TOTAL_DAYS && (
        <Card className="border-primary/30 shadow-card">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="text-sm font-medium text-foreground">Ready to commit? Book your review call with me, and set it to repeat every 2 weeks.</p>
            <Button asChild className="min-h-11 gap-2 bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95">
              <a
                href={ONBOARDING_CALL_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackOnboardingCallClick("button")}
              >
                <CalendarDays className="h-4 w-4" />
                Book your review call
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Week wrap-up on Day 7 and Day 14 */}
      {isLastDayOfWeek && <WeekWrapup weekNumber={day.week} />}

      {/* Footer nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
        {prev ? (
          <Button
            variant="ghost"
            onClick={() => navigate(`/learning-track/first-14-days/day/${prev.dayNumber}`)}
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
        {showDone ? (
          // Takes the Mark complete button's place, so the learner sees it where they tapped.
          <div className="w-full sm:w-auto sm:flex-1">
            <DayDoneSummary
              dayNumber={dayNumber}
              // get_learner_leaderboard gives 5 points for each First 14 day completed.
              points={5}
              nextDay={next?.dayNumber ?? null}
              onOpenNext={() => next && navigate(`/learning-track/first-14-days/day/${next.dayNumber}`)}
            />
          </div>
        ) : !completed ? (
          <Button
            onClick={completeDay}
            disabled={saving}
            // On Day 14 the booking button is the main action, so this one goes quiet.
            variant={next ? "default" : "outline"}
            className={cn("group gap-2", next && "bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95")}
          >
            <CheckCircle2 className="h-4 w-4" />
            {saving ? "Saving..." : `Mark Day ${dayNumber} complete`}
          </Button>
        ) : next ? (
          <Button
            onClick={() => navigate(`/learning-track/first-14-days/day/${next.dayNumber}`)}
            className="group gap-2 bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95"
          >
            <span className="flex flex-col items-end leading-tight">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/80">
                Up next
              </span>
              <span className="text-sm font-medium">Day {next.dayNumber}</span>
            </span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
