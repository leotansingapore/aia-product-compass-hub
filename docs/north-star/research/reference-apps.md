# Reference apps: learning by scrolling

Collected 2026-12-08 for the "learn by doom scrolling" mode. Raw notes with long quotes: /private/tmp/claude-501/s/484917205310/scratchpad/research/reference-apps-raw.md (scratchpad, may be cleared).

Method: US App Store listings (ratings, descriptions, visible reviews, prices), Refero screens of real app flows, ScreensDesign teardown recordings (timestamps are from their screen recording), product sites, press, two design critiques. Source keys in [brackets] map to URLs in "Sources" at the end. "Not found" means I looked and the number was not published.

Bias warning: several reviews of one app are written by a competitor (the Nibble blog reviews Imprint and Deepstash; the Headway blog reviews Imprint and Deepstash). They are marked (competitor). ScreensDesign install and revenue figures are third-party estimates.

Not reached: Reddit threads (no Reddit results came back from search in this session, so no first-hand Reddit quotes). Fiveable not checked. Trustpilot pages returned 403.

## The short answer

- Leo's search ("learn by doom scrolling apps") mostly returns tiny 2025-2026 apps that copy the short-video feed: Doomlearning, Studii, SmartScroll, WikiTok clones, doomscroll: Learn Code, Doomersion. Their App Store rating counts are 1 to 88 [studii-as][smartscroll-as][wt-as1][wt-as2][doomersion-as].
- The apps that actually hold an audience at scale (Imprint 63K ratings, Deepstash 103K, Headway 117K, Nibble 47K) are not pure infinite feeds. They serve finite tap-through units of 2 to 15 minutes, put a quiz inside the flow, and wrap it in a daily goal plus streak [imp-as][ds-as][hw-as][nib-as].
- Deepstash is the one large app whose main screen really is a feed; Headway added a "Shorts" feed on top of its summaries [ds-hw][hw-as][hw-sd].
- Retention mechanics everyone copies come from Duolingo: daily goal, streak, freezes, weekly leagues [duo-mk][duo-lg][duo-hb].

## The 6 in depth

### 1. Imprint (visual tap-through lessons)

App Store: 4.8 from 63K ratings, #5 in Education [imp-as]. Google Play 3.1 and Trustpilot about 1.8 to 1.9 [imp-nb] (competitor).

Core unit
- A "chapter": "Complete a chapter in two minutes or less, in bite-sized sessions throughout your day" [imp-as]. "Each 'chapter' takes about two minutes" [imp-hw] (competitor).
- Card sequence in the first session: course cover card (title + instructor), unit cover card, lesson title / key idea card, then content slides with a top progress bar [imp-r2]. Lessons are "tap-forward stories with integrated animations" [imp-sd].
- First frame of a lesson: the course cover card, then a one-line key idea [imp-r2]. Before it: "Let's try one. Your first lesson will take less than a minute." [imp-r2]
- Words per card: not found.

Topic picking and onboarding
- "Which of these topics interest you?" with "(Select up to 5 to start. You can always explore more later.)"; six option cards visible on the screen [imp-rs-topic].
- Order: welcome, 2 to 3 onboarding slides, referral source, gender, age bracket, topics (multi-select), email opt-in, course-count slide, push permission, course chooser, start [imp-r1]. 20 steps to the first lesson in Refero's flow [imp-r1]; ScreensDesign counts 25 onboarding steps [imp-sd].
- Interests become goals such as "Build leadership skills" [imp-sd].
- Time to first card in the ScreensDesign recording: paywall at 02:25, tap-to-progress lesson at 03:38 [imp-sd].

Feed mechanics
- Horizontal tap, not vertical swipe: a first-run overlay says "Tap here to go back" (left half) and "Tap here to go forward" (right half) [imp-rs-hint].
- Bottom pill with comment, share, heart on every card [imp-rs-hint][imp-rs-card].
- Interaction: a "TRUE OR FALSE?" card inside the lesson, then a Correct/Incorrect overlay that shows the right answer [imp-r2]. Also "More" / "Less" answer buttons [imp-hw] (competitor). ScreensDesign notes wrong answers get no detailed explanation (05:02) [imp-sd].
- Question frequency: one true/false appears after the content slides of the first lesson [imp-r2]; a fixed "every N cards" rule was not found.

