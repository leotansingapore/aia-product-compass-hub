# Turn a card into a line to use in today's client meeting

Status: missing

Phase: 4 (It fits an adviser's week)

Area: Cards

## What the reference does

- Only one of the 26 apps asks for a real-world action after a lesson: Uptime's "Take action" section on its 5-minute "Hacks" (4.7 from 2.7K ratings): https://www.techradar.com/computing/websites-apps/uptime and https://apps.apple.com/us/app/id1505323328
- The reference digest's suggestion: a card can turn into a line for today's client meeting, with a follow-up question the next morning.
- A "tomorrow" prompt at the end of a session works through the urge to resume an interrupted task (Ovsiankina effect held in a 2025 meta-analysis; the Zeigarnik memory boost did not): https://ideas.repec.org/a/pal/palcom/v12y2025i1d10.1057_s41599-025-05000-w.html

## What the academy has today

- Nothing in the feed. Idea cards (`IdeaView` in `src/pages/ScrollPage.tsx`) show a product's one idea from its cheat sheet and an "Open the cheat sheet" link; there is no copy button and no follow-up.
- The idea text is cut at 240 characters by `extractDescription` (`src/features/cheat-sheets/content.ts`), which cuts 6 of the 7 product lines short today (see card-idea).
- Scripts live elsewhere in the app at `/scripts` and `/objections` (`src/pages/ScriptsDatabase.tsx`).

## What to build

1. Add a "Use it today" button to idea cards in `ScrollPage.tsx`. It copies the full one-idea line, not the 240-character cut, to the clipboard (with a toast after the copy succeeds) and stores `{ key, line, day }` in `localStorage` key `scroll.today-lines`.
2. On the next day's first feed open, if there are lines from yesterday, show one card first: "Did you use this line yesterday?" with Yes and Not yet. Yes clears it; Not yet keeps it one more day, then drops it.
3. Count uses with `trackEvent` (`src/lib/analytics.ts`, widen the `EventName` union) so they show on Admin, Product. No migration for the local version. Moving it to the account later: Needs a migration.
4. Any line shown or copied here follows `docs/_voice-canon-scripts.md`; the button copies the line as written in the cheat sheet.

## Done when

- Tapping "Use it today" copies the line and confirms only after the copy succeeds.
- The next day, the first card asks whether the line was used.
- Uses appear as a named event on Admin, Product.
