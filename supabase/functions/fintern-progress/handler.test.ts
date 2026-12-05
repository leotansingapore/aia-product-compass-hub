// deno test supabase/functions/fintern-progress/handler.test.ts
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { handle, type CmfasRow, type F60Row, type Reader } from "./handler.ts";
import { LESSONS } from "./lessons.gen.ts";

type Attempt = CmfasRow;
type Pass = { user_id: string; day_number: number; quiz_passed_at: string };
type Fake = {
  seen?: string | null; tier?: string; opened?: string[]; attempts?: Attempt[]; cmfasError?: string;
  f60?: F60Row[]; open14?: { day_number: number; quiz_attempts: number }[]; subs?: { item_id: string; submitted_at: string }[]; f60Error?: string; subsError?: string;
  cohort?: Pass[]; cohortError?: string;
  refl?: { track: 14 | 60; day_number: number; reflection_answers: unknown; at: string }[]; reflError?: string; reflSince?: string[];
};
function fakeReader(rows: { day_number: number; quiz_passed_at: string }[] | null, asked: string[] = [], f: Fake = {}): Reader {
  let tier = f.tier ?? 'explorer';
  return {
    profileId: async (email) => { asked.push(email); return { id: rows ? 'u1' : null, error: null }; },
    completed: async () => ({ rows: rows ?? [], error: null }),
    firstSeen: async () => ({ at: f.seen ?? null, error: null }),
    tier: async () => ({ tier, error: null }),
    openFirst60: async (id) => { f.opened?.push(id); if (tier === 'explorer') tier = 'papers_taker'; return { error: null }; },
    cmfasAttempts: async () => ({ rows: f.attempts ?? [], error: f.cmfasError ?? null }),
    first60: async () => ({ rows: f.f60 ?? [], error: f.f60Error ?? null }),
    openQuizzes14: async () => ({ rows: f.open14 ?? [], error: null }),
    submissions: async () => ({ rows: f.subs ?? [], error: f.subsError ?? null }),
    cohort: async () => ({ rows: f.cohort ?? [], error: f.cohortError ?? null }),
    reflections: async (_id, since) => { f.reflSince?.push(since); return { rows: f.refl ?? [], error: f.reflError ?? null }; },
  };
}
const post = (body: unknown, secret?: string) => new Request('https://x/fintern-progress', {
  method: 'POST', body: JSON.stringify(body), headers: secret === undefined ? {} : { 'x-fintern-secret': secret },
});
const NOW = Date.parse('2026-12-05T02:00:00Z');
const run = (req: Request, rows: { day_number: number; quiz_passed_at: string }[] | null, asked: string[] = [], f: Fake = {}) =>
  handle(req, { secret: 's3cret', reader: () => fakeReader(rows, asked, f), now: () => NOW });

Deno.test('a wrong, missing or unset secret reads nothing', async () => {
  const asked: string[] = [];
  assertEquals((await run(post({ email: 'a@b.co' }, 'nope'), [], asked)).status, 401);
  assertEquals((await run(post({ email: 'a@b.co' }), [], asked)).status, 401);
  assertEquals((await handle(post({ email: 'a@b.co' }, ''), { secret: '', reader: () => fakeReader([], asked) })).status, 401);
  assertEquals(asked.length, 0);
});
Deno.test('a bad email is refused before any read', async () => {
  const asked: string[] = [];
  assertEquals((await run(post({ email: 'nope' }, 's3cret'), [], asked)).status, 400);
  assertEquals(asked.length, 0);
});
Deno.test('no account: found false', async () => {
  assertEquals(await (await run(post({ email: 'a@b.co' }, 's3cret'), null)).json(), { found: false });
});
Deno.test('days done, the latest, and Day 14 as finished', async () => {
  const asked: string[] = [];
  const r = await run(post({ email: ' A@B.co ' }, 's3cret'), [
    { day_number: 1, quiz_passed_at: '2026-10-15T02:00:00Z' },
    { day_number: 2, quiz_passed_at: '2026-10-17T02:00:00Z' },
  ], asked);
  assertEquals(await r.json(), { found: true, days_done: 2, last_done_at: '2026-10-17T02:00:00Z', finished: false, first_login_at: null, first_60_open: false, cmfas: {}, cmfas_sittings: [],
    first_60: { days_done: 0, last_done_at: null, finished: false, last_tried_at: null }, assignments: {}, quiz_retries: [], passed_days: [], reflections: [] });
  assertEquals(asked, ['a@b.co']);
  const all = Array.from({ length: 14 }, (_, i) => ({ day_number: i + 1, quiz_passed_at: `2026-10-${String(10 + i).padStart(2, '0')}T02:00:00Z` }));
  assertEquals((await (await run(post({ email: 'a@b.co' }, 's3cret'), all)).json()).finished, true);
});
Deno.test('only POST', async () => {
  assertEquals((await run(new Request('https://x/fintern-progress', { method: 'GET', headers: { 'x-fintern-secret': 's3cret' } }), [])).status, 405);
});

