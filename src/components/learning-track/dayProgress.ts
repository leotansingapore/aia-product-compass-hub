/**
 * Share of a day's steps the learner has done. Only the steps the day has count
 * (Day 60 has no quiz), opening the day is not a step (F26), and a complete day is 100%.
 */
export function dayProgressPct(d: {
  completed: boolean;
  hasReflection: boolean;
  reflectionSubmitted: boolean;
  hasQuiz: boolean;
  quizPassed: boolean;
}): number {
  if (d.completed) return 100;
  const steps: boolean[] = [];
  if (d.hasReflection) steps.push(d.reflectionSubmitted);
  if (d.hasQuiz) steps.push(d.quizPassed);
  return steps.length ? Math.round((steps.filter(Boolean).length / steps.length) * 100) : 0;
}
