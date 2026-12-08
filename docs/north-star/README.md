# North star: the scroll-to-learn feed

`/north-star` is the master spec for the scroll-to-learn feed at `/scroll`. It lists every outcome the feed should reach, what the academy has today for each one, and what to build next. It opens only for Leo's sign-ins: the page (`src/pages/NorthStar.tsx`) is wrapped in `LeoOnly` (`src/components/LeoOnly.tsx`), which checks `LEO_USER_IDS` in `src/lib/leoOnly.ts`. Everyone else sees the not-found page.

The page reads its filters from the URL (`?area=`, `?status=`, `?phase=`) and gives every item an anchor, so `/north-star#feed-spaced` lands on one item.

## Files

- `src/data/northStar.ts`: the source of truth. The thesis (`NS_THESIS`), the 5 phases (`NS_PHASES`), the 6 areas (`NS_AREAS`) and the 33 items (`NS_ITEMS`). Each item has an id, area, phase, status (have, partial or missing), title, ref, theirs, ours and build line. The page renders this file and nothing else.
- `docs/north-star/items/<id>.md`: one builder spec per item. What the reference does, with sources. What the academy has today, with file paths. What to build, step by step. When it is done.
- `docs/north-star/research/reference-apps.md`: the 26 reference apps and what each does, with sources.
- `docs/north-star/research/attention-and-learning-science.md`: the attention and learning research behind the thesis, with sources.
- `docs/north-star/leo.md`: Leo's request, verbatim.
- The feed itself: `src/features/scroll/feed.ts` (the feed builder, with tests in `feed.test.ts`) and `src/pages/ScrollPage.tsx` (the page at `/scroll`).

## Keeping it current

- When a build ships an item, change its `status` and its `ours` line in `src/data/northStar.ts` in the same commit as the code. Update `docs/north-star/items/<id>.md` (the "What the academy has today" section) in that commit too.
- A partial item that gains a piece keeps `partial` until every "Done when" line in its spec is true.
- Ids are link anchors (`/north-star#<id>`) and file names. Never rename one. If an item's scope changes, change its title, not its id.
- A new item gets a new id, a row in `NS_ITEMS` and a new file in `items/`. Add it to the table below.
- Facts in "What the reference does" come only from the research files. Add the source to the research file first, then cite it.
- A step that changes the database says "Needs a migration". Those steps need Leo's ok before they reach production.

## Items by phase

### Phase 1: A feed worth opening

| Id | Status | Item |
| --- | --- | --- |
| [feed-full](items/feed-full.md) | have | Swipe a full-screen vertical feed that never waits to load the next card |
| [feed-mix](items/feed-mix.md) | have | Never get more than two read-only cards in a row before something to answer |
| [feed-retry](items/feed-retry.md) | have | A question I got wrong comes back a few cards later |
| [card-quiz](items/card-quiz.md) | have | Answer a question in one tap and see the right answer and why straight away |
| [card-objection](items/card-objection.md) | have | See a client objection, think of my reply, then flip to the approach and script |
| [card-idea](items/card-idea.md) | have | Read one key idea per card in under 10 seconds |
| [card-case](items/card-case.md) | have | Read a real client case in one card: who, what they needed, what was sold |
| [card-source](items/card-source.md) | partial | See where each product fact comes from and when it was checked |
| [topic-pick](items/topic-pick.md) | have | Pick the topics I want in one screen and see the first card straight away |
| [topic-switch](items/topic-switch.md) | have | Change my topics without leaving the feed |
| [topic-sources](items/topic-sources.md) | partial | Each topic also pulls in lesson quiz questions and real case stories, not just product questions |
| [habit-goal](items/habit-goal.md) | have | See today's goal fill up as I swipe |
| [habit-done](items/habit-done.md) | have | Get a clear 'done for today' card with my score, with the option to keep going |
| [app-links](items/app-links.md) | have | A link opens the feed on my chosen topics |

### Phase 2: It remembers what you missed

| Id | Status | Item |
| --- | --- | --- |
| [feed-spaced](items/feed-spaced.md) | partial | Questions I got wrong come back tomorrow, in 3 days and in a week, on any device |
| [habit-saved](items/habit-saved.md) | partial | Save a card and find it again later |
| [habit-streak](items/habit-streak.md) | missing | Keep a daily streak with any session, with two freezes for missed days |
| [habit-points](items/habit-points.md) | missing | My correct answers in the feed count on the academy leaderboard |

### Phase 3: It teaches, not only tests

| Id | Status | Item |
| --- | --- | --- |
| [feed-adapt](items/feed-adapt.md) | missing | The feed shows more of the topics I engage with and less of what I skip |
| [feed-level](items/feed-level.md) | missing | Questions get harder when I keep getting them right |
| [feed-threads](items/feed-threads.md) | missing | A concept arrives as a short run of 3 to 5 cards instead of random jumps |
| [card-predict](items/card-predict.md) | missing | Guess a product fact before the card teaches it |
| [card-your-turn](items/card-your-turn.md) | missing | Pick the best reply to a client after seeing a model reply |
| [card-drawing](items/card-drawing.md) | missing | See the hand-drawn concept drawing that explains an idea |

### Phase 4: It fits an adviser's week

| Id | Status | Item |
| --- | --- | --- |
| [card-today](items/card-today.md) | missing | Turn a card into a line to use in today's client meeting |
| [topic-tier](items/topic-tier.md) | missing | Only see cards from content my access level can open |
| [habit-exam](items/habit-exam.md) | missing | Aim the feed at my CMFAS exam date |

### Phase 5: Open to the team

| Id | Status | Item |
| --- | --- | --- |
| [team-peers](items/team-peers.md) | missing | After I answer, see how other advisers answered |
| [team-share](items/team-share.md) | missing | Share a single card with a teammate by link |
| [team-board](items/team-board.md) | missing | My manager sees who in the team learned what in the feed |
| [app-entry](items/app-entry.md) | missing | Open the feed in one tap from the bottom bar |
| [app-open](items/app-open.md) | missing | Every learner can use the feed, not just the owner |
| [app-measure](items/app-measure.md) | missing | The academy owner sees answers, sessions and return rate for the feed |

Total: 12 have, 4 partial, 17 missing, out of 33.
