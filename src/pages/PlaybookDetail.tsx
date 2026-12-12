import { useState, useMemo, useCallback, useEffect, useRef, useId } from "react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { useParams, useNavigate, Link as RouterLink } from "react-router-dom";
import { PageLayout } from "@/components/layout/PageLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, ChevronDown, Trash2, Loader2, GripVertical, Copy, Check, Plus, Sparkles, Pencil, MessageSquare, Share2, Globe, Heading1, Heading2, Heading3, X, Link, ChevronRight, Users, UserPlus, Clock, CheckCircle, XCircle, Search, ChevronsUpDown, List, ChevronUp } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";
import { usePlaybooks, usePlaybookItems } from "@/hooks/usePlaybooks";
import { usePlaybookCollaborators } from "@/hooks/usePlaybookCollaborators";
import { useScripts } from "@/hooks/useScripts";
import { useScriptsMutations } from "@/hooks/useScripts";
import { useObjections } from "@/hooks/useObjections";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { supabase } from "@/integrations/supabase/client";
import ReactMarkdown from "react-markdown";
import { MinimalRichEditor } from "@/components/MinimalRichEditor";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import { markdownSanitizeSchema } from "@/lib/markdown-sanitize";
import { markdownComponents } from "@/lib/markdown-config";
import { resolveItemContent, buildEditedCustomContent, sectionAnchor } from "@/lib/playbookItemContent";
import { AddToPlaybookDialog } from "@/components/playbooks/AddToPlaybookDialog";
import { toast } from "sonner";
import { getDisplayName } from "@/utils/userUtils";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useHeldLoading } from "@/hooks/useHeldLoading";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Group {
  section: any | null;
  children: any[];
  /** stable key for this group in DnD */
  key: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildGroups(items: any[]): Group[] {
  const groups: Group[] = [];
  let current: Group = { section: null, children: [], key: "root" };
  for (const item of items) {
    if (item.item_type === "section") {
      groups.push(current);
      current = { section: item, children: [], key: item.id };
    } else {
      current.children.push(item);
    }
  }
  groups.push(current);
  return groups;
}

/** Flatten ordered groups back to a flat ordered list */
function flattenGroups(groups: Group[]): any[] {
  return groups.flatMap(g => (g.section ? [g.section, ...g.children] : g.children));
}

// ─── Section Anchor Link ─────────────────────────────────────────────────────

function SectionAnchorLink({ anchor, shareToken }: { anchor: string; shareToken?: string | null }) {
  const [copied, setCopied] = useState(false);
  const base = shareToken
    ? `${window.location.origin}/playbooks/share/${shareToken}`
    : `${window.location.origin}${window.location.pathname}`;
  const url = `${base}#${anchor}`;
  return (
    <button
      title="Copy link to this section"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast.error("Couldn't copy: your browser blocked clipboard access");
        }
      }}
      className="opacity-0 group-hover/section:opacity-100 touch:opacity-100 focus-visible:opacity-100 transition-opacity text-muted-foreground hover:text-foreground p-0.5"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Link className="h-3.5 w-3.5" />}
    </button>
  );
}

// ─── Copy Button ─────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 gap-1 text-xs"
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast.error("Couldn't copy: your browser blocked clipboard access");
        }
      }}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

// ─── Script Card ─────────────────────────────────────────────────────────────

interface SortableScriptCardProps {
  item: any;
  index: number;
  isOwner: boolean;
  onRemove: (id: string) => void;
  onInlineSave: (item: any, versionIdx: number, content: string) => Promise<void>;
  isAuthenticated: boolean;
  /** If true render as drag overlay (no dnd hooks) */
  asOverlay?: boolean;
}

/** Bubble Enter/Space on a focusable non-button collapsible header to a click */
function headerKeyToClick(e: React.KeyboardEvent<HTMLElement>) {
  if (e.target !== e.currentTarget) return;
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    (e.currentTarget as HTMLElement).click();
  }
}

