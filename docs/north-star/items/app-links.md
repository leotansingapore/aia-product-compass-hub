# A link opens the feed on my chosen topics

Status: have

Phase: 1 (A feed worth opening)

Area: Getting there

## What the reference does

- The academy rule, not a reference app feature: any state worth returning to goes in the URL (`docs/deep-links.md`).
- Agency at the entry (Lukoff et al., CHI 2021): people who arrive with a specific intention prefer high-agency designs, and a link to a chosen topic is that intention carried in: https://arxiv.org/abs/2101.11778

## What the academy has today

- `/scroll?topics=gpp,objections` opens the feed on those topics. `parseTopics` in `src/features/scroll/feed.ts` keeps known ids only, drops duplicates and ignores the rest.
- `applyTopics` in `src/pages/ScrollPage.tsx` writes the same parameter (with `replace`), so the address bar always matches the feed.
- `docs/deep-links.md` lists `/scroll` with the `topics` parameter. Its wording says "product slugs"; the ids are lower-case product codes (for example `gpp`) and skill ids.

## What to build

1. Nothing for phase 1.
2. Correct the `docs/deep-links.md` wording to "product codes and skill ids" when that file is next edited.
3. team-share adds `?card=`.

## Done when

- `/scroll?topics=gpp,objections` opens the feed with those two topics picked.
- `/scroll?topics=nonsense` opens the picker with nothing picked and no error.
