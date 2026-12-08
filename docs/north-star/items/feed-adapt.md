# The feed shows more of the topics I engage with and less of what I skip

Status: missing

Phase: 3 (It teaches, not only tests)

Area: The feed

## What the reference does

- TikTok's leaked "Algo 101" scores every candidate on predicted likes, comments, play time and plays and serves the highest: https://www.techtimes.com/articles/269024/20211206/tiktok-algo-101-leaked-document-tiktok-secret-algorithm-tiktok.htm . A WSJ test with 100 bots found the heaviest weights on time watched and rewatches: https://www.deeplearning.ai/the-batch/what-makes-tiktok-tick . TikTok says finishing a longer video is a strong signal: https://newsroom.tiktok.com/how-tiktok-recommends-videos-for-you/?lang=en
- Deepstash: "As you read and save ideas, we learn what resonates with you": https://apps.apple.com/us/app/id1445023295 . A competitor review says the feed repeats themes when you follow one or two categories: https://nibble-app.com/blog/deepstash-review (competitor).
- Five of the 26 apps learn from behaviour; only TikTok documents completion or watch time as a signal.
- Cheap signals from the science digest: expected read time = words / 4 seconds; a dwell under 1.5 seconds with no tap is a weak no; a dwell of at least half the read time is a read (Kuaishou counts over 50% of duration as positive): https://arxiv.org/pdf/2308.04086 . Over 3 times the read time means the phone was put down; ignore it (digest heuristic).
- About 10% explore cards: epsilon-greedy at 0.1 on Yahoo news lifted clicks to 4.71% against 4.14% for random: https://arxiv.org/pdf/2010.07283
- Topic weights start equal, move up on completes and right answers, down on fast skips, with a floor so no picked topic drops out (digest rule, no source).

## What the academy has today

- Nothing. `buildFeed` in `src/features/scroll/feed.ts` shuffles the chosen products' questions, and `dealByKind` shuffles their fact and idea cards; neither looks at behaviour.

## What to build

1. In `ScrollPage.tsx`, record dwell per card with an IntersectionObserver on each snap card (enter time, leave time). Compute expected time from word count.
2. Keep a weight per topic and card kind in `localStorage` (`scroll.weights`): +1 for a read or a right answer, -1 for a fast skip, floor at 0.2 of the start weight.
3. Add a pure `weightedOrder(cards, weights, rand)` to `feed.ts` that replaces the shuffle for new cards only (due reviews stay first), with 10% of slots drawn from picked topics at random. Unit test it.
4. Local weights are enough to start. Moving them to the account later: Needs a migration.

## Done when

- Fast-skipping every fact card for a session lowers the share of fact cards in the next build.
- No picked topic drops to zero cards.
- Unit test proves the 10% explore share over a seeded random run.