function ScriptCardBody({ item, index, isOwner, onRemove, onInlineSave, isAuthenticated, dragHandleProps }: {
  item: any; index: number; isOwner: boolean;
  onRemove: (id: string) => void;
  onInlineSave: (item: any, versionIdx: number, content: string) => Promise<void>;
  isAuthenticated: boolean;
  dragHandleProps?: any;
}) {
  const [editingVersionIdx, setEditingVersionIdx] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  const resolved = resolveItemContent(item.custom_content, item.script);

  // Don't let a refresh/close silently discard an in-progress inline edit
  useEffect(() => {
    if (editingVersionIdx === null) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editingVersionIdx]);

  const startInlineEdit = (versionIdx: number) => {
    setEditingVersionIdx(versionIdx);
    setEditContent(resolved.allVersions[versionIdx]?.content || "");
  };
  const cancelInlineEdit = () => { setEditingVersionIdx(null); setEditContent(""); };
  const saveInlineEdit = async () => {
    if (editingVersionIdx === null) return;
    setIsSaving(true);
    try {
      await onInlineSave(item, editingVersionIdx, editContent);
      // Only close on success — on failure leave the edit state intact so the
      // user can retry without retyping.
      setEditingVersionIdx(null);
      setEditContent("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <Collapsible>
        <CollapsibleTrigger asChild>
          <CardHeader
            role="button"
            tabIndex={0}
            onKeyDown={headerKeyToClick}
            className="group cursor-pointer hover:bg-muted/50 transition-colors py-3 px-3 sm:px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-t-lg"
          >
            <div className="flex items-start gap-2 sm:gap-3">
              {isOwner && dragHandleProps && (
                <button
                  {...dragHandleProps}
                  aria-label="Drag to reorder"
                  className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground hover:text-foreground p-1 -ml-1 mt-0.5"
                  onClick={e => e.stopPropagation()}
                >
                  <GripVertical className="h-4 w-4" />
                </button>
              )}
              <span className="text-xs text-muted-foreground font-mono w-5 text-center mt-0.5 shrink-0">{index + 1}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-sm font-medium leading-snug min-w-0">{item.script?.stage}</CardTitle>
                  <div className="flex items-center gap-1 shrink-0">
                    {isAuthenticated && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); startInlineEdit(resolved.display[0]?.originalIndex ?? 0); }} title="Edit script">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {isOwner && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); setShowRemoveConfirm(true); }} title="Remove">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                    <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </div>
                </div>
                <div className="flex gap-1.5 mt-1.5 flex-wrap">
                  <Badge variant="secondary" className="text-[10px]">{item.script?.category}</Badge>
                  {item.script?.target_audience && item.script.target_audience !== "general" && (
                    <Badge variant="outline" className="text-[10px]">{item.script.target_audience}</Badge>
                  )}
                  {resolved.pinnedIndex !== undefined && resolved.display[0] && (
                    <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                      {resolved.display[0].version.author || `Version ${resolved.pinnedIndex + 1}`}
                    </Badge>
                  )}
                  {resolved.hasLocalEdits && (
                    <Badge variant="outline" className="text-[10px] text-muted-foreground" title="This script was edited inside this playbook. The original script is unchanged">
                      Edited in playbook
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0 pb-4 px-3 sm:px-6">
            {(() => {
              return resolved.display.map(({ version, originalIndex }: { version: any; originalIndex: number }) => (
                <div key={originalIndex} className="mb-4 last:mb-0">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="outline" className="text-xs">{version.author || `Version ${originalIndex + 1}`}</Badge>
                    <div className="flex items-center gap-1">
                      {isAuthenticated && editingVersionIdx !== originalIndex && (
                        <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => startInlineEdit(originalIndex)}>
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                      )}
                      <CopyButton text={version.content || ""} />
                    </div>
                  </div>
                  {editingVersionIdx === originalIndex ? (
                    <div className="space-y-2">
                      <div className="border rounded-lg overflow-hidden">
                        <MinimalRichEditor value={editContent} onChange={setEditContent} onSave={saveInlineEdit} onCancel={cancelInlineEdit} autoFocus />
                      </div>
                      <div className="flex items-center gap-2 justify-end">
                        <Button variant="ghost" size="sm" onClick={cancelInlineEdit} disabled={isSaving}>Cancel</Button>
                        <Button size="sm" onClick={saveInlineEdit} disabled={isSaving}>
                          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null} Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="prose prose-sm dark:prose-invert max-w-none bg-muted/30 rounded-lg p-3 sm:p-4 overflow-x-auto">
                      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]} components={markdownComponents}>
                        {version.content || ""}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              ));
            })()}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
      <AlertDialog open={showRemoveConfirm} onOpenChange={setShowRemoveConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from playbook?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove "{item.script?.stage}" from the playbook. The original script will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => onRemove(item.id)}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function SortableScriptCard({ item, index, isOwner, onRemove, onInlineSave, isAuthenticated }: SortableScriptCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 50 : undefined, opacity: isDragging ? 0 : 1 };
  return (
    <div ref={setNodeRef} style={style}>
      <ScriptCardBody
        item={item} index={index} isOwner={isOwner} onRemove={onRemove}
        onInlineSave={onInlineSave} isAuthenticated={isAuthenticated}
        dragHandleProps={isOwner ? { ...attributes, ...listeners } : undefined}
      />
    </div>
  );
}

// ─── Objection Card ───────────────────────────────────────────────────────────

function SortableObjectionCard({ item, index, isOwner, onRemove }: { item: any; index: number; isOwner: boolean; onRemove: (id: string) => void }) {
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 50 : undefined, opacity: isDragging ? 0 : 1 };

  return (
    <div ref={setNodeRef} style={style}>
      <Card>
        <Collapsible>
          <CollapsibleTrigger asChild>
            <CardHeader
              role="button"
              tabIndex={0}
              onKeyDown={headerKeyToClick}
              className="group cursor-pointer hover:bg-muted/50 transition-colors py-3 px-3 sm:px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-t-lg"
            >
              <div className="flex items-start gap-2 sm:gap-3">
                {isOwner && (
                  <button {...attributes} {...listeners} aria-label="Drag to reorder" className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground hover:text-foreground p-1 -ml-1 mt-0.5" onClick={e => e.stopPropagation()}>
                    <GripVertical className="h-4 w-4" />
                  </button>
                )}
                <span className="text-xs text-muted-foreground font-mono w-5 text-center mt-0.5 shrink-0">{index + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-sm font-medium leading-snug flex items-center gap-1.5 min-w-0">
                      <MessageSquare className="h-3.5 w-3.5 text-primary shrink-0" />
                      {item.objection?.title}
                    </CardTitle>
                    <div className="flex items-center gap-1 shrink-0">
                      {isOwner && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); setShowRemoveConfirm(true); }} title="Remove">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                    </div>
                  </div>
                  <div className="flex gap-1.5 mt-1.5 flex-wrap">
                    <Badge variant="secondary" className="text-[10px]">Objection</Badge>
                    <Badge variant="outline" className="text-[10px]">{item.objection?.category}</Badge>
                  </div>
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0 pb-4 px-3 sm:px-6">
              {item.objection?.description && <p className="text-sm text-muted-foreground mb-3">{item.objection.description}</p>}
              <RouterLink to="/objections" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                <MessageSquare className="h-3 w-3" /> View full responses in the Objection Database
              </RouterLink>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
        <AlertDialog open={showRemoveConfirm} onOpenChange={setShowRemoveConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove from playbook?</AlertDialogTitle>
              <AlertDialogDescription>This will remove the objection "{item.objection?.title}" from the playbook.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => onRemove(item.id)}>Remove</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Card>
    </div>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────

const LEVEL_CONFIG = {
  1: { icon: Heading1, textClass: "text-base font-bold", borderClass: "border-primary/40", bg: "bg-primary/5" },
  2: { icon: Heading2, textClass: "text-sm font-semibold", borderClass: "border-muted-foreground/25", bg: "bg-muted/40" },
  3: { icon: Heading3, textClass: "text-sm font-medium text-muted-foreground", borderClass: "border-muted-foreground/15", bg: "bg-muted/20" },
};

