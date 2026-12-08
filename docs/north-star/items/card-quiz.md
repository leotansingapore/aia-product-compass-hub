# Answer a question in one tap and see the right answer and why straight away

Status: have

Phase: 1 (A feed worth opening)

Area: Cards

## What the reference does

- Imprint (4.8 from 63K ratings) puts a "TRUE OR FALSE?" card inside the lesson, then a Correct or Incorrect overlay that shows the right answer: https://refero.design/flows/5636 . ScreensDesign notes that wrong answers get no detailed explanation: https://screensdesign.com/showcase/imprint-learn-visually
- Eleven of the 26 reference apps put a recall check inside the flow; none publishes an "every N cards" rate.
- Adesope et al. (2017, 272 effects, 15,472 participants): testing g = 0.70, and multiple choice was the most effective format: https://doi.org/10.3102/0034654316689306
- Corrective feedback (the right answer) is what lets hard questions pay off; right or wrong alone is not reliably better than nothing: https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/
- Timing: lab studies with 5 to 7 day tests favour delayed feedback, applied studies favour immediate, partly because delayed feedback is often ignored: https://www.ou.edu/memorylab/pdfs/SmithKimball_2010_LearningFromFeedback_ms.pdf . The digest's rule: immediate answer plus one-line why, with the delay coming from spaced re-asks.
- Roediger and Karpicke (2006): testing beat restudy at 2 days (68% against 54%) and 1 week (56% against 42%): https://pubmed.ncbi.nlm.nih.gov/16507066/

## What the academy has today

- Two kinds of question card, both built in `src/features/scroll/feed.ts`: `questionCard` turns a `question_bank_questions` row (`supabase/migrations/20260414220000_question_bank_questions.sql`) into a card (question, `options`, `correct_answer`, `explanation`, category and product label), and `lessonQuestionCard` turns a Product Mastery lesson's quiz question (`QuizQuestion`, loaded with `loadDay`) into the same card, tagged "Day N".
- `QuestionView` in `src/pages/ScrollPage.tsx`: one tap picks an option, the right option turns green, a wrong pick turns red, and the explanation shows on the card. A miss says "Not quite. This one comes back in a few cards."; a right answer says "Right.", or "Right. N in a row." from 2 in a row. The footer names the source ("<product> study bank" or "Product Mastery, day N").
- Only `bank_type = 'study'` rows are used.

## What to build

1. Nothing for phase 1.
2. Cards with an empty explanation show only green and red. Count the study rows with a query on `question_bank_questions` and the lesson questions with no explanation in their markdown, then fill the gaps in the study bank source files and the lesson days, so every card shows a why.

## Done when

- Every study row and lesson question in the feed has a non-empty explanation (a query and a markdown check both find 0 empty).
- Tapping an option shows green, red and the why in one step, with no extra tap.
