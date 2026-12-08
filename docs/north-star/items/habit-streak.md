# Keep a daily streak with any session, with two freezes for missed days

Status: missing

Phase: 2 (It remembers what you missed)

Area: Coming back

## What the reference does

- Twelve of the 26 apps keep a daily streak (Imprint, Nibble, Headway, Duolingo, Uptime, Brilliant, Elevate, Mimo, Gizmo, Kinnu, Doomlearning, Studii). Two protect it: Duolingo freezes and weekend pass, and Imprint ("STREAK FREEZES 0/2"): https://refero.design/screens/52a202ca-3c10-47b8-9815-4f6f97d0c910
- Duolingo, company-reported: learners on a 7-day streak are 2.4 times more likely to come back the next day (https://blog.duolingo.com/improving-the-streak/ ) and 3.6 times more likely to finish their course; allowing up to 2 freezes raised daily active learners by 0.38% (https://blog.duolingo.com/how-duolingo-streak-builds-habit/ ).
- Separating the daily goal from the streak (any lesson keeps the streak) raised day-14 retention by 3.3% and learners on a streak by 10.5%: https://blog.duolingo.com/improving-the-streak/
- Criticism: a streak can be kept "without truly committing to learning" since one quick lesson counts: https://techcrunch.com/?p=2145036
- Digest guardrail: no loss-framed nags ("your streak will die").

## What the academy has today

- `profiles.streak_days` and `last_active_date` move only inside `apply_gamification_xp` (`supabase/migrations/20260802120000_server_side_xp_award.sql`): +1 when the last active day was yesterday, reset to 1 after a gap, unchanged on the same day. No freezes.
- `apply_gamification_xp` is revoked from clients. It runs only through `award_quiz_xp` and `award_page_visit_xp`, called from `src/hooks/useGamification.tsx`, whose only callers are `src/components/video-learning/VideoLearningInterface.tsx` (quiz completion) and `src/hooks/useProductDetail.ts` (page visit).
- The feed awards no XP, so a feed-only day does not move the streak.
- The feed's "Right. N in a row." line (`combo` in `src/pages/ScrollPage.tsx`) counts right answers in a row within one feed and resets on a miss or a new topic choice. It is not stored and is not a daily streak.

## What to build

1. When a learner's first feed answer of the day lands, call `award_quiz_xp` through `useGamification` with a fixed product id for the feed (for example `scroll-feed`). The function already refuses a second award for the same product id on the same local day, so the streak moves once a day. Check first that `quiz_attempts.product_id` accepts an id that is not in `products`.
2. Freezes: add `streak_freezes smallint default 2` to `profiles` and change `apply_gamification_xp` so a gap of exactly the number of missed days up to the freezes left keeps the streak and spends the freezes. Needs a migration. Refill rule (for example one freeze back per 7-day run) is Leo's call.
3. Show the streak and freezes in the feed top bar beside `GoalRing`, with no warning copy.

## Done when

- Answering one feed question on a new day moves `profiles.streak_days` by one.
- Missing one day with a freeze left keeps the streak and leaves one freeze.
- No streak message in the app uses loss-framed copy.