Retention
- "LESSON COMPLETED +25XP" with an XP line chart, then "Tap to start your streak!" [imp-r2].
- Daily challenge "learn for 10 minutes: 8/10"; badge progress "N lessons remain to earn the next badge" [imp-r2].
- Streak modal: week row with a flame on today, "CURRENT STREAK 1 DAY", "STREAK FREEZES 0/2", "CHALLENGES COMPLETE 0" [imp-rs-streak].
- Cards auto-save with a "Card Saved" toast, building a review deck with no effort (03:41) [imp-sd]. Tabs: Home, Courses, Library, Saved [imp-rs-streak].
- "Take challenging daily quizzes" [imp-as]. Push permission asked during onboarding [imp-r1]. Invite-a-friend 7-day guest pass [imp-sd].

Personalization: onboarding topics drive goals and a "personalized plan" [imp-sd]. Adaptation to dwell time, likes or wrong answers: not found.

Session design: finite. 2-minute chapters plus a 10-minute daily challenge [imp-as][imp-r2].

Reviews
- Praise: "I am a lifelong sufferer of ADD/ADHD, and I absolutely love the format ... I tend to get bored quickly when reading" (2023-12-19) [imp-as]. "Unlike cramming the information is retained" (2024-07-31) [imp-as]. "Perfect for ADHD brains" [imp-hw] (competitor).
- Complaints: "Superficial summaries"; "Billing nightmares" [imp-hw] (competitor). "Most negative reviews point to renewal charges landing right after a user believed they'd already canceled" [imp-nb] (competitor). ScreensDesign: "The onboarding flow is very long, which could be a point of drop-off" [imp-sd].

Monetization shaping UX: soft paywall with free trial, shown as the last onboarding step to "unlock the user's newly created 'personalized plan'", yearly marked "Save 48%" [imp-sd]. Yearly $74.99 to $99.99, monthly $15.99 [imp-as]. ScreensDesign estimate: 85,000 installs and $400,000 revenue a month [imp-sd].

### 2. Nibble (interactive bite-size lessons)

App Store: 4.3 from 47K ratings [nib-as].

Core unit
- "interactive 10-min lessons & quizzes" [nib-as]; site says bites run "from 1.5 min to 15 minutes" across text, video, audio, games and "chat with historical personalities" [nib-site].
- Interactive cards, e.g. a slider showing diameter vs circumference (03:55) and an animation unrolling a circle (04:16) [nib-sd].
- Lessons are "broken down into different pages, each page with a few sections that advance via 'continue' buttons or occasionally a quiz question" (review, 2024-01-15) [nib-as].

Topic picking and onboarding
- 35+ topics, 680+ content items; it "asks about your interests" and builds a path [nib-site]. How many topics are shown or must be picked: not found.
- 41 onboarding steps; the quiz runs 00:12 to 02:02 and includes real questions (pick the larger fraction with burger visuals, 01:21) and "We got your back" encouragement screens [nib-sd].
- Time to first card in the recording: paywall 02:45, upsell after purchase 03:19, "For you" dashboard 03:38, lesson 03:55 [nib-sd].

Feed mechanics
- "For You" page of tailored topics; "Familiar scrolling and swiping interactions ... commonly seen in social media" [nib-pratt].
- Inside lessons: continue buttons plus occasional quiz [nib-as]. "Every topic includes interactive questions that force your brain to retrieve information" [nib-site].

Retention
- Daily goal options "5, 10, or 15 minutes every day" [nib-as]. "1-day streak" screen right after the first lesson (04:56) [nib-sd]. "Return for a new Nibble each day" [nib-site].

