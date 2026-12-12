import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Loader2,
  ChevronDown,
  ChevronRight,
  FileText,
  ExternalLink,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { Card, CardContent } from "@/components/ui/card";
import { PageLoadError } from "@/components/PageLoadError";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { loadAllAssignments, type Assignment } from "@/features/first-60-days/assignments";
import {
  loadAllAssignmentDrafts,
  draftHasContent,
  type AssignmentDraftBlob,
  type AssignmentDraftRow as DraftRow,
} from "@/features/first-60-days/assignmentDrafts";
import { useHeldLoading } from "@/hooks/useHeldLoading";

const PRODUCT_ID = "first-60-days-assignments";

// Assignments whose submissions feed the student-facing cohort gallery — these
// get a "Hide from gallery" moderation toggle. Keep in sync with PEER_GALLERY
// in First60DaysAssignments.tsx and the cohort RLS policy.
const GALLERY_KEYS = new Set([
  "assignment-06-vision-board",
  "assignment-01-roleplay",
  "assignment-07-100-whys",
]);

type SubmissionRow = {
  id: string;
  user_id: string;
  item_id: string;
  submission_text: string | null;
  file_url: string | null;
  file_name: string | null;
  submitted_at: string | null;
  hidden_from_gallery: boolean | null;
};

type ProfileRow = {
  user_id: string;
  display_name: string | null;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
};

type LearnerRow = {
  userId: string;
  name: string;
  email: string | null;
  submissions: Record<string, SubmissionRow>;
  /** In-progress (unsubmitted) drafts, keyed by assignment status_key. */
  drafts: Record<string, AssignmentDraftBlob>;
  submittedCount: number;
  draftCount: number;
};

function personLabel(p: ProfileRow | undefined, fallbackId: string): string {
  if (!p) return fallbackId.slice(0, 8);
  return (
    p.display_name?.trim() ||
    [p.first_name, p.last_name].filter(Boolean).join(" ").trim() ||
    p.email ||
    fallbackId.slice(0, 8)
  );
}

async function fetchAll(): Promise<{
  rows: SubmissionRow[];
  drafts: DraftRow[];
  profiles: Map<string, ProfileRow>;
  assignments: Assignment[];
}> {
  const [rows, assignments, drafts] = await Promise.all([
    fetchAllRows<SubmissionRow>((from, to) =>
      (supabase.from as any)("assignment_submissions")
        .select("id, user_id, item_id, submission_text, file_url, file_name, submitted_at, hidden_from_gallery")
        .eq("product_id", PRODUCT_ID)
        .order("submitted_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
    ),
    loadAllAssignments(),
    loadAllAssignmentDrafts(),
  ]);
  // Profiles for everyone with a submission OR an in-progress draft.
  const userIds = Array.from(
    new Set([...rows.map((r) => r.user_id), ...drafts.map((d) => d.userId)]),
  );
  if (userIds.length === 0) return { rows, drafts, profiles: new Map(), assignments };
  const { data: profiles, error: profErr } = await supabase
    .from("profiles")
    .select("user_id, display_name, email, first_name, last_name")
    .in("user_id", userIds);
  if (profErr) throw profErr;
  return {
    rows,
    drafts,
    profiles: new Map((profiles ?? []).map((p: ProfileRow) => [p.user_id, p])),
    assignments,
  };
}

function rollUp(
  rows: SubmissionRow[],
  drafts: DraftRow[],
  profiles: Map<string, ProfileRow>,
  assignments: Assignment[],
): LearnerRow[] {
  const validKeys = new Set(assignments.map((a) => a.frontmatter.status_key));
  const bySubmission = new Map<string, Record<string, SubmissionRow>>();
  for (const r of rows) {
    const forUser = bySubmission.get(r.user_id) ?? {};
    // Most recent first in query order; keep first seen per item.
    if (!forUser[r.item_id]) forUser[r.item_id] = r;
    bySubmission.set(r.user_id, forUser);
  }
  const byDraft = new Map<string, Record<string, AssignmentDraftBlob>>();
  for (const d of drafts) {
    if (!validKeys.has(d.statusKey)) continue;
    const forUser = byDraft.get(d.userId) ?? {};
    if (!forUser[d.statusKey]) forUser[d.statusKey] = d.blob;
    byDraft.set(d.userId, forUser);
  }

  const userIds = new Set<string>([...bySubmission.keys(), ...byDraft.keys()]);
  const out: LearnerRow[] = [];
  for (const userId of userIds) {
    const submissions = bySubmission.get(userId) ?? {};
    const allDrafts = byDraft.get(userId) ?? {};
    // Only surface a draft where there's no real submission for that assignment.
    const drafts: Record<string, AssignmentDraftBlob> = {};
    for (const [key, blob] of Object.entries(allDrafts)) {
      if (!submissions[key] && draftHasContent(blob)) drafts[key] = blob;
    }
    const submittedCount = assignments.filter(
      (a) => !!submissions[a.frontmatter.status_key],
    ).length;
    const draftCount = assignments.filter((a) => !!drafts[a.frontmatter.status_key]).length;
    out.push({
      userId,
      name: personLabel(profiles.get(userId), userId),
      email: profiles.get(userId)?.email ?? null,
      submissions,
      drafts,
      submittedCount,
      draftCount,
    });
  }
  out.sort(
    (a, b) =>
      b.submittedCount - a.submittedCount ||
      b.draftCount - a.draftCount ||
      a.name.localeCompare(b.name),
  );
  return out;
}

function parseFormValues(text: string | null | undefined): Record<string, string> | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed).map(([k, v]) => [k, typeof v === "string" ? v : String(v ?? "")]),
      );
    }
  } catch {
    // not json
  }
  return null;
}

