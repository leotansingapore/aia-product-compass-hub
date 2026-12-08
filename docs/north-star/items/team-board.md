# My manager sees who in the team learned what in the feed

Status: missing

Phase: 5 (Open to the team)

Area: The team

## What the reference does

- No feed app ranks a team against itself. Leaderboards match strangers by habit and time zone (Duolingo: https://blog.duolingo.com/duolingo-leagues-leaderboards/ ).
- The reference digest's suggestion: a sales team can compete inside its own agency, with the manager seeing who learned what.

## What the academy has today

- `src/pages/Leaderboard.tsx` renders `AssignmentTracker` (`src/components/leaderboard/AssignmentTracker.tsx`, data from `src/hooks/useAssignmentTracker.ts`) for admins only (`enabled={admin}`). It tracks First 60 Days assignment submissions and drafts per learner.
- Nothing about the feed reaches it. `user_question_progress` keeps only `last_answered_at` per question, so "answers this week" cannot be counted exactly from it.

## What to build

1. An answer log: `scroll_answers (id, user_id, card_key text, correct boolean, topic text, answered_at timestamptz)` with owner insert and admin read RLS. Needs a migration. team-peers and app-measure can read the same rows.
2. Write one row per answer from `answer()` in `src/pages/ScrollPage.tsx`, fire-and-forget like `trackEvent`, never blocking the swipe.
3. Add a feed section to the admin tracker: per learner this week, answers, accuracy, and top topics, from one grouped query (or a security-definer function if RLS makes the group query slow).
4. Reuse the tracker's existing learner list and name lookup; do not add a second roster.

## Done when

- An admin on `/leaderboard` sees each learner's feed answers, accuracy and topics for the current week.
- A learner who has not used the feed shows zero, not a missing row.
- Non-admins cannot read other learners' rows (RLS test).
