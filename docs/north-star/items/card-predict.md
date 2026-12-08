# Guess a product fact before the card teaches it

Status: partial

Phase: 3 (It teaches, not only tests)

Area: Cards

## What the reference does

- Prequestion meta-analysis (Psychonomic Bulletin and Review, 2023): asking a question before teaching boosts memory for that exact item, g = 0.54 (97 effects, 85% positive), but not for other material, g = 0.04: https://link.springer.com/article/10.3758/s13423-023-02353-8
- Richland, Kornell and Kao (2009): a pretest beat extra study time in every experiment, even for items learners got wrong, but learners had to attempt an answer; seeing the question alone was weaker: https://pubmed.ncbi.nlm.nih.gov/19751074/
- Kornell, Hays and Bjork (2009): an 8 s guess plus 5 s study beat 13 s of study: https://pubmed.ncbi.nlm.nih.gov/19586265/
- Kang et al. (2009): curiosity predicted recall 1 to 2 weeks later, especially for answers the person had guessed wrong: https://pubmed.ncbi.nlm.nih.gov/19619181/
- Design rule 9: the guess must be about exactly the fact the next card teaches.

## What the academy has today

- Guess-then-reveal fact cards. `productCards` in `src/features/scroll/feed.ts` turns each product's cheat sheet (`docs/cheat-sheets/product-mastery/week-0N.md`) into fact cards: one per row of the "Key specs" table (the item as the question, ending in a question mark, with the value hidden) and one per line of the "Numbers worth memorising" list (the bold part, or the part after the colon, blanked as `___`; a line with more than two blanks is skipped). Unit tested in `src/features/scroll/feed.test.ts`.
- `FactView` in `src/pages/ScrollPage.tsx` shows the front under "Quick check | <product>" with "Say your answer in your head, then check." and a "Show me" button that reveals the answer.
- What is missing: the guess happens in the head, so nothing records it, and a fact card is never graded or scheduled. The product-facts study rows (`category = 'product-facts'`) reach the feed as ordinary questions in shuffled order, with no link to the fact card that answers them.

## What to build

1. Pair each fact card with the product-facts study row that asks about it. Nothing links them today (fact keys are `f:<product>:<front>`, study rows are uuids), so keep a hand-filled map from fact key to question id per product in a file under `src/data/`, filled from the cheat sheet and the product's study bank source file.
2. In `buildFeed`, for an unseen paired question (no box yet), place the question as a guess ("Guess first"), then its fact card two cards later. Do not grade the guess into the Leitner box; the first graded ask comes on the next review.
3. Render the guess with `QuestionView` and a "Guess first" kicker; a miss shows the answer without "This one comes back in a few cards".
4. Unit test in `src/features/scroll/feed.test.ts`: each paired guess is followed by its own fact card two cards later. No migration needed.

## Done when

- An unseen paired product-facts row appears first as a guess, then its fact card two cards later.
- A wrong guess does not drop a box.
- The unit test covers the pairing.
