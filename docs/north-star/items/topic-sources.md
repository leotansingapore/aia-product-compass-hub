# Each topic also pulls in lesson quiz questions and real case stories, not just product questions

Status: partial

Phase: 1 (A feed worth opening)

Area: Topics

## What the reference does

- A topic in Headway or Imprint is one course or one set of summaries: Imprint turns picked topics into goals and a "personalized plan" (https://screensdesign.com/showcase/imprint-learn-visually ); Nibble "tailors recommendations to the topics each user signals interest in during onboarding" (https://nibble-app.com/nibble-app-features ).
- None of them draws a topic from several kinds of material the learner's own organisation wrote. The academy can: every place a product or skill is taught.
- Design rule 14: interleave review questions across similar products; more sources per topic make that possible.

## What the academy has today

- A product topic pulls its study questions (`question_bank_questions` where `product_slug` matches) and its cases (`CASE_PRODUCTS` code in `src/data/caseVault.ts`), through `questionFilter` and `otherCards` in `src/features/scroll/feed.ts`.
- A product topic does not pull a cheat-sheet idea. Idea cards come only from the Big ideas topic (`id: 'ideas'`), across all 33 sheets.
- The lesson quiz questions are not in. They are parsed from `## Quiz` and `## Quick quiz` sections of the lesson markdown: `parseQuiz` in `src/features/first-60-days/parse.ts` (type `QuizQuestion` in `src/features/first-60-days/types.ts`), `src/features/next-60-days/parse.ts`, and `src/features/product-mastery-track/content.ts`. Counted: 420 in `docs/first-60-days/`, 424 in `docs/next-60-days/`, 343 in `docs/product-mastery-track/`, 1,187 in all.
- Day tags: product-mastery days carry the product slug (for example `docs/product-mastery-track/week-1/day-01.md` has tags `[product-mastery-track, week-1, pro-achiever]`). First 60 Days lessons carry generic tags (for example `docs/first-60-days/week-3/day-14.md` has `[first-60-days, week-3, skills]`).

## What to build

1. Product topics: map product-mastery day tags to the `CASE_PRODUCTS` slugs, load those days' quizzes with the track's loader, and turn each `QuizQuestion` into a `question` card (key `lq:<track>/<day>/<index>` so it cannot clash with `q:<uuid>`).
2. Skill topics: First 60 and Next 60 lessons have no product tag. Add them to the skill topics by week or day number in a small map in `feed.ts` (for example the objection days to Objections), not by guessing from text.
3. Product topics: add the product's cheat sheet idea card (product-mastery section) so the `ours` line becomes true.
4. Leitner state for lesson questions uses the same key scheme; when feed-spaced moves boxes to `user_question_progress`, lesson questions have no `question_id` row there. Needs a migration (a text `card_key` column or a separate table) at that point; the local version needs none.
5. Respect tiers when lesson questions join: First 60 is `PRE_RNF_TRACK`, Next 60 is `POST_RNF_TRACK` (see topic-tier).

## Done when

- A product topic serves study questions, product-mastery lesson questions, its cases and its cheat-sheet idea.
- A lesson question answered wrong comes back 5 cards later like any other.
- A unit test proves no lesson question key collides with a study bank key.
