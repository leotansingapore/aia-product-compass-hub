// deno test supabase/functions/fintern-progress/handler.test.ts
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { handle, type Reader } from "./handler.ts";

type Attempt = { module: string; total: number; mode: string | null; taken_at: string };
type Fake = { seen?: string | null; tier?: string; opened?: string[]; attempts?: Attempt[]; cmfasError?: string };
function fakeReader(rows: { day_number: number; quiz_passed_at: string }[] | null, asked: string[] = [], f: Fake = {}): Reader {
  let tier = f.tier ?? 'explorer';
  return {
    profileId: async (email) => { asked.push(email); return { id: rows ? 'u1' : null, error: null }; },
    completed: async () => ({ rows: rows ?? [], error: null }),
    firstSeen: async () => ({ at: f.seen ?? null, error: null }),
    tier: async () => ({ tier, error: null }),
    openFirst60: async (id) => { f.opened?.push(id); if (tier === 'explorer') tier = 'papers_taker'; return { error: null }; },
    cmfasAttempts: async () => ({ rows: f.attempts ?? [], error: f.cmfasError ?? null }),
  };
}
const post = (body: unknown, secret?: string) => new Request('https://x/fintern-progress', {
  method: 'POST', body: JSON.stringify(body), headers: secret === undefined ? {} : { 'x-fintern-secret': secret },
});
const run = (req: Request, rows: { day_number: number; quiz_passed_at: string }[] | null, asked: string[] = [], f: Fake = {}) =>
  handle(req, { secret: 's3cret', reader: () => fakeReader(rows, asked, f) });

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
  assertEquals(await r.json(), { found: true, days_done: 2, last_done_at: '2026-10-17T02:00:00Z', finished: false, first_login_at: null, first_60_open: false, cmfas: {} });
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
  assertEquals([j.finished, 'cmfas' in j], [true, false]);
});
