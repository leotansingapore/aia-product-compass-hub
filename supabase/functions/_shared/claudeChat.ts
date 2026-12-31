// Claude in front of the OpenAI Chat Completions calls. It takes the body a caller already builds for
// /v1/chat/completions and answers with a Response in that same shape (JSON, or SSE when `stream` is true), so
// callers keep their own parsing. It returns null when there is no ANTHROPIC_API_KEY, or when Claude refuses, fails
// or gives nothing usable, and the caller then takes its OpenAI path. An abort is thrown, never turned into a fallback.

export const CLAUDE_FAST = "claude-haiku-5-5";
export const CLAUDE_WRITER = "claude-sonnet-5-6";
export type ClaudeModel = typeof CLAUDE_FAST | typeof CLAUDE_WRITER;

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
// Thinking is billed inside max_tokens, so a cap sized for the answer alone would cut it off.
const THINKING_ROOM = 4_000;
const NO_CAP = 28_000;
// A stalled Claude must leave OpenAI its turn. A caller's own shorter deadline still ends the whole call.
const FIRST_WORDS_MS = 30_000;
const WHOLE_ANSWER_MS = 60_000;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v !== null && typeof v === "object" && !Array.isArray(v) ? v as Obj : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

const UNSUPPORTED = [
  "minLength", "maxLength", "pattern", "minItems", "maxItems", "uniqueItems",
  "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf",
];

/** Structured output refuses length and range keywords, so they move into the description. */
const claudeSchema = (node: unknown): unknown => {
  if (Array.isArray(node)) return node.map(claudeSchema);
  if (node === null || typeof node !== "object") return node;
  const out: Obj = {};
  const limits: string[] = [];
  for (const [k, v] of Object.entries(node)) {
    if (UNSUPPORTED.includes(k)) limits.push(`${k} ${v}`);
    else if (k === "properties" || k === "$defs") {
      out[k] = Object.fromEntries(Object.entries(obj(v)).map(([name, sub]) => [name, claudeSchema(sub)]));
    } else out[k] = k === "enum" || k === "const" || k === "required" ? v : claudeSchema(v);
  }
  if (out.type === "object") out.additionalProperties = false;
  if (limits.length) out.description = [out.description, `(${limits.join(", ")})`].filter(Boolean).join(" ");
  return out;
};

const contentBlock = (p: Obj): Obj[] => {
  if (p.type === "text") return String(p.text ?? "").trim() ? [{ type: "text", text: p.text }] : [];
  const url = String(p.type === "image_url" ? obj(p.image_url).url : p.type === "file" ? obj(p.file).file_data : "");
  if (!url) throw new Error(`no Claude form for a "${p.type}" part`);
  const data = url.match(/^data:([^;,]+);base64,(.+)$/s);
  return [{
    type: data?.[1] === "application/pdf" ? "document" : "image",
    source: data ? { type: "base64", media_type: data[1], data: data[2] } : { type: "url", url },
  }];
};

/** The one tool a caller forces. Claude answers it as structured output, handed back as that tool call. */
const forcedTool = (body: Obj): Obj | null => {
  const name = obj(obj(body.tool_choice).function).name;
  return name ? list(body.tools).map((t) => obj(t.function)).find((f) => f.name === name) ?? null : null;
};

export const toClaudeBody = (body: Obj, model: ClaudeModel, effort: "low" | "medium"): Obj => {
  const tool = forcedTool(body);
  if (list(body.tools).length && !tool) throw new Error("only a forced tool is supported");
  const system: string[] = [];
  const messages: { role: string; content: Obj[] }[] = [];
  for (const m of list(body.messages)) {
    const blocks = (typeof m.content === "string" ? [{ type: "text", text: m.content }] : list(m.content)).flatMap(contentBlock);
    if (!blocks.length) continue;
    if (m.role === "system" || m.role === "developer") {
      system.push(...blocks.map((b) => String(b.text ?? "")));
      continue;
    }
    if (m.role !== "user" && m.role !== "assistant") throw new Error(`no Claude form for a "${m.role}" message`);
    const last = messages[messages.length - 1];
    if (last?.role === m.role) last.content.push(...blocks);
    else messages.push({ role: m.role, content: blocks });
  }
  // Claude wants a user turn first. A prompt sent only as system text is that turn.
  if (!messages.length) messages.push({ role: "user", content: [{ type: "text", text: system.splice(0).join("\n\n") }] });
  else if (messages[0].role === "assistant") {
    messages.unshift({ role: "user", content: [{ type: "text", text: "(Earlier messages are not shown.)" }] });
  }

  const format = obj(body.response_format);
  if (format.type === "json_object") system.push("Return only the JSON object. No prose and no code fences.");
  if (tool?.description) system.push(`Your answer: ${tool.description}`);
  const schema = tool ? tool.parameters : format.type === "json_schema" ? obj(format.json_schema).schema : null;

  return {
    model,
    max_tokens: (num(body.max_completion_tokens) || num(body.max_tokens) || NO_CAP) + THINKING_ROOM,
    ...(system.length ? { system: system.join("\n\n") } : {}),
    messages,
    thinking: { type: "adaptive", display: "omitted" },
    output_config: { effort, ...(schema ? { format: { type: "json_schema", schema: claudeSchema(schema) } } : {}) },
    ...(body.stream ? { stream: true } : {}),
  };
};

