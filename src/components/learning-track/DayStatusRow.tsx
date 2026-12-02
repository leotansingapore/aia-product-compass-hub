import { CheckCircle2, ClipboardCheck, NotebookPen, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// index.css makes every button 44px tall up to 768px, so the badge matches the chips over the same widths.
const ROW_ITEM = "[@media(max-width:768px)]:min-h-11";

function StatusChip({ icon: Icon, label, done, onClick }: { icon: LucideIcon; label: string; done: boolean; onClick: () => void }) {
  // The chip opens its tab, so it is a real button (F70).
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        ROW_ITEM,
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors hover:border-primary/50",
        done
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "border-border/60 bg-muted/40 text-muted-foreground",
      )}
    >
      {done ? <CheckCircle2 className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
      {label}
    </button>
  );
}

type Props = {
  hasReflection: boolean;
  reflectionSubmitted: boolean;
  hasQuiz: boolean;
  quizPassed: boolean;
  onOpenTab: (tab: "reflection" | "quiz") => void;
};

/** A chip for each step the day has; a chip opens its tab. The header carries no status pill (F120). */
export function DayStatusRow({ hasReflection, reflectionSubmitted, hasQuiz, quizPassed, onOpenTab }: Props) {
  if (!hasReflection && !hasQuiz) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {hasReflection && (
        <StatusChip icon={NotebookPen} label="Reflection" done={reflectionSubmitted} onClick={() => onOpenTab("reflection")} />
      )}
      {hasQuiz && <StatusChip icon={ClipboardCheck} label="Quiz" done={quizPassed} onClick={() => onOpenTab("quiz")} />}
    </div>
  );
}
