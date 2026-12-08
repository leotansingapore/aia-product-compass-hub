# Questions get harder when I keep getting them right

Status: missing

Phase: 3 (It teaches, not only tests)

Area: The feed

## What the reference does

- Four of the 26 apps adapt difficulty to performance: Doomersion (difficulty rises as you scroll; about 15k downloads in 2 weeks, 4.2 from 88 ratings: https://www.ycombinator.com/companies/doomersion and https://apps.apple.com/us/app/id6753957215 ), Elevate (4.8 from 549K ratings: https://apps.apple.com/us/app/id875063456 ), Brilliant (assessments adjust the plan, 4.7 from 34K: https://apps.apple.com/us/app/id913335252 ) and Quizlet's adaptive Learn mode (https://apps.apple.com/us/app/id546473125 ).
- Wilson et al. (2019): learning rate peaks at about 15.87% error, about 85% correct, for machine learners and simple perceptual tasks. The digest flags the step to adult study as speculation: https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579
- Learners misjudge difficulty: in Roediger and Karpicke the easy rereading felt better and worked worse: https://pubmed.ncbi.nlm.nih.gov/16507066/
- Digest rule: aim for about 85% correct; harder when over 95%, easier under 70% (the bounds are the digest's own).

## What the academy has today

- `question_bank_questions` (`supabase/migrations/20260414220000_question_bank_questions.sql`) has no difficulty column. It has `bank_type` (`study` or `exam`), and the feed reads only `study` rows (`.eq('bank_type', 'study')` in `src/pages/ScrollPage.tsx`).
- Exam rows exist per product (for example `src/data/proAchieverExamQuestions.ts` beside `src/data/proAchieverStudyBank.ts`).
- The feed's other questions, the Product Mastery lesson quizzes (`lessonQuestionCard` in `src/features/scroll/feed.ts`), have no level either.

## What to build

1. Treat `exam` rows as the harder level. In `ScrollPage.tsx`, fetch `bank_type in (study, exam)` for the chosen products.
2. Per topic, compute accuracy over the last 20 answers (from `user_question_progress` once feed-spaced ships, or from `scroll.boxes` until then).
3. In `feed.ts`, add a pure filter on the study bank part of the pool: under 85% serve study rows only; at or above 85% mix in exam rows; above 95% serve exam rows first; under 70% drop back to study rows. Lesson questions stay in at every level. Unit test the thresholds.
4. No migration needed.

## Done when

- A learner at 90% on a topic starts seeing exam rows for it.
- A learner under 70% sees study rows only.
- Thresholds are unit tested.
