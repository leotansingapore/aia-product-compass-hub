import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A progress number that rolls to its new value instead of swapping: the new
 * digits slide in from below when it rises, from above when it falls. The
 * first render stays still. Reduced motion is handled globally in index.css.
 */
export function RollingNumber({ value }: { value: number }) {
  const [prev, setPrev] = useState(value);
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  if (prev !== value) {
    setPrev(value);
    setDir(value > prev ? "up" : "down");
  }
  return (
    <span
      key={value}
      className={cn(
        "inline-block tabular-nums",
        dir && "animate-in fade-in [animation-duration:300ms]",
        dir === "up" && "slide-in-from-bottom-2",
        dir === "down" && "slide-in-from-top-2",
      )}
    >
      {value}
    </span>
  );
}
