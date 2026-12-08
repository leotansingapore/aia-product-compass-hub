# See where each product fact comes from and when it was checked

Status: partial

Phase: 1 (A feed worth opening)

Area: Cards

## What the reference does

- Only one of the 26 apps links each card to its exact source: doomscroll: Learn Code builds code cards from a GitHub repo and links each to the exact source line: https://apps.apple.com/us/app/id6759310735
- Complaints about shallow or AI-sounding cards are common: Deepstash App Store review (2024-09-11), "a bunch of quotes with a very AI surface level ex[planation]": https://apps.apple.com/us/app/id1445023295 ; "Superficial summaries" about Imprint: https://makeheadway.com/blog/imprint-app-review (competitor).
- The reference digest's suggestion for product facts: show the brochure or policy page and the date it was checked on every card.

## What the academy has today

- `CardFooter` in `src/pages/ScrollPage.tsx` names the source of every card ("From the ..."): "<product> study bank" for a study row (`questionCard`), "Product Mastery, day N" for a lesson quiz question (`lessonQuestionCard`), "<product> cheat sheet" for a fact card and "<title> cheat sheet" for an idea card. Only the idea card links out, to its cheat sheet.
- Lesson questions and fact cards come from markdown (`docs/product-mastery-track/`, `docs/cheat-sheets/product-mastery/`), not from the table, so the day or sheet in the footer is their source. Each product cheat sheet ends with a `## Sources` list of the Product Mastery days it draws on, not brochure pages.
- `question_bank_questions` (`supabase/migrations/20260414220000_question_bank_questions.sql`) has `id, product_slug, bank_type, category, question, options, correct_answer, explanation, sort_order, created_at, updated_at`. No source page, no checked date. `updated_at` changes on any edit, so it is not a checked date.
- The study bank source files are in `src/data/`, one per core product (for example `src/data/proAchieverStudyBank.ts`).

## What to build

1. Add `source_ref text` (brochure or policy document and page, for example "PRO Achiever 3.0 brochure p.4") and `checked_at date` to `question_bank_questions`. Needs a migration. Regenerate `src/integrations/supabase/types.ts` and add both fields to `QuestionBankQuestion` in `src/types/questionBank.ts`.
2. Add the two fields to the select in `ScrollPage.tsx` and to `questionCard` in `src/features/scroll/feed.ts`.
3. Show them in `CardFooter` for study bank question cards: "PRO Achiever brochure p.4, checked 2026-12". When `checked_at` is over 12 months old or empty, show "not checked" in muted text.
4. Fill the fields for `product-facts` rows first, product by product, from the study bank source files.

## Done when

- A product-facts question card shows its brochure page and checked month.
- A row with no `checked_at` shows "not checked" instead of a date.
- The share of product-facts rows with a source is visible in one query.
