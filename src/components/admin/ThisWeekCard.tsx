import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { useTeamProgress, type TeamProgressRow } from "@/hooks/useTeamProgress";
import { isStaffOrTestAccount, summarizeWeek, weekStart } from "@/lib/adminInsights";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageLoadError } from "@/components/PageLoadError";

const DAY_TABLES = [
  "first_14_days_progress",
  "first_60_days_progress",
  "next_60_days_progress",
  "product_mastery_progress",
] as const;
const QUIET_SHOWN = 5;

/** Day-track days passed in the last 7 days, one row per day (a day counts once its quiz is passed, as in get_team_progress). */
function useDaysPassedThisWeek() {
  return useQuery({
    queryKey: ["days-passed-this-week"],
    staleTime: 60_000,
    queryFn: async () => {
      const since = new Date(weekStart()).toISOString();
      const perTable = await Promise.all(
        DAY_TABLES.map((table) =>
          fetchAllRows<{ user_id: string }>((from, to) =>
            (supabase.from(table as never) as any)
              .select("user_id")
              .gt("quiz_passed_at", since)
              .order("user_id")
              .order("day_number")
              .range(from, to),
          ),
        ),
      );
      return perTable.flat();
    },
  });
}

/**
 * Last 7 days across the learner roster, leaving out staff and test accounts.
 * A page with its own filters (Team Progress) passes its filtered `learners` so the card counts the same people.
 * Quiet learners open in Team Progress, or through `onOpenLearner` when already there.
 */
export function ThisWeekCard({
  learners,
  onOpenLearner,
}: {
  learners?: Pick<TeamProgressRow, "userId" | "name" | "lastActive">[];
  onOpenLearner?: (userId: string) => void;
}) {
  const team = useTeamProgress(!learners);
  const passed = useDaysPassedThisWeek();
  const [showAll, setShowAll] = useState(false);

  const week = useMemo(() => {
    const roster = learners ?? team.data?.filter((r) => !isStaffOrTestAccount(r.email, r.isAdmin));
    if (!roster || !passed.data) return null;
    return summarizeWeek(roster, passed.data);
  }, [learners, team.data, passed.data]);

  if (team.error || passed.error) {
    return (
      <PageLoadError
        inline
        title="Couldn't load this week's numbers. Check your connection and try again."
        retrying={team.isFetching || passed.isFetching}
        onRetry={() => {
          if (team.error) void team.refetch();
          if (passed.error) void passed.refetch();
        }}
      />
    );
  }

  const quiet = week ? (showAll ? week.quiet : week.quiet.slice(0, QUIET_SHOWN)) : [];
  const rowClass =
    "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted/60";

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarDays className="h-4 w-4 text-primary" />
          This week
          <span className="text-xs font-normal text-muted-foreground">
            {learners ? "Last 7 days, for the tier and accounts picked below" : "Last 7 days, staff and test accounts left out"}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!week ? (
          <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading this week…
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border p-2">
                <dt className="text-[11px] text-muted-foreground">Active learners</dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {week.active} <span className="text-xs font-normal text-muted-foreground">of {week.total}</span>
                </dd>
              </div>
              <div className="rounded-lg border p-2">
                <dt className="text-[11px] text-muted-foreground">Days completed</dt>
                <dd className="text-lg font-semibold tabular-nums">{week.daysDone}</dd>
              </div>
              <div className="rounded-lg border p-2">
                <dt className="text-[11px] text-muted-foreground">Gone quiet</dt>
                <dd className="text-lg font-semibold tabular-nums">{week.quiet.length}</dd>
              </div>
            </dl>
            {week.quiet.length === 0 ? (
              <p className="text-xs text-muted-foreground">Everyone who has started was active in the last 7 days.</p>
            ) : (
              <div>
                <h3 className="mb-1 text-xs font-medium text-muted-foreground">Started, then no activity for 7+ days. Tap one to open them.</h3>
                <ul className="divide-y">
                  {quiet.map((l) => {
                    const body = (
                      <>
                        <span className="min-w-0 truncate font-medium">{l.name}</span>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                          {l.days} days
                          <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </>
                    );
                    return (
                      <li key={l.userId}>
                        {onOpenLearner ? (
                          <button type="button" className={rowClass} onClick={() => onOpenLearner(l.userId)}>
                            {body}
                          </button>
                        ) : (
                          <Link to={`/team-progress?learner=${l.userId}`} className={rowClass}>
                            {body}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {week.quiet.length > QUIET_SHOWN && (
                  <Button variant="ghost" size="sm" className="mt-1 min-h-11" onClick={() => setShowAll((v) => !v)}>
                    {showAll ? "Show fewer" : `Show all ${week.quiet.length}`}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
