import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/hooks/use-toast';
import { useViewMode } from '@/components/admin/AdminViewSwitcher';
import { DEFAULT_TIER, normalizeTier, TIER_META, type TierLevel } from '@/lib/tiers';

/** React Query key — invalidate when any tier changes. */
export function userTierQueryKey(userId: string | undefined) {
  return ['user-tier', userId] as const;
}

// The last tier this browser saw for a user. Pages render from it while the real
// lookup runs (Leo, 2026-10-18), and RequireTier never LOCKS a page on it, only
// opens one early. Written after every successful lookup.
const tierCacheKey = (userId: string) => `user-tier-cache:${userId}`;
function readCachedTier(userId: string): TierLevel | undefined {
  try {
    const v = localStorage.getItem(tierCacheKey(userId));
    return v ? normalizeTier(v) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Returns the current user's Academy tier (Explorer / Papers-taker / Post-RNF).
 *
 * If no row exists in `user_access_tiers` yet (e.g. a user who pre-dates the
 * auto-assign trigger), resolves to `DEFAULT_TIER` ('explorer') without
 * creating a row — admins can backfill via the User Management UI.
 */
export function useUserTier() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { viewAsTier } = useViewMode();

  const query = useQuery({
    queryKey: userTierQueryKey(user?.id),
    queryFn: async (): Promise<TierLevel> => {
      if (!user?.id) return DEFAULT_TIER;
      const { data, error } = await supabase
        .from('user_access_tiers')
        .select('tier_level')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) throw error;
      const tier = normalizeTier(data?.tier_level);
      try {
        localStorage.setItem(tierCacheKey(user.id), tier);
      } catch {
        /* storage blocked: next visit just waits for the lookup */
      }
      return tier;
    },
    enabled: !!user?.id,
    placeholderData: user?.id ? readCachedTier(user.id) : undefined,
    // 15 min — tier rarely changes mid-session, and the realtime channel
    // below invalidates this query immediately on any update.
    staleTime: 15 * 60_000,
    gcTime: 30 * 60_000,
    // A sleeping tab misses the realtime event; once stale, coming back re-reads the tier.
    refetchOnWindowFocus: true,
  });

  // Realtime: when the admin flips this user's tier (approve flow, manual
  // TierControl), Supabase pushes the row change and we invalidate + toast.
  // Keeps a ref to the previous tier so we can celebrate only on real upgrades.
  const previousTierRef = useRef<TierLevel | undefined>(undefined);
  useEffect(() => {
    if (query.data !== undefined) previousTierRef.current = query.data;
  }, [query.data]);

  // ~10 components call this hook at once. Newer supabase-js returns the SAME
  // channel for a repeated topic, so a shared `user-tier-<id>` name makes the
  // second `.on()` throw "cannot add postgres_changes callbacks after
  // subscribe()" and crashes the page, and one unmount's removeChannel would
  // drop everyone's subscription. A per-instance suffix keeps them separate.
  const channelSuffixRef = useRef(Math.random().toString(36).slice(2, 10));

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`user-tier-${user.id}-${channelSuffixRef.current}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_access_tiers',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newRow = payload.new as { tier_level?: string } | null;
          const nextTier = normalizeTier(newRow?.tier_level);
          const previousTier = previousTierRef.current;
          queryClient.invalidateQueries({ queryKey: userTierQueryKey(user.id) });

          // Celebrate only when it's a true upgrade (rank went up) vs. a
          // cosmetic delete/insert round-trip on the same tier.
          if (
            previousTier &&
            previousTier !== nextTier &&
            TIER_META[nextTier].rank > TIER_META[previousTier].rank
          ) {
            const meta = TIER_META[nextTier];
            toast({
              title: `🎉 You're now ${meta.label}`,
              description: meta.description,
            });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  const effectiveTier: TierLevel = viewAsTier ?? query.data ?? DEFAULT_TIER;

  // The tier is UNKNOWN (not "explorer") when the lookup failed and we never
  // got a row. Callers must not treat `tier` as the user's real tier in that
  // case — silently falling back to Explorer used to lock a Post-RNF user out
  // of every route with a "This section is locked" toast.
  const isError = viewAsTier === null && query.isError && query.data === undefined;

  return {
    tier: effectiveTier,
    isLoading: query.isLoading,
    /** True while `tier` is the remembered one and the real lookup is still out. */
    fromCache: viewAsTier === null && query.isPlaceholderData,
    /** True when the tier lookup failed — `tier` is a fallback, not the truth. */
    isError,
    error: query.error,
    refetch: () => query.refetch(),
  };
}
