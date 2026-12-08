# Share a single card with a teammate by link

Status: missing

Phase: 5 (Open to the team)

Area: The team

## What the reference does

- Six of the 26 apps have a share or invite loop: Imprint guest pass, Headway, Deepstash, a WikiTok clone result card, Gizmo live games, Duolingo streak posts.
- Deepstash shares cards to WhatsApp and lets you follow other curators: https://apps.apple.com/us/app/id1445023295 and https://makeheadway.com/blog/deepstash-review (competitor). Imprint offers an invite-a-friend 7-day guest pass: https://screensdesign.com/showcase/imprint-learn-visually
- Imprint shows a comment, share and heart pill on every card: https://refero.design/screens/8e4fca75-def0-41d4-985d-753490ae706a

## What the academy has today

- Topic links work: `/scroll?topics=gpp,objections` (`parseTopics` in `src/features/scroll/feed.ts`, listed in `docs/deep-links.md`).
- A single card has no link. Case and idea cards link out to `/case-vault/<id>` and `/cheat-sheets/<section>/<slug>`, which are the full pages, not the card in the feed.

## What to build

1. Accept `?card=<key>` on `/scroll` (keys as today: `q:<uuid>`, `o:<id>`, `c:<id>`, `i:<section>/<slug>`). When present, build the feed with that card first, then the feed for the given topics (or the card's own topic when none is given). Validate the key against `ALL_TOPICS` sources and ignore unknown keys.
2. A Share button in `CardFooter` (`src/pages/ScrollPage.tsx`) uses the Web Share API where present and falls back to copying the link, with the toast after the copy succeeds.
3. A shared question card opens unanswered for the receiver.
4. Add the parameter to `docs/deep-links.md` in the same change. No migration needed.

## Done when

- Opening a shared link shows that exact card first.
- An unknown or malformed `card` value opens the normal feed with no error.
- The Share button works on a phone (share sheet) and on desktop (copied link).
