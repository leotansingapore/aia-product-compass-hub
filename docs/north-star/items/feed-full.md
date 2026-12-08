# Swipe a full-screen vertical feed that never waits to load the next card

Status: have

Phase: 1 (A feed worth opening)

Area: The feed

## What the reference does

- TikTok, Reels and Shorts show one item at a time, full screen, and the next one starts as soon as you swipe. No controlled study isolates the full-screen part. The case for it is that a person decides keep or skip in about 1.7 seconds on a mobile post (Facebook, company data): https://www.marketingdive.com/news/facebook-why-mobile-video-ads-must-work-fast/446217/
- Load time: 53% of mobile visits are abandoned when a page takes over 3 seconds, and going from 1 to 7 seconds raises bounce probability by 113%: https://blog.google/products/admanager/the-need-for-mobile-speed/ and https://thinkwithgoogle.com/intl/en-gb/marketing-strategies/app-and-mobile/mobile-page-speed-new-industry-benchmarks
- No decision between items. Lukoff et al. (CHI 2021, 120 YouTube users plus 13 co-design sessions) found autoplay and recommendations lower the sense of agency, and recommendations drive over 70% of YouTube watch time: https://arxiv.org/abs/2101.11778
- Design rule 5 in the science digest: preload the next cards so a swipe never waits on the network.

## What the academy has today

- Route `/scroll` in `src/App.tsx`, page `src/pages/ScrollPage.tsx`, wrapped in `LeoOnly` (`src/components/LeoOnly.tsx`, ids in `src/lib/leoOnly.ts`).
- The feed is a `snap-y snap-mandatory` scroll container; each card is `snap-start snap-always` and fills the height. Arrow keys and j/k move one card.
- All cards for the chosen topics load once when the topics are applied: one `useQuery` reads `question_bank_questions` (study rows only) through `fetchAllRows` (`src/lib/fetchAllRows.ts`), and a second (`loadProduct`, `staleTime: Infinity`) loads each picked product's 5 Product Mastery days (`loadDay`) and its cheat sheet (`getSheet`) from lazy-loaded markdown. Answering never rebuilds or refetches the feed.
- Cards render in pages (`PAGE`, `setLimit`), so a long feed does not mount every card at once.

## What to build

1. Nothing for phase 1.
2. In phase 2 (feed-spaced, habit-saved, habit-points), read the account rows in the same open step as the questions: one query per table when the topics are applied, never one per swipe.
3. Keep the build-once rule in `ScrollPage.tsx`: `boxes` and `saved` are read at build time on purpose, and answering only inserts cards after the current one.

## Done when

- Swiping from card to card makes no network request (check the Network tab while swiping 20 cards).
- The first card shows within 3 seconds of tapping Start on a 4G phone.
- Phase 2 storage adds no per-card fetch.
