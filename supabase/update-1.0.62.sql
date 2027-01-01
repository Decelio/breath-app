-- Breath: from server 1.0.59 to 1.0.62. Short, so that the Supabase editor can also save it. Only for a server that already says 1.0.59; schema.sql beside this file is always complete.
-- Running it twice does no harm. What it does: a virtual coffee is filled within one day from 4 January 2027 on; coffees earned before stay.
do $$ begin if public.breath_schema() not in ('1.0.59', '1.0.62') then raise exception 'This server is %, run schema.sql instead', public.breath_schema(); end if; end $$;

-- 1.0.62 (his words of 2027-01-01): a cup is filled within one day; what does not fill one ends with the day. Cups earned before stay, counted the old way up to that day.
create or replace function public.coffee_day_start() returns date language sql immutable as $$ select date '2027-01-04' $$;
create or replace function public.coffee_points(u uuid) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(a.km * kind_points(a.kind)), 0) from activities a where a.user_id = u and not a.estimated and a.started_at >= coffee_start()
    and case when (now() at time zone 'Europe/Rome')::date < coffee_day_start() then true else (a.started_at at time zone 'Europe/Rome')::date = (now() at time zone 'Europe/Rome')::date end;
$$;
create or replace function public.coffee_walked(u uuid) returns int language sql stable security definer set search_path = public as $$
  with a as (select (x.started_at at time zone 'Europe/Rome')::date as d, x.km * kind_points(x.kind) as p from activities x where x.user_id = u and not x.estimated and x.started_at >= coffee_start())
  select floor(coalesce((select sum(p) from a where d < coffee_day_start()), 0) / 50)::int + coalesce((select sum(floor(q.s / 50)) from (select sum(p) as s from a where d >= coffee_day_start() group by d) q), 0)::int;
$$;
create or replace function public.coffee_cups(u uuid) returns int language sql stable security definer set search_path = public as $$
  select greatest(0, coffee_walked(u) + coalesce((select sum(m.n) from coffee_moves m where m.user_id = u), 0)::int);
$$;
create or replace function public.coffee_mine() returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p numeric; m boolean := false;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select coalesce(u.email, '') <> '' into m from auth.users u where u.id = me;
  if m then insert into coffee_moves(user_id, n, why) values (me, 1, 'welcome') on conflict do nothing; end if;
  p := coffee_points(me);
  return jsonb_build_object('cups', coffee_cups(me), 'pts', round(p - floor(p / 50) * 50, 1), 'walked', coffee_walked(me), 'd', (now() at time zone 'Europe/Rome')::date, 'mail', coalesce(m, false),
    'welcome', exists (select 1 from coffee_moves where user_id = me and why = 'welcome'),
    'gifts', (select coalesce(sum(n), 0) from coffee_moves where user_id = me and why = 'invite'),
    'used', (select coalesce(-sum(n), 0) from coffee_moves where user_id = me and why = 'used'),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(q.display_name, 'Friend'), 'done', q.done_at is not null,
        'day', case when q.g and q.done_at is null then round(q.day) end, 'week', case when q.g and q.done_at is null and q.started_at > now() - interval '7 days' then round(q.week) end) order by q.started_at desc), '[]'::jsonb)
      from (select f.display_name, i.done_at, i.started_at, w.day, w.week, exists (select 1 from circle_links c join profiles o on o.id = c.member where c.member = i.new_user and c.supporter = me and o.stats_vis = 'friends')
                and not exists (select 1 from day_hides h where h.user_id = i.new_user and h.day between i.started_at::date - 1 and current_date + 1 and day_hidden(i.new_user, me, h.day)) as g
            from coffee_invites i join profiles f on f.id = i.new_user cross join lateral coffee_way(i.new_user, i.started_at) w
            where i.inviter = me and not blocked_between(me, i.new_user) order by i.started_at desc limit 20) q));
end $$;
revoke execute on function public.coffee_points(uuid), public.coffee_walked(uuid), public.coffee_day_start(), public.coffee_cups(uuid) from public, anon, authenticated;
revoke execute on function public.coffee_mine() from public, anon;
grant execute on function public.coffee_mine() to authenticated;

create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.62' $$;
grant execute on function public.breath_schema() to anon, authenticated;
notify pgrst, 'reload schema';
select public.breath_schema() as server_version;
