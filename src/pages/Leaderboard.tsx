import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  Crown,
  Medal,
  Award,
  Loader2,
  Trophy,
  ChevronDown,
  ChevronRight,
  CalendarCheck,
  FileCheck2,
  Brain,
  PlayCircle,
  Users,
} from "lucide-react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageLoadError } from "@/components/PageLoadError";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useNavigate, useParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useUserTier } from "@/hooks/useUserTier";
import AssignmentTracker from "@/components/leaderboard/AssignmentTracker";
import {
  useLearnerLeaderboard,
  type LeaderboardRow,
  type PointBreakdown,
} from "@/hooks/useLearnerLeaderboard";
import {
  useLearnerCompletedItems,
  type CompletedItem,
  type CompletedItemSource,
} from "@/hooks/useLearnerCompletedItems";
import { FEATURES, TIER_FEATURE_MATRIX, TIER_LEVELS, TIER_META, type FeatureKey, type TierLevel } from "@/lib/tiers";
import { HallOfFamePodium } from "@/components/leaderboard/HallOfFamePodium";

const RANK_GOLD = "#C4A24D";
const RANK_SILVER = "#A8A8A8";
const RANK_BRONZE = "#CD7F32";

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return <Crown className="h-5 w-5" style={{ color: RANK_GOLD }} />;
  if (rank === 2) return <Medal className="h-5 w-5" style={{ color: RANK_SILVER }} />;
  if (rank === 3) return <Award className="h-5 w-5" style={{ color: RANK_BRONZE }} />;
  return (
    <span className="whitespace-nowrap text-sm font-semibold text-muted-foreground tabular-nums">#{rank}</span>
  );
}

type BreakdownRow = {
  key: keyof PointBreakdown;
  label: string;
  weight: number;
  unit: string;
};

const BREAKDOWN_ROWS: readonly BreakdownRow[] = [
  { key: "first14Days", label: "First 14 Days: days completed", weight: 5, unit: "days" },
  { key: "first60Days", label: "First 60 Days: days completed", weight: 5, unit: "days" },
  { key: "next60Days", label: "Next 60 Days: days completed", weight: 5, unit: "days" },
  { key: "productMastery", label: "Product Mastery: days completed", weight: 5, unit: "days" },
  { key: "assignments", label: "Pre-RNF assignments submitted", weight: 50, unit: "assignments" },
  { key: "questionBank", label: "Question bank: correct answers", weight: 0.2, unit: "questions" },
  { key: "videos", label: "Core Products videos completed", weight: 2.5, unit: "videos" },
];

