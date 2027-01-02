-- Breath: from server 1.0.63 to 1.0.64. Short, so that the Supabase editor can also save it. Only for a server that already says 1.0.63; schema.sql beside this file is always complete.
-- Running it twice does no harm. What it does: the rankings may look back up to a year (before: 31 days). Nothing is deleted or moved.
do $$ begin if public.breath_schema() not in ('1.0.63', '1.0.64') then raise exception 'This server is %, run schema.sql instead', public.breath_schema(); end if; end $$;

create or replace function public.board(days int default 7, kind text default null)
returns table(name text, km numeric, pts numeric, is_me boolean, user_id uuid)
language sql security definer set search_path = public stable as $$
  select coalesce(p.display_name, 'Runner'), round(sum(a.km), 1), round(sum(a.km * kind_points(a.kind))), a.user_id = auth.uid(),
    case when a.user_id = auth.uid() or linked(auth.uid(), a.user_id) or ((p.searchable or page_public(p.id)) and not is_minor(auth.uid()) and not is_minor(p.id)) then a.user_id end
  from activities a join profiles p on p.id = a.user_id
  where a.started_at > now() - make_interval(days => least(greatest(days, 1), 366)) and not a.estimated and (board.kind is null or a.kind = board.kind)
    and (a.user_id not in (select h.user_id from day_hides h) or not way_hidden(a.user_id, auth.uid(), a.started_at))   -- 1.0.64: ask only for people who hide a day at all; a year of many people took 6 s, now 1.6
    and (a.user_id = auth.uid() or (p.show_on_board and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = a.user_id) or (b.blocked = auth.uid() and b.blocker = a.user_id))))
  group by a.user_id, p.id, p.display_name, p.searchable
  order by case when board.kind is null then sum(a.km * kind_points(a.kind)) else sum(a.km) end desc, a.user_id
  limit 20;
$$;

create or replace function public.group_board(days int default 7, ctry text default null, cty text default null, by_total boolean default false)
returns table(id uuid, name text, avatar text, city text, country text, members int, km numeric, per numeric, mine boolean) language sql stable security definer set search_path = public as $$
  with g as (select x.id, x.name, x.avatar, x.city, x.country, (select count(*)::int from group_members m where m.group_id = x.id) as n from groups x
    where x.is_page and group_is_page(x.id) and (ctry is null or x.country = ctry) and (cty is null or lower(x.city) = lower(cty))),
  s as (select g.*, group_km(g.id, now() - make_interval(days => least(greatest(group_board.days, 1), 366))) as s from g where g.n >= 3)
  select s.id, s.name, s.avatar, s.city, s.country, s.n, s.s, round(s.s / s.n, 1), in_group(s.id, auth.uid()) from s where s.s > 0
  order by case when by_total then s.s else s.s / s.n end desc, s.name limit 50;
$$;

create or replace function public.place_board(scope text default 'city', days int default 7, ctry text default null)
returns table(place text, country text, people int, km numeric, per numeric, mine boolean) language sql stable security definer set search_path = public as $$
  with p as (select x.id, case when scope = 'city' then lower(x.city) else x.country end as k, x.city, x.country from profiles x where x.country is not null and (scope <> 'city' or x.city is not null) and (ctry is null or x.country = ctry) and is_adult(x.id)),
  s as (select p.k, p.country, min(p.city) as city, count(distinct p.id)::int as n, count(distinct a.user_id) as w, coalesce(sum(a.km), 0) as km, bool_or(p.id = auth.uid()) as me from p
    left join activities a on a.user_id = p.id and not a.estimated and a.started_at > now() - make_interval(days => least(greatest(place_board.days, 1), 366)) group by p.k, p.country)
  select case when scope = 'city' then s.city else s.country end, s.country, s.n, round(s.km, 1), round(s.km / s.n, 1), s.me from s where s.w >= 3 and s.km > 0 order by s.km / s.n desc, 1 limit 50;
$$;

create or replace function public.group_rank(gid uuid, days int default 7) returns table(user_id uuid, name text, km numeric, me boolean) language sql stable security definer set search_path = public as $$
  select m.user_id, coalesce(p.display_name, 'Friend'), coalesce(round(sum(a.km), 1), 0), m.user_id = auth.uid() from group_members m left join profiles p on p.id = m.user_id
    left join activities a on a.user_id = m.user_id and not a.estimated and not way_hidden(m.user_id, auth.uid(), a.started_at) and a.started_at > now() - make_interval(days => least(greatest(group_rank.days, 1), 366))
  where m.group_id = gid and in_group(gid, auth.uid()) and not blocked_between(m.user_id, auth.uid()) and (coalesce(p.show_on_board, false) or m.user_id = auth.uid()) group by m.user_id, p.display_name order by 3 desc limit 100;
$$;

create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.64' $$;
grant execute on function public.breath_schema() to anon, authenticated;
notify pgrst, 'reload schema';
select public.breath_schema() as server_version;
