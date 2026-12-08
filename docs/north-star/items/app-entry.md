# Open the feed in one tap from the bottom bar

Status: missing

Phase: 5 (Open to the team)

Area: Getting there

## What the reference does

- In TikTok and Instagram the feed is the first tab. TikTok's For You feed: new users pick categories, and with no pick they get a popular feed: https://newsroom.tiktok.com/how-tiktok-recommends-videos-for-you/?lang=en
- Headway placed "Browse Shorts" at 08:56 in the recording, well after onboarding: https://screensdesign.com/apps/headway-daily-micro-learning/
- Load time matters from the first tap: 53% of mobile visits are abandoned over 3 seconds: https://blog.google/products/admanager/the-need-for-mobile-speed/

## What the academy has today

- `/scroll` has no nav entry. It is reached by typing the address or from the link on `/north-star` (`src/pages/NorthStar.tsx`), which is also Leo-only.
- `src/lib/featureCatalog.ts` lists `scroll_feed` (area Library) for analytics only.
- Bottom bar: `src/components/layout/MobileBottomNav.tsx` (Learning track, Library, Exams, Playbooks, Board, plus a drawer). Desktop: `src/components/layout/TopNav.tsx` and `src/components/layout/AppSidebar.tsx`. Items carry `features: [FEATURES.X]` from `src/lib/tiers.ts`.

## What to build

1. Only after app-open: add a Scroll item to `MobileBottomNav.tsx`, `TopNav.tsx` and `AppSidebar.tsx`, with the tier features the feed's sources need (see topic-tier).
2. Decide with Leo which tab it replaces or whether it goes in the drawer; the bottom bar already holds five items.
3. Lazy-load `ScrollPage` as today (`lazyWithRetry` in `src/App.tsx`) and keep the first card under 3 seconds on 4G.

## Done when

- A signed-in learner reaches `/scroll` in one tap from the bottom bar on a 390 px phone.
- The nav item hides for tiers that can open none of the feed's sources.