Personalization: "tailors recommendations to the topics each user signals interest in during onboarding" [nib-site]. Behaviour-based adaptation: not found.

Session design: finite lessons sized to the moment ("match the depth to your day") [nib-site].

Reviews
- Praise: "It's the right amount of clicking and scrolling. I don't like scrolling so much that it feels like I'm just on a webp[age]" (2024-09-18) [nib-as].
- Complaints: continue buttons feel wrong "when idly scrolling" (2024-01-15) [nib-as]; "After dedicating a considerable amount of time completing a setup test, I was met with a surprise subscription requirement" (2023-10-31) [nib-as]; ads promised biology lessons that did not exist (2024-04-16) [nib-as].
- Design critique: lesson cards show no time estimate, so "every card requires tapping to discover whether a lesson fits the user's short window"; no search or filter; "lessons do not automatically resume from where the user left off" [nib-pratt].

Monetization shaping UX: "any attempt to engage with lessons or quizzes immediately triggers the paywall" [nib-pratt]. Annual price shown as a weekly cost (02:45) [nib-sd]. ScreensDesign estimate: 40,000 installs, $150,000 a month [nib-sd].

### 3. Headway (book-summary micro learning with a Shorts feed)

App Store: 4.6 from 117K ratings; "More than 50 million people" [hw-as].

Core unit
- Summaries "in less than 15 minutes" (1700+ titles) [hw-as]; a "Daily microlearning session ... tapping through a portion of bite-sized ideas" [hw-as].
- A separate feed: "Scroll through Shorts" [hw-as]; "Browse Shorts" appears at 08:56 in the recording, well after onboarding [hw-sd]. Length of a Short: not found.

Topic picking and onboarding
- 28 labelled screens before the paywall at 02:18: quizzes on goals, learning style, monthly goal, streak goal, notification time, a "Commitment Pact", "Content Selection" (01:25 to 01:35), "Building Your Plan" [hw-sd]. Number of topics: not found.
- Account creation after paywall (02:52), first summary 03:18 [hw-sd].

Feed mechanics: tap-through daily session [hw-as]; vertical Shorts feed [hw-as]. Their own blog says the feed "feels the same as scrolling through Instagram reels or TikTok vids" [hw-blog]. Question frequency: not found; quizzes are mentioned [hw-blog].

Retention: streak goal chosen in onboarding, notification time and "Notification Warmup", lock-screen widget and wallpaper, invite friend, spaced repetition cards, highlights, a "Distraction Blocker" [hw-sd][hw-as].

Personalization: "We pick every piece of bite-sized content according to your goals and needs" [hw-as]. Behavioural signals: not found.

Reviews: complaint about price, "$15 per month is ridiculous how pricy it is just to listen to summaries" (2025-03-23) [hw-as]. Praise from a non-reader: knowledge "locked away between two rectangle shaped pieces of hard cardboard" (2024-03-30) [hw-as].

Monetization shaping UX: trial timeline screen and paywall before any content [hw-sd].

### 4. Deepstash (idea-card feed)

App Store: 4.7 from 103K ratings, #3 in Education; "11 million+ people" [ds-as].

Core unit
- Idea card: "a short block of text, usually around 200 words or fewer. Each card condenses one specific point from a larger source, and you swipe through these cards" [ds-hw] (competitor).
- "short, visual notes ... Each idea is paired with stunning artwork" [ds-as]. Positioning: "Stop Scrolling Social Media -> Download Deepstash -> Use it for 5 min/day" [ds-as].

Topic picking and onboarding
- "Choose topics you care about: productivity, leadership, psychology, philosophy, marketing, and more" [ds-as]; "You pick a few interests ... and the app immediately builds a feed" [ds-hw] (competitor). Exact count: not found.
- 25 onboarding steps; account creation at 00:25 before any content; notification schedule set with a slider (01:24); paywall with 7-day trial at 02:22; first cards at 03:43 [ds-sd].

