# Only see cards from content my access level can open

Status: missing

Phase: 4 (It fits an adviser's week)

Area: Topics

## What the reference does

- Not a reference feature. In the reference apps the gate is a paywall: Nibble's "any attempt to engage with lessons or quizzes immediately triggers the paywall" (https://ixd.prattsi.org/2026/02/design-critique-nibble-android-app/ ); Deepstash Pro gates history, offline, audio and saving (https://apps.apple.com/us/app/id1445023295 ).
- The academy gates by tier instead, and the feed must not leak content from a locked source.

## What the academy has today

- `/scroll` is wrapped in `LeoOnly` (`src/components/LeoOnly.tsx`, ids in `src/lib/leoOnly.ts`) and ignores tiers.
- Tiers: `TIER_FEATURE_MATRIX` and `FEATURES` in `src/lib/tiers.ts`; `useFeatureAccess` (`src/hooks/useFeatureAccess.tsx`) returns `can`, `canAny`, `tier` and `isAdminBypass`.
- Routes for the sources are gated in `src/App.tsx` with `RequireTier`: `question-banks` (`/question-banks`, `/review-bank`), `objections`, `case-vault`, `concept-cards`.
- Explorer gets `HOME`, `MY_ACCOUNT` and `EXPLORER_TRACK` ("Your First 14 Days"). Cheat sheets: `SECTION_FEATURE` in `src/features/cheat-sheets/content.ts` gates `first-60-days` (`PRE_RNF_TRACK`) and `next-60-days` (`POST_RNF_TRACK`); product-mastery and core-training sheets are open to all tiers.

## What to build

1. In `ScrollPage.tsx`, call `useFeatureAccess` and filter each source before it enters the pool: questions need `can(FEATURES.QUESTION_BANKS)`, objections `OBJECTIONS`, cases `CASE_VAULT`, concept cards `CONCEPT_CARDS`, idea cards follow `SECTION_FEATURE`, lesson questions follow their track feature.
2. In `TopicPicker`, hide or lock chips with no openable source for the tier, with one line saying which tier opens them.
3. Card links (Read the case, Open the cheat sheet) only appear when the target route is open to the tier.
4. Unit test a pure `allowedSources(can)` helper in `src/features/scroll/feed.ts`. No migration needed.

## Done when

- An Explorer account (`user@demo.com`) sees only cards from open sources, and locked chips say what opens them.
- No card links to a route that shows a lock screen for that tier.
- The helper is unit tested per tier.
