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

- The feed is product only since Leo's 2026-12-08 note: each product's Product Mastery lesson questions, its study bank rows and its cheat-sheet idea and fact cards.
- A product's `objection-handling` and `roleplay` study rows (category values in `src/types/questionBank.ts`) already reach the feed as ordinary question cards: the study query in `src/pages/ScrollPage.tsx` filters by product slug and `bank_type = 'study'` only, not by category. They arrive shuffled, tagged "Objection Handling" or "Roleplay", with nothing before them. A typical row: "Client says: 'GPP is too expensive compared to a term plan I saw online.' What is the strongest first response?"
- In the repo's study bank source files (`src/data/*StudyBank.ts`, one per core product) there are 171 objection-handling rows (22 to 25 a product) and 136 roleplay rows. The live table holds more (424 objection-handling and 294 roleplay rows across all 27 products, counted 2026-12-08), but the feed only asks for the 7 core products.
- `questionCard` in `src/features/scroll/feed.ts` keeps the product label and the category label (`tag`) but not `product_slug` or `category`, and the study bank label ("Pro Achiever") differs from the product topic label ("Pro Achiever 3.0").

## What to build

1. Carry `productSlug` and `category` on study bank question cards in `questionCard`, so the pairing matches on the slug, not the label.
2. In `buildFeed`, right after a product's idea card (`i:<product>`), place one of that product's unseen objection-handling study rows as the next card, with a "Your turn" kicker. Take it out of the shuffled pool so it is not asked twice.
3. Grade it like any question, so a miss returns 5 cards later (feed-retry) and joins the Leitner schedule.
4. Unit test the pairing. Any new or edited reply text follows `docs/_voice-canon-scripts.md`. No migration needed.

## Done when

- Every product idea card is followed by an objection-handling question of the same product, marked "Your turn".
- A product with no objection-handling row left shows no "Your turn" card rather than another product's.
- The unit test covers both.
