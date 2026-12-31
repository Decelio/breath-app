-- Breath: from server 1.0.55 to 1.0.59. Short, so that the Supabase editor can also save it. Only for a server that already says 1.0.55;
-- schema.sql beside this file is always complete and may be run instead. Running this twice does no harm.
do $$ begin if public.breath_schema() not in ('1.0.55', '1.0.59') then raise exception 'This server is %, run schema.sql instead', public.breath_schema(); end if; end $$;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('friend', 'guard_you', 'guard_me', 'accepted', 'comment', 'post_cheer', 'cheer', 'nudge', 'dm', 'challenge', 'group',
  'follow', 'reshare', 'mod_removed', 'mod_done', 'comment_reply', 'nudge_water', 'nudge_sit', 'mention', 'mention_g', 'coffee', 'promise', 'promise_ok', 'promise_ask', 'promise_end', 'promise_mine', 'friend_post'));

-- ---------- 1.0.59: posts that others can see, posts that come back, the public page of everybody, a bell for a friend's posts ----------
-- a removed post waits 30 days before it is really gone, so that nothing is lost by one wrong tap; until then nobody sees it, and its author can bring it back or erase it at once
alter table public.posts add column if not exists deleted_at timestamptz;
create index if not exists posts_deleted on public.posts(deleted_at) where deleted_at is not null;
create index if not exists posts_public_time on public.posts(created_at desc) where visibility = 'public' or as_page;
-- a Guardian sees what a friend sees: until 1.0.58 a Guardian who was not also a friend found an empty page
create or replace function public.can_see_post(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p.deleted_at is null and not p.hidden and not blocked_between(p.author, u) and (p.author = u
    or (p.group_id is null and p.visibility in ('friends', 'public') and linked(p.author, u))
    or (p.group_id is null and p.visibility = 'public' and page_public(p.author))
    or (p.group_id is not null and in_group(p.group_id, u))
    or (p.group_id is not null and p.as_page and group_is_page(p.group_id)));
$$;
create or replace function public.can_react(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select can_see_post(p, u) and not is_suspended(u) and (p.author = u or linked(p.author, u) or (p.group_id is not null and in_group(p.group_id, u)) or is_adult(u));
$$;
create or replace function public.feed2(grp uuid default null, before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  with ppl as (select auth.uid() as id union select user_b from friendships where user_a = auth.uid() union select user_a from friendships where user_b = auth.uid() union select followed from follows where follower = auth.uid()
    union select member from circle_links where supporter = auth.uid() union select supporter from circle_links where member = auth.uid()),
  gr as (select group_id as id from group_follows where user_id = auth.uid() union select group_id from group_members where user_id = auth.uid()),
  pick as (
    select p.id from ppl cross join lateral (select x.id, x.created_at from posts x where x.author = ppl.id and x.group_id is null and (feed2.before is null or x.created_at < feed2.before) and can_see_post(x, auth.uid()) order by x.created_at desc limit 30) p
    where feed2.grp is null
    union all
    select p.id from gr cross join lateral (select x.id, x.created_at from posts x where x.group_id = gr.id and x.as_page and (feed2.before is null or x.created_at < feed2.before) and can_see_post(x, auth.uid()) order by x.created_at desc limit 30) p
    where feed2.grp is null
    union all
    (select x.id from posts x where feed2.grp is not null and x.group_id = feed2.grp and in_group(feed2.grp, auth.uid()) and (feed2.before is null or x.created_at < feed2.before) and can_see_post(x, auth.uid()) order by x.created_at desc limit 30))
  select post_json(p, auth.uid()) from posts p where p.id in (select id from pick) order by p.created_at desc limit 30;
$$;
create or replace function public.post_delete(id uuid) returns void language sql security definer set search_path = public as $$
  update posts p set deleted_at = now() where p.id = post_delete.id and p.deleted_at is null and (p.author = auth.uid() or (p.group_id is not null and group_role(p.group_id, auth.uid()) in ('owner', 'admin')));
$$;
create or replace function public.posts_removed() returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'kind', p.kind, 'km', p.km, 'body', left(p.body, 120), 'photo', coalesce(p.photo, p.photos[1]), 'created_at', p.created_at, 'deleted_at', p.deleted_at, 'days', greatest(1, 30 - floor(extract(epoch from now() - p.deleted_at) / 86400)::int))
  from posts p where p.author = auth.uid() and p.deleted_at > now() - interval '30 days' order by p.deleted_at desc limit 60;
$$;
create or replace function public.post_restore(id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update posts p set deleted_at = null where p.id = post_restore.id and p.author = auth.uid() and p.deleted_at > now() - interval '30 days';
  if not found then raise exception 'not_found'; end if;
end $$;
create or replace function public.post_erase(id uuid) returns void language sql security definer set search_path = public as $$
  delete from posts p where p.id = post_erase.id and p.author = auth.uid() and p.deleted_at is not null;
$$;
create or replace function public.posts_tidy() returns int language plpgsql security definer set search_path = public as $$
declare n int; ph text[];
begin
  select array_agg(x) into ph from (select p.photo as x from posts p where p.deleted_at < now() - interval '30 days' and p.photo is not null union select unnest(p.photos) from posts p where p.deleted_at < now() - interval '30 days') q;
  delete from posts p where p.deleted_at < now() - interval '30 days'; get diagnostics n = row_count;
  begin perform set_config('storage.allow_delete_query', 'true', true); delete from storage.objects o where o.bucket_id = 'post-media' and o.name = any (ph)
    and not exists (select 1 from posts p where p.photo = o.name or o.name = any (p.photos)) and not exists (select 1 from pages g where o.name = any (g.photos)); exception when others then null; end;
  return n;
end $$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('breath-posts', '20 4 * * *', 'select public.posts_tidy()'); end if;
exception when others then raise notice 'posts_tidy is not scheduled: %', sqlerrm;
end $$;
-- posts of public pages, newest first: only adults show and see them, nobody who blocked me, never my own
create or replace function public.explore(before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  select post_json(p, auth.uid()) from (
    select x.* from posts x where (x.visibility = 'public' or x.as_page) and x.author <> auth.uid() and is_adult(auth.uid()) and (explore.before is null or x.created_at < explore.before)
      and ((x.group_id is null and x.visibility = 'public' and page_public(x.author)) or (x.as_page and group_is_page(x.group_id))) and x.reshare_of is null and can_see_post(x, auth.uid())
    order by x.created_at desc limit 30) p order by p.created_at desc;
$$;
-- a bell for the posts of one friend, off until somebody turns it on
create table if not exists public.post_bells (user_id uuid not null references auth.users(id) on delete cascade, friend uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(), primary key (user_id, friend));
create index if not exists post_bells_friend on public.post_bells(friend);
alter table public.post_bells enable row level security; revoke all on public.post_bells from anon, authenticated;
create or replace function public.post_bell(uid uuid, on_ boolean default null) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if on_ is true then
    if not linked(auth.uid(), post_bell.uid) or auth.uid() = post_bell.uid then raise exception 'not_friends'; end if;
    insert into post_bells(user_id, friend) values (auth.uid(), post_bell.uid) on conflict do nothing;
  elsif on_ is false then delete from post_bells b where b.user_id = auth.uid() and b.friend = post_bell.uid; end if;
  return exists (select 1 from post_bells b where b.user_id = auth.uid() and b.friend = post_bell.uid);
end $$;
create or replace function public.trg_post_bells() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.group_id is null and new.visibility in ('friends', 'public') then
    perform notify(b.user_id, 'friend_post', new.author, new.id) from post_bells b where b.friend = new.author and linked(b.user_id, new.author) and can_see_post(new, b.user_id);
  end if;
  return null;
end $$;
drop trigger if exists post_bells_tell on public.posts;
create trigger post_bells_tell after insert on public.posts for each row execute function public.trg_post_bells();
-- after a new installation the app compares what it got with what the server has
create or replace function public.my_counts() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('posts', (select count(*) from posts p where p.author = auth.uid() and p.deleted_at is null), 'acts', (select count(*) from activities a where a.user_id = auth.uid()),
    'friends', (select count(*) from friendships f where auth.uid() in (f.user_a, f.user_b)), 'steps', (select count(*) from daily_steps d where d.user_id = auth.uid()),
    'guards', (select count(*) from circle_links c where auth.uid() in (c.supporter, c.member)));
$$;
-- a phone that does not know my age (just installed) must not wipe the one the account knows: without it the page could not stay public
create or replace function public.keep_age() returns trigger language plpgsql set search_path = public as $$
begin if new.age_band is null and old.age_band is not null then new.age_band := old.age_band; end if; return new; end $$;
drop trigger if exists profiles_keep_age on public.profiles;
create trigger profiles_keep_age before update on public.profiles for each row execute function public.keep_age();
grant execute on function public.posts_removed(), public.post_restore(uuid), public.post_erase(uuid), public.explore(timestamptz), public.post_bell(uuid, boolean), public.my_counts() to authenticated;
revoke execute on function public.posts_tidy() from public, anon, authenticated;
revoke execute on function public.posts_removed(), public.post_restore(uuid), public.post_erase(uuid), public.explore(timestamptz), public.post_bell(uuid, boolean), public.my_counts(), public.keep_age(), public.trg_post_bells() from public, anon;
revoke execute on function public.keep_age(), public.trg_post_bells() from authenticated;

create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.59' $$;
notify pgrst, 'reload schema';
select public.breath_schema() as server_version;
