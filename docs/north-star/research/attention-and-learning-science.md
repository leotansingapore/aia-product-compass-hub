# Attention and learning science for a learn-by-scrolling feed

Research digest, 2026-12-08. Scope: what makes short-form feeds compulsive (A), what turns scrolling into learning (B), honest attention-span numbers (C), card design (D), cheap personalization (E), then 20 design rules. Every number carries a URL. "No source found" means I looked and found nothing I would cite. FLAG marks weak, small, company-reported or debunked evidence.

## Bottom line

- Feeds hold people with three things: a ranking loop tuned to watch time and rewatches, a keep-or-skip decision made in the first 1.7 to 3 seconds, and zero decisions between items.
- Passive scrolling of fragmented clips measurably hurts memory. Short is not the problem; context switching and no retrieval are. Retrieval questions placed inside the stream flip the effect.
- The 8-second "goldfish" attention span is a myth. Design for about 40 to 47 seconds on one screen before people self-switch, and 2 to 3 seconds to win each card.
- The highest-evidence learning levers are spacing (d = 0.85) and practice testing (d = 0.74). Both fit a swipe feed: 1-tap questions and wrong answers coming back days later.

## A. What makes short-form feeds compulsive

### A1. How TikTok, Reels and Shorts rank
- Leaked TikTok "Algo 101" (NYT, Dec 2021): score = Plike x Vlike + Pcomment x Vcomment + Eplaytime x Vplaytime + Pplay x Vplay; every candidate video is scored and the highest is served. https://www.techtimes.com/articles/269024/20211206/tiktok-algo-101-leaked-document-tiktok-secret-algorithm-tiktok.htm (original: https://www.nytimes.com/2021/12/05/business/media/tiktok-algorithm.html, paywalled)
- The same document names the top objective as daily active users, driven by retention and time spent. https://www.deeplearning.ai/the-batch/what-makes-tiktok-tick
- WSJ's 100-bot test found the heaviest weights on time spent watching and repeat viewings (rewatch). https://www.deeplearning.ai/the-batch/what-makes-tiktok-tick
- TikTok's own 2020 explainer: likes, shares, follows and comments count; finishing a longer video from beginning to end is a strong signal, weighted above weak ones such as same-country. https://newsroom.tiktok.com/how-tiktok-recommends-videos-for-you/?lang=en ; https://techcrunch.com/2020/06/18/tiktok-explains-how-the-recommendation-system-behind-its-for-you-feed-works
- TikTok deliberately mixes in content outside proven interests and "interrupts repetitive patterns" (Dec 2021). FLAG: this is TikTok describing itself, and nobody outside has tested it. https://newsroom.tiktok.com/an-update-on-our-work-to-safeguard-and-diversify-recommendations?lang=en
- Implication: completion, rewatch and dwell are the core engagement signals. For us, "answered" and "answered correctly a day later" are better signals than likes.

### A2. The hook window
- Facebook (2016, company-reported): people spend 1.7 s on each post in mobile News Feed vs 2.5 s on desktop. https://www.marketingdive.com/news/facebook-why-mobile-video-ads-must-work-fast/446217/ FLAG: company data.
- Fors Marsh test (cited by Facebook): people recall mobile feed content above chance after 0.25 s of exposure. https://www.itweb.co.za/content/VKA3WwMdVeRvrydZ FLAG: secondary source only.
- Facebook/Nielsen: 47% of a video campaign's value (ad recall, awareness) is delivered in the first 3 s. Facebook counts a video view at 3 s and added a 10 s metric in 2016. https://techcrunch.com/2016/02/18/facebook-video-metrics
- TikTok ads guide: over 63% of the highest-CTR videos state the key message in the first 3 s (correlational, ads). TikTok also advises a hook within the first 6 s. https://ads.tiktok.com/business/library/Auction_Ads_Creative_Tips.pdf ; https://ads.tiktok.com/help/article/creative-best-practices
- The widely repeated "65% who watch 3 s watch 10 s" figure: no primary source found.
- Design number: each card wins or loses in about 1.7 to 3 s. The first line must carry the payoff or the question.

