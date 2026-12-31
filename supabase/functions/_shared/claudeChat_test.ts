// deno test --allow-env supabase/functions/_shared/claudeChat_test.ts
// No live AI call is made here: `fetch` is replaced for every case.
import { CLAUDE_FAST, CLAUDE_WRITER, claudeChat } from "./claudeChat.ts";

type Obj = Record<string, any>;
const eq = (a: unknown, b: unknown, m: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
};
const says = (text: string, stop_reason = "end_turn") =>
  Response.json({
    id: "msg_1",
    content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text }],
    stop_reason,
    usage: { input_tokens: 100, cache_read_input_tokens: 20, output_tokens: 50 },
  });

/** Runs one call against a canned reply and hands back the answer and the request that was sent. */
const call = async (body: Obj, reply: Response | Error, opts: Parameters<typeof claudeChat>[2] = {}, key: string | null = "test") => {
  const real = globalThis.fetch;
  const before = Deno.env.get("ANTHROPIC_API_KEY");
  if (key) Deno.env.set("ANTHROPIC_API_KEY", key);
  else Deno.env.delete("ANTHROPIC_API_KEY");
  const sent: { url: string; headers: Obj; body: Obj }[] = [];
  globalThis.fetch = ((url: string, init: RequestInit) => {
    sent.push({ url, headers: init.headers as Obj, body: JSON.parse(String(init.body)) });
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  }) as typeof fetch;
  try {
    return { res: await claudeChat(body, CLAUDE_WRITER, opts), sent };
  } finally {
    globalThis.fetch = real;
    if (before === undefined) Deno.env.delete("ANTHROPIC_API_KEY");
    else Deno.env.set("ANTHROPIC_API_KEY", before);
  }
};
const hi = { model: "gpt-4o-mini", temperature: 0.2, max_tokens: 900, messages: [{ role: "system", content: "Rules" }, { role: "user", content: "Hi" }] };
const tool = {
  tools: [{
    type: "function",
    function: { name: "classify", description: "Pick one", parameters: { type: "object", properties: { score: { type: "number", minimum: 0, maximum: 1 }, pattern: { type: "string" } }, required: ["score"] } },
  }],
  tool_choice: { type: "function", function: { name: "classify" } },
};

Deno.test("no key: no call, and the caller keeps its own path", async () => {
  const { res, sent } = await call(hi, says("x"), {}, null);
  eq([res, sent.length], [null, 0], "untouched");
});

Deno.test("a plain chat maps both ways, without the parameters Claude refuses", async () => {
  const { res, sent } = await call(hi, says("Hello"));
  eq(sent[0].headers["x-api-key"], "test", "key header");
  eq(sent[0].body, {
    model: CLAUDE_WRITER,
    max_tokens: 4900,
    system: "Rules",
    messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
    thinking: { type: "adaptive", display: "omitted" },
    output_config: { effort: "low" },
  }, "request");
  const data = await res!.json();
  eq(data.choices, [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "Hello" } }], "choices");
  eq(data.usage, { prompt_tokens: 120, completion_tokens: 50, total_tokens: 170 }, "usage");
});

Deno.test("pictures and PDFs, by link or as data, reach Claude in its own shape", async () => {
  const { sent } = await call({
    messages: [{
      role: "user",
      content: [
        { type: "text", text: "Read" },
        { type: "image_url", image_url: { url: "https://x.test/a.png" } },
        { type: "image_url", image_url: { url: "data:image/png;base64,AAA" } },
        { type: "image_url", image_url: { url: "data:application/pdf;base64,BBB" } },
        { type: "file", file: { filename: "a.pdf", file_data: "data:application/pdf;base64,CCC" } },
      ],
    }],
  }, says("ok"));
  eq(sent[0].body.messages[0].content.slice(1), [
    { type: "image", source: { type: "url", url: "https://x.test/a.png" } },
    { type: "image", source: { type: "base64", media_type: "image/png", data: "AAA" } },
    { type: "document", source: { type: "base64", media_type: "application/pdf", data: "BBB" } },
    { type: "document", source: { type: "base64", media_type: "application/pdf", data: "CCC" } },
  ], "parts");
});

Deno.test("history starts on a user turn, merges repeats and drops empty messages", async () => {
  const { sent } = await call({
    messages: [{ role: "assistant", content: "Welcome" }, { role: "user", content: "a" }, { role: "assistant", content: "" }, { role: "user", content: "b" }],
  }, says("ok"));
  eq(sent[0].body.messages.map((m: Obj) => [m.role, m.content.length]), [["user", 1], ["assistant", 1], ["user", 2]], "turns");
  const alone = await call({ messages: [{ role: "system", content: "Do it" }] }, says("ok"));
  eq([alone.sent[0].body.system, alone.sent[0].body.messages[0].content[0].text], [undefined, "Do it"], "system-only prompt");
});

