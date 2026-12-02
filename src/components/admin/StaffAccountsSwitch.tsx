import { useCallback, useId, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { isStaffOrTestAccount } from "@/lib/adminInsights";

/** user_ids holding an admin or master_admin role. */
export function useStaffAccountIds(enabled = true) {
  return useQuery({
    queryKey: ["staff-account-ids"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_admin_roles")
        .select("user_id")
        .in("admin_role", ["admin", "master_admin"]);
      if (error) throw error;
      return new Set((data ?? []).map((r: { user_id: string }) => r.user_id));
    },
    enabled,
    staleTime: 5 * 60_000,
  });
}

/**
 * Learner lists hide staff and test accounts unless ?staff=1 is in the URL.
 * `isStaff` defaults to the user_admin_roles lookup; pass it when the row already knows.
 * `staffLoading` is true while that lookup is still loading, so a list can hold its rows instead of flashing staff in.
 */
export function useStaffFilter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const showStaff = searchParams.get("staff") === "1";
  const staffIds = useStaffAccountIds();
  const setShowStaff = useCallback(
    (on: boolean) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (on) next.set("staff", "1");
          else next.delete("staff");
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );
  const isHidden = useMemo(() => {
    const ids = staffIds.data;
    return (userId: string, email: string | null | undefined, isStaff?: boolean) =>
      !showStaff && isStaffOrTestAccount(email, isStaff ?? ids?.has(userId) ?? false);
  }, [showStaff, staffIds.data]);
  return { showStaff, setShowStaff, isHidden, staffLoading: !showStaff && staffIds.isPending };
}

export function StaffAccountsSwitch({
  checked,
  onCheckedChange,
  className,
}: {
  checked: boolean;
  onCheckedChange: (on: boolean) => void;
  className?: string;
}) {
  const id = useId();
  const staffIds = useStaffAccountIds();
  const failed = !checked && staffIds.isError;
  return (
    <div className={`flex flex-col gap-1 ${className ?? ""}`}>
      <div className="flex items-center gap-2">
        <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
        <Label htmlFor={id} className="text-xs text-muted-foreground">
          Show staff and test accounts
        </Label>
      </div>
      {failed && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-xs text-destructive">
          Couldn't load the staff list, so staff accounts may show below.
          <Button variant="outline" size="sm" className="h-7" onClick={() => staffIds.refetch()} disabled={staffIds.isFetching}>
            {staffIds.isFetching ? "Retrying..." : "Retry"}
          </Button>
        </p>
      )}
    </div>
  );
}