Feed mechanics
- "The main screen looks like a social feed" [ds-hw]. Swipeable cards, one point each (03:43) [ds-sd].
- "a short, scenario-based quiz immediately after a reading segment" (04:29) [ds-sd].

Retention: save ("stash") into collections, share to WhatsApp, follow other curators, referral (12:59) [ds-as][ds-hw][ds-sd]. Streak: not found.

Personalization: "As you read and save ideas, we learn what resonates with you ... We refresh your recommendations multiple times a day so you never run out of fresh ideas" [ds-as]. Downside: "if you only follow one or two categories, the daily feed can start repeating the same themes" [ds-nb] (competitor).

Session design: effectively infinite (200,000+ free ideas, refreshed daily) with a stated 5 min/day target [ds-as].

Reviews
- Praise: "Especially anyone with some ADHD ... I love the large print" (2020-08-21) [ds-as].
- Complaints: "the books I am interested in is all quite surface level and bland ... just a bunch of quotes with a very AI surface level ex[planation]" (2024-09-11) [ds-as]. "Can feel scattered: It is hard to build deep knowledge when you are jumping between unrelated ideas" [ds-hw] (competitor). A user quoted: "I don't need all the follow-up questions after a segment" [ds-hw] (competitor). "Idea cards are built for quick reading, not active recall" [ds-nb] (competitor).

Monetization shaping UX: free feed, Pro gates unlimited history, offline, audio, no ads; free saving is limited [ds-as][ds-nb]. ScreensDesign estimate: 600,000 installs, $840,000 a month [ds-sd].

### 5. WikiTok (the literal doom scroll, plus native clones)

Web original (wikitok.vercel.app, February 2025)
- Unit: full-screen image plus a short excerpt; "Read More" opens the full article [wt-tf]. One random article per scroll from "nearly-9.5 million" entries [wt-ps].
- No onboarding, no topic pick, no algorithm by design; the builder "pushed back against requests for an algorithm" [wt-aol][wt-ps].
- Scale: "around half a million people have interacted with the site" [wt-aol]. Built in "about an hour-and-a-half" with AI coding tools, "no backend" [wt-ps].
- Builder's read: "people are starting to get a little tired of curated algorithms" [wt-aol].

Native clones on the App Store add what the web version lacks [wt-as1]:
- "An endless vertical feed of bite-sized articles", "A feed that learns what you love", "Pick your interests", like, save, share, read-aloud with word highlighting, a "fresh quiz every day" (first questions free), and a shareable "Brain Rot Test" result.
- Traction is small: 1 rating [wt-as1]; another clone has 57 ratings at 4.1 [wt-as2].
- Review asks for exactly those missing pieces: "would be nice if you could select to see favorite subjects ... or if the snippets included pictures" (2025-02-08) [wt-as2].

Session design: infinite, no stop [wt-tf].

### 6. Duolingo (the retention engine every feed app borrows)

App Store: 4.7 from 5.7M ratings, #1 in Education [duo-as]. Not a feed; included because its mechanics are the reference for streaks, goals and leagues.

- Core unit: "quick, bite-sized lessons" [duo-as]; lesson length not found.
- Onboarding: asks why you are learning and offers a placement quiz (review, 2024-05-24) [duo-as]; learners "select a goal" for daily time, and meeting it daily keeps the streak [duo-mk].
- Streak numbers: 7-day streak learners are "2.4 times more likely to continue using Duolingo the next day" [duo-st] and "3.6 times more likely to complete their course" [duo-hb]. Allowing two freezes raised daily active learners by +0.38% [duo-hb]. A streak "wager" lifted Day-7 retention by +14%; a weekend pass made learners 4% more likely to return a week later [duo-mk].
- Leagues: new weekly league every Sunday, 10 leagues, matched with "people who have similar study habits ... and who are in a similar time zone" [duo-lg]. "Leaderboards single-handedly increased the time that people spent on Duolingo by 20%" [duo-tc].
- Hearts: lose one per mistake, locked out "for a few hours" when empty; "our most controversial feature to date" [duo-tc].
- Criticism: a streak can be kept "without truly committing to learning" since one quick lesson counts [duo-tc]. Another app's reviewer: "Duolingo is very aggressive. If you miss a lesson, he will kill your family" (2025-04-23) [bri-as].

