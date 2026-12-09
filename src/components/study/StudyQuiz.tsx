import { useHideAssistantWhile } from "@/components/assistant/assistantVisibility";
import { useState, useCallback, useEffect, useMemo, useId, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, XCircle, ChevronLeft, ChevronRight, RotateCcw, Trophy, BookOpen, AlertTriangle, Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { StudyQuestion } from '@/data/proAchieverStudyBank';
import { MasteryProgressBar } from '@/components/study/MasteryProgressBar';
import { handleStorageError } from '@/lib/questionBankStore';
import { correctDisplayIndex, gradeShuffledQuiz, EXCLUDED_QUESTION_NOTE } from '@/lib/quizGrading';
import { useScrollStepIntoView } from '@/hooks/useScrollStepIntoView';

// ── Spaced repetition helpers ───────────────────────────────────────────
const WEAK_KEY = (productSlug: string) => `study_weak_${productSlug}`;

/** Load weak-question indices for a product from localStorage */
function loadWeakQuestions(productSlug: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(WEAK_KEY(productSlug));
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

/**
 * Save weak-question data — keyed by question text, value = miss count.
 * Persistence is best-effort: a QuotaExceededError (full storage, Safari
 * Private mode, storage disabled by policy) must never blank the route the
 * learner is studying on.
 */
function saveWeakQuestions(productSlug: string, data: Record<string, number>) {
  try {
    localStorage.setItem(WEAK_KEY(productSlug), JSON.stringify(data));
  } catch {
    handleStorageError();
  }
}

// ── Session persistence helpers ─────────────────────────────────────────
/**
 * A product's STUDY bank and EXAM bank are different question sets under the
 * same slug, so keying the saved session on the slug alone let one bank
 * overwrite the other's answers: a learner 18 questions into Study who tapped
 * "Practice instead" on the exam page and answered once lost all 18. The bank
 * is part of the key.
 */
export type StudyBankKey = 'study' | 'exam' | 'review';
const SESSION_KEY = (productSlug: string, bank: StudyBankKey) => `study_session_${productSlug}_${bank}`;
/** Pre-bank-scoped key. Only the study bank may adopt a session left under it. */
const LEGACY_SESSION_KEY = (productSlug: string) => `study_session_${productSlug}`;

interface PersistedSession {
  questionTexts: string[];
  selectedAnswers: (number | null)[];
  shuffleMaps: number[][];
  score: number;
  currentIdx: number;
}

/** Parse + validate one stored session blob. Anything unexpected reads as absent. */
function parseSession(raw: string | null, questions: StudyQuestion[]): PersistedSession | null {
  if (!raw) return null;
  try {
    const parsed: PersistedSession = JSON.parse(raw);
    const n = questions.length;
    if (parsed?.selectedAnswers?.length !== n || parsed?.questionTexts?.length !== n) return null;
    const textsMatch = parsed.questionTexts.every((t, i) => t === questions[i]?.question);
    if (!textsMatch) return null;
    // A stored shuffle map of the wrong length renders a truncated option list —
    // possibly without the correct answer in it. Reject rather than restore.
    if (
      !Array.isArray(parsed.shuffleMaps) ||
      parsed.shuffleMaps.length !== n ||
      !parsed.shuffleMaps.every(
        (m, i) => Array.isArray(m) && m.length === (questions[i]?.options?.length ?? -1),
      )
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function loadSession(
  productSlug: string,
  bank: StudyBankKey,
  questions: StudyQuestion[],
): PersistedSession | null {
  try {
    const current = parseSession(localStorage.getItem(SESSION_KEY(productSlug, bank)), questions);
    if (current) return current;
    // A session saved before this key change belongs to the study bank; adopt it
    // once so an in-flight session isn't thrown away by the deploy. Exam
    // practice never reads it.
    if (bank === 'study') {
      return parseSession(localStorage.getItem(LEGACY_SESSION_KEY(productSlug)), questions);
    }
  } catch { /* storage unavailable — behave as if there is no session */ }
  return null;
}

function saveSession(productSlug: string, bank: StudyBankKey, session: PersistedSession) {
  // Runs inside a render effect — an unguarded throw here unmounts the quiz.
  try {
    localStorage.setItem(SESSION_KEY(productSlug, bank), JSON.stringify(session));
  } catch {
    handleStorageError();
  }
}

function clearSession(productSlug: string, bank: StudyBankKey) {
  try {
    localStorage.removeItem(SESSION_KEY(productSlug, bank));
    if (bank === 'study') localStorage.removeItem(LEGACY_SESSION_KEY(productSlug));
  } catch { /* nothing to clear if storage is unavailable */ }
}

// ── Option shuffling ────────────────────────────────────────────────────
/** Create a shuffle map: shuffleMap[displayIdx] = originalIdx */
function createShuffleMap(optionCount: number): number[] {
  const indices = Array.from({ length: optionCount }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

// ── Component ───────────────────────────────────────────────────────────
interface StudyQuizProps {
  questions: StudyQuestion[];
  onFinish: () => void;
  /** Product slug for persistence, e.g. "pro-achiever" */
  productSlug?: string;
  /**
   * Which bank these questions came from. Part of the persistence key so the
   * exam-practice run and the study run keep separate saved sessions.
   */
  bankType?: StudyBankKey;
  /** Called whenever the user answers a question. Used to persist per-question mastery. */
  onAnswered?: (questionId: string, isCorrect: boolean) => void;
  /** If both provided, renders a mastery progress bar above the session progress bar. */
  masteryMastered?: number;
  masteryTotal?: number;
  /** Overall bank progress % (streak-based); see ProductStudyPage studyBankMastery. */
  masteryProgressPercent?: number;
}

export function StudyQuiz({
  questions,
  onFinish,
  productSlug = '',
  bankType = 'study',
  onAnswered,
  masteryMastered,
  masteryTotal,
  masteryProgressPercent,
}: StudyQuizProps) {
  // Generate shuffle maps per question (stable per session)
  const [shuffleMaps, setShuffleMaps] = useState<number[][]>(() => {
    const saved = productSlug ? loadSession(productSlug, bankType, questions) : null;
    if (saved?.shuffleMaps?.length === questions.length) return saved.shuffleMaps;
    return questions.map(q => createShuffleMap(q.options.length));
  });

  const [currentIdx, setCurrentIdx] = useState(() => {
    const saved = productSlug ? loadSession(productSlug, bankType, questions) : null;
    return saved?.currentIdx ?? 0;
  });

  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>(() => {
    const saved = productSlug ? loadSession(productSlug, bankType, questions) : null;
    if (saved?.selectedAnswers?.length === questions.length) return saved.selectedAnswers;
    return new Array(questions.length).fill(null);
  });

  const [score, setScore] = useState(() => {
    const saved = productSlug ? loadSession(productSlug, bankType, questions) : null;
    return saved?.score ?? 0;
  });

  const [showSummary, setShowSummary] = useState(false);
  // True once the set has been scored. `showSummary` alone can't gate the
  // persist effect: "Review All" turns it back off and moves currentIdx, which
  // re-ran the effect and re-wrote the session that finishing had just cleared,
  // so a completed set came back as an in-progress one on the next visit.
  // Retrying missed questions puts the session live again and clears this.
  const [finished, setFinished] = useState(false);

  // Snapshot mastery at session start to calculate newly mastered this session
  const [sessionStartMastered] = useState(() => masteryMastered ?? 0);
  const questionLabelId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const [resumed] = useState(() => !!(productSlug && loadSession(productSlug, bankType, questions)));
  useScrollStepIntoView(cardRef, showSummary ? 'summary' : currentIdx, !resumed);
  useHideAssistantWhile(!showSummary && !finished, true);

  const q = questions[currentIdx];
  const map = shuffleMaps[currentIdx];
  const selected = selectedAnswers[currentIdx];
  const hasAnswered = selected !== null;
  // Map the correct original index through the shuffle to find display position.
  // -1 means the stored correct_answer is out of range for this question's
  // options — an unanswerable question, excluded from scoring rather than
  // marked wrong for everyone.
  const correctDisplay = correctDisplayIndex(map, q.correct);
  const isQuestionBroken = correctDisplay < 0;
  const isCorrect = !isQuestionBroken && selected === correctDisplay;
  const allAnswered = selectedAnswers.every((a) => a !== null);

  // Persist session on every state change — but never while the set is on the
  // summary screen or already scored, or reviewing would resurrect it.
  useEffect(() => {
    if (!productSlug || showSummary || finished) return;
    saveSession(productSlug, bankType, {
      questionTexts: questions.map(qq => qq.question),
      selectedAnswers,
      shuffleMaps,
      score,
      currentIdx,
    });
  }, [selectedAnswers, score, currentIdx, productSlug, bankType, questions, shuffleMaps, showSummary, finished]);

  const handleSelect = useCallback((displayIdx: number) => {
    if (hasAnswered) return;
    const next = [...selectedAnswers];
    next[currentIdx] = displayIdx;
    setSelectedAnswers(next);
    const correct = displayIdx === correctDisplay;
    if (correct) setScore((s) => s + 1);
    const qId = (questions[currentIdx] as unknown as { id?: string }).id;
    if (qId && onAnswered) onAnswered(qId, correct);
  }, [currentIdx, hasAnswered, correctDisplay, selectedAnswers, onAnswered, questions]);

  const handleNext = useCallback(() => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else if (allAnswered) {
      setShowSummary(true);
      setFinished(true);
      // Update spaced repetition data
      if (productSlug) {
        const weak = loadWeakQuestions(productSlug);
        questions.forEach((qq, i) => {
          const displayCorrect = correctDisplayIndex(shuffleMaps[i], qq.correct);
          // An ungradable question isn't a weakness — don't drill it forever.
          if (displayCorrect < 0) return;
          if (selectedAnswers[i] !== displayCorrect) {
            weak[qq.question] = (weak[qq.question] || 0) + 1;
          } else if (weak[qq.question]) {
            // Decay miss count on correct answer
            weak[qq.question] = Math.max(0, weak[qq.question] - 1);
            if (weak[qq.question] === 0) delete weak[qq.question];
          }
        });
        saveWeakQuestions(productSlug, weak);
        clearSession(productSlug, bankType);
      }
    }
  }, [currentIdx, questions, allAnswered, productSlug, bankType, selectedAnswers, shuffleMaps]);

  const handlePrev = useCallback(() => {
    if (currentIdx > 0) setCurrentIdx((i) => i - 1);
  }, [currentIdx]);

  const percent = Math.round(((selectedAnswers.filter(a => a !== null).length) / questions.length) * 100);

  // Single grading pass; questions with an unusable correct_answer are excluded
  // from the denominator and never reported as missed.
  const graded = useMemo(
    () => gradeShuffledQuiz(questions, shuffleMaps, selectedAnswers),
    [questions, shuffleMaps, selectedAnswers],
  );
  const missed = graded.missed;

  useEffect(() => {
    if (graded.excluded.length === 0) return;
    console.error(
      `StudyQuiz(${productSlug || 'unscoped'}): ${graded.excluded.length} question(s) excluded from scoring: ` +
        'correct_answer is out of range for the option list. Question ids: ' +
        graded.excluded
          .map((i) => (questions[i] as unknown as { id?: string }).id ?? `#${i + 1}`)
          .join(', '),
    );
  }, [graded.excluded, questions, productSlug]);

  // Summary screen
  if (showSummary) {
    const scorePercent = graded.scorePercent;
    const categoryBreakdown = graded.categoryBreakdown;

    const gradeLabel = scorePercent === 100 ? 'Perfect!' : scorePercent >= 80 ? 'Excellent' : scorePercent >= 60 ? 'Good effort' : scorePercent >= 40 ? 'Keep practising' : 'Review needed';

    const handleRetryMissed = () => {
      // Reset answers for missed questions only so user can re-attempt them
      const newAnswers = [...selectedAnswers];
      missed.forEach(i => {
        newAnswers[i] = null;
      });
      setSelectedAnswers(newAnswers);
      setShowSummary(false);
      setFinished(false); // live again — this run should persist
      setCurrentIdx(missed[0]);
    };

    const newlyMastered = masteryMastered ? masteryMastered - sessionStartMastered : 0;

    return (
      <Card ref={cardRef} className="border-accent/20">
        <CardHeader className="text-center pb-2" role="status" aria-live="polite">
          <div className="mx-auto mb-2">
            <Trophy aria-hidden className={cn("h-10 w-10", scorePercent >= 80 ? "text-yellow-500" : "text-muted-foreground")} />
          </div>
          <CardTitle className="text-2xl">
            {graded.correct}/{graded.gradable}
          </CardTitle>
          <CardDescription className="text-base font-medium">
            {gradeLabel}: {scorePercent}%
          </CardDescription>
          {graded.excluded.length > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
              {graded.excluded.length} question{graded.excluded.length !== 1 ? 's were' : ' was'} excluded from
              scoring because of a data error.
            </p>
          )}
          {newlyMastered > 0 && (
            <div className="mt-2 px-3 py-1.5 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 rounded text-xs font-medium text-green-700 dark:text-green-400">
              🎉 You mastered {newlyMastered} new question{newlyMastered !== 1 ? 's' : ''} this session!
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Category breakdown */}
          <div className="space-y-2">
            {Object.entries(categoryBreakdown).map(([cat, { correct, total }]) => (
              <div key={cat} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-32 truncate capitalize">
                  {cat.replace(/-/g, ' ')}
                </span>
                <Progress value={(correct / total) * 100} className="h-2 flex-1" />
                <span className="text-xs font-medium tabular-nums w-12 text-right">
                  {correct}/{total}
                </span>
              </div>
            ))}
          </div>

          {/* Missed questions */}
          {missed.length > 0 && (
            <div className="rounded-md border p-3">
              <p className="text-sm font-medium mb-1 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Review these questions ({missed.length}):
              </p>
              <div className="flex flex-wrap gap-1">
                {missed.map((i) => (
                  <button
                    key={i}
                    onClick={() => { setShowSummary(false); setCurrentIdx(i); }}
                    className="text-xs rounded bg-destructive/10 text-destructive px-2 py-0.5 hover:bg-destructive/20 transition-colors"
                  >
                    Q{i + 1}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-2">
            {/* Retry Missed Only — only show if there are missed questions */}
            {missed.length > 0 && missed.length < questions.length && (
              <Button
                variant="destructive"
                onClick={handleRetryMissed}
                className="w-full gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                Retry {missed.length} Missed Question{missed.length !== 1 ? 's' : ''}
              </Button>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onFinish} className="flex-1">
                <BookOpen className="h-4 w-4 mr-1" />
                New Set
              </Button>
              <Button onClick={() => { setShowSummary(false); setCurrentIdx(0); }} className="flex-1">
                <RotateCcw className="h-4 w-4 mr-1" />
                Review All
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Determine if this question was previously answered (review mode)
  const isReviewMode = showSummary === false && allAnswered;

  return (
    <Card ref={cardRef} className="border-accent/20 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20">
      <CardHeader className="pb-2 px-4 sm:px-6">
        <div className="flex items-center justify-between mb-1">
          <CardTitle className="text-sm flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Q{currentIdx + 1} of {questions.length}
            {isReviewMode && (
              <Badge variant="outline" className="text-[10px]">Reviewing</Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-[10px] capitalize">
              {q.category.replace(/-/g, ' ')}
            </Badge>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {score} correct
            </span>
          </div>
        </div>
        {typeof masteryMastered === 'number' && typeof masteryTotal === 'number' && masteryTotal > 0 && (
          <div className="mb-2">
            <MasteryProgressBar
              mastered={masteryMastered}
              total={masteryTotal}
              compact
              progressPercent={masteryProgressPercent}
            />
          </div>
        )}
        <Progress value={percent} className="h-1.5" />
      </CardHeader>

      <CardContent className="px-4 sm:px-6 space-y-4">
        {/* Question */}
        <p id={questionLabelId} className="text-sm sm:text-base font-medium leading-relaxed">{q.question}</p>

        {/* Options — rendered in shuffled order.
            Radiogroup semantics: correctness and selection were conveyed by
            colour and a ring only, which a screen-reader user cannot perceive. */}
        <div className="space-y-2" role="radiogroup" aria-labelledby={questionLabelId}>
          {map.map((originalIdx, displayIdx) => {
            const option = q.options[originalIdx];
            // Hover only where a pointer hovers: a tap left the option under the finger tinted, so it looked picked.
            let variant: string = 'border-border bg-background [@media(hover:hover)]:hover:bg-accent/50';
            if (hasAnswered) {
              if (displayIdx === correctDisplay) variant = 'border-green-500 bg-green-50 dark:bg-green-950/30';
              else if (displayIdx === selected) variant = 'border-red-500 bg-red-50 dark:bg-red-950/30';
              else variant = 'border-border bg-background opacity-50';
            }

            // Once answered, spell out in text what the colours convey.
            let stateLabel = '';
            if (hasAnswered) {
              if (displayIdx === correctDisplay) stateLabel = ', correct answer';
              else if (displayIdx === selected) stateLabel = ', your answer, incorrect';
            }

            return (
              <button
                key={displayIdx}
                type="button"
                role="radio"
                aria-checked={selected === displayIdx}
                aria-disabled={hasAnswered}
                onClick={() => handleSelect(displayIdx)}
                disabled={hasAnswered}
                className={cn(
                  'w-full text-left rounded-lg border p-3 text-sm transition-all flex items-start gap-2',
                  variant,
                  !hasAnswered && 'cursor-pointer'
                )}
              >
                {hasAnswered && displayIdx === correctDisplay && (
                  <CheckCircle2 aria-hidden className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />
                )}
                {hasAnswered && displayIdx === selected && displayIdx !== correctDisplay && (
                  <XCircle aria-hidden className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                )}
                {(!hasAnswered || (displayIdx !== correctDisplay && displayIdx !== selected)) && (
                  <span aria-hidden className="h-4 w-4 shrink-0 mt-0.5 rounded-full border text-center text-[10px] leading-4 font-medium">
                    {String.fromCharCode(65 + displayIdx)}
                  </span>
                )}
                <span>{option}</span>
                {stateLabel && <span className="sr-only">{stateLabel}</span>}
              </button>
            );
          })}
        </div>

        {/* Explanation — announced, matching the DayQuiz feedback panel. */}
        {hasAnswered && (
          <div role="status" aria-live="polite" className={cn(
            'rounded-lg border p-3 text-sm',
            isQuestionBroken
              ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20'
              : isCorrect
                ? 'border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20'
                : 'border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20'
          )}>
            <p className="font-medium mb-1 flex items-center gap-1.5">
              {isQuestionBroken ? (
                <><AlertTriangle className="h-4 w-4 text-amber-500" /> Question excluded</>
              ) : isCorrect ? (
                <><CheckCircle2 className="h-4 w-4 text-green-600" /> Correct!</>
              ) : (
                <><XCircle className="h-4 w-4 text-red-500" /> Incorrect</>
              )}
            </p>
            {isQuestionBroken && (
              <p className="text-amber-700 dark:text-amber-400 leading-relaxed mb-1">{EXCLUDED_QUESTION_NOTE}</p>
            )}
            <p className="text-muted-foreground leading-relaxed">{q.explanation}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrev}
            disabled={currentIdx === 0}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Previous
          </Button>

          {isReviewMode ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowSummary(true)}
            >
              Back to Summary
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleNext}
              disabled={!hasAnswered}
            >
              {currentIdx === questions.length - 1 ? (
                <>Finish</>
              ) : (
                <>Next <ChevronRight className="h-4 w-4 ml-1" /></>
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Export helpers for study pages ───────────────────────────────────────
export { loadWeakQuestions };
