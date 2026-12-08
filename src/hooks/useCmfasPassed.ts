import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/**
 * CMFAS papers are passed at an external test centre, so the student ticks
 * them off by hand. The ticks live in `user_checklist_progress` (item
 * `cmfas-passed-<moduleId>`) so they follow the student to any device and
 * admins and progress reports can read them. Ticks made before this were
 * browser-only (`cmfas-exams-passed-<userId>`); they are uploaded once.
 */
const PREFIX = "cmfas-passed-";
const LEGACY_KEY = (userId: string) => `cmfas-exams-passed-${userId}`;

function readLegacy(userId: string): string[] {
  try {
    const arr = JSON.parse(localStorage.getItem(LEGACY_KEY(userId)) ?? "[]") as unknown;
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

const EMPTY: Set<string> = new Set();
const table = () => supabase.from("user_checklist_progress" as never);

export function useCmfasPassed(userId: string | undefined) {
  const qc = useQueryClient();
  const queryKey = ["cmfas-passed", userId];
  const { data: passed = EMPTY } = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await table()
        .select("item_id")
        .eq("user_id", userId)
        .like("item_id", `${PREFIX}%`);
      if (error) throw error;
      const set = new Set<string>(
        ((data ?? []) as { item_id: string }[]).map((r) => r.item_id.slice(PREFIX.length)),
      );
      const legacy = readLegacy(userId!);
      if (legacy.length) {
        const { error: upErr } = await table().upsert(
          legacy.map((m) => ({ user_id: userId, item_id: PREFIX + m })) as never,
          { onConflict: "user_id,item_id", ignoreDuplicates: true },
        );
        // Drop the browser copy only once the account has it, so an untick later isn't undone.
        if (!upErr) {
          legacy.forEach((m) => set.add(m));
          localStorage.removeItem(LEGACY_KEY(userId!));
        }
      }
      return set;
    },
  });

  const toggle = async (moduleId: string) => {
    if (!userId) return;
    const item_id = PREFIX + moduleId;
    const wasPassed = passed.has(moduleId);
    const { data, error } = wasPassed
      ? await table().delete().eq("user_id", userId).eq("item_id", item_id).select("item_id")
      : await table()
          .upsert({ user_id: userId, item_id } as never, { onConflict: "user_id,item_id", ignoreDuplicates: true })
          .select("item_id");
    // An insert ignored as a duplicate returns no row but the tick is already saved.
    if (error || (wasPassed && !data?.length)) {
      toast.error("Couldn't save that tick. Try again.");
      return;
    }
    qc.setQueryData(queryKey, (prev: Set<string> | undefined) => {
      const next = new Set(prev);
      if (wasPassed) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  };

  return { passed, toggle };
}
