# See a client objection, think of my reply, then flip to the approach and script

Status: have

Phase: 1 (A feed worth opening)

Area: Cards

## What the reference does

- No feed app lets the learner answer a client objection and get judged on it. Voice practice exists only outside feeds, in language and exam apps: Speak (4.8 from 69K ratings, https://apps.apple.com/us/app/id1286609883 ) and Knowunity (https://apps.apple.com/us/app/id1484296272 ).
- Errorful generation: failed guesses followed by the answer beat the same time spent studying (8 s guess plus 5 s study beat 13 s study), Kornell, Hays and Bjork (2009): https://pubmed.ncbi.nlm.nih.gov/19586265/
- Richland, Kornell and Kao (2009): a pretest beat extra study time even for items learners got wrong, but only when they had to attempt an answer: https://pubmed.ncbi.nlm.nih.gov/19751074/
- Worked examples: g = 0.48 in a maths meta-analysis, and correct examples alone beat incorrect or mixed ones: https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf

## What the academy has today

- `objectionCard` in `src/features/scroll/feed.ts` builds a card from each of the 27 entries in `CURATED_OBJECTIONS` (`src/data/curatedObjections.ts`): title, `approach`, the first of `scripts`, and `watchOut`.
- `ObjectionView` in `src/pages/ScrollPage.tsx` shows the objection line first; a tap opens the approach, one script and what to watch out for.
- The 12 generated objections in `src/data/curatedObjections.generated.ts` (written by `scripts/sync-objections-from-curriculum.mjs` from `docs/first-60-days/week-8/day-44.md` and `docs/next-60-days/week-7/day-40.md`) still carry a placeholder approach ("Generated from curriculum source... Review and refine before using."), so the feed leaves them out.

## What to build

1. Nothing for phase 1.
2. To widen the pool: write a real approach and script for each generated objection, move it into `CURATED_OBJECTIONS`, and it joins the feed with no code change. Read `docs/_voice-canon-scripts.md` first; it governs every script line.
3. The "your turn" practice step after this card is card-your-turn.

## Done when

- No objection card shows the placeholder approach text.
- Each objection card opens on one tap and shows approach, one script and the watch-out when present.
