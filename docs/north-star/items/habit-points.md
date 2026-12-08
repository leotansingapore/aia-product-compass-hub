# My correct answers in the feed count on the academy leaderboard

Status: missing

Phase: 2 (It remembers what you missed)

Area: Coming back

## What the reference does

- Duolingo leagues: a new weekly league every Sunday, 10 leagues, matched with "people who have similar study habits ... and who are in a similar time zone": https://blog.duolingo.com/duolingo-leagues-leaderboards/
- "Leaderboards single-handedly increased the time that people spent on Duolingo by 20%" (company-reported): https://techcrunch.com/?p=2145036
- Six of the 26 apps use XP, badges or leaderboards (Duolingo, Imprint, Brilliant, Mimo, Gizmo, Quizlet).
- Digest guardrail: no rewards detached from learning, so points come from correct answers, not from swipes.

## What the academy has today

- `get_learner_leaderboard` (latest weights in `supabase/migrations/20260805074500_restore_leaderboard_point_weights.sql`) gives 0.2 points per question answered correctly: it counts `user_question_progress` rows with `total_correct > 0`, per user.
- `user_question_progress` is written by `src/hooks/useQuestionProgress.tsx` (upsert on `user_id,question_id`, `computeNextQuestionProgress` for the counters). The question bank pages use it; the feed does not.
- The feed's answers live only in `localStorage` (`scroll.boxes`, `scroll.today`) in `src/pages/ScrollPage.tsx`.

## What to build

1. In `answer()` in `ScrollPage.tsx`, for study bank questions (keys `q:<uuid>`), upsert `user_question_progress` with the counters from `computeNextQuestionProgress` and `product_slug` from the row (carry it on the card: `questionCard` in `src/features/scroll/feed.ts` keeps only the product label today). This is the same write as feed-spaced step 3; build them together.
2. Show a short line on the done card: "Today's right answers count on the leaderboard."
3. No leaderboard change and no migration for this item; the leaderboard picks up the rows as they are.
4. The Product Mastery lesson questions in the feed (keys `q:pm-<product>-<day>-<index>`) have no `question_id`, so they do not count until feed-spaced gives them storage.

## Done when

- A study question first answered right in the feed adds 0.2 points on `/leaderboard` for that learner.
- Answering the same question right again adds nothing more (one row per question).
- The write updates local state only after it confirms.
