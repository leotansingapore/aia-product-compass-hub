import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import {
  ChevronDown,
  ChevronRight,
  BookMarked,
  ExternalLink,
  Copy,
  Check,
  AlertTriangle,
  MessageSquare,
  Eye,
  EyeOff,
  Shuffle,
  Sparkles,
  Video,
  CheckCircle2,
  Circle,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { CURATED_OBJECTIONS, FRAMEWORK_NAMES, type CuratedObjection } from "@/data/curatedObjections";
import { useToast } from "@/hooks/use-toast";
import { RollingNumber } from "@/components/RollingNumber";

const MASTERY_KEY = "objections_mastered_v1";

const FAMILY_LABELS: Record<CuratedObjection["family"], string> = {
  "push-away": "Push-away / reflex",
  "have-policies": "Already have policies",
  "have-advisor": "Already have an advisor",
  "format": "Format / channel",
  "cost-of-delay": "Cost of delay / time",
  "product": "Product-specific (post-pitch)",
  "format-recruitment": "Recruitment-specific",
};

// A family with no objections at all gets no chip; one with no search match stays, dimmed.
const FAMILIES_WITH_OBJECTIONS = new Set<string>(CURATED_OBJECTIONS.map((o) => o.family));

const FRAMEWORK_BADGE_STYLES: Record<CuratedObjection["framework"], string> = {
  A: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-300/50",
  B: "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 border-rose-300/50",
  C: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-300/50",
  "skip-q": "bg-slate-100 text-slate-700 dark:bg-slate-800/50 dark:text-slate-300 border-slate-300/50",
};

function loadMastered(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(MASTERY_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed);
  } catch {
    // ignore
  }
  return new Set();
}

