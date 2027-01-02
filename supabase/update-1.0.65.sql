-- Breath: from server 1.0.64 to 1.0.65. Short, so that the Supabase editor can also save it. Only for a server that already says 1.0.64; schema.sql beside this file is always complete.
-- Running it twice does no harm. What it does: "our week" for a Guardian and the person he looks after. Nothing is deleted or moved.
do $$ begin if public.breath_schema() not in ('1.0.64', '1.0.65') then raise exception 'This server is %, run schema.sql instead', public.breath_schema(); end if; end $$;

-- =====================================================================
-- 1.0.65 of the server (app 1.0.64): "our week" (his yes of 2027-01-02). Two people see on which of the last seven days each of them moved: only yes or no,
-- no kilometres, no times, no places. The Guardian shows his own days too and can switch that off. With a promise one says how the Guardian should help.
--  state of a day: 1 = moved, 0 = nothing arrived, -1 = nothing to show (hidden)
-- =====================================================================
alter table public.promises add column if not exists help text not null default 'cheer';
alter table public.promises drop constraint if exists promises_help_check;
alter table public.promises add constraint promises_help_check check (help in ('cheer', 'ask', 'walk'));
alter table public.profiles add column if not exists guard_back boolean not null default true;
create or replace function public.promise_help(pid uuid, how text) returns void language plpgsql security definer set search_path = public as $$
begin
  if promise_help.how is null or promise_help.how not in ('cheer', 'ask', 'walk') then raise exception 'bad_input'; end if;
  update promises p set help = promise_help.how where p.id = promise_help.pid and p.user_id = auth.uid() and p.to_day >= current_date;
end $$;
create or replace function public.set_guard_back(on_ boolean) returns void language sql security definer set search_path = public as $$ update profiles set guard_back = coalesce(set_guard_back.on_, true) where id = auth.uid(); $$;
create or replace function public.our_week(zone text default 'UTC') returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); z text := 'UTC'; t0 date; res jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from pg_timezone_names n where n.name = our_week.zone) then z := our_week.zone; end if;
  t0 := (now() at time zone z)::date;
  with l as (select c.member as uid, true as i, false as mine from circle_links c where c.supporter = me union all select c.supporter, false, true from circle_links c where c.member = me),
  u as (select l.uid, bool_or(l.i) as i, bool_or(l.mine) as mine from l where not blocked_between(me, l.uid) group by l.uid)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.uid, 'i', u.i, 'mine', u.mine,
    'days', case when (u.i and p.stats_vis = 'friends' and coalesce(p.share_km, true)) or (u.mine and p.guard_back) then
      (select jsonb_agg(case when case when u.i then day_hidden(u.uid, me, d.d) else exists (select 1 from day_hides h where h.user_id = u.uid and h.day = d.d) end then -1
         when exists (select 1 from activities a where a.user_id = u.uid and a.started_at > now() - interval '9 days' and (a.started_at at time zone z)::date = d.d
           and case when u.i then not way_hidden(u.uid, me, a.started_at) else not exists (select 1 from day_hides h where h.user_id = u.uid and h.day = (a.started_at at time zone h.tz)::date) end) then 1 else 0 end order by d.d)
       from (select t0 - g as d from generate_series(0, 6) g) d) end,
    'help', case when u.i then (select q.help from promises q where q.user_id = u.uid and q.guardian = me and q.to_day > current_date - 7 order by q.to_day desc, q.created_at desc limit 1) end,
    'myhelp', case when u.mine then (select q.help from promises q where q.user_id = me and q.guardian = u.uid and q.to_day >= current_date order by q.created_at desc limit 1) end)), '[]'::jsonb)
  into res from u join profiles p on p.id = u.uid;
  return jsonb_build_object('back', (select guard_back from profiles where id = me), 'L', res);
end $$;
grant execute on function public.our_week(text), public.promise_help(uuid, text), public.set_guard_back(boolean) to authenticated;

revoke execute on function public.our_week(text), public.promise_help(uuid, text), public.set_guard_back(boolean) from public, anon;
create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.65' $$;
grant execute on function public.breath_schema() to anon, authenticated;
notify pgrst, 'reload schema';
select public.breath_schema() as server_version;
