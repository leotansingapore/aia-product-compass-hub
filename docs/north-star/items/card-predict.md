# Guess a product fact before the card teaches it

Status: missing

Phase: 3 (It teaches, not only tests)

Area: Cards

## What the reference does

- Prequestion meta-analysis (Psychonomic Bulletin and Review, 2023): asking a question before teaching boosts memory for that exact item, g = 0.54 (97 effects, 85% positive), but not for other material, g = 0.04: https://link.springer.com/article/10.3758/s13423-023-02353-8
- Richland, Kornell and Kao (2009): a pretest beat extra study time in every experiment, even for items learners got wrong, but learners had to attempt an answer; seeing the question alone was weaker: https://pubmed.ncbi.nlm.nih.gov/19751074/
- Kornell, Hays and Bjork (2009): an 8 s guess plus 5 s study beat 13 s of study: https://pubmed.ncbi.nlm.nih.gov/19586265/
- Kang et al. (2009): curiosity predicted recall 1 to 2 weeks later, especially for answers the person had guessed wrong: https://pubmed.ncbi.nlm.nih.gov/19619181/
- Design rule 9: the guess must be about exactly the fact the next card teaches.

## What the academy has today

- Nothing. Every question card in `src/features/scroll/feed.ts` is a test of something the learner may already have read; there is no fact card that follows a guess.
- The raw material exists: `question_bank_questions` rows with `category = 'product-facts'` have the fact in `explanation`.

## What to build

1. Add a card kind `guess` and a kind `fact` to `FeedCard` in `src/features/scroll/feed.ts`. A `guess` is a product-facts row shown with "Guess first" and no penalty; a `fact` card shows the `explanation` as the one idea, with the product label.
2. In `buildFeed`, for unseen product-facts questions (no box yet), place the `guess` card, then the matching `fact` card two cards later. Do not grade the guess into the Leitner box; the first graded ask comes on the next review.
3. Render both in `src/pages/ScrollPage.tsx` (`GuessView` reusing `QuestionView` styles, `FactView` like `IdeaView`).
4. Unit test in `src/features/scroll/feed.test.ts`: each guess is followed by its own fact card two cards later. No migration needed.

## Done when

- An unseen product-facts row appears first as a guess, then as a fact card two cards later.
- A wrong guess does not drop a box.
- The unit test covers the pairing.
