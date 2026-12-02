import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { cmfasRoom } from '../cmfasTheme';
import { GET_READY_STEPS, type ReadyStepId } from './getReadyData';

const LOCKED_SECTIONS = {
  practice: {
    title: 'This tab opens after step 3 of Get ready',
    inside:
      'You can practise now. The CMFAS Prep question bank opens from Practise on CMFAS Prep at the top of this page, and @cmfas_bot is on Study tips. No CMFAS Prep login yet? Step 3 of Get ready sets it up.',
  },
  'lecture-videos': {
    title: 'Lecture videos open after Get ready',
    inside: 'Inside: the recorded lecture videos for each paper, to watch about halfway through the question bank.',
  },
} as const;

/** Shown in place of a locked section, so a tap on its tab says why and where to go next. */
export function LockedSectionView({
  section,
  isStepDone,
  onContinue,
}: {
  section: keyof typeof LOCKED_SECTIONS;
  isStepDone: (id: ReadyStepId) => boolean;
  onContinue: () => void;
}) {
  const { title, inside } = LOCKED_SECTIONS[section];
  const done = GET_READY_STEPS.filter((s) => isStepDone(s.id)).length;
  const nextIndex = GET_READY_STEPS.findIndex((s) => !isStepDone(s.id));
  const next = GET_READY_STEPS[nextIndex];

  return (
    <section className={cn('mx-auto max-w-xl rounded-2xl p-5 sm:p-8', cmfasRoom.surface)}>
      <h1 className={cn('flex items-center gap-2 font-serif text-xl font-bold sm:text-2xl', cmfasRoom.text)}>
        <Lock className={cn('h-5 w-5 shrink-0', cmfasRoom.brassText)} aria-hidden />
        {title}
      </h1>
      <p className={cn('mt-2 text-sm leading-relaxed', cmfasRoom.textMuted)}>
        Get ready sets up your SCI College account, your CMFAS Prep access and your first exam date.
        You have done {done} of {GET_READY_STEPS.length} steps.
      </p>
      <p className={cn('mt-3 text-sm leading-relaxed', cmfasRoom.text)}>{inside}</p>
      {next && (
        <div className="mt-5 space-y-2">
          <p className={cn('text-xs', cmfasRoom.textMuted)}>
            Next: {next.title} ({next.minutes} min)
          </p>
          <Button className="min-h-[44px] w-full sm:w-auto" onClick={onContinue}>
            Continue step {nextIndex + 1} of {GET_READY_STEPS.length}
          </Button>
        </div>
      )}
    </section>
  );
}