function formatPoints(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

const DETAIL_SECTIONS: readonly { source: CompletedItemSource; label: string }[] = [
  { source: "first_14_days", label: "First 14 Days" },
  { source: "first_60_days", label: "First 60 Days" },
  { source: "next_60_days", label: "Next 60 Days" },
  { source: "product_mastery", label: "Product Mastery" },
  { source: "assignments", label: "Assignments" },
  { source: "videos", label: "Core Products videos" },
];

const DAY_CHIP_SOURCES: ReadonlySet<CompletedItemSource> = new Set([
  "first_14_days",
  "first_60_days",
  "next_60_days",
  "product_mastery",
]);

function formatCompletedDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-SG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function prettyAssignment(slug: string): string {
  const m = slug.match(/^assignment-(\d+)-(.+)$/);
  if (!m) return slug;
  const words = m[2]
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return `Assignment ${Number(m[1])}: ${words}`;
}

function CompletedItemsPanel({ userId }: { userId: string }) {
  const { data, isLoading, isFetching, error, refetch } = useLearnerCompletedItems(userId, true);

  return (
    <div className="mt-3 border-t pt-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Completed
      </div>
      {isLoading ? (
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading completions…
        </div>
      ) : error ? (
        <div className="mt-2">
          <PageLoadError
            inline
            title="Couldn't load completed items. Check your connection and try again."
            retrying={isFetching}
            onRetry={() => void refetch()}
          />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="mt-2 text-xs italic text-muted-foreground">
          Nothing completed yet.
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-2.5">
          {DETAIL_SECTIONS.map(({ source, label }) => {
            const items: CompletedItem[] = data.filter((d) => d.source === source);
            if (items.length === 0) return null;
            if (DAY_CHIP_SOURCES.has(source)) {
              const sorted = [...items].sort(
                (a, b) => Number(a.itemKey) - Number(b.itemKey),
              );
              return (
                <div key={source}>
                  <div className="text-[11px] font-medium text-muted-foreground">
                    {label}: {items.length} {items.length === 1 ? "day" : "days"}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {sorted.map((item) => (
                      <span
                        key={item.itemKey}
                        title={`Completed ${formatCompletedDate(item.completedOn)}`}
                        className="rounded border bg-background px-1.5 py-0.5 text-[11px] tabular-nums text-foreground"
                      >
                        {item.itemLabel}
                      </span>
                    ))}
                  </div>
                </div>
              );
            }
            return (
              <div key={source}>
                <div className="text-[11px] font-medium text-muted-foreground">{label}</div>
                <div className="mt-1 flex flex-col gap-1">
                  {items.map((item) => (
                    <div
                      key={item.itemKey}
                      className="flex items-baseline justify-between gap-3 text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {source === "assignments"
                          ? prettyAssignment(item.itemLabel)
                          : item.itemLabel}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatCompletedDate(item.completedOn)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LeaderboardTable({
  rows,
  tier,
  filter,
  canViewDetails,
}: {
  rows: LeaderboardRow[];
  tier: TierLevel;
  filter: string;
  canViewDetails: boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const pool = rows.filter((r) => r.tier === tier);
    // Re-rank within tier scope so #1 on each board is truly first.
    const reranked = pool.map((r, i) => ({ ...r, rank: i + 1 }));
    const q = filter.trim().toLowerCase();
    if (!q) return reranked;
    return reranked.filter((r) => r.name.toLowerCase().includes(q));
  }, [rows, tier, filter]);

  if (filtered.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 p-10 text-center text-sm text-muted-foreground">
          <Trophy className="h-6 w-6" />
          <div>No one on this leaderboard yet. Complete a day, quiz, or assignment to get on the board.</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="divide-y">
        {filtered.map((row) => {
          const isOpen = expanded === row.userId;
          return (
            <div
              key={row.userId}
              className={cn(
                "transition-colors",
                row.isCurrentUser && "bg-primary/5 ring-1 ring-primary/20",
              )}
            >
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : row.userId)}
                className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/40"
              >
                <div className="flex h-8 w-10 shrink-0 items-center justify-center">
                  <RankIcon rank={row.rank} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{row.name}</span>
                    {row.isCurrentUser && (
                      <Badge variant="secondary" className="text-[10px]">
                        You
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold tabular-nums">
                    {formatPoints(row.totalPoints)} pts
                  </div>
                </div>
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>
              {isOpen && (
                <div className="border-t bg-muted/20 px-4 py-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Point breakdown
                  </div>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {BREAKDOWN_ROWS.map(({ key, label, weight, unit }) => {
                      const points = row.breakdown[key];
                      if (points === 0) return null;
                      const count = points / weight;
                      return (
                        <div
                          key={key}
                          className="flex items-baseline justify-between gap-3 text-xs"
                        >
                          <span className="min-w-0 flex-1 truncate text-muted-foreground">
                            {label}
                          </span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {formatPoints(count)} {unit} × {formatPoints(weight)} pt
                          </span>
                          <span className="w-16 shrink-0 text-right font-semibold tabular-nums">
                            {formatPoints(points)} pt
                          </span>
                        </div>
                      );
                    })}
                    {BREAKDOWN_ROWS.every(({ key }) => row.breakdown[key] === 0) && (
                      <div className="text-xs italic text-muted-foreground">
                        No points yet. Time to get started.
                      </div>
                    )}
                  </div>
                  {(canViewDetails || row.isCurrentUser) && (
                    <CompletedItemsPanel userId={row.userId} />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function YourRankBanner({ rows, tier }: { rows: LeaderboardRow[]; tier: TierLevel }) {
  const me = useMemo(() => {
    const pool = rows.filter((r) => r.tier === tier);
    const reranked = pool.map((r, i) => ({ ...r, rank: i + 1 }));
    return reranked.find((r) => r.isCurrentUser);
  }, [rows, tier]);

  if (!me) return null;

  return (
    <Card className="border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
      <CardContent className="flex items-center gap-3 p-3 sm:p-3 md:p-3">
        <div className="flex h-10 w-10 items-center justify-center">
          {/* Below the podium RankIcon is just "#N", which the line beside it already says. */}
          {me.rank <= 3 ? <RankIcon rank={me.rank} /> : <Trophy className="h-5 w-5 text-muted-foreground" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Your rank
          </div>
          <div className="text-sm font-semibold">
            #{me.rank}: {formatPoints(me.totalPoints)} pts
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type PointRow = {
  icon: typeof CalendarCheck;
  activity: string;
  points: string;
  note?: string;
  /** The page that earns it; decides which tier can score it today. */
  feature: FeatureKey;
};

// Mirrors get_learner_leaderboard (20260805074500): 5 pt per day stamped done on each
// day track, 50 pt per assignment, 0.2 pt per question ever answered right, 2.5 pt per
// Core Products video.
export const POINT_ROWS: readonly PointRow[] = [
  {
    icon: CalendarCheck,
    activity: "First 14 Days, day completed",
    points: "5 pt",
    note: "tap Mark complete at the end of each day",
    feature: FEATURES.EXPLORER_TRACK,
  },
  {
    icon: CalendarCheck,
    activity: "First 60 Days, day completed",
    points: "5 pt",
    note: "pass the day's quiz",
    feature: FEATURES.PRE_RNF_TRACK,
  },
  {
    icon: CalendarCheck,
    activity: "Product Mastery, day completed",
    points: "5 pt",
    note: "pass the day's quiz",
    feature: FEATURES.PRE_RNF_TRACK,
  },
  {
    icon: FileCheck2,
    activity: "Assignment submitted",
    points: "50 pt",
    note: "each First 60 or Next 60 Days assignment uploaded for review",
    feature: FEATURES.PRE_RNF_TRACK,
  },
  {
    icon: Brain,
    activity: "Question bank, question answered correctly",
    points: "0.2 pt",
    note: "each question counts once",
    feature: FEATURES.QUESTION_BANKS,
  },
  {
    icon: PlayCircle,
    activity: "Core Products training video completed",
    points: "2.5 pt",
    note: "only videos under Core Products count",
    feature: FEATURES.PRODUCTS,
  },
  {
    icon: CalendarCheck,
    activity: "Next 60 Days, day completed",
    points: "5 pt",
    note: "pass the day's quiz",
    feature: FEATURES.POST_RNF_TRACK,
  },
];

/** Rules this tier can score now, and the rest with the tier that opens each. Null tier (admins) sees all. */
export function splitPointRows(tier: TierLevel | null) {
  const open = (r: PointRow) => !tier || TIER_FEATURE_MATRIX[tier].includes(r.feature);
  return {
    now: POINT_ROWS.filter(open),
    later: POINT_ROWS.filter((r) => !open(r)).map((r) => ({
      ...r,
      opensAt: TIER_LEVELS.find((t) => TIER_FEATURE_MATRIX[t].includes(r.feature)) ?? "post_rnf",
    })),
  };
}

function PointRowCells({ icon: Icon, activity, points, note }: PointRow) {
  return (
    <>
      <TableCell className="py-2.5">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-medium leading-tight">{activity}</div>
            {note && <div className="text-[11px] text-muted-foreground">{note}</div>}
          </div>
        </div>
      </TableCell>
      <TableCell className="py-2.5 text-right">
        <span className="inline-flex min-w-[56px] justify-center rounded-md border border-amber-200/60 bg-amber-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          {points}
        </span>
      </TableCell>
    </>
  );
}

function PointsReferenceTable({ tier }: { tier: TierLevel | null }) {
  const { now, later } = splitPointRows(tier);
  return (
    <Card id="points" className="scroll-mt-20">
      <CardContent className="p-0">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <div className="text-sm font-semibold">How points are earned</div>
            <div className="text-xs text-muted-foreground">
              Tiebreaker: distinct days active, then name.
            </div>
          </div>
          <Badge variant="secondary" className="hidden sm:inline-flex text-[10px]">
            {now.length} {now.length === 1 ? "way" : "ways"} to score now
          </Badge>
        </div>
        <div className="overflow-x-auto -mx-1 sm:mx-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-full text-[11px] uppercase tracking-wider">
                  Activity
                </TableHead>
                <TableHead className="whitespace-nowrap text-right text-[11px] uppercase tracking-wider">
                  Points
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {now.map((row) => (
                <TableRow key={row.activity}>
                  <PointRowCells {...row} />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {later.length > 0 && (
          <details className="border-t px-4 py-1.5 text-xs text-muted-foreground">
            <summary className="cursor-pointer py-1.5 font-medium">
              {later.length} more {later.length === 1 ? "way to score unlocks" : "ways to score unlock"} at a later tier
            </summary>
            <ul className="mt-2 space-y-1">
              {later.map((r) => (
                <li key={r.activity}>
                  {r.activity}, {r.points} (opens at {TIER_META[r.opensAt].label})
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

export default function Leaderboard() {
  const { user } = useSimplifiedAuth();
  const { tier } = useUserTier();
  const { isAdmin, isMasterAdmin } = usePermissions();
  const admin = isAdmin() || isMasterAdmin();
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  // A bare /leaderboard opens the tab an admin used last. Written straight to storage:
  // the tab switch changes route and remounts this page before a state updater would run.
  let savedTab: string | null = null;
  try { savedTab = localStorage.getItem("leaderboard-tab"); } catch { /* storage blocked */ }
  const activeTab = tab === "tracker" || (!tab && admin && savedTab === "tracker") ? "tracker" : "rankings";
  const scopedTier =
    tier === "explorer" || tier === "papers_taker" || tier === "post_rnf"
      ? tier
      : null;
  const query = useLearnerLeaderboard(user?.id ?? null, scopedTier);

  const rows = query.data ?? [];

  const rankings = query.isLoading ? (
    <div className="flex items-center justify-center py-20 animate-in fade-in fill-mode-both [animation-delay:250ms]">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  ) : query.error ? (
    <PageLoadError
      inline
      title="Couldn't load the leaderboard. Check your connection and try again."
      retrying={query.isFetching}
      onRetry={() => void query.refetch()}
    />
  ) : scopedTier ? (
    (() => {
      const tierRows = rows
        .filter((r) => r.tier === scopedTier)
        .map((r, i) => ({ ...r, rank: i + 1 }));
      return (
        <div className="space-y-3">
          <div className="inline-flex rounded-md border bg-muted/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {TIER_META[scopedTier].label} Leaderboard
          </div>
          <HallOfFamePodium rows={tierRows} />
          <YourRankBanner rows={rows} tier={scopedTier} />
          <LeaderboardTable
            rows={rows}
            tier={scopedTier}
            filter=""
            canViewDetails={admin}
          />
        </div>
      );
    })()
  ) : (
    <Card>
      <CardContent className="p-10 text-center text-sm text-muted-foreground">
        The leaderboard opens once your tier is assigned.
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <Helmet>
        <title>Leaderboard | FINternship</title>
      </Helmet>
      <div className="overflow-hidden rounded-xl border bg-gradient-to-br from-amber-50 via-background to-background p-5 dark:from-amber-950/20">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 ring-1 ring-amber-500/20">
            <Trophy className="h-5 w-5 text-amber-500" />
          </div>
          <div className="flex-auto">
            <h1 className="whitespace-nowrap text-2xl font-bold font-serif tracking-tight">Leaderboard</h1>
            {/* The rules sit under the whole list; this gets a learner there in one tap. */}
            {activeTab === "rankings" && (
              <a href="#points" className="inline-flex min-h-6 items-center text-xs text-primary hover:underline">
                How points are earned
              </a>
            )}
          </div>
          {admin && (
            <Button asChild variant="outline" size="sm" className="shrink-0 gap-1.5">
              <RouterLink to="/team-progress">
                <Users className="h-3.5 w-3.5" />
                Team Progress
              </RouterLink>
            </Button>
          )}
        </div>
      </div>

      {admin ? (
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            try { localStorage.setItem("leaderboard-tab", v); } catch { /* storage blocked */ }
            navigate(v === "tracker" ? "/leaderboard/tracker" : "/leaderboard");
          }}
          className="space-y-5"
        >
          <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-grid">
            <TabsTrigger value="rankings">Rankings</TabsTrigger>
            <TabsTrigger value="tracker">Assignment Tracker</TabsTrigger>
          </TabsList>
          <TabsContent value="rankings" className="space-y-5">
            {rankings}
            <PointsReferenceTable tier={admin ? null : scopedTier} />
          </TabsContent>
          <TabsContent value="tracker">
            <AssignmentTracker enabled={admin} />
          </TabsContent>
        </Tabs>
      ) : (
        <>
          {rankings}
          <PointsReferenceTable tier={admin ? null : scopedTier} />
        </>
      )}
    </div>
  );
}
