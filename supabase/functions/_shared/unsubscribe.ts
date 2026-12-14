// Per-user unsubscribe links for the digest and bulk emails. The token is an HMAC of the user id, so nothing is
// stored and a link only ever unsubscribes the user it was made for.
// shortcut: keyed by the service role key (server-only); rotating that key voids links in emails already sent.
// Upgrade to a dedicated UNSUBSCRIBE_SECRET if the key is ever rotated on a schedule.
const enc = new TextEncoder();

async function hmacHex(key: string, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function unsubscribeToken(userId: string, key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""): Promise<string> {
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return hmacHex(key, `unsubscribe:${userId}`);
}

export async function isUnsubscribeToken(userId: string, token: string, key?: string): Promise<boolean> {
  const want = await unsubscribeToken(userId, key);
  if (token.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

/** The footer link (an app page with one button, so mail scanners that open links cannot unsubscribe anyone)
 *  and the RFC 8058 one-click headers that mail apps POST to directly. */
export async function unsubscribeLinks(userId: string, appUrl: string) {
  const q = `u=${encodeURIComponent(userId)}&t=${await unsubscribeToken(userId)}`;
  return {
    page: `${appUrl}/unsubscribe?${q}`,
    headers: {
      "List-Unsubscribe": `<${Deno.env.get("SUPABASE_URL")}/functions/v1/email-unsubscribe?${q}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
