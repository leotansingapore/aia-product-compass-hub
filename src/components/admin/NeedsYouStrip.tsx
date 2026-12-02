import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Inbox, MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PENDING_FEEDBACK_COUNT_KEY } from "@/hooks/useFeedback";
import { PageLoadError } from "@/components/PageLoadError";

async function pendingCount(table: "tier_upgrade_requests" | "feedback_submissions"): Promise<number> {
  const { count, error } = await (supabase.from(table as never) as any)
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) throw error;
  return count ?? 0;
}

/** Pending tier requests and pending feedback, for the admin dashboard tabs and the Needs you strip. */
export function useAdminNeedsYou(enabled = true) {
  // Under the 'tier-requests' prefix, so approving or rejecting a request refreshes the count.
  const tier = useQuery({
    queryKey: ["tier-requests", "pending-count"],
    queryFn: () => pendingCount("tier_upgrade_requests"),
    enabled,
    staleTime: 30_000,
  });
  const feedback = useQuery({
    queryKey: PENDING_FEEDBACK_COUNT_KEY,
    queryFn: () => pendingCount("feedback_submissions"),
    enabled,
    staleTime: 30_000,
  });
  return {
    tierRequests: tier.data ?? 0,
    feedback: feedback.data ?? 0,
    failed: Boolean(tier.error || feedback.error),
    retrying: tier.isFetching || feedback.isFetching,
    retry: () => {
      if (tier.error) void tier.refetch();
      if (feedback.error) void feedback.refetch();
    },
  };
}

export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    // amber-700 keeps white 10px text above 4.5:1.
    <span className="ml-1 rounded-full bg-amber-700 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
      {count}
      <span className="sr-only"> pending</span>
    </span>
  );
}

const ITEM =
  "group inline-flex min-h-11 items-center gap-2 rounded-lg border border-amber-300/70 bg-background px-3 py-2 text-sm font-medium hover:border-amber-500 dark:border-amber-800";

/** What is waiting on an admin. Renders nothing when nothing is waiting; a failed count says so instead of looking like nothing waits. */
export function NeedsYouStrip({ className }: { className?: string }) {
  const { tierRequests, feedback, failed, retrying, retry } = useAdminNeedsYou();
  if (failed) {
    return (
      <div className={className}>
        <PageLoadError
          inline
          title="Couldn't check for pending tier requests and feedback. Check your connection and try again."
          retrying={retrying}
          onRetry={retry}
        />
      </div>
    );
  }
  if (tierRequests === 0 && feedback === 0) return null;
  return (
    <section
      aria-label="Needs you"
      className={`flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:flex-row sm:items-center dark:border-amber-900 dark:bg-amber-950/20 ${className ?? ""}`}
    >
      <h2 className="text-sm font-semibold text-foreground sm:mr-1">Needs you</h2>
      <div className="flex flex-wrap gap-2">
        {tierRequests > 0 && (
          <Link to="/admin?tab=tier-requests" className={ITEM}>
            <Inbox className="h-4 w-4 shrink-0 text-amber-600" />
            {tierRequests} tier {tierRequests === 1 ? "request" : "requests"} to review
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}
        {feedback > 0 && (
          <Link to="/admin?tab=feedback" className={ITEM}>
            <MessageSquare className="h-4 w-4 shrink-0 text-amber-600" />
            {feedback} pending feedback
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
          </Link>
        )}
      </div>
    </section>
  );
}
