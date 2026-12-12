import { useCallback, useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { TOTAL_DAYS } from "@/features/first-14-days/summaries";
import { userTierQueryKey } from "@/hooks/useUserTier";
import { onlyMarksRead } from "@/lib/progressPatch";

const LEGACY_KEY = "first-14-days-progress-v1";
const MIGRATION_FLAG = "first-14-days-migration-done";
const PROGRESS_CACHE_PREFIX = "first-14-days-progress-cache-";

// Hydrating from localStorage lets the hub render lock/completion state on the
// first paint, before the Supabase round-trip resolves. Without this the page
// momentarily believes the user has no progress and renders the lock screen
// pointing them back to the previous day.
function readCachedProgress(userId: string): Record<number, DayProgress> | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(PROGRESS_CACHE_PREFIX + userId);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return undefined;
    return parsed as Record<number, DayProgress>;
  } catch {
    return undefined;
  }
}

function writeCachedProgress(userId: string, data: Record<number, DayProgress>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PROGRESS_CACHE_PREFIX + userId, JSON.stringify(data));
  } catch {
    // Quota / private-mode failures are non-fatal — server state is the truth.
  }
}

export type ReflectionAnswers = Record<string, string>;

export type DayProgress = {
  readAt?: string;
  quizPassedAt?: string;
  quizScore?: number;
  quizAttempts?: number;
  reflectionAnswers?: ReflectionAnswers;
  reflectionSavedAt?: string;
};

type Row = {
  user_id: string;
  day_number: number;
  read_at: string | null;
  quiz_score: number | null;
  quiz_attempts: number;
  quiz_passed_at: string | null;
  reflection_answers: unknown;
  reflection_saved_at: string | null;
  updated_at: string;
};

function coerceAnswers(raw: unknown): ReflectionAnswers | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: ReflectionAnswers = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function rowToDayProgress(row: Row): DayProgress {
  return {
    readAt: row.read_at ?? undefined,
    quizPassedAt: row.quiz_passed_at ?? undefined,
    quizScore: row.quiz_score ?? undefined,
    quizAttempts: row.quiz_attempts,
    reflectionAnswers: coerceAnswers(row.reflection_answers),
    reflectionSavedAt: row.reflection_saved_at ?? undefined,
  };
}

async function fetchProgress(userId: string): Promise<Record<number, DayProgress>> {
  const { data, error } = await supabase
    .from("first_14_days_progress")
    .select("*")
    .eq("user_id", userId)
    .range(0, 99);
  if (error) throw error;
  const out: Record<number, DayProgress> = {};
  for (const row of (data ?? []) as Row[]) {
    out[row.day_number] = rowToDayProgress(row);
  }
  return out;
}

type LegacyShape = {
  startedAt?: string;
  days?: Record<number, DayProgress>;
};

async function migrateLegacyIfNeeded(userId: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (localStorage.getItem(MIGRATION_FLAG) === "1") return false;
  const raw = localStorage.getItem(LEGACY_KEY);
  if (!raw) {
    localStorage.setItem(MIGRATION_FLAG, "1");
    return false;
  }
  try {
    const parsed = JSON.parse(raw) as LegacyShape;
    const days = parsed.days ?? {};
    const rows = Object.entries(days)
      .filter(([, p]) => p && (p.readAt || p.quizPassedAt || p.quizScore !== undefined || p.reflectionAnswers))
      .map(([dayStr, p]) => ({
        user_id: userId,
        day_number: Number(dayStr),
        read_at: p.readAt ?? null,
        quiz_score: p.quizScore ?? null,
        quiz_attempts: p.quizAttempts ?? 0,
        quiz_passed_at: p.quizPassedAt ?? null,
        reflection_answers: p.reflectionAnswers ?? null,
        reflection_saved_at: p.reflectionSavedAt ?? null,
      }));
    if (rows.length > 0) {
      const { error } = await supabase
        .from("first_14_days_progress")
        .upsert(rows, { onConflict: "user_id,day_number" });
      if (error) throw error;
    }
    localStorage.removeItem(LEGACY_KEY);
    localStorage.setItem(MIGRATION_FLAG, "1");
    return true;
  } catch (err) {
    console.warn("First 14 Days legacy migration failed; will skip future attempts:", err);
    localStorage.setItem(MIGRATION_FLAG, "1");
    return false;
  }
}