## Long tail (breadth)

| App | Unit and feed | Notable mechanic | Signal |
|---|---|---|---|
| TikTok STEM feed | Short videos, vertical | Default-on for adults in US, UK, IE since Oct 2024 | 18% more STEM content, 200M views [tt-stem] |
| TikTok For You (mechanics only) | Vertical video | New users pick categories; no pick = popular feed; finishing a longer video is a strong signal | [tt-nr] |
| Uptime | 5-minute "Hacks" as text, audio or tap-through stories; three insights each | "Take action" section; save insights to boards | 4.7, 2.7K ratings; free = one daily hack chosen for you [up-as][up-tr] |
| Gizmo | AI flashcards and quizzes from your own notes | 15 lives a day, refill in 10 min or pay; live quiz games with friends | 4.8, 20K ratings; 12 onboarding steps [giz-as][giz-tc][giz-sd] |
| Brilliant | Interactive problem lessons | Assessments adjust the plan; XP and streak | 4.7, 34K ratings; reviewer misses easy review of past material [bri-as] |
| Elevate | 3 to 5 brain games a day | Adaptive difficulty, streak calendar | 4.8, 549K ratings [elv-as] |
| Blinkist | 15-minute summaries, text and audio | Daily pick from editors | 4.8, 160K ratings [bl-as] |
| Kinnu | 30-second reads, quizzes, flashcards on a topic map | Memory tracking that predicts forgetting | Free; certificates paid [htg] |
| Quizlet | Flashcards, adaptive Learn mode | Spaced repetition, audio from notes, study with friends | 4.8, 1.2M ratings [qz-as] |
| Knowunity | Exam plan built from test date | Voice recall, mock exams; 30M students | 4.7, 20K ratings; reviewers say a 2024 redesign lost the community [ku-as] |
| Speak | AI conversation practice | Speak out loud from day 1, instant feedback | 4.8, 69K ratings [speak-as] |
| Mimo | Short interactive coding lessons | Streaks, leaderboards, hearts | Review: hearts at "4 hours/heart" discourage [mimo-as] |
| Seekho | 3 to 5 minute vernacular videos | LLMs cluster content and users for recommendations | 25M MAU, Rs 199 a month [seekho] |
| Coursera Clips | 5 to 10 minute videos, about 200,000 | Enterprise, "in the flow of work" | [clips] |
| Reelly | Carousel "reels" of about a minute per topic | Follow topics, tap tags for related | Found via Reddit by How-To Geek writer [htg] |
| Doomersion | Short target-language videos | Difficulty rises as you scroll | ~15k downloads in 2 weeks; 4.2 from 88 ratings [doomersion-yc][doomersion-as] |
| Doomlearning, Studii | AI-generated one-screen cards / 2-minute swipe videos | Streak; Studii has a fast "Brainrot" and calm "Study" mode | No ratings shown / 1 rating [doomlearning-as][studii-as] |
| SmartScroll | Knowledge cards shown when a social-app limit hits | Interrupts other apps | 6 ratings; reviewer: pays $25/yr "while TikTok itself is free" [smartscroll-as] |
| doomscroll: Learn Code | Code cards from a GitHub repo | Explain before reveal; "Three consecutive 'got it'" retires a card; links to the exact source line | [dlc-as] |
| ScrollEd | Textbook turned into a feed with micro-quizzes | Claims 80% lesson completion | Seed stage [scrolled] |

## Patterns that recur across them

Counted across the 26 apps above. Apps named so each count can be checked.

