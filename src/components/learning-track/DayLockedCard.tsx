import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  dayNumber: number;
  /** Track root, e.g. "/learning-track/first-14-days". */
  basePath: string;
  /** What opens a day, finishing the sentence "Each day opens when you ...". */
  rule: string;
  isUnlocked: (dayNumber: number) => boolean;
};

/** The day before may be locked too: return the latest day below this one the learner can open now. */
function latestOpenDayBefore(dayNumber: number, isUnlocked: (d: number) => boolean): number {
  let d = dayNumber - 1;
  while (d > 1 && !isUnlocked(d)) d--;
  return d;
}

export function DayLockedCard({ dayNumber, basePath, rule, isUnlocked }: Props) {
  const openDay = latestOpenDayBefore(dayNumber, isUnlocked);
  return (
    <Card className="mx-auto max-w-xl">
      <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <Lock className="h-8 w-8 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Day {dayNumber} opens after Day {dayNumber - 1}</h2>
        <p className="text-sm text-muted-foreground">
          Each day opens when you {rule}.
          {openDay < dayNumber - 1 && ` You're on Day ${openDay}.`}
        </p>
        <Button asChild>
          <Link to={`${basePath}/day/${openDay}`}>Go to Day {openDay}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
