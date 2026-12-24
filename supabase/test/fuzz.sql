-- Thousands of random taps by made-up people (1.0.33): groups, pages, following, challenges between groups. Whatever the order, these must stay true. Prints FUZZ_OK. Changes nothing (rollback).
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
set client_min_messages = warning;
begin;
truncate auth.users cascade;
insert into auth.users(id) select ('00000000-0000-0000-0000-0000000fff' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 24) n;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-0000000fff' || lpad(n::text, 2, '0'))::uuid, 'F' || n, case when n % 8 = 0 then '13-17' else '25-34' end from generate_series(1, 24) n;
create temp table seen(what text, n int default 1);
do $$
declare i int; u uuid; g uuid; h uuid; d uuid; v uuid; op int; e text; k int; fr boolean; may boolean; q circle_requests; bad text; known text := 'not_allowed|not_admin|not_member|not_found|not_public|adults_only|already|same_group|too_many|young|is_owner|owner|not_friend|limit|group_full|suspended|own_code';
begin
  perform setseed(0.42);
  for i in 1..6000 loop
    select id into u from profiles order by random() limit 1; select id into g from groups order by random() limit 1; select id into h from groups order by random() limit 1; select id into v from profiles order by random() limit 1; select id into d from group_duels order by (status = 'asked') desc, random() limit 1;
    op := floor(random() * 21); fr := are_friends(u, v); may := false; if op in (10, 11) and random() < .7 then select x.b into g from group_duels x where x.id = d; end if;
    if op in (5, 6, 8, 9, 10, 11, 12, 13, 14) and random() < .7 then select m.user_id into u from group_members m where m.group_id = g and m.role <> 'member' order by random() limit 1; end if;   -- mostly people who may
    if u is null then continue; end if; perform set_config('request.uid', u::text, true);
    begin
      if op >= 15 then select * into q from circle_requests c where c.status = 'pending' and c.kind = 'friend' and c.to_user = u limit 1; end if;
      if op in (15, 16) then may := person_rel(u, v) = 'received' or (page_public(u) and page_public(v) and is_adult(u) and exists (select 1 from follows f where f.follower = v and f.followed = u)); perform person_follow(v, true);
        if not fr and are_friends(u, v) and not may then raise exception 'NOBODY AGREED %', i; end if;
      elsif op = 17 then perform person_follow(v, false); if person_rel(u, v) not in ('none', 'received') then raise exception 'STILL CONNECTED'; end if;
      elsif op = 18 then if q.id is not null then perform answer_request(q.id, random() < .7); end if; elsif op = 19 then perform page_save(random() < .7, 'x'); elsif op = 20 then perform follower_remove(v); if exists (select 1 from followers_of(u) l where l.id = v) then raise exception 'STILL A FOLLOWER'; end if;
      elsif op = 0 and (select count(*) from groups) < 9 then perform group_create('Group ' || i, null, case when random() < .8 then 'public' else 'invite' end);
      elsif op in (1, 2, 3) then perform group_join(g); elsif op = 4 then perform group_leave(g);
      elsif op in (5, 6) then perform group_page_save(g, random() < .85, 'about', 'Torino', 'IT'); elsif op = 7 then perform group_follow(g, random() < .7);
      elsif op in (8, 9) then perform duel_new(g, h, 'T', (array[null, 'walk', 'bike'])[1 + floor(random() * 3)], (array[1, 3, 7, 30, 99, -4])[1 + floor(random() * 6)]);
      elsif op in (10, 11) then perform duel_answer(d, random() < .7); elsif op = 12 then perform duel_cancel(d);
      elsif op = 13 then perform group_set_admin(g, v, random() < .6); else if random() < .5 then perform group_remove(g, v); else insert into activities(user_id, kind, km, seconds, started_at) values (u, 'walk', 2, 1500, now() - random() * interval '9 days'); end if; end if;
      insert into seen values ('ok ' || op);
    exception when others then e := sqlerrm; if e !~ known then raise exception 'step %: % (tap %)', i, e, op; end if; insert into seen values (e); end;
    -- time goes by: some challenges end, the daily limit of new ones starts again
    if i % 40 = 0 then update group_duels x set starts_at = starts_at - interval '2 days', ends_at = ends_at - interval '2 days', created_at = created_at - interval '2 days'; perform count(*) from duels(); end if;
    if i % 10 = 0 then
      select string_agg(w, '; ') into bad from (
        select 'group without people' as w where exists (select 1 from groups x where not exists (select 1 from group_members m where m.group_id = x.id))
        union all select 'not exactly one owner' where exists (select 1 from groups x where (select count(*) from group_members m where m.group_id = x.id and m.role = 'owner') <> 1)
        union all select 'owner is somebody else' where exists (select 1 from groups x where not exists (select 1 from group_members m where m.group_id = x.id and m.user_id = x.owner and m.role = 'owner'))
        union all select 'two open challenges of one pair' where exists (select 1 from group_duels x where x.status = 'asked' or (x.status = 'on' and x.ends_at > now()) group by least(x.a, x.b), greatest(x.a, x.b) having count(*) > 1)
        union all select 'running without a beginning' where exists (select 1 from group_duels x where x.status = 'on' and (x.starts_at is null or x.ends_at <= x.starts_at or x.na < 1 or x.nb < 1))
        union all select 'result before the end' where exists (select 1 from group_duels x where x.fin is not null and x.ends_at > now())
        union all select 'a minor follows a page' where exists (select 1 from group_follows f where not is_adult(f.user_id))
        union all select 'friends, but not for both' where exists (select 1 from friendships x where person_rel(x.user_a, x.user_b) <> 'friend' or person_rel(x.user_b, x.user_a) <> 'friend')
        union all select 'a follower is counted twice' where exists (select 1 from profiles x where (select count(*) from followers_of(x.id)) <> (select count(distinct l.id) from followers_of(x.id) l) or exists (select 1 from followers_of(x.id) l where l.id = x.id))
        union all select 'a minor follows without a yes' where exists (select 1 from follows f where not is_adult(f.follower) or not is_adult(f.followed))
        union all select 'strange number' where exists (select 1 from group_duels x, lateral (select duel_now(x) as j) r where x.status = 'on' and ((r.j->>'an')::int < 1 or (r.j->>'akm')::numeric < 0 or r.j->>'bkm' is null))) z;
      if bad is not null then raise exception 'after step %: % (last tap %)', i, bad, op; end if;
    end if;
  end loop;
  foreach k in array array[1, 4, 6, 7, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] loop if not exists (select 1 from seen where what = 'ok ' || k) then raise exception 'tap % never worked, the test tests nothing', k; end if; end loop;
end $$;
select what, count(*) from seen group by 1 order by 2 desc;
select 'FUZZ_OK';
rollback;
