// northStar - the spec rendered at /north-star (Leo's sign-ins only): a feed in
// the academy where advisers learn by scrolling, on the topics they pick (Leo,
// 2026-12-08: "people can just learn by doom scrolling ... think of what engages
// people with extremely short attention spans").
//
// Built from two research digests in docs/north-star/research/ (26 learning-feed
// apps; the attention and learning-science evidence) against origin/main
// e5e849d8. The 33 gaps were ranked with Jev before any card was written.
//
// Keep it current: when work ships, flip the item's `status` and `ours` line in
// the same commit. Ids are URL anchors (/north-star#feed-retry): never rename one.
// The depth behind each card is docs/north-star/items/<id>.md.

export type NsStatus = 'have' | 'partial' | 'missing'

export type NsArea = 'feed' | 'cards' | 'topics' | 'habit' | 'team' | 'app'

export interface NsItem {
  id: string
  area: NsArea
  title: string
  status: NsStatus
  /** Build order, see NS_PHASES. */
  phase: number
  /** The app or study the `theirs` line describes. */
  ref: string
  /** What the reference does, with its numbers. */
  theirs: string
  /** What the academy has today, and where it lives. */
  ours: string
  /** What to build to close the gap. */
  build: string
}

export const NS_AREA_ORDER: NsArea[] = ['feed', 'cards', 'topics', 'habit', 'team', 'app']

export const NS_AREAS: Record<NsArea, { label: string; hint: string }> = {
  feed: { label: 'The feed', hint: 'What comes next, and why.' },
  cards: { label: 'Cards', hint: 'One idea or one question per screen.' },
  topics: { label: 'Topics', hint: 'What the learner chose to see.' },
  habit: { label: 'Coming back', hint: 'A reason to open it tomorrow, and a place to stop today.' },
  team: { label: 'The team', hint: 'Learning beside the people you sell with.' },
  app: { label: 'Getting there', hint: 'Who can open it, from where.' },
}

export const NS_THESIS = [
  'Short feeds hold attention because the next thing starts at once, fills the screen and asks for no decision. Scrolling alone teaches little: people forget what they watched. What turns a feed into learning is answering, a one-tap question every few cards, the right answer and the reason straight after, and the misses coming back a few cards later, then tomorrow, then next week.',
  'The apps that keep learners at scale (Imprint, Nibble, Headway, Deepstash, Duolingo) are not endless feeds. They pair short cards with a quiz inside the flow, a daily goal and a streak. The pure doom-scroll learning apps of 2025 and 2026 have 1 to 88 ratings each. So our feed scrolls like TikTok and stops like Duolingo: a goal for today, a clear done card, and the option to keep going.',
  'The academy already holds the cards. About 2,800 checked study questions across 27 products, 27 objections with approaches and scripts, 293 real cases and a one-line idea on 32 of the 33 cheat sheets. Nothing has to be written to start: the work is the order they arrive in, and what happens after each answer.',
  'What no learning feed does and ours can: put the missed product fact back in the feed, show where each fact comes from, let an adviser practise the reply to a client, aim the feed at a CMFAS exam date, and rank a team against itself, not strangers.',
]

export const NS_PHASES: { n: number; title: string; goal: string }[] = [
  { n: 1, title: 'A feed worth opening', goal: 'Pick topics, then swipe a full-screen feed of questions, objections, ideas and cases, with the answer and why after every tap, misses back a few cards later, and a done card when today\'s goal is met. Leo\'s sign-ins only.' },
  { n: 2, title: 'It remembers what you missed', goal: 'Reviews, saves and the streak live on the account, so they follow the adviser across devices, and feed answers count on the leaderboard.' },
  { n: 3, title: 'It teaches, not only tests', goal: 'Guess before the fact, a model reply then your turn, concepts in short runs, harder questions as you get them right, and more of what you engage with.' },
  { n: 4, title: 'It fits an adviser\'s week', goal: 'A line to use in today\'s meeting, the feed aimed at a CMFAS date, and only what the learner\'s tier can open.' },
  { n: 5, title: 'Open to the team', goal: 'Every learner reaches it from the bottom bar, sees how others answered, shares a card, and the manager sees who learned what.' },
]

