import { Palette } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  ACCENT_KEY,
  COLOR_SCHEMES,
  COVER_KEY,
  HEADLINE_KEY,
  NAME_KEY,
  PRINT_THEMES,
  THEME_KEY,
  schemeFor,
  themeFor,
} from "@/features/pre-rnf-worksheets/customize";
import type { WorksheetValues } from "@/features/pre-rnf-worksheets/worksheets";

// Personalise the worksheet + its exported PDF: name, an optional headline, the
// colour scheme, and the print theme (typography + structure) used in the PDF.
export default function CustomizePanel({
  values,
  onChange,
  readOnly = false,
  showHeadline = false,
  sections,
}: {
  values: WorksheetValues;
  onChange?: (id: string, value: string) => void;
  readOnly?: boolean;
  showHeadline?: boolean;
  /** Worksheet sections the learner can include/exclude from the export. */
  sections?: Array<{ id: string; label: string }>;
}) {
  const active = schemeFor(values);
  const activeTheme = themeFor(values);
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <Palette className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Personalise</h3>
        <span className="text-xs text-muted-foreground">(name, theme &amp; colours on your PDF)</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="worksheet-name" className="text-xs font-medium">Your name</Label>
          <Input
            id="worksheet-name"
            value={values[NAME_KEY] ?? ""}
            readOnly={readOnly}
            onChange={(e) => onChange?.(NAME_KEY, e.target.value)}
            placeholder="e.g. Jane Tan"
            className={cn("h-9 text-sm", readOnly && "bg-muted/40")}
          />
        </div>
        {showHeadline && (
          <div className="space-y-1.5">
            <Label htmlFor="worksheet-headline" className="text-xs font-medium">Headline (optional)</Label>
            <Input
              id="worksheet-headline"
              value={values[HEADLINE_KEY] ?? ""}
              readOnly={readOnly}
              onChange={(e) => onChange?.(HEADLINE_KEY, e.target.value)}
              placeholder="e.g. My First Five Years"
              className={cn("h-9 text-sm", readOnly && "bg-muted/40")}
            />
          </div>
        )}
      </div>
      <div className="mt-4 space-y-1.5">
        <Label className="text-xs font-medium">Theme</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PRINT_THEMES.map((t) => {
            const selected = t.key === activeTheme.key;
            const band = t.stepStyle === "band";
            const themeAccent =
              COLOR_SCHEMES.find((s) => s.key === t.defaultScheme)?.accent ?? active.accent;
            return (
              <button
                key={t.key}
                type="button"
                disabled={readOnly}
                onClick={() => {
                  // A theme is a full look — apply its designed palette with it
                  // (the colour scheme row below still lets them swap after).
                  onChange?.(THEME_KEY, t.key);
                  onChange?.(ACCENT_KEY, t.defaultScheme);
                }}
                title={t.blurb}
                className={cn(
                  "rounded-lg border p-2 text-left transition-colors",
                  selected ? "border-primary ring-1 ring-primary" : "hover:bg-muted/50",
                  readOnly && "cursor-default opacity-70",
                )}
                aria-pressed={selected}
              >
                {/* Mini preview: the theme's own colours, paper, and heading treatment. */}
                <div
                  className="rounded-md px-2 py-1.5 shadow-sm ring-1 ring-black/5"
                  style={{ background: t.pageTint }}
                >
                  <div
                    className="truncate text-[11px] leading-4"
                    style={{
                      fontFamily: t.headFont,
                      fontWeight: t.headWeight,
                      textTransform: t.headCase,
                      color: t.ink,
                      ...(band
                        ? { background: t.bandBg, color: "#fff", padding: "0 4px", borderRadius: "2px" }
                        : {
                            borderBottom: `2px solid ${t.stepStyle === "hairline" ? t.tableBorderColor : themeAccent}`,
                          }),
                    }}
                  >
                    <span style={{ color: themeAccent }}>01</span> Goals
                  </div>
                  <div className="mt-1 h-1 w-4/5 rounded-sm" style={{ background: themeAccent, opacity: 0.55 }} />
                  <div className="mt-0.5 h-1 w-3/5 rounded-sm" style={{ background: t.tableBorderColor }} />
                </div>
                <div className="mt-1.5 text-xs font-semibold">{t.label}</div>
                <div className="truncate text-[10px] leading-3 text-muted-foreground">{t.blurb}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 space-y-1.5">
        <Label className="text-xs font-medium">Colour scheme</Label>
        <div className="flex flex-wrap gap-2">
          {COLOR_SCHEMES.map((s) => {
            const selected = s.key === active.key;
            return (
              <button
                key={s.key}
                type="button"
                disabled={readOnly}
                onClick={() => onChange?.(ACCENT_KEY, s.key)}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  selected ? "border-foreground/40 bg-muted" : "hover:bg-muted/50",
                  readOnly && "cursor-default opacity-70",
                )}
                aria-pressed={selected}
              >
                <span
                  className="h-4 w-4 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: s.accent }}
                />
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {showHeadline && (
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 sm:min-h-8">
          <input
            type="checkbox"
            checked={values[COVER_KEY] === "yes"}
            disabled={readOnly}
            onChange={(e) => onChange?.(COVER_KEY, e.target.checked ? "yes" : "")}
            className="h-4 w-4 accent-primary"
          />
          <span className="text-xs font-medium">
            Add a cover page <span className="text-muted-foreground">(title, your name &amp; date on page 1)</span>
          </span>
        </label>
      )}

      {sections && sections.length > 0 && (
        <div className="mt-4 space-y-1.5">
          <Label className="text-xs font-medium">
            Sections in your PDF{" "}
            <span className="font-normal text-muted-foreground">(untick anything you don't want exported)</span>
          </Label>
          <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            {sections.map((s) => (
              <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-8">
                <input
                  type="checkbox"
                  checked={values[`_omit_${s.id}`] !== "yes"}
                  disabled={readOnly}
                  onChange={(e) => onChange?.(`_omit_${s.id}`, e.target.checked ? "" : "yes")}
                  className="h-4 w-4 shrink-0 accent-primary"
                />
                <span className="truncate">{s.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {sections && (
        <div className="mt-4 space-y-1.5">
          <Label className="text-xs font-medium">Export options</Label>
          <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-8">
              <input
                type="checkbox"
                checked={values._footer !== "no"}
                disabled={readOnly}
                onChange={(e) => onChange?.("_footer", e.target.checked ? "" : "no")}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              Name &amp; page numbers in the footer
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-8">
              <input
                type="checkbox"
                checked={values._cover_date !== "no"}
                disabled={readOnly}
                onChange={(e) => onChange?.("_cover_date", e.target.checked ? "" : "no")}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              Date on the cover
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-8">
              <input
                type="checkbox"
                checked={values._hide_empty === "yes"}
                disabled={readOnly}
                onChange={(e) => onChange?.("_hide_empty", e.target.checked ? "yes" : "")}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              Hide unanswered fields
            </label>
          </div>
          <div className="pt-1.5">
            <Input
              aria-label="Contact line for the cover (optional)"
              value={values._contact ?? ""}
              readOnly={readOnly}
              onChange={(e) => onChange?.("_contact", e.target.value)}
              placeholder="Contact line for the cover (optional), e.g. +65 9123 4567 · jane@aia.com.sg"
              className={cn("h-9 text-sm", readOnly && "bg-muted/40")}
            />
          </div>
        </div>
      )}
    </div>
  );
}
