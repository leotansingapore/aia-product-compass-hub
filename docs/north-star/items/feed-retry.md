# A question I got wrong comes back a few cards later

Status: have

Phase: 1 (A feed worth opening)

Area: The feed

## What the reference does

- None of the six large reference apps (Imprint, Nibble, Headway, Deepstash, WikiTok, Duolingo) documents changing the feed after a wrong answer. Spaced review lives in a separate flashcard area when it exists (Headway spaced repetition cards: https://screensdesign.com/apps/headway-daily-micro-learning/ ; Kinnu memory tracking: https://tech.yahoo.com/apps/articles/replaced-doomscrolling-learning-using-free-120017204.html ).
- The science digest's rule: re-ask a missed item in the same session after about 5 cards, then use Leitner boxes at 1, 3, 7, 14 and 30 days, and a miss drops the item to box 1. Leitner: https://en.wikipedia.org/wiki/Leitner_system . Anki's default learning steps are 1 minute and 10 minutes: https://docs.ankiweb.net/deck-options.html
- Kang et al. (2009): higher curiosity predicted better recall 1 to 2 weeks later, especially of answers the person had guessed wrong: https://pubmed.ncbi.nlm.nih.gov/19619181/

## What the academy has today

- In `src/pages/ScrollPage.tsx`, `answer()` calls `insertAfter(cards, index, copy, RETRY_GAP)` on a miss. `RETRY_GAP = 5` in `src/features/scroll/feed.ts`.
- The copy gets a new key (`<key>~<index>`) so it can be answered again; saving it saves the original.
- The miss also sets the Leitner box to 1 through `grade()` (see feed-spaced).

## What to build

1. Nothing for phase 1.
2. Optional: if the learner misses the re-ask too, insert it once more, then stop for the day (box 1 brings it back tomorrow).

## Done when

- Missing a question shows the same question 5 cards later in the same session.
- A unit test covers `insertAfter` at the end of the list (gap past the last card).
