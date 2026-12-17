// CMFAS exam booking from /cmfas-exams/book-exam: posts the booking to the
// exam-bookings Lark group. Replaces the old Lark form (tinyurl CMFASregistration2025).
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";
import { buildMessages, clean, invalid } from "./card.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Lark answers HTTP 200 with a non-zero code when it refuses a message.
async function post(hook: string, payload: unknown): Promise<boolean> {
  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const out = await res.json().catch(() => ({}));
    const code = out.code ?? out.StatusCode ?? 0;
    if (!res.ok || code !== 0) {
      console.error("lark refused", res.status, JSON.stringify(out));
      return false;
    }
    return true;
  } catch (e) {
    console.error("lark post error", e);
    return false;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const url = Deno.env.get("SUPABASE_URL")!;
  const authClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: userRes, error: userErr } = await authClient.auth.getUser();
  if (userErr || !userRes.user) return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({}));
  const form = {
    name: clean(body.name),
    exam: clean(body.exam, 10),
    sciId: clean(body.sciId, 40),
    preferred: clean(body.preferred, 16),
  };
  const reason = invalid(form);
  if (reason) return json({ error: reason }, 400);

  // Name and email of the signed-in account come from the database, so the
  // team can match the booking even if the typed name differs.
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: p } = await db.from("profiles").select("display_name, first_name, last_name, email")
    .eq("user_id", userRes.user.id).maybeSingle();

  const hook = Deno.env.get("LARK_EXAM_BOOKING_WEBHOOK");
  if (!hook) {
    console.error("LARK_EXAM_BOOKING_WEBHOOK not set");
    return json({ error: "booking channel not set up" }, 500);
  }

  // shortcut: no per-learner rate limit; signed-in learners only, add one if the group gets spammed.
  const booking = {
    ...form,
    accountName: clean([p?.first_name, p?.last_name].filter(Boolean).join(" ") || p?.display_name),
    email: clean(p?.email ?? userRes.user.email ?? "no email on file"),
  };
  // Kept so the Studio's team-sops job can copy it into the Lark exam table and text the learner.
  // No props.app, so the academy usage counts (which filter on it) leave it out.
  const { error: logErr } = await db.from("app_events").insert({ user_id: userRes.user.id, event: "exam_booking", props: booking });
  if (logErr) console.error("exam_booking log failed", logErr.message);
  const { card, text } = buildMessages(booking);
  const sent =
    (await post(hook, { msg_type: "interactive", card })) ||
    (await post(hook, { msg_type: "text", content: { text } }));
  return json({ sent }, sent ? 200 : 502);
});
