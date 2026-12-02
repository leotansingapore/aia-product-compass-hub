import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { ArrowRight, Clock, Loader2, Sparkles } from 'lucide-react';
import { TIER_META, type TierLevel } from '@/lib/tiers';
import { useMyTierRequests } from '@/hooks/useTierRequests';
import { cn } from '@/lib/utils';

interface RequestUpgradeButtonProps {
  fromTier: TierLevel;
  toTier: TierLevel;
  /** Button label override. Defaults to "Request upgrade". */
  label?: string;
  /** If true, render a compact inline button suitable for cards / nav bars. */
  compact?: boolean;
  className?: string;
  /** Controlled open state — when provided, the component is externally controlled. */
  open?: boolean;
  /** Callback when the dialog open state changes (for controlled mode). */
  onOpenChange?: (open: boolean) => void;
  /** When true, hide the trigger button and only render the dialog (for programmatic open). */
  dialogOnly?: boolean;
}

/**
 * User-facing button that opens a dialog to submit a tier upgrade request.
 * Disables itself (with a different label) if there's already a pending
 * request for this user.
 */
export function RequestUpgradeButton({
  fromTier,
  toTier,
  label = 'Request upgrade',
  compact,
  className,
  open: controlledOpen,
  onOpenChange,
  dialogOnly,
}: RequestUpgradeButtonProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [reason, setReason] = useState('');
  const { pendingRequest, createRequest, isCreating } = useMyTierRequests();
  const hasPending = !!pendingRequest;

  const fromMeta = TIER_META[fromTier];
  const toMeta = TIER_META[toTier];

  const handleSubmit = () => {
    createRequest(
      { fromTier, toTier, reason },
      {
        onSuccess: () => {
          setOpen(false);
          setReason('');
        },
      },
    );
  };

  // Papers-taker opens by itself when First 14 Days is finished
  // (notify-f14-finished), so an Explorer is pointed at the course, never a request.
  if (fromTier === 'explorer') {
    // Post-RNF is two stages away: say so instead of promising it after Day 14.
    const twoAway = toTier === 'post_rnf';
    const go = (
      <Button asChild className={cn('gap-1.5', compact && 'h-8 text-xs', className)}>
        <Link to="/learning-track/first-14-days" onClick={() => setOpen(false)}>
          {twoAway ? 'Go to First 14 Days' : 'Finish First 14 Days to unlock'}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    );
    if (!dialogOnly) return go;
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            {/* Padding keeps a two-line title clear of the close button on phones. */}
            <DialogTitle className="px-12 sm:pl-0">
              {twoAway ? <>Post-RNF comes after <span className="whitespace-nowrap">Papers-taker</span></> : `${toMeta.label} unlocks after First 14 Days`}
            </DialogTitle>
            <DialogDescription className="pt-2">
              {twoAway
                ? 'First finish all 14 days to open Papers-taker. Post-RNF is for licensed consultants: once your papers are passed and your RNF is filed, you ask for it from Papers-taker.'
                : `Mark all 14 days complete and ${toMeta.label} opens straight away. No request needed.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>{go}</DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (hasPending) {
    return (
      <Button
        variant="outline"
        disabled
        className={cn('gap-1.5', compact && 'h-8 text-xs', className)}
        title="You already have a pending upgrade request"
      >
        <Clock className="h-4 w-4" />
        Request pending
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!dialogOnly && (
        <DialogTrigger asChild>
          <Button className={cn('gap-1.5', compact && 'h-8 text-xs', className)}>
            <Sparkles className="h-4 w-4" />
            {label}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Badge variant="outline" className={fromMeta.badgeClass}>{fromMeta.label}</Badge>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <Badge variant="outline" className={toMeta.badgeClass}>{toMeta.label}</Badge>
          </DialogTitle>
          <DialogDescription className="pt-2">
            Ask for <strong>{toMeta.label}</strong> once your papers are passed and your RNF is filed. An
            admin checks your request and opens the next stage for you.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Label htmlFor="upgrade-reason" className="text-sm">
            Anything the admin should know? <span className="text-muted-foreground font-normal">(optional)</span>
          </Label>
          <Textarea
            id="upgrade-reason"
            placeholder="e.g. Passed all my papers and my RNF was filed this week"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            className="resize-none"
          />
          <p className="text-[11px] text-muted-foreground">
            {toTier === 'post_rnf' ? 'You get full access as a licensed consultant.' : `Opens: ${toMeta.description}.`}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isCreating}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isCreating} className="gap-1.5">
            {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
