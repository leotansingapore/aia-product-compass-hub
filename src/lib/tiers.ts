import { Compass, GraduationCap, Building2, type LucideIcon } from 'lucide-react';

/**
 * Academy persona tiers. Every user has exactly one tier stored in
 * `user_access_tiers.tier_level`. New signups default to `explorer`.
 *
 * Legacy values `level_1` / `level_2` exist in the DB from an earlier iteration;
 * they are migrated to `papers_taker` / `post_rnf` respectively in the Tier
 * Foundation Supabase migration. Use `normalizeTier()` to handle rows that
 * haven't been migrated yet (e.g. during rollout).
 */
export const TIER_LEVELS = ['explorer', 'papers_taker', 'post_rnf'] as const;

export type TierLevel = (typeof TIER_LEVELS)[number];

export const DEFAULT_TIER: TierLevel = 'explorer';

interface TierMeta {
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  /** Tailwind classes for Badge/Tag backgrounds. */
  badgeClass: string;
  /** Numeric rank for "at least Papers" style comparisons. */
  rank: number;
}

export const TIER_META: Record<TierLevel, TierMeta> = {
  explorer: {
    label: 'Explorer',
    shortLabel: 'Explorer',
    description: 'Orientation & financial planning basics',
    icon: Compass,
    badgeClass:
      'border-blue-300 bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-800',
    rank: 1,
  },
  papers_taker: {
    label: 'Papers-taker',
    shortLabel: 'Papers',
    description: 'Pre-RNF track, CMFAS, products, question banks',
    icon: GraduationCap,
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800',
    rank: 2,
  },
  post_rnf: {
    label: 'Post-RNF',
    shortLabel: 'Post-RNF',
    description: 'Licensed consultant with full access',
    icon: Building2,
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800',
    rank: 3,
  },
};

/**
 * Map raw `tier_level` strings (including legacy values) to a `TierLevel`.
 * Returns the default tier if the value is unrecognised or missing.
 */
export function normalizeTier(raw: string | null | undefined): TierLevel {
  if (!raw) return DEFAULT_TIER;
  if (raw === 'level_1') return 'papers_taker';
  if (raw === 'level_2') return 'post_rnf';
  if ((TIER_LEVELS as readonly string[]).includes(raw)) return raw as TierLevel;
  return DEFAULT_TIER;
}

export function isTierAtLeast(current: TierLevel, minimum: TierLevel): boolean {
  return TIER_META[current].rank >= TIER_META[minimum].rank;
}

/**
 * Feature keys used as `resource_id` values in the `tier_permissions` table.
 * Each key represents a coarse-grained area of the app (roughly one per
 * top-level route or nav item). A user with a given tier can access a feature
 * iff a row exists in `tier_permissions` where `tier_level = user's tier`
 * AND `resource_id = feature key`.
 *
 * Admins (`admin`, `master_admin`) bypass this check — see `useFeatureAccess`.
 */
export const FEATURES = {
  HOME: 'home',
  BOOKMARKS: 'bookmarks',
  MY_ACCOUNT: 'my-account',
  EXPLORER_TRACK: 'explorer-track',
  PRE_RNF_TRACK: 'pre-rnf-track',
  POST_RNF_TRACK: 'post-rnf-track',
  CMFAS: 'cmfas',
  PRODUCTS: 'products',
  SUPPLEMENTARY_TRAINING: 'supplementary-training',
  QUESTION_BANKS: 'question-banks',
  ROLEPLAY: 'roleplay',
  KB: 'kb',
  SALES_PLAYBOOKS: 'sales-playbooks',
  PLAYBOOKS: 'playbooks',
  FLOWS: 'flows',
  SCRIPTS: 'scripts',
  OBJECTIONS: 'objections',
  SERVICING: 'servicing',
  CONCEPT_CARDS: 'concept-cards',
  CASE_VAULT: 'case-vault',
  CONSULTANT_LANDING: 'consultant-landing',
} as const;

export type FeatureKey = (typeof FEATURES)[keyof typeof FEATURES];

/**
 * Deduplicate feature keys in tier order.
 */
function featureUnion(...groups: FeatureKey[][]): readonly FeatureKey[] {
  return [...new Set(groups.flat())];
}

/**
 * Base tier — learning orientation only.
 */
const EXPLORER_FEATURES: readonly FeatureKey[] = [
  FEATURES.HOME,
  FEATURES.MY_ACCOUNT,
  FEATURES.EXPLORER_TRACK,
];

/**
 * Unlocks when upgrading Explorer → Papers-taker.
 *
 * Sales Playbooks (scripts, servicing, playbooks, flows, concept cards, case
 * vault and the hub) are available to BOTH pre-RNF (papers_taker) and
 * post-RNF tiers — drilling the scripts/objections/case studies is part of
 * how pre-RNF FCs prepare for their first real appointments, not gated
 * behind licensure.
 */
