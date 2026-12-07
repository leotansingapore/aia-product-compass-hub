-- dau_avg counts a day nobody came as a zero.
--
-- It averaged only the days that had a row, so a quiet day dropped out of the
-- denominator: on 7 Dec 2026 the academy had 47 user-days over 23 active days
-- of 30, and the Stickiness tile read 2.0 a day (11%) where the Daily active
-- users chart right under it averages 1.57. CMFAS shares this function and was
-- 46% high the same way.
--
-- Now the average runs over the same days the chart draws: the N whole UTC
-- days ending today, floored at the app's first recorded day (a day before
-- tracking began is unrecorded, not quiet). Signature, gate and app filter are
-- unchanged; only the dau_avg expression and its day list are new.

create or replace function public.app_usage_overview(p_app text, p_days integer default 30)
returns table(
  active_users bigint, prior_active_users bigint, new_users bigint, prior_new_users bigint,
  events bigint, prior_events bigint, dau bigint, dau_avg numeric, wau bigint, mau bigint,
  tracked_users bigint, total_profiles bigint
)
language sql stable security definer set search_path to 'public'
as $function$
  with n as (select greatest(1, least(coalesce(p_days, 30), 180)) as d),
  b as (
    select now() - make_interval(days => n.d) as w_start,
           now() - make_interval(days => n.d * 2) as p_start,
           date_trunc('day', now())::date as today,
           n.d as n
    from n
  ),
  ok as (select public.product_analytics_admin() as yes),
  ev as (select e.* from public.app_events e, ok where ok.yes and e.props->>'app' = p_app and e.user_id not in (select id from public.analytics_excluded_user_ids())),
  firsts as (select user_id, min(created_at) as first_at from ev group by 1),
  win as (select ev.* from ev, b where ev.created_at >= b.w_start),
  pri as (select ev.* from ev, b where ev.created_at >= b.p_start and ev.created_at < b.w_start),
  per_day as (select date_trunc('day', created_at)::date d, count(distinct user_id) u from win group by 1),
  -- greatest() skips a null, so an app with no events still gets N zero days.
  days as (
    select generate_series(greatest(b.today - (b.n - 1), (select min(created_at)::date from ev)), b.today, interval '1 day')::date d
    from b
  )
  select
    (select count(distinct user_id) from win),
    (select count(distinct user_id) from pri),
    (select count(*) from firsts f, b where f.first_at >= b.w_start),
    (select count(*) from firsts f, b where f.first_at >= b.p_start and f.first_at < b.w_start),
    (select count(*) from win),
    (select count(*) from pri),
    (select count(distinct user_id) from ev where created_at >= now() - interval '1 day'),
    (select coalesce(round(avg(coalesce(p.u, 0)), 1), 0) from days left join per_day p using (d)),
    (select count(distinct user_id) from ev where created_at >= now() - interval '7 days'),
    (select count(distinct user_id) from ev where created_at >= now() - interval '30 days'),
    (select count(distinct user_id) from ev),
    (select count(*) from auth.users u, ok where ok.yes and u.id not in (select id from public.analytics_excluded_user_ids()))
$function$;

grant execute on function public.app_usage_overview(text, int) to authenticated, service_role;
revoke execute on function public.app_usage_overview(text, int) from public, anon;
