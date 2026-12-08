# See the hand-drawn concept drawing that explains an idea

Status: missing

Phase: 3 (It teaches, not only tests)

Area: Cards

## What the reference does

- Mayer reports a median d = 1.35 for words plus pictures over words alone (13 comparisons), and strong effects for removing extra material: https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf
- An independent meta-analysis of Mayer's corpus (181 studies, 591 effects) found g = 0.37 across all principles, shrinking in later years; the largest effects came from removing seductive details, modality, personalization, multimedia and coherence: https://par.nsf.gov/biblio/10637927
- Design rule 17: visuals only when they carry the idea (a diagram, a number); no decorative stock images.
- A WikiTok clone reviewer asked for exactly this: "would be nice if ... the snippets included pictures" (2025-02-08): https://apps.apple.com/us/app/id6584225756
- Expected read time for a card with a diagram: words / 4 seconds, plus 2 seconds (the digest's own addition).

## What the academy has today

- 292 whiteboard drawings in `public/case-vault/concepts/`, one per case, named `<case id>.webp`. They match 292 of the 293 case ids in `src/data/caseVault.ts` and `src/data/caseVaultReal.ts`. `src/pages/CaseDetail.tsx` shows the drawing as "The whole case in one drawing" and hides it when the file is missing.
- `CaseEntry.drawings` holds concept-card titles (strings), not image paths.
- Concept cards live in the `concept_cards` table (hook `src/hooks/useConceptCards.ts`, columns include `title`, `description`, `image_url`, `tags`), shown at `/concept-cards` (`src/pages/ConceptCards.tsx`). The northStar line gives 57 cards; this pass did not recount them in the live database.
- The feed shows no pictures: `CaseView` and `IdeaView` in `src/pages/ScrollPage.tsx` are text only.

## What to build

1. In `CaseView`, show `/case-vault/concepts/<caseId>.webp` above the headline with `loading="lazy"`, a real `alt` (the case title) and the same hide-on-error as `CaseDetail.tsx`.
2. Add a card kind `concept` to `FeedCard` in `src/features/scroll/feed.ts`: title, `image_url`, a body of 40 words or less from `description`. Read `concept_cards` once with the other sources when topics are applied (the `useConceptCards` query), and deal them under the Big ideas topic.
3. Preload the next two images (an `<img>` with `loading="eager"` for the next cards) so a swipe never waits, per feed-full.
4. No migration needed.

## Done when

- A case card shows its drawing, and a case without one shows no broken image.
- The Big ideas topic includes concept cards with their picture.
- Swiping to a picture card shows the image without a visible load.