### A3. Instant start, full screen, zero decisions
- Load time: 53% of mobile visits are abandoned if a page takes over 3 s; going from 1 s to 7 s load raises bounce probability by 113%. https://blog.google/products/admanager/the-need-for-mobile-speed/ ; https://thinkwithgoogle.com/intl/en-gb/marketing-strategies/app-and-mobile/mobile-page-speed-new-industry-benchmarks
- Zero-decision next item: Lukoff et al. (CHI 2021, survey of 120 US YouTube users plus 13 co-design sessions) found autoplay and recommendations undermine users' sense of agency, while search and playlists support it; users with a specific intention prefer high-agency designs. Recommendations drive over 70% of YouTube watch time. https://arxiv.org/abs/2101.11778
- Choice overload as a reason to remove choices is weak: a meta-analysis of 50 experiments (63 conditions, 5,036 participants) found a mean effect near zero with wide variation. https://econpapers.repec.org/RePEc:oup:jconrs:v:37:y:2010:i:3:p:409-425 FLAG: the famous jam study does not generalize.
- Full-screen single item: I found no controlled study that isolates it, so the case for it rests on A2 (one thing to judge in under 2 s) and on removing the decision cost above.
- Implication: put agency at the entry, where the learner picks topics, and remove decisions inside the feed, which fits what Lukoff found for people who arrive with a specific intention.

### A4. Variable-ratio reward
- Variable-ratio schedules produce high response rates and are the most resistant to extinction (textbook operant conditioning). https://pressbooks.online.ucf.edu/lumenpsychology/chapter/reading-reinforcement-schedules/
- Dopamine neurons code reward prediction error: unexpected rewards fire more than expected ones. https://www.pdn.cam.ac.uk/system/files/documents/2015-schultz-physiolrev.pdf
- FLAG: no study found that directly measures a feed as a variable-ratio schedule. "Feeds are slot machines" is an analogy that no one has measured.
- Implication: we can make what comes next hard to predict (a surprising fact, a peer stat, a hard question) while every reward stays tied to something learned.

### A5. Open loops: curiosity gap, Zeigarnik, Ovsiankina
- Loewenstein (1994, Psychological Bulletin 116:75-98): curiosity is the feeling of a gap between what we know and want to know; a small gap raises it. https://www.cmu.edu/dietrich/sds/docs/loewenstein/WickCandleLearning.pdf
- Kang et al. (2009, Psychological Science 20:963-973): curiosity activated reward areas (caudate); higher curiosity predicted better recall of answers 1 to 2 weeks later, especially answers the person had guessed wrong; people spent scarce tokens and waiting time to see answers. https://pubmed.ncbi.nlm.nih.gov/19619181/
- Zeigarnik effect (better memory for unfinished tasks): a 2025 meta-analysis found no reliable memory advantage. The Ovsiankina effect (the urge to resume an interrupted task) did hold. https://ideas.repec.org/a/pal/palcom/v12y2025i1d10.1057_s41599-025-05000-w.html FLAG: do not cite Zeigarnik as a memory booster.
- Implication: open a question in the card title and close it fast (same card or next). A "tomorrow: ..." teaser at the end of a session works through the urge to resume; it gives no memory boost.

