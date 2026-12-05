// A FINtern's First 14 Days progress, for ActivityTracker and nothing else.
//
// The MoneyBees checks in on a FINtern who has stalled (Leo, 2026-10-19:
// "it should be able to tell their progress"). ActivityTracker asks with the
// same FINTERN_ACCOUNT_SECRET it opens their account with. Narrow on purpose:
// one email in, the days they marked complete out, nothing else about them.
//
// Leo, 2026-10-21: also when they first opened the Academy (a check-in that
// evening), and once Day 14 is done The MoneyBees opens First 60 Days for them
// (`open_first_60: true`): explorer becomes papers_taker, never anything else.
//
// Leo, 2026-12-03: also their CMFAS Prep practice per paper (same login), so
// The MoneyBees can tell them to book a paper once they are halfway through it.
//
// Leo, 2026-12-04: also their First 60 Days days, the assignments they handed in and
// quizzes they keep failing, so The MoneyBees can mark each week in their group, ask
// about an assignment, nudge one they skipped and offer help on a stubborn quiz.
//
// Leo, 2026-12-05: also their last First 60 quiz try (a quiet spell), their CMFAS sittings of
// the last 14 days (a failed one gets a retest nudge) and their First 60 pace against everyone's.

import { sameSecret } from '../create-fintern-account/handler.ts'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The slice of the admin client this reads with, so a test can stand in for it. */
export interface Reader {
  profileId(email: string): Promise<{ id: string | null; error: string | null }>
  /** Their First 14 Days rows marked complete: the day and when. */
  completed(userId: string): Promise<{ rows: { day_number: number; quiz_passed_at: string }[]; error: string | null }>
  /** The earliest sign they opened the Academy: their first page open or password change. */
  firstSeen(userId: string): Promise<{ at: string | null; error: string | null }>
  tier(userId: string): Promise<{ tier: string | null; error: string | null }>
  /** explorer to papers_taker, touching no other tier. */
  openFirst60(userId: string): Promise<{ error: string | null }>
  /** Their CMFAS Prep sittings (cmfas_attempts): paper, questions in it, mode, when. */
  cmfasAttempts(userId: string): Promise<{ rows: CmfasRow[]; error: string | null }>
  /** Their First 60 Days rows. */
  first60(userId: string): Promise<{ rows: F60Row[]; error: string | null }>
  /** First 14 Days quizzes tried and not yet passed. */
  openQuizzes14(userId: string): Promise<{ rows: { day_number: number; quiz_attempts: number }[]; error: string | null }>
  /** Their First 60 Days assignment hand-ins (assignment_submissions, product first-60-days-assignments). */
  submissions(userId: string): Promise<{ rows: { item_id: string; submitted_at: string }[]; error: string | null }>
  /** Every learner's First 60 Days quiz passes, for the pace everyone keeps. */
  cohort(): Promise<{ rows: { user_id: string; day_number: number; quiz_passed_at: string }[]; error: string | null }>
}

export type F60Row = { day_number: number; quiz_passed_at: string | null; quiz_attempts: number | null; reflection_submitted_at: string | null; updated_at?: string | null }
export type CmfasRow = { module: string; total: number; mode: string | null; taken_at: string; attempt_id?: string; score?: number | null; correct?: number | null; passed?: boolean | null }

/** First 60 Days done the Academy's way (useFirst60DaysProgress isDayComplete): the quiz passed; Day 60 has only its reflection. */
export function first60State(rows: F60Row[]) {
  const doneAt = (r: F60Row) => r.quiz_passed_at ?? (r.day_number === 60 ? r.reflection_submitted_at : null)
  const done = rows.filter(doneAt)
  return {
    days_done: new Set(done.map((r) => r.day_number)).size,
    last_done_at: done.map((r) => doneAt(r) as string).sort().at(-1) ?? null,
    finished: done.some((r) => r.day_number === 60),
    // A quiz try bumps the row's updated_at (handle_updated_at trigger).
    last_tried_at: rows.filter((r) => (r.quiz_attempts ?? 0) > 0 && r.updated_at).map((r) => r.updated_at as string).sort().at(-1) ?? null,
  }
}

const DAY = 86_400_000

/** Days in since their first First 60 pass, and the median days done by everyone else who got that far, at that point in their own run. */
export function first60Pace(me: string, rows: { user_id: string; day_number: number; quiz_passed_at: string }[], now: number) {
  const by = new Map<string, number[]>()
  for (const r of rows) {
    const t = Date.parse(r.quiz_passed_at)
    if (!Number.isNaN(t)) by.set(r.user_id, [...(by.get(r.user_id) ?? []), t])
  }
  const mine = by.get(me)
  if (!mine) return null
  const daysIn = Math.floor((now - Math.min(...mine)) / DAY)
  const counts: number[] = []
  for (const [user, ts] of by) {
    const start = Math.min(...ts)
    if (user === me || now - start < daysIn * DAY) continue
    counts.push(ts.filter((t) => t <= start + daysIn * DAY).length)
  }
  counts.sort((a, b) => a - b)
  const mid = counts.length >> 1
  const median = counts.length === 0 ? null : counts.length % 2 ? counts[mid] : (counts[mid - 1] + counts[mid]) / 2
  return { days_in: daysIn, median_days: median, learners: counts.length }
}

