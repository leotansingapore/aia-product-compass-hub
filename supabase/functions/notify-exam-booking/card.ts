// Exam booking card for the CMFAS bookings Lark group. Kept apart from index.ts so it can be tested.
export const EXAMS = ["M9", "M9A", "CM-LIP", "HI", "RES5"] as const;

export interface Booking {
  name: string;
  exam: string;
  sciId: string;
  preferred: string; // datetime-local value, Singapore time
  accountName: string;
  email: string;
}

// Learner-typed text goes only into plain_text, never markdown, so a name like
// [Claim](https://...) stays words. Tags go too: in the text fallback an <at>
// pings the whole group.
export const clean = (s: unknown, max = 120) =>
  String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

/** Returns the reason a booking is refused, or null when it can be sent. */
export function invalid(b: Pick<Booking, "name" | "exam" | "preferred">): string | null {
  if (!b.name) return "name is required";
  if (!(EXAMS as readonly string[]).includes(b.exam)) return "unknown exam";
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(b.preferred)) return "preferred date and time is required";
  return null;
}

export function sgWhen(local: string): string {
  // The form sends Singapore wall-clock time with no zone; pin it to +08:00.
  return new Date(`${local}:00+08:00`).toLocaleString("en-SG", {
    timeZone: "Asia/Singapore",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const plain = (content: string) => ({ tag: "div", text: { tag: "plain_text", content } });

/** Card in the lark-notify shape, plus the plain-text fallback. */
export function buildMessages(b: Booking) {
  const head = `CMFAS exam booking - ${b.exam}`;
  const when = `${sgWhen(b.preferred)} SGT`;
  const lines = [
    `Name: ${b.name}`,
    `Exam: ${b.exam}`,
    `Preferred date and time: ${when}`,
    `SCI student ID: ${b.sciId || "not given"}`,
    `Academy account: ${b.accountName ? `${b.accountName}, ` : ""}${b.email}`,
  ];
  const next = "Next: confirm the sitting with the learner.";
  const card = {
    schema: "2.0",
    config: { summary: { content: `${head}: ${b.name}` } },
    header: {
      title: { tag: "plain_text", content: head },
      subtitle: { tag: "plain_text", content: "academy.finternship.com" },
      template: "blue",
      text_tag_list: [
        { tag: "text_tag", color: "yellow", text: { tag: "plain_text", content: "To register" } },
      ],
    },
    body: {
      direction: "vertical",
      padding: "12px 12px 20px 12px",
      vertical_spacing: "8px",
      elements: [...lines.map(plain), { tag: "markdown", content: next }],
    },
  };
  const text = [head, ...lines, next].join("\n");
  return { card, text };
}
