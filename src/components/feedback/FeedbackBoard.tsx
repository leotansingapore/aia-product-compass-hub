"use client";

/**
 * FeedbackBoard - the public roadmap page every product mounts at /roadmap.
 *
 * One page, three tabs: Roadmap (what is coming), Feedback (ask and vote) and Changelog
 * (what shipped). Layout and navigation follow the reference portal at
 * roadmap.respond.io; the colours come from the shadcn tokens each app already defines,
 * so the same file works in a light app and a dark one.
 *
 *   <FeedbackBoard apiUrl="https://leotan-feedback.vercel.app/api/v1"
 *                  boardKey="fb_..." appName="ActivityTracker"
 *                  identity={{ id: user.id, name, email }} homeUrl="/" />
 *
 * It is deliberately self-contained: React + Tailwind, no imports from the host app, no
 * router coupling, no component library. Tab and post state live in the query string.
 *
 * Source of truth: github.com/leotansingapore/feedback-board/client/FeedbackBoard.tsx
 * Every app's copy is an exact copy. Change it there, then run scripts/sync-dock.mjs.
 */

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

// ---------- types ----------

export type FeedbackIdentity = { id: string; name?: string | null; email?: string | null };

type Category = "feature" | "bug" | "improvement" | "question";
type Status = "open" | "under_review" | "planned" | "in_progress" | "shipped" | "declined";
type ListStatus = Status | "all" | "complete";
type Sort = "trending" | "top" | "new";
type ChangeType = "new" | "improved" | "fixed" | "removed";

type Post = {
  id: string;
  number: number;
  title: string;
  body: string;
  category: Category;
  status: Status;
  author_name: string | null;
  is_official: boolean;
  pinned: boolean;
  vote_count: number;
  comment_count: number;
  created_at: string;
  shipped_at: string | null;
  voted: boolean;
};

type Comment = {
  id: string;
  body: string;
  author_name: string | null;
  is_official: boolean;
  created_at: string;
};

type StatusEvent = { id: string; to_status: Status; created_at: string };

type Duplicate = { id: string; number: number; title: string; body: string; author_name: string | null; created_at: string };

type ChangelogItem = {
  id: string;
  slug: string | null;
  date: string;
  type: ChangeType;
  title: string;
  body: string;
  image: { url: string; alt: string } | null;
  /** Absent from an older API. `poster` is the frame the clip ends on, square when the clip is;
   *  without one, the entry's picture stands in. */
  video?: { url: string; poster?: string | null } | null;
  docs: { url: string; title: string | null } | null;
  postNumber: number | null;
  likes: number;
  liked: boolean;
  source: "entry" | "post";
};

type BoardInfo = {
  name: string;
  slug: string;
  tagline: string | null;
  intro: string | null;
  appUrl: string | null;
  notifies: boolean;
  assistant: boolean;
  support: boolean;
};

type Summary = { counts: Record<Category, number>; byStatus: Record<string, number>; total: number };

type Tab = "roadmap" | "feedback" | "changelog";
type View = { kind: Tab } | { kind: "post"; number: number };

const CATEGORIES: { value: Category; label: string; plural: string; hint: string }[] = [
  { value: "feature", label: "Feature request", plural: "Feature requests", hint: "Something new you want to exist" },
  { value: "improvement", label: "Improvement", plural: "Improvements", hint: "Something that exists but could be better" },
  { value: "bug", label: "Bug", plural: "Bugs", hint: "Something is broken or wrong" },
  { value: "question", label: "Question", plural: "Questions", hint: "You want to know how something works" },
];

const STATUS_LABEL: Record<Status, string> = {
  open: "Open",
  under_review: "Under review",
  planned: "Planned",
  in_progress: "In progress",
  shipped: "Complete",
  declined: "Not planned",
};

// Dot and pill colours read from the reference portal. They hold up on a light or a dark
// background, which the shadcn tokens alone cannot promise for a status.
const STATUS_TONE: Record<Status, { dot: string; pill: string }> = {
  open: { dot: "#9a9a9a", pill: "bg-muted text-foreground" },
  under_review: { dot: "#85b5b5", pill: "bg-teal-500/15 text-teal-800 dark:text-teal-300" },
  planned: { dot: "#1fa0ff", pill: "bg-sky-500/15 text-sky-800 dark:text-sky-300" },
  in_progress: { dot: "#c17aff", pill: "bg-violet-500/15 text-violet-800 dark:text-violet-300" },
  shipped: { dot: "#34c759", pill: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
  declined: { dot: "#9a9a9a", pill: "bg-muted text-foreground" },
};

const ROADMAP_COLUMNS: { status: Status; blurb: string }[] = [
  { status: "under_review", blurb: "Being looked at" },
  { status: "planned", blurb: "Agreed and queued up" },
  { status: "in_progress", blurb: "Being built right now" },
];

// The filter menu on the feedback list, in the reference portal's order.
const LIST_FILTERS: { value: ListStatus; label: string }[] = [
  { value: "all", label: "All posts" },
  { value: "under_review", label: "Under review" },
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In progress" },
  { value: "complete", label: "Complete" },
  { value: "declined", label: "Not planned" },
];

const CHANGE_TYPES: { value: ChangeType; label: string; pill: string; dot: string }[] = [
  { value: "new", label: "New", pill: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300", dot: "bg-emerald-500" },
  { value: "improved", label: "Improved", pill: "bg-sky-500/15 text-sky-800 dark:text-sky-300", dot: "bg-sky-500" },
  { value: "fixed", label: "Fixed", pill: "bg-amber-500/15 text-amber-800 dark:text-amber-300", dot: "bg-amber-500" },
  { value: "removed", label: "Removed", pill: "bg-red-500/15 text-red-800 dark:text-red-300", dot: "bg-red-500" },
];

const PAGE = 20;

// ---------- small helpers ----------

function shortDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "September 3, 2026", the heading each changelog entry carries. */
function longDate(date: string) {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return date;
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

type Block = { kind: "p"; text: string } | { kind: "ul"; items: string[] };

/** Entry bodies are plain sentences with the odd "- " bullet list. */
function paragraphs(body: string): Block[] {
  const blocks: Block[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push({ kind: "ul", items: bullets });
      bullets = [];
    }
  };
  for (const raw of (body ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) bullets.push(bullet[1].trim());
    else {
      flush();
      blocks.push({ kind: "p", text: line });
    }
  }
  flush();
  return blocks;
}

/** The first letter of the first two words. A bracketed tag is not part of a name, so
 *  "Warren (VA)" reads W, not W(, and a quote in front of a word is skipped. */
export function initials(name: string | null) {
  const words = (name ?? "").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim().split(/\s+/);
  const letters = words.map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "").filter(Boolean);
  return letters.slice(0, 2).join("").toUpperCase() || "?";
}

function hue(seed: string | null) {
  let h = 0;
  for (const c of seed ?? "anon") h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function storage(key: string, value?: string | null) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* blocked storage is not an error worth surfacing */
  }
  return null;
}

function voterId(identity?: FeedbackIdentity) {
  if (identity?.id) return identity.id;
  let t = storage("fb_voter");
  if (!t) {
    t = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    storage("fb_voter", t);
  }
  return t;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// The page can be server-rendered (one app runs Next.js), so the first render must not
// read the URL: that is a hydration mismatch. State starts at the defaults and the query
// string is applied in a layout effect, which runs before the browser paints.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type UrlState = { view: View; status: ListStatus; category: Category | "all"; entryId: string | null; entrySlug: string | null };

function readUrl(): UrlState | null {
  if (typeof window === "undefined") return null;
  const sp = new URLSearchParams(window.location.search);
  const n = Number(sp.get("post"));
  const tab = sp.get("tab");
  const view: View =
    Number.isInteger(n) && n > 0
      ? { kind: "post", number: n }
      : tab === "feedback" || tab === "changelog" || tab === "roadmap"
        ? { kind: tab }
        : { kind: "roadmap" };
  const s = sp.get("status");
  const c = sp.get("category");
  return {
    view,
    status: (LIST_FILTERS.find((f) => f.value === s)?.value ?? "all") as ListStatus,
    category: (CATEGORIES.find((x) => x.value === c)?.value ?? "all") as Category | "all",
    entryId: window.location.hash.slice(1) || null,
    entrySlug: sp.get("entry"),
  };
}

const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.value === c)?.label ?? c;

/** localStorage key set once the page has been opened; hosts read it to drop a "New" marker. */
export function feedbackSeenKey(boardKey: string) {
  return `fb_seen_${boardKey.slice(-8)}`;
}

/** True until the person has opened the page once in this browser. */
export function isFeedbackNew(boardKey: string): boolean {
  try {
    return typeof window !== "undefined" && !localStorage.getItem(feedbackSeenKey(boardKey));
  } catch {
    return false;
  }
}

// ---------- API client ----------

class Api {
  constructor(private base: string, private key: string, private voter: string) {}

  get rssUrl() {
    return `${this.base}/changelog.rss?key=${encodeURIComponent(this.key)}`;
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "X-Board-Key": this.key,
        "X-Voter": this.voter,
        ...(init?.headers ?? {}),
      },
    }).catch(() => {
      throw new Error("Could not reach us. Check your connection and try again.");
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
    return data;
  }

  board() {
    return this.call<{ board: BoardInfo } & Summary>("/board");
  }
  list(p: { sort: Sort; status: ListStatus; category: Category | "all"; q: string; offset: number }) {
    const sp = new URLSearchParams();
    if (p.sort !== "trending") sp.set("sort", p.sort);
    if (p.status !== "all") sp.set("status", p.status);
    if (p.category !== "all") sp.set("category", p.category);
    if (p.q.trim()) sp.set("q", p.q.trim());
    sp.set("limit", String(PAGE));
    if (p.offset) sp.set("offset", String(p.offset));
    return this.call<{ board: { name: string; notifies: boolean }; posts: Post[]; hasMore: boolean; total: number }>(`/posts?${sp}`);
  }
  detail(n: number) {
    return this.call<{
      post?: Post; comments?: Comment[]; events?: StatusEvent[]; duplicates?: Duplicate[];
      voters?: { votes: number; names: string[]; total: number }; redirect?: number;
    }>(`/posts/${n}`);
  }
  create(b: { title: string; body: string; category: Category; name: string; email: string; website: string }) {
    return this.call<{ number: number }>("/posts", { method: "POST", body: JSON.stringify(b) });
  }
  vote(n: number) {
    return this.call<{ voted: boolean; count: number }>(`/posts/${n}/vote`, { method: "POST" });
  }
  comment(n: number, b: { body: string; name: string; email: string; website: string }) {
    return this.call<{ comment: Comment }>(`/posts/${n}/comments`, { method: "POST", body: JSON.stringify(b) });
  }
  similar(title: string) {
    return this.call<{ posts: Post[] }>(`/similar?title=${encodeURIComponent(title)}`);
  }
  roadmap() {
    return this.call<{ posts: Post[] }>("/roadmap");
  }
  changelog(p: { type: ChangeType | "all"; q: string }) {
    const sp = new URLSearchParams();
    if (p.type !== "all") sp.set("type", p.type);
    if (p.q.trim()) sp.set("q", p.q.trim());
    const qs = sp.toString();
    return this.call<{ items: ChangelogItem[] }>(`/changelog${qs ? `?${qs}` : ""}`);
  }
  like(id: string) {
    return this.call<{ liked: boolean; count: number }>(`/changelog/${id}/like`, { method: "POST" });
  }
  subscribe(email: string, website: string) {
    return this.call<{ ok: boolean }>("/changelog/subscribe", { method: "POST", body: JSON.stringify({ email, website }) });
  }
  support(b: { message: string; name: string; email: string; page: string; website: string }) {
    return this.call<{ ok: boolean; emailed: boolean }>("/support", { method: "POST", body: JSON.stringify(b) });
  }
}

// ---------- primitives ----------

// A host that passes `radii` gets its own corners on buttons and cards; every other app keeps these.
const RADIUS_BUTTON = "[[data-radii]_&]:rounded-[var(--fb-button-radius)]";
const RADIUS_CARD = "[[data-radii]_&]:rounded-[var(--fb-card-radius)]";

const btn = {
  primary:
    `inline-flex h-9 in-data-[touch-targets]:pointer-coarse:h-11 items-center justify-center gap-2 rounded-md ${RADIUS_BUTTON} bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50`,
  outline:
    `inline-flex h-9 in-data-[touch-targets]:pointer-coarse:h-11 items-center justify-center gap-2 rounded-md ${RADIUS_BUTTON} border border-border bg-background px-3.5 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50`,
  ghost:
    `inline-flex h-9 in-data-[touch-targets]:pointer-coarse:h-11 items-center justify-center gap-2 rounded-md ${RADIUS_BUTTON} px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50`,
};

