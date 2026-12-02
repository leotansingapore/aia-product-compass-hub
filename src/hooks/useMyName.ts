import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { getDisplayName } from "@/utils/userUtils";

/** Both profile caches sit under this prefix, so `setQueriesData({ queryKey: myProfileKey(id) }, row)` after a save updates the sheet, /account and every header at once. */
export const myProfileKey = (id?: string) => ["my-profile", id];

/** The signed-in user's full profiles row, for the profile sheet and /account. */
export function useMyProfile() {
  const { user } = useSimplifiedAuth();
  return useQuery({
    queryKey: myProfileKey(user?.id),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("user_id", user!.id).single();
      if (error && error.code !== "PGRST116") throw error;
      return data ?? null;
    },
  });
}

/** One rule for the signed-in user's name and avatar initial on every screen: profile name first, email only as a fallback. */
export function useMyName() {
  const { user } = useSimplifiedAuth();
  // Only the name columns: this runs on every signed-in page load.
  const { data: profile, isPending } = useQuery({
    queryKey: [...myProfileKey(user?.id), "name"],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, display_name, first_name, last_name")
        .eq("user_id", user!.id)
        .single();
      if (error && error.code !== "PGRST116") return null;
      return data ?? null;
    },
  });
  // Blank until the profile answers, so the email never flashes before the real name.
  if (!user || isPending) return { name: "", initial: "" };
  // A profile name is shown as typed; only the email fallback gets a capital first letter.
  const local = user.email?.split("@")[0] ?? "";
  const name = getDisplayName({ email: "", profile }) || local.charAt(0).toUpperCase() + local.slice(1);
  return { name, initial: (name.charAt(0) || "U").toUpperCase() };
}
