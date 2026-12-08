# Every learner can use the feed, not just the owner

Status: missing

Phase: 5 (Open to the team)

Area: Getting there

## What the reference does

- Not a reference feature. The reference apps open to everyone and gate with a paywall; the academy opens a page with tiers instead.

## What the academy has today

- `/scroll` is behind `RequireAuth` in `src/App.tsx`, and `src/pages/ScrollPage.tsx` wraps the page in `LeoOnly` (`src/components/LeoOnly.tsx`). `LEO_USER_IDS` in `src/lib/leoOnly.ts` holds Leo's two sign-ins; everyone else sees the not-found page.

## What to build

1. Gate on these items being have: feed-spaced, habit-saved, habit-streak, habit-points (answers on the account) and topic-tier (tiers respected).
2. Then remove the `LeoOnly` wrapper from `ScrollPage.tsx` and put the route behind the tier gate the sources need (`RequireTier` in `src/App.tsx`, or the per-source filter from topic-tier if the feed should open to Explorer with fewer topics).
3. Leave `/north-star` behind `LeoOnly`.
4. No migration for this item.

## Done when

- `user@demo.com` (Explorer) and `admin@demo.com` can open `/scroll` and see only what their tier allows.
- `/north-star` still shows the not-found page to anyone but Leo.
