import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.3";
import { handle, type CmfasRow, type F60Row } from "./handler.ts";

Deno.serve((req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return handle(req, {
    secret: Deno.env.get('FINTERN_ACCOUNT_SECRET') ?? '',
    reader: () => ({
      profileId: async (email) => {
        const { data, error } = await db.from('profiles').select('user_id').eq('email', email).maybeSingle();
        return { id: (data as { user_id?: string } | null)?.user_id ?? null, error: error?.message ?? null };
      },
      completed: async (userId) => {
        const { data, error } = await db.from('first_14_days_progress').select('day_number, quiz_passed_at')
          .eq('user_id', userId).not('quiz_passed_at', 'is', null);
        return { rows: (data ?? []) as { day_number: number; quiz_passed_at: string }[], error: error?.message ?? null };
      },
      firstSeen: async (userId) => {
        const [ev, prof] = await Promise.all([
          db.from('app_events').select('created_at').eq('user_id', userId).eq('props->>app', 'academy')
            .order('created_at', { ascending: true }).limit(1),
          db.from('profiles').select('password_changed_at').eq('user_id', userId).maybeSingle(),
        ]);
        const error = ev.error?.message ?? prof.error?.message ?? null;
        const at = [(ev.data?.[0] as { created_at?: string } | undefined)?.created_at, (prof.data as { password_changed_at?: string | null } | null)?.password_changed_at]
          .filter((x): x is string => !!x).sort()[0] ?? null;
        return { at, error };
      },
      tier: async (userId) => {
        const { data, error } = await db.from('user_access_tiers').select('tier_level').eq('user_id', userId).maybeSingle();
        return { tier: (data as { tier_level?: string } | null)?.tier_level ?? null, error: error?.message ?? null };
      },
      openFirst60: async (userId) => {
        const { error } = await db.from('user_access_tiers').update({ tier_level: 'papers_taker' }).eq('user_id', userId).eq('tier_level', 'explorer');
        return { error: error?.message ?? null };
      },
      cmfasAttempts: async (userId) => {
        // shortcut: the newest 1000 sittings only (the API's row cap); page it if anyone ever gets near that.
        const { data, error } = await db.from('cmfas_attempts').select('module, total, mode, taken_at, attempt_id, score, correct, passed')
          .eq('user_id', userId).order('taken_at', { ascending: false }).limit(1000);
        return { rows: (data ?? []) as CmfasRow[], error: error?.message ?? null };
      },
      first60: async (userId) => {
        const { data, error } = await db.from('first_60_days_progress').select('day_number, quiz_passed_at, quiz_attempts, reflection_submitted_at, updated_at')
          .eq('user_id', userId).range(0, 99);
        return { rows: (data ?? []) as F60Row[], error: error?.message ?? null };
      },
      openQuizzes14: async (userId) => {
        const { data, error } = await db.from('first_14_days_progress').select('day_number, quiz_attempts')
          .eq('user_id', userId).is('quiz_passed_at', null).gt('quiz_attempts', 0);
        return { rows: (data ?? []) as { day_number: number; quiz_attempts: number }[], error: error?.message ?? null };
      },
      submissions: async (userId) => {
        const { data, error } = await db.from('assignment_submissions').select('item_id, submitted_at')
          .eq('user_id', userId).eq('product_id', 'first-60-days-assignments').range(0, 499);
        return { rows: (data ?? []) as { item_id: string; submitted_at: string }[], error: error?.message ?? null };
      },
      cohort: async () => {
        // shortcut: 5000 passes (611 from 16 learners on 2026-12-05); page it when the cohort nears that.
        const { data, error } = await db.from('first_60_days_progress').select('user_id, day_number, quiz_passed_at')
          .not('quiz_passed_at', 'is', null).range(0, 4999);
        return { rows: (data ?? []) as { user_id: string; day_number: number; quiz_passed_at: string }[], error: error?.message ?? null };
      },
      reflections: async (userId, since) => {
        // First 14 stamps a save, First 60 a submit.
        const [a, b] = await Promise.all([
          db.from('first_14_days_progress').select('day_number, reflection_answers, at:reflection_saved_at').eq('user_id', userId).gte('reflection_saved_at', since).limit(20),
          db.from('first_60_days_progress').select('day_number, reflection_answers, at:reflection_submitted_at').eq('user_id', userId).gte('reflection_submitted_at', since).limit(20),
        ]);
        type R = { day_number: number; reflection_answers: unknown; at: string };
        return {
          rows: [...((a.data ?? []) as R[]).map((r) => ({ ...r, track: 14 as const })), ...((b.data ?? []) as R[]).map((r) => ({ ...r, track: 60 as const }))],
          error: a.error?.message ?? b.error?.message ?? null,
        };
      },
    }),
  });
});