const jsonIn = (text: string): string | null => {
  for (const candidate of [text, text.match(/\{[\s\S]*\}/)?.[0]]) {
    try {
      if (candidate && JSON.parse(candidate)) return candidate;
    } catch { /* try the next one */ }
  }
  return null;
};

const FINISH: Record<string, string> = {
  end_turn: "stop", stop_sequence: "stop", max_tokens: "length", model_context_window_exceeded: "length", refusal: "content_filter",
};

const fromMessage = (msg: Obj, body: Obj, model: ClaudeModel): Response | null => {
  const tool = forcedTool(body);
  const wantsJson = !!tool || /^json/.test(String(obj(body.response_format).type ?? ""));
  const finish = FINISH[String(msg.stop_reason)];
  let text: string | null = list(msg.content).filter((b) => b.type === "text").map((b) => String(b.text ?? "")).join("");
  if (wantsJson) text = finish === "stop" ? jsonIn(text) : null;
  if (!text?.trim() || (finish !== "stop" && finish !== "length")) {
    console.warn(`claude: no usable answer (${msg.stop_reason}), using OpenAI`);
    return null;
  }
  const usage = obj(msg.usage);
  const prompt = num(usage.input_tokens) + num(usage.cache_read_input_tokens) + num(usage.cache_creation_input_tokens);
  console.log(`claude: answered by ${model}`);
  return Response.json({
    id: msg.id,
    object: "chat.completion",
    model,
    choices: [{
      index: 0,
      finish_reason: finish,
      message: tool
        ? { role: "assistant", content: null, tool_calls: [{ id: msg.id, type: "function", function: { name: tool.name, arguments: text } }] }
        : { role: "assistant", content: text },
    }],
    usage: { prompt_tokens: prompt, completion_tokens: num(usage.output_tokens), total_tokens: prompt + num(usage.output_tokens) },
  });
};

/** Reads until the first words. A refusal, error or empty stream before that is still a fallback. */
const fromStream = async (stream: ReadableStream<Uint8Array>, model: ClaudeModel): Promise<Response | null> => {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  const chunk = (delta: Obj, finish_reason: string | null = null) =>
    `data: ${JSON.stringify({ object: "chat.completion.chunk", model, choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  let buf = "";
  let stop = "";
  /** The caller's lines for the next network read, or null at the end. */
  const next = async (): Promise<string | null> => {
    const { done, value } = await reader.read();
    if (done) return null;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    let out = "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const evt = obj(JSON.parse(line.slice(5)));
      const delta = obj(evt.delta);
      if (evt.type === "error") throw new Error(`stream error ${obj(evt.error).type}`);
      if (evt.type === "message_delta") stop = String(delta.stop_reason ?? stop);
      if (delta.type === "text_delta" && delta.text) out += chunk({ content: delta.text });
      if (evt.type === "message_stop") out += chunk({}, FINISH[stop] ?? "stop") + "data: [DONE]\n\n";
    }
    return out;
  };

  let first = await next();
  while (first === "") first = await next();
  if (!first?.includes('"content"')) {
    console.warn(`claude stream: no words (${stop || "ended"}), using OpenAI`);
    await reader.cancel().catch(() => {});
    return null;
  }
  const opening = first;
  console.log(`claude: streaming from ${model}`);
  return new Response(
    new ReadableStream<Uint8Array>({
      start: (c) => c.enqueue(enc.encode(opening)),
      pull: async (c) => {
        let out = await next();
        while (out === "") out = await next();
        if (out) c.enqueue(enc.encode(out));
        else c.close();
      },
      cancel: (reason) => reader.cancel(reason),
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
};

export type ClaudeOptions = {
  effort?: "low" | "medium";
  signal?: AbortSignal;
  /** The prompt asks for JSON in words only, and the caller parses the answer. */
  json?: boolean;
  /** For a caller with its own deadline, so OpenAI still gets a turn inside it. */
  limitMs?: number;
};

export const claudeChat = async (
  request: Obj,
  model: ClaudeModel,
  opts: ClaudeOptions = {},
): Promise<Response | null> => {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return null;
  const body = opts.json ? { ...request, response_format: { type: "json_object" } } : request;
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), opts.limitMs ?? (body.stream ? FIRST_WORDS_MS : WHOLE_ANSWER_MS));
  try {
    const res = await fetch(MESSAGES_URL, {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      signal: opts.signal ? AbortSignal.any([opts.signal, limit.signal]) : limit.signal,
      body: JSON.stringify(toClaudeBody(body, model, opts.effort ?? "low")),
    });
    if (!res.ok || !res.body) {
      console.error(`claude: ${res.status} ${(await res.text().catch(() => "")).slice(0, 300)}, using OpenAI`);
      return null;
    }
    return body.stream ? await fromStream(res.body, model) : fromMessage(obj(await res.json()), body, model);
  } catch (e) {
    if (opts.signal?.aborted) throw e;
    console.error(`claude: ${e instanceof Error ? e.message : e}, using OpenAI`);
    return null;
  } finally {
    clearTimeout(timer);
  }
};