const PAPERS_TAKER_ADDITIONS: readonly FeatureKey[] = [
  FEATURES.BOOKMARKS,
  FEATURES.PRE_RNF_TRACK,
  FEATURES.CMFAS,
  FEATURES.PRODUCTS,
  FEATURES.SUPPLEMENTARY_TRAINING,
  FEATURES.QUESTION_BANKS,
  FEATURES.KB,
  FEATURES.SALES_PLAYBOOKS,
  FEATURES.PLAYBOOKS,
  FEATURES.FLOWS,
  FEATURES.SCRIPTS,
  FEATURES.OBJECTIONS,
  FEATURES.SERVICING,
  FEATURES.CONCEPT_CARDS,
  FEATURES.CASE_VAULT,
];

/**
 * Unlocks when upgrading Papers-taker → Post-RNF.
 *
 * Roleplay and Consultant Landing remain Post-RNF-only — they're tied to
 * actual licensed-consultant workflow (Tavus avatars cost per session;
 * the consultant landing page is for shipped FCs).
 */
const POST_RNF_ADDITIONS: readonly FeatureKey[] = [
  FEATURES.POST_RNF_TRACK,
  FEATURES.ROLEPLAY,
  FEATURES.CONSULTANT_LANDING,
];

/**
 * Source-of-truth feature matrix. Each tier is a superset of the previous:
 * Explorer < Papers-taker (Explorer + papers additions) < Post-RNF (+ post additions, includes all papers features e.g. CMFAS).
 *
 * Mirrors the rows seeded into `tier_permissions` in the Phase 2 DB migration. Kept here as a fallback so
 * the UI can still gate features correctly if the DB query fails, and to
 * document intent alongside the type system.
 */
export const TIER_FEATURE_MATRIX: Record<TierLevel, readonly FeatureKey[]> = {
  explorer: EXPLORER_FEATURES,
  papers_taker: featureUnion([...EXPLORER_FEATURES], [...PAPERS_TAKER_ADDITIONS]),
  post_rnf: featureUnion(
    [...EXPLORER_FEATURES],
    [...PAPERS_TAKER_ADDITIONS],
    [...POST_RNF_ADDITIONS],
  ),
};

/**
 * Human-readable name per feature key, for anywhere we have to tell a user
 * WHICH section they just hit a wall on. "This section is locked" was the old
 * message and it never said which section, which is useless to someone who
 * followed a link from a colleague and has no idea what they were sent.
 */
export const FEATURE_LABELS: Record<FeatureKey, string> = {
  [FEATURES.HOME]: 'Home',
  [FEATURES.BOOKMARKS]: 'Bookmarks',
  [FEATURES.MY_ACCOUNT]: 'My Account',
  [FEATURES.EXPLORER_TRACK]: 'Your First 14 Days',
  [FEATURES.PRE_RNF_TRACK]: 'Pre-RNF Training',
  [FEATURES.POST_RNF_TRACK]: 'Post-RNF Training',
  [FEATURES.CMFAS]: 'CMFAS Exams',
  [FEATURES.PRODUCTS]: 'Product Knowledge',
  [FEATURES.SUPPLEMENTARY_TRAINING]: 'Supplementary Training',
  [FEATURES.QUESTION_BANKS]: 'Question Banks',
  [FEATURES.ROLEPLAY]: 'Roleplay Training',
  [FEATURES.KB]: 'Knowledge Base',
  [FEATURES.SALES_PLAYBOOKS]: 'Sales Playbooks',
  [FEATURES.PLAYBOOKS]: 'Sales Playbooks',
  [FEATURES.FLOWS]: 'Flows',
  [FEATURES.SCRIPTS]: 'Scripts',
  [FEATURES.OBJECTIONS]: 'Objection Handlers',
  [FEATURES.SERVICING]: 'Servicing',
  [FEATURES.CONCEPT_CARDS]: 'Concept Cards',
  [FEATURES.CASE_VAULT]: 'Case Vault',
  [FEATURES.CONSULTANT_LANDING]: 'Consultant Landing Page',
};

/**
 * The tier immediately above `tier`, or null at the top. Upgrade requests are
 * linear (Explorer -> Papers-taker -> Post-RNF), enforced by a DB CHECK, so a
 * user can only ever ask for this one.
 */
export function nextTierAbove(tier: TierLevel): TierLevel | null {
  const i = TIER_LEVELS.indexOf(tier);
  return i >= 0 && i < TIER_LEVELS.length - 1 ? TIER_LEVELS[i + 1] : null;
}
