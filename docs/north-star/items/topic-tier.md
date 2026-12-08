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
- The feed's sources and their gates in `src/App.tsx`: study bank rows sit behind `RequireTier` `question-banks` (`/question-banks`); the Product Mastery days behind `pre-rnf-track` (`/learning-track/product-mastery`); product-mastery cheat sheets (`/cheat-sheets/:section/:slug`) need a sign-in only, and `SECTION_FEATURE` in `src/features/cheat-sheets/content.ts` does not gate that section. Concept cards, when card-drawing adds them, sit behind `concept-cards`.
- Explorer gets `HOME`, `MY_ACCOUNT` and `EXPLORER_TRACK` ("Your First 14 Days"), so today an Explorer could open the cheat-sheet fact and idea cards but not the questions.

## What to build

1. In `ScrollPage.tsx`, call `useFeatureAccess` and filter each source before it enters the pool: study bank rows need `can(FEATURES.QUESTION_BANKS)`, lesson questions `PRE_RNF_TRACK`, concept cards `CONCEPT_CARDS`; fact and idea cards follow `SECTION_FEATURE` (open for product-mastery).
2. In `TopicPicker`, when a tier opens only read-only cards for a product, say so on the picker with one line naming the tier that opens the questions, rather than serving a feed with nothing to answer.
3. Card links (Open the cheat sheet) only appear when the target route is open to the tier.
4. Unit test a pure `allowedSources(can)` helper in `src/features/scroll/feed.ts`. No migration needed.

## Done when

- An Explorer account (`user@demo.com`) sees only cards from open sources, and the picker says what opens the rest.
- No card links to a route that shows a lock screen for that tier.
- The helper is unit tested per tier.
