import type { TierLevel } from "@/lib/tiers";
import { TOTAL_DAYS as F14_TOTAL } from "@/features/first-14-days/summaries";
import { TOTAL_DAYS as F60_TOTAL } from "@/features/first-60-days/summaries";
import { TOTAL_DAYS as N60_TOTAL } from "@/features/next-60-days/summaries";

const DAY_MS = 86_400_000;

// Demo logins and QA sign-ups: every account on these domains is a test account (prod profiles checked 2026-12-02);
// real learners sign up on gmail, hotmail, yahoo or AIA addresses.
const TEST_EMAIL = /^qa-hub-|@(demo\.com|example\.com|example\.test|mailinator\.com)$/i;

/** Staff (admin or master_admin) and test accounts are left out of learner lists unless an admin asks for them. */
export function isStaffOrTestAccount(email: string | null | undefined, isStaff: boolean): boolean {
  return isStaff || TEST_EMAIL.test((email ?? "").trim());
}

export function daysSince(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? Number.POSITIVE_INFINITY : Math.floor((now - t) / DAY_MS);
}

/** True when a learner who has studied has gone longer than `inactiveDays` without study; a missing date is not counted as inactivity. */
export function isInactive(lastStudied: string | null, inactiveDays: number, now = Date.now()): boolean {
  const idle = daysSince(lastStudied, now);
  return Number.isFinite(idle) && idle > inactiveDays;
}

/** Why a learner who has studied is At Risk: inactivity wins over low mastery, since it is the one an admin can chase today. */
export function atRiskReason(
  lastStudied: string | null,
  masteryPct: number,
  inactiveDays: number,
  now = Date.now(),
): string {
  if (isInactive(lastStudied, inactiveDays, now)) return `No study for ${daysSince(lastStudied, now)} days`;
  return `${Math.round(masteryPct)}% mastered`;
}

/** The day track a learner on this tier is working through, with the team progress field that counts its days. */
export function currentTrack(tier: TierLevel): { label: string; field: "f14Done" | "f60Done" | "n60Done"; total: number } {
  if (tier === "post_rnf") return { label: "Next 60 Days", field: "n60Done", total: N60_TOTAL };
  if (tier === "papers_taker") return { label: "First 60 Days", field: "f60Done", total: F60_TOTAL };
  return { label: "First 14 Days", field: "f14Done", total: F14_TOTAL };
}

/** Mean percentage over quiz attempts, or null when there are none to average. */
/** The tier a learner is already on when their pending request no longer starts from it, so approving would move them to the wrong tier. */
export function outOfDateTier(fromTier: TierLevel, currentTier: TierLevel | undefined): TierLevel | null {
  return currentTier && currentTier !== fromTier ? currentTier : null;
}

export function quizAverage(rows: { score: number | null; total_questions: number | null }[]): number | null {
  const pcts = rows
    .filter((r) => (r.total_questions ?? 0) > 0)
    .map((r) => ((r.score ?? 0) / (r.total_questions as number)) * 100);
  return pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
}

// Singapore has no daylight saving, so its calendar date is UTC shifted 8 hours.
const sgDate = (t: number) => Math.floor((t + 8 * 3_600_000) / DAY_MS);

/** "today", "yesterday" or "N days ago" by Singapore calendar date, so 23:00 last night reads as yesterday at 09:00. */
export function lastActiveLabel(iso: string | null | undefined, now = Date.now()): string {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(t)) return "never";
  const d = sgDate(now) - sgDate(t);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  return `${d} days ago`;
}

/** One cutoff for "this week": active learners, days completed and quiet learners all count from exactly 7 days ago. */
export const weekStart = (now = Date.now()) => now - 7 * DAY_MS;

export function activeThisWeek(iso: string | null | undefined, now = Date.now()): boolean {
  return (iso ? Date.parse(iso) : NaN) > weekStart(now);
}

export type WeekSummary = {
  active: number;
  total: number;
  daysDone: number;
  quiet: { userId: string; name: string; days: number }[];
};

/**
 * The last 7 days for a learner roster that already leaves out staff and test accounts.
 * Active and quiet share Team Progress's cutoff (`activeThisWeek`), so the two pages agree.
 * Quiet learners did study once and then stopped; most recently quiet first, since they are the easiest to win back.
 */
export function summarizeWeek(
  learners: { userId: string; name: string; lastActive: string | null }[],
  passedThisWeek: { user_id: string }[],
  now = Date.now(),
): WeekSummary {
  const ids = new Set(learners.map((l) => l.userId));
  const active = learners.filter((l) => activeThisWeek(l.lastActive, now));
  return {
    active: active.length,
    total: learners.length,
    daysDone: passedThisWeek.filter((r) => ids.has(r.user_id)).length,
    quiet: learners
      .filter((l) => !active.includes(l) && Number.isFinite(daysSince(l.lastActive, now)))
      .map((l) => ({ userId: l.userId, name: l.name, days: daysSince(l.lastActive, now) }))
      .sort((a, b) => a.days - b.days),
  };
}

/** The written answers in a saved reflection as [question key, answer], skipping blanks; reflections are stored as { questionKey: answer }. */
export function reflectionAnswers(raw: unknown): [string, string][] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, unknown>).filter(
    (e): e is [string, string] => typeof e[1] === "string" && e[1].trim().length > 0,
  );
}

/** The question a reflection answer belongs to; answers are keyed by the prompt's number, as the day page saves them. */
export function questionFor(prompts: { index: number; question: string }[] | undefined, key: string): string | undefined {
  return prompts?.find((p) => String(p.index) === key)?.question;
}

export type LearnerReflection = { track: string; day: number; at: string; answers: [string, string][] };
type ReflectionRow = { day_number: number; reflection_answers: unknown; at: string | null };

/** A learner's saved reflections across the day tracks, newest first; unsaved drafts and blank ones are left out. */
export function collectReflections(byTrack: Record<string, ReflectionRow[]>): LearnerReflection[] {
  return Object.entries(byTrack)
    .flatMap(([track, rows]) =>
      rows.map((r) => ({ track, day: r.day_number, at: r.at, answers: reflectionAnswers(r.reflection_answers) })),
    )
    .filter((r): r is LearnerReflection => !!r.at && r.answers.length > 0)
    .sort((a, b) => b.at.localeCompare(a.at));
}
