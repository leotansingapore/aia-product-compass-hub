# Get a clear 'done for today' card with my score, with the option to keep going

Status: have

Phase: 1 (A feed worth opening)

Area: Coming back

## What the reference does

- How-To Geek (2025-07-08) valued that these apps are "not addictive enough to keep me on my phone for a very long time, so I get my learning dose for the day and walk away": https://tech.yahoo.com/apps/articles/replaced-doomscrolling-learning-using-free-120017204.html
- Most feeds are endless or end at a paywall: WikiTok is infinite with no stop (https://www.tubefilter.com/2025/02/11/wikitok-tiktok-wikipedia-scrolling-learning-project-isaac-gemal/ ); Nibble's lessons trigger the paywall (https://ixd.prattsi.org/2026/02/design-critique-nibble-android-app/ ).
- Instagram's "You're all caught up" (2018) appears once you have seen every post from the last 2 days: https://about.instagram.com/blog/announcements/introducing-youre-all-caught-up-in-feed
- TikTok's under-18 default is 60 minutes a day, with a prompt after 100 minutes if turned off: https://www.npr.org/2023/03/01/1160317717/tiktok-teens-screen-time-limit-mental-health . The digest suggests a 30-minute soft cap (its own default).
- Guardrails from the digest: a visible caught-up end state, and no feed past due reviews without a deliberate "keep going" tap.

## What the academy has today

- In `answer()` in `src/pages/ScrollPage.tsx`, when today's answered count reaches `DAILY_GOAL`, a `done` card is inserted after the current card.
- `DoneView` shows the score, "That is today's 10. Missed ones come back tomorrow. You can stop here, or keep going.", a Keep going button and a way to change topics.

## What to build

1. Nothing for phase 1.
2. Optional: a second done card at the 30-minute soft cap the digest suggests, with the same Keep going.

## Done when

- The 10th answer of the day is followed by the done card with the right and answered counts.
- Keep going moves to the next card; the done card does not appear again that day.