const fourteen = Array.from({ length: 14 }, (_, i) => ({ day_number: i + 1, quiz_passed_at: `2026-10-${String(10 + i).padStart(2, '0')}T02:00:00Z` }));
Deno.test('their first look at the Academy comes back as first_login_at', async () => {
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { seen: '2026-10-21T05:00:00Z' })).json();
  assertEquals(j.first_login_at, '2026-10-21T05:00:00Z');
});
Deno.test('open_first_60 after Day 14 opens it (Leo, 2026-10-21)', async () => {
  const opened: string[] = [];
  const j = await (await run(post({ email: 'a@b.co', open_first_60: true }, 's3cret'), fourteen, [], { opened })).json();
  assertEquals(opened, ['u1']);
  assertEquals(j.first_60_open, true);
});
Deno.test('open_first_60 before Day 14 opens nothing', async () => {
  const opened: string[] = [];
  const two = fourteen.slice(0, 2);
  const j = await (await run(post({ email: 'a@b.co', open_first_60: true }, 's3cret'), two, [], { opened })).json();
  assertEquals(opened, []);
  assertEquals(j.first_60_open, false);
});
Deno.test('a plain read never opens it, even after Day 14', async () => {
  const opened: string[] = [];
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), fourteen, [], { opened })).json();
  assertEquals(opened, []);
  assertEquals(j.first_60_open, false);
});
Deno.test('a higher tier already reads as open and is left alone', async () => {
  const j = await (await run(post({ email: 'a@b.co', open_first_60: true }, 's3cret'), fourteen, [], { tier: 'post_rnf' })).json();
  assertEquals(j.first_60_open, true);
});
Deno.test('CMFAS Prep practice per paper: questions answered and the last sitting; mistake retests not counted (Leo, 2026-12-03)', async () => {
  const attempts = [
    { module: 'res-5', total: 150, mode: 'simulation', taken_at: '2026-11-20T02:00:00Z' },
    { module: 'res-5', total: 30, mode: 'chapter', taken_at: '2026-11-28T02:00:00Z' },
    { module: 'res-5', total: 30, mode: 'mistakes', taken_at: '2026-11-30T02:00:00Z' },
    { module: 'm9', total: 10, mode: null, taken_at: '2026-11-01T02:00:00Z' },
  ];
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { attempts })).json();
  assertEquals(j.cmfas, {
    'res-5': { answered: 180, last_at: '2026-11-28T02:00:00Z' },
    m9: { answered: 10, last_at: '2026-11-01T02:00:00Z' },
  });
});
Deno.test('a failed CMFAS read leaves cmfas out and still answers the Academy part', async () => {
  const r = await run(post({ email: 'a@b.co' }, 's3cret'), fourteen, [], { cmfasError: 'boom' });
  assertEquals(r.status, 200);
  const j = await r.json();
  assertEquals([j.finished, 'cmfas' in j, 'cmfas_sittings' in j], [true, false, false]);
});

const f60 = (day_number: number, quiz_passed_at: string | null, quiz_attempts = 1, reflection_submitted_at: string | null = null, updated_at: string | null = null): F60Row =>
  ({ day_number, quiz_passed_at, quiz_attempts, reflection_submitted_at, updated_at });