1. Daily streak (12): Imprint, Nibble, Headway, Duolingo, Uptime, Brilliant, Elevate, Mimo, Gizmo, Kinnu, Doomlearning, Studii [imp-r2][nib-sd][hw-sd][duo-mk][up-as][htg][elv-as][mimo-as][giz-sd][doomlearning-as][studii-as].
2. Bite-size unit with a stated duration (11): 30 s (Kinnu), 1 screen (Doomlearning), 2 min (Imprint, Studii), 1.5 to 15 min (Nibble), 3 to 5 min (Seekho), 5 min (Deepstash, Uptime), 5 to 10 min (Clips), 15 min (Headway, Blinkist) [htg][doomlearning-as][imp-as][studii-as][nib-site][seekho][ds-as][up-as][clips][hw-as][bl-as].
3. Topic pick at the start (11): Imprint (up to 5), Nibble, Headway, Deepstash, WikiTok clone, Doomlearning, Blinkist, Kinnu, Reelly, TidBit (swipe left to drop topics), TikTok [imp-rs-topic][nib-site][hw-sd][ds-as][wt-as1][doomlearning-as][bl-as][htg][tidbit-as][tt-nr].
4. Recall check inside the flow (11): Imprint true/false, Nibble, Deepstash scenario quiz, Headway, WikiTok clone daily quiz, Brilliant, Kinnu, Gizmo, Quizlet, ScrollEd, doomscroll: Learn Code [imp-r2][nib-site][ds-sd][hw-blog][wt-as1][bri-as][htg][giz-as][qz-as][scrolled][dlc-as]. None publish a fixed "every N cards" rate; it sits at the end of a lesson or segment.
5. Save / bookmark library (8): Imprint (auto), Deepstash, Uptime, Headway, WikiTok clone, Blinkist collections, Reelly like, Nerdish [imp-sd][ds-as][up-tr][hw-sd][wt-as1][bl-as][htg].
6. Audio alternative (7): Headway, Blinkist, Uptime, Deepstash Pro, WikiTok clone, Nibble, Quizlet [hw-as][bl-as][up-as][ds-as][wt-as1][nib-site][qz-as].
7. Share or invite loop (6): Imprint guest pass, Headway, Deepstash, WikiTok clone result card, Gizmo live games, Duolingo streak posts [imp-sd][hw-sd][ds-sd][wt-as1][giz-sd][duo-tc].
8. XP, badges, leaderboards (6): Duolingo, Imprint, Brilliant, Mimo, Gizmo, Quizlet [duo-lg][imp-r2][htg][mimo-as][giz-tc][qz-as].
9. Feed that learns from behaviour (5): Deepstash (reads, saves), WikiTok clone, Seekho, Studii, TikTok [ds-as][wt-as1][seekho][studii-as][tt-nr]. Only TikTok documents completion or watch time as a signal [tt-nr].
10. Long personalization quiz, then paywall, before the first card (4 of 4 recorded): Imprint 25 steps, first card 03:38; Nibble 41 steps, 03:55; Deepstash 25 steps, 03:43; Headway 28 screens, 03:18 [imp-sd][nib-sd][ds-sd][hw-sd].
11. Notification time set during onboarding (4): Imprint, Headway, Deepstash, Duolingo [imp-r1][hw-sd][ds-sd][duo-mk].
12. Difficulty adapts to performance (4): Doomersion, Elevate, Brilliant, Quizlet [doomersion-yc][elv-as][bri-as][qz-as].
13. Lives / hearts penalty (3), each with complaints: Duolingo, Gizmo, Mimo [duo-tc][giz-tc][mimo-as].
14. Streak protection (2): Duolingo freezes and weekend pass, Imprint "STREAK FREEZES 0/2" [duo-hb][imp-rs-streak].
15. "Do this today" action step (1): Uptime's take-action section [up-tr].

Shape of the winners: the high-rated, high-volume apps (Imprint, Nibble, Headway, Deepstash, Duolingo) use finite units and a daily goal, while the pure infinite-feed apps from 2025-2026 have 1 to 88 ratings [wt-as1][wt-as2][studii-as][smartscroll-as][doomersion-as]. Deepstash is the exception, and its critics call the feed scattered and shallow [ds-hw][ds-as]. A How-To Geek writer valued that these apps are "not addictive enough to keep me on my phone for a very long time, so I get my learning dose for the day and walk away" [htg].

