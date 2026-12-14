import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";
import { isUnsubscribeToken } from "../_shared/unsubscribe.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Signed-out by design: the link in the digest and bulk emails works without signing in. The HMAC token limits
// each link to its own user, and the only write is turning that user's digest and bulk emails off.
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  // POST only: mail scanners open GET links, and a GET that unsubscribed would remove people who never asked.
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  // Mail apps' one-click (RFC 8058) POST a form body with u and t in the query; the /unsubscribe page posts JSON.
  const url = new URL(req.url);
  let u = url.searchParams.get("u") ?? "";
  let t = url.searchParams.get("t") ?? "";
  if (req.headers.get("content-type")?.includes("application/json")) {
    const body = await req.json().catch(() => ({}));
    u = String(body?.u ?? u);
    t = String(body?.t ?? t);
  }
  if (!u || !t || !(await isUnsubscribeToken(u, t))) return json({ error: "This unsubscribe link is not valid" }, 400);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await supabase
    .from("profiles")
    .update({ email_opt_out: true })
    .eq("user_id", u)
    .select("user_id");
  if (error) {
    console.error("email-unsubscribe update failed:", error.message);
    return json({ error: "Could not save, please try again" }, 500);
  }
  if (!data?.length) return json({ error: "No account matches this link" }, 404);
  return json({ success: true });
});