Deno.test('First 60 Days: passed quizzes count, Day 60 by its reflection alone, the latest done (Leo, 2026-12-04)', async () => {
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { f60: [
    f60(1, '2026-11-01T02:00:00Z'), f60(2, '2026-11-03T02:00:00Z'), f60(3, null, 4), f60(60, null, 0, '2026-11-05T02:00:00Z'),
  ] })).json();
  assertEquals(j.first_60, { days_done: 3, last_done_at: '2026-11-05T02:00:00Z', finished: true, last_tried_at: null });
  const k = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { f60: [f60(59, '2026-11-04T02:00:00Z'), f60(60, null, 0)] })).json();
  assertEquals(k.first_60, { days_done: 1, last_done_at: '2026-11-04T02:00:00Z', finished: false, last_tried_at: null });
});
Deno.test('quizzes tried and not passed, in both tracks', async () => {
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], {
    open14: [{ day_number: 5, quiz_attempts: 3 }], f60: [f60(1, '2026-11-01T02:00:00Z', 2), f60(2, null, 4), f60(3, null, 0)],
  })).json();
  assertEquals(j.quiz_retries, [{ track: 14, day: 5, attempts: 3 }, { track: 60, day: 2, attempts: 4 }]);
});
Deno.test('assignments: the earliest hand-in of each', async () => {
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { subs: [
    { item_id: 'assignment-03-field-observation', submitted_at: '2026-11-09T02:00:00Z' },
    { item_id: 'assignment-07-100-whys', submitted_at: '2026-11-02T02:00:00Z' },
    { item_id: 'assignment-03-field-observation', submitted_at: '2026-11-04T02:00:00Z' },
  ] })).json();
  assertEquals(j.assignments, { 'assignment-03-field-observation': '2026-11-04T02:00:00Z', 'assignment-07-100-whys': '2026-11-02T02:00:00Z' });
});
Deno.test('a failed First 60 or hand-in read leaves that field out and still answers', async () => {
  const r = await run(post({ email: 'a@b.co' }, 's3cret'), [{ day_number: 1, quiz_passed_at: '2026-10-15T02:00:00Z' }], [], { f60Error: 'boom', subsError: 'boom' });
  assertEquals(r.status, 200);
  const j = await r.json();
  assertEquals([j.days_done, 'first_60' in j, 'assignments' in j], [1, false, false]);
});

Deno.test('their last First 60 quiz try: the latest touch of a row with a try on it (Leo, 2026-12-05)', async () => {
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { f60: [
    f60(1, '2026-11-01T02:00:00Z', 1, null, '2026-11-01T02:00:00Z'), f60(2, null, 3, null, '2026-11-20T02:00:00Z'), f60(3, null, 0, null, '2026-11-25T02:00:00Z'),
  ] })).json();
  assertEquals(j.first_60.last_tried_at, '2026-11-20T02:00:00Z');
});
Deno.test('CMFAS sittings of the last 14 days, newest first, mistake retests included (Leo, 2026-12-05)', async () => {
  const s = (attempt_id: string, taken_at: string, passed: boolean, mode = 'simulation'): Attempt =>
    ({ attempt_id, module: 'm9', mode, score: passed ? 80 : 55, correct: passed ? 40 : 27, total: 50, passed, taken_at });
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { attempts: [
    s('old', '2026-11-20T02:00:00Z', false), s('a1', '2026-12-01T02:00:00Z', false), s('a2', '2026-12-04T02:00:00Z', true, 'mistakes'),
  ] })).json();
  assertEquals(j.cmfas_sittings, [
    { attempt_id: 'a2', module: 'm9', mode: 'mistakes', score: 80, correct: 40, total: 50, passed: true, taken_at: '2026-12-04T02:00:00Z' },
    { attempt_id: 'a1', module: 'm9', mode: 'simulation', score: 55, correct: 27, total: 50, passed: false, taken_at: '2026-12-01T02:00:00Z' },
  ]);
});
// Learner u1 started 10 days ago with 3 passes. Others: their days done 10 days after their own start.
const pass = (user_id: string, start: string, offsets: number[]): Pass[] =>
  offsets.map((d, i) => ({ user_id, day_number: i + 1, quiz_passed_at: new Date(Date.parse(start) + d * 86_400_000).toISOString() }));
const me = pass('u1', '2026-11-25T02:00:00Z', [0, 2, 4]);
Deno.test('First 60 pace: the median days done by others at the same point in their own run (Leo, 2026-12-05)', async () => {
  const cohort = [...me,
    ...pass('a', '2026-09-01T02:00:00Z', [0, 1, 2, 3, 4, 5, 6, 20]), // 7 by day 10 (the 20th-day pass is later)
    ...pass('b', '2026-09-01T02:00:00Z', [0, 1, 2, 3, 4]), // 5
    ...pass('c', '2026-10-01T02:00:00Z', [0, 2, 4, 6, 8, 10]), // 6, the pass on day 10 itself counts
    ...pass('d', '2026-12-01T02:00:00Z', [0, 1, 2]), // only 4 days in: has not got that far
  ];
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { cohort })).json();
  assertEquals(j.first_60_pace, { days_in: 10, median_days: 6, learners: 3 });
});
Deno.test('no First 60 pass of their own, or a failed cohort read: no pace', async () => {
  const others = pass('a', '2026-09-01T02:00:00Z', [0, 1]);
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { cohort: others })).json();
  const k = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { cohort: [...me, ...others], cohortError: 'boom' })).json();
  assertEquals(['first_60_pace' in j, 'first_60_pace' in k, k.found], [false, false, true]);
});