/**
 * What one app may change about how the board looks, from the props on its mount. Each
 * default is the board every other app has, so a look one app asked for never reaches the
 * rest. Touch targets are mostly classes that apply only under the root's
 * data-touch-targets attribute (see FeedbackBoard's props); `touch` is for the one that
 * must hold in a Tailwind 3 app too. `heading` is the level of the page's own title.
 */
type Look = {
  hints: boolean;
  initials: (name: string | null) => string;
  touch: boolean;
  heading: "h1" | "h2";
  shareOrigin?: string;
};
const LookContext = createContext<Look>({ hints: true, initials, touch: false, heading: "h1" });
const useLook = () => useContext(LookContext);

/** The page's own title: an h1, or the level the host asked for. */
function PageH1(props: React.HTMLAttributes<HTMLHeadingElement>) {
  const Tag = useLook().heading;
  return <Tag {...props} />;
}

const input =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-base placeholder:text-muted-foreground md:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** An email field that says it is wrong at the field, when the visitor leaves it or tries to
 *  send, instead of in a note after the send. Empty stays valid: the email is optional. */
function EmailInput({ value, onChange, placeholder, className = "" }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const id = useId();
  const [checked, setChecked] = useState(false);
  const bad = checked && value !== "" && !EMAIL_RE.test(value);
  return (
    <div className={className}>
      <input
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setChecked(true)}
        // The same rule as EMAIL_RE, so the browser stops the send here; the field answers, not the browser's bubble.
        pattern={EMAIL_RE.source.slice(1, -1)}
        onInvalid={(e) => {
          e.preventDefault();
          setChecked(true);
          e.currentTarget.focus();
        }}
        maxLength={120}
        placeholder={placeholder}
        aria-label="Your email"
        aria-invalid={bad || undefined}
        aria-describedby={bad ? id : undefined}
        className={`${input} h-9 aria-[invalid=true]:border-destructive`}
      />
      {bad ? (
        <p id={id} className="mt-1 text-[12px] text-destructive">
          That email address does not look right.
        </p>
      ) : null}
    </div>
  );
}

function Icon({ path, className = "h-4 w-4", filled = false }: { path: string; className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}

const ICONS = {
  map: "M9 4L3 7v13l6-3 6 3 6-3V4l-6 3-6-3z",
  bulb: "M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z",
  refresh: "M21 12a9 9 0 11-3-6.7M21 3v6h-6",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5",
  filter: "M3 5h18l-7 8v6l-4 2v-8L3 5z",
  chevronUp: "M6 15l6-6 6 6",
  chevronDown: "M6 9l6 6 6-6",
  chevronLeft: "M15 18l-6-6 6-6",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  comment: "M21 15a2 2 0 01-2 2H8l-4 4V5a2 2 0 012-2h13a2 2 0 012 2z",
  heart: "M20.8 5.6a5 5 0 00-7.1 0L12 7.3l-1.7-1.7a5 5 0 00-7.1 7.1l8.8 8.8 8.8-8.8a5 5 0 000-7.1z",
  link: "M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7",
  close: "M18 6L6 18M6 6l12 12",
  check: "M20 6L9 17l-5-5",
  plus: "M12 5v14M5 12h14",
  mail: "M4 4h16v16H4zM4 6l8 6 8-6",
  arrowLeft: "M19 12H5M11 18l-6-6 6-6",
  facebook: "M14 8h2V5h-2.5C11 5 10 6.6 10 8.8V11H8v3h2v7h3v-7h2.4l.6-3H13V9c0-.6.4-1 1-1z",
  x: "M4 4l16 16M20 4L4 20",
  play: "M8 5v14l11-7z",
  book: "M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2zM22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z",
};

function StatusPill({ status, size = "sm" }: { status: Status; size?: "sm" | "md" }) {
  if (status === "open") return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded font-medium ${STATUS_TONE[status].pill} ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

function TypePill({ type }: { type: ChangeType }) {
  const t = CHANGE_TYPES.find((x) => x.value === type) ?? CHANGE_TYPES[0];
  return <span className={`inline-flex shrink-0 items-center rounded px-2 py-0.5 text-[11px] font-medium ${t.pill}`}>{t.label}</span>;
}

function MakerBadge() {
  return <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">Maker</span>;
}

function Avatar({ name, size = 20 }: { name: string | null; size?: number }) {
  const look = useLook();
  const h = hue(name);
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${h} 45% 88%)`, color: `hsl(${h} 45% 30%)` }}
    >
      {look.initials(name)}
    </span>
  );
}

function Empty({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-[14px] font-medium">{title}</p>
      {body ? <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="divide-y divide-border" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="flex gap-4 p-4">
          <div className="h-11 w-10 shrink-0 animate-pulse rounded-md bg-muted" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      <span>{message}</span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="ml-auto text-sm font-medium underline underline-offset-2">
          Try again
        </button>
      ) : null}
    </div>
  );
}

/** A menu anchored under its trigger. Closes on Escape, on a click outside, and on pick. */
function Menu({
  label,
  children,
  align = "right",
  trigger,
}: {
  label: string;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  trigger: (open: boolean) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        // inline-flex is also the token a host's own touch CSS keys on (Catalyst Hiring grows
        // button.inline-flex to 44px where the pointer is coarse).
        className="inline-flex items-center in-data-[touch-targets]:pointer-coarse:flex in-data-[touch-targets]:pointer-coarse:min-h-11"
      >
        {trigger(open)}
      </button>
      {open ? (
        <div
          role="menu"
          className={`absolute z-30 mt-1.5 min-w-[13rem] overflow-hidden rounded-lg border border-border bg-background py-1 shadow-lg ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {children(close)}
        </div>
      ) : null}
    </div>
  );
}

/** The board's own clear button; the browser's is hidden because Chrome draws it in its own blue. */
function ClearSearch({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        onClear();
        (e.currentTarget.previousElementSibling as HTMLInputElement | null)?.focus();
      }}
      aria-label="Clear search"
      className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon path={ICONS.close} className="h-4 w-4" />
    </button>
  );
}

function MenuHeading({ children }: { children: React.ReactNode }) {
  return <p className="px-3 pb-1 pt-2 text-[11px] font-semibold text-muted-foreground">{children}</p>;
}

function MenuItem({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 px-3 py-2 in-data-[touch-targets]:pointer-coarse:min-h-11 text-left text-[13px] transition-colors hover:bg-accent hover:text-accent-foreground ${
        active ? "font-medium text-foreground" : "text-muted-foreground"
      }`}
    >
      {children}
      {active ? <Icon path={ICONS.check} className="h-3.5 w-3.5 text-primary" /> : null}
    </button>
  );
}

// ---------- vote pill ----------

const voteEcho = new Map<number, { voted: boolean; count: number }>();
const voteListeners = new Set<() => void>();

const publishVote = (n: number, next: { voted: boolean; count: number }) => {
  voteEcho.set(n, next);
  voteListeners.forEach((listener) => listener());
};

const subscribeVotes = (listener: () => void) => {
  voteListeners.add(listener);
  return () => {
    voteListeners.delete(listener);
  };
};

export const clearVoteEcho = () => {
  if (voteEcho.size === 0) return;
  voteEcho.clear();
  voteListeners.forEach((listener) => listener());
};

function VotePill({
  api,
  post,
  size = "md",
  align = "start",
  onChange,
}: {
  api: Api;
  post: Post;
  size?: "md" | "lg";
  align?: "start" | "end";
  onChange?: (next: { voted: boolean; count: number }) => void;
}) {
  const [state, setState] = useState({ voted: post.voted, count: post.vote_count });
  const [error, setError] = useState<string | null>(null);
  const [pop, setPop] = useState(false);
  // Fast clicks fire overlapping requests whose replies can land out of order; only the
  // newest click is allowed to write the server's answer into state.
  const seq = useRef(0);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 6000);
    return () => window.clearTimeout(t);
  }, [error]);

  // The server snapshot is required in the Next.js apps that render this board on the server.
  const echo = useSyncExternalStore(subscribeVotes, () => voteEcho.get(post.number), () => undefined);
  const [seen, setSeen] = useState({ voted: post.voted, count: post.vote_count });
  if (seen.voted !== post.voted || seen.count !== post.vote_count) {
    setSeen({ voted: post.voted, count: post.vote_count });
    setState({ voted: post.voted, count: post.vote_count });
  }

  const shown = echo ?? state;

  async function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const before = shown;
    const next = { voted: !shown.voted, count: shown.count + (shown.voted ? -1 : 1) };
    const ticket = ++seq.current;
    setState(next);
    publishVote(post.number, next);
    onChange?.(next);
    setError(null);
    if (next.voted) {
      setPop(true);
      window.setTimeout(() => setPop(false), 260);
    }
    try {
      const res = await api.vote(post.number);
      if (ticket !== seq.current) return;
      setState(res);
      publishVote(post.number, res);
      onChange?.(res);
    } catch (err) {
      if (ticket !== seq.current) return;
      setState(before);
      publishVote(post.number, before);
      onChange?.(before);
      setError(err instanceof Error ? err.message : "Could not vote.");
    }
  }

  const lg = size === "lg";
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={click}
        aria-pressed={shown.voted}
        aria-label={`${shown.voted ? "Remove your vote from" : "Vote for"} this post. ${shown.count} ${shown.count === 1 ? "vote" : "votes"} so far.`}
        title={shown.voted ? "Remove your vote" : "Vote for this"}
        className={`flex flex-col items-center justify-center gap-0.5 rounded-md border transition-all active:scale-[0.96] ${
          lg ? "w-14 py-2" : "w-9 py-1 in-data-[touch-targets]:pointer-coarse:w-11"
        } ${
          shown.voted
            ? "border-primary bg-primary/10 text-foreground"
            : "border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground"
        }`}
      >
        <Icon path={ICONS.chevronUp} className={lg ? "h-4 w-4" : "h-3 w-3"} />
        <span
          className={`font-bold tabular-nums text-foreground ${lg ? "text-base" : "text-[13px]"}`}
          style={pop ? { transform: "scale(1.18)", transition: "transform 120ms" } : { transform: "scale(1)", transition: "transform 140ms" }}
        >
          {shown.count}
        </span>
      </button>
      {error ? (
        <p className={`absolute top-full z-10 mt-1 w-40 rounded-md border border-destructive/40 bg-background px-2 py-1 text-[11px] text-destructive ${align === "end" ? "right-0 text-right" : "left-0 text-left"}`}>{error}</p>
      ) : null}
    </div>
  );
}

// ---------- top bar ----------

function TopBar({
  appName,
  tab,
  identity,
  homeUrl,
  helpUrl,
  brand = true,
  onTab,
  onSearch,
  onContact,
}: {
  appName: string;
  tab: Tab;
  identity?: FeedbackIdentity;
  homeUrl?: string;
  helpUrl?: string;
  brand?: boolean;
  onTab: (t: Tab) => void;
  onSearch: () => void;
  onContact: () => void;
}) {
  const { touch } = useLook();
  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "roadmap", label: "Roadmap", icon: ICONS.map },
    { key: "feedback", label: "Feedback", icon: ICONS.bulb },
    { key: "changelog", label: "Changelog", icon: ICONS.refresh },
  ];
  return (
    <header className="border-b border-border">
      {brand ? (
        <div className="mx-auto flex w-full max-w-[960px] items-center gap-3 px-4 md:h-[59px] lg:px-0 py-3 md:py-0">
          {(() => {
            const mark = (
              <>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary text-[13px] font-bold text-primary-foreground">
                  {appName.trim()[0]?.toUpperCase() ?? "A"}
                </span>
                <span className="truncate text-[19px] font-semibold tracking-tight">{appName}</span>
              </>
            );
            return homeUrl ? (
              <a href={homeUrl} className="flex min-w-0 items-center gap-2.5 in-data-[touch-targets]:pointer-coarse:min-h-11" aria-label={`Back to ${appName}`}>
                {mark}
              </a>
            ) : (
              <span className="flex min-w-0 items-center gap-2.5">{mark}</span>
            );
          })()}
          <div className="ml-auto flex items-center gap-2">
            {identity?.name || identity?.email ? (
              <span className="hidden items-center gap-2 text-[13px] text-muted-foreground sm:flex">
                <Avatar name={identity.name ?? identity.email ?? null} size={22} />
                <span className="max-w-[10rem] truncate">{identity.name || identity.email}</span>
              </span>
            ) : null}
            <button type="button" onClick={onContact} className={`${btn.outline} ${touch ? "h-9 xl:h-8" : "h-8"} px-3`}>
              Contact us
            </button>
          </div>
        </div>
      ) : null}
      <div className={`mx-auto flex w-full max-w-[960px] items-center gap-1 px-2 sm:gap-5 sm:px-4 md:h-[42px] ${brand ? "lg:px-0" : "md:px-0"}`}>
        {/* Narrower than the three tabs need (a 320px phone, a host's side panel), the tabs
            drop their icons so every label still shows without scrolling the row. */}
        <nav aria-label="Sections" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [container-type:inline-size] [scrollbar-width:none] sm:gap-5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-current={tab === t.key ? "page" : undefined}
              onClick={() => onTab(t.key)}
              className={`relative -mb-px flex h-full items-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-[13px] font-medium transition-colors in-data-[touch-targets]:pointer-coarse:min-h-11 md:py-0 sm:text-[14px] ${
                tab === t.key ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon path={t.icon} className="h-4 w-4 [@container(max-width:307px)]:hidden" />
              {t.label}
              {tab === t.key ? <span className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-primary" /> : null}
            </button>
          ))}
          {helpUrl ? (
            // The help centre is its own site, so this tab leaves the page instead of
            // switching the view; it is never the current one.
            <a
              href={helpUrl}
              className="relative -mb-px flex h-full items-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground in-data-[touch-targets]:pointer-coarse:min-h-11 md:py-0 sm:text-[14px]"
            >
              <Icon path={ICONS.book} className="h-4 w-4 [@container(max-width:307px)]:hidden" />
              Help
            </a>
          ) : null}
        </nav>
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search"
          className="flex h-full shrink-0 items-center justify-center gap-1.5 px-2 py-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground in-data-[touch-targets]:pointer-coarse:min-h-11 in-data-[touch-targets]:pointer-coarse:min-w-11 md:py-0 sm:text-[14px]"
        >
          <Icon path={ICONS.search} className="h-4 w-4" />
          <span className="hidden sm:inline">Search</span>
        </button>
      </div>
    </header>
  );
}

