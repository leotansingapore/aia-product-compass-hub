-- Week 1 return per screen: of the people new to a screen, how many opened it
-- again on another day within their first week.
--
-- Features already has Came back (used on 2+ days in the window), but that
-- mixes regulars with newcomers and grows with the window: at 90 days almost
-- anyone comes back. This one asks the onboarding question with a fixed
-- follow-up, so a 30-day and a 90-day reading mean the same thing.
--
--   eligible  people whose first open of the screen ever fell in the window,
--             at least 8 whole UTC days ago (their 7 follow-up days are over),
--             and at least a week after the screen was first recorded at all.
--             The first week of any key holds regulars seen for the first
--             time, not newcomers: on 7 Dec 2026 counting it put Home at 4 of
--             14 (29%) instead of 2 of 11 (18%).
--   returned  of those, people with another open of the screen on any of the
--             7 UTC days after their first day.
--
-- Same gate, app filter and exclusions as the other panel functions.

create or replace function public.app_feature_week1_return(p_app text, p_days integer default 30)
returns table(feature text, eligible bigint, returned bigint)
language sql stable security definer set search_path to 'public'
as $function$
  with n as (select greatest(1, least(coalesce(p_days, 30), 180)) as d),
  ok as (select public.product_analytics_admin() as yes),
  ev as (
    select e.props->>'feature' as f, e.user_id, e.created_at
    from public.app_events e, ok
    where ok.yes and e.props->>'app' = p_app and e.event = 'feature_open' and e.props->>'feature' is not null
      and e.user_id not in (select id from public.analytics_excluded_user_ids())
  ),
  -- Every account counts towards when a key began, test logins included: the key existed from then.
  tracked as (
    select e.props->>'feature' as f, date_trunc('day', min(e.created_at)) + interval '7 days' as from_day
    from public.app_events e, ok
    where ok.yes and e.props->>'app' = p_app and e.event = 'feature_open' and e.props->>'feature' is not null
    group by 1
  ),
  firsts as (select f, user_id, min(created_at) as first_at from ev group by 1, 2),
  el as (
    select fi.f, fi.user_id, date_trunc('day', fi.first_at) as first_day
    from firsts fi join tracked t using (f), n
    where fi.first_at >= now() - make_interval(days => n.d)
      and fi.first_at >= t.from_day
      and date_trunc('day', fi.first_at) + interval '8 days' <= date_trunc('day', now())
  )
  select el.f,
         count(*),
         count(*) filter (where exists (
           select 1 from ev
           where ev.user_id = el.user_id and ev.f = el.f
             and ev.created_at >= el.first_day + interval '1 day'
             and ev.created_at < el.first_day + interval '8 days'
         ))
  from el
  group by 1
  order by 2 desc, 1
$function$;

grant execute on function public.app_feature_week1_return(text, int) to authenticated, service_role;
revoke execute on function public.app_feature_week1_return(text, int) from public, anon;
