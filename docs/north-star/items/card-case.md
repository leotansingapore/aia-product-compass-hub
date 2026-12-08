# Read a real client case in one card: who, what they needed, what was sold

Status: have

Phase: 1 (A feed worth opening)

Area: Cards

## What the reference does

- None of the 26 reference apps is built on the learner's own team's sales. Their cards are book summaries, general knowledge or AI-written notes, and reviews complain about shallow or AI-sounding cards (Deepstash App Store reviews, https://apps.apple.com/us/app/id1445023295 ; "Superficial summaries" about Imprint, https://makeheadway.com/blog/imprint-app-review , competitor).
- Deepstash adds a "short, scenario-based quiz immediately after a reading segment": https://screensdesign.com/showcase/deepstash-smarter-every-day
- The digest's card rules apply: one idea per card, headline of 10 words or less, body of 40 words or less (about 4 words a second): https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf

## What the academy has today

- `caseCard` in `src/features/scroll/feed.ts` builds a card from each of the 293 cases: 35 in `CASES` (`src/data/caseVault.ts`) and 258 in `REAL_CASES` (`src/data/caseVaultReal.ts`), joined as `ALL_CASES` in `src/pages/ScrollPage.tsx`.
- The card shows the product label, `headline`, `prospect` and `anchor`, and links to `/case-vault/<id>` (`src/pages/CaseDetail.tsx`).
- Cases come in through the product topics: the 7 codes in `CASE_PRODUCTS` (APA, PLP, GPP, UCC, HSGM, SPA, PWV) are the `PRODUCT_TOPICS`.
- `dealByKind` rotates kinds so the 258 real cases do not bury the 27 objections.

## What to build

1. Nothing for phase 1.
2. Optional, in phase 3: after a case card, serve one question on the same product (see feed-threads), so the case is followed by recall, as Deepstash does after a segment.

## Done when

- Each case card names the product and shows headline, prospect and anchor, and "Read the case" opens the full case.
- A feed on one product topic shows that product's cases only.
