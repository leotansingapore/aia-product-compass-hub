# Each product pulls in its Product Mastery lesson questions and cheat-sheet facts, not just study-bank questions

Status: have

Phase: 1 (A feed worth opening)

Area: Topics

## What the reference does

- A topic in Headway or Imprint is one course or one set of summaries: Imprint turns picked topics into goals and a "personalized plan" (https://screensdesign.com/showcase/imprint-learn-visually ); Nibble "tailors recommendations to the topics each user signals interest in during onboarding" (https://nibble-app.com/nibble-app-features ).
- None of them draws a topic from several kinds of material the learner's own organisation wrote. The academy can: every place a product is taught.
- Design rule 14: interleave review questions across similar products; more sources per topic make that possible.

## What the academy has today

- Topics are the 7 core products (`PRODUCT_TOPICS` in `src/features/scroll/feed.ts`, built from `CASE_PRODUCTS` in `src/data/caseVault.ts`) plus Saved. Each product owns one week of the Product Mastery track (`week = day5Number / 5`). Case stories, objection cards and the skill topics are out (Leo, 2026-12-08: "can ignore the case studies, thinks it muddies up stuff").
- A product pulls three sources:
  - The quiz questions of its 5 Product Mastery days: `loadProduct` in `src/pages/ScrollPage.tsx` calls `loadDay` (`src/features/product-mastery-track/content.ts`) for each day, and `lessonQuestionCard` turns each `QuizQuestion` into a question card keyed `q:pm-<product>-<day>-<index>`, so it cannot clash with a study bank `q:<uuid>`. 343 quiz questions across `docs/product-mastery-track/`.
  - Its study bank rows: `question_bank_questions` where `product_slug` matches and `bank_type = 'study'`, through `questionFilter` and `questionCard`.
  - Its Product Mastery cheat sheet (`docs/cheat-sheets/product-mastery/week-0N.md`, via `getSheet`): `productCards` makes one idea card and guess-then-reveal fact cards from the "Key specs" table and the "Numbers worth memorising" list.
- Saved pulls saved study bank rows by id (`savedBankIds`) and loads the product of any saved lesson, fact or idea card (`productsToLoad`); `keepCard` then drops every card from that product except the saved one.
- Unit tests in `src/features/scroll/feed.test.ts` cover the lesson question key, the idea and fact cards, the study bank query (never queried by a lesson question id) and the saved-card filter.

## What to build

1. Done in the prototype.
2. Leitner state for lesson questions and the study bank shares one `scroll.boxes` map keyed by id. When feed-spaced moves boxes to `user_question_progress`, lesson questions have no `question_id` row there. Needs a migration (a text `card_key` column or a separate table) at that point; the local version needs none.
3. Respect tiers when the feed opens beyond Leo: the Product Mastery days are `pre-rnf-track` in `src/App.tsx`, the study bank is `question-banks`, product-mastery cheat sheets are open to all tiers (see topic-tier).

## Done when

- A product topic serves its study questions, its Product Mastery lesson questions, its cheat-sheet idea and its fact cards.
- A lesson question answered wrong comes back 5 cards later like any other.
- A unit test proves no lesson question key collides with a study bank key.
