# Pick the topics I want in one screen and see the first card straight away

Status: have

Phase: 1 (A feed worth opening)

Area: Topics

## What the reference does

- Eleven of the 26 apps ask for topics first. Imprint: "Which of these topics interest you? (Select up to 5 to start. You can always explore more later.)": https://refero.design/screens/2041cef2-9f71-430a-82eb-f7fcfc687919
- The four big ones run a long quiz and a paywall before the first card: Imprint 25 steps, first card at 03:38 (https://screensdesign.com/showcase/imprint-learn-visually ); Nibble 41 steps, 03:55 (https://screensdesign.com/showcase/nibble-your-bite-of-knowledge ); Deepstash 25 steps, 03:43 (https://screensdesign.com/showcase/deepstash-smarter-every-day ); Headway 28 screens, 03:18 (https://screensdesign.com/apps/headway-daily-micro-learning/ ). ScreensDesign flags the length as a drop-off risk.
- A Nibble reviewer: "After dedicating a considerable amount of time completing a setup test, I was met with a surprise subscription requirement" (2023-10-31): https://apps.apple.com/us/app/id6444046612
- Lukoff et al. (CHI 2021): people with a specific intention prefer high-agency designs, so agency belongs at the entry: https://arxiv.org/abs/2101.11778

## What the academy has today

- `TopicPicker` in `src/pages/ScrollPage.tsx`: one screen, "Which product do you want to learn?", with one chip per core product under Products (`PRODUCT_TOPICS` in `src/features/scroll/feed.ts`, the 7 products of the Product Mastery track) and, once something is saved, a "Your saved cards (N)" chip. The selling-skill topics were removed on 2026-12-08 so the feed stays on product mastery.
- Start is disabled until one topic is picked ("Pick a topic to start"); Start builds the feed and shows the first card.
- The last picks are kept in `localStorage` key `scroll.topics`, and the picks ride in the URL (`?topics=`, parsed by `parseTopics`), listed in `docs/deep-links.md`.

## What to build

1. Nothing for phase 1.
2. Keep the picker to one screen and one chip per product: new sources for a product (card-your-turn, card-drawing) join that product's existing chip.

## Done when

- From `/scroll` with no saved picks, a learner reaches the first card in two taps (one chip, Start).
- `/scroll?topics=gpp,ucc` opens straight on the feed.
