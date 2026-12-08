# After I answer, see how other advisers answered

Status: missing

Phase: 5 (Open to the team)

Area: The team

## What the reference does

- Salganik, Dodds and Watts (2006, Science, 14,341 participants): showing download counts made outcomes more unequal and less predictable; quality only partly decided success: https://pdodds.w3.uvm.edu/research/papers/years/2006/salganik2006a.pdf
- The digest's reading: like counts make popular cards more popular regardless of teaching value, so show peer stats only as information after the learner answers ("62% of advisers picked B"), and never fake or inflated counters.
- Gizmo runs live quiz games with friends (https://techcrunch.com/2023/09/21/ai-startup-gizmo-funding-gamified-quizzes-flashcards-make-learning-fun/ ); none of the feed apps shows how peers answered one question.

## What the academy has today

- Nothing aggregates answers per option. `user_question_progress` keeps counters per user and question (`total_attempts`, `total_correct`, `last_correct`), not the option chosen. `qb_attempts` (`supabase/migrations/20260722095223_question_bank_history.sql`) keeps one row per quiz attempt with a `category_breakdown`, not per question.

## What to build

1. Create `question_option_counts (question_id uuid, option_index smallint, n integer, primary key (question_id, option_index))`, readable by signed-in users, writable only through a security-definer function `record_answer(p_question_id uuid, p_option smallint)` that increments one row. Needs a migration. This covers study bank rows; the Product Mastery lesson questions in the feed (ids `pm-<product>-<day>-<index>`) are not uuids, so they show no split unless the key becomes text.
2. Count only a learner's first answer per question (check `user_question_progress.total_attempts = 0` inside the function), so retries and re-asks do not inflate the split.
3. In `QuestionView` (`src/pages/ScrollPage.tsx`), after the answer, fetch the counts for that question and show the share per option ("41% picked this"). Hide the split until at least 20 answers exist.
4. Never show counts before the learner answers.

## Done when

- After answering, the card shows the real share per option once 20 or more advisers have answered.
- Answering the same question twice changes the counts once.
- No count is visible before an answer.
