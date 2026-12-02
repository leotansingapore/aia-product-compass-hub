import type { TierLevel } from "@/lib/tiers";
import { TOTAL_DAYS as F14_TOTAL } from "@/features/first-14-days/summaries";
import { TOTAL_DAYS as F60_TOTAL } from "@/features/first-60-days/summaries";
import { TOTAL_DAYS as N60_TOTAL } from "@/features/next-60-days/summaries";

const DAY_MS = 86_400_000;

// Demo logins, QA round sign-ups (qa-hub-*) and earlier QA rounds on the reserved example.com domain.
const TEST_EMAIL = /^qa-hub-|@(demo|example)\.com$/i;

/** Staff (admin or master_admin) and test accounts are left out of learner lists unless an admin asks for them. */
export function isStaffOrTestAccount(email: string | null | undefined, isStaff: boolean): boolean {
  return isStaff || TEST_EMAIL.test((email ?? "").trim());
}

export function daysSince(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? Number.POSITIVE_INFINITY : Math.floor((now - t) / DAY_MS);
}

/** Why a learner is At Risk: inactivity wins over low mastery, since it is the one an admin can chase today. */
export function atRiskReason(
  lastStudied: string | null,
  masteryPct: number,
  inactiveDays: number,
  now = Date.now(),
): string {
  const idle = daysSince(lastStudied, now);
  if (!Number.isFinite(idle)) return "No study yet";
  if (idle > inactiveDays) return `No study for ${idle} days`;
  return `${Math.round(masteryPct)}% mastered`;
}

/** The day track a learner on this tier is working through, with the team progress field that counts its days. */
export function currentTrack(tier: TierLevel): { label: string; field: "f14Done" | "f60Done" | "n60Done"; total: number } {
  if (tier === "post_rnf") return { label: "Next 60 Days", field: "n60Done", total: N60_TOTAL };
  if (tier === "papers_taker") return { label: "First 60 Days", field: "f60Done", total: F60_TOTAL };
  return { label: "First 14 Days", field: "f14Done", total: F14_TOTAL };
}

/** Mean percentage over quiz attempts, or null when there are none to average. */
export function quizAverage(rows: { score: number | null; total_questions: number | null }[]): number | null {
  const pcts = rows
    .filter((r) => (r.total_questions ?? 0) > 0)
    .map((r) => ((r.score ?? 0) / (r.total_questions as number)) * 100);
  return pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
}

export function lastActiveLabel(iso: string | null | undefined, now = Date.now()): string {
  const d = daysSince(iso, now);
  if (!Number.isFinite(d)) return "never";
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  return `${d} days ago`;
}
