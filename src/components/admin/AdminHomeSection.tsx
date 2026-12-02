import { useAdmin } from "@/hooks/useAdmin";
import { NeedsYouStrip } from "@/components/admin/NeedsYouStrip";
import { ThisWeekCard } from "@/components/admin/ThisWeekCard";

/** Top of Home for admins: what is waiting on them, then how the team did this week. */
export function AdminHomeSection() {
  const { isAdmin } = useAdmin();
  if (!isAdmin) return null;
  return (
    <div className="mb-6 max-w-3xl space-y-3">
      <NeedsYouStrip />
      <ThisWeekCard />
    </div>
  );
}