/** Their CMFAS sittings in the last 14 days, newest first. */
export function cmfasSittings(rows: CmfasRow[], now: number) {
  return rows.filter((r) => Date.parse(r.taken_at) >= now - 14 * DAY)
    .sort((a, b) => (a.taken_at < b.taken_at ? 1 : -1))
    .map((r) => ({ attempt_id: r.attempt_id ?? null, module: r.module, mode: r.mode, score: r.score ?? null, correct: r.correct ?? null, total: r.total, passed: r.passed ?? null, taken_at: r.taken_at }))
}

/** The earliest hand-in per assignment. */
export function handedIn(rows: { item_id: string; submitted_at: string }[]) {
  const out: Record<string, string> = Object.create(null)
  for (const r of rows) if (!out[r.item_id] || r.submitted_at < out[r.item_id]) out[r.item_id] = r.submitted_at
  return out
}

/** Questions answered and the last sitting per paper. A retest of their mistakes repeats questions, so it is not counted. */
export function cmfasPractice(rows: CmfasRow[]) {
  // null prototype: a module named __proto__ stays a plain key on any runtime (Deno already strips __proto__)
  const out: Record<string, { answered: number; last_at: string }> = Object.create(null)
  for (const r of rows) {
    if (r.mode === 'mistakes') continue
    const m = (out[r.module] ??= { answered: 0, last_at: r.taken_at })
    m.answered += Number(r.total) || 0
    if (r.taken_at > m.last_at) m.last_at = r.taken_at
  }
  return out
}

/** The tiers First 60 Days opens for (src/lib/tiers.ts, pre-rnf-track). */
const FIRST_60_TIERS = ['papers_taker', 'post_rnf', 'level_1', 'level_2']

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export async function handle(req: Request, deps: { secret: string; reader: () => Reader; now?: () => number }): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!deps.secret || !sameSecret(req.headers.get('x-fintern-secret') ?? '', deps.secret)) {
    return json({ error: 'Unauthorized' }, 401)
  }
  const body = await req.json().catch(() => ({})) as { email?: unknown; open_first_60?: unknown }
  const email = String(body.email ?? '').trim().toLowerCase()
  if (!EMAIL.test(email) || email.length > 254) return json({ error: 'A valid email is required.' }, 400)
  const reader = deps.reader()
  const prof = await reader.profileId(email)
  if (prof.error) return json({ error: prof.error }, 500)
  if (!prof.id) return json({ found: false })
  const done = await reader.completed(prof.id)
  if (done.error) return json({ error: done.error }, 500)
  const days = [...new Set(done.rows.map((r) => r.day_number))]
  const last = done.rows.map((r) => r.quiz_passed_at).sort().at(-1) ?? null
  const finished = days.includes(14)
  // Only for someone who has finished First 14 Days, and only ever upward.
  if (body.open_first_60 === true && finished) {
    const opened = await reader.openFirst60(prof.id)
    if (opened.error) return json({ error: opened.error }, 500)
  }
  const [seen, tier, cmfas, f60, open14, subs, cohort] = await Promise.all([
    reader.firstSeen(prof.id), reader.tier(prof.id), reader.cmfasAttempts(prof.id),
    reader.first60(prof.id), reader.openQuizzes14(prof.id), reader.submissions(prof.id), reader.cohort(),
  ])
  const now = deps.now?.() ?? Date.now()
  const pace = cohort.error ? null : first60Pace(prof.id, cohort.rows, now)
  if (seen.error || tier.error) return json({ error: seen.error ?? tier.error }, 500)
  const retries = [
    ...(open14.error ? [] : open14.rows.map((r) => ({ track: 14, day: r.day_number, attempts: Number(r.quiz_attempts) || 0 }))),
    ...(f60.error ? [] : f60.rows.filter((r) => !r.quiz_passed_at && (r.quiz_attempts ?? 0) > 0)
      .map((r) => ({ track: 60, day: r.day_number, attempts: Number(r.quiz_attempts) || 0 }))),
  ]
  return json({
    found: true, days_done: days.length, last_done_at: last, finished,
    first_login_at: seen.at, first_60_open: FIRST_60_TIERS.includes(tier.tier ?? ''),
    // A failed CMFAS read leaves it out rather than failing the Academy check-ins.
    ...(cmfas.error ? {} : { cmfas: cmfasPractice(cmfas.rows), cmfas_sittings: cmfasSittings(cmfas.rows, now) }),
    // Likewise each of these: a failed read leaves its field out.
    ...(f60.error ? {} : { first_60: first60State(f60.rows) }),
    ...(subs.error ? {} : { assignments: handedIn(subs.rows) }),
    quiz_retries: retries,
    ...(pace ? { first_60_pace: pace } : {}),
  })
}