export function useFirst14DaysProgress() {
  const { user } = useSimplifiedAuth();
  const { isActualAdmin } = useAdmin();
  const qc = useQueryClient();
  const userId = user?.id ?? null;
  const adminBypass = isActualAdmin;

  const progressQuery = useQuery({
    queryKey: ["first-14-days-progress", userId],
    queryFn: async () => {
      if (!userId) return {} as Record<number, DayProgress>;
      const data = await fetchProgress(userId);
      writeCachedProgress(userId, data);
      return data;
    },
    enabled: Boolean(userId),
    staleTime: 30_000,
    // Paint the hub immediately on revisits using the last-seen progress
    // snapshot, then let the refetch reconcile with Supabase.
    placeholderData: userId ? readCachedProgress(userId) : undefined,
  });

  useEffect(() => {
    if (!userId) return;
    migrateLegacyIfNeeded(userId).then((didMigrate) => {
      if (didMigrate) qc.invalidateQueries({ queryKey: ["first-14-days-progress", userId] });
    });
  }, [userId, qc]);

  const daysMap = progressQuery.data ?? {};

  const upsertMutation = useMutation({
    // One retry covers the common Supabase token-rotation 401 window without
    // hammering on a real RLS/network failure.
    retry: 1,
    mutationFn: async (input: {
      dayNumber: number;
      patch: Partial<{
        read_at: string | null;
        quiz_score: number | null;
        quiz_attempts: number;
        quiz_passed_at: string | null;
        reflection_answers: ReflectionAnswers | null;
        reflection_saved_at: string | null;
      }>;
    }) => {
      if (!userId) throw new Error("Not signed in");
      const existing = daysMap[input.dayNumber] ?? {};
      const row = {
        user_id: userId,
        day_number: input.dayNumber,
        read_at: input.patch.read_at !== undefined ? input.patch.read_at : existing.readAt ?? null,
        quiz_score:
          input.patch.quiz_score !== undefined ? input.patch.quiz_score : existing.quizScore ?? null,
        quiz_attempts:
          input.patch.quiz_attempts !== undefined
            ? input.patch.quiz_attempts
            : existing.quizAttempts ?? 0,
        quiz_passed_at:
          input.patch.quiz_passed_at !== undefined
            ? input.patch.quiz_passed_at
            : existing.quizPassedAt ?? null,
        reflection_answers:
          input.patch.reflection_answers !== undefined
            ? input.patch.reflection_answers
            : existing.reflectionAnswers ?? null,
        reflection_saved_at:
          input.patch.reflection_saved_at !== undefined
            ? input.patch.reflection_saved_at
            : existing.reflectionSavedAt ?? null,
      };
      const { error } = await supabase
        .from("first_14_days_progress")
        .upsert(row, { onConflict: "user_id,day_number" });
      if (error) throw error;
    },
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: ["first-14-days-progress", userId] });
      const prev = qc.getQueryData<Record<number, DayProgress>>(["first-14-days-progress", userId]);
      qc.setQueryData<Record<number, DayProgress>>(["first-14-days-progress", userId], (old) => {
        const base = old ?? {};
        const existing = base[input.dayNumber] ?? {};
        const patched: DayProgress = {
          readAt:
            input.patch.read_at !== undefined
              ? input.patch.read_at ?? undefined
              : existing.readAt,
          quizPassedAt:
            input.patch.quiz_passed_at !== undefined
              ? input.patch.quiz_passed_at ?? undefined
              : existing.quizPassedAt,
          quizScore:
            input.patch.quiz_score !== undefined
              ? input.patch.quiz_score ?? undefined
              : existing.quizScore,
          quizAttempts:
            input.patch.quiz_attempts !== undefined
              ? input.patch.quiz_attempts
              : existing.quizAttempts,
          reflectionAnswers:
            input.patch.reflection_answers !== undefined
              ? input.patch.reflection_answers ?? undefined
              : existing.reflectionAnswers,
          reflectionSavedAt:
            input.patch.reflection_saved_at !== undefined
              ? input.patch.reflection_saved_at ?? undefined
              : existing.reflectionSavedAt,
        };
        return { ...base, [input.dayNumber]: patched };
      });
      return { prev };
    },
    onError: (err, input, ctx) => {
      if (ctx?.prev) qc.setQueryData(["first-14-days-progress", userId], ctx.prev);
      // Silent rollback is what made the original bug invisible — the user
      // thought they'd finished, then the next day showed locked. Surface it.
      const message = err instanceof Error ? err.message : "Couldn't save your progress";
      // A missed read mark is written again the next time the lesson end is reached; nothing the learner did was lost.
      if (onlyMarksRead(input.patch)) return;
      toast.error("Progress didn't save", {
        description: `${message}. Check your connection and try again.`,
      });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["first-14-days-progress", userId] });
      // Points and rank come from these rows: refresh the board after every write.
      qc.invalidateQueries({ queryKey: ["learner-leaderboard"] });
      // Keep the localStorage snapshot in sync with the optimistic state so
      // the next cold load paints the right icons.
      if (userId) {
        const latest = qc.getQueryData<Record<number, DayProgress>>([
          "first-14-days-progress",
          userId,
        ]);
        if (latest) writeCachedProgress(userId, latest);
      }
    },
  });

  const getDay = useCallback(
    (dayNumber: number): DayProgress => daysMap[dayNumber] ?? {},
    [daysMap],
  );

  const isDayComplete = useCallback(
    (dayNumber: number): boolean => {
      const d = daysMap[dayNumber];
      if (!d) return false;
      return Boolean(d.quizPassedAt);
    },
    [daysMap],
  );

  const isUnlocked = useCallback(
    (dayNumber: number): boolean => {
      if (adminBypass) return true;
      if (dayNumber <= 1) return true;
      return isDayComplete(dayNumber - 1);
    },
    [adminBypass, isDayComplete],
  );

  const currentDay = useCallback((): number => {
    for (let d = 1; d <= TOTAL_DAYS; d++) if (!isDayComplete(d)) return d;
    return TOTAL_DAYS;
  }, [isDayComplete]);

  const completedCount = useCallback((): number => {
    let n = 0;
    for (let d = 1; d <= TOTAL_DAYS; d++) if (isDayComplete(d)) n++;
    return n;
  }, [isDayComplete]);

  const markRead = useCallback(
    (dayNumber: number) => {
      if (!userId) return;
      if (daysMap[dayNumber]?.readAt) return;
      upsertMutation.mutate({
        dayNumber,
        patch: { read_at: new Date().toISOString() },
      });
    },
    [userId, daysMap, upsertMutation],
  );

  // The quiz is gone; `quiz_passed_at` is still the day's completion stamp
  // because the leaderboard, team-progress and tracker-export RPCs count it.
  // Resolves once the write confirms so the caller can open the next day
  // without a "Day locked" flash.
  const markDayComplete = useCallback(
    async (dayNumber: number) => {
      if (!userId || daysMap[dayNumber]?.quizPassedAt) return;
      await upsertMutation.mutateAsync({
        dayNumber,
        patch: { quiz_passed_at: new Date().toISOString() },
      });
      // Finishing the course opens Papers-taker and pings the recruiting team's
      // Lark group. The function decides who counts (Explorers only); it never
      // blocks the learner. Refetching the tier unlocks the app without a reload.
      if (dayNumber === TOTAL_DAYS) {
        supabase.functions.invoke("notify-f14-finished").then(({ error }) => {
          if (error) console.warn("notify-f14-finished failed (non-blocking):", error);
          qc.invalidateQueries({ queryKey: userTierQueryKey(userId) });
        });
      }
    },
    [userId, daysMap, upsertMutation, qc],
  );

  const reset = useCallback(async () => {
    if (!userId) return;
    // Returning the deleted rows is mandatory here: a DELETE that RLS filters
    // to zero rows still resolves with `error === null`, so an error-only check
    // reported a successful reset while every day stayed complete. This table
    // has no `id` column — its key is (user_id, day_number).
    const hadProgress = Object.keys(daysMap).length > 0;
    const { data, error } = await supabase
      .from("first_14_days_progress")
      .delete()
      .eq("user_id", userId)
      .select("day_number");
    if (error) throw error;
    if (hadProgress && (!data || data.length === 0)) {
      throw new Error(
        "Nothing was reset: the server rejected the delete. Your progress is unchanged.",
      );
    }
    qc.invalidateQueries({ queryKey: ["first-14-days-progress", userId] });
  }, [userId, qc, daysMap]);

  const unmarkDayCompleteAsAdmin = useCallback(
    (dayNumber: number) => {
      if (!userId || !isActualAdmin) return;
      upsertMutation.mutate({
        dayNumber,
        patch: { quiz_passed_at: null },
      });
    },
    [userId, isActualAdmin, upsertMutation],
  );

  const progress = useMemo(() => ({ days: daysMap }), [daysMap]);

  return {
    progress,
    isLoading: progressQuery.isLoading,
    // A failed load is not "no progress": pages offer Retry instead of 0 days done and false locks.
    loadFailed: progressQuery.isError && progressQuery.data === undefined,
    retryLoad: progressQuery.refetch,
    retrying: progressQuery.isFetching,
    isActualAdmin,
    getDay,
    isDayComplete,
    isUnlocked,
    currentDay,
    completedCount,
    markRead,
    markDayComplete,
    unmarkDayCompleteAsAdmin,
    reset,
  };
}
