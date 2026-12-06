// Opens a session as another user so an admin sees the app exactly as they do.
// Admins may view learners; only a master admin may view another admin.
// The app keeps the admin's own session and blocks writes while viewing (src/lib/viewAsReadOnly.ts).
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";
import { viewAsRefusal } from "./rule.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  try {
    const { userId } = await req.json().catch(() => ({}));
    if (typeof userId !== "string" || !userId) return json({ error: "userId is required" }, 400);

    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
    });
    const { data: me, error: meErr } = await authClient.auth.getUser();
    if (meErr || !me.user) return json({ error: "Unauthorized" }, 401);

    const service = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
    const roleOf = async (id: string) => {
      const { data, error } = await service.rpc("get_user_admin_role", { user_id: id });
      if (error) throw error;
      return (data as string | null) || "user";
    };
    const [myRole, theirRole] = await Promise.all([roleOf(me.user.id), roleOf(userId)]);
    const refusal = viewAsRefusal(myRole, theirRole, me.user.id === userId);
    if (refusal) return json({ error: refusal.error }, refusal.status);

    const { data: target, error: targetErr } = await service.auth.admin.getUserById(userId);
    if (targetErr || !target.user?.email) return json({ error: "User not found" }, 404);

    // generateLink never sends an email; verifying its token server-side turns it into a session.
    const { data: link, error: linkErr } = await service.auth.admin.generateLink({
      type: "magiclink",
      email: target.user.email,
    });
    if (linkErr || !link.properties?.hashed_token) throw linkErr ?? new Error("No token");
    const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
    const { data: verified, error: verifyErr } = await anon.auth.verifyOtp({
      token_hash: link.properties.hashed_token,
      type: "magiclink",
    });
    if (verifyErr || !verified.session) throw verifyErr ?? new Error("No session");

    const { data: profile } = await service
      .from("profiles")
      .select("display_name, first_name, last_name")
      .eq("user_id", userId)
      .maybeSingle();
    const name =
      profile?.display_name ||
      [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
      target.user.email;

    console.log(`admin-view-as: ${me.user.id} (${myRole}) viewing ${userId}`);
    // The whole session: the app writes it to its auth storage as-is and reloads.
    return json({ session: verified.session, name });
  } catch (e) {
    console.error("admin-view-as failed", e);
    return json({ error: e instanceof Error ? e.message : "Could not open their view" }, 500);
  }
});
