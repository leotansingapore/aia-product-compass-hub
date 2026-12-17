import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { buildMessages, clean, invalid, sgWhen } from "./card.ts";

const ok = { name: "Tan Mei Ling", exam: "M9A", preferred: "2027-01-08T14:30" };

Deno.test("invalid accepts a full booking and refuses each missing or wrong field", () => {
  assertEquals(invalid(ok), null);
  assertEquals(invalid({ ...ok, name: "" }), "name is required");
  assertEquals(invalid({ ...ok, exam: "M5" }), "unknown exam");
  assertEquals(invalid({ ...ok, preferred: "" }), "preferred date and time is required");
  assertEquals(invalid({ ...ok, preferred: "next tuesday" }), "preferred date and time is required");
});

Deno.test("the preferred time is read as Singapore time", () => {
  assertStringIncludes(sgWhen("2027-01-08T14:30"), "2:30");
  assertStringIncludes(sgWhen("2027-01-08T14:30"), "8 Jan 2027");
});

Deno.test("typed text cannot ping the group or become a link", () => {
  assertEquals(clean('<at user_id="all"></at> Ann'), 'at user_id="all"/at Ann');
  const { card, text } = buildMessages({ ...ok, name: "[Claim](https://x.y)", sciId: "", accountName: "", email: "a@b.co" });
  const typed = JSON.stringify(card.body.elements.slice(0, 5));
  assertEquals(typed.includes('"markdown"'), false);
  assertStringIncludes(text, "SCI student ID: not given");
  assertStringIncludes(text, "Academy account: a@b.co");
});
