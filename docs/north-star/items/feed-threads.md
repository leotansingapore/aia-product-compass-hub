# A concept arrives as a short run of 3 to 5 cards instead of random jumps

Status: missing

Phase: 3 (It teaches, not only tests)

Area: The feed

## What the reference does

- Wei, Dong et al. (reported July 2026): the same 10 minutes of content as one documentary or as 5 to 7 chopped clips with filler. The clip group scored lower straight away and forgot more overnight (n = 180 and n = 185; fMRI n = 59). The digest flags it: college students, no swiping, press report only: https://www.psypost.org/the-illusion-of-learning-from-short-videos/
- Counterpoint: an NC State study (n = 68) found four 1-minute videos raised engagement over one 8-minute video, with no retention difference: https://library.iated.org/view/MCKEOWN2026DES
- Interleaving (Brunmair and Richter 2019, 59 studies): g = 0.42 overall, strong for telling similar categories apart (g = 0.67), negative for word lists (g = -0.39): https://pubmed.ncbi.nlm.nih.gov/31556629/
- A competitor review of Deepstash: "Can feel scattered: It is hard to build deep knowledge when you are jumping between unrelated ideas": https://makeheadway.com/blog/deepstash-review (competitor).
- Digest rules 7 and 14: teach one concept as a run of 3 to 5 cards with no random jumps inside it; interleave only review questions, across similar products.

## What the academy has today

- Lessons run in order in the Product Mastery track (`docs/product-mastery-track/`, route `/learning-track/product-mastery`): one product a week, 5 days each.
- The feed deals cards one by one: `buildFeed` in `src/features/scroll/feed.ts` shuffles the questions of every picked product together, and `dealByKind` shuffles the fact and idea cards.
- What a card carries to group a run: a lesson question its product and day (key `q:pm-<product>-<day>-<index>`, tag "Day N"); a study bank question its product label and category label (`tag`), though `questionCard` drops the raw `product_slug` and `category`; a fact card its product label. These are enough to group a run.

## What to build

1. In `feed.ts`, add a pure `threads(questions, others)` that groups new cards by product plus Product Mastery day (lesson questions) or category (study bank rows), with the product's fact cards beside its questions, cut into runs of 3 to 5.
2. In `buildFeed`, place due reviews first as today, interleaved across products, then the new cards run by run. Keep the two-read-only-cards rule inside each run.
3. Show the run on the card ("Pro Achiever 3.0, day 2, 2 of 4").
4. Unit test: no run mixes two products; reviews still come first. No migration needed.

## Done when

- New cards arrive in runs of 3 to 5 on one product and one day or category.
- Due reviews still mix products.
- The unit test covers both.
