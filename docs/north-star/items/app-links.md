# A link opens the feed on my chosen topics

Status: have

Phase: 1 (A feed worth opening)

Area: Getting there

## What the reference does

- The academy rule, not a reference app feature: any state worth returning to goes in the URL (`docs/deep-links.md`).
- Agency at the entry (Lukoff et al., CHI 2021): people who arrive with a specific intention prefer high-agency designs, and a link to a chosen topic is that intention carried in: https://arxiv.org/abs/2101.11778

## What the academy has today

- `/scroll?topics=gpp,ucc` opens the feed on those products. `parseTopics` in `src/features/scroll/feed.ts` keeps known ids only (the 7 lower-case product codes and `saved`), drops duplicates and ignores the rest, so an older link that names a retired topic id opens on the products it still names (unit tested in `src/features/scroll/feed.test.ts`).
- `applyTopics` in `src/pages/ScrollPage.tsx` writes the same parameter (with `replace`), so the address bar always matches the feed.
- `docs/deep-links.md` lists `/scroll` with the `topics` parameter: product codes such as `gpp`, plus `saved`.

## What to build

1. Nothing for phase 1.
2. team-share adds `?card=`.

## Done when

- `/scroll?topics=gpp,ucc` opens the feed with those two products picked.
- `/scroll?topics=nonsense` opens the picker with nothing picked and no error.