Attention evidence that matches the in-flow quiz pattern: asking a question before the answer improves memory for that item (g = 0.54 across 97 effects) but not for untested material (g = 0.04) [prequestion].

## What none of them do that a sales-training app could

Described as patterns, not borrowed features.

1. Practice the real conversation. No feed app lets the learner answer a client objection, out loud or typed, and get judged on it. Voice practice exists only outside feeds (language and exam apps) [speak-as][ku-as]. A card could end with "the client says X, what do you say?" and score the reply.
2. Tie the feed to a dated exam. Exam plans built from a test date exist only in a non-feed study app [ku-as]. None of the six links what appears next to a licensing exam date or to product-fact gaps.
3. Resurface what you got wrong. None of the six documents changing the feed after a wrong answer; spaced review lives in a separate flashcard area when it exists [hw-sd][htg]. A training feed can put each missed product fact back in the feed a few cards later and again the next day.
4. Show the source and version of each fact. Complaints about shallow or AI-sounding cards are common [ds-as][imp-hw]. Only a small code app links each card to the exact source line [dlc-as]. For product facts, every card can show the brochure or policy page and the date it was checked.
5. Real team, not strangers. Leaderboards match strangers by habit and time zone [duo-lg]. A sales team can compete inside its own agency, with the manager seeing who learned what.
6. Use it today. Only one app asks for a real-world action after a lesson [up-tr]. A card can turn into a line for today's client meeting, with a follow-up question the next morning.
7. Stop on purpose. Most feeds are endless or end at a paywall [wt-tf][nib-pratt]. A training feed can end with a clear "done for today" after the daily goal, which the How-To Geek writer valued [htg].
8. Card length that respects the moment. A critique found users must open each card to learn whether it fits their window [nib-pratt]. Show the length on every set before it starts.
9. Skip the long quiz before the first card. The recorded apps make people wait 3 to 4 minutes, partly to sell a subscription [imp-sd][nib-sd][ds-sd][hw-sd]; ScreensDesign flags the length as a drop-off risk [imp-sd][nib-sd]. An internal app with no paywall can show the first card within one topic pick.

## Gaps in this research

- Words per card were only found for one app (about 200 words or fewer) [ds-hw]; the rest: not found.
- "Question every N cards": not found for any app.
- Dwell-time adaptation: documented only by TikTok, not by any learning app [tt-nr].
- Reddit quotes: none collected. Fiveable: not checked. Speak, Mimo, Quizlet, Knowunity, Elevate checked through App Store listings only.

## Sources

