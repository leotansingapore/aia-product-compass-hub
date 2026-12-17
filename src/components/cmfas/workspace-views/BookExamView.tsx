import { useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { cmfasRoom } from '../cmfasTheme';

/** Same papers as the old Lark exam registration form; the edge function checks the list too. */
const EXAMS = ['M9', 'M9A', 'CM-LIP', 'HI', 'RES5'] as const;
const SCI_SCHEDULE = 'https://www.scicollege.org.sg/Exam/ExamRegistration';
const EMPTY = { name: '', exam: '', sciId: '', preferred: '' };
type Booking = typeof EMPTY;

const whenLabel = (local: string) =>
  new Date(local).toLocaleString('en-SG', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** /cmfas-exams/book-exam: the in-app exam booking form. Each booking posts to the team's Lark group. */
export function BookExamView() {
  const [form, setForm] = useState<Booking>(EMPTY);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<Booking | null>(null);
  const set = (key: keyof Booking) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.exam) {
      toast.error('Pick the paper you want to sit.');
      return;
    }
    setSending(true);
    const { data, error } = await supabase.functions.invoke('notify-exam-booking', { body: form });
    setSending(false);
    // Typed answers stay in the form on failure, so a retry is one tap.
    if (error || !data?.sent) {
      toast.error("Your booking didn't go through. Your answers are still here, so try again.");
      return;
    }
    setSent(form);
    setForm(EMPTY);
  };

  return (
    <div className="max-w-xl space-y-6">
      <header>
        <p className={cn('text-[11px] font-semibold uppercase tracking-[0.2em]', cmfasRoom.brassText)}>Book an exam</p>
        <h1 className={cn('mt-2 font-serif text-3xl font-bold sm:text-4xl', cmfasRoom.text)}>Book your next paper.</h1>
        <p className={cn('mt-2 text-sm', cmfasRoom.textMuted)}>
          Pick the paper and the sitting you want, and the team gets your booking straight away. See which sittings
          are open on the{' '}
          <a href={SCI_SCHEDULE} target="_blank" rel="noopener noreferrer" className={cn('underline', cmfasRoom.brassText)}>
            SCI exam schedule
            <ExternalLink className="ml-0.5 inline h-3 w-3" aria-hidden />
          </a>
          .
        </p>
      </header>

      {sent ? (
        <section className={cn('rounded-xl border p-5', cmfasRoom.positiveBorder, cmfasRoom.positiveBgSoft)} role="status">
          <div className="flex items-start gap-3">
            <CheckCircle2 className={cn('mt-0.5 h-5 w-5 shrink-0', cmfasRoom.positiveText)} aria-hidden />
            <div>
              <h2 className={cn('font-semibold', cmfasRoom.text)}>Booking sent</h2>
              <p className={cn('mt-1 text-sm', cmfasRoom.textMuted)}>
                {sent.exam}, {whenLabel(sent.preferred)}. The team has it and will confirm the sitting with you.
              </p>
            </div>
          </div>
          <Button variant="outline" className="mt-4" onClick={() => setSent(null)}>
            Book another paper
          </Button>
        </section>
      ) : (
        <form onSubmit={submit} className={cn('space-y-5 rounded-xl p-5', cmfasRoom.surface)}>
          <div className="space-y-1.5">
            <Label htmlFor="book-name">Full name, as on your NRIC</Label>
            <Input id="book-name" required maxLength={120} autoComplete="name" value={form.name} onChange={(e) => set('name')(e.target.value)} />
          </div>

          <div className="space-y-1.5">
            <Label id="book-exam-label">Paper</Label>
            <ToggleGroup
              type="single"
              aria-labelledby="book-exam-label"
              value={form.exam}
              onValueChange={set('exam')}
              className="flex flex-wrap justify-start gap-2"
            >
              {EXAMS.map((exam) => (
                <ToggleGroupItem
                  key={exam}
                  value={exam}
                  variant="outline"
                  className="min-w-16 data-[state=on]:border-primary data-[state=on]:bg-primary/10 data-[state=on]:text-primary"
                >
                  {exam}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="book-when">Preferred date and time</Label>
            <Input
              id="book-when"
              type="datetime-local"
              required
              min={`${new Date().toISOString().slice(0, 10)}T00:00`}
              value={form.preferred}
              onChange={(e) => set('preferred')(e.target.value)}
            />
            <p className={cn('text-xs', cmfasRoom.textMuted)}>Pick a sitting from the SCI schedule.</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="book-sci">SCI student ID (optional)</Label>
            <Input id="book-sci" maxLength={40} value={form.sciId} onChange={(e) => set('sciId')(e.target.value)} />
            <p className={cn('text-xs', cmfasRoom.textMuted)}>Leave it blank if you don't have one yet.</p>
          </div>

          <Button type="submit" disabled={sending} className="w-full sm:w-auto">
            {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
            {sending ? 'Sending' : 'Send booking'}
          </Button>
        </form>
      )}
    </div>
  );
}
