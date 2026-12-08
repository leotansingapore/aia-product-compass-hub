# The academy owner sees answers, sessions and return rate for the feed

Status: missing

Phase: 5 (Open to the team)

Area: Getting there

## What the reference does

- Not a reference feature. The numbers worth watching come from the research: return the next day (Duolingo's 2.4 times next-day return for 7-day streaks, https://blog.duolingo.com/improving-the-streak/ ), and "answered" and "answered correctly a day later" as better signals than likes (the digest's reading of TikTok's ranking signals, https://www.deeplearning.ai/the-batch/what-makes-tiktok-tick ).

## What the academy has today

- `src/hooks/useFeatureTracking.ts` calls `trackFeatureOpen` for routes in `src/lib/featureCatalog.ts`; `scroll_feed` matches `/scroll`, so opens are counted.
- `trackEvent` in `src/lib/analytics.ts` inserts into `app_events` (`supabase/migrations/20260913120000_product_analytics.sql`). The `EventName` type allows only `feature_open` today.
- Admin, Product (`ProductAnalyticsPanel` in `src/components/product-analytics/`, inside `src/pages/AdminDashboard.tsx`, gated by `isProductAnalyticsAdmin` in `src/lib/productAnalyticsAccess.ts`) reads `app_events`; `EventsView` lists every named event.
- PostHog (`src/lib/posthog.ts`) runs autocapture with text and attributes scrubbed; it carries no named feed events. The northStar build line names PostHog events, but the owner's dashboard reads `app_events`.

## What to build

1. Widen `EventName` in `src/lib/analytics.ts` with `scroll_answered` (props: kind, topic, correct, retry) and `scroll_goal_met` (props: answered, right). Fire them from `answer()` in `src/pages/ScrollPage.tsx`.
2. They appear in `EventsView` on Admin, Product with no migration. `app_retention_cohorts` (same migration) gives weekly return for the whole app, not the feed alone. Feed-only return (users with a `scroll_answered` row on two different days) needs one more admin function over `app_events`: Needs a migration.
3. Add a short Feed row to the overview if `EventsView` is not enough: answers per day, share correct, users with a goal met.
4. Keep props free of question text and any client detail.

## Done when

- Answering in the feed adds a `scroll_answered` row to `app_events` and the event shows on Admin, Product.
- Meeting the daily goal adds one `scroll_goal_met` per day.
- No event carries question text.
