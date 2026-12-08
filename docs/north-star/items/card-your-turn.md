# Pick the best reply to a client after seeing a model reply

Status: missing

Phase: 3 (It teaches, not only tests)

Area: Cards

## What the reference does

- No feed app lets the learner answer a client; voice practice exists only outside feeds (Speak, https://apps.apple.com/us/app/id1286609883 ; Knowunity, https://apps.apple.com/us/app/id1484296272 ).
- Worked examples: g = 0.48 in a maths meta-analysis, with correct examples alone beating incorrect or mixed ones: https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf . Faded steps gave the strongest effect in Crissman (2006): https://digitalcommons.unl.edu/dissertations/AAI3208114
- Self-explanation d = 0.54 and elaborative interrogation d = 0.56, with much larger effects for lower-ability learners (Donoghue and Hattie 2021): https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full
- Design rule 15: model reply first, then a "your turn" card where the learner picks the best reply.

## What the academy has today

- Objection cards (`objectionCard` in `src/features/scroll/feed.ts`, `ObjectionView` in `src/pages/ScrollPage.tsx`) show the model approach and one script only. Nothing follows them.
- `question_bank_questions` has `roleplay` and `objection-handling` rows (category values in `src/types/questionBank.ts`); the feed already pulls them for the Objections and Advisory topics through `SKILL_TOPICS`. The northStar line gives 424 and 294 study rows; this pass did not recount them in the live database.
- Each curated objection has a `family` (push-away, have-policies, have-advisor, format, cost-of-delay, format-recruitment, product) in `src/data/curatedObjections.ts`. Question rows have no family.

## What to build

1. Map each objection-handling question to an objection family. Either keep a hand-filled map from question id to family in a file under `src/data/`, or add `objection_family text` to `question_bank_questions`. The column option: Needs a migration. The file option does not.
2. In `buildFeed`, after an objection card, place one objection-handling question of the same family as the next answerable card ("Your turn: the client says ...").
3. Grade it like any question, so a miss returns 5 cards later (feed-retry) and joins the Leitner schedule.
4. Unit test the pairing. Any new or edited reply text follows `docs/_voice-canon-scripts.md`.

## Done when

- Every objection card with a mapped family is followed within 2 cards by a question of that family.
- A family with no mapped question shows no "your turn" card rather than an unrelated one.
- The unit test covers both.