// ---------- roadmap tab ----------

/**
 * "Got an idea?" with one button, the way AnnounceKit keeps it in view beside its feed
 * (Leo, 2026-09-19: "how the submit a feature request is sticky"). Sticky is the rail's
 * job, not the card's, so the same card also sits in a plain row on the roadmap.
 */
function IdeaCard({ onRequest, row = false }: { onRequest: () => void; row?: boolean }) {
  const { hints } = useLook();
  if (row) {
    return (
      <div className={`flex flex-col gap-3 rounded-xl ${RADIUS_CARD} border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon path={ICONS.bulb} className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-semibold">Got an idea?</p>
            {hints ? <p className="text-[13px] text-muted-foreground">Ask for it here, and vote on what gets built next.</p> : null}
          </div>
        </div>
        <button type="button" onClick={onRequest} className={`${btn.primary} shrink-0`}>
          Request a feature
        </button>
      </div>
    );
  }
  return (
    <div className={`rounded-xl ${RADIUS_CARD} border border-border bg-card p-5`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon path={ICONS.bulb} className="h-5 w-5" />
      </span>
      <h3 className="mt-3 text-[15px] font-semibold">Got an idea?</h3>
      {hints ? <p className="mt-1 text-[13px] leading-snug text-muted-foreground">Ask for it here, and vote on what gets built next.</p> : null}
      <button type="button" onClick={onRequest} className={`${btn.primary} mt-4 w-full`}>
        Request a feature
      </button>
    </div>
  );
}

/** What both dialogs share: Escape closes, Tab stays inside the panel, the page behind holds
 *  still, and focus goes back to whatever opened the dialog once it closes. */
function useModal(panelRef: { current: HTMLElement | null }, onClose: () => void) {
  const opener = useRef(typeof document === "undefined" ? null : document.activeElement);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !panel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panelRef, onClose]);
  useEffect(() => {
    // html as well as body: in a host whose html clips sideways (ActivityTracker) the
    // viewport scrolls from html, so hiding body's overflow alone held nothing still.
    const html = document.documentElement;
    const body = document.body;
    const prev = { html: html.style.overflow, body: body.style.overflow, gutter: html.style.scrollbarGutter };
    if (window.innerWidth > html.clientWidth) html.style.scrollbarGutter = "stable";
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    const from = opener.current;
    return () => {
      html.style.overflow = prev.html;
      html.style.scrollbarGutter = prev.gutter;
      body.style.overflow = prev.body;
      const now = document.activeElement;
      if (from instanceof HTMLElement && from.isConnected && (!now || now === document.body)) from.focus();
    };
  }, []);
}

/** Closes on a press on the dim backdrop itself; preventDefault keeps that press from taking
 *  focus first, so it can go back to the opener. */
const closeOnBackdrop = (onClose: () => void) => (e: React.MouseEvent) => {
  if (e.target !== e.currentTarget) return;
  e.preventDefault();
  onClose();
};

/** The same create card the feedback tab shows, in a dialog, so a reader on the changelog
 *  or the roadmap can ask without leaving the page. The draft survives a close. */
function RequestDialog({
  api,
  boardKey,
  appName,
  identity,
  notifies,
  onClose,
  onCreated,
  onOpenPost,
}: {
  api: Api;
  boardKey: string;
  appName: string;
  identity?: FeedbackIdentity;
  notifies: boolean;
  onClose: () => void;
  onCreated: (n: number) => void;
  onOpenPost: (n: number) => void;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useModal(panelRef, onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:p-6"
      onMouseDown={closeOnBackdrop(onClose)}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label="Request a feature" className={`my-auto w-full max-w-xl rounded-xl ${RADIUS_CARD} border border-border bg-background text-foreground shadow-2xl`}>
        <header className="flex items-center justify-between gap-4 border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-semibold">Request a feature</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
            <Icon path={ICONS.close} className="h-4 w-4" />
          </button>
        </header>
        <div className="p-4">
          <CreateCard
            api={api}
            boardKey={boardKey}
            appName={appName}
            identity={identity}
            notifies={notifies}
            category="all"
            expanded
            onCancel={onClose}
            onCreated={onCreated}
            onOpenPost={(n) => {
              onClose();
              onOpenPost(n);
            }}
          />
        </div>
      </div>
    </div>
  );
}

function RoadmapTab({
  api,
  summary,
  onOpen,
  onCategory,
  onRequest,
}: {
  api: Api;
  summary: Summary | null;
  onOpen: (n: number) => void;
  onCategory: (c: Category) => void;
  onRequest: () => void;
}) {
  const { hints } = useLook();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [hidden, setHidden] = useState<Set<Category>>(new Set());

  useEffect(() => {
    let cancelled = false;
    api
      .roadmap()
      .then((r) => {
        if (!cancelled) setPosts(r.posts);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the roadmap.");
      });
    return () => {
      cancelled = true;
    };
  }, [api, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((a) => a + 1);
  }, []);

  const toggle = (c: Category) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  const shown = (posts ?? []).filter((p) => !hidden.has(p.category));
  const withPosts = CATEGORIES.filter((c) => (summary?.counts[c.value] ?? 0) > 0);
  // A full board wants columns that hold the fold, the way the reference has them. A
  // board with two cards in it does not: three tall empty boxes read as broken, where
  // three short ones read as early. From md up only: below it the columns stack, and
  // a minimum height on the last one was a 207px band of nothing at the end of the
  // page on a phone (2026-09-20).
  const fullest = Math.max(0, ...ROADMAP_COLUMNS.map((c) => shown.filter((p) => p.status === c.status).length));
  const columnHeight = fullest >= 3 ? "md:min-h-[468px]" : "md:min-h-[180px]";

  return (
    <>
      <PageH1 className="sr-only">Roadmap</PageH1>
      <div className="mb-6">
        <IdeaCard onRequest={onRequest} row />
      </div>
      {/* Only what people have actually asked for. A row of cards reading zero is the
          worst use of the top of the page, and the reference shows one card because it
          has one board, not because the row should stretch. */}
      {withPosts.length > 0 ? (
        <>
          <h2 className="text-[16px] font-bold">Boards</h2>
          <div className="mt-3 flex flex-wrap gap-4">
            {withPosts.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => onCategory(c.value)}
                className={`flex h-12 w-full items-center justify-between gap-6 rounded-[10px] ${RADIUS_BUTTON} border border-border bg-background px-4 text-left text-[14px] transition-colors hover:border-primary sm:w-[307px]`}
              >
                <span className="truncate text-[14px] font-medium">{c.plural}</span>
                <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">{summary?.counts[c.value] ?? 0}</span>
              </button>
            ))}
          </div>
        </>
      ) : null}

      <div className={`${withPosts.length > 0 ? "mt-7" : ""} flex items-center justify-between gap-3`}>
        <h2 className="text-[16px] font-semibold">Roadmap</h2>
        <Menu
          label="Filter the roadmap"
          trigger={() => (
            <span className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-border bg-background px-3 text-[14px] font-medium transition-colors hover:bg-accent hover:text-accent-foreground">
              <Icon path={ICONS.filter} className="h-4 w-4" />
              Filters
            </span>
          )}
        >
          {() => (
            <div className="w-60">
              <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
                <span className="text-[13px] font-semibold">Filters</span>
                <button type="button" onClick={() => setHidden(new Set())} className="text-[13px] font-medium text-primary hover:underline">
                  Select all
                </button>
              </div>
              {CATEGORIES.map((c) => (
                <label key={c.value} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-accent hover:text-accent-foreground">
                  <input type="checkbox" checked={!hidden.has(c.value)} onChange={() => toggle(c.value)} className="h-4 w-4" />
                  {c.plural}
                </label>
              ))}
            </div>
          )}
        </Menu>
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorNote message={error} onRetry={retry} />
        </div>
      ) : !posts ? (
        <div className="mt-4 grid gap-5 md:grid-cols-3">
          {ROADMAP_COLUMNS.map((c) => (
            <div key={c.status} className={`rounded-[10px] ${RADIUS_CARD} border border-border`}>
              <Skeleton rows={2} />
            </div>
          ))}
        </div>
      ) : shown.length === 0 && posts.length > 0 ? (
        <div className={`mt-4 rounded-[10px] ${RADIUS_CARD} border border-border`}>
          <Empty
            title="Nothing matches these filters"
            action={
              <button type="button" className={btn.outline} onClick={() => setHidden(new Set())}>
                Show all categories
              </button>
            }
          />
        </div>
      ) : shown.length === 0 ? (
        <div className={`mt-4 rounded-[10px] ${RADIUS_CARD} border border-border`}>
          <Empty
            title="Nothing is on the roadmap yet"
            body={hints ? `Once a request gets picked up it shows here, on its way from under review to being built. Ask for something and it starts in the Feedback tab.` : undefined}
            action={
              <button type="button" className={btn.primary} onClick={onRequest}>
                Ask for something
              </button>
            }
          />
        </div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-3">
          {ROADMAP_COLUMNS.map((col) => {
            const items = shown.filter((p) => p.status === col.status);
            return (
              <section
                key={col.status}
                aria-label={STATUS_LABEL[col.status]}
                className={`flex flex-col overflow-hidden rounded-[10px] ${RADIUS_CARD} border border-border ${columnHeight}`}
              >
                <header className="flex h-[45px] shrink-0 items-center gap-2 border-b border-border bg-muted/40 px-4">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_TONE[col.status].dot }} />
                  <h3 className="text-[14px] font-semibold">{STATUS_LABEL[col.status]}</h3>
                  <span className="sr-only">{col.blurb}</span>
                </header>
                {items.length === 0 ? (
                  <p className="flex flex-1 items-center justify-center px-4 py-10 text-center text-[13px] text-muted-foreground">
                    Nothing here yet
                  </p>
                ) : (
                  <ul className="flex-1 space-y-4 overflow-y-auto p-4">
                    {items.map((p) => (
                      <li key={p.id} className="relative flex items-start gap-4">
                        <div className="relative z-10 has-[p]:z-20">
                          <VotePill api={api} post={p} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[16px] leading-snug [overflow-wrap:anywhere]">
                            <button type="button" onClick={() => onOpen(p.number)} className="text-left [overflow-wrap:anywhere] after:absolute after:inset-0 hover:underline">
                              {p.title}
                            </button>
                          </h4>
                          <p className="mt-1.5 text-[11px] font-semibold text-muted-foreground">{categoryLabel(p.category)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

// ---------- feedback tab ----------

type Draft = { title: string; body: string; category: Category; name: string; email: string };
const EMPTY_DRAFT: Draft = { title: "", body: "", category: "feature", name: "", email: "" };

function restoreDraft(draftKey: string, identity?: FeedbackIdentity): Draft {
  let base: Partial<Draft> = {};
  let restored: Partial<Draft> = {};
  try {
    base = JSON.parse(storage("fb_identity") ?? "{}");
  } catch {
    /* ignore */
  }
  try {
    restored = JSON.parse(storage(draftKey) ?? "{}");
  } catch {
    /* ignore */
  }
  return {
    ...EMPTY_DRAFT,
    ...base,
    ...restored,
    name: identity?.name ?? restored.name ?? base.name ?? "",
    email: identity?.email ?? restored.email ?? base.email ?? "",
  };
}

/** The create card at the top of the feedback list. Opens on focus, the way the
 *  reference portal does, so posting is one click from reading. */
function CreateCard({
  api,
  boardKey,
  appName,
  identity,
  notifies,
  category,
  onCreated,
  onOpenPost,
  expanded,
  onCancel,
}: {
  api: Api;
  boardKey: string;
  appName: string;
  identity?: FeedbackIdentity;
  notifies: boolean;
  category: Category | "all";
  onCreated: (n: number) => void;
  onOpenPost: (n: number) => void;
  expanded?: boolean;
  onCancel?: () => void;
}) {
  const draftKey = `fb_draft_${boardKey.slice(-8)}`;
  const [draft, setDraft] = useState<Draft>(() => restoreDraft(draftKey, identity));
  const [open, setOpen] = useState(!!expanded);
  const [similar, setSimilar] = useState<Post[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const hasIdentity = !!identity?.id;

  // A typed draft survives a closed tab; nobody loses an idea to a stray click.
  const savedDraft = useRef(false);
  useEffect(() => {
    if (draft.title || draft.body) {
      storage(draftKey, JSON.stringify(draft));
      savedDraft.current = true;
    } else if (savedDraft.current) {
      storage(draftKey, null);
      savedDraft.current = false;
    }
  }, [draft, draftKey]);

  // Picking a category in the rail should pre-set the kind of post being written. React
  // calls this adjusting state while rendering; an effect here would cascade a render.
  const [seenCategory, setSeenCategory] = useState(category);
  if (seenCategory !== category) {
    setSeenCategory(category);
    if (category !== "all") setDraft((d) => ({ ...d, category }));
  }

  // Show what people already asked for while the title is still being typed. Voting on
  // an existing post beats filing the same idea twice.
  useEffect(() => {
    const title = draft.title.trim();
    const t = window.setTimeout(() => {
      if (title.length < 5) {
        setSimilar([]);
        return;
      }
      api.similar(title).then((r) => setSimilar(r.posts)).catch(() => setSimilar([]));
    }, 350);
    return () => window.clearTimeout(t);
  }, [draft.title, api]);

  function reset() {
    setDraft({ ...EMPTY_DRAFT, name: draft.name, email: draft.email, category: category === "all" ? "feature" : category });
    setSimilar([]);
    setOpen(false);
    setError(null);
    storage(draftKey, null);
  }

  const whyId = useId();
  const titleShort = draft.title.trim().length < 4;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (draft.email && !EMAIL_RE.test(draft.email)) {
      setError("That email address does not look right.");
      return;
    }
    setBusy(true);
    setError(null);
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    try {
      const res = await api.create({ ...draft, website });
      storage(draftKey, null);
      storage("fb_identity", JSON.stringify({ name: draft.name, email: draft.email }));
      setDone(res.number);
      setDraft({ ...EMPTY_DRAFT, name: draft.name, email: draft.email });
      setSimilar([]);
      setOpen(false);
      onCreated(res.number);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that.");
    } finally {
      setBusy(false);
    }
  }

  if (done !== null) {
    return (
      <div className={`rounded-[10px] ${RADIUS_CARD} border border-emerald-500/40 bg-emerald-500/5 p-4`}>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
            <Icon path={ICONS.check} className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">That is on the board</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Everyone using {appName} can see it and vote on it now. It carries your vote already.
              {draft.email && notifies ? " You will get an email when its status changes." : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btn.primary} onClick={() => onOpenPost(done)}>
                See your post
              </button>
              <button type="button" className={btn.ghost} onClick={() => setDone(null)}>
                Post something else
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={`overflow-hidden rounded-[10px] ${RADIUS_CARD} border border-border`}>
      <div className="space-y-3 p-4">
        <label htmlFor="fb-title" className="sr-only">
          Say it in one line
        </label>
        <input
          id="fb-title"
          value={draft.title}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setDraft({ ...draft, title: e.target.value });
            setOpen(true);
          }}
          maxLength={160}
          autoFocus={!!expanded}
          placeholder="Short, descriptive title"
          className="w-full bg-transparent text-[16px] placeholder:text-muted-foreground focus-visible:outline-none"
        />

        {open ? (
          <>
            {similar.length > 0 ? (
              <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3">
                <p className="text-[12px] font-medium text-amber-800 dark:text-amber-200">Someone may have asked for this already</p>
                <p className="mt-0.5 text-[11px] text-amber-800 dark:text-amber-200">Voting on one of these counts for more than a second post.</p>
                <ul className="mt-2.5 space-y-1.5">
                  {similar.map((p) => (
                    <li key={p.id} className="flex items-center gap-2.5 rounded-md bg-background p-2">
                      <VotePill api={api} post={p} />
                      <button type="button" onClick={() => onOpenPost(p.number)} className="min-w-0 flex-1 truncate text-left text-[13px] hover:underline">
                        {p.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div>
              <p className="text-[14px] font-semibold">Details</p>
              <label htmlFor="fb-body" className="sr-only">
                Any additional details
              </label>
              <textarea
                id="fb-body"
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                rows={3}
                maxLength={4000}
                placeholder="Any additional details..."
                className="mt-1 w-full resize-y bg-transparent text-[14px] placeholder:text-muted-foreground focus-visible:outline-none"
              />
            </div>

            <fieldset>
              <legend className="sr-only">What kind of feedback is this?</legend>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <label
                    key={c.value}
                    title={c.hint}
                    className={`cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      draft.category === c.value ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name="category"
                      value={c.value}
                      checked={draft.category === c.value}
                      onChange={() => setDraft({ ...draft, category: c.value })}
                      className="sr-only"
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {hasIdentity ? (
              <p className="text-[12px] text-muted-foreground">
                Posting as <span className="font-medium text-foreground">{draft.name || draft.email || "you"}</span>. Your email is never shown
                {notifies ? ", and you will get one email when the status changes." : "."}
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  maxLength={60}
                  placeholder="Your name (optional)"
                  aria-label="Your name"
                  className={`${input} h-9`}
                />
                <EmailInput
                  value={draft.email}
                  onChange={(email) => setDraft({ ...draft, email })}
                  placeholder={notifies ? "Email, to hear when it ships" : "Email (optional)"}
                />
              </div>
            )}

            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />
            {error ? <ErrorNote message={error} /> : null}
          </>
        ) : null}
      </div>

      {open ? (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/40 px-4 py-3">
          {titleShort && !busy ? (
            <p id={whyId} className="mr-auto text-[12px] text-muted-foreground">
              Add a title of 4 or more characters to post.
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              reset();
              onCancel?.();
            }}
            className={btn.ghost}
          >
            Cancel
          </button>
          <button type="submit" disabled={busy || titleShort} aria-describedby={titleShort && !busy ? whyId : undefined} className={btn.primary}>
            {busy ? "Posting..." : "Create post"}
          </button>
        </footer>
      ) : null}
    </form>
  );
}