### A6. Progress bars
- Meta-analysis of 32 experiments: a constant-speed progress bar did not reduce drop-off (and increased it where a small incentive existed); fast-then-slow bars reduced drop-off; slow-then-fast increased it. https://research.google/pubs/pub41653
- Implication: a bar showing how far through an endless feed you are does nothing. Progress should show goals that fill early (today's goal, topic mastery).

### A7. Social proof counters
- Salganik, Dodds and Watts (2006, Science, 14,341 participants): showing download counts made outcomes more unequal and less predictable; quality only partly decided success. https://pdodds.w3.uvm.edu/research/papers/years/2006/salganik2006a.pdf
- Implication: like counts make popular cards more popular regardless of teaching value. Show peer stats only as information after the learner answers ("62% of advisers picked B").

### A8. Sound and motion
- Up to 85% of Facebook video views happen with the sound off (publisher reports, 2016). https://digiday.com/media/silent-world-facebook-video/
- "Captions add 12% view time": no source found. So every card must work muted, with text carrying the message and motion or sound as extras. 
## B. What turns scrolling into learning

### B1. Retrieval practice (testing effect)
- Roediger and Karpicke (2006): after 5 min, restudy beat testing (81% vs 75%), but after 2 days testing won (68% vs 54%, d = 0.95) and after 1 week (56% vs 42%, d = 0.83). Experiment 2 (n = 180) at 1 week: study once + test three times 61% vs study four times 40%. https://pubmed.ncbi.nlm.nih.gov/16507066/ ; https://www.gwern.net/docs/spaced-repetition/2006-roediger.pdf
- Illusion: the restudy group predicted better memory (4.8 vs 4.0 on a 7-point scale) while remembering less. Repeated testing was also rated more interesting (4.6 vs 3.8). Same URLs.
- Meta-analyses: Rowland (2014) g = 0.50; Adesope et al. (2017, 272 effects, 15,472 participants) g = 0.70, with multiple choice the most effective format. Testing wins more at delays over 1 day (g = 0.69) than under 1 day (g = 0.41). https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/ ; https://doi.org/10.3102/0034654316689306
- Donoghue and Hattie (2021, 242 studies, 169,179 participants): practice testing d = 0.74 across 374 effects. https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full

### B2. Pretesting, predict-before-reveal, errorful generation
- Prequestion meta-analysis (Psychonomic Bulletin and Review, 2023): asking a question before teaching boosts memory for that exact item, g = 0.54 (k = 97, 85% of effects positive), but not for other material, g = 0.04. https://link.springer.com/article/10.3758/s13423-023-02353-8
- Kornell, Hays and Bjork (2009): failed guesses followed by the answer beat spending the same time just studying (8 s guess + 5 s study beat 13 s study). https://pubmed.ncbi.nlm.nih.gov/19586265/ ; about 10% better recall at roughly 38 h (secondary: https://www.scientificamerican.com/article/the-pluses-of-getting-it-wrong/ FLAG)
- Richland, Kornell and Kao (2009): a pretest beat extra study time in every experiment, even for items learners got wrong on the pretest; learners had to attempt an answer; seeing the question alone was weaker. https://pubmed.ncbi.nlm.nih.gov/19751074/
- Implication: a 1-tap guess card before a key fact works, but only if the guess is about exactly the fact the next card teaches.

### B3. Spacing
- Cepeda et al. (2006): review of 839 assessments from 317 experiments; spaced study beats massed. https://pubmed.ncbi.nlm.nih.gov/16719566/
- Cepeda et al. (2008, over 1,350 participants, 26 gap x delay conditions): the best gap between study sessions is about 20 to 40% of the test delay for a 1-week delay and 5 to 10% for a 1-year delay; too-long gaps cost little compared with too-short ones. https://pubmed.ncbi.nlm.nih.gov/19076480/
- Our arithmetic (not from the paper): for a CMFAS exam about 30 days away, gaps of roughly 3 to 7 days sit in that band.
- Donoghue and Hattie (2021): distributed practice d = 0.85, the largest of the ten techniques. https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full

### B4. Interleaving
- Brunmair and Richter (2019, 59 studies, 238 effects): g = 0.42 across all studies; strong for telling similar categories apart (paintings g = 0.67), negative for word lists (g = -0.39), caution for expository text. https://pubmed.ncbi.nlm.nih.gov/31556629/
- Implication: mix review questions across products (term life vs whole life vs ILP) to train discrimination; keep a brand-new concept blocked until it is understood.

### B5. Elaborative interrogation, self-explanation, worked examples
- Dunlosky et al. (2013): high utility = practice testing and distributed practice; moderate = elaborative interrogation, self-explanation, interleaving; low = summarizing, highlighting, rereading. https://www.psychologicalscience.org/publications/journals/pspi/learning-techniques.html
- Donoghue and Hattie (2021): elaborative interrogation d = 0.56, self-explanation d = 0.54, interleaving d = 0.47, summarization 0.44; effects much larger for lower-ability learners; mostly surface (factual) outcomes. https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full
- Worked examples: maths meta-analysis g = 0.48; correct examples alone beat incorrect or mixed ones. https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf . Faded steps (showing less of the solution each time) gave the strongest effect in Crissman (2006). https://digitalcommons.unl.edu/dissertations/AAI3208114
- Implication: for sales scripts and objection handling, show a model reply first, then a "your turn" card where the learner picks the best reply.

### B6. Dual coding and multimedia
- Mayer reports a median d = 1.35 for words plus pictures over words alone (13 comparisons), and strong effects for removing extraneous material (coherence). https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf
- FLAG: an independent meta-analysis of Mayer's own corpus (181 studies, 591 effects) found g = 0.37 across all principles, shrinking in later years; the largest effects were removing seductive details, modality, personalization, multimedia and coherence. https://par.nsf.gov/biblio/10637927
- Implication: a diagram that carries the idea helps; decorative stock images and B-roll hurt.

### B7. Microlearning and chunk length
- Nursing meta-analysis: microlearning vs traditional SMD = 0.68 [0.54, 0.82] (includes social-media delivery). https://www.academia.edu/146240195/
- Hospital geriatrics meta-analysis: SMD 0.80 for knowledge. https://academic.oup.com/ageing/article/55/5/afag129/8680195
- 2019 scoping review: mostly positive, but outcomes measured were low-level (satisfaction, immediate recall). https://pubmed.ncbi.nlm.nih.gov/31339105/ FLAG: small, heterogeneous studies.
- Optimal chunk length from the microlearning literature itself: no source found.
- Closest hard data: Guo, Kim and Rubin (2014, 6.9M edX sessions): engagement drops sharply after about 6 minutes, so keep videos under 6 min. https://www.cs.rochester.edu/hci/pubs/pdfs/edX-MOOC-video-production-and-engagement_LAS-2014.pdf
- Reading rate for sizing cards: adults read non-fiction silently at about 238 words per minute (range 175 to 300), so about 4 words per second (190 studies, 18,573 participants). https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf

### B8. Feedback timing
- In lab studies with 5 to 7 day retention tests, delayed feedback beat immediate in all but 1 of 8 studies; in applied, classroom-type studies immediate feedback was preferable, partly because delayed feedback is often ignored. https://www.ou.edu/memorylab/pdfs/SmithKimball_2010_LearningFromFeedback_ms.pdf ; https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/
- Across 39 timing studies: 16 favoured delayed, 12 immediate, 11 no difference. https://www.ou.edu/memorylab/pdfs/SmithKimball_2010_LearningFromFeedback_ms.pdf
- Corrective feedback (the right answer) is what lets hard questions pay off; right/wrong alone is not reliably better than nothing. https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/
- Implication: in a feed, immediate corrective feedback (answer plus one-line why), with the delayed exposure coming from spaced re-asks.

### B9. Desirable difficulty
- Learners misjudge difficulty. In Roediger and Karpicke (B1) the easy rereading felt better and worked worse. A related machine-learning result from Wilson et al. (2019, Nature Communications): learning rate peaks at about 15.87% error, i.e. about 85% correct, for gradient-descent learners. https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579 FLAG: derived for machine learners and simple perceptual tasks; extending it to adult study is speculation.

### B10. Evidence that passive short-video scrolling hurts
- Wei, Dong et al. (Communications Psychology, reported July 2026): the same 10-minute content as one documentary vs 5 to 7 chopped clips with filler. Experiment 1 (n = 180, incidental) and 2 (n = 185, told they would be tested): the clip group scored lower immediately and forgot more overnight; fMRI (n = 59) showed weaker synchrony in attention and memory regions. https://www.psypost.org/the-illusion-of-learning-from-short-videos/ FLAG: college students, no swiping, filler between clips, and I only read the press report.
- Chiossi et al. (CHI 2023, n = 60, 15 per group): 10 minutes of TikTok-style scrolling reduced prospective memory (remembering to do something later); Twitter, YouTube and rest did not. https://arxiv.org/abs/2302.03714 FLAG: with 15 people per group this needs replication before anyone leans on it.
- Nguyen et al. (2025, Psychological Bulletin, 71 studies, 98,299 participants): heavier short-form video use correlates with poorer cognition (r = -0.34), attention (r = -0.38) and inhibitory control (r = -0.41). https://psycnet.apa.org/fulltext/2026-89350-001.html ; https://www.psypost.org/large-meta-analysis-links-tiktok-and-instagram-reels-to-poorer-cognitive-and-mental-health/ FLAG: correlational; the attention analysis is 14 studies, all from China. Critique: https://www.yahoo.com/news/articles/study-short-form-video-isnt-172407048.html
- Counterpoint: an NC State study (n = 68) found four 1-minute videos raised engagement and satisfaction versus one 8-minute video, with no retention difference. https://library.iated.org/view/MCKEOWN2026DES FLAG: conference paper, small sample.
- "TikTok brain" as a diagnosis: no clinical source found, so we treat it as a media phrase.

### B11. What flips it: active responses
- Szpunar, Khan and Schacter (2013, PNAS, n = 48): short tests between segments of a 21-minute lecture cut mind wandering to 19% of probes vs 39 to 41% without tests, tripled note-taking (24% vs 7 to 9% of slides) and lowered test anxiety. https://pmc.ncbi.nlm.nih.gov/articles/PMC3631699 FLAG: one lecture, one topic.
- Interactive features in instructional video: g = 0.52 (Ploetzner 2024, broader than questions alone). https://link.springer.com/article/10.1007/s11251-024-09693-5 . Embedded questions alone show mixed results across studies. https://link.springer.com/article/10.1007/s10639-023-12303-5
- Implication: the difference between "doom scrolling" and "learning" in our feed is the answer card. No session should go more than a few cards without one.

## C. Attention span: real vs myth

- Myth: "humans now have 8-second attention spans, less than a goldfish" (Microsoft Canada, 2015). The 8 s figure came from Statistic Brain, which could not name its source; the report itself surveyed 2,000 people and ran EEG on 112. https://time.com/3858309/attention-spans-goldfish/ ; https://www.fastcompany.com/91023619/8-second-attention-span-is-bs-this-is-why ; https://medium.com/psynamic/8-second-attention-spans-tracking-the-myth-that-just-wont-quit-614dd2cb9792
- Real measurement (Gloria Mark, UC Irvine, logging real computer use): average time on one screen before switching fell from about 2.5 min (2004) to 75 s (2012) to 47 s in recent years; median 40 s. Refocusing on interrupted work takes about 25 min. https://www.universityofcalifornia.edu/news/cant-pay-attention-youre-not-alone ; https://www.ted.com/podcasts/why-a-digital-detox-wont-reset-your-attention-span-with-gloria-mark-transcript
- Caveat: Mark measures knowledge workers switching screens of their own accord at work, which describes a habit rather than what people are capable of. People still watch 2-hour films; average film shot length is about 4 s and about 2.5 s in blockbusters (same TED transcript).
- Honest numbers to design for: 1.7 to 3 s to win a card (A2); about 40 to 47 s on one thread before attention wanders (Mark); under 6 min for any single video (Guo, B7). A session can run much longer when it keeps changing what the learner does.

## D. Single-card design

| Parameter | Default | Basis |
|---|---|---|
| Headline | <= 10 words, about 2.5 s to read | 4 words/s (Brysbaert, B7); 1.7 to 3 s hook window (A2) |
| Body | <= 40 words, about 10 s | Brysbaert, B7 |
| Card on screen | 10 to 20 s; video 15 to 45 s, never over 6 min | B7 (Guo); 15 s to 3 min clips in Chiossi, B10 |
| Ideas per card | 1 | Coherence, B6; fragmentation cost, B10 |
| Body text size | 17 pt default, never below 11 pt (Apple HIG iOS) | https://developer.apple.com/design/human-interface-guidelines/typography |
| Sound | Off by default, captions burned in | 85% muted, A8 |
| Question cadence | Every 3 to 5 cards (about every 45 to 60 s) | B11 (Szpunar); C (Mark 47 s). Cadence is our derivation; no source gives an N for feeds |
| Thread length | 3 to 5 cards per concept, then a question | B10, B11 |
| Target accuracy | About 85% correct | B9 (FLAG speculative) |
| Session close | When today's goal and due reviews are done | D2 below |

### D1. Format mix
- Rotate formats so the learner keeps doing something different: fact card, predict-before-reveal, 1-tap multiple choice, true/false swipe, worked example (model script), "your turn" pick-the-reply, "why is this true?" prompt, mini-case.
- Basis: retrieval (B1), pretests (B2), worked examples and elaboration (B5). The best ratio of formats in a feed: no source found. Our default: about 1 in 3 cards asks the learner to respond.

### D2. Progress, stopping points and ethics
- Progress without a finish line: show today's goal ring and per-topic mastery, never "card 37 of infinity". A constant bar does not reduce drop-off; one that fills fast early does (A6).
- Duolingo, publicly reported:
  - Learners on a 7-day streak are 3.6x more likely to finish their course; over 6M learners were on a 7+ day streak (Jan 2022). https://blog.duolingo.com/how-duolingo-streak-builds-habit/
  - A streak milestone animation raised new learners still active on day 7 by 1.7%; allowing up to 2 streak freezes raised daily active learners by 0.38% (same URL).
  - Learners with a 7-day streak are 2.4x more likely to come back the next day. https://blog.duolingo.com/improving-the-streak/
  - Separating the daily goal from the streak (any lesson keeps the streak) raised day-14 retention by 3.3% and learners on a streak by 10.5%; high daily goals meant fewer people on a streak. Same URL.
  - FLAG: all company-reported A/B results, no independent replication.
- Natural stopping point: Instagram's "You're all caught up" (2018) appears once you have seen every post from the last 2 days. https://about.instagram.com/blog/announcements/introducing-youre-all-caught-up-in-feed
- Daily cap precedent: TikTok's under-18 default is 60 minutes a day, set with Boston Children's Digital Wellness Lab, with a prompt after 100 minutes if the default is turned off. https://www.npr.org/2023/03/01/1160317717/tiktok-teens-screen-time-limit-mental-health
- Agency: autoplay and recommendations reduce sense of agency (A3). Keep the topic picker one tap away inside the feed.
- Guardrails: no fake or inflated counters (A7), no loss-framed nags ("your streak will die"), no rewards detached from learning (A4), a visible "caught up" end state, and no infinite feed past due reviews without a deliberate "keep going" tap.

## E. Personalization signals without ML infrastructure

| Signal | Default rule | Basis |
|---|---|---|
| Expected read time | words / 4 seconds (+2 s for a diagram, our addition) | Brysbaert 238 wpm, B7 |
| Fast skip | Dwell < 1.5 s with no tap = weak negative for that topic and format | Facebook mobile average 1.7 s per post (A2); Kuaishou treats < 3 s on short video as a passive negative: https://arxiv.org/pdf/2308.04086 |
| Read | Dwell >= 50% of expected read time = positive | Kuaishou counts > 50% of duration as positive: https://arxiv.org/pdf/2308.04086 |
| Idle | Dwell > 3x expected read time = ignore it (phone put down) rather than count it as a strong positive | No source found; our heuristic. Dwell thresholds vary by length and topic: https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/KimWSDM2014.pdf |
| Wrong answer | Re-ask in the same session after about 5 cards, then Leitner boxes 1, 3, 7, 14, 30 days; a miss drops the item to box 1 | Leitner: https://en.wikipedia.org/wiki/Leitner_system ; Anki default learning steps 1 m and 10 m: https://docs.ankiweb.net/deck-options.html ; gap ratios, B3. Intervals are our defaults inside Cepeda's band |
| Correct answer | Promote one box | Same |
| Retention target | About 90% recall at review time | Anki FSRS desired retention 0.90 is the suggested start: https://docs.ankiweb.net/deck-options.html |
| Difficulty | Aim for about 85% correct; harder when > 95%, easier when < 70% | B9 (FLAG); the 95/70 bounds are ours, no source |
| Topic weights | Start equal across picked topics; nudge up on completes and correct answers, down on fast skips; floor so no picked topic drops out | No source found; our rule |
| Explore share | About 10% of cards from adjacent unpicked topics | Epsilon-greedy with e = 0.1 on Yahoo news data lifted clicks 4.71% vs random 4.14%: https://arxiv.org/pdf/2010.07283 ; TikTok mixes in out-of-interest content (A1) |
| Review vs new | Due reviews first, then new cards | Spacing and testing effects, B1 and B3. Ratio: no source found |

- Upgrade path once there is data: Duolingo's half-life regression (13M learning traces) cut prediction error by over 45% vs baselines, with about half the error of Leitner, and raised daily engagement by 12% in a live test. https://aclanthology.org/P16-1174/ ; https://blog.duolingo.com/how-we-learn-how-you-learn
- Dwell time is a usable relevance signal in news feeds (Yahoo). https://dl.acm.org/doi/10.1145/2645710.2645724

## Weak or debunked claims to stay away from

- 8-second goldfish attention span (C). Debunked.
- Zeigarnik memory advantage (A5). Not supported by the 2025 meta-analysis.
- Choice overload as a general law (A3). Mean effect near zero.
- "Feeds are slot machines" as a measured fact (A4). Analogy only.
- Captions add 12% view time, 65% of 3 s viewers watch 10 s (A2, A8). No source found.
- "TikTok brain" as a diagnosis (B10). Media phrase; the evidence is correlational.
- 85% optimal accuracy for humans (B9). Speculative extension.
- Duolingo and platform numbers (A1, A2, D2). Company-reported.

## Design rules for our feed

1. One idea per card, payoff or question in the first line, headline <= 10 words. Source: 1.7 s per mobile post https://www.marketingdive.com/news/facebook-why-mobile-video-ads-must-work-fast/446217/ ; 4 words/s https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf
2. Body <= 40 words (about 10 s); video cards 15 to 45 s, never over 6 min. Source: https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf ; https://www.cs.rochester.edu/hci/pubs/pdfs/edX-MOOC-video-production-and-engagement_LAS-2014.pdf
3. Every card works muted: text carries the idea, captions burned in, sound optional. Source: https://digiday.com/media/silent-world-facebook-video/
4. Body text 17 pt default, never below 11 pt, one card per screen. Source: https://developer.apple.com/design/human-interface-guidelines/typography
5. Preload the next cards so a swipe never waits on the network. Source: 53% abandon over 3 s https://blog.google/products/admanager/the-need-for-mobile-speed/
6. Learner picks topics at entry; zero decisions inside the feed; topic picker one tap away. Source: https://arxiv.org/abs/2101.11778
7. Teach a concept as a coherent thread of 3 to 5 cards; no filler, no random topic jumps inside a thread. Source: https://www.psypost.org/the-illusion-of-learning-from-short-videos/ ; https://par.nsf.gov/biblio/10637927
8. A 1-tap answer card every 3 to 5 cards (about every 45 to 60 s); never a long run of passive cards. Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC3631699 ; https://www.universityofcalifornia.edu/news/cant-pay-attention-youre-not-alone
9. Before a key fact, ask a 1-tap guess about that exact fact, then reveal it on the next card. Source: g = 0.54 specific, 0.04 general https://link.springer.com/article/10.3758/s13423-023-02353-8 ; https://pubmed.ncbi.nlm.nih.gov/19751074/
10. Multiple choice and true/false swipes are the default question formats. Source: MC most effective in Adesope 2017 https://doi.org/10.3102/0034654316689306
11. Feedback right after each answer: the correct answer plus a one-line why, never just a red X. Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/
12. Wrong answers come back after about 5 cards, then at 1, 3, 7, 14 and 30 days; a miss drops to box 1. Source: https://pubmed.ncbi.nlm.nih.gov/19076480/ ; https://en.wikipedia.org/wiki/Leitner_system
13. Serve due reviews before new cards; most value comes from re-asking a day or more later. Source: testing g = 0.69 at over 1 day vs 0.41 under https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703/ ; spacing d = 0.85 https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full
14. Interleave review questions across similar products; keep brand-new concepts blocked in their thread. Source: https://pubmed.ncbi.nlm.nih.gov/31556629/
15. Scripts and objection handling: model reply first, then a "your turn" pick-the-best-reply card. Source: https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf
16. Add a "why is this true?" card about once per thread. Source: elaborative interrogation d = 0.56 https://www.frontiersin.org/articles/10.3389/feduc.2021.581216/full
17. Visuals only when they carry the idea (a diagram, a number); no decorative stock images or B-roll. Source: https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf ; https://par.nsf.gov/biblio/10637927
18. Write card titles as open questions and close the gap within one card. Source: https://pubmed.ncbi.nlm.nih.gov/19619181/
19. Personalize with three cheap signals: dwell < 1.5 s skip = weak negative, dwell >= 50% of read time = read, about 10% explore cards; aim for about 85% correct. Source: https://arxiv.org/pdf/2308.04086 ; https://arxiv.org/pdf/2010.07283 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC6831579
20. Progress without a finish line, and an honest end: a daily goal ring and topic mastery (no feed-length bar), a streak kept by any session with 2 freezes, a "You're caught up" card once goal and reviews are done, a 30-minute soft cap (our default, half TikTok's teen 60), and no guilt copy or fake counters. Source: https://research.google/pubs/pub41653 ; https://blog.duolingo.com/improving-the-streak/ ; https://blog.duolingo.com/how-duolingo-streak-builds-habit/ ; https://about.instagram.com/blog/announcements/introducing-youre-all-caught-up-in-feed ; https://www.npr.org/2023/03/01/1160317717/tiktok-teens-screen-time-limit-mental-health ; https://pdodds.w3.uvm.edu/research/papers/years/2006/salganik2006a.pdf

Raw notes: /private/tmp/claude-501/s/484917205310/scratchpad/research/science-raw.md
