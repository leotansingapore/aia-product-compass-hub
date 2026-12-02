import { useCallback, useId, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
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
  return { showStaff, setShowStaff, isHidden };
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
  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Show staff and test accounts
      </Label>
    </div>
  );
}