Deno.test('a lesson on request: its text without the quiz, the quiz on its own, the day titles and its link', async () => {
  const j = await (await run(post({ email: 'a@b.co', lesson: { track: 60, day: 7 } }, 's3cret'), [])).json();
  assertEquals([j.lesson.track, j.lesson.day, j.lesson.url], [60, 7, 'https://academy.finternship.com/learning-track/first-60-days/day/7']);
  assertEquals(typeof j.lesson.title, 'string');
  assertEquals(j.lesson.days.length, 60);
  assertEquals(j.lesson.quiz.length > 0 && j.lesson.quiz[0].options.some((o: { correct: boolean }) => o.correct), true);
  assertEquals(/## (Quick quiz|Quiz|Reflection worksheet)/.test(j.lesson.text), false);
  assertEquals(j.lesson.text.includes(j.lesson.quiz[0].question), false);
  assertEquals(typeof j.lesson.week_readme, 'string');
});
Deno.test('no track or day: the day they are on now, First 60 once Day 14 is done', async () => {
  const d14 = Array.from({ length: 14 }, (_, i) => ({ day_number: i + 1, quiz_passed_at: '2026-11-01T00:00:00Z' }));
  const j = await (await run(post({ email: 'a@b.co', lesson: {} }, 's3cret'), d14, [], {
    f60: [1, 2, 4].map((d) => ({ day_number: d, quiz_passed_at: '2026-11-20T00:00:00Z', quiz_attempts: 1, reflection_submitted_at: null })),
  })).json();
  assertEquals([j.lesson.track, j.lesson.day], [60, 3]);
  const k = await (await run(post({ email: 'a@b.co', lesson: {} }, 's3cret'), [{ day_number: 1, quiz_passed_at: '2026-11-01T00:00:00Z' }])).json();
  assertEquals([k.lesson.track, k.lesson.day, k.lesson.quiz.length], [14, 2, 0]);
});
Deno.test('a day or track that does not exist: lesson null, nothing else changes; no lesson asked: no field', async () => {
  for (const lesson of [{ track: 60, day: 61 }, { track: 30, day: 1 }, { track: 60, day: 'x' }]) {
    const j = await (await run(post({ email: 'a@b.co', lesson }, 's3cret'), [])).json();
    assertEquals([j.found, j.lesson], [true, null]);
  }
  assertEquals('lesson' in await (await run(post({ email: 'a@b.co' }, 's3cret'), [])).json(), false);
});
Deno.test('quiz passes of the last 10 days, newest first, both tracks', async () => {
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [
    { day_number: 13, quiz_passed_at: '2026-11-24T00:00:00Z' }, { day_number: 14, quiz_passed_at: '2026-11-26T00:00:00Z' },
  ], [], { f60: [
    { day_number: 1, quiz_passed_at: '2026-12-02T00:00:00Z', quiz_attempts: 1, reflection_submitted_at: null },
    { day_number: 2, quiz_passed_at: null, quiz_attempts: 2, reflection_submitted_at: null },
  ] })).json();
  assertEquals(j.passed_days, [{ track: 60, day: 1, at: '2026-12-02T00:00:00Z' }, { track: 14, day: 14, at: '2026-11-26T00:00:00Z' }]);
});
Deno.test('reflections of the last 14 days, each answer beside its prompt; a failed read leaves the field out', async () => {
  const since: string[] = [];
  const j = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { reflSince: since, refl: [
    { track: 60, day_number: 60, reflection_answers: { '2': ' second ', '1': 'first', '3': '' }, at: '2026-12-04T00:00:00Z' },
    { track: 14, day_number: 11, reflection_answers: { '1': 'an answer' }, at: '2026-12-01T00:00:00Z' },
    { track: 60, day_number: 8, reflection_answers: [], at: '2026-12-03T00:00:00Z' },
  ] })).json();
  assertEquals(since, ['2026-11-21T02:00:00.000Z']);
  assertEquals(j.reflections.map((r: { track: number; day: number }) => [r.track, r.day]), [[60, 60], [14, 11]]);
  assertEquals(j.reflections[0].answers.map((a: { answer: string }) => a.answer), ['first', 'second']);
  assertEquals(j.reflections[0].answers.map((a: { prompt: string }) => a.prompt), LESSONS['60']['60'].reflection.slice(0, 2));
  assertEquals(j.reflections[1].answers[0].prompt, null);
  const k = await (await run(post({ email: 'a@b.co' }, 's3cret'), [], [], { reflError: 'boom' })).json();
  assertEquals([k.found, 'reflections' in k], [true, false]);
});