// The F.A.D.S. brand-builder writes submissions as a plain-text header followed
// by KEY: value lines and a `--- FULL BRAND BRIEF (JSON) ---` block. Detect
// that shape so we can render the brief as structured cards instead of a wall
// of text.
interface BrandBriefSubmission {
  fields: Array<{ label: string; value: string }>;
  briefJson: unknown | null;
}

function parseBrandBriefSubmission(text: string | null | undefined): BrandBriefSubmission | null {
  if (!text) return null;
  if (!text.includes("FULL BRAND BRIEF (JSON)") && !text.includes("Audience & Differentiation Worksheet")) {
    return null;
  }

  const jsonMarker = text.indexOf("--- FULL BRAND BRIEF (JSON) ---");
  const headerText = jsonMarker >= 0 ? text.slice(0, jsonMarker) : text;
  const jsonText = jsonMarker >= 0 ? text.slice(jsonMarker).replace(/^.*\n/, "").trim() : "";

  const lines = headerText.split("\n").map((l) => l.trim()).filter(Boolean);
  const fields: Array<{ label: string; value: string }> = [];
  // Skip the first title line.
  const titleIdx = lines.findIndex((l) => /worksheet submission/i.test(l));
  const startIdx = titleIdx >= 0 ? titleIdx + 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Z][A-Z0-9 #&'-]+):\s*(.+)$/);
    if (!m) continue;
    const label = m[1].trim();
    const value = m[2].trim();
    if (value && value !== "(not provided)") fields.push({ label, value });
  }

  let briefJson: unknown | null = null;
  if (jsonText) {
    try {
      briefJson = JSON.parse(jsonText);
    } catch {
      briefJson = null;
    }
  }

  if (fields.length === 0 && !briefJson) return null;
  return { fields, briefJson };
}

