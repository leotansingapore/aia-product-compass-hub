import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Brain } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { PRODUCT_LABELS, PRODUCT_SLUGS } from "@/types/questionBank";

/** Home card for anyone who has answered study-bank questions: one tap back into the product they drilled last. */
export function ContinueDrillingCard() {
  const { user } = useAuth();
  const { can, isAdminBypass } = useFeatureAccess();
  // Same gate as the study bank routes, so the card never links to a locked page.
  const allowed = isAdminBypass || can("question-banks");
  const { data: slug } = useQuery({
    queryKey: ["last-drilled-product", user?.id],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from("user_question_progress")
        .select("product_slug")
        .eq("user_id", user!.id)
        .in("product_slug", [...PRODUCT_SLUGS])
        .order("last_answered_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data?.product_slug ?? null;
    },
    enabled: !!user?.id && allowed,
    staleTime: 30_000,
  });

  if (!allowed || !slug) return null;
  return (
    <Link
      to={`/product/${slug}/study`}
      className="flex items-center gap-3 rounded-lg border bg-card p-3 hover:bg-muted/50 active:scale-[0.99] transition-all"
    >
      <span className="p-2 rounded-lg bg-primary/10 shrink-0">
        <Brain className="h-4 w-4 text-primary" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">Continue drilling</span>
        <span className="block text-xs text-muted-foreground truncate">{PRODUCT_LABELS[slug]} study bank</span>
      </span>
      <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
    </Link>
  );
}
