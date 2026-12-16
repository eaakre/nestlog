-- Nestlog Wrapped: one call returns a child's year in numbers.
--
--   select wrapped_stats('<child id>', 2026, 'America/Chicago');
--
-- Runs with the caller's own permissions (security invoker), so row-level
-- security still decides what it can read; it also refuses outright unless the
-- caller is a member of the child. Times are bucketed in the caller's time zone.
-- Sleep rows longer than 16 hours (usually a timer nobody stopped) count as 16.

create or replace function wrapped_stats(p_child uuid, p_year int, p_tz text default 'UTC')
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  tz text := coalesce(nullif(p_tz, ''), 'UTC');
  v_start timestamptz;
  v_end timestamptz;
  v_result jsonb;
begin
  if not is_child_member(p_child) then
    raise exception 'not a member of this child' using errcode = '42501';
  end if;
  if not exists (select 1 from pg_timezone_names where name = tz) then
    tz := 'UTC';
  end if;
  v_start := make_timestamptz(p_year, 1, 1, 0, 0, 0, tz);
  v_end := least(make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, tz), now());

  with
  sl as (
    -- A timer still running counts up to now; one left running for more than
    -- 16 hours was forgotten, so it is skipped rather than guessed at.
    select s.logged_by, s.start_time,
           least(coalesce(s.end_time, now()), s.start_time + interval '16 hours') as end_c,
           s.end_time
    from sleep_sessions s
    where s.child_id = p_child and s.start_time >= v_start and s.start_time < v_end
      and (s.end_time is not null or s.start_time > now() - interval '16 hours')
  ),
  sd as (
    select start_time, end_c, end_time is not null as finished,
           extract(epoch from end_c - start_time) / 60.0 as mins,
           start_time at time zone tz as ls,
           end_c at time zone tz as le
    from sl
    where end_c > start_time
  ),
  sleep_months as (
    select date_trunc('month', ls)::date as month,
           sum(mins) as mins,
           count(distinct ls::date) as days,
           count(*) filter (where extract(hour from le) >= 22 or extract(hour from le) < 5) as night_wakes
    from sd
    group by 1
  ),
  fd as (
    select f.logged_by, f.type, f.amount_ml, f.start_time at time zone tz as lt
    from feedings f
    where f.child_id = p_child and f.start_time >= v_start and f.start_time < v_end
  ),
  feed_slot as (
    -- time of day in 20-minute slots, minutes since midnight
    select (extract(hour from lt) * 60 + floor(extract(minute from lt) / 20) * 20)::int as slot,
           count(*) as n
    from fd
    group by 1
    order by n desc, slot
    limit 1
  ),
  dp as (
    select d.logged_by, d.wet, d.dirty, d.time at time zone tz as lt
    from diapers d
    where d.child_id = p_child and d.time >= v_start and d.time < v_end
  ),
  diaper_day as (
    select lt::date as day, count(*) as n from dp group by 1 order by n desc, day limit 1
  ),
  diaper_months as (
    select date_trunc('month', lt)::date as month, count(*) as n, count(distinct lt::date) as days
    from dp group by 1
  ),
  pm as (
    select p.logged_by, coalesce(p.amount_ml, 0) as ml,
           case when p.end_time is not null and p.end_time > p.start_time
                then least(extract(epoch from p.end_time - p.start_time) / 60.0, 120) else 0 end as mins,
           p.start_time
    from pumping_sessions p
    where (p.child_id = p_child
           or (p.child_id is null and p.logged_by in (select user_id from child_members where child_id = p_child)))
      and p.start_time >= v_start and p.start_time < v_end
  ),
  -- every logged moment, for "who was up" and "who logged what"
  ev as (
    select logged_by, start_time as t, 'sleep' as kind from sl
    union all
    select logged_by, end_time, 'wake' from sl where end_time is not null and end_time < v_end
    union all
    select f.logged_by, f.start_time, 'feed' from feedings f
      where f.child_id = p_child and f.start_time >= v_start and f.start_time < v_end
    union all
    select d.logged_by, d.time, 'diaper' from diapers d
      where d.child_id = p_child and d.time >= v_start and d.time < v_end
    union all
    select logged_by, start_time, 'pump' from pm
  ),
  evl as (
    select logged_by, kind, t at time zone tz as lt from ev
  ),
  team as (
    select logged_by,
           count(*) filter (where kind <> 'wake') as total,
           count(*) filter (where kind <> 'wake' and (extract(hour from lt) >= 22 or extract(hour from lt) < 5)) as night,
           count(*) filter (where kind = 'diaper') as diapers,
           count(*) filter (where kind = 'feed') as feeds,
           count(*) filter (where kind = 'feed' and extract(hour from lt) >= 5 and extract(hour from lt) < 8) as early_feeds,
           count(*) filter (where kind = 'sleep') as sleeps
    from evl
    group by logged_by
  ),
  pump_by as (
    select logged_by, count(*) as sessions, round(sum(ml)) as ml, round(sum(mins)) as minutes
    from pm group by logged_by
  ),
  weights as (
    select value, measured_on from growth_measurements
    where child_id = p_child and kind = 'weight'
  ),
  first_w as (
    select value, measured_on from weights order by measured_on, value limit 1
  )
  select jsonb_build_object(
    'year', p_year,
    'tz', tz,
    'start', v_start,
    'end', v_end,
    'child', (select jsonb_build_object('name', c.name, 'birth_date', c.birth_date) from children c where c.id = p_child),
    'first_event', (select min(t) from ev),
    'sleep', jsonb_build_object(
      'sessions', (select count(*) from sd),
      'total_minutes', (select coalesce(round(sum(mins)), 0) from sd),
      'longest', (
        select jsonb_build_object('minutes', round(mins), 'start', start_time) from sd
        where finished and mins < 16 * 60
        order by mins desc limit 1
      ),
      -- first finished sleep of 6+ hours that began in the evening
      'first_long_night', (
        select jsonb_build_object('minutes', round(mins), 'start', start_time) from sd
        where finished and mins >= 360 and mins < 16 * 60
          and (extract(hour from ls) >= 18 or extract(hour from ls) < 2)
        order by start_time limit 1
      ),
      'months', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'month', to_char(month, 'YYYY-MM'), 'minutes', round(mins), 'days', days, 'night_wakes', night_wakes
        ) order by month), '[]'::jsonb) from sleep_months
      )
    ),
    'nights', jsonb_build_object(
      'up_2_to_4', (select count(distinct lt::date) from evl where extract(hour from lt) in (2, 3))
    ),
    'feeds', jsonb_build_object(
      'total', (select count(*) from fd),
      'breast', (select count(*) from fd where type = 'breast'),
      'bottle', (select count(*) from fd where type = 'bottle'),
      'solid', (select count(*) from fd where type = 'solid'),
      'bottle_ml', (select coalesce(round(sum(amount_ml)), 0) from fd where type = 'bottle'),
      'favorite_slot', (select jsonb_build_object('minute_of_day', slot, 'count', n) from feed_slot)
    ),
    'diapers', jsonb_build_object(
      'total', (select count(*) from dp),
      'wet', (select count(*) from dp where wet and not dirty),
      'dirty', (select count(*) from dp where dirty and not wet),
      'both', (select count(*) from dp where wet and dirty),
      'record_day', (select jsonb_build_object('day', day, 'count', n) from diaper_day),
      'months', (
        select coalesce(jsonb_agg(jsonb_build_object('month', to_char(month, 'YYYY-MM'), 'count', n, 'days', days) order by month), '[]'::jsonb)
        from diaper_months
      )
    ),
    'pumping', (
      select coalesce(jsonb_agg(jsonb_build_object('user_id', logged_by, 'sessions', sessions, 'ml', ml, 'minutes', minutes) order by ml desc), '[]'::jsonb)
      from pump_by
    ),
    'team', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', logged_by, 'total', total, 'night', night, 'diapers', diapers,
        'feeds', feeds, 'early_feeds', early_feeds, 'sleeps', sleeps
      ) order by total desc), '[]'::jsonb)
      from team
    ),
    'firsts', (
      select coalesce(jsonb_agg(jsonb_build_object('title', m.title, 'on', m.happened_on, 'photo_path', m.photo_path) order by m.happened_on, m.created_at), '[]'::jsonb)
      from milestones m
      where m.child_id = p_child
        and m.happened_on >= (v_start at time zone tz)::date
        and m.happened_on <= (v_end at time zone tz)::date
    ),
    'growth', (
      select jsonb_build_object(
        'first', jsonb_build_object('grams', fw.value, 'on', fw.measured_on),
        'latest', (
          select jsonb_build_object('grams', w.value, 'on', w.measured_on) from weights w
          where w.measured_on <= (v_end at time zone tz)::date
          order by w.measured_on desc limit 1
        ),
        'doubled_on', (select min(w.measured_on) from weights w where w.value >= 2 * fw.value)
      )
      from first_w fw
    )
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function wrapped_stats(uuid, int, text) to authenticated;

notify pgrst, 'reload schema';