export const NS_ITEMS: NsItem[] = [
  // The feed
  {
    id: 'feed-full', area: 'feed', phase: 1, status: 'have',
    title: 'Swipe a full-screen vertical feed that never waits to load the next card',
    ref: 'TikTok, Google speed study',
    theirs: 'One item fills the screen and the next starts at once. Google found 53% of mobile visits are abandoned when a page takes over 3 seconds.',
    ours: '/scroll: a full-height scroll-snap feed. Every card for the chosen topics is fetched once when the feed opens, so a swipe never waits on the network.',
    build: 'Done in the prototype. Move to the account-backed queue in phase 2 without adding a fetch per swipe.',
  },
  {
    id: 'feed-mix', area: 'feed', phase: 1, status: 'have',
    title: 'Never get more than two read-only cards in a row before something to answer',
    ref: 'Testing-effect research',
    theirs: 'Interpolated questions every few minutes of a lecture cut mind wandering and raised recall (Szpunar 2013). The research rule: a one-tap answer card every 3 to 5 cards, about every 45 to 60 seconds.',
    ours: 'The feed builder (src/features/scroll/feed.ts) puts a question after at most two idea or case cards, while questions are left. A choice with no questions, such as Big ideas alone, is all read-only cards.',
    build: 'Done in the prototype, covered by its unit test.',
  },
  {
    id: 'feed-retry', area: 'feed', phase: 1, status: 'have',
    title: 'A question I got wrong comes back a few cards later',
    ref: 'Leitner system, retrieval research',
    theirs: 'None of the six large feed apps changes the feed after a wrong answer. The research rule: a missed item returns after about 5 cards, and a miss drops it to the first box.',
    ours: 'A wrong answer puts the same question back 5 cards later in the feed.',
    build: 'Done in the prototype.',
  },
  {
    id: 'feed-spaced', area: 'feed', phase: 2, status: 'partial',
    title: 'Questions I got wrong come back tomorrow, in 3 days and in a week, on any device',
    ref: 'Leitner, spacing meta-analyses',
    theirs: 'Testing a day or more later gives g = 0.69 against 0.41 for same-day tests; spacing d = 0.85. The schedule: 1, 3, 7, 14 and 30 days, due reviews before new cards.',
    ours: 'The prototype keeps a Leitner box per question in this browser (1, 3, 7, 14, 30 days) and serves due reviews first. Question banks keep a separate mistakes list (ReviewBank, qb_review_bank) with no schedule; real SM-2 exists only for concept cards (useSpacedRepetition).',
    build: 'Store the box and due date per user and question in a table (or reuse user_question_progress with two columns), read due rows when the feed opens. Needs a migration.',
  },
  {
    id: 'feed-adapt', area: 'feed', phase: 3, status: 'missing',
    title: 'The feed shows more of the topics I engage with and less of what I skip',
    ref: 'TikTok, Deepstash',
    theirs: 'TikTok ranks on completion and re-watch; Deepstash on reads and saves. Three cheap signals are enough: a skip under 1.5 seconds is a weak no, a dwell of half the read time is a read, and about 10% of cards explore.',
    ours: 'Nothing. The prototype shuffles within the chosen topics.',
    build: 'Log dwell per card, weight each topic by reads minus fast skips, keep 10% random.',
  },
  {
    id: 'feed-level', area: 'feed', phase: 3, status: 'missing',
    title: 'Questions get harder when I keep getting them right',
    ref: 'Elevate, Brilliant, the 85% rule',
    theirs: 'Four of the 26 apps adapt difficulty. Learning is fastest at about 85% correct (Wilson 2019).',
    ours: 'Question bank rows have no difficulty. Study and exam banks are separate (bank_type).',
    build: 'Serve study rows first and exam rows once the learner is above 85% on a topic; drop back under 70%.',
  },
  {
    id: 'feed-threads', area: 'feed', phase: 3, status: 'missing',
    title: 'A concept arrives as a short run of 3 to 5 cards instead of random jumps',
    ref: 'Short-video learning studies',
    theirs: 'Random topic jumps leave an illusion of learning (PsyPost on short videos). The rule: teach one concept as a run of 3 to 5 cards, interleave only in review.',
    ours: 'Lessons already run in order (First 60 Days, Product Mastery). The feed mixes cards one by one.',
    build: 'Group cards by product and category into runs; interleave only the due reviews.',
  },

  // Cards
  {
    id: 'card-quiz', area: 'cards', phase: 1, status: 'have',
    title: 'Answer a question in one tap and see the right answer and why straight away',
    ref: 'Imprint, testing-effect meta-analysis',
    theirs: 'Imprint puts a true or false check inside the lesson. Multiple choice was the most effective format in Adesope 2017; feedback with the correct answer and a reason beats a bare red X.',
    ours: 'Question cards from the study banks: one tap, then the right option turns green, a miss turns red, and the explanation shows on the card.',
    build: 'Done in the prototype.',
  },
  {
    id: 'card-objection', area: 'cards', phase: 1, status: 'have',
    title: 'See a client objection, think of my reply, then flip to the approach and script',
    ref: 'Worked-example research',
    theirs: 'No feed app has the learner answer a client. Generating an answer before seeing it (errorful generation) helps it stick.',
    ours: 'Objection cards from the 27 curated objections (the 12 generated ones still hold a placeholder approach, so they stay out): the line first, a tap shows the approach, one script and what to watch out for.',
    build: 'Done in the prototype.',
  },
  {
    id: 'card-idea', area: 'cards', phase: 1, status: 'have',
    title: 'Read one key idea per card in under 10 seconds',
    ref: 'Deepstash, reading-speed research',
    theirs: 'Deepstash (103K ratings) serves one idea per card. A mobile post gets about 1.7 seconds; reading runs about 4 words a second, so a body of 40 words or less.',
    ours: 'Idea cards from the 33 cheat sheets, linking to the sheet: 32 give their "one idea" line, appointment setting gives its first paragraph.',
    build: 'Done in the prototype.',
  },
  {
    id: 'card-case', area: 'cards', phase: 1, status: 'have',
    title: 'Read a real client case in one card: who, what they needed, what was sold',
    ref: 'Case Vault',
    theirs: 'Stories are what the reference apps cannot have: none of them is built on the learner\'s own team\'s sales.',
    ours: 'Case cards from the 293 Case Vault cases: the headline, the prospect and the anchor, linking to the full case.',
    build: 'Done in the prototype.',
  },
  {
    id: 'card-source', area: 'cards', phase: 1, status: 'partial',
    title: 'See where each product fact comes from and when it was checked',
    ref: 'doomscroll: Learn Code',
    theirs: 'Only one small app links each card to its exact source. Complaints about shallow or AI-sounding cards are common in Deepstash and Imprint reviews.',
    ours: 'Every card names where it came from (the product\'s study bank, the objection library, Case Vault, the cheat sheet). No checked date exists on question rows.',
    build: 'Add the brochure page and a checked date to question bank rows; show both on the card.',
  },
  {
    id: 'card-predict', area: 'cards', phase: 3, status: 'missing',
    title: 'Guess a product fact before the card teaches it',
    ref: 'Prequestion meta-analysis',
    theirs: 'Asking about a fact before teaching it improves memory for that fact, g = 0.54, but not for anything else, g = 0.04 (St. Hilaire 2023).',
    ours: 'Nothing.',
    build: 'Turn a product-facts row into a guess card followed, two cards later, by the fact card.',
  },
  {
    id: 'card-your-turn', area: 'cards', phase: 3, status: 'missing',
    title: 'Pick the best reply to a client after seeing a model reply',
    ref: 'Worked-example and fading research',
    theirs: 'A worked example followed by a similar problem to solve beats solving alone for novices.',
    ours: 'Objection cards show the model reply only. The roleplay and objection-handling question rows exist (424 and 294 study rows).',
    build: 'After an objection card, serve an objection-handling question on the same family.',
  },
  {
    id: 'card-today', area: 'cards', phase: 4, status: 'missing',
    title: 'Turn a card into a line to use in today\'s client meeting',
    ref: 'Uptime',
    theirs: 'Only Uptime of the 26 apps asks for a real-world action after a lesson.',
    ours: 'Nothing.',
    build: 'A "Use it today" button on script and objection cards that copies the line, then asks the next morning whether it was used.',
  },
  {
    id: 'card-drawing', area: 'cards', phase: 3, status: 'missing',
    title: 'See the hand-drawn concept drawing that explains an idea',
    ref: 'Mayer multimedia principles',
    theirs: 'Pictures help only when they carry the idea; decorative images hurt.',
    ours: '292 concept drawings sit in public/case-vault/concepts and 57 concept cards in concept_cards.',
    build: 'Show the case\'s first drawing on its card and add concept cards as picture cards.',
  },

  // Topics
  {
    id: 'topic-pick', area: 'topics', phase: 1, status: 'have',
    title: 'Pick the topics I want in one screen and see the first card straight away',
    ref: 'Imprint, Nibble, Deepstash, Headway',
    theirs: 'Eleven of the 26 apps ask for topics first. The four big ones run a 25 to 41 step quiz and a paywall before the first card, 3 to 4 minutes in.',
    ours: 'One screen of topic chips (each core product and each selling skill); Start shows the first card.',
    build: 'Done in the prototype.',
  },
  {
    id: 'topic-switch', area: 'topics', phase: 1, status: 'have',
    title: 'Change my topics without leaving the feed',
    ref: 'TidBit',
    theirs: 'TidBit drops a topic with a swipe. The rule: zero decisions inside the feed, the picker one tap away.',
    ours: 'A Topics button over the feed reopens the picker with the current picks.',
    build: 'Done in the prototype.',
  },
  {
    id: 'topic-sources', area: 'topics', phase: 1, status: 'partial',
    title: 'Each topic also pulls in lesson quiz questions and real case stories, not just product questions',
    ref: 'The academy\'s own content',
    theirs: 'A topic in Headway or Imprint is one course. Ours can draw on every place a topic is taught.',
    ours: 'A product topic pulls its study questions and its cases. Cheat-sheet ideas come only from the Big ideas topic. The 1,187 lesson quiz questions are not in yet.',
    build: 'Tag lesson quiz questions by product from their day tags and add them to the pool.',
  },
  {
    id: 'topic-tier', area: 'topics', phase: 4, status: 'missing',
    title: 'Only see cards from content my access level can open',
    ref: 'The academy\'s tiers',
    theirs: 'Not a reference feature: the academy gates question banks, cases and the tracks by tier.',
    ours: 'The prototype is Leo-only and ignores tiers. Explorer can open only First 14 Days and two cheat-sheet sections.',
    build: 'Filter each source by useFeatureAccess before it enters the pool.',
  },

  // Coming back
  {
    id: 'habit-goal', area: 'habit', phase: 1, status: 'have',
    title: 'See today\'s goal fill up as I swipe',
    ref: 'Duolingo',
    theirs: 'Daily goal, streak, freezes and leagues are the retention set every feed app copies from Duolingo. The rule: a goal ring and topic mastery, never a feed-length bar.',
    ours: 'A ring at the top fills with each answer toward a daily goal of 10.',
    build: 'Done in the prototype.',
  },
  {
    id: 'habit-done', area: 'habit', phase: 1, status: 'have',
    title: 'Get a clear \'done for today\' card with my score, with the option to keep going',
    ref: 'Instagram "You\'re all caught up", How-To Geek review',
    theirs: 'A reviewer valued that these apps let you "get my learning dose for the day and walk away". Most feeds end only at a paywall.',
    ours: 'At the goal the feed shows a done card with the score and Keep going.',
    build: 'Done in the prototype.',
  },
  {
    id: 'habit-saved', area: 'habit', phase: 2, status: 'partial',
    title: 'Save a card and find it again later',
    ref: 'Imprint, Deepstash, Headway',
    theirs: 'Eight of the 26 apps keep a saved library; Imprint saves automatically.',
    ours: 'A Save button on each card, and a Saved topic on the picker, in this browser only. Bookmarks (user_bookmarks) hold product ids only.',
    build: 'Store saved card ids on the account.',
  },
  {
    id: 'habit-streak', area: 'habit', phase: 2, status: 'missing',
    title: 'Keep a daily streak with any session, with two freezes for missed days',
    ref: 'Duolingo, Imprint',
    theirs: 'Twelve of the 26 apps keep a streak; Duolingo and Imprint ("STREAK FREEZES 0/2") protect it.',
    ours: 'profiles.streak_days moves only when XP is awarded, and only two screens award XP.',
    build: 'Award feed XP through the existing server function so the streak moves; add two freezes.',
  },
  {
    id: 'habit-points', area: 'habit', phase: 2, status: 'missing',
    title: 'My correct answers in the feed count on the academy leaderboard',
    ref: 'Duolingo leagues',
    theirs: 'Leagues match strangers by habit and time zone.',
    ours: 'get_learner_leaderboard counts 0.2 points per question answered correctly from user_question_progress.',
    build: 'Write feed answers to user_question_progress so they count with no change to the leaderboard.',
  },
  {
    id: 'habit-exam', area: 'habit', phase: 4, status: 'missing',
    title: 'Aim the feed at my CMFAS exam date',
    ref: 'Exam-prep study apps',
    theirs: 'Plans built from a test date exist only in non-feed study apps.',
    ours: 'CMFAS modules have videos; no CMFAS question bank is in this repo.',
    build: 'Needs a CMFAS question source first, then a date on the profile that raises those cards as it nears.',
  },

  // The team
  {
    id: 'team-peers', area: 'team', phase: 5, status: 'missing',
    title: 'After I answer, see how other advisers answered',
    ref: 'Social-proof research',
    theirs: 'Showing what others chose changes what people pick (Salganik 2006). Fake counters are out.',
    ours: 'Nothing aggregates answers per question.',
    build: 'Count real answers per option and show the split after the learner answers.',
  },
  {
    id: 'team-share', area: 'team', phase: 5, status: 'missing',
    title: 'Share a single card with a teammate by link',
    ref: 'Imprint, Headway, Deepstash',
    theirs: 'Six of the 26 apps have a share or invite loop.',
    ours: 'Topic links work; a single card has no link.',
    build: 'A card id in the URL that opens the feed on that card.',
  },
  {
    id: 'team-board', area: 'team', phase: 5, status: 'missing',
    title: 'My manager sees who in the team learned what in the feed',
    ref: 'The academy\'s leaderboard admin tab',
    theirs: 'No feed app ranks a team against itself.',
    ours: 'Leaderboard.tsx has an admin assignment tracker.',
    build: 'A feed column on the admin tracker: answers, accuracy and topics per learner this week.',
  },

  // Getting there
  {
    id: 'app-links', area: 'app', phase: 1, status: 'have',
    title: 'A link opens the feed on my chosen topics',
    ref: 'docs/deep-links.md',
    theirs: 'The academy rule: any state worth returning to goes in the URL.',
    ours: '/scroll?topics=gpp,objections opens the feed on those topics; the picker writes the same parameter.',
    build: 'Done in the prototype.',
  },
  {
    id: 'app-entry', area: 'app', phase: 5, status: 'missing',
    title: 'Open the feed in one tap from the bottom bar',
    ref: 'TikTok, Instagram',
    theirs: 'The feed is the first tab.',
    ours: 'Reached only by typing /scroll.',
    build: 'A Scroll tab in MobileBottomNav and TopNav once it opens to everyone.',
  },
  {
    id: 'app-open', area: 'app', phase: 5, status: 'missing',
    title: 'Every learner can use the feed, not just the owner',
    ref: 'The academy\'s tiers',
    theirs: 'Not a reference feature.',
    ours: 'Leo\'s two sign-ins only.',
    build: 'Lift the Leo gate once phases 2 and 4 hold (answers saved, tiers respected).',
  },
  {
    id: 'app-measure', area: 'app', phase: 5, status: 'missing',
    title: 'The academy owner sees answers, sessions and return rate for the feed',
    ref: 'Admin -> Product',
    theirs: 'Not a reference feature.',
    ours: 'feature_open fires for /scroll through the feature catalog; no answer events.',
    build: 'PostHog events scroll_answered and scroll_goal_met, and a row on Admin -> Product.',
  },
]
