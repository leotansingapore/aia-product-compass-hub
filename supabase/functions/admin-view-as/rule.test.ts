// deno test supabase/functions/admin-view-as/rule.test.ts
import { assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { viewAsRefusal } from "./rule.ts";

const status = (me: string, them: string, same = false) => viewAsRefusal(me, them, same)?.status ?? 200;

Deno.test("learners cannot open anyone's view", () => {
  assertEquals(status("user", "user"), 403);
  assertEquals(status("user", "admin"), 403);
});

Deno.test("admins open learners' views", () => {
  assertEquals(status("admin", "user"), 200);
  assertEquals(status("master_admin", "user"), 200);
});

Deno.test("only a master admin opens another admin's view", () => {
  assertEquals(status("admin", "admin"), 403);
  assertEquals(status("admin", "master_admin"), 403);
  assertEquals(status("master_admin", "admin"), 200);
  assertEquals(status("master_admin", "master_admin"), 200);
});

Deno.test("nobody opens their own account", () => {
  assertEquals(status("master_admin", "master_admin", true), 400);
});