function saveMastered(set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(MASTERY_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

interface ObjectionCardProps {
  obj: CuratedObjection;
  isMastered: boolean;
  onToggleMastered: () => void;
  /**
   * Random Drill picked this card: open it, hide the script, scroll to it.
   *
   * This is the drill COUNTER, not a boolean, and that matters. As a boolean it
   * stayed `true` across repeat picks, so the effect never re-fired and drilling
   * the same objection twice did nothing — it just sat there still revealed from
   * last time, while the toast claimed a new drill had started. Repeats are most
   * likely exactly when they hurt: near the end of a mastery run, when the
   * unmastered pool is down to a handful.
   */
  drillSummon?: number;
  /**
   * The search matched only this card. Open it with the script SHOWING — this
   * consultant is mid-conversation and asked for words, not a quiz. Drill mode
   * would put a "Reveal answer" tap between them and the answer.
   */
  searchSummon?: boolean;
}

function ObjectionCard({ obj, isMastered, onToggleMastered, drillSummon, searchSummon }: ObjectionCardProps) {
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [drillMode, setDrillMode] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  // Force-open when summoned by Random Drill (and scroll into view)
  useEffect(() => {
    if (drillSummon && drillSummon > 0) {
      setOpen(true);
      setDrillMode(true);
      setRevealed(false);
      if (cardRef.current) {
        cardRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [drillSummon]);

  // Sole search hit: open straight to the script. No scroll — it is already the
  // only card in the list — and explicitly no drill mode.
  useEffect(() => {
    if (searchSummon) {
      setOpen(true);
      setDrillMode(false);
    }
  }, [searchSummon]);

  const handleCopy = async (content: string, id: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API rejects on non-secure contexts (HTTP) or when the user
      // denies the permission prompt — surface that instead of silently
      // showing a fake "copied!" state.
      toast({ title: "Couldn't copy", description: "Your browser blocked clipboard access.", variant: "destructive" });
    }
  };

  const handlePracticeInRoleplay = () => {
    // Copy the prospect line (the title is the prospect's actual words) so the
    // FC can paste it into the Tavus chat as the opener line if needed.
    void navigator.clipboard.writeText(`"${obj.title}"`).catch(() => {});
    toast({
      title: "Prospect line copied",
      description: `Use any roleplay scenario, drop "${obj.title}" as their opener and respond using ${FRAMEWORK_NAMES[obj.framework].split(/: | — /)[0]}.`,
    });
    navigate("/roleplay");
  };

  const showScripts = !drillMode || revealed;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card
        ref={cardRef}
        className={`transition-all hover:border-primary/40 ${isMastered ? "border-emerald-500/50 bg-emerald-500/[0.02]" : ""}`}
      >
        <div className="flex items-stretch">
          {/* Mastery toggle column - separate clickable area outside the trigger */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMastered();
            }}
            className={`shrink-0 flex items-center justify-center px-3 sm:px-4 hover:bg-muted/40 transition-colors border-r border-border/40 ${
              isMastered ? "text-emerald-500" : "text-muted-foreground/60 hover:text-emerald-500"
            }`}
            aria-label={isMastered ? "Mark as not mastered" : "Mark as mastered"}
            title={isMastered ? "Mastered. Click to unmark" : "Click when you've nailed this one"}
          >
            {isMastered ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <Circle className="h-5 w-5" />
            )}
          </button>

          <div className="flex-1 min-w-0">
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors py-3 sm:py-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground leading-tight">
                        "{obj.title}"
                      </h4>
                      <Badge variant="outline" className={`text-[10px] uppercase tracking-wider ${FRAMEWORK_BADGE_STYLES[obj.framework]}`}>
                        {obj.framework === "skip-q" ? "Skip-Q" : `Framework ${obj.framework}`}
                      </Badge>
                      {isMastered && (
                        <Badge className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/20">
                          Mastered
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      <span className="font-medium text-foreground/70">{FAMILY_LABELS[obj.family]} ·</span> {obj.trigger}
                    </p>
                  </div>
                  {open ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-1.5" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1.5" />
                  )}
                </div>
              </CardHeader>
            </CollapsibleTrigger>
          </div>
        </div>

        <CollapsibleContent>
          <CardContent className="pt-0 space-y-4">
            {/* Drill mode controls */}
            <div className="flex flex-wrap items-center gap-2 -mt-2">
              <Button
                variant={drillMode ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setDrillMode((d) => !d);
                  setRevealed(false);
                }}
                className="h-8 gap-1.5 text-xs"
              >
                {drillMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {drillMode ? "Drill mode ON" : "Drill mode"}
              </Button>
              {drillMode && !revealed && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRevealed(true)}
                  className="h-8 gap-1.5 text-xs animate-in fade-in"
                >
                  Reveal answer
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handlePracticeInRoleplay}
                className="h-8 gap-1.5 text-xs ml-auto"
              >
                <Video className="h-3.5 w-3.5" />
                Practice in roleplay
              </Button>
            </div>

            {drillMode && !revealed && (
              <div className="rounded-lg border-2 border-dashed border-primary/40 bg-primary/[0.02] p-4 sm:p-5 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                  Your turn: say it out loud
                </div>
                <p className="text-sm text-foreground/80">
                  Prospect just said: <span className="font-semibold italic">"{obj.title}"</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Hint: this one wants{" "}
                  <span className="font-medium text-foreground/80">
                    {FRAMEWORK_NAMES[obj.framework]}
                  </span>
                  . Take 30 seconds. Then hit Reveal.
                </p>
              </div>
            )}

            {showScripts && (
              <>
                <div className="rounded-lg bg-muted/40 border border-border/40 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground mb-1">
                    Approach: {FRAMEWORK_NAMES[obj.framework]}
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/85">{obj.approach}</p>
                </div>

                <div className="space-y-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground flex items-center gap-1.5">
                    <MessageSquare className="h-3 w-3" />
                    Scripts
                  </div>
                  {obj.scripts.map((s, i) => {
                    const id = `${obj.id}-${i}`;
                    return (
                      <div key={id} className="rounded-lg border border-border/60 bg-card p-3 sm:p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-primary uppercase tracking-wider">{s.label}</div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCopy(s.content, id)}
                            className="h-7 gap-1 text-xs shrink-0"
                          >
                            {copiedId === id ? (
                              <>
                                <Check className="h-3 w-3" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </Button>
                        </div>
                        <p className="text-sm leading-relaxed text-foreground/90 italic whitespace-pre-line">
                          {s.content}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {obj.watchOut && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 flex gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300 mb-1">
                        Watch out
                      </div>
                      <p className="text-sm leading-relaxed text-foreground/85">{obj.watchOut}</p>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-border/40 flex flex-wrap gap-2 justify-between items-center">
                  <Button asChild variant="ghost" size="sm" className="gap-1.5 h-8 text-xs">
                    <Link to={obj.source.path}>
                      <BookMarked className="h-3.5 w-3.5" />
                      Source: {obj.source.day}
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </Link>
                  </Button>
                  <Button
                    variant={isMastered ? "default" : "outline"}
                    size="sm"
                    onClick={onToggleMastered}
                    className="h-8 gap-1.5 text-xs"
                  >
                    {isMastered ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mastered
                      </>
                    ) : (
                      <>
                        <Circle className="h-3.5 w-3.5" /> Mark mastered
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

interface CuratedObjectionsLibraryProps {
  /**
   * The search box here is the page's ONE search box — it also drives the
   * Objection Scripts & FAQ section further down, which has its own corpus.
   * Two boxes 4,600px apart searching different content meant a consultant who
   * typed "not interested" up here never learned there was a full word-for-word
   * script for it six screens below.
   */
  query: string;
  onQueryChange: (q: string) => void;
  /** How many Objection Scripts & FAQ entries the same query matches. */
  otherMatchCount?: number;
  onJumpToOtherMatches?: () => void;
}

export function CuratedObjectionsLibrary({
  query,
  onQueryChange,
  otherMatchCount = 0,
  onJumpToOtherMatches,
}: CuratedObjectionsLibraryProps) {
  const [open, setOpen] = useState(true);
  const [activeFamily, setActiveFamily] = useState<string>("all");
  const [mastered, setMastered] = useState<Set<string>>(() => loadMastered());
  const [randomTargetId, setRandomTargetId] = useState<string | null>(null);
  const [randomNonce, setRandomNonce] = useState(0);
  const { toast } = useToast();

  // Persist mastery whenever it changes
  useEffect(() => {
    saveMastered(mastered);
  }, [mastered]);

  const toggleMastered = useCallback((id: string) => {
    setMastered((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Match on what the prospect actually SAID (title + trigger) first, then on
  // the response wording. A consultant reaching for this mid-conversation
  // types the objection they just heard — "not interested", "no money" —
  // not a category name.
  const queryMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CURATED_OBJECTIONS;
    return CURATED_OBJECTIONS.filter((o) =>
      [o.title, o.trigger, o.approach, ...o.scripts.map((s) => `${s.label} ${s.content}`)]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [query]);

  // Chip counts follow the search, so a chip says how many results it holds.
  const familyCounts = useMemo(() => {
    const counts: Record<string, number> = { all: queryMatches.length };
    queryMatches.forEach((o) => {
      counts[o.family] = (counts[o.family] || 0) + 1;
    });
    return counts;
  }, [queryMatches]);

  const filtered = useMemo(
    () => (activeFamily === "all" ? queryMatches : queryMatches.filter((o) => o.family === activeFamily)),
    [activeFamily, queryMatches],
  );

  // How many objections the query matches ignoring the family filter. A search
  // that finds nothing *inside* the selected family but plenty outside it is
  // the filter's fault, not the consultant's — say so instead of dead-ending.
  const matchesAcrossAllFamilies = queryMatches.length;

  // A new search from far down the list left the page at the bottom, past the
  // shorter results: bring the chips back up under the pinned search box.
  const searchBarRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = searchBarRef.current;
    const chips = chipsRef.current;
    // Empty query: Random drill clears it and scrolls to its own card.
    if (!bar || !chips || !query.trim()) return;
    const pinnedBottom = (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight;
    const chipsTop = chips.getBoundingClientRect().top;
    if (chipsTop < pinnedBottom) window.scrollBy(0, chipsTop - pinnedBottom);
  }, [query]);

  const masteredCount = mastered.size;
  const total = CURATED_OBJECTIONS.length;
  const masteredPct = Math.round((masteredCount / total) * 100);

  const handleRandomDrill = useCallback(() => {
    const unmastered = CURATED_OBJECTIONS.filter((o) => !mastered.has(o.id));
    const pool = unmastered.length > 0 ? unmastered : CURATED_OBJECTIONS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return;
    // Clear BOTH filters so the drilled card is actually on screen. The family
    // reset was already here; the search was not, so drilling while a query was
    // active announced "Prospect: <objection>" in a toast for a card the query
    // had filtered away — nothing visibly happened.
    setActiveFamily("all");
    onQueryChange("");
    setOpen(true);
    setRandomTargetId(pick.id);
    setRandomNonce((n) => n + 1);
    toast({
      title: unmastered.length > 0 ? "Drill incoming" : "All mastered, sharpening anyway",
      description: `Prospect: "${pick.title}". Drill mode is on. Say your response out loud, then Reveal.`,
    });
  }, [mastered, toast, onQueryChange]);

  const handleResetMastery = useCallback(() => {
    if (typeof window !== "undefined" && !window.confirm("Reset all mastery progress? This cannot be undone.")) {
      return;
    }
    setMastered(new Set());
  }, []);

  return (
    <section className="mb-6">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer rounded-lg hover:bg-muted/30 transition-colors px-1 py-4">
            <CardTitle className="flex items-center gap-3 text-base sm:text-lg font-serif">
              <BookMarked className="h-5 w-5 text-primary shrink-0" />
              <div className="flex-1 min-w-0">
                <span>Curriculum-anchored objection library</span>
                <p className="text-xs sm:text-sm text-muted-foreground font-sans font-normal mt-0.5">
                  {total} objection scripts
                </p>
              </div>
              {open ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
            </CardTitle>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="space-y-3 px-0 pt-0">
            {/* Mastery progress bar + random drill */}
            <div className="rounded-xl border border-border/60 bg-gradient-to-br from-primary/5 via-card to-card p-3 sm:p-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="relative h-9 w-9 shrink-0">
                  <Sparkles className="h-9 w-9 text-primary/30" />
                  <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold tabular-nums text-primary">
                    <RollingNumber value={masteredPct} />%
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold leading-tight">
                    <RollingNumber value={masteredCount} /> / {total} mastered
                  </div>
                  <div className="text-[11px] text-muted-foreground leading-tight">
                    {masteredCount === total
                      ? "All 27 nailed. Cycle through Random Drill weekly to stay sharp."
                      : "Tap the circle on each card when you've nailed it under live pressure."}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  onClick={handleRandomDrill}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Random drill
                </Button>
                {masteredCount > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleResetMastery}
                    className="h-8 gap-1.5 text-xs text-muted-foreground"
                    title="Reset mastery progress"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>

            {/* Search first: mid-conversation the consultant types the words the
                prospect just used, rather than reasoning about which family it
                belongs to.

                Pinned while the library is on screen — 27 objections is ~7 phone
                screens, so re-searching from the middle otherwise meant scrolling
                back to the top. It unpins where the library ends, which is the
                right boundary: below that is a different section. */}
            <div ref={searchBarRef} className="sticky top-[57px] md:top-12 z-20 -mx-3 sm:-mx-6 px-3 sm:px-6 py-2 bg-background">
              {/* Inner wrapper carries `relative` for the icon and clear button —
                  it can't share a class list with `sticky`. */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder='What did they say? e.g. "no money"'
                  enterKeyHint="search"
                  aria-label="Search objections by what the prospect said"
                  className="pl-10 pr-10 h-11 [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => onQueryChange("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div ref={chipsRef} className="flex flex-wrap gap-1.5 pb-1">
              <Button
                variant={activeFamily === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveFamily("all")}
                className="h-8 text-xs"
              >
                All ({familyCounts.all})
              </Button>
              {Object.entries(FAMILY_LABELS).map(([key, label]) => {
                if (!FAMILIES_WITH_OBJECTIONS.has(key)) return null;
                const count = familyCounts[key] || 0;
                return (
                  <Button
                    key={key}
                    variant={activeFamily === key ? "default" : "outline"}
                    size="sm"
                    // Kept in place while typing so the row never shifts; the active chip stays tappable.
                    disabled={count === 0 && activeFamily !== key}
                    onClick={() => setActiveFamily(key)}
                    className="h-8 text-xs"
                  >
                    {label} ({count})
                  </Button>
                );
              })}
            </div>

            {query.trim().length > 0 && otherMatchCount > 0 && (
              <button
                type="button"
                onClick={onJumpToOtherMatches}
                className="w-full flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-left hover:bg-primary/10 transition-colors"
              >
                <span className="text-xs text-foreground/85">
                  <span className="font-semibold">{otherMatchCount}</span> full word-for-word script
                  {otherMatchCount === 1 ? "" : "s"} for “{query.trim()}” in Objection Scripts &amp; FAQ
                </span>
                <ChevronDown className="h-4 w-4 text-primary shrink-0" />
              </button>
            )}

            <div className="space-y-2.5">
              {filtered.length === 0 ? (
                <div className="rounded-lg border border-dashed py-8 px-4 text-center">
                  <p className="text-sm font-medium">
                    No objection matches “{query.trim()}”
                    {activeFamily !== "all" && ` in ${FAMILY_LABELS[activeFamily as CuratedObjection["family"]]}`}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {matchesAcrossAllFamilies > 0
                      ? `${matchesAcrossAllFamilies} match${matchesAcrossAllFamilies === 1 ? "" : "es"} in the other categories.`
                      : otherMatchCount > 0
                        ? // Don't tell them the search failed while the button
                          // directly above reports N word-for-word scripts.
                          `Nothing in this library, but there ${otherMatchCount === 1 ? "is 1 full script" : `are ${otherMatchCount} full scripts`} below.`
                        : `Try the words the prospect used, or clear the search to see all ${total}.`}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      if (matchesAcrossAllFamilies > 0) {
                        setActiveFamily("all");
                      } else if (otherMatchCount > 0) {
                        // Take them to the results rather than discarding the
                        // search that found them.
                        onJumpToOtherMatches?.();
                      } else {
                        onQueryChange("");
                        setActiveFamily("all");
                      }
                    }}
                  >
                    {matchesAcrossAllFamilies > 0
                      ? "Search every category"
                      : otherMatchCount > 0
                        ? "Show me those scripts"
                        : "Show all objections"}
                  </Button>
                </div>
              ) : (
                filtered.map((obj) => (
                  <ObjectionCard
                    key={obj.id}
                    obj={obj}
                    isMastered={mastered.has(obj.id)}
                    onToggleMastered={() => toggleMastered(obj.id)}
                    // A single search hit opens itself — one less tap when the
                    // consultant has already told us exactly what they need.
                    searchSummon={query.trim().length > 0 && filtered.length === 1}
                    drillSummon={obj.id === randomTargetId ? randomNonce : 0}
                  />
                ))
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
