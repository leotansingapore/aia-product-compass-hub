# Aim the feed at my CMFAS exam date

Status: missing

Phase: 4 (It fits an adviser's week)

Area: Coming back

## What the reference does

- Plans built from a test date exist only in a non-feed study app: Knowunity builds an exam plan from the test date, with voice recall and mock exams (4.7 from 20K ratings): https://apps.apple.com/us/app/id1484296272 . None of the six feed apps links what appears next to a licensing exam date.
- Cepeda et al. (2008): the best gap between sessions is about 20 to 40% of the test delay for a 1-week delay and 5 to 10% for a 1-year delay: https://pubmed.ncbi.nlm.nih.gov/19076480/ . The digest's own arithmetic: for an exam about 30 days away, gaps of roughly 3 to 7 days sit in that band.
- Testing a day or more before the test pays more (g = 0.69 against 0.41): https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/

## What the academy has today

- CMFAS modules are videos and a chatbot tutor: module data in `src/data/cmfasModuleData.ts`, routes `/cmfas-exams` and `/cmfas/module/:moduleId` in `src/App.tsx`.
- No CMFAS question bank is in this repo: no CMFAS rows in `src/data/` or in the migrations, and `question_bank_questions` has product slugs only.
- No exam date on `profiles`.

## What to build

1. Source first: a CMFAS question set per module (M9, M9A, HI, RES5), checked by someone licensed, loaded into `question_bank_questions` with a CMFAS `product_slug` per module, or into a new table. A new table needs a migration; rows in the existing table need only a data load.
2. Add `cmfas_exam_date date` and `cmfas_module text` to `profiles` and add both to the client `GRANT UPDATE` column list. Needs a migration.
3. Add a CMFAS topic per module beside `PRODUCT_TOPICS` in `src/features/scroll/feed.ts`, with its slug in `questionFilter`. The feed is product only since 2026-12-08, so these would be its only non-product topics: confirm with Leo before they ship.
4. In `buildFeed`, when an exam date is set and under 30 days away, cap the Leitner gaps for that module at about a quarter of the days left (inside Cepeda's band) and put that module's due reviews first. Unit test the cap.

## Done when

- A learner with an exam in 10 days sees that module's missed questions again within 2 to 3 days, not 7.
- With no exam date, the feed behaves as today.
- The cap is unit tested.