- [imp-as] https://apps.apple.com/us/app/id1482780647
- [imp-sd] https://screensdesign.com/showcase/imprint-learn-visually
- [imp-r1] https://refero.design/flows/5634 (Refero flow, new user onboarding, 20 steps)
- [imp-r2] https://refero.design/flows/5636 (Refero flow, first learning session, 35 steps)
- [imp-rs-topic] https://refero.design/screens/2041cef2-9f71-430a-82eb-f7fcfc687919
- [imp-rs-hint] https://refero.design/screens/9931d094-03e8-4f34-8b23-1a05884ac2f0
- [imp-rs-card] https://refero.design/screens/8e4fca75-def0-41d4-985d-753490ae706a
- [imp-rs-streak] https://refero.design/screens/52a202ca-3c10-47b8-9815-4f6f97d0c910
- [imp-hw] https://makeheadway.com/blog/imprint-app-review (competitor)
- [imp-nb] https://nibble-app.com/blog/is-imprint-legit (competitor)
- [nib-as] https://apps.apple.com/us/app/id6444046612
- [nib-site] https://nibble-app.com/nibble-app-features
- [nib-sd] https://screensdesign.com/showcase/nibble-your-bite-of-knowledge
- [nib-pratt] https://ixd.prattsi.org/2026/02/design-critique-nibble-android-app/
- [hw-as] https://apps.apple.com/us/app/id1457185832
- [hw-sd] https://screensdesign.com/apps/headway-daily-micro-learning/
- [hw-blog] https://makeheadway.com/blog/educational-scrolling-app
- [ds-as] https://apps.apple.com/us/app/id1445023295
- [ds-sd] https://screensdesign.com/showcase/deepstash-smarter-every-day
- [ds-hw] https://makeheadway.com/blog/deepstash-review (competitor)
- [ds-nb] https://nibble-app.com/blog/deepstash-review (competitor)
- [wt-ps] https://www.popsci.com/technology/wikitok-wikipedia-tiktok/
- [wt-tf] https://www.tubefilter.com/2025/02/11/wikitok-tiktok-wikipedia-scrolling-learning-project-isaac-gemal/
- [wt-aol] https://www.aol.com/news/infinite-wikipedia-scroll-created-mere-090002486.html
- [wt-as1] https://apps.apple.com/us/app/id6742821727
- [wt-as2] https://apps.apple.com/us/app/id6584225756
- [duo-as] https://apps.apple.com/us/app/id570060128
- [duo-mk] https://making.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals
- [duo-lg] https://blog.duolingo.com/duolingo-leagues-leaderboards/
- [duo-tc] https://techcrunch.com/?p=2145036
- [duo-st] https://blog.duolingo.com/improving-the-streak/
- [duo-hb] https://blog.duolingo.com/how-duolingo-streak-builds-habit/
- [tt-nr] https://newsroom.tiktok.com/how-tiktok-recommends-videos-for-you/?lang=en
- [tt-stem] https://techcrunch.com/2024/10/23/tiktok-will-now-show-its-stem-feed-to-adults-not-just-teens
- [up-as] https://apps.apple.com/us/app/id1505323328
- [up-tr] https://www.techradar.com/computing/websites-apps/uptime
- [giz-as] https://apps.apple.com/us/app/id1610516671
- [giz-sd] https://screensdesign.com/showcase/gizmo-ai-flashcards
- [giz-tc] https://techcrunch.com/2023/09/21/ai-startup-gizmo-funding-gamified-quizzes-flashcards-make-learning-fun/
- [bri-as] https://apps.apple.com/us/app/id913335252
- [elv-as] https://apps.apple.com/us/app/id875063456
- [bl-as] https://apps.apple.com/us/app/id568839295
- [qz-as] https://apps.apple.com/us/app/id546473125
- [ku-as] https://apps.apple.com/us/app/id1484296272
- [speak-as] https://apps.apple.com/us/app/id1286609883
- [mimo-as] https://apps.apple.com/us/app/id1133960732
- [htg] https://tech.yahoo.com/apps/articles/replaced-doomscrolling-learning-using-free-120017204.html (How-To Geek, 2025-07-08: Kinnu, Elevate, Brilliant, Nerdish, Reelly)
- [seekho] https://yourstory.com/2025/09/seekho-short-video-learning-platform-funding-28-million-bessemer
- [clips] https://www.coursera.org/business/clips
- [scrolled] https://www.tubefilter.com/2026/09/21/scrolled-turns-textbooks-into-tiktok-feeds-new-app/amp/
- [doomersion-yc] https://www.ycombinator.com/companies/doomersion
- [doomersion-as] https://apps.apple.com/us/app/id6753957215
- [doomlearning-as] https://apps.apple.com/us/app/id6757226003
- [studii-as] https://apps.apple.com/ca/app/id6755154363
- [smartscroll-as] https://apps.apple.com/us/app/id6740744254
- [dlc-as] https://apps.apple.com/us/app/id6759310735
- [tidbit-as] https://apps.apple.com/py/app/tidbit-short-form-learning/id6747410369
- [prequestion] https://link.springer.com/article/10.3758/s13423-023-02353-8
