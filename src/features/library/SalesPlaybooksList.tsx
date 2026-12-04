/**
 * SalesPlaybooksList
 *
 * The Sales Playbooks hub content (intro callout + section grid) rendered
 * without a page wrapper, so it can be slotted into the Library page as a
 * tab. The standalone /sales-playbooks route now redirects into the Library
 * page (the hub lives under /library/playbooks).
 */
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  MessageSquare,
  BookOpen,
  Workflow,
  Pencil,
  FolderOpen,
  ArrowRight,
  Lock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CASES } from "@/data/caseVault";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { FEATURES, TIER_META, type FeatureKey } from "@/lib/tiers";

interface PlaybookSection {
  key: string;
  title: string;
  path: string;
  icon: LucideIcon;
  description: string;
  useFor: string;
  badge?: string;
  /** Tier feature that unlocks the destination page. */
  feature: FeatureKey;
  accent: {
    iconBg: string;
    iconColor: string;
    accent: string;
  };
}

export function SalesPlaybooksList() {
  const caseVaultCount = useMemo(() => CASES.length, []);
  const { can, lowestTierFor } = useFeatureAccess();

  const sections: PlaybookSection[] = useMemo(
    () => [
      {
        key: "scripts",
        title: "Scripts & Objection Handling",
        path: "/scripts",
        feature: FEATURES.SCRIPTS,
        icon: MessageSquare,
        description:
          "Sales scripts (cold-call openers, WhatsApp warm-ups, referral asks, follow-ups), in-force servicing touchpoints (claim follow-ups, anniversary check-ins, lapse rescues, COSA conversions), and a verified rebuttal for every objection. Copy, tweak, send.",
        useFor: "When you need the exact words: opening, servicing, or under pushback",
        accent: {
          iconBg: "bg-blue-100 dark:bg-blue-950/40",
          iconColor: "text-blue-600 dark:text-blue-400",
          accent: "from-blue-500/10 to-transparent",
        },
      },
      {
        key: "playbooks",
        title: "Playbooks",
        path: "/playbooks",
        feature: FEATURES.PLAYBOOKS,
        icon: BookOpen,
        description:
          "Multi-step plays bundled end-to-end: Goals-Mapper close, Pre-Retiree CST, BTIR restructure, MUM2BABY rider close. Each playbook is the full sequence.",
        useFor: "When you want a proven, end-to-end sequence",
        accent: {
          iconBg: "bg-violet-100 dark:bg-violet-950/40",
          iconColor: "text-violet-600 dark:text-violet-400",
          accent: "from-violet-500/10 to-transparent",
        },
      },
      {
        key: "flows",
        title: "Flows",
        path: "/flows",
        feature: FEATURES.FLOWS,
        icon: Workflow,
        description:
          "Visual diagrams of decision trees: if prospect says X, branch to Y. Built for prep before tough conversations, especially objection-heavy meetings.",
        useFor: "When you want to map a conversation visually",
        accent: {
          iconBg: "bg-teal-100 dark:bg-teal-950/40",
          iconColor: "text-teal-600 dark:text-teal-400",
          accent: "from-teal-500/10 to-transparent",
        },
      },
      {
        key: "concept-cards",
        title: "Concept Cards",
        path: "/concept-cards",
        feature: FEATURES.CONCEPT_CARDS,
        icon: Pencil,
        description:
          "Drawable explanations: Term vs Life, BTIR decoupling, 4-quadrant grid, Welcome+Loyalty stack, retirement-gap. With reference photos to copy in the meeting.",
        useFor: "When you need to draw it on paper",
        accent: {
          iconBg: "bg-emerald-100 dark:bg-emerald-950/40",
          iconColor: "text-emerald-600 dark:text-emerald-400",
          accent: "from-emerald-500/10 to-transparent",
        },
      },
      {
        key: "case-vault",
        title: "Case Vault",
        path: "/case-vault",
        feature: FEATURES.CASE_VAULT,
        icon: FolderOpen,
        description:
          "Real-prospect receipts across all 7 AIA products: what the prospect had, the play used, the close shape, and the numbers. Drill these before any appointment.",
        useFor: "When you want a real receipt to anchor the math",
        badge: `${caseVaultCount} cases`,
        accent: {
          iconBg: "bg-orange-100 dark:bg-orange-950/40",
          iconColor: "text-orange-600 dark:text-orange-400",
          accent: "from-orange-500/10 to-transparent",
        },
      },
    ],
    [caseVaultCount],
  );

  return (
    <div>
      <div className="grid gap-3 md:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => {
          const Icon = s.icon;
          // A locked section still links through: its route shows the lock
          // screen, which says which stage opens it and how to get there.
          const unlocked = can(s.feature);
          const opensAt = lowestTierFor(s.feature);

          const body = (
            <>
              <div
                className={`absolute inset-x-0 top-0 h-24 bg-gradient-to-b pointer-events-none opacity-60 ${s.accent.accent}`}
                aria-hidden="true"
              />

              <div className="relative p-4 md:p-5 flex flex-col gap-3 flex-1">
                <div className="flex items-start gap-3">
                  <div
                    className={`rounded-xl p-2.5 ${s.accent.iconBg} ${s.accent.iconColor} shrink-0`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-base leading-snug mb-1">
                      {s.title}
                    </h3>
                    <div className="text-[11px] font-medium text-muted-foreground/80 uppercase tracking-wide">
                      {s.useFor}
                    </div>
                  </div>
                  {unlocked ? (
                    s.badge && (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold shrink-0"
                      >
                        {s.badge}
                      </Badge>
                    )
                  ) : (
                    <Badge variant="outline" className="gap-1 text-[10px] shrink-0">
                      <Lock className="h-3 w-3" aria-hidden />
                      Locked
                    </Badge>
                  )}
                </div>

                <p className="flex-1 text-sm text-muted-foreground leading-relaxed">
                  {s.description}
                </p>

                {unlocked ? (
                  // Hover-only hint: hidden on touch screens, where it was an empty row.
                  <div className="hidden md:flex items-center gap-1 text-sm font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
                    {opensAt ? `Opens at ${TIER_META[opensAt].label}` : "See how to open it"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            </>
          );

          return (
            <Link
              key={s.key}
              to={s.path}
              className="group relative rounded-2xl border bg-card shadow-sm overflow-hidden transition-all hover:shadow-lg hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary flex flex-col"
            >
              {body}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
