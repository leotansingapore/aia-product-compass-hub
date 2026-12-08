# Save a card and find it again later

Status: partial

Phase: 2 (It remembers what you missed)

Area: Coming back

## What the reference does

- Eight of the 26 apps keep a saved library: Imprint, Deepstash, Uptime, Headway, a WikiTok clone, Blinkist, Reelly, Nerdish.
- Imprint saves automatically with a "Card Saved" toast, building a review deck with no effort (03:41): https://screensdesign.com/showcase/imprint-learn-visually . Its tabs are Home, Courses, Library, Saved: https://refero.design/screens/52a202ca-3c10-47b8-9815-4f6f97d0c910
- Deepstash: save ("stash") into collections and share: https://apps.apple.com/us/app/id1445023295 . Free saving is limited: https://nibble-app.com/blog/deepstash-review (competitor).
- Uptime: save insights to boards: https://www.techradar.com/computing/websites-apps/uptime

## What the academy has today

- `CardFooter` in `src/pages/ScrollPage.tsx` has a Save button on every card. Saved card keys (`q:<uuid>` for a study bank row, `q:pm-<product>-<day>-<index>` for a lesson question, `f:<product>:<front>` for a fact, `i:<product>` for an idea) are kept in `localStorage` key `scroll.saved`, in this browser only.
- The picker has a Saved topic (`SAVED_TOPIC` in `src/features/scroll/feed.ts`) that builds a feed from saved keys, shown on the picker as "Your saved cards (N)" once something is saved. Saved study bank ids ride in the question query (`savedBankIds`); a saved lesson, fact or idea card loads its product and keeps only that card (`productsToLoad`, `keepCard`).
- `user_bookmarks` holds `product_id` only (`src/hooks/useBookmarks.tsx`), so it cannot hold a card. Explorer cannot use `BOOKMARKS` (`src/lib/tiers.ts`).

## What to build

1. Create `scroll_saved (user_id uuid, card_key text, created_at timestamptz, primary key (user_id, card_key))` with owner-only RLS (`auth.uid() = user_id`). Needs a migration. Regenerate `src/integrations/supabase/types.ts`.
2. In `ScrollPage.tsx`, read the user's saved keys once when topics are applied. Save inserts a row; unsave deletes with `.select('card_key')` and treats an empty result as a failure. Change the button state only after the write confirms.
3. One-time merge: insert any `scroll.saved` keys, then stop reading the key.
4. Decide with Leo whether saving is a bookmark feature (gated like `BOOKMARKS`) or open to all; the gate is one `can()` check.

## Done when

- A card saved on the phone shows under Saved on the laptop.
- Unsave of a row RLS blocks shows an error message and leaves the button on Saved.
- No `scroll.saved` read remains after the merge.
