import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { ChevronRight, FileText, Lock, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  getAllSheets,
  SECTION_FEATURE,
  SECTION_META,
  SECTION_ORDER,
  type CheatSheetEntry,
  type CheatSheetSection,
} from "@/features/cheat-sheets/content";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { TIER_META } from "@/lib/tiers";

function stripCheatSheetSuffix(title: string): string {
  return title
    .replace(/\s*-\s*One-Page Cheat Sheet$/i, "")
    .replace(/\s*-\s*Cheat Sheet$/i, "")
    .replace(/^Cheat Sheets - /i, "")
    .trim();
}

export function CheatSheetsList() {
  const [allSheets, setAllSheets] = useState<CheatSheetEntry[] | null>(null);
  const [params, setParams] = useUrlFilters();
  const query = params.get("q") ?? "";
  const setQuery = (v: string) => setParams({ q: v });
  const { can, lowestTierFor } = useFeatureAccess();

  useEffect(() => {
    let cancelled = false;
    getAllSheets().then((s) => {
      if (!cancelled) setAllSheets(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const grouped = useMemo(() => {
    const groups: Record<CheatSheetSection, CheatSheetEntry[]> = {
      "first-60-days": [],
      "next-60-days": [],
      "product-mastery": [],
      "core-training": [],
    };
    if (!allSheets) return groups;
    const q = query.trim().toLowerCase();
    const filter = q
      ? (s: CheatSheetEntry) =>
          stripCheatSheetSuffix(s.title).toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.tags.some((t) => t.toLowerCase().includes(q))
      : () => true;
    for (const s of allSheets) {
      if (!filter(s)) continue;
      groups[s.section].push(s);
    }
    return groups;
  }, [allSheets, query]);

  const totalCount = allSheets?.length ?? 0;
  const visibleCount = SECTION_ORDER.reduce((n, k) => n + grouped[k].length, 0);

  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-sm text-muted-foreground">
        {totalCount} one-page reference cards.
      </p>

      {/* Search pinned below the app header.
          These cards are for reaching mid-appointment ("before a call, fact-find,
          or pitch" per the blurb above), and the list runs ~7 phone screens, so
          the search has to still be there once you have scrolled into the
          sections. It sits as a DIRECT child of the tall list container: a
          sticky element only sticks while its own parent is in view, and it used
          to be nested in the short header row alongside this paragraph.
          Offsets match the app headers — 57px mobile, 48px (h-12) from md up. */}
      <div className="tuck-with-nav sticky top-[57px] md:top-12 z-20 -mx-3 md:-mx-6 px-3 md:px-6 py-2 bg-background">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            enterKeyHint="search"
            placeholder="Search cheat sheets..."
            aria-label="Search cheat sheets"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {query && (
        <p className="text-xs text-muted-foreground">
          {visibleCount} of {totalCount} cards match.
        </p>
      )}

      {!allSheets && (
        <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading cheat sheets...
        </div>
      )}

      {allSheets && (
        <div className="space-y-10">
          {SECTION_ORDER.map((section) => {
            const sheets = grouped[section];
            if (sheets.length === 0) return null;
            const meta = SECTION_META[section];
            // A locked card still links through: the sheet's route shows the lock screen with the way to upgrade.
            const feature = SECTION_FEATURE[section];
            const opensAt = feature && !can(feature) ? lowestTierFor(feature) : null;
            return (
              <section key={section}>
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b pb-2">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{meta.title}</h2>
                    <p className="text-xs text-muted-foreground sm:text-sm">{meta.tagline}</p>
                  </div>
                  {opensAt ? (
                    <Badge variant="outline" className="gap-1 text-xs">
                      <Lock className="h-3 w-3" aria-hidden />
                      Opens at {TIER_META[opensAt].label}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs tabular-nums">
                      {sheets.length} {sheets.length === 1 ? "card" : "cards"}
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {sheets.map((sheet) => (
                    <Link
                      key={`${sheet.section}/${sheet.slug}`}
                      to={`/cheat-sheets/${sheet.section}/${sheet.slug}`}
                      aria-label={opensAt ? `${stripCheatSheetSuffix(sheet.title)}, opens at ${TIER_META[opensAt].label}` : undefined}
                      className="group"
                    >
                      <Card
                        className={cn(
                          "h-full transition-all hover:border-primary/50 hover:shadow-md",
                          "border-border/60",
                          opensAt && "opacity-70",
                        )}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle className="line-clamp-2 text-sm leading-tight sm:text-base">
                              {stripCheatSheetSuffix(sheet.title)}
                            </CardTitle>
                            {opensAt ? (
                              <Lock className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" aria-hidden />
                            ) : (
                              <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                            )}
                          </div>
                          {sheet.weeklyKpi && (
                            <CardDescription className="mt-1 text-xs font-medium text-primary/80">
                              KPI: {sheet.weeklyKpi}
                            </CardDescription>
                          )}
                        </CardHeader>
                        <CardContent className="pt-0">
                          {sheet.description && (
                            <p className="line-clamp-3 text-xs text-muted-foreground">
                              {sheet.description}
                            </p>
                          )}
                          {sheet.tags.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {sheet.tags
                                .filter((t) => !["cheatsheet", section].includes(t))
                                .slice(0, 3)
                                .map((tag) => (
                                  <Badge
                                    key={tag}
                                    variant="outline"
                                    className="px-1.5 py-0 text-[10px] font-normal"
                                  >
                                    {tag}
                                  </Badge>
                                ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}

          {visibleCount === 0 && (
            <div className="rounded-lg border border-dashed bg-card p-12 text-center">
              <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No cheat sheets match "{query}".
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
