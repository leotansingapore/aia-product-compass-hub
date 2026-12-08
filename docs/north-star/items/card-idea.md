# Read one key idea per card in under 10 seconds

Status: have

Phase: 1 (A feed worth opening)

Area: Cards

## What the reference does

- Deepstash (4.7 from 103K ratings, "11 million+ people") serves one point per swipeable card, positioned as "Use it for 5 min/day": https://apps.apple.com/us/app/id1445023295 . A competitor review puts a card at "usually around 200 words or fewer": https://makeheadway.com/blog/deepstash-review (competitor).
- Complaints: "a bunch of quotes with a very AI surface level ex[planation]" (App Store review, 2024-09-11), and "Idea cards are built for quick reading, not active recall": https://nibble-app.com/blog/deepstash-review (competitor).
- A mobile post gets about 1.7 seconds (Facebook, company data): https://www.marketingdive.com/news/facebook-why-mobile-video-ads-must-work-fast/446217/
- Adults read non-fiction at about 238 words a minute, about 4 words a second (190 studies, 18,573 participants): https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf . So a headline of 10 words or less and a body of 40 words or less, about 10 seconds.

## What the academy has today

- One idea card per product. `productCards` in `src/features/scroll/feed.ts` turns the product's Product Mastery cheat sheet (`docs/cheat-sheets/product-mastery/week-0N.md`, loaded with `getSheet` in `src/features/cheat-sheets/content.ts`) into an idea card keyed `i:<product>`, linking to `/cheat-sheets/product-mastery/<slug>` (route in `src/App.tsx`, page `src/pages/CheatSheetDetail.tsx`). `IdeaView` in `src/pages/ScrollPage.tsx` shows it under "The one idea | <product>" with an "Open the cheat sheet" link.
- `dealByKind` deals the idea and the fact cards in turn, so a product's many fact cards cannot bury its one idea.
- The idea text is the whole `> **The one idea:**` line, read from the sheet body by `productCards`. The sheet's `description` (cut at 240 characters by `extractDescription` for the library list) is only the fallback when a sheet has no such line. A unit test in `src/features/scroll/feed.test.ts` checks a long line stays whole.
- No length check: 5 of the 7 lines run past 40 words (week-02, 03, 05, 06 and 07, from 42 to 54 words; the other two are 40).

## What to build

1. Rewrite the one-idea line in the 5 long product-mastery sheets to 40 words or less, keeping the product facts as they are.
2. Add a unit test beside `src/features/cheat-sheets/content.ts` that fails when a product-mastery sheet has no one-idea line or the line is over 40 words. No migration needed.

## Done when

- All 7 product-mastery one-idea lines are 40 words or less, enforced by the test.
- The test fails when a product-mastery sheet loses its one-idea line.