function FeedbackTab({
  api,
  boardKey,
  appName,
  board,
  summary,
  identity,
  sort,
  status,
  category,
  q,
  searchRef,
  onSort,
  onStatus,
  onCategory,
  onQ,
  onOpen,
  reloadKey,
  onReload,
}: {
  api: Api;
  boardKey: string;
  appName: string;
  board: BoardInfo | null;
  summary: Summary | null;
  identity?: FeedbackIdentity;
  sort: Sort;
  status: ListStatus;
  category: Category | "all";
  q: string;
  /** Typed by shape: React 18 and React 19 type useRef(null) differently, and this file is in both. */
  searchRef: { readonly current: HTMLInputElement | null };
  onSort: (s: Sort) => void;
  onStatus: (s: ListStatus) => void;
  onCategory: (c: Category | "all") => void;
  onQ: (q: string) => void;
  onOpen: (n: number) => void;
  reloadKey: number;
  onReload: () => void;
}) {
  const { hints } = useLook();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A failed "Load more" keeps the posts already read on screen (Content Studio).
  const [moreError, setMoreError] = useState(false);
  const [moreTry, setMoreTry] = useState(0);

  // Any change to the query starts the list again from the top. Adjusting both pieces of
  // state here, while rendering, keeps the fetch effect below down to one run per query.
  const queryKey = `${sort}|${status}|${category}|${q}|${reloadKey}`;
  const [seenQuery, setSeenQuery] = useState(queryKey);
  if (seenQuery !== queryKey) {
    setSeenQuery(queryKey);
    setOffset(0);
    setPosts(null);
    setMoreError(false);
  }

  useEffect(() => {
    let cancelled = false;
    const first = offset === 0;
    const t = window.setTimeout(() => {
      api
        .list({ sort, status, category, q, offset })
        .then((r) => {
          if (cancelled) return;
          setPosts((prev) => (first ? r.posts : [...(prev ?? []), ...r.posts]));
          setHasMore(r.hasMore);
          setTotal(r.total);
          setError(null);
        })
        .catch((e) => {
          if (cancelled) return;
          if (first) setError(e instanceof Error ? e.message : "Could not load the feedback.");
          else setMoreError(true);
        })
        .finally(() => {
          if (!cancelled) setLoadingMore(false);
        });
    }, q && offset === 0 ? 300 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [api, sort, status, category, q, offset, reloadKey, moreTry]);

  const sortLabel = sort === "trending" ? "Trending" : sort === "top" ? "Top" : "New";
  const statusLabel = LIST_FILTERS.find((f) => f.value === status)?.label ?? "All posts";
  const filtered = status !== "all" || category !== "all" || q.trim() !== "";

  return (
    <div className="md:grid md:grid-cols-[292px_1fr] md:gap-8">
      <aside className="mb-6 md:mb-0">
        <h2 className="px-3 text-[11px] font-semibold text-muted-foreground">Boards</h2>
        <ul className="mt-2 space-y-0.5">
          <li>
            <button
              type="button"
              onClick={() => onCategory("all")}
              className={`flex h-9 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-[13px] transition-colors ${
                category === "all" ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              }`}
            >
              All posts
              {summary ? <span className="tabular-nums text-[12px] text-muted-foreground">{summary.total}</span> : null}
            </button>
          </li>
          {CATEGORIES.map((c) => (
            <li key={c.value}>
              <button
                type="button"
                onClick={() => onCategory(c.value)}
                className={`flex h-9 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-[13px] transition-colors ${
                  category === c.value ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                <span className="truncate">{c.plural}</span>
                {summary ? <span className="tabular-nums text-[12px] text-muted-foreground">{summary.counts[c.value] ?? 0}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="min-w-0">
        <PageH1 className="text-[16px] font-semibold">{category === "all" ? "Feedback" : CATEGORIES.find((c) => c.value === category)?.plural}</PageH1>
        {board?.tagline || hints ? (
          <p className="mt-1 text-[14px] text-muted-foreground">
            {board?.tagline ?? `Ask for what you need in ${appName}, see what everyone else has asked for, and vote so the most wanted work goes first.`}
          </p>
        ) : null}

        <div className="mt-4">
          <CreateCard
            api={api}
            boardKey={boardKey}
            appName={appName}
            identity={identity}
            notifies={!!board?.notifies}
            category={category}
            onCreated={onReload}
            onOpenPost={onOpen}
          />
        </div>

        <div className={`mt-4 overflow-hidden rounded-[10px] ${RADIUS_CARD} border border-border`}>
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
            <div className="flex items-center gap-1.5 text-[14px] text-muted-foreground">
              <span>Showing</span>
              <Menu
                label="Sort and filter posts"
                align="left"
                trigger={(open) => (
                  <span className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[14px] font-medium text-foreground hover:bg-accent">
                    {sortLabel}
                    {status === "all" ? "" : ` \u00b7 ${statusLabel}`}
                    <Icon path={open ? ICONS.chevronUp : ICONS.chevronDown} className="h-3.5 w-3.5" />
                  </span>
                )}
              >
                {(close) => (
                  <div className="w-56">
                    <MenuHeading>Sort</MenuHeading>
                    {(["trending", "top", "new"] as Sort[]).map((s) => (
                      <MenuItem
                        key={s}
                        active={sort === s}
                        onClick={() => {
                          onSort(s);
                          close();
                        }}
                      >
                        {s === "trending" ? "Trending" : s === "top" ? "Top" : "New"}
                      </MenuItem>
                    ))}
                    <MenuHeading>Filter</MenuHeading>
                    {LIST_FILTERS.map((f) => (
                      <MenuItem
                        key={f.value}
                        active={status === f.value}
                        onClick={() => {
                          onStatus(f.value);
                          close();
                        }}
                      >
                        {f.label}
                      </MenuItem>
                    ))}
                  </div>
                )}
              </Menu>
              <span>posts</span>
            </div>
            <div className="relative ml-auto w-full sm:w-56">
              <Icon path={ICONS.search} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                type="search"
                value={q}
                onChange={(e) => onQ(e.target.value)}
                placeholder="Search..."
                aria-label="Search posts"
                className={`${input} h-9 pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none`}
              />
              {q ? <ClearSearch onClear={() => onQ("")} /> : null}
            </div>
          </div>

          {error ? (
            <div className="p-4">
              <ErrorNote message={error} onRetry={onReload} />
            </div>
          ) : !posts ? (
            <Skeleton />
          ) : posts.length === 0 ? (
            filtered ? (
              <Empty
                title="Nothing matches that"
                action={
                  <button
                    type="button"
                    className={btn.outline}
                    onClick={() => {
                      onStatus("all");
                      onCategory("all");
                      onQ("");
                    }}
                  >
                    Clear the filters
                  </button>
                }
              />
            ) : (
              <Empty title="Nothing here yet" />
            )
          ) : (
            <>
              <ul className="divide-y divide-border">
                {posts.map((p) => (
                  <li key={p.id} className="relative flex items-start gap-4 px-4 py-4 transition-colors hover:bg-muted/30">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-semibold leading-snug [overflow-wrap:anywhere]">
                        <button type="button" onClick={() => onOpen(p.number)} className="text-left [overflow-wrap:anywhere] after:absolute after:inset-0 hover:underline">
                          {p.pinned ? (
                            <span aria-label="Pinned" title="Pinned" className="mr-1.5 align-middle text-primary">
                              &#9679;
                            </span>
                          ) : null}
                          {p.title}
                        </button>
                      </h3>
                      {p.body ? <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{p.body}</p> : null}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Icon path={ICONS.comment} className="h-3.5 w-3.5" />
                          {p.comment_count}
                        </span>
                        {p.status !== "open" ? (
                          <>
                            <span aria-hidden>&middot;</span>
                            <StatusPill status={p.status} />
                          </>
                        ) : null}
                        {p.is_official ? (
                          <>
                            <span aria-hidden>&middot;</span>
                            <MakerBadge />
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="relative z-10 has-[p]:z-20">
                      <VotePill api={api} post={p} align="end" />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 px-4 py-3 text-[13px] text-muted-foreground">
                <span className="tabular-nums">
                  {posts.length} of {total} {total === 1 ? "post" : "posts"}
                </span>
                {moreError && !loadingMore ? (
                  <span className="flex items-center gap-2 text-destructive">
                    More didn't load.
                    <button
                      type="button"
                      onClick={() => {
                        setMoreError(false);
                        setLoadingMore(true);
                        setMoreTry((n) => n + 1);
                      }}
                      className="font-medium underline underline-offset-2"
                    >
                      Try again
                    </button>
                  </span>
                ) : hasMore ? (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => {
                      // Flip the label on the click, not when the request returns, so the
                      // press is acknowledged straight away.
                      setLoadingMore(true);
                      setOffset(posts.length);
                    }}
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline disabled:opacity-60"
                  >
                    {loadingMore ? "Loading..." : "Load more"}
                    <Icon path={ICONS.arrowRight} className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- post view ----------

function PostView({
  api,
  appName,
  number,
  identity,
  onBack,
  onRedirect,
}: {
  api: Api;
  appName: string;
  number: number;
  identity?: FeedbackIdentity;
  onBack: () => void;
  onRedirect: (n: number) => void;
}) {
  const draftKey = `fb_comment_${number}`;
  const remembered = useMemo(() => {
    if (identity?.id) return { name: identity.name ?? "", email: identity.email ?? "" };
    try {
      const id = JSON.parse(storage("fb_identity") ?? "{}");
      return { name: String(id.name ?? ""), email: String(id.email ?? "") };
    } catch {
      return { name: "", email: "" };
    }
  }, [identity?.id, identity?.name, identity?.email]);

  const [data, setData] = useState<{
    post: Post; comments: Comment[]; events: StatusEvent[]; duplicates: Duplicate[]; voters: { votes: number; names: string[]; total: number };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState(() => storage(draftKey) ?? "");
  const [name, setName] = useState(remembered.name);
  const [email, setEmail] = useState(remembered.email);
  const whyId = useId();
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [newestFirst, setNewestFirst] = useState(true);
  const commentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .detail(number)
      .then((r) => {
        if (cancelled) return;
        if (r.redirect) {
          onRedirect(r.redirect);
          return;
        }
        if (!r.post) throw new Error("That post is not here any more.");
        setData({
          post: r.post,
          comments: r.comments ?? [],
          events: r.events ?? [],
          duplicates: r.duplicates ?? [],
          voters: r.voters ?? { votes: r.post.vote_count, names: [], total: 0 },
        });
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load that post.");
      });
    window.scrollTo({ top: 0 });
    return () => {
      cancelled = true;
    };
  }, [api, number, onRedirect, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    storage(draftKey, body || null);
  }, [body, draftKey]);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (email && !EMAIL_RE.test(email)) {
      setSendError("That email address does not look right.");
      return;
    }
    setBusy(true);
    setSendError(null);
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    try {
      const r = await api.comment(number, { body, name, email, website });
      setData((d) => (d ? { ...d, comments: [...d.comments, r.comment], post: { ...d.post, comment_count: d.post.comment_count + 1 } } : d));
      setBody("");
      storage(draftKey, null);
      if (!identity?.id) storage("fb_identity", JSON.stringify({ name, email }));
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Could not post that comment.");
    } finally {
      setBusy(false);
    }
  }

  function replyTo(who: string | null) {
    setBody((b) => (b ? b : `${who ? `${who} ` : ""}`));
    commentRef.current?.focus();
  }

  // Comments and status changes read as one story, in the order the reader picked.
  const feed = useMemo(() => {
    if (!data) return [] as { at: string; node: React.ReactNode; key: string }[];
    const rows: { at: string; node: React.ReactNode; key: string }[] = [];
    for (const c of data.comments) {
      rows.push({
        at: c.created_at,
        key: `c-${c.id}`,
        node: (
          <div className="flex gap-3">
            <Avatar name={c.author_name} size={24} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold [overflow-wrap:anywhere]">
                {c.author_name || "Anonymous"}
                {c.is_official ? <span className="ml-2 align-middle"><MakerBadge /></span> : null}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed [overflow-wrap:anywhere]">{c.body}</p>
              <p className="mt-1.5 flex items-center gap-2 text-[12px] text-muted-foreground">
                <time dateTime={c.created_at}>{shortDate(c.created_at)}</time>
                <span aria-hidden>&middot;</span>
                <button type="button" onClick={() => replyTo(c.author_name)} className="hover:underline">
                  Reply
                </button>
              </p>
            </div>
          </div>
        ),
      });
    }
    for (const ev of data.events) {
      rows.push({
        at: ev.created_at,
        key: `e-${ev.id}`,
        node: (
          <div className="flex items-center gap-3">
            <Avatar name={appName} size={24} />
            <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <span className="font-semibold text-foreground">{appName}</span>
              <span>updated the status to</span>
              {ev.to_status === "open" ? (
                <span className={`inline-flex shrink-0 items-center rounded px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE.open.pill}`}>
                  {STATUS_LABEL.open}
                </span>
              ) : (
                <StatusPill status={ev.to_status} />
              )}
              <span aria-hidden>&middot;</span>
              <time dateTime={ev.created_at}>{shortDate(ev.created_at)}</time>
            </p>
          </div>
        ),
      });
    }
    for (const d of data.duplicates) {
      rows.push({
        at: d.created_at,
        key: `d-${d.id}`,
        node: (
          <div className="flex gap-3">
            <Avatar name={appName} size={24} />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-muted-foreground">
                <span className="font-semibold text-foreground">{appName}</span> merged in a post:
              </p>
              <div className="mt-2 rounded-lg border border-border p-3 [overflow-wrap:anywhere]">
                <p className="text-[14px] font-medium [overflow-wrap:anywhere]">{d.title}</p>
                {d.body ? <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{d.body}</p> : null}
                <p className="mt-2 flex items-center gap-2 text-[12px] text-muted-foreground">
                  <Avatar name={d.author_name} size={18} />
                  {d.author_name || "Anonymous"}
                  <span aria-hidden>&middot;</span>
                  <time dateTime={d.created_at}>{shortDate(d.created_at)}</time>
                </p>
              </div>
            </div>
          </div>
        ),
      });
    }
    rows.sort((a, b) => (newestFirst ? +new Date(b.at) - +new Date(a.at) : +new Date(a.at) - +new Date(b.at)));
    return rows;
  }, [data, newestFirst, appName]);

  return (
    <div className="md:grid md:grid-cols-[220px_1fr] md:gap-8">
      <aside className="mb-6 md:mb-0">
        <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <Icon path={ICONS.chevronLeft} className="h-3.5 w-3.5" />
          All feedback
        </button>
        {/* Votes are anonymous by design (the token is HMAC'd per board), so this cannot
            be the list of voters the reference portal shows. It gives the tally, and
            separately the people who put their name to something. */}
        {data ? (
          <div className={`rounded-[10px] ${RADIUS_CARD} border border-border p-4`}>
            <p className="text-[20px] font-semibold tabular-nums">{data.voters.votes}</p>
            <p className="text-[13px] text-muted-foreground">{data.voters.votes === 1 ? "vote" : "votes"}</p>
            {data.voters.names.length > 0 ? (
              <>
                <h2 className="mt-4 border-t border-border pt-4 text-[11px] font-semibold text-muted-foreground">
                  Who spoke up
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {data.voters.names.map((n) => (
                    <li key={n} className="flex items-center gap-2.5 text-[13px]">
                      <Avatar name={n} size={22} />
                      <span className="truncate">{n}</span>
                    </li>
                  ))}
                </ul>
                {data.voters.total > data.voters.names.length ? (
                  <p className="mt-3 text-[13px] text-muted-foreground">and {data.voters.total - data.voters.names.length} more...</p>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </aside>

      <div className="min-w-0">
        {error ? (
          <ErrorNote message={error} onRetry={retry} />
        ) : !data ? (
          <Skeleton rows={1} />
        ) : (
          <>
            <article className="flex gap-4">
              <VotePill
                api={api}
                post={data.post}
                size="lg"
                onChange={(r) => setData((d) => (d ? { ...d, post: { ...d.post, voted: r.voted, vote_count: r.count }, voters: { ...d.voters, votes: r.count } } : d))}
              />
              <div className="min-w-0 flex-1">
                <PageH1 className="text-[20px] font-semibold leading-snug tracking-tight [overflow-wrap:anywhere]">{data.post.title}</PageH1>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] font-semibold" style={{ color: STATUS_TONE[data.post.status].dot }}>
                  {STATUS_LABEL[data.post.status]}
                  <span className="font-normal text-muted-foreground">
                    {categoryLabel(data.post.category)} <span aria-hidden>&middot;</span> #{data.post.number}
                  </span>
                </p>
                <div className="mt-4 flex items-center gap-2 text-[13px]">
                  <Avatar name={data.post.author_name} size={24} />
                  <span className="font-semibold [overflow-wrap:anywhere]">{data.post.author_name || "Anonymous"}</span>
                  {data.post.is_official ? <MakerBadge /> : null}
                </div>
                {data.post.body ? <div className="mt-3 whitespace-pre-wrap text-[15px] leading-7 [overflow-wrap:anywhere]">{data.post.body}</div> : null}
                <p className="mt-4 text-[12px] text-muted-foreground">{shortDate(data.post.created_at)}</p>
              </div>
            </article>

            <form onSubmit={send} className="mt-8">
              <label htmlFor="fb-comment" className="sr-only">
                Leave a comment
              </label>
              <textarea
                id="fb-comment"
                ref={commentRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={body ? 4 : 2}
                maxLength={4000}
                placeholder="Leave a comment"
                className={input}
              />
              {body ? (
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                  {identity?.id ? (
                    <p className="flex-1 text-[12px] text-muted-foreground">
                      Commenting as <span className="font-medium text-foreground">{name || email || "you"}</span>
                    </p>
                  ) : (
                    <>
                      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Your name (optional)" aria-label="Your name" className={`${input} h-9 flex-1`} />
                      <EmailInput value={email} onChange={setEmail} placeholder="Email (optional)" className="flex-1" />
                    </>
                  )}
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />
                  <button type="submit" disabled={busy || body.trim().length < 2} aria-describedby={body.trim().length < 2 ? whyId : undefined} className={btn.primary}>
                    {busy ? "Posting..." : "Comment"}
                  </button>
                </div>
              ) : null}
              {body && body.trim().length < 2 ? (
                <p id={whyId} className="mt-1.5 text-[12px] text-muted-foreground">
                  Write a little more to comment.
                </p>
              ) : null}
              {sendError ? (
                <div className="mt-2">
                  <ErrorNote message={sendError} />
                </div>
              ) : null}
            </form>

            <section className="mt-8" aria-label="Activity feed">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-2">
                <h2 className="text-[14px] text-muted-foreground">Activity feed</h2>
                <div className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  <span className="hidden sm:inline">Sort by</span>
                  <Menu
                    label="Sort the activity feed"
                    trigger={(open) => (
                      <span className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[13px] font-medium text-foreground">
                        {newestFirst ? "Newest first" : "Oldest first"}
                        <Icon path={open ? ICONS.chevronUp : ICONS.chevronDown} className="h-3.5 w-3.5" />
                      </span>
                    )}
                  >
                    {(close) => (
                      <div className="w-44">
                        <MenuItem
                          active={newestFirst}
                          onClick={() => {
                            setNewestFirst(true);
                            close();
                          }}
                        >
                          Newest first
                        </MenuItem>
                        <MenuItem
                          active={!newestFirst}
                          onClick={() => {
                            setNewestFirst(false);
                            close();
                          }}
                        >
                          Oldest first
                        </MenuItem>
                      </div>
                    )}
                  </Menu>
                </div>
              </div>
              {feed.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-muted-foreground">Nothing has happened here yet.</p>
              ) : (
                <ul className="mt-4 space-y-6">
                  {feed.map((row) => (
                    <li key={row.key}>{row.node}</li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

// ---------- changelog tab ----------

function ChangelogTab({
  api,
  appName,
  board,
  onOpen,
  entryId,
  openSlug,
  chrome,
  onOpenEntry,
  onRequest,
}: {
  api: Api;
  appName: string;
  board: BoardInfo | null;
  onOpen: (n: number) => void;
  entryId: string | null;
  openSlug: string | null;
  chrome: boolean;
  onOpenEntry: (slug: string | null) => void;
  onRequest: () => void;
}) {
  const { hints } = useLook();
  const [items, setItems] = useState<ChangelogItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [type, setType] = useState<ChangeType | "all">("all");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [subEmail, setSubEmail] = useState("");
  const [subDone, setSubDone] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subBusy, setSubBusy] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(() => {
      api
        .changelog({ type, q })
        .then((r) => {
          if (!cancelled) {
            setItems(r.items);
            setShown(PAGE);
            setError(null);
          }
        })
        .catch((e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the changelog.");
        });
    }, q ? 300 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [api, type, q, attempt]);

  const entryAt = entryId && items ? items.findIndex((i) => i.id === entryId) : -1;
  const entryHidden = entryAt >= shown;
  const landedOn = useRef<string | null>(null);

  // A link straight to one entry should land on it, not at the top of the list.
  useBrowserLayoutEffect(() => {
    if (!entryId || !items || landedOn.current === entryId) return;
    if (entryHidden) {
      setShown(Math.ceil((entryAt + 1) / PAGE) * PAGE);
      return;
    }
    const el = document.getElementById(entryId);
    if (!el) return;
    landedOn.current = entryId;
    el.scrollIntoView({ block: "center" });
    const observer = new ResizeObserver(() => el.scrollIntoView({ block: "center" }));
    observer.observe(document.body);
    const events = ["wheel", "touchstart", "keydown", "pointerdown"];
    const release = () => {
      observer.disconnect();
      window.clearTimeout(stop);
      for (const evt of events) window.removeEventListener(evt, release);
    };
    const stop = window.setTimeout(release, 5000);
    for (const evt of events) window.addEventListener(evt, release, { passive: true });
    return release;
  }, [entryId, items, entryAt, entryHidden]);

  const pendingMonth = useRef<string | null>(null);
  const [jumpTick, setJumpTick] = useState(0);
  useBrowserLayoutEffect(() => {
    const key = pendingMonth.current;
    if (!key) return;
    pendingMonth.current = null;
    const el = document.getElementById(`month-${key}`);
    if (!el) return;
    el.scrollIntoView({ block: "start" });
    const observer = new ResizeObserver(() => el.scrollIntoView({ block: "start" }));
    observer.observe(document.body);
    // Pictures above the month can load seconds later on a slow line, so the pin holds for
    // 10s or until the reader does anything (Catalyst Tracker T-13370).
    const events = ["wheel", "touchstart", "keydown", "pointerdown"];
    const release = () => {
      observer.disconnect();
      window.clearTimeout(stop);
      for (const evt of events) window.removeEventListener(evt, release);
    };
    const stop = window.setTimeout(release, 10000);
    for (const evt of events) window.addEventListener(evt, release, { passive: true });
    return release;
  }, [jumpTick]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((a) => a + 1);
  }, []);

  async function subscribe(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!EMAIL_RE.test(subEmail)) {
      setSubError("That email address does not look right.");
      return;
    }
    setSubBusy(true);
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    try {
      await api.subscribe(subEmail, website);
      setSubDone(true);
      setSubError(null);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : "Could not sign you up.");
    } finally {
      setSubBusy(false);
    }
  }

  async function like(item: ChangelogItem) {
    if (item.source !== "entry") return;
    setItems((list) =>
      (list ?? []).map((i) => (i.id === item.id ? { ...i, liked: !i.liked, likes: i.likes + (i.liked ? -1 : 1) } : i))
    );
    try {
      const r = await api.like(item.id);
      setItems((list) => (list ?? []).map((i) => (i.id === item.id ? { ...i, liked: r.liked, likes: r.count } : i)));
    } catch {
      setItems((list) => (list ?? []).map((i) => (i.id === item.id ? { ...i, liked: item.liked, likes: item.likes } : i)));
    }
  }



  const page = (items ?? []).slice(0, shown);
  const open = openSlug ? (items ?? []).find((i) => i.slug === openSlug) : null;

  // The feed reads under month headings, and the rail lists the months so a reader can
  // jump; a month past the page loaded so far is shown first, then scrolled to.
  const monthOf = (d: string) => ({ key: d.slice(0, 7), label: `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` });
  const months = (items ?? []).reduce<{ key: string; label: string; first: number }[]>((acc, it, i) => {
    const m = monthOf(it.date);
    if (!acc.some((x) => x.key === m.key)) acc.push({ ...m, first: i });
    return acc;
  }, []);
  const groups = page.reduce<{ key: string; label: string; items: ChangelogItem[] }[]>((acc, it) => {
    const m = monthOf(it.date);
    const last = acc[acc.length - 1];
    if (last && last.key === m.key) last.items.push(it);
    else acc.push({ ...m, items: [it] });
    return acc;
  }, []);
  function jump(m: { key: string; first: number }) {
    pendingMonth.current = m.key;
    if (m.first >= shown) setShown(Math.ceil((m.first + 1) / PAGE) * PAGE);
    setJumpTick((t) => t + 1);
  }

  // One entry, on its own, at its own address.
  if (openSlug) {
    if (!items && error) {
      return (
        <div className="space-y-4">
          <ErrorNote message={error} onRetry={retry} />
          <button type="button" className={btn.outline} onClick={() => onOpenEntry(null)}>
            Back to changelog
          </button>
        </div>
      );
    }
    if (!items) return <Skeleton rows={2} />;
    if (!open) {
      return (
        <Empty
          title="That entry is not here"
          body="It may have been taken down, or the link may be wrong."
          action={
            <button type="button" className={btn.outline} onClick={() => onOpenEntry(null)}>
              Back to changelog
            </button>
          }
        />
      );
    }
    return (
      <ChangelogArticle item={open} appName={appName} chrome={chrome} onBack={() => onOpenEntry(null)} onOpen={onOpen} onLike={like} />
    );
  }

  const rail = (
    <aside className="mt-10 flex flex-col gap-4 lg:col-start-1 lg:row-start-1 lg:mt-0 lg:sticky lg:top-[var(--fb-sticky-top,1rem)] lg:-mx-1 lg:max-h-[calc(100dvh_-_var(--fb-sticky-top,1rem)_-_1rem)] lg:overflow-y-auto lg:px-1 lg:pb-1">
      <div className="lg:hidden">
        <IdeaCard onRequest={onRequest} row />
      </div>
      <div className="hidden lg:block">
        <IdeaCard onRequest={onRequest} />
      </div>

      <div className="relative">
        <Icon path={ICONS.search} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search updates..." aria-label="Search the changelog" className={`${input} h-10 pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none`} />
        {q ? <ClearSearch onClear={() => setQ("")} /> : null}
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold text-muted-foreground">Labels</p>
        <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1" role="group" aria-label="Filter by kind of change">
          {[{ value: "all" as const, label: "Everything", dot: "bg-muted-foreground" }, ...CHANGE_TYPES].map((t) => {
            const active = type === t.value;
            return (
              <button
                key={t.value}
                type="button"
                aria-pressed={active}
                onClick={() => setType(active && t.value !== "all" ? "all" : t.value)}
                className={`inline-flex h-9 items-center gap-2.5 rounded-md border px-3 text-left text-[13px] transition-colors ${
                  active ? "border-primary/40 bg-primary/10 font-medium text-primary" : "border-border bg-background hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${t.dot}`} aria-hidden />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {months.length > 1 ? (
        <div className="hidden lg:block">
          <p className="mb-2 text-[11px] font-semibold text-muted-foreground">Jump to month</p>
          <ul className="max-h-[38vh] space-y-0.5 overflow-y-auto">
            {months.map((m) => (
              <li key={m.key}>
                <button type="button" onClick={() => jump(m)} className="block w-full rounded px-2 py-1 text-left text-[13px] text-muted-foreground hover:bg-accent hover:text-accent-foreground">
                  {m.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:flex-col lg:items-start">
        <a href={api.rssUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-6 items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
          <Icon path={ICONS.link} className="h-3.5 w-3.5" />
          RSS
        </a>
        {/* Only where the product has a verified sender. Taking an email address and
            never writing is worse than not offering. */}
        {board?.notifies ? (
          <button
            type="button"
            onClick={() => setSubscribeOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground"
          >
            <Icon path={ICONS.mail} className="h-3.5 w-3.5" />
            Get updates by email
          </button>
        ) : null}
      </div>

      {subscribeOpen ? (
        <form onSubmit={subscribe} className={`rounded-[10px] ${RADIUS_CARD} border border-border p-4`}>
          {subDone ? (
            <p className="text-[13px] text-muted-foreground">You will get an email when something ships.</p>
          ) : (
            <>
              <p className="text-[13px] font-medium">Hear about it by email</p>
              <div className="mt-2 flex flex-col gap-2">
                <EmailInput value={subEmail} onChange={setSubEmail} placeholder="you@work.com" className="flex-1" />
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />
                <button type="submit" disabled={subBusy} className={btn.primary}>
                  {subBusy ? "Subscribing..." : "Subscribe"}
                </button>
              </div>
              {subError ? (
                <div className="mt-2">
                  <ErrorNote message={subError} />
                </div>
              ) : null}
            </>
          )}
        </form>
      ) : null}
    </aside>
  );

  return (
    <div>
      <PageH1 className="text-[32px] font-bold tracking-tight">Changelog</PageH1>

      {/* The entries come first, so a phone opens on the latest updates with the filters,
          RSS, email and request below them; from lg the grid puts the rail back on the left. */}
      <div className="mt-6 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          {error ? (
            <ErrorNote message={error} onRetry={retry} />
          ) : !items ? (
            <Skeleton rows={3} />
          ) : page.length === 0 ? (
            <Empty
              title={q || type !== "all" ? "Nothing matches that" : "Nothing has shipped here yet"}
              body={q || type !== "all" || !hints ? undefined : `When something changes in ${appName}, it lands here with the date.`}
            />
          ) : (
            <>
              {groups.map((g) => (
                <section key={g.key} className="mb-8 last:mb-0">
                  <h2 id={`month-${g.key}`} className="scroll-mt-[var(--fb-sticky-top,1rem)] text-[18px] font-bold tracking-tight">
                    {g.label}
                  </h2>
                  <ul className="mt-3 divide-y divide-border">
                    {g.items.map((item) => {
                      const isCollapsed = collapsed.has(item.id);
                      return (
                        <li key={item.id} id={item.id} className="py-6 first:pt-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <TypePill type={item.type} />
                                <time dateTime={item.date} className="text-[13px] text-muted-foreground">
                                  {longDate(item.date)}
                                </time>
                              </div>
                              <h3 className="mt-2 text-[20px] font-semibold leading-snug [overflow-wrap:anywhere]">
                                {item.slug ? (
                                  <button type="button" onClick={() => onOpenEntry(item.slug)} className="text-left hover:underline">
                                    {item.title}
                                  </button>
                                ) : (
                                  item.title
                                )}
                              </h3>
                            </div>
                            <button
                              type="button"
                              aria-label={isCollapsed ? "Show the detail" : "Hide the detail"}
                              onClick={() =>
                                setCollapsed((c) => {
                                  const next = new Set(c);
                                  if (next.has(item.id)) next.delete(item.id);
                                  else next.add(item.id);
                                  return next;
                                })
                              }
                              className="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                              <Icon path={isCollapsed ? ICONS.chevronDown : ICONS.chevronUp} className="h-4 w-4" />
                            </button>
                          </div>

                          {!isCollapsed ? <EntryMedia item={item} className="mt-3" onOpenPicture={item.slug ? () => onOpenEntry(item.slug) : undefined} /> : null}

                          {!isCollapsed && (item.body || item.docs || item.postNumber) ? (
                            <div className="mt-4">
                              <EntryBody item={item} onOpen={onOpen} />
                            </div>
                          ) : null}

                          <div className="mt-6">
                            <EntryFooter item={item} onLike={like} social={chrome} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              {items.length > shown ? (
                <div className="pt-4 text-center">
                  <button type="button" onClick={() => setShown((s) => s + PAGE)} className={btn.outline}>
                    Load more
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>

        {rail}
      </div>
    </div>
  );
}

/** What the entry says, laid out the way the reference lays it out: the write-up, then
 *  "Learn more" to the product's own help article, then the request that asked for it. */
/**
 * The entry's picture. When the change also has a clip, the picture is its poster and the
 * play button swaps the clip in where the picture was, so the reader stays on the entry.
 * A plain img on purpose: this file is copied verbatim into Vite apps where next/image
 * does not exist.
 */
function EntryMedia({ item, className = "", onOpenPicture }: { item: ChangelogItem; className?: string; onOpenPicture?: () => void }) {
  const [playing, setPlaying] = useState(false);
  if (!item.image) return null;
  // A square clip ends on the square picture. Showing the wide cover before it plays and the
  // square clip after changed both the shape and the composition mid-click, so when the clip
  // carries its own poster, that poster is what stands in for it both before and after.
  const poster = item.video?.poster ?? item.image.url;
  const square = Boolean(item.video?.poster);
  const frame = square ? "mx-auto aspect-square w-full max-w-md" : "w-full";
  const picture = (
    <img
      loading="lazy"
      src={poster}
      alt={item.image.alt}
      className={`object-cover ${square ? "h-full w-full" : "w-full"}`}
    />
  );

  if (item.video && playing) {
    return (
      <video
        src={item.video.url}
        poster={poster}
        controls
        autoPlay
        muted
        playsInline
        aria-label={`Clip: ${item.title}`}
        className={`block bg-black ${frame} ${className}`}
      />
    );
  }
  if (item.video) {
    return (
      <button type="button" onClick={() => setPlaying(true)} className={`group relative block ${frame} ${className}`} aria-label={`Play the clip: ${item.title}`}>
        {picture}
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-black/65 text-white shadow-lg transition-transform group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-ring">
            <Icon path={ICONS.play} filled className="ml-0.5 h-6 w-6" />
          </span>
        </span>
      </button>
    );
  }
  if (onOpenPicture) {
    return (
      <button type="button" onClick={onOpenPicture} className={`block w-full ${className}`} aria-label={`Open ${item.title}`}>
        {picture}
      </button>
    );
  }
  return <div className={className}>{picture}</div>;
}

function EntryBody({ item, onOpen }: { item: ChangelogItem; onOpen: (n: number) => void }) {
  return (
    <div className="space-y-[15px] text-[14px] leading-[1.6] [overflow-wrap:anywhere]">
      {paragraphs(item.body).map((b, i) =>
        b.kind === "p" ? (
          <p key={i}>{b.text}</p>
        ) : (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.items.map((li, j) => (
              <li key={j}>{li}</li>
            ))}
          </ul>
        )
      )}
      {item.docs ? (
        <p>
          <a href={item.docs.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2 hover:opacity-80">
            Learn more
          </a>
        </p>
      ) : null}
      {item.postNumber ? (
        <p>
          <button type="button" onClick={() => onOpen(item.postNumber!)} className="text-primary underline underline-offset-2 hover:opacity-80">
            See the request that asked for this
          </button>
        </p>
      ) : null}
    </div>
  );
}

/** Likes on the left, the three share buttons on the right, as the reference draws them. */
function EntryFooter({ item, onLike, social = true }: { item: ChangelogItem; onLike: (i: ChangelogItem) => void; social?: boolean }) {
  const [copied, setCopied] = useState(false);
  const { shareOrigin } = useLook();
  const square =
    // 6px stated outright: rounded-md follows each app's --radius, which is 10px in some.
    "inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-border bg-background text-muted-foreground transition-colors hover:text-foreground";

  const address = () => {
    // A standalone link can go to Facebook or X, so it carries only the board's own keys and
    // never a token the page arrived with. Embedded, the host's params are what reopen its
    // section, and there is no public share to leak them through.
    // shareOrigin: an app in a native shell, whose own origin (capacitor://) opens nowhere else.
    const page = (shareOrigin ?? window.location.origin) + window.location.pathname;
    const url = new URL(social ? page : page + window.location.search + window.location.hash);
    ["post", "status", "category", "entry"].forEach((k) => url.searchParams.delete(k));
    url.searchParams.set("tab", "changelog");
    if (item.slug) url.searchParams.set("entry", item.slug);
    url.hash = item.slug ? "" : item.id;
    return url.toString();
  };

  function copyLink() {
    navigator.clipboard?.writeText(address()).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      },
      () => setCopied(false)
    );
  }

  function share(to: "facebook" | "x") {
    const u = encodeURIComponent(address());
    const url =
      to === "facebook"
        ? `https://www.facebook.com/sharer/sharer.php?u=${u}`
        : `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(item.title)}`;
    window.open(url, "_blank", "noopener,noreferrer,width=600,height=520");
  }

  return (
    <div className="flex items-center justify-between gap-3">
      {item.source === "entry" ? (
        <button
          type="button"
          onClick={() => onLike(item)}
          aria-pressed={item.liked}
          aria-label={item.liked ? "Take back your like" : "Like this"}
          className="inline-flex items-center gap-2.5 text-[14px]"
        >
          <span className={`${square} ${item.liked ? "border-primary text-primary" : ""}`}>
            <Icon path={ICONS.heart} className="h-4 w-4" filled={item.liked} />
          </span>
          {item.likes} {item.likes === 1 ? "like" : "likes"}
        </button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        <button type="button" onClick={copyLink} aria-label={copied ? "Link copied" : "Copy link"} title={copied ? "Link copied" : "Copy link"} className={`${square} ${copied ? "border-primary text-primary" : ""}`}>
          <Icon path={copied ? ICONS.check : ICONS.link} className="h-4 w-4" />
        </button>
        {social ? (
          <>
            <button type="button" onClick={() => share("facebook")} aria-label="Share on Facebook" title="Share on Facebook" className={square}>
              <Icon path={ICONS.facebook} className="h-4 w-4" filled />
            </button>
            <button type="button" onClick={() => share("x")} aria-label="Share on X" title="Share on X" className={square}>
              <Icon path={ICONS.x} className="h-3.5 w-3.5" />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** One entry on its own page: the rail, the grey back button, and the entry in the
 *  628px column, measured off the reference's own entry page. */
function ChangelogArticle({
  item,
  appName,
  chrome,
  onBack,
  onOpen,
  onLike,
}: {
  item: ChangelogItem;
  appName: string;
  chrome: boolean;
  onBack: () => void;
  onOpen: (n: number) => void;
  onLike: (i: ChangelogItem) => void;
}) {
  // This page has a name of its own, so the browser tab and a shared bookmark say what
  // the change was rather than repeating the section.
  useEffect(() => {
    if (!chrome || typeof document === "undefined") return;
    const before = document.title;
    document.title = `${item.title} - ${appName}`;
    return () => {
      document.title = before;
    };
  }, [chrome, appName, item.title]);

  return (
    <div className="md:grid md:grid-cols-[300px_1fr] md:gap-8">
      <aside className="mb-6 md:mb-0">
        <button
          type="button"
          onClick={onBack}
          className="flex h-[38px] w-full items-center gap-2 rounded-[6px] bg-muted px-3 text-left text-[14px] transition-colors hover:bg-muted/70"
        >
          <Icon path={ICONS.arrowLeft} className="h-4 w-4" />
          Back to changelog
        </button>
      </aside>

      <article className="min-w-0">
        <TypePill type={item.type} />
        <PageH1 className="mt-2 text-[20px] font-semibold leading-snug [overflow-wrap:anywhere]">{item.title}</PageH1>

        <EntryMedia item={item} className="mt-2" />

        {item.body || item.docs || item.postNumber ? (
          <div className="mt-4">
            <EntryBody item={item} onOpen={onOpen} />
          </div>
        ) : null}

        <div className="mt-8">
          <EntryFooter item={item} onLike={onLike} social={chrome} />
        </div>
      </article>
    </div>
  );
}

// ---------- contact ----------

function ContactDialog({
  api,
  appName,
  board,
  identity,
  onClose,
}: {
  api: Api;
  appName: string;
  board: BoardInfo | null;
  identity?: FeedbackIdentity;
  onClose: () => void;
}) {
  const { hints } = useLook();
  const remembered = useMemo(() => {
    if (identity?.id) return { name: identity.name ?? "", email: identity.email ?? "" };
    try {
      const id = JSON.parse(storage("fb_identity") ?? "{}");
      return { name: String(id.name ?? ""), email: String(id.email ?? "") };
    } catch {
      return { name: "", email: "" };
    }
  }, [identity?.id, identity?.name, identity?.email]);

  const [message, setMessage] = useState(() => storage("fb_support_draft") ?? "");
  const [name, setName] = useState(remembered.name);
  const [email, setEmail] = useState(remembered.email);
  const whyId = useId();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  useModal(panelRef, onClose);

  useEffect(() => {
    storage("fb_support_draft", message || null);
  }, [message]);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (email && !EMAIL_RE.test(email)) {
      setError("That email address does not look right.");
      return;
    }
    setBusy(true);
    setError(null);
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    try {
      await api.support({ message, name, email, page: typeof window === "undefined" ? "" : window.location.pathname, website });
      storage("fb_support_draft", null);
      if (!identity?.id) storage("fb_identity", JSON.stringify({ name, email }));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:p-6"
      onMouseDown={closeOnBackdrop(onClose)}
    >
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={`Contact the ${appName} team`} className={`my-auto w-full max-w-lg rounded-xl ${RADIUS_CARD} border border-border bg-background text-foreground shadow-2xl`}>
        {done ? (
          <div className="p-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
              <Icon path={ICONS.check} className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Sent</h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
              A person reads every message.{email ? " We reply to the address you left." : " Leave an email next time and we can reply."}
            </p>
            <button type="button" onClick={onClose} className={`${btn.primary} mt-6`}>
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={send}>
            <header className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <h2 className="text-[15px] font-semibold">Contact us</h2>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  {hints ? "Tell us what happened or what you need. " : ""}A person reads every message.
                  {board?.assistant ? " The assistant in the app answers faster for anything it already knows." : ""}
                </p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="-m-1 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                <Icon path={ICONS.close} className="h-4 w-4" />
              </button>
            </header>
            <div className="space-y-3 p-5">
              <label htmlFor="fb-support" className="sr-only">
                Your message
              </label>
              <textarea
                id="fb-support"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                maxLength={4000}
                placeholder="What is going on?"
                className={input}
                autoFocus
              />
              {identity?.id ? (
                <p className="text-[12px] text-muted-foreground">
                  Sending as <span className="font-medium text-foreground">{name || email || "you"}</span>
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Your name (optional)" aria-label="Your name" className={`${input} h-9`} />
                  <EmailInput value={email} onChange={setEmail} placeholder="Email, so we can reply" />
                </div>
              )}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />
              {error ? <ErrorNote message={error} /> : null}
            </div>
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border p-4">
              {message.trim().length < 2 && !busy ? (
                <p id={whyId} className="mr-auto text-[12px] text-muted-foreground">
                  Write a message to send.
                </p>
              ) : null}
              <button type="button" onClick={onClose} className={btn.ghost}>
                Cancel
              </button>
              <button type="submit" disabled={busy || message.trim().length < 2} aria-describedby={message.trim().length < 2 && !busy ? whyId : undefined} className={btn.primary}>
                {busy ? "Sending..." : "Send"}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}

// ---------- the page ----------

export function FeedbackBoard({
  apiUrl,
  boardKey,
  appName,
  identity,
  homeUrl,
  helpUrl,
  chrome = true,
  className = "",
  hints = true,
  touchTargets = false,
  initialsOf = initials,
  heading = "h1",
  tabs = true,
  shareOrigin,
  contactOpen: contactOpenProp,
  onContactOpenChange,
  radii,
}: {
  apiUrl: string;
  boardKey: string;
  appName: string;
  identity?: FeedbackIdentity;
  /** Where the product's own home is, for the logo link. */
  homeUrl?: string;
  /** The product's help centre; when set, the top bar carries a Help tab that links out to it. */
  helpUrl?: string;
  /** False when the host app already draws a header around this. */
  chrome?: boolean;
  className?: string;
  /** False drops the one-line explanations under headings, empty states and the contact
   *  form's title, for an app that keeps labels bare (SearchBlueprint). */
  hints?: boolean;
  /** True makes buttons, menus and votes 44px on a touch screen (Tailwind 4.1 and later). */
  touchTargets?: boolean;
  /** The app's own initials for avatars, so the board matches the rest of the app. */
  initialsOf?: (name: string | null) => string;
  /** The level of the page's own title (Feedback, Changelog, a post's or an entry's title):
   *  h2 for a host whose page already has an h1 above the board (Content Studio). */
  heading?: "h1" | "h2";
  /** False for a host that draws its own Roadmap, Feedback and Changelog tabs, so the
   *  board shows no tab row of its own (Content Studio). */
  tabs?: boolean;
  /** The origin an entry's share link points at, for an app in a native shell whose own
   *  origin opens nowhere else (ActivityTracker's capacitor://). Defaults to the page's. */
  shareOrigin?: string;
  /** Controls the contact dialog from the host, for an app whose own header opens it. */
  contactOpen?: boolean;
  onContactOpenChange?: (open: boolean) => void;
  /** The app's own corner radii (CSS lengths), for an app whose buttons and cards are
   *  rounder than the board's (FINternship Academy). Unset keeps the board's own. */
  radii?: { button: string; card: string };
}) {
  const api = useMemo(() => new Api(apiUrl.replace(/\/$/, ""), boardKey, voterId(identity)), [apiUrl, boardKey, identity?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [view, setView] = useState<View>({ kind: "roadmap" });
  const [board, setBoard] = useState<BoardInfo | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [sort, setSort] = useState<Sort>("trending");
  const [status, setStatus] = useState<ListStatus>("all");
  const [category, setCategory] = useState<Category | "all">("all");
  const [q, setQ] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [contactOpenState, setContactOpenState] = useState(false);
  const contactOpen = contactOpenProp ?? contactOpenState;
  const setContactOpen = onContactOpenChange ?? setContactOpenState;
  const [entryId, setEntryId] = useState<string | null>(null);
  const [entrySlug, setEntrySlug] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const look = useMemo<Look>(
    () => ({ hints, initials: initialsOf, touch: touchTargets, heading, shareOrigin }),
    [hints, initialsOf, touchTargets, heading, shareOrigin],
  );
  // Under a host's header the host's page holds the one main landmark; a host page with no
  // main of its own gets it from the board body instead, so the page never has none.
  const Main = chrome ? "main" : "div";
  const [hostMain, setHostMain] = useState(true);
  const bodyRef = useCallback((el: HTMLElement | null) => {
    if (el) setHostMain(!!el.parentElement?.closest("main"));
  }, []);
  const lastViewKeyRef = useRef<string | null>(null);
  const fromPopRef = useRef(false);
  const replaceNextRef = useRef(false);
  const backAtRef = useRef(0);

  // Take the tab, post, filters and entry anchor out of the URL once, before the first
  // paint, so a shared link opens on what it points at without a visible jump.
  useBrowserLayoutEffect(() => {
    const url = readUrl();
    if (url) {
      setView(url.view);
      setStatus(url.status);
      setCategory(url.category);
      setEntryId(url.entryId);
      setEntrySlug(url.entrySlug);
    }
    setReady(true);
  }, []);

  // Hosts can show a "New" marker on their nav entry until the page has been opened once.
  useEffect(() => {
    storage(feedbackSeenKey(boardKey), "1");
  }, [boardKey]);

  // Standalone, this IS the page, and it is one people are sent links to: give the tab
  // and the bookmark a name that says which product and which part. Embedded in an app's
  // own chrome (chrome={false}) the host owns the title, so leave it alone.
  useEffect(() => {
    if (!chrome || typeof document === "undefined") return;
    const before = document.title;
    const part = view.kind === "post" ? "Feedback" : view.kind === "roadmap" ? "Roadmap" : view.kind === "changelog" ? "Changelog" : "Feedback";
    // An open entry names the tab itself, from its real title.
    if (view.kind === "changelog" && entrySlug) return;
    document.title = `${part} - ${appName}`;
    return () => {
      document.title = before;
    };
  }, [chrome, appName, view.kind, entrySlug]);

  useEffect(() => {
    let cancelled = false;
    api
      .board()
      .then((r) => {
        if (cancelled) return;
        setBoard(r.board);
        setSummary({ counts: r.counts, byStatus: r.byStatus, total: r.total });
      })
      .catch(() => {
        /* the tabs still work without the summary */
      });
    return () => {
      cancelled = true;
    };
  }, [api, reloadKey]);

  // Mirror the view into the URL so a tab or a post can be shared, and the back button
  // behaves, without depending on the host's router.
  useEffect(() => {
    if (typeof window === "undefined" || !ready) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("post");
    url.searchParams.delete("tab");
    url.searchParams.delete("status");
    url.searchParams.delete("category");
    url.searchParams.delete("entry");
    if (view.kind === "post") url.searchParams.set("post", String(view.number));
    else {
      url.searchParams.set("tab", view.kind);
      if (view.kind === "changelog" && entrySlug) url.searchParams.set("entry", entrySlug);
      if (view.kind === "feedback") {
        if (status !== "all") url.searchParams.set("status", status);
        if (category !== "all") url.searchParams.set("category", category);
      }
    }
    const key = view.kind === "post" ? `post:${view.number}` : view.kind === "changelog" ? `changelog:${entrySlug ?? ""}` : view.kind;
    const from = lastViewKeyRef.current;
    const push = chrome && from !== null && from !== key && !fromPopRef.current && !replaceNextRef.current;
    lastViewKeyRef.current = key;
    fromPopRef.current = false;
    replaceNextRef.current = false;
    if (push) window.history.pushState({ ...window.history.state, fbFrom: from }, "", url.toString());
    else window.history.replaceState(window.history.state, "", url.toString());
  }, [view, status, category, entrySlug, ready, chrome]);

  useEffect(() => {
    if (!chrome || typeof window === "undefined") return;
    const path = window.location.pathname;
    const onPop = () => {
      backAtRef.current = 0;
      if (window.location.pathname !== path) return;
      const url = readUrl();
      if (!url) return;
      fromPopRef.current = true;
      setView(url.view);
      if (url.view.kind === "feedback") {
        setStatus(url.status);
        setCategory(url.category);
      }
      setEntryId(url.entryId);
      setEntrySlug(url.entrySlug);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [chrome]);

  const openPost = useCallback((n: number) => setView({ kind: "post", number: n }), []);
  const redirectPost = useCallback((n: number) => {
    replaceNextRef.current = true;
    setView({ kind: "post", number: n });
  }, []);
  const leaveTo = useCallback(
    (key: string, apply: () => void) => {
      if (chrome && window.history.state?.fbFrom === key) {
        if (Date.now() - backAtRef.current < 1000) return;
        backAtRef.current = Date.now();
        window.history.back();
      } else {
        replaceNextRef.current = true;
        apply();
      }
    },
    [chrome],
  );
  const backToList = useCallback(() => {
    leaveTo("feedback", () => setView({ kind: "feedback" }));
    clearVoteEcho();
    setReloadKey((k) => k + 1);
  }, [leaveTo]);
  const reload = useCallback(() => {
    clearVoteEcho();
    setReloadKey((k) => k + 1);
  }, []);

  const goSearch = useCallback(() => {
    setView({ kind: "feedback" });
    window.setTimeout(() => searchRef.current?.focus(), 60);
  }, []);

  const pickCategory = useCallback((c: Category | "all") => {
    setCategory(c);
    setView({ kind: "feedback" });
  }, []);

  const tab: Tab = view.kind === "post" ? "feedback" : view.kind;
  const [requestOpen, setRequestOpen] = useState(false);
  const closeRequest = useCallback(() => setRequestOpen(false), []);

  // The changelog's rail is position: sticky. Several hosts set overflow-x: hidden on BOTH
  // html and body (ActivityTracker does); once html carries a non-visible overflow, body's
  // value no longer propagates to the viewport and body becomes its own scroll container,
  // one as tall as its content, so it never scrolls and nothing inside it can stick. When
  // that is the shape of the host, body's overflow goes back to visible for as long as the
  // board is mounted; html still clips sideways. A body that really scrolls is left alone.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const body = document.body;
    const h = getComputedStyle(html);
    const b = getComputedStyle(body);
    const nonVisible = (v: string) => v !== "visible";
    if (!(nonVisible(h.overflowX) || nonVisible(h.overflowY))) return;
    if (!(nonVisible(b.overflowX) || nonVisible(b.overflowY))) return;
    if (body.scrollHeight > body.clientHeight + 1) return;
    const prev = body.style.overflow;
    body.style.overflow = "visible";
    return () => {
      body.style.overflow = prev;
    };
  }, []);

  const page = (
    <div
      data-touch-targets={touchTargets || undefined}
      data-radii={radii ? "" : undefined}
      style={radii ? ({ "--fb-button-radius": radii.button, "--fb-card-radius": radii.card } as React.CSSProperties) : undefined}
      className={`min-h-full bg-background text-foreground ${className}`}
    >
      {tabs ? (
        <TopBar
          appName={appName}
          tab={tab}
          identity={identity}
          homeUrl={homeUrl}
          helpUrl={helpUrl}
          brand={chrome}
          onTab={(t) => {
            setEntrySlug(null);
            setEntryId(null);
            setView({ kind: t });
          }}
          onSearch={goSearch}
          onContact={() => setContactOpen(true)}
        />
      ) : null}

      <Main ref={bodyRef} role={chrome || hostMain ? undefined : "main"} data-board-body className={`mx-auto w-full max-w-[960px] px-4 py-8 ${chrome ? "lg:px-0" : "md:px-0"}`}>
        {view.kind === "post" ? (
          <PostView key={view.number} api={api} appName={appName} number={view.number} identity={identity} onBack={backToList} onRedirect={redirectPost} />
        ) : view.kind === "roadmap" ? (
          <RoadmapTab api={api} summary={summary} onOpen={openPost} onCategory={pickCategory} onRequest={() => setRequestOpen(true)} />
        ) : view.kind === "changelog" ? (
          <ChangelogTab
            api={api}
            appName={appName}
            board={board}
            onOpen={openPost}
            entryId={entryId}
            openSlug={entrySlug}
            chrome={chrome}
            onOpenEntry={(slug) => {
              if (slug) setEntrySlug(slug);
              else leaveTo("changelog:", () => setEntrySlug(null));
              window.scrollTo({ top: 0 });
            }}
            onRequest={() => setRequestOpen(true)}
          />
        ) : (
          <FeedbackTab
            api={api}
            boardKey={boardKey}
            appName={appName}
            board={board}
            summary={summary}
            identity={identity}
            sort={sort}
            status={status}
            category={category}
            q={q}
            searchRef={searchRef}
            onSort={setSort}
            onStatus={setStatus}
            onCategory={setCategory}
            onQ={setQ}
            onOpen={openPost}
            reloadKey={reloadKey}
            onReload={reload}
          />
        )}
      </Main>

      {contactOpen ? <ContactDialog api={api} appName={appName} board={board} identity={identity} onClose={() => setContactOpen(false)} /> : null}
      {requestOpen ? (
        <RequestDialog
          api={api}
          boardKey={boardKey}
          appName={appName}
          identity={identity}
          notifies={!!board?.notifies}
          onClose={closeRequest}
          onCreated={reload}
          onOpenPost={openPost}
        />
      ) : null}
    </div>
  );
  return <LookContext.Provider value={look}>{page}</LookContext.Provider>;
}

export default FeedbackBoard;
