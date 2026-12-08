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

- Concept cards live in the `concept_cards` table (hook `src/hooks/useConceptCards.ts`, columns include `title`, `description`, `image_url`, `image_urls`, `product_type` and `tags`), shown at `/concept-cards` (`src/pages/ConceptCards.tsx`). `product_type` is a text array, the column that can tie a card to a product. The northStar line gives 57 cards; this pass did not recount them or read their `product_type` values in the live database.
- The 292 whiteboard drawings in `public/case-vault/concepts/` are one per case (`<case id>.webp`). Cases left the feed on 2026-12-08 (Leo: "can ignore the case studies, thinks it muddies up stuff"), so these stay out of it.
- The feed shows no pictures: `QuestionView`, `FactView` and `IdeaView` in `src/pages/ScrollPage.tsx` are text only.

## What to build

1. Add a card kind `concept` to `FeedCard` in `src/features/scroll/feed.ts`: product label, title, `image_url`, a body of 40 words or less from `description`, keyed `c:<product>:<id>`, with `c:` added to `productOfKey` so `keepCard` can tell its product.
2. Read `concept_cards` once when topics are applied, alongside the study bank query in `ScrollPage.tsx`, and keep the cards whose `product_type` matches a picked product. If the live values do not name the 7 products, add a small map from `product_type` value to product code in `feed.ts` rather than guessing from titles.
3. Render a `ConceptView` with the picture above the title, `loading="lazy"`, a real `alt` (the card title), and hidden on a load error. Preload the next two images (`loading="eager"` on the next cards) so a swipe never waits, per feed-full. No migration needed.

## Done when

- A product's feed includes its concept cards as picture cards, and a card whose image fails shows no broken image.
- No case drawing appears in the feed.
- Swiping to a picture card shows the image without a visible load.
