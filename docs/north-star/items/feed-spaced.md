# Questions I got wrong come back tomorrow, in 3 days and in a week, on any device

Status: partial

Phase: 2 (It remembers what you missed)

Area: The feed

## What the reference does

- Testing a day or more later gives g = 0.69 against 0.41 for tests under a day (Adesope et al. 2017, 272 effects, 15,472 participants): https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/ and https://doi.org/10.3102/0034654316689306
- Distributed practice d = 0.85 and practice testing d = 0.74, the two largest of ten techniques (Donoghue and Hattie 2021, 242 studies): https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full
- Roediger and Karpicke (2006): restudy won at 5 minutes (81% against 75%), testing won at 2 days (68% against 54%) and 1 week (56% against 42%): https://pubmed.ncbi.nlm.nih.gov/16507066/
- Cepeda et al. (2008, over 1,350 participants): the best gap is about 20 to 40% of the test delay for a 1-week delay and 5 to 10% for a 1-year delay; too long costs little, too short costs more: https://pubmed.ncbi.nlm.nih.gov/19076480/
- The digest's schedule: Leitner boxes at 1, 3, 7, 14 and 30 days, a miss to box 1, a right answer up one box, due reviews before new cards. Retention target about 90% (Anki FSRS default): https://docs.ankiweb.net/deck-options.html
- Upgrade path once there is data: Duolingo's half-life regression cut prediction error by over 45% and raised daily engagement by 12% in a live test: https://aclanthology.org/P16-1174/ and https://blog.duolingo.com/how-we-learn-how-you-learn

## What the academy has today

- The prototype keeps a box per question (a study bank uuid, or a lesson question id `pm-<product>-<day>-<index>`) in `localStorage` key `scroll.boxes` (`useLocalStorage` in `src/pages/ScrollPage.tsx`). `grade()` and `BOX_DAYS = [1, 3, 7, 14, 30]` live in `src/features/scroll/feed.ts`; `buildFeed` serves due questions first. This browser only.
- Question banks keep a separate mistakes list: `src/pages/ReviewBank.tsx` with `useReviewBank` from `src/lib/questionBankStore.ts`. It writes `localStorage` first and mirrors to `qb_review_bank` and `qb_attempts` (created in `supabase/migrations/20260722095223_question_bank_history.sql`), so it does follow the user across devices, but it has no schedule.
- `user_question_progress` (created in `supabase/migrations/20260414151730_d4df8caa-acd3-4cf3-a339-0a4d47fa6c6f.sql`) holds per user and question: `consecutive_correct`, `mastered`, `total_attempts`, `total_correct`, `last_correct`, `last_answered_at`. No box, no due date. Its `question_id` references `question_bank_questions`, so the Product Mastery lesson questions in the feed cannot have a row.
- SM-2 exists only for concept cards: `src/hooks/useSpacedRepetition.ts`.

## What to build

1. Add `leitner_box smallint` and `due_at timestamptz` to `user_question_progress`, with an index on `(user_id, due_at)`, and give lesson questions a home in the same migration (a text `card_key` column or a separate table keyed by user and card key). Needs a migration. Regenerate `src/integrations/supabase/types.ts`.
2. In `ScrollPage.tsx`, when topics are applied, read the user's rows for the questions in the pool (one query, chunked so the `.in()` list stays short) and build `Boxes` from them instead of `scroll.boxes`.
3. On answer, upsert the row with the new box and due date from `grade()`, plus the counters from `computeNextQuestionProgress` in `src/hooks/useQuestionProgress.tsx`. Update local state only after the write confirms, per the repo's write rule.
4. One-time: on first load, merge any `scroll.boxes` entries into the table, then stop reading the key.
5. Show due count on the topic picker ("6 reviews due").

## Done when

- A question missed on a laptop is due tomorrow on the phone signed into the same account.
- Due reviews come before unseen questions (unit test on `buildFeed` already covers the order).
- No `scroll.boxes` read remains after the merge.
