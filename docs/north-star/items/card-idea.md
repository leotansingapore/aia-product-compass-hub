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

- `ideaCard` in `src/features/scroll/feed.ts` builds a card from each cheat sheet returned by `getAllSheets` (`src/features/cheat-sheets/content.ts`), linking to `/cheat-sheets/<section>/<slug>` (route in `src/App.tsx`, page `src/pages/CheatSheetDetail.tsx`).
- The idea text is the sheet's `description`, which `extractDescription` takes from the `> **The one idea:**` line.
- There are 33 sheets under `docs/cheat-sheets/` (core-training 6, first-60-days 10, next-60-days 10, product-mastery 7). 32 have the one-idea line. `docs/cheat-sheets/core-training/appointment-setting.md` does not, so its card shows the first paragraph instead.
- No length check: nothing stops an idea line from running past 40 words.

## What to build

1. Add a `> **The one idea:**` line to `docs/cheat-sheets/core-training/appointment-setting.md`.
2. Add a unit test beside `src/features/cheat-sheets/content.ts` that fails when any sheet has no one-idea line or the line is over 40 words.
3. No migration needed.

## Done when

- All 33 sheets have a one-idea line of 40 words or less, enforced by the test.
- The idea card for appointment setting shows the one-idea line, not the first paragraph.
