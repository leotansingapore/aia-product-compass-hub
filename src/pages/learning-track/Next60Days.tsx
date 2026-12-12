import { Link } from "react-router-dom";
import { CheckCircle2, ChevronRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PageLoadError } from "@/components/PageLoadError";
import { getAllWeeks, TOTAL_DAYS } from "@/features/next-60-days/content";
import { useNext60DaysProgress } from "@/hooks/next-60-days/useNext60DaysProgress";
import { prefetchHandlers } from "@/utils/routePrefetch";

export default function Next60Days() {
  const weeks = getAllWeeks();
  const { completedCount, isDayComplete, isUnlocked, loadFailed, retryLoad, retrying } = useNext60DaysProgress();

  const totalDone = completedCount();
  const totalPct = (TOTAL_DAYS as number) === 0 ? 0 : Math.round((totalDone / TOTAL_DAYS) * 100);

  return (
    <div className="space-y-4 max-w-3xl mx-auto" data-testid="next-60-days-hub">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Your Next 60 Days
        </p>
        <span className="text-xs text-muted-foreground tabular-nums">
          {!loadFailed && `${totalDone} of ${TOTAL_DAYS} days · ${totalPct}%`}
        </span>
      </div>

      {loadFailed ? (
        <PageLoadError inline title="Couldn't load your progress. Check your connection and try again." onRetry={() => void retryLoad()} retrying={retrying} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {weeks.map((week) => {
            const weekDone = week.days.filter((d) => isDayComplete(d.dayNumber)).length;
            const totalDays = week.days.length;
            const allDone = totalDays > 0 && weekDone === totalDays;
            const inProgress = weekDone > 0 && !allDone;
            const anyUnlocked = week.days.some((d) => isUnlocked(d.dayNumber));
            const isLocked = !anyUnlocked;
            const firstIncomplete = week.days.find((d) => !isDayComplete(d.dayNumber) && isUnlocked(d.dayNumber));
            const entryDay = firstIncomplete ?? week.days[0];
            const href = `/learning-track/next-60-days/day/${entryDay.dayNumber}`;

            return (
              <Card
                key={week.weekNumber}
              >
                <CardHeader className="p-4 pb-0 sm:p-5 sm:pb-0">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <CardTitle className="text-lg font-bold font-serif leading-snug tracking-tight">
                        Week {week.weekNumber}: {week.title}
                      </CardTitle>
                      {isLocked ? (
                        <Lock className="mt-1 h-4 w-4 text-muted-foreground shrink-0" />
                      ) : allDone ? (
                        <CheckCircle2 className="mt-1 h-4 w-4 text-green-600 shrink-0" />
                      ) : null}
                    </div>
                    <CardDescription className="line-clamp-2 text-sm leading-relaxed">
                      {week.tagline}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-3 sm:p-5 sm:pt-4 flex flex-col gap-3">
                  <ul className="sm:space-y-1.5">
                    {week.days.map((d) => {
                      const done = isDayComplete(d.dayNumber);
                      const unlocked = isUnlocked(d.dayNumber);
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
                            to={`/learning-track/next-60-days/day/${d.dayNumber}`}
                            {...prefetchHandlers(`/learning-track/next-60-days/day/${d.dayNumber}`)}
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
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        Opens after Day {week.days[0].dayNumber - 1}
                        <Lock className="h-3.5 w-3.5" aria-hidden />
                      </span>
                    ) : (
                      <Button asChild variant="outline" size="sm" className="gap-1.5 text-xs">
                        <Link to={href} {...prefetchHandlers(href)}>
                          {allDone ? "Review" : inProgress ? "Continue week" : "Start"}
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
