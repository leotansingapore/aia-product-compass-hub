/**
 * Share of a day's steps the learner has done. Opening the day is not a step:
 * counting it showed 50% and a ticked Read before anything was read (F26).
 */
export function dayProgressPct(hasReflection: boolean, reflectionSubmitted: boolean, quizPassed: boolean): number {
  const steps = hasReflection ? [reflectionSubmitted, quizPassed] : [quizPassed];
  return Math.round((steps.filter(Boolean).length / steps.length) * 100);
}
