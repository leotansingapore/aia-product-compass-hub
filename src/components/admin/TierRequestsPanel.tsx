import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAllRows';
import { useTeamProgress, type TeamProgressRow } from '@/hooks/useTeamProgress';
import { currentTrack, lastActiveLabel, outOfDateTier, quizAverage } from '@/lib/adminInsights';
import { TIER_META } from '@/lib/tiers';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { getDisplayName, nameInitial } from '@/utils/userUtils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  RefreshCw,
  Users,
  AlertCircle,
  Inbox,
  MessageSquare,
} from 'lucide-react';
import {
  useAdminTierRequests,
  type TierUpgradeRequestWithProfile,
  type TierRequestStatus,
} from '@/hooks/useTierRequests';
import { TierBadge } from '@/components/tier/TierBadge';
import { LoadingState } from '@/components/ui/LoadingState';

function formatRelative(iso: string | null): string {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
}

function displayName(req: TierUpgradeRequestWithProfile): string {
  const p = req.profile;
  return getDisplayName({ email: p?.email ?? '', profile: p }) || req.user_id.slice(0, 8);
}

type Evidence = { progress?: TeamProgressRow; quizAvg: number | null };
type EvidenceState =
  | { kind: 'loading' }
  | { kind: 'error'; retry: () => void; retrying: boolean }
  | { kind: 'ready'; evidence: Evidence };

/** What an admin weighs before approving: the learner's current tier, days done on its track, quiz average and last active. */
function useRequestEvidence(requests: TierUpgradeRequestWithProfile[]): (userId: string) => EvidenceState {
  const ids = [...new Set(requests.filter((r) => r.status === 'pending').map((r) => r.user_id))].sort();
  const team = useTeamProgress(ids.length > 0);
  const quizzes = useQuery({
    queryKey: ['tier-request-quizzes', ids],
    enabled: ids.length > 0,
    staleTime: 60_000,
    queryFn: () =>
      fetchAllRows<{ user_id: string; score: number | null; total_questions: number | null }>((from, to) =>
        supabase
          .from('quiz_attempts')
          .select('user_id, score, total_questions')
          .in('user_id', ids)
          .order('id')
          .range(from, to),
      ),
  });
  if (team.error || quizzes.error) {
    const retry = () => {
      if (team.error) void team.refetch();
      if (quizzes.error) void quizzes.refetch();
    };
    return () => ({ kind: 'error', retry, retrying: team.isFetching || quizzes.isFetching });
  }
  if (!team.data || !quizzes.data) return () => ({ kind: 'loading' });
  return (userId) => ({
    kind: 'ready',
    evidence: {
      progress: team.data.find((r) => r.userId === userId),
      quizAvg: quizAverage(quizzes.data.filter((q) => q.user_id === userId)),
    },
  });
}

function EvidenceLine({ request, state }: { request: TierUpgradeRequestWithProfile; state: EvidenceState }) {
  if (state.kind === 'loading') {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading this learner's progress…
      </p>
    );
  }
  if (state.kind === 'error') {
    return (
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-destructive">
        Couldn't load this learner's progress, so Approve is off until it loads.
        <Button variant="outline" size="sm" className="h-7 gap-1" onClick={state.retry} disabled={state.retrying}>
          <RefreshCw className={`h-3 w-3 ${state.retrying ? 'animate-spin' : ''}`} /> Retry
        </Button>
      </p>
    );
  }
  const { evidence } = state;
  const stale = outOfDateTier(request.from_tier, evidence.progress?.tier);
  const track = currentTrack(evidence.progress?.tier ?? request.from_tier);
  const done = evidence.progress?.[track.field] ?? 0;
  return (
    <>
      {stale && (
        <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-px" />
          Already on {TIER_META[stale].label}, this request is out of date.
        </p>
      )}
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <div className="flex gap-1">
          <dt className="text-muted-foreground">{track.label}:</dt>
          <dd className="font-medium tabular-nums">{done} of {track.total} days</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Product quiz average:</dt>
          <dd className="font-medium tabular-nums">{evidence.quizAvg === null ? 'no quizzes yet' : `${evidence.quizAvg}%`}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="text-muted-foreground">Last active:</dt>
          <dd className="font-medium">{lastActiveLabel(evidence.progress?.lastActive)}</dd>
        </div>
      </dl>
    </>
  );
}

