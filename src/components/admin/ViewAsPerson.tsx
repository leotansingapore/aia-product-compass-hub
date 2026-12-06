import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { VIEW_AS_KEY, readViewAsPerson, type ViewAsPerson } from '@/lib/viewAsReadOnly';

// The auth client's localStorage key. Writing a session there and reloading switches
// accounts without firing auth events on a page that has no write block yet.
const authStorageKey = () => supabase.auth['storageKey'] as string;

async function startViewing(userId: string) {
  if (readViewAsPerson()) throw new Error('Go back to your own account first');
  const { data, error } = await supabase.functions.invoke('admin-view-as', { body: { userId } });
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(body?.error || error.message);
  }
  const { data: own } = await supabase.auth.getSession();
  if (!own.session) throw new Error('Sign in again first');
  const state: ViewAsPerson = {
    admin: own.session,
    userId,
    name: data.name,
    returnTo: window.location.pathname + window.location.search,
  };
  localStorage.setItem(VIEW_AS_KEY, JSON.stringify(state));
  localStorage.removeItem('view-as-tier');
  localStorage.setItem(authStorageKey(), JSON.stringify(data.session));
  window.location.assign('/');
}

async function stopViewing(state: ViewAsPerson) {
  // End their session on the server so it does not linger, then put the admin's back.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  localStorage.removeItem(VIEW_AS_KEY);
  localStorage.setItem(authStorageKey(), JSON.stringify(state.admin));
  window.location.assign(state.returnTo || '/admin');
}

/** Bottom-left bar while viewing as someone: who, and the way back. */
export function ViewingAsBar({ state }: { state: ViewAsPerson }) {
  const [leaving, setLeaving] = useState(false);
  return (
    // z above the onboarding tour (10000): the way back must show over anything they see.
    <div
      role="status"
      className="fixed bottom-[4.75rem] md:bottom-36 left-2 sm:left-4 z-[10001] flex max-w-[calc(100vw-1rem)] items-center gap-2 rounded-full bg-destructive py-1 pl-3 pr-1 text-sm text-destructive-foreground shadow-lg"
    >
      <Eye className="h-4 w-4 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">
        Viewing as <b>{state.name}</b><span className="hidden sm:inline">. Nothing saves.</span>
      </span>
      <Button
        size="sm"
        variant="secondary"
        className="h-8 shrink-0 rounded-full"
        aria-label="Back to my account"
        disabled={leaving}
        onClick={() => {
          setLeaving(true);
          void stopViewing(state);
        }}
      >
        {leaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowLeft className="h-3.5 w-3.5" />}
        Back<span className="hidden sm:inline"> to my account</span>
      </Button>
    </div>
  );
}

interface PersonRow {
  user_id: string;
  email: string | null;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
}

const nameOf = (p: PersonRow) =>
  p.display_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email || 'No name';

/** Search anyone by name or email and open the app as them. */
export function ViewAsPersonDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.replace(/[,()%*\\]/g, ' ').trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data: people = [], isFetching } = useQuery({
    queryKey: ['view-as-people', term],
    enabled: open && term.length >= 2,
    queryFn: async () => {
      const like = `%${term}%`;
      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, email, display_name, first_name, last_name')
        .or(`email.ilike.${like},display_name.ilike.${like},first_name.ilike.${like},last_name.ilike.${like}`)
        .order('display_name')
        .limit(20);
      if (error) throw error;
      return data as PersonRow[];
    },
  });

  const open_ = async (p: PersonRow) => {
    setOpening(p.user_id);
    try {
      await startViewing(p.user_id);
    } catch (e) {
      setOpening(null);
      toast.error(e instanceof Error ? e.message : 'Could not open their view');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0">
        <DialogTitle className="sr-only">View as a person</DialogTitle>
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Name or email" autoFocus />
          <CommandList>
            {term.length < 2 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Type a name or email. You see their screens; nothing you do saves.
              </p>
            ) : isFetching && people.length === 0 ? (
              <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching
              </p>
            ) : (
              <CommandEmpty>No one matches "{term}".</CommandEmpty>
            )}
            {term.length >= 2 &&
              people.map((p) => (
                <CommandItem
                  key={p.user_id}
                  value={p.user_id}
                  disabled={opening !== null}
                  onSelect={() => void open_(p)}
                  className="gap-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{nameOf(p)}</span>
                    {p.email && <span className="block truncate text-xs text-muted-foreground">{p.email}</span>}
                  </span>
                  {opening === p.user_id && <Loader2 className="h-4 w-4 animate-spin" />}
                </CommandItem>
              ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