Deno.test("a forced tool comes back as that tool call", async () => {
  const { res, sent } = await call({ ...hi, ...tool }, says('{"score":0.5}'));
  const schema = sent[0].body.output_config.format.schema;
  eq([sent[0].body.tools, schema.additionalProperties, schema.properties.score], [undefined, false, { type: "number", description: "(minimum 0, maximum 1)" }], "schema");
  eq(schema.properties.pattern, { type: "string" }, "a property named like a keyword stays");
  const message = (await res!.json()).choices[0].message;
  eq([message.content, message.tool_calls[0].function], [null, { name: "classify", arguments: '{"score":0.5}' }], "tool call");
});

Deno.test("JSON output: object mode is cleaned, schema mode sends the schema", async () => {
  const object = await call({ ...hi, response_format: { type: "json_object" } }, says('```json\n{"a":1}\n```'));
  eq((await object.res!.json()).choices[0].message.content, '{"a":1}', "fences removed");
  const schema = await call({ ...hi, response_format: { type: "json_schema", json_schema: { name: "s", schema: { type: "object", properties: {} } } } }, says("{}"));
  eq(schema.sent[0].body.output_config.format, { type: "json_schema", schema: { type: "object", properties: {}, additionalProperties: false } }, "schema");
});

Deno.test("refused, failed, empty, broken-JSON and cut-off JSON answers all go back to the caller's path", async () => {
  const json = { ...hi, response_format: { type: "json_object" } };
  const cases: [string, Obj, Response | Error][] = [
    ["refusal", hi, says("No", "refusal")],
    ["http error", hi, new Response("overloaded", { status: 529 })],
    ["network", hi, new Error("reset")],
    ["empty", hi, says("")],
    ["not JSON", json, says("sorry")],
    ["cut JSON", json, says('{"a":1}', "max_tokens")],
    ["unknown part", { messages: [{ role: "user", content: [{ type: "input_audio" }] }] }, says("x")],
    ["free tool choice", { ...hi, tools: tool.tools, tool_choice: "auto" }, says("x")],
  ];
  for (const [name, body, reply] of cases) eq((await call(body, reply)).res, null, name);
});

Deno.test("plain text cut at the cap is handed over as finish_reason length, as OpenAI does", async () => {
  const { res } = await call(hi, says("Half", "max_tokens"));
  const choice = (await res!.json()).choices[0];
  eq([choice.finish_reason, choice.message.content], ["length", "Half"], "cut answer");
});

Deno.test("the caller's own abort is thrown, not turned into a second call", async () => {
  let thrown = false;
  await call(hi, new DOMException("late", "TimeoutError"), { signal: AbortSignal.abort() }).catch(() => thrown = true);
  eq(thrown, true, "thrown");
});

const events = (...list: Obj[]) => list.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
const text = (t: string) => ({ type: "content_block_delta", index: 1, delta: { type: "text_delta", text: t } });
const end = (stop_reason: string) => [{ type: "message_delta", delta: { stop_reason }, usage: {} }, { type: "message_stop" }];

Deno.test("a stream arrives as Chat Completions lines, however the network cut it", async () => {
  const bytes = new TextEncoder().encode(events({ type: "message_start", message: {} }, text("Caf\u00e9 "), { type: "ping" }, text("open"), ...end("end_turn")));
  const cut = new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
      c.close();
    },
  });
  const { res, sent } = await call({ ...hi, stream: true }, new Response(cut));
  eq(sent[0].body.stream, true, "asked for a stream");
  const lines = (await res!.text()).split("\n").filter(Boolean).map((l) => l.slice(6));
  eq(lines.pop(), "[DONE]", "last line");
  const chunks = lines.map((l) => JSON.parse(l).choices[0]);
  eq(chunks.map((c) => c.delta.content ?? "").join(""), "Caf\u00e9 open", "words");
  eq(chunks.at(-1).finish_reason, "stop", "finish");
});

Deno.test("a stream refused, broken or empty before any words goes back to the caller's path", async () => {
  for (const list of [end("refusal"), [{ type: "error", error: { type: "overloaded_error" } }], end("end_turn"), []]) {
    eq((await call({ ...hi, stream: true }, new Response(events(...list)))).res, null, JSON.stringify(list));
  }
});

Deno.test("the two models are the current ones", () => eq([CLAUDE_FAST, CLAUDE_WRITER], ["claude-haiku-5-5", "claude-sonnet-5-6"], "ids"));

Deno.test("a prompt that asks for JSON only in words can say so, and its OpenAI body stays as it was", async () => {
  const body = structuredClone(hi);
  const { res } = await call(body, says('Here you go: {"a":1}'), { json: true });
  eq((await res!.json()).choices[0].message.content, '{"a":1}', "JSON only");
  eq(body, hi, "body untouched");
  eq((await call(hi, says("sorry"), { json: true })).res, null, "no JSON");
});
