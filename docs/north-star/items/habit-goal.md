# See today's goal fill up as I swipe

Status: have

Phase: 1 (A feed worth opening)

Area: Coming back

## What the reference does

- Duolingo (4.7 from 5.7M ratings) is the reference every feed app copies: daily goal, streak, freezes and weekly leagues. Learners "select a goal" for daily time, and meeting it keeps the streak: https://making.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals
- Imprint: a daily challenge "learn for 10 minutes: 8/10": https://refero.design/flows/5636 . Nibble: daily goal of "5, 10, or 15 minutes every day": https://apps.apple.com/us/app/id6444046612
- Progress bars (meta-analysis of 32 experiments): a constant-speed bar did not reduce drop-off; fast-then-slow bars did: https://research.google/pubs/pub41653 . So show a goal that fills early, never a feed-length bar.
- Duolingo: high daily goals meant fewer people on a streak: https://blog.duolingo.com/improving-the-streak/

## What the academy has today

- `GoalRing` in `src/pages/ScrollPage.tsx` sits in the top bar and fills with each answer toward `DAILY_GOAL = 10` (`src/features/scroll/feed.ts`). It reads "n/10", then "n today" once met, with an `aria-label` for screen readers.
- Today's count is kept in `localStorage` key `scroll.today` with the local date (`localDay`), so it resets each day. It is per browser until habit-streak moves it to the account.

## What to build

1. Nothing for phase 1.
2. When habit-streak ships, read today's count from the account so the ring matches across devices.

## Done when

- The ring fills by one with each answered question and resets on the next local day.
- No feed-length progress bar exists anywhere on `/scroll`.
