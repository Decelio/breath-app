-- Breath: from server 1.0.62 to 1.0.63. Short, so that the Supabase editor can also save it. Only for a server that already says 1.0.62; schema.sql beside this file is always complete.
-- Running it twice does no harm. What it does: a name in the ranking of people can be opened.
do $$ begin if public.breath_schema() not in ('1.0.62', '1.0.63') then raise exception 'This server is %, run schema.sql instead', public.breath_schema(); end if; end $$;

-- 1.0.63 (his wish of 2027-01-02): a name in the ranking opens the page. Only people who may also be found in the search, and my own circle; for the others user_id stays empty and the row cannot be tapped.
drop function if exists public.board(int, text);
create or replace function public.board(days int default 7, kind text default null)
returns table(name text, km numeric, pts numeric, is_me boolean, user_id uuid)
language sql security definer set search_path = public stable as $$
  select coalesce(p.display_name, 'Runner'), round(sum(a.km), 1), round(sum(a.km * kind_points(a.kind))), a.user_id = auth.uid(),
    case when a.user_id = auth.uid() or linked(auth.uid(), a.user_id) or ((p.searchable or page_public(p.id)) and not is_minor(auth.uid()) and not is_minor(p.id)) then a.user_id end
  from activities a join profiles p on p.id = a.user_id
  where a.started_at > now() - make_interval(days => least(greatest(days, 1), 31)) and not a.estimated and (board.kind is null or a.kind = board.kind)
    and not way_hidden(a.user_id, auth.uid(), a.started_at)
    and (a.user_id = auth.uid() or (p.show_on_board and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = a.user_id) or (b.blocked = auth.uid() and b.blocker = a.user_id))))
  group by a.user_id, p.id, p.display_name, p.searchable
  order by case when board.kind is null then sum(a.km * kind_points(a.kind)) else sum(a.km) end desc, a.user_id
  limit 20;
$$;
revoke execute on function public.board(int, text) from public, anon;
grant execute on function public.board(int, text) to authenticated;

create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.63' $$;
grant execute on function public.breath_schema() to anon, authenticated;
notify pgrst, 'reload schema';
select public.breath_schema() as server_version;
