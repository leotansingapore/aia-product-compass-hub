import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSimplifiedAuth } from "@/hooks/useSimplifiedAuth";
import { getDisplayName } from "@/utils/userUtils";

/** The signed-in user's profiles row. Same cache key as the profile sheet, so the header and the sheet read one copy. */
export function useMyProfile() {
  const { user } = useSimplifiedAuth();
  return useQuery({
    queryKey: ["profile-sheet-profile", user?.id],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("user_id", user!.id).single();
      if (error && error.code !== "PGRST116") return null;
      return data ?? null;
    },
  });
}

/** One rule for the signed-in user's name and avatar initial on every screen: profile name first, email only as a fallback. */
export function useMyName() {
  const { user } = useSimplifiedAuth();
  const { data: profile } = useMyProfile();
  const name = user ? getDisplayName({ email: user.email ?? "", profile }) : "";
  return { name, initial: (name.charAt(0) || "U").toUpperCase() };
}