function RequestRow({ request, evidence }: { request: TierUpgradeRequestWithProfile; evidence: EvidenceState }) {
  const [dialogOpen, setDialogOpen] = useState<'approve' | 'reject' | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const { approve, reject, isPending } = useAdminTierRequests(request.status);

  const name = displayName(request);
  const initial = nameInitial(name);
  const isPendingStatus = request.status === 'pending';
  // Approve waits for the learner's progress, and stays off when the learner has already moved off the request's starting tier.
  const canApprove = evidence.kind === 'ready' && !outOfDateTier(request.from_tier, evidence.evidence.progress?.tier);

  const handleDecide = (action: 'approve' | 'reject') => {
    const mutation = action === 'approve' ? approve : reject;
    mutation(
      { request, adminNote },
      {
        onSuccess: () => {
          setDialogOpen(null);
          setAdminNote('');
        },
      },
    );
  };

  return (
    <>
      <Card className={isPendingStatus ? 'border-amber-200 dark:border-amber-900' : ''}>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{name}</span>
              {request.profile?.email && (
                <span className="text-xs text-muted-foreground">{request.profile.email}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <TierBadge tier={request.from_tier} compact />
              <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
              <TierBadge tier={request.to_tier} compact />
              <span className="text-[11px] text-muted-foreground ml-auto sm:ml-2">
                {formatRelative(request.created_at)}
              </span>
            </div>
            {request.reason && (
              <p className="text-xs text-muted-foreground mt-2 italic flex items-start gap-1.5">
                <MessageSquare className="h-3 w-3 shrink-0 mt-0.5" />
                <span className="line-clamp-3">&ldquo;{request.reason}&rdquo;</span>
              </p>
            )}
            {isPendingStatus && <EvidenceLine request={request} state={evidence} />}
            {request.admin_note && !isPendingStatus && (
              <p className="text-xs text-muted-foreground mt-1.5">
                <strong>Admin note:</strong> {request.admin_note}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isPendingStatus ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setDialogOpen('reject')}
                  disabled={isPending}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setDialogOpen('approve')}
                  disabled={isPending || !canApprove}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
              </>
            ) : (
              <Badge variant={request.status === 'approved' ? 'default' : 'destructive'} className="gap-1">
                {request.status === 'approved' ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {request.status}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen !== null} onOpenChange={(open) => !open && setDialogOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogOpen === 'approve' ? 'Approve upgrade' : 'Reject upgrade'}
            </DialogTitle>
            <DialogDescription>
              {dialogOpen === 'approve'
                ? `${name} will be moved to ${request.to_tier.replace('_', '-')} and notified by email.`
                : `${name} will be notified that the request was rejected. You can leave a note explaining why.`}
            </DialogDescription>
          </DialogHeader>

          <Textarea
            placeholder={
              dialogOpen === 'approve'
                ? 'Optional note for the user…'
                : "Optional: reason so the user knows what to improve…"
            }
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            rows={3}
            className="resize-none"
          />

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => dialogOpen && handleDecide(dialogOpen)}
              disabled={isPending}
              variant={dialogOpen === 'reject' ? 'destructive' : 'default'}
              className="gap-1.5"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm {dialogOpen}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function TierRequestsPanel() {
  const [statusFilter, setStatusFilter] = useState<TierRequestStatus | 'all'>('pending');
  const { requests, isLoading, error, refetch, isPending } = useAdminTierRequests(statusFilter);
  const evidenceFor = useRequestEvidence(requests);

  if (error) {
    return (
      <Card>
        <CardContent className="p-8 sm:p-8 md:p-8 text-center">
          <AlertCircle className="h-10 w-10 mx-auto mb-3 text-destructive opacity-40" />
          <p className="font-medium text-destructive">Could not load tier requests</p>
          <p className="text-sm text-muted-foreground mt-1">Check your connection and try again.</p>
          <Button size="sm" variant="outline" className="mt-4 gap-1.5" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const counts = {
    pending: requests.filter((r) => r.status === 'pending').length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Inbox className="h-5 w-5" />
            Tier Upgrade Requests
          </h2>
          <p className="text-sm text-muted-foreground">
            Review users asking to move up a tier. Approving flips their access and emails them.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isPending}>
            <RefreshCw className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingState message="Loading tier requests…" />
      ) : requests.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            {statusFilter === 'pending' ? (
              <>
                <Clock className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-30" />
                <p className="font-medium">No pending requests</p>
              </>
            ) : (
              <>
                <Users className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-30" />
                <p className="font-medium">No {statusFilter} requests</p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {requests.map((req) => (
            <RequestRow key={req.id} request={req} evidence={evidenceFor(req.user_id)} />
          ))}
        </div>
      )}
    </div>
  );
}
