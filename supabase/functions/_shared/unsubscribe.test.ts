// deno test supabase/functions/_shared/unsubscribe.test.ts
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { isUnsubscribeToken, unsubscribeToken } from "./unsubscribe.ts";

const KEY = "test-key";

Deno.test("a user's own token unsubscribes them", async () => {
  const t = await unsubscribeToken("user-a", KEY);
  assertEquals(await isUnsubscribeToken("user-a", t, KEY), true);
});

Deno.test("one user's token cannot unsubscribe another user", async () => {
  const t = await unsubscribeToken("user-a", KEY);
  assertEquals(await isUnsubscribeToken("user-b", t, KEY), false);
});

Deno.test("a token made with another key, a cut token or an empty one is refused", async () => {
  const t = await unsubscribeToken("user-a", KEY);
  assertEquals(await isUnsubscribeToken("user-a", await unsubscribeToken("user-a", "other-key"), KEY), false);
  assertEquals(await isUnsubscribeToken("user-a", t.slice(0, -1), KEY), false);
  assertEquals(await isUnsubscribeToken("user-a", "", KEY), false);
});
