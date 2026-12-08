# Never get more than two read-only cards in a row before something to answer

Status: have

Phase: 1 (A feed worth opening)

Area: The feed

## What the reference does

- Szpunar, Khan and Schacter (2013, PNAS, n = 48): short tests between segments of a 21-minute lecture cut mind wandering to 19% of probes against 39 to 41% without tests, and tripled note-taking (24% against 7 to 9% of slides). One lecture, one topic, so the digest flags it: https://pmc.ncbi.nlm.nih.gov/articles/PMC3631699
- Gloria Mark (UC Irvine): time on one screen before people switch fell to 47 seconds on average, median 40 seconds: https://www.universityofcalifornia.edu/news/cant-pay-attention-youre-not-alone
- Interactive features in instructional video: g = 0.52 (Ploetzner 2024): https://link.springer.com/article/10.1007/s11251-024-09693-5 . Embedded questions alone show mixed results: https://link.springer.com/article/10.1007/s10639-023-12303-5
- Eleven of the 26 reference apps put a recall check inside the flow (Imprint, Nibble, Deepstash, Headway and others). None publishes a fixed "every N cards" rate; the check sits at the end of a lesson or segment.
- The digest's derived rule (no source gives N for feeds): a one-tap answer card every 3 to 5 cards, about every 45 to 60 seconds, and about 1 card in 3 asking the learner to respond.

## What the academy has today

- `buildFeed` in `src/features/scroll/feed.ts` orders questions (due reviews, then unseen, then not yet due) and deals the other cards between them one, then two, at a time. Questions are a product's Product Mastery lesson questions and its study bank rows; the other cards are its cheat-sheet fact and idea cards. `dealByKind` deals facts and ideas in turn, so a product's many fact cards cannot bury its one idea.
- A fact card asks for a guess in the head ("Say your answer in your head, then check") but records nothing, so `buildFeed` counts it as read-only.
- Covered by `src/features/scroll/feed.test.ts`.
- Limit: the rule holds only while questions last. Every product topic brings questions, but Saved alone with only fact and idea cards saved gives a feed with no answer card.

## What to build

1. Nothing required for phase 1.
2. Optional: when the question pool runs out, end the feed with the done card or prompt the learner to add a product, instead of serving read-only cards with no answer card.
3. When card-predict and card-your-turn add new answerable kinds, count them as questions in `buildFeed` so the cadence holds.

## Done when

- The unit test asserts no run of more than two read-only cards while questions remain.
- A Saved only feed of fact and idea cards either includes questions or tells the learner it has none.
