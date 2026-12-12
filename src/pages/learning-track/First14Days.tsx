import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronRight, Compass, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { PageLoadError } from "@/components/PageLoadError";
import { getAllWeeks, TOTAL_DAYS } from "@/features/first-14-days/content";
import { useFirst14DaysProgress } from "@/hooks/first-14-days/useFirst14DaysProgress";
import { useAdmin } from "@/hooks/useAdmin";
import { useUserTier } from "@/hooks/useUserTier";
import { LeaderboardRankCard } from "@/components/leaderboard/LeaderboardRankCard";
import { prefetchHandlers, prefetchRoute } from "@/utils/routePrefetch";

export default function First14Days() {
  const weeks = getAllWeeks();
  const { completedCount, isDayComplete, isUnlocked, isLoading, loadFailed, retryLoad, retrying } = useFirst14DaysProgress();
  const { isActualAdmin } = useAdmin();
  const { tier } = useUserTier();
  // Explorers unlock each day by completing the one before. Papers-takers and
  // Post-RNF have already committed — First 14 Days is reference material for
  // them, not a gated path.
  const bypassGate = isActualAdmin || tier !== "explorer";
  const effectiveUnlocked = (dayNumber: number) => bypassGate || isUnlocked(dayNumber);

  const totalDone = completedCount();
  const courseDone = totalDone === TOTAL_DAYS;

  const firstIncomplete = (() => {
    for (let d = 1; d <= TOTAL_DAYS; d++) if (!isDayComplete(d)) return d;
    return 1;
  })();
  const todayTitle = weeks.flatMap((w) => w.days).find((d) => d.dayNumber === firstIncomplete)?.title;

  // Warm the day the main button opens, so it renders from cache.
  useEffect(() => {
    const handle = window.setTimeout(() => prefetchRoute(`/learning-track/first-14-days/day/${firstIncomplete}`), 1200);
    return () => window.clearTimeout(handle);
  }, [firstIncomplete]);

  // Pre-compute per-week stats once per progress change instead of running
  // 7 day-lookups × 2 weeks (~28 isDayComplete/find calls) inside the JSX
  // map on every render. Same fix as ProductMasteryHub / First60Days.
  const weekStats = useMemo(
    () =>
      weeks.map((week) => {
        const weekDone = week.days.filter((d) => isDayComplete(d.dayNumber)).length;
        const totalDays = week.days.length;
        const allDone = totalDays > 0 && weekDone === totalDays;
        const inProgress = weekDone > 0 && !allDone;
        const firstIncompleteInWeek = week.days.find((d) => !isDayComplete(d.dayNumber));
        const entryDay = firstIncompleteInWeek ?? week.days[0];
        return { week, weekDone, totalDays, allDone, inProgress, entryDay };
      }),
    [weeks, isDayComplete],
  );

  return (
    <div className="space-y-6 max-w-3xl mx-auto" data-testid="first-14-days-hub">
      {/* Hero */}
      <Card className="border-butter bg-butter/40 dark:border-border dark:bg-card">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" />
            <Badge variant="outline" className="text-[10px] font-semibold uppercase tracking-wider">
              Your First 14 Days
            </Badge>
          </div>
          <div>
            <h1 className="text-2xl font-bold font-serif leading-tight tracking-tight">
              Decide if this career (and this team) is right for you.
            </h1>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              14 short reads, one a day.
            </p>
          </div>
          {/* Today: the one place to start the day (F100). */}
          {loadFailed ? (
            <PageLoadError inline title="Couldn't load your progress. Check your connection and try again." onRetry={() => void retryLoad()} retrying={retrying} />
          ) : (
            <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              {isLoading ? (
                // Progress is not known yet: a placeholder beats showing Day 1 to someone on Day 9.
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="status" aria-busy="true" aria-label="Loading your progress">
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-5 w-56 max-w-full" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                  <Skeleton className="h-11 w-36 shrink-0" />
                </div>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      {courseDone ? `All ${TOTAL_DAYS} days done` : `Today: Day ${firstIncomplete}`}
                    </p>
                    {!courseDone && todayTitle && <p className="mt-0.5 font-medium leading-snug">{todayTitle}</p>}
                    <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                      {totalDone} of {TOTAL_DAYS} days done
                    </p>
                  </div>
                  {/* Finishing Day 14 opens Papers-taker (notify-f14-finished), so Pre-RNF is the next step. */}
                  <Button asChild size="lg" className="shrink-0 gap-2">
                    <Link to={courseDone ? "/learning-track/pre-rnf" : `/learning-track/first-14-days/day/${firstIncomplete}`}>
                      {courseDone ? "Start Pre-RNF" : `Start Day ${firstIncomplete}`}
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Week cards */}
      {!loadFailed && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {weekStats.map(({ week, weekDone, totalDays, allDone, inProgress, entryDay }) => {
            const weekLocked = !effectiveUnlocked(entryDay.dayNumber);

            return (
              <Card
                key={week.weekNumber}
              >
                <CardHeader className="p-4 pb-0 sm:p-5 sm:pb-0 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white",
                        allDone
                          ? "bg-gradient-to-r from-green-700 to-emerald-700"
                          : inProgress
                            ? "bg-gradient-to-r from-blue-600 to-blue-700"
                            : "bg-gradient-to-r from-amber-700 to-amber-800",
                      )}
                    >
                      {allDone ? "Completed" : inProgress ? "In Progress" : `Week ${week.weekNumber}`}
                    </Badge>
                    {allDone ? <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" /> : null}
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="text-lg font-bold font-serif leading-snug tracking-tight">
                      Week {week.weekNumber}: {week.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-2 text-sm leading-relaxed">
                      {week.tagline}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-3 sm:p-5 sm:pt-4 flex flex-col gap-3">
                  <ul className="sm:space-y-1.5">
                    {week.days.map((d) => {
                      const done = isDayComplete(d.dayNumber);
                      const unlocked = effectiveUnlocked(d.dayNumber);
                      return (
                        <li key={d.dayNumber} className="flex items-center gap-2 text-[13px]">
                          {done ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-600 shrink-0" />
                          ) : !unlocked ? (
                            <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          ) : (
                            <span className="h-3.5 w-3.5 rounded-full border border-muted-foreground/40 shrink-0" />
                          )}
                          {/* A locked day opens its lock card, which says what opens it. */}
                          <Link
                            to={`/learning-track/first-14-days/day/${d.dayNumber}`}
                            {...prefetchHandlers(`/learning-track/first-14-days/day/${d.dayNumber}`)}
                            className={cn("flex-1 py-3 sm:py-0 hover:text-primary transition-colors", !unlocked && "text-muted-foreground")}
                          >
                            <span className="text-muted-foreground tabular-nums mr-2">
                              Day {d.dayNumber}
                            </span>
                            <span className={cn(done && "text-muted-foreground line-through")}>
                              {d.title}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="border-t border-border/60 pt-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {weekDone} of {totalDays} days
                    </span>
                    {weekLocked && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        Opens after Day {entryDay.dayNumber - 1}
                        <Lock className="h-3.5 w-3.5" aria-hidden />
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Below the weeks so the lesson comes first (F121). */}
      <LeaderboardRankCard />
    </div>
  );
}