export default function AdminAssignments() {
  const query = useQuery({
    queryKey: ["admin-first-60-assignments"],
    queryFn: fetchAll,
    staleTime: 30_000,
  });
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  const toggleHidden = async (sub: SubmissionRow) => {
    const next = !sub.hidden_from_gallery;
    setBusyId(sub.id);
    // `.select("id")`: RLS can filter the update to zero rows with error === null.
    const { data: updated, error } = await (supabase.from as any)("assignment_submissions")
      .update({ hidden_from_gallery: next })
      .eq("id", sub.id)
      .select("id");
    setBusyId(null);
    if (error || !updated?.length) {
      toast.error(`Couldn't update: ${error?.message ?? "you may not have permission"}`);
      return;
    }
    toast.success(next ? "Hidden from cohort gallery" : "Shown in cohort gallery");
    query.refetch();
  };

  const learners = useMemo(() => {
    if (!query.data) return [] as LearnerRow[];
    return rollUp(query.data.rows, query.data.drafts, query.data.profiles, query.data.assignments);
  }, [query.data]);

  const assignments = query.data?.assignments ?? [];

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return learners;
    return learners.filter(
      (l) =>
        l.name.toLowerCase().includes(q) || (l.email ?? "").toLowerCase().includes(q),
    );
  }, [learners, filter]);

  const toggle = (userId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const showLoader = useHeldLoading(query.isLoading);
  if (showLoader) {
    return (
      <div className="flex items-center justify-center py-10 animate-in fade-in fill-mode-both [animation-delay:250ms]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <PageLoadError inline title="Couldn't load submissions. Check your connection and try again." retrying={query.isFetching} onRetry={() => void query.refetch()} />
    );
  }

  if (learners.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          No assignment submissions or in-progress drafts yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="p-4 text-sm text-muted-foreground">
          One row per learner. Click a row to see each assignment they've submitted, plus any they've
          started but not submitted yet (shown as <span className="font-medium text-amber-600 dark:text-amber-400">In progress</span>).
          Counts show submitted / {assignments.length}.
        </CardContent>
      </Card>

      <Input
        type="search"
        aria-label="Filter learners by name or email"
        placeholder="Filter by name or email…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        className="w-full sm:max-w-sm"
      />

      <div className="space-y-2">
        {filtered.map((l) => {
          const isOpen = expanded.has(l.userId);
          return (
            <div key={l.userId} className="rounded-lg border bg-card">
              <button
                type="button"
                onClick={() => toggle(l.userId)}
                className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/40 transition-colors"
              >
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{l.name}</div>
                  {l.email && (
                    <div className="text-xs text-muted-foreground truncate">{l.email}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {l.draftCount > 0 && (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold uppercase tracking-wide border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    >
                      {l.draftCount} in progress
                    </Badge>
                  )}
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[10px] font-semibold uppercase tracking-wide",
                      l.submittedCount === assignments.length &&
                        "bg-green-500/15 text-green-700 dark:text-green-300 border-green-500/30",
                    )}
                  >
                    {l.submittedCount} / {assignments.length}
                  </Badge>
                </div>
              </button>

              {isOpen && (
                <div className="border-t divide-y">
                  {assignments.map((a) => {
                    const sub = l.submissions[a.frontmatter.status_key];
                    const formValues = parseFormValues(sub?.submission_text);
                    const draft = !sub ? l.drafts[a.frontmatter.status_key] : undefined;
                    const draftFields = draft?.f ?? {};
                    const draftText = (draft?.t ?? "").trim();
                    return (
                      <div key={a.slug} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Assignment {a.frontmatter.order}
                            </div>
                            <div className="text-sm font-semibold break-words">{a.frontmatter.title}</div>
                          </div>
                          {sub ? (
                            <Badge className="bg-green-500/15 text-green-700 dark:text-green-300 border-green-500/30 text-[10px] font-semibold uppercase shrink-0">
                              Submitted
                            </Badge>
                          ) : draft ? (
                            <Badge
                              variant="outline"
                              className="border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-semibold uppercase shrink-0"
                            >
                              In progress
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] font-semibold uppercase shrink-0">
                              Not yet
                            </Badge>
                          )}
                        </div>

                        {sub && (
                          <div className="text-xs text-muted-foreground">
                            Submitted {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : "—"}
                          </div>
                        )}

                        {draft && (
                          <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3">
                            <div className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                              Started but not submitted yet. Latest saved answers.
                            </div>
                            {(() => {
                              const fieldDefs =
                                a.frontmatter.form_fields?.filter((f) => f.kind !== "section") ?? [];
                              const entries = fieldDefs.length
                                ? fieldDefs
                                    .map((f) => [f.label, (draftFields[f.label] ?? "").trim()] as const)
                                    .filter(([, v]) => v.length > 0)
                                : Object.entries(draftFields)
                                    .map(([k, v]) => [k, (v ?? "").trim()] as const)
                                    .filter(([, v]) => v.length > 0);
                              return (
                                <>
                                  {entries.map(([label, value]) => (
                                    <div key={label} className="rounded-md border bg-background p-3">
                                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                        {label}
                                      </div>
                                      <div className="text-sm whitespace-pre-wrap break-words">
                                        {value}
                                      </div>
                                    </div>
                                  ))}
                                  {draftText && (
                                    <div className="rounded-md border bg-background p-3 text-sm whitespace-pre-wrap break-words">
                                      {draftText}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        )}

                        {sub?.file_name && (
                          <a
                            href={sub.file_url ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex w-full items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs hover:bg-muted/60 transition-colors sm:inline-flex sm:w-auto sm:max-w-full"
                          >
                            <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate min-w-0 flex-1">{sub.file_name}</span>
                            <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                          </a>
                        )}

                        {formValues && (
                          <div className="space-y-2">
                            {Object.entries(formValues).map(([label, value]) => {
                              if (!value) return null;
                              const kind = a.frontmatter.form_fields?.find(
                                (f) => f.label === label,
                              )?.kind;
                              // Confirmation checkboxes store "yes" — render as a
                              // tick so the admin sees "booked / approved", not raw text.
                              if (kind === "check") {
                                return (
                                  <div
                                    key={label}
                                    className="flex items-center gap-2 rounded-md border bg-background px-3 py-2"
                                  >
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600 dark:text-green-400" />
                                    <span className="text-sm font-medium">{label}</span>
                                  </div>
                                );
                              }
                              return (
                                <div
                                  key={label}
                                  className="rounded-md border bg-background p-3"
                                >
                                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                    {label}
                                  </div>
                                  <div className="text-sm whitespace-pre-wrap">{value}</div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {sub && GALLERY_KEYS.has(a.frontmatter.status_key) && (
                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busyId === sub.id}
                              onClick={() => toggleHidden(sub)}
                              className="gap-1.5"
                            >
                              {busyId === sub.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : sub.hidden_from_gallery ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                              {sub.hidden_from_gallery ? "Show in gallery" : "Hide from gallery"}
                            </Button>
                            {sub.hidden_from_gallery && (
                              <Badge variant="outline" className="text-[10px] font-semibold uppercase">
                                Hidden from cohort
                              </Badge>
                            )}
                          </div>
                        )}

                        {sub && !formValues && (() => {
                          const brandBrief = parseBrandBriefSubmission(sub.submission_text);
                          if (!brandBrief) return null;
                          return (
                            <div className="space-y-2">
                              <div className="grid gap-2 sm:grid-cols-2">
                                {brandBrief.fields.map((f) => (
                                  <div key={f.label} className="rounded-md border bg-background p-3">
                                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                                      {f.label}
                                    </div>
                                    <div className="text-sm whitespace-pre-wrap break-words">{f.value}</div>
                                  </div>
                                ))}
                              </div>
                              {brandBrief.briefJson != null && (
                                <details className="rounded-md border bg-muted/30">
                                  <summary className="cursor-pointer list-none p-3 text-xs font-medium hover:bg-muted/50 transition-colors flex items-center gap-1">
                                    <ChevronRight className="h-3 w-3 transition-transform [details[open]_&]:rotate-90" />
                                    View full brand brief JSON
                                  </summary>
                                  <pre className="px-3 pb-3 text-[11px] whitespace-pre-wrap font-mono overflow-x-auto max-h-96">
                                    {JSON.stringify(brandBrief.briefJson, null, 2)}
                                  </pre>
                                </details>
                              )}
                            </div>
                          );
                        })()}

                        {sub && !formValues && !parseBrandBriefSubmission(sub.submission_text) && sub.submission_text && (
                          <div className="rounded-md border bg-background p-3 text-sm whitespace-pre-wrap">
                            {sub.submission_text}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