function SectionHeader({
  item, isOwner, onRemove, onRename, shareToken,
  collapsed, onToggleCollapse, childCount,
  dragHandleProps, isDragging, autoEdit, onAutoEditDone,
}: {
  item: any; isOwner: boolean; onRemove: (id: string) => void;
  onRename: (id: string, label: string, level?: number) => void;
  shareToken?: string | null; collapsed: boolean; onToggleCollapse: () => void; childCount: number;
  dragHandleProps?: any; isDragging?: boolean;
  /** Just created by "Add Section" — open the rename field and scroll to it. */
  autoEdit?: boolean;
  onAutoEditDone?: () => void;
}) {
  const [editing, setEditing] = useState(!!autoEdit);
  const [draft, setDraft] = useState(item.custom_content?.label || "Section");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  // Consumed once: the placeholder ("New Stage") is selected on focus so the
  // owner can type straight over it, and only for the freshly created heading
  // — a later rename via the pencil should place the caret, not wipe the name.
  const pendingAutoEdit = useRef(!!autoEdit);

  const level: 1 | 2 | 3 = (item.custom_content?.level as 1 | 2 | 3) || 1;
  const cfg = LEVEL_CONFIG[level];
  const LevelIcon = cfg.icon;
  const anchor = sectionAnchor(item.custom_content?.label, item.id);

  // Stay in sync with the flag rather than only reading it once at mount: this
  // row can remount while the list settles after the insert, and an initial
  // useState(autoEdit) silently lost the rename field when it did (reproduced
  // 2 times in 3). The flag is cleared by the parent only once the rename is
  // committed or cancelled, so a remount re-opens the field instead.
  useEffect(() => {
    if (autoEdit) setEditing(true);
  }, [autoEdit]);

  const scrolledForRef = useRef<string | null>(null);
  useEffect(() => {
    if (!autoEdit || scrolledForRef.current === item.id) return;
    scrolledForRef.current = item.id;
    document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [autoEdit, anchor, item.id]);

  const finishAutoEdit = () => { if (autoEdit) onAutoEditDone?.(); };
  const commit = () => { const trimmed = draft.trim() || "Section"; onRename(item.id, trimmed, level); setEditing(false); finishAutoEdit(); };
  const changeLevel = (newLevel: number) => onRename(item.id, item.custom_content?.label || "Section", newLevel);

  return (
    <div
      id={anchor}
      className={`scroll-mt-6 rounded-lg border ${cfg.borderClass} ${cfg.bg} ${isDragging ? "ring-2 ring-primary/30 shadow-lg" : ""} group/section`}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        {isOwner && dragHandleProps && (
          <button {...dragHandleProps} className="cursor-grab active:cursor-grabbing touch-none text-muted-foreground hover:text-foreground p-1 shrink-0" onClick={e => e.stopPropagation()}>
            <GripVertical className="h-4 w-4" />
          </button>
        )}
        <button onClick={onToggleCollapse} className="text-muted-foreground hover:text-foreground transition-colors shrink-0" title={collapsed ? "Expand" : "Collapse"}>
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${collapsed ? "-rotate-90" : ""}`} />
        </button>
        {isOwner ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button title="Change heading level" className="text-primary hover:text-primary/70 transition-colors shrink-0"><LevelIcon className="h-4 w-4" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-36">
              <DropdownMenuItem onClick={() => changeLevel(1)} className="gap-2"><Heading1 className="h-4 w-4" /> H1: Stage</DropdownMenuItem>
              <DropdownMenuItem onClick={() => changeLevel(2)} className="gap-2"><Heading2 className="h-4 w-4" /> H2: Group</DropdownMenuItem>
              <DropdownMenuItem onClick={() => changeLevel(3)} className="gap-2"><Heading3 className="h-4 w-4" /> H3: Sub-group</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <LevelIcon className="h-4 w-4 text-primary shrink-0" />
        )}
        {editing ? (
          <Input autoFocus value={draft} onChange={e => setDraft(e.target.value)}
            onFocus={e => { if (pendingAutoEdit.current) { e.currentTarget.select(); pendingAutoEdit.current = false; } }}
            onBlur={commit} onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(item.custom_content?.label || "Section"); setEditing(false); finishAutoEdit(); } }}
            className={`h-7 border-0 border-b border-primary rounded-none px-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 flex-1 ${cfg.textClass}`} />
        ) : (
          <span className={`${cfg.textClass} flex-1 leading-none truncate ${isOwner ? "cursor-pointer hover:text-primary transition-colors" : ""}`} onClick={() => isOwner && setEditing(true)}>
            {item.custom_content?.label || "Section"}
          </span>
        )}
        {childCount > 0 && collapsed && (
          <span className="text-xs text-muted-foreground bg-background/70 border rounded-full px-2 py-0.5 font-mono shrink-0">{childCount}</span>
        )}
        <div className="opacity-0 group-hover/section:opacity-100 touch:opacity-100 group-focus-within/section:opacity-100 transition-opacity flex items-center gap-1 shrink-0 ml-1">
          <SectionAnchorLink anchor={anchor} shareToken={shareToken} />
          {isOwner && (
            <>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setEditing(true)} title="Rename"><Pencil className="h-3 w-3" /></Button>
              <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setShowDeleteConfirm(true)} title="Delete section"><X className="h-3 w-3" /></Button>
            </>
          )}
        </div>
      </div>
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this section header?</AlertDialogTitle>
            <AlertDialogDescription>
              "{item.custom_content?.label || "Section"}" will be removed. The scripts under it are kept. They'll merge into the section above.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => onRemove(item.id)}>Delete Section</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Sortable Group (section + its children as one DnD unit) ─────────────────

function SortableGroup({
  group, isOwner, onRemove, onRename, shareToken, collapsed, onToggleCollapse,
  onInlineSave, isAuthenticated, globalStartIndex, autoEditSectionId, onAutoEditDone,
}: {
  group: Group; isOwner: boolean; onRemove: (id: string) => void;
  onRename: (id: string, label: string, level?: number) => void;
  shareToken?: string | null; collapsed: boolean; onToggleCollapse: () => void;
  onInlineSave: (item: any, versionIdx: number, content: string) => Promise<void>;
  isAuthenticated: boolean; globalStartIndex: number;
  autoEditSectionId?: string | null; onAutoEditDone?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: group.key });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 100 : undefined, opacity: isDragging ? 0.85 : 1 };

  return (
    <div ref={setNodeRef} style={style} className="space-y-2">
      {group.section && (
        <SectionHeader
          item={group.section} isOwner={isOwner} onRemove={onRemove} onRename={onRename}
          shareToken={shareToken} collapsed={collapsed} onToggleCollapse={onToggleCollapse}
          childCount={group.children.length} dragHandleProps={isOwner ? { ...attributes, ...listeners } : undefined}
          isDragging={isDragging}
          autoEdit={!!autoEditSectionId && group.section.id === autoEditSectionId}
          onAutoEditDone={onAutoEditDone}
        />
      )}
      {!collapsed && (
        <SortableContext items={group.children.map(c => c.id)} strategy={verticalListSortingStrategy}>
          <div className={`space-y-2 ${group.section ? "pl-3 border-l-2 border-muted ml-2" : ""}`}>
            {group.children.map((item, i) => {
              const idx = globalStartIndex + i;
              if (item.item_type === "objection" && item.objection) {
                return <SortableObjectionCard key={item.id} item={item} index={idx} isOwner={isOwner} onRemove={onRemove} />;
              }
              return <SortableScriptCard key={item.id} item={item} index={idx} isOwner={isOwner} onRemove={onRemove} onInlineSave={onInlineSave} isAuthenticated={isAuthenticated} />;
            })}
            {/* Drop target hint when group is empty */}
            {group.children.length === 0 && group.section && isOwner && (
              <div className="rounded border border-dashed border-muted-foreground/30 py-3 px-4 text-xs text-muted-foreground text-center">
                Drop scripts here
              </div>
            )}
          </div>
        </SortableContext>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PlaybookDetail() {
  const { playbookId } = useParams();
  const navigate = useNavigate();
  const { user } = useSimplifiedAuth();
  const queryClient = useQueryClient();
  const { playbooks, togglePublic, isLoading: playbooksLoading } = usePlaybooks();
  const { items, isLoading, addItem, removeItem, reorderItems } = usePlaybookItems(playbookId || null);
  const { scripts, loading: scriptsLoading, refetch } = useScripts();
  const { updateScript } = useScriptsMutations();
  const { entries: objections, loading: objectionsLoading } = useObjections();

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [justAddedSectionId, setJustAddedSectionId] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<{ script_id: string; reason: string; suggested_position: string }[] | null>(null);
  const [aiSummary, setAiSummary] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [collaboratorSearch, setCollaboratorSearch] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchSeq = useRef(0); // only the newest keystroke's answer may land
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [tocOpen, setTocOpen] = useState(false);

  // Active drag item id for overlay
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);

  const playbook = playbooks.find(p => p.id === playbookId);
  const { isMasterAdmin, hasRole } = usePermissions();
  const isActualOwner = user?.id === playbook?.created_by || isMasterAdmin() || hasRole("admin");

  const { collaborators, editRequests, myRequest, isCollaborator, addCollaborator, removeCollaborator, requestEditAccess, approveRequest, rejectRequest } = usePlaybookCollaborators(playbookId);
  const isOwner = isActualOwner || isCollaborator;
  const pendingRequests = editRequests.filter(r => r.status === "pending");

  const itemsWithData = useMemo(() => {
    return items.map(item => ({
      ...item,
      script: item.item_type === "script" ? scripts.find(s => s.id === item.script_id) : undefined,
      objection: item.item_type === "objection" ? objections.find(o => o.id === item.objection_id) : undefined,
    })).filter(item => item.item_type === "section" || item.script || item.objection);
  }, [items, scripts, objections]);

  // Build groups for rendering
  const groups = useMemo(() => buildGroups(itemsWithData), [itemsWithData]);
  // Group IDs for the outer SortableContext (only sections have distinct group keys; "root" group is not draggable as a group)
  const groupIds = useMemo(() => groups.filter(g => g.section).map(g => g.key), [groups]);

  const handleAddSection = async (level: 1 | 2 | 3 = 1) => {
    if (!playbookId) return;
    const labels = { 1: "New Stage", 2: "New Group", 3: "New Sub-group" };

    // The FIRST section of a playbook that already has scripts goes to the TOP,
    // because a heading appended below every existing item heads nothing and
    // leaves the owner dragging each script up into it one at a time. Every
    // later section appends, which is what "add" normally means.
    const hasSections = items.some(i => i.item_type === "section");
    const sortOrder =
      items.length === 0
        ? 0
        : hasSections
          ? Math.max(...items.map(i => i.sort_order)) + 1
          : Math.min(...items.map(i => i.sort_order)) - 1;

    const { data, error } = await supabase
      .from("script_playbook_items")
      .insert({ playbook_id: playbookId, item_type: "section", sort_order: sortOrder, custom_content: { label: labels[level], level } } as any)
      .select("id")
      .single();
    if (error || !data) { toast.error("Failed to add section"); return; }
    // Opens the new heading straight into its rename field with the placeholder
    // selected, and scrolls it into view, so it never has to be hunted for.
    setJustAddedSectionId((data as { id: string }).id);
    queryClient.invalidateQueries({ queryKey: ["playbook-items", playbookId] });
  };

  const handleRenameSection = async (itemId: string, label: string, level?: number) => {
    const existing = items.find(i => i.id === itemId);
    const existingLevel = (existing?.custom_content as any)?.level || 1;
    const { data: renamed, error } = await supabase.from("script_playbook_items").update({ custom_content: { label, level: level ?? existingLevel } } as any).eq("id", itemId).select("id");
    if (error || !renamed?.length) { toast.error("Failed to update section"); return; }
    queryClient.invalidateQueries({ queryKey: ["playbook-items", playbookId] });
  };

  const handleUserSearch = async (query: string) => {
    setCollaboratorSearch(query);
    const seq = ++searchSeq.current;
    // Strip characters that break PostgREST .or() filter syntax
    const sanitized = query.replace(/[,()\\]/g, " ").trim();
    if (sanitized.length < 2) { setSearchResults([]); setIsSearching(false); return; }
    setIsSearching(true);
    try {
      const { data, error } = await supabase.from("profiles").select("user_id, display_name, first_name, last_name, email")
        .or(`display_name.ilike.%${sanitized}%,email.ilike.%${sanitized}%,first_name.ilike.%${sanitized}%,last_name.ilike.%${sanitized}%`).limit(6);
      if (seq !== searchSeq.current) return;
      if (error) { setSearchResults([]); return; }
      const existingIds = new Set([playbook?.created_by, ...collaborators.map(c => c.user_id)]);
      setSearchResults((data || []).filter(p => !existingIds.has(p.user_id)));
    } catch {
      if (seq === searchSeq.current) setSearchResults([]);
    } finally { if (seq === searchSeq.current) setIsSearching(false); }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  /** Persist the new order to Supabase */
  const persistOrder = useCallback((newGroups: Group[]) => {
    const flat = flattenGroups(newGroups);
    const updates = flat.map((item, i) => ({ id: item.id, sort_order: i }));
    reorderItems.mutate(updates);
  }, [reorderItems]);

  const handleDragStart = ({ active }: { active: { id: UniqueIdentifier } }) => {
    setActiveId(active.id);
  };

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeIdStr = String(active.id);
    const overIdStr = String(over.id);

    // Case 1: Dragging a group (section) — reorder groups
    const activeGroupIdx = groups.findIndex(g => g.key === activeIdStr);
    const overGroupIdx = groups.findIndex(g => g.key === overIdStr);
    if (activeGroupIdx !== -1 && overGroupIdx !== -1) {
      const newGroups = arrayMove(groups, activeGroupIdx, overGroupIdx);
      persistOrder(newGroups);
      return;
    }

    // Case 2: Dragging an item — find source and target group
    const findItemGroup = (id: string) => groups.findIndex(g => g.children.some(c => c.id === id));
    const srcGroupIdx = findItemGroup(activeIdStr);
    if (srcGroupIdx === -1) return;

    const dstGroupIdx = findItemGroup(overIdStr);

    if (dstGroupIdx !== -1 && srcGroupIdx === dstGroupIdx) {
      // Reorder within same group
      const group = groups[srcGroupIdx];
      const oldIdx = group.children.findIndex(c => c.id === activeIdStr);
      const newIdx = group.children.findIndex(c => c.id === overIdStr);
      const newChildren = arrayMove(group.children, oldIdx, newIdx);
      const newGroups = groups.map((g, i) => i === srcGroupIdx ? { ...g, children: newChildren } : g);
      persistOrder(newGroups);
    } else if (dstGroupIdx !== -1) {
      // Move item to a different group
      const srcGroup = groups[srcGroupIdx];
      const dstGroup = groups[dstGroupIdx];
      const item = srcGroup.children.find(c => c.id === activeIdStr)!;
      const overIdx = dstGroup.children.findIndex(c => c.id === overIdStr);
      const newSrcChildren = srcGroup.children.filter(c => c.id !== activeIdStr);
      const newDstChildren = [...dstGroup.children];
      newDstChildren.splice(overIdx >= 0 ? overIdx : newDstChildren.length, 0, item);
      const newGroups = groups.map((g, i) => {
        if (i === srcGroupIdx) return { ...g, children: newSrcChildren };
        if (i === dstGroupIdx) return { ...g, children: newDstChildren };
        return g;
      });
      persistOrder(newGroups);
    } else {
      // Dropped over a section header → move item to start of that group
      const tgtGroupIdx = groups.findIndex(g => g.key === overIdStr);
      if (tgtGroupIdx === -1) return;
      const srcGroup = groups[srcGroupIdx];
      const item = srcGroup.children.find(c => c.id === activeIdStr)!;
      const newSrcChildren = srcGroup.children.filter(c => c.id !== activeIdStr);
      const tgtGroup = groups[tgtGroupIdx];
      const newTgtChildren = [item, ...tgtGroup.children];
      const newGroups = groups.map((g, i) => {
        if (i === srcGroupIdx) return { ...g, children: newSrcChildren };
        if (i === tgtGroupIdx) return { ...g, children: newTgtChildren };
        return g;
      });
      persistOrder(newGroups);
    }
  }, [groups, persistOrder]);

  const handleInlineSave = useCallback(async (item: any, versionIdx: number, content: string) => {
    const resolved = resolveItemContent(item.custom_content, item.script);

    // If this item already carries playbook-local edits, keep the edit local —
    // that's what's displayed, so that's what the user is editing.
    if (resolved.hasLocalEdits) {
      const updated = buildEditedCustomContent(item.custom_content, item.script, versionIdx, content);
      // `.select("id")`: RLS can filter the update to zero rows with error === null.
      const { data: saved, error } = await supabase.from("script_playbook_items").update({ custom_content: updated } as any).eq("id", item.id).select("id");
      if (error || !saved?.length) { toast.error("Failed to save edit"); throw error ?? new Error("Edit was not saved"); }
      toast.success("Edit saved to this playbook");
      queryClient.invalidateQueries({ queryKey: ["playbook-items", playbookId] });
      return;
    }

    // Otherwise edit the original shared script (with version history).
    const scriptId = item.script_id;
    const currentScript = scripts.find(s => s.id === scriptId);
    if (!currentScript) { toast.error("Script not found"); return; }
    const versions = currentScript.versions.map((v: any, i: number) => i === versionIdx ? { ...v, content } : v);
    if (user) {
      try {
        await supabase.from("script_version_history" as any).insert({
          script_id: scriptId, versions: JSON.parse(JSON.stringify(currentScript.versions)),
          edited_by: user.id, editor_name: user.user_metadata?.display_name || user.email?.split("@")[0] || "Unknown",
        } as any);
      } catch (e) { console.error("Failed to save version history:", e); }
    }
    await updateScript(scriptId, { versions });
    refetch();
  }, [updateScript, refetch, scripts, user, queryClient, playbookId]);

  const handleAISuggest = async () => {
    if (scriptsLoading) { toast.info("Scripts are still loading. Try again in a moment"); return; }
    const usedIds = new Set(items.map(i => i.script_id));
    const available = scripts.filter(s => !usedIds.has(s.id));
    if (available.length === 0) { toast.info("All scripts are already in this playbook"); return; }
    setIsAiLoading(true); setAiSuggestions(null); setAiSummary("");
    try {
      const existingScripts = itemsWithData.filter(i => i.script).map(i => ({ stage: i.script?.stage, category: i.script?.category, target_audience: i.script?.target_audience }));
      const availableScripts = available.map(s => ({ id: s.id, stage: s.stage, category: s.category, target_audience: s.target_audience, tags: s.tags }));
      const { data, error } = await supabase.functions.invoke("suggest-playbook-scripts", { body: { playbookTitle: playbook?.title, playbookDescription: playbook?.description, existingScripts, availableScripts } });
      if (error) throw error;
      if (data?.error) { toast.error(data.error); return; }
      setAiSuggestions(data.suggestions || []);
      setAiSummary(data.summary || "");
    } catch (err: any) {
      toast.error(err.message || "Failed to get AI suggestions");
    } finally { setIsAiLoading(false); }
  };

  // Find overlay item for drag overlay
  const activeItem = useMemo(() => {
    if (!activeId) return null;
    return itemsWithData.find(i => i.id === String(activeId)) || null;
  }, [activeId, itemsWithData]);

  // Compute global start indexes for item numbering (must be before early return)
  const globalIndexMap = useMemo(() => {
    const map: Record<string, number> = {};
    let counter = 0;
    for (const g of groups) {
      for (const c of g.children) { map[c.id] = counter++; }
    }
    return map;
  }, [groups]);

  const showPageLoader = useHeldLoading(!playbook && playbooksLoading);
  const showListLoader = useHeldLoading(isLoading || scriptsLoading || objectionsLoading);
  if (showPageLoader) {
    return (
      <PageLayout title="Playbook" description="Loading playbook">
        <div className="flex justify-center py-20 animate-in fade-in fill-mode-both [animation-delay:250ms]"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      </PageLayout>
    );
  }

  if (!playbook && !playbooksLoading) {
    return (
      <PageLayout title="Playbook Not Found" description="The requested playbook was not found">
        <div className="px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto py-12 text-center">
          <h2 className="text-xl font-semibold mb-2">Playbook not found</h2>
          <Button variant="outline" onClick={() => navigate("/playbooks")}><ArrowLeft className="h-4 w-4 mr-2" /> Back to Playbooks</Button>
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout title={playbook?.title || "Playbook"} description={playbook?.description || "Script playbook detail"}>
      <div className="px-3 sm:px-6 lg:px-8 max-w-4xl mx-auto pb-20">
        {/* Header */}
        <div className="flex flex-col gap-3 mb-6 pt-4 sm:pt-6">
          <div className="flex items-start gap-3">
            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 mt-0.5" onClick={() => navigate("/playbooks")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold leading-snug">{playbook?.title}</h1>
              {playbook?.description && <p className="text-muted-foreground text-sm mt-1">{playbook.description}</p>}
              <p className="text-xs text-muted-foreground mt-1">
                By {playbook?.creator_name} · {(() => {
                  const n = itemsWithData.filter(i => i.item_type !== "section").length;
                  const s = itemsWithData.length - n;
                  return `${n} item${n !== 1 ? "s" : ""}${s > 0 ? ` · ${s} section${s !== 1 ? "s" : ""}` : ""}`;
                })()}
              </p>
            </div>
          </div>
          {isOwner && (
            <div className="grid grid-cols-2 sm:flex gap-2 sm:flex-wrap ml-0 sm:ml-11">
              {/* Share panel — Popover (not DropdownMenu: menu typeahead steals
                  keystrokes from the search input) */}
              {isActualOwner && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant={playbook?.is_public ? "secondary" : "outline"} size="sm" className="gap-1.5 flex-1 sm:flex-initial">
                    {playbook?.is_public ? <Globe className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                    {playbook?.is_public ? "Shared" : "Share"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-96 max-w-[95vw] p-4 max-h-[80vh] overflow-y-auto" align="end">
                  <p className="font-semibold text-sm mb-3">Share & Collaborators</p>
                  <div className="mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      <Label className="text-sm">Editors</Label>
                      {collaborators.length > 0 && <span className="text-xs text-muted-foreground">({collaborators.length})</span>}
                    </div>
                    <div className="relative mb-2">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input type="search" enterKeyHint="search" aria-label="Search people to add" placeholder="Search by name or email…" value={collaboratorSearch} onChange={e => handleUserSearch(e.target.value)} className="h-8 pl-8 text-xs" />
                    </div>
                    {searchResults.length > 0 && (
                      <div className="border rounded-md overflow-hidden mb-2">
                        {searchResults.map(p => {
                          const name = getDisplayName({ email: p.email ?? "", profile: p });
                          return (
                            <div key={p.user_id} className="flex items-center justify-between px-3 py-1.5 hover:bg-muted/50 text-xs">
                              <div className="min-w-0"><p className="font-medium truncate">{name}</p><p className="text-muted-foreground truncate">{p.email}</p></div>
                              <Button size="sm" variant="outline" className="h-6 text-xs ml-2 shrink-0" onClick={() => { addCollaborator.mutate(p.user_id); searchSeq.current++; setSearchResults([]); setCollaboratorSearch(""); }}>Add</Button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {collaborators.length > 0 && (
                      <div className="space-y-1">
                        {collaborators.map(c => (
                          <div key={c.id} className="flex items-center justify-between px-2 py-1 rounded bg-muted/40 text-xs">
                            <span className="font-medium">{c.profile?.display_name || c.profile?.email || c.user_id}</span>
                            <Button size="sm" variant="ghost" className="h-5 w-5 p-0 text-destructive hover:text-destructive" onClick={() => removeCollaborator.mutate(c.id)}><X className="h-3 w-3" /></Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Edit access requests */}
                  {pendingRequests.length > 0 && (
                    <>
                      <Separator className="mb-3" />
                      <div className="mb-3">
                        <p className="text-xs font-medium mb-2 text-muted-foreground">Edit Requests ({pendingRequests.length})</p>
                        <div className="space-y-1">
                          {pendingRequests.map(req => (
                            <div key={req.id} className="flex items-center justify-between px-2 py-1.5 rounded bg-muted/40 text-xs">
                              <div><p className="font-medium">{req.requester_name || req.requester_email || "Unknown"}</p></div>
                              <div className="flex gap-1">
                                <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-primary hover:text-primary" title="Approve" onClick={() => approveRequest.mutate(req)}><CheckCircle className="h-3.5 w-3.5" /></Button>
                                <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive hover:text-destructive" title="Reject" onClick={() => rejectRequest.mutate(req.id)}><XCircle className="h-3.5 w-3.5" /></Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <Separator className="mb-3" />
                  <div className="flex items-center justify-between mb-4">
                    <div><Label className="text-sm">Public link</Label><p className="text-xs text-muted-foreground">Anyone with the link can view</p></div>
                    <Switch checked={!!playbook?.is_public} onCheckedChange={(checked) => { if (!playbook) return; togglePublic.mutate({ id: playbook.id, isPublic: checked }); }} />
                  </div>
                  {playbook?.is_public && playbook?.share_token && (
                    <>
                      <div className="space-y-1 mb-3">
                        <Label className="text-xs text-muted-foreground">View-only link</Label>
                        <div className="flex gap-1.5">
                          <Input readOnly value={`${window.location.origin}/playbooks/share/${playbook.share_token}`} className="h-8 text-xs font-mono bg-muted border-0" />
                          <Button size="sm" variant="outline" className="h-8 px-2 shrink-0" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/playbooks/share/${playbook.share_token}`).then(() => toast.success("Link copied")).catch(() => toast.error("Couldn't copy. Your browser blocked clipboard access")); }}><Copy className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mb-3">
                        <div><Label className="text-sm">Allow editing</Label><p className="text-xs text-muted-foreground">Viewers can edit scripts in this playbook</p></div>
                        <Switch checked={!!(playbook as any).allow_public_edit} onCheckedChange={async (checked) => { const { data: saved, error } = await supabase.from("script_playbooks").update({ allow_public_edit: checked } as any).eq("id", playbook!.id).select("id"); if (error || !saved?.length) { toast.error("Couldn't change editing access"); return; } queryClient.invalidateQueries({ queryKey: ["playbooks"] }); toast.success(checked ? "Editing enabled for viewers" : "Editing disabled"); }} />
                      </div>
                      {(playbook as any).allow_public_edit && (
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Edit link</Label>
                          <div className="flex gap-1.5">
                            <Input readOnly value={`${window.location.origin}/playbooks/share/${playbook.share_token}`} className="h-8 text-xs font-mono bg-muted border-0" />
                            <Button size="sm" variant="outline" className="h-8 px-2 shrink-0" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/playbooks/share/${playbook.share_token}`).then(() => toast.success("Edit link copied")).catch(() => toast.error("Couldn't copy. Your browser blocked clipboard access")); }}><Copy className="h-3.5 w-3.5" /></Button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </PopoverContent>
              </Popover>
              )}

              <Button variant="outline" size="sm" onClick={handleAISuggest} disabled={isAiLoading} className="gap-1.5">
                {isAiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">AI Suggest</span>
                <span className="sm:hidden">AI</span>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <Heading1 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Add Section</span>
                    <span className="sm:hidden">Section</span>
                    <ChevronRight className="h-3 w-3 ml-0.5" />
                  </Button>
                </DropdownMenuTrigger>
                {/* Radix hands focus back to this trigger AFTER its close
                    animation, ~40ms after the new section's rename field has
                    mounted and taken focus. That blurred the field and
                    committed the placeholder name before the owner could type
                    (traced: input at 201ms, stolen at 241ms). */}
                <DropdownMenuContent align="end" className="w-44" onCloseAutoFocus={(e) => e.preventDefault()}>
                  <DropdownMenuItem onClick={() => handleAddSection(1)} className="gap-2"><Heading1 className="h-4 w-4" /> H1: Stage</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleAddSection(2)} className="gap-2"><Heading2 className="h-4 w-4" /> H2: Group</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleAddSection(3)} className="gap-2"><Heading3 className="h-4 w-4" /> H3: Sub-group</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button size="sm" onClick={() => setAddDialogOpen(true)} className="gap-1.5 col-span-2 sm:col-span-1">
                <Plus className="h-3.5 w-3.5" /> Add Items
              </Button>
            </div>
          )}
          {!isOwner && user && (
            <div className="mt-3 sm:mt-0 sm:ml-auto">
              {myRequest?.status === "approved" ? (
                <div className="flex items-center gap-1.5 text-xs text-primary font-medium"><CheckCircle className="h-3.5 w-3.5" /> Edit access granted</div>
              ) : myRequest?.status === "pending" ? (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium"><Clock className="h-3.5 w-3.5" /> Request pending approval</div>
              ) : myRequest?.status === "rejected" ? (
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><XCircle className="h-3.5 w-3.5" /> Request was declined</span>
                  <Button variant="outline" size="sm" className="gap-1.5 h-7 text-xs" onClick={() => requestEditAccess.mutate()} disabled={requestEditAccess.isPending}>
                    {requestEditAccess.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserPlus className="h-3 w-3" />} Request again
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => requestEditAccess.mutate()} disabled={requestEditAccess.isPending}>
                  {requestEditAccess.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />} Request Edit Access
                </Button>
              )}
            </div>
          )}
        </div>

        {/* AI Suggestions */}
        {(aiSuggestions || isAiLoading) && (
          <Card className="mb-6 border-primary/20 bg-primary/5">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> AI Suggestions</CardTitle>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setAiSuggestions(null); setAiSummary(""); }}>Dismiss</Button>
              </div>
              {aiSummary && <p className="text-xs text-muted-foreground mt-1">{aiSummary}</p>}
            </CardHeader>
            <CardContent className="pt-0">
              {isAiLoading ? (
                <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Analyzing your playbook…</div>
              ) : aiSuggestions && aiSuggestions.length > 0 ? (
                <div className="space-y-2">
                  {aiSuggestions.map((suggestion, i) => {
                    const script = scripts.find(s => s.id === suggestion.script_id);
                    if (!script) return null;
                    return (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-background">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{script.stage}</p>
                          <div className="flex gap-1.5 mt-1 flex-wrap">
                            <Badge variant="secondary" className="text-[10px]">{script.category}</Badge>
                            <Badge variant="outline" className="text-[10px]">{suggestion.suggested_position}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1.5">{suggestion.reason}</p>
                        </div>
                        <Button size="sm" variant="outline" className="shrink-0 gap-1" onClick={() => { addItem.mutate({ scriptId: suggestion.script_id, itemType: "script" }); setAiSuggestions(prev => prev?.filter(s => s.script_id !== suggestion.script_id) || null); }}>
                          <Plus className="h-3 w-3" /> Add
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : <p className="text-sm text-muted-foreground py-2">No additional scripts suggested.</p>}
            </CardContent>
          </Card>
        )}

        {/* Table of Contents + Expand/Collapse Controls */}
        {itemsWithData.length > 0 && groups.some(g => g.section) && (
          <div className="mb-4 flex flex-col sm:flex-row sm:items-start gap-3">
            {/* Table of Contents */}
            <Popover open={tocOpen} onOpenChange={setTocOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <List className="h-3.5 w-3.5" /> Table of Contents
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 p-2 max-h-[60vh] overflow-y-auto">
                <p className="text-xs font-semibold text-muted-foreground px-2 py-1 uppercase tracking-wider">Jump to section</p>
                <div className="space-y-0.5 mt-1">
                  {groups.filter(g => g.section).map(g => {
                    const label = g.section.custom_content?.label || "Section";
                    const level = (g.section.custom_content?.level as number) || 1;
                    const anchor = sectionAnchor(label, g.section.id);
                    return (
                      <button
                        key={g.key}
                        className={cn(
                          "w-full text-left px-2 py-1.5 rounded text-sm hover:bg-muted transition-colors truncate",
                          level === 2 && "pl-5 text-xs",
                          level === 3 && "pl-8 text-xs text-muted-foreground",
                        )}
                        onClick={() => {
                          // Expand section if collapsed
                          if (collapsedSections[g.section.id]) {
                            setCollapsedSections(prev => ({ ...prev, [g.section.id]: false }));
                          }
                          setTocOpen(false);
                          setTimeout(() => {
                            document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }, 50);
                        }}
                      >
                        {label}
                        {g.children.length > 0 && (
                          <span className="text-muted-foreground ml-1">({g.children.length})</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>

            {/* Expand/Collapse All */}
            <div className="flex gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 text-xs text-muted-foreground h-8"
                onClick={() => {
                  const allSectionIds = groups.filter(g => g.section).reduce((acc, g) => {
                    acc[g.section.id] = false;
                    return acc;
                  }, {} as Record<string, boolean>);
                  setCollapsedSections(allSectionIds);
                }}
              >
                <ChevronsUpDown className="h-3 w-3" /> Expand All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 text-xs text-muted-foreground h-8"
                onClick={() => {
                  const allCollapsed = groups.filter(g => g.section).reduce((acc, g) => {
                    acc[g.section.id] = true;
                    return acc;
                  }, {} as Record<string, boolean>);
                  setCollapsedSections(allCollapsed);
                }}
              >
                <ChevronUp className="h-3 w-3" /> Collapse All
              </Button>
            </div>
          </div>
        )}

        {/* Items */}
        {showListLoader ? (
          <div className="flex justify-center py-12 animate-in fade-in fill-mode-both [animation-delay:250ms]"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
        ) : itemsWithData.length === 0 ? (
          <Card className="text-center py-12 border-dashed">
            <CardContent>
              <div className="rounded-full bg-muted w-14 h-14 mx-auto flex items-center justify-center mb-4">
                <Plus className="h-7 w-7 text-muted-foreground" />
              </div>
              <p className="font-medium mb-5">This playbook is empty</p>
              {isOwner && (
                <div className="flex gap-2 justify-center flex-wrap">
                  <Button onClick={() => setAddDialogOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Add Scripts & Objections</Button>
                  <Button variant="outline" onClick={() => handleAddSection(1)} className="gap-1.5"><Heading1 className="h-4 w-4" /> Add Section Header</Button>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            {/* Outer: groups sorted */}
            <SortableContext items={groups.map(g => g.key)} strategy={verticalListSortingStrategy}>
              <div className="space-y-4">
                {groups.map(group => {
                  if (!group.section && group.children.length === 0) return null;
                  const isCollapsed = group.section ? !!collapsedSections[group.section.id] : false;

                  // Ungrouped (root) items — not draggable as a group, just inner sortable
                  if (!group.section) {
                    return (
                      <SortableContext key="root" items={group.children.map(c => c.id)} strategy={verticalListSortingStrategy}>
                        <div className="space-y-2">
                          {group.children.map((item) => {
                            const idx = globalIndexMap[item.id] ?? 0;
                            if (item.item_type === "objection" && item.objection)
                              return <SortableObjectionCard key={item.id} item={item} index={idx} isOwner={isOwner} onRemove={(id) => removeItem.mutate(id)} />;
                            return <SortableScriptCard key={item.id} item={item} index={idx} isOwner={isOwner} onRemove={(id) => removeItem.mutate(id)} onInlineSave={handleInlineSave} isAuthenticated={!!user} />;
                          })}
                        </div>
                      </SortableContext>
                    );
                  }

                  // Grouped items — the whole group is a draggable unit
                  return (
                    <SortableGroup
                      key={group.key}
                      group={group}
                      isOwner={isOwner}
                      onRemove={(id) => removeItem.mutate(id)}
                      onRename={handleRenameSection}
                      shareToken={playbook?.share_token}
                      collapsed={isCollapsed}
                      onToggleCollapse={() => setCollapsedSections(prev => ({ ...prev, [group.section.id]: !prev[group.section.id] }))}
                      onInlineSave={handleInlineSave}
                      isAuthenticated={!!user}
                      globalStartIndex={globalIndexMap[group.children[0]?.id] ?? 0}
                      autoEditSectionId={justAddedSectionId}
                      onAutoEditDone={() => setJustAddedSectionId(null)}
                    />
                  );
                })}
              </div>
            </SortableContext>

            {/* Drag overlay — shows a ghost of the dragged item */}
            <DragOverlay>
              {activeItem && (
                <div className="opacity-90 shadow-2xl rotate-1">
                  <Card className="ring-2 ring-primary/40">
                    <CardHeader className="py-3 px-3 sm:px-6">
                      <div className="flex items-center gap-2">
                        <GripVertical className="h-4 w-4 text-muted-foreground" />
                        <CardTitle className="text-sm font-medium">{activeItem.script?.stage || activeItem.objection?.title || "Item"}</CardTitle>
                      </div>
                    </CardHeader>
                  </Card>
                </div>
              )}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      <AddToPlaybookDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        scripts={scripts}
        objections={objections}
        items={items}
        onAddScript={(id, versionIndex) => addItem.mutate({ scriptId: id, itemType: "script", versionIndex })}
        onAddObjection={(id) => addItem.mutate({ objectionId: id, itemType: "objection" })}
      />
    </PageLayout>
  );
}
