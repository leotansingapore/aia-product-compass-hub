import { useEffect, useRef } from "react";

/**
 * Calls onSeen once, when the end of the lesson scrolls into view: a day counts as
 * read when the learner reaches the end, not when they open it. Give it key={dayNumber}
 * so moving to another day arms it again.
 */
export function LessonEndSentinel({ onSeen }: { onSeen: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(onSeen);
  latest.current = onSeen;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      latest.current();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return <div ref={ref} aria-hidden className="h-px" />;
}
