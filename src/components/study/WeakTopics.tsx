import { Button } from '@/components/ui/button';
import type { QuestionProgressRow } from '@/hooks/useQuestionProgress';
import { CATEGORY_LABELS, type QuestionCategory, type QuizQuestion } from '@/types/questionBank';

export type TopicStat = { category: QuestionCategory; answers: number; correct: number; percent: number };

/**
 * Accuracy per category from the learner's saved answers, weakest first. Empty until `minAnswers` answers in total.
 * Only weak topics are listed: at least 3 answers and under 80% right (the rounded figure the learner sees).
 */
export function weakTopicStats(
  bank: QuizQuestion[],
  progressByQuestion: Map<string, QuestionProgressRow>,
  minAnswers = 10,
): TopicStat[] {
  const byCategory = new Map<QuestionCategory, { answers: number; correct: number }>();
  let total = 0;
  for (const q of bank) {
    const row = q.id ? progressByQuestion.get(q.id) : undefined;
    if (!row?.total_attempts) continue;
    const stat = byCategory.get(q.category) ?? { answers: 0, correct: 0 };
    stat.answers += row.total_attempts;
    stat.correct += row.total_correct;
    byCategory.set(q.category, stat);
    total += row.total_attempts;
  }
  if (total < minAnswers) return [];
  return [...byCategory]
    .map(([category, s]) => ({ category, ...s, percent: Math.round((s.correct / s.answers) * 100) }))
    .filter((t) => t.answers >= 3 && t.percent < 80)
    .sort((a, b) => a.percent - b.percent);
}

export function WeakTopics({ stats, onDrill }: { stats: TopicStat[]; onDrill: (category: QuestionCategory) => void }) {
  if (stats.length === 0) return null;
  return (
    <section aria-labelledby="weak-topics-heading" className="rounded-lg border bg-card p-4 shadow-sm mb-4">
      <h2 id="weak-topics-heading" className="text-sm font-medium mb-1">Weak topics</h2>
      <p className="text-xs text-muted-foreground mb-3">Your answers so far, weakest first.</p>
      <ul className="divide-y">
        {stats.map((t) => (
          <li key={t.category} className="flex items-center justify-between gap-3 py-1.5">
            <div className="min-w-0">
              <p className="text-sm truncate">{CATEGORY_LABELS[t.category]}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {t.percent}% right in {t.answers} answer{t.answers === 1 ? '' : 's'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] shrink-0"
              onClick={() => onDrill(t.category)}
              aria-label={`Drill ${CATEGORY_LABELS[t.category]}`}
            >
              Drill
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
