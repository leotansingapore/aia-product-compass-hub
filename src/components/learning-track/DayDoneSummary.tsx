import { useEffect, useRef } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  dayNumber: number;
  points: number;
  /** The next day, open now. Days open on completing the one before, never by date, so "come back tomorrow" never applies. */
  nextDay: number | null;
  onOpenNext: () => void;
};

/** Shown right after Mark complete (F126): what the day earned and what comes next. */
export function DayDoneSummary({ dayNumber, points, nextDay, onOpenNext }: Props) {
  const nextLine = nextDay ? `Day ${nextDay} is ready.` : "That was the last day.";
  const cardRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  // The Mark complete button this replaces is gone, so focus moves here and scrolls it into view.
  useEffect(() => {
    (startRef.current ?? cardRef.current)?.focus();
  }, []);
  return (
    <Card ref={cardRef} tabIndex={-1} role="status" className="border-emerald-500/40 bg-emerald-500/5 shadow-card outline-none">
      <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="font-semibold text-foreground">Day {dayNumber} done</p>
            <p className="text-sm text-muted-foreground">
              You earned {points} points. {nextLine}
            </p>
          </div>
        </div>
        {nextDay && (
          <Button ref={startRef} onClick={onOpenNext} className="min-h-11 gap-2 bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95">
            Start Day {nextDay}
            <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
