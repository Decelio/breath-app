-- Breath 1.0.8 — free Supabase backend.
-- How to use: Supabase dashboard -> SQL Editor -> New query -> paste this whole file -> Run.
-- Then: Authentication -> Sign In / Providers -> turn ON "Allow anonymous sign-ins".
-- Every table uses row-level security: people only ever read their own rows,
-- plus the small summaries that the functions below choose to share.

create extension if not exists pgcrypto;

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 24),
  age_band text check (age_band in ('u13','13-17','18-24','25-34','35-49','50+')),
  goal_steps int check (goal_steps between 1000 and 50000),
  show_on_board boolean not null default true,
  offers_support boolean not null default false,
  wants_support boolean not null default false,
  invite_code text unique not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profile: read own" on public.profiles;
drop policy if exists "profile: insert own" on public.profiles;
drop policy if exists "profile: update own" on public.profiles;
create policy "profile: read own" on public.profiles for select using (id = auth.uid());
create policy "profile: insert own" on public.profiles for insert with check (id = auth.uid());
create policy "profile: update own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Under-18s are never shown on public boards, whatever the app sends.
create or replace function public.profiles_guard() returns trigger language plpgsql as $$
begin
  if new.age_band in ('u13','13-17') then new.show_on_board := false; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles for each row execute function public.profiles_guard();

-- ---------- activities ----------
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('walk','run','hike','bike','mtb','wheel')),
  km numeric(7,3) not null check (km >= 0 and km < 300),
  seconds int not null check (seconds >= 0 and seconds < 86400),
  co2_kg numeric(7,3),
  elevation_gain_m int check (elevation_gain_m between 0 and 9000),
  started_at timestamptz not null default now()
);
-- upgrading from 1.0.1:
alter table public.activities drop constraint if exists activities_kind_check;
alter table public.activities add constraint activities_kind_check check (kind in ('walk','run','hike','bike','mtb','wheel'));
alter table public.activities add column if not exists elevation_gain_m int;
create index if not exists activities_user_time on public.activities(user_id, started_at desc);
alter table public.activities enable row level security;
drop policy if exists "activities: own" on public.activities;
create policy "activities: own" on public.activities for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Server-side anti-cheat: average speed must fit the activity type.
create or replace function public.activities_guard() returns trigger language plpgsql as $$
declare kmh numeric;
begin
  if new.seconds > 0 then
    kmh := new.km / (new.seconds / 3600.0);
    if (new.kind = 'walk' and kmh > 12) or (new.kind = 'run' and kmh > 25) or (new.kind = 'hike' and kmh > 10)
       or (new.kind = 'bike' and kmh > 45) or (new.kind = 'mtb' and kmh > 40) or (new.kind = 'wheel' and kmh > 20) then
      raise exception 'speed_not_plausible';
    end if;
  end if;
  new.co2_kg := round(new.km * 0.17, 3);
  return new;
end $$;
drop trigger if exists activities_guard on public.activities;
create trigger activities_guard before insert on public.activities for each row execute function public.activities_guard();

-- ---------- support circle (Guardian <-> Member) ----------
create table if not exists public.circle_links (
  supporter uuid not null references auth.users(id) on delete cascade,  -- the Guardian
  member uuid not null references auth.users(id) on delete cascade,     -- the person being supported (owner of the code)
  created_at timestamptz not null default now(),
  primary key (supporter, member),
  check (supporter <> member)
);
alter table public.circle_links enable row level security;
drop policy if exists "links: see own" on public.circle_links;
drop policy if exists "links: leave" on public.circle_links;
create policy "links: see own" on public.circle_links for select using (supporter = auth.uid() or member = auth.uid());
create policy "links: leave" on public.circle_links for delete using (supporter = auth.uid() or member = auth.uid());

create table if not exists public.cheers (
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  kind smallint not null check (kind between 1 and 4),   -- preset messages only, no free text
  created_at timestamptz not null default now()
);
alter table public.cheers enable row level security;
drop policy if exists "cheers: send to circle" on public.cheers;
drop policy if exists "cheers: see mine" on public.cheers;
create policy "cheers: send to circle" on public.cheers for insert with check (
  from_user = auth.uid() and exists (
    select 1 from public.circle_links l
    where (l.supporter = auth.uid() and l.member = to_user) or (l.member = auth.uid() and l.supporter = to_user)));
create policy "cheers: see mine" on public.cheers for select using (to_user = auth.uid() or from_user = auth.uid());

-- ---------- problem reports (for the municipality panel) ----------
create table if not exists public.reports (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('equipment','path','litter','crossing','light','other')),
  note text check (char_length(note) <= 400),
  lat double precision, lon double precision,
  photo_path text,
  status text not null default 'received' check (status in ('received','forwarded','progress','solved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists "reports: insert own" on public.reports;
drop policy if exists "reports: read own" on public.reports;
create policy "reports: insert own" on public.reports for insert with check (user_id = auth.uid() and status = 'received');
create policy "reports: read own" on public.reports for select using (user_id = auth.uid());
-- City staff change "status" in the Supabase Table Editor (or a future dashboard); the app shows each step.

insert into storage.buckets (id, name, public) values ('report-photos', 'report-photos', false) on conflict (id) do nothing;
drop policy if exists "report photos: upload own folder" on storage.objects;
create policy "report photos: upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- functions the app calls ----------
create or replace function public.join_circle(code text) returns text
language plpgsql security definer set search_path = public as $$
declare target uuid; tname text;
begin
  select id, coalesce(display_name, 'Friend') into target, tname from profiles where invite_code = upper(trim(code));
  if target is null then raise exception 'code_not_found'; end if;
  if target = auth.uid() then raise exception 'own_code'; end if;
  insert into circle_links(supporter, member) values (auth.uid(), target) on conflict do nothing;
  return tname;
end $$;

drop function if exists public.my_circle();
create function public.my_circle()
returns table(user_id uuid, name text, week_km numeric, last_active timestamptz, role text)
language sql security definer set search_path = public stable as $$
  with l as (
    select member as uid, 'member'::text as role from circle_links where supporter = auth.uid()
    union all
    select supporter, 'supporter' from circle_links where member = auth.uid()
  ), u as (select uid, min(role) as role from l group by uid)
  select u.uid, coalesce(p.display_name, 'Friend'),
    coalesce((select round(sum(a.km), 1) from activities a where a.user_id = u.uid and a.started_at > now() - interval '7 days'), 0),
    (select max(a.started_at) from activities a where a.user_id = u.uid),
    u.role
  from u left join profiles p on p.id = u.uid;
$$;

create or replace function public.my_cheers()
returns table(from_name text, kind smallint, created_at timestamptz)
language sql security definer set search_path = public stable as $$
  select coalesce(p.display_name, 'Friend'), c.kind, c.created_at
  from cheers c left join profiles p on p.id = c.from_user
  where c.to_user = auth.uid() order by c.created_at desc limit 20;
$$;

create or replace function public.board(days int default 7)
returns table(name text, km numeric, is_me boolean)
language sql security definer set search_path = public stable as $$
  select coalesce(p.display_name, 'Runner'), round(sum(a.km), 1), a.user_id = auth.uid()
  from activities a join profiles p on p.id = a.user_id
  where a.started_at > now() - make_interval(days => least(greatest(days, 1), 31))
    and (p.show_on_board or a.user_id = auth.uid())
  group by a.user_id, p.display_name
  order by 2 desc limit 20;
$$;

create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
$$;

revoke execute on function public.join_circle(text), public.my_circle(), public.my_cheers(), public.board(int), public.delete_my_data() from public, anon;
grant execute on function public.join_circle(text), public.my_circle(), public.my_cheers(), public.board(int), public.delete_my_data() to authenticated;

-- =====================================================================
-- 1.0.6: weekly friend challenge + partner rewards
-- =====================================================================

-- Daily step totals (one row per user per day; the app upserts the last 7 days).
create table if not exists public.daily_steps (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  steps integer not null check (steps between 0 and 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_steps enable row level security;
drop policy if exists "steps: own" on public.daily_steps;
create policy "steps: own" on public.daily_steps for all using (user_id = auth.uid()) with check (user_id = auth.uid() and day >= current_date - 8 and day <= current_date + 1);

-- This week's steps (Monday to today) for me and everyone in my circle, either direction.
create or replace function public.circle_week()
returns table (user_id uuid, name text, steps bigint, is_me boolean)
language sql security definer set search_path = public as $$
  with people as (
    select auth.uid() as uid
    union select member from circle_links where supporter = auth.uid()
    union select supporter from circle_links where member = auth.uid()
  )
  select p.uid, coalesce(pr.display_name, '?'),
         coalesce((select sum(s.steps) from daily_steps s where s.user_id = p.uid and s.day >= date_trunc('week', current_date)::date), 0),
         p.uid = auth.uid()
  from people p left join profiles pr on pr.id = p.uid
  order by 3 desc limit 50;
$$;
revoke all on function public.circle_week() from public, anon;
grant execute on function public.circle_week() to authenticated;

-- Partner offers. Anyone signed in can see the offer, never the code; the code comes
-- from redeem_offer() once the server-side activity log reaches the offer's threshold.
create table if not exists public.offers (
  id bigint generated always as identity primary key,
  partner text not null,
  title text not null,
  details text,
  lang text,                        -- null = all languages, else 'en','fa','it','de','nl'
  city text,                        -- null = everywhere
  min_km_30d numeric not null default 0,
  code text not null,
  url text,
  max_redemptions integer,
  active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz
);
alter table public.offers enable row level security;
drop policy if exists "offers: live" on public.offers;
create policy "offers: live" on public.offers for select using (active and now() >= starts_at and (ends_at is null or now() < ends_at));
revoke select on public.offers from anon, authenticated;
grant select (id, partner, title, details, lang, city, min_km_30d, url, ends_at) on public.offers to authenticated;

create table if not exists public.redemptions (
  user_id uuid not null references auth.users(id) on delete cascade,
  offer_id bigint not null references public.offers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, offer_id)
);
alter table public.redemptions enable row level security;
drop policy if exists "redemptions: see own" on public.redemptions;
create policy "redemptions: see own" on public.redemptions for select using (user_id = auth.uid());

create or replace function public.redeem_offer(offer bigint)
returns text language plpgsql security definer set search_path = public as $$
declare o offers; km numeric; used integer;
begin
  select * into o from offers where id = offer and active and now() >= starts_at and (ends_at is null or now() < ends_at);
  if not found then raise exception 'offer_not_found'; end if;
  if exists (select 1 from redemptions where user_id = auth.uid() and offer_id = offer) then return o.code; end if;
  select coalesce(sum(a.km), 0) into km from activities a where a.user_id = auth.uid() and a.started_at > now() - interval '30 days';
  if km < o.min_km_30d then raise exception 'not_enough_km'; end if;
  if o.max_redemptions is not null then
    select count(*) into used from redemptions where offer_id = offer;
    if used >= o.max_redemptions then raise exception 'offer_used_up'; end if;
  end if;
  insert into redemptions (user_id, offer_id) values (auth.uid(), offer);
  return o.code;
end $$;
revoke all on function public.redeem_offer(bigint) from public, anon;
grant execute on function public.redeem_offer(bigint) to authenticated;

-- Example (run in the SQL editor when a partner signs up):
-- insert into offers (partner, title, details, city, min_km_30d, code, url, ends_at)
-- values ('Caffè Verde', '10% off any drink', 'Show the code at the till.', 'Torino', 15, 'BREATH10', 'https://example.com', now() + interval '60 days');

-- "Delete my data" also clears the new tables.
create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from redemptions where user_id = auth.uid();
  delete from daily_steps where user_id = auth.uid();
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
$$;

-- =====================================================================
-- 1.0.7: safer support circles
--  * a code only works after its owner agreed to share (shares_circle)
--  * "what my Guardians see" is enforced here, not only in the app
--  * 8-character codes without look-alike letters, can be replaced at any time
--  * 10 code tries per hour, at most 3 supporters for under-18s
--  * anyone can remove someone from their circle; max 5 cheers a day to the same person
-- =====================================================================
alter table public.profiles add column if not exists shares_circle boolean not null default false;
alter table public.profiles add column if not exists share_km boolean not null default true;
alter table public.profiles add column if not exists share_last boolean not null default true;

create or replace function public.new_invite_code() returns text language sql volatile set search_path = public as $$
  -- gen_random_uuid() is built into Postgres 13+ (no extension or search_path needed); bytes 0-5 and 10-11 are fully random.
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(r.b, i) % 32), 1), '' order by k)
  from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as b) r,
       unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) with ordinality as x(i, k);
$$;
alter table public.profiles alter column invite_code set default public.new_invite_code();

-- The client can't pick its own code; it only changes through rotate_invite_code().
create or replace function public.profiles_guard() returns trigger language plpgsql as $$
begin
  if new.age_band in ('u13','13-17') then new.show_on_board := false; end if;
  if tg_op = 'INSERT' then new.invite_code := public.new_invite_code();
  elsif new.invite_code is distinct from old.invite_code and coalesce(current_setting('breath.rotate', true), '') <> 'on' then new.invite_code := old.invite_code;
  end if;
  new.updated_at := now();
  return new;
end $$;

create table if not exists public.join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_attempts_user on public.join_attempts(user_id, at desc);
alter table public.join_attempts enable row level security;   -- no policies: only the functions below touch it

-- Returns the person's name, or null when the code is wrong (a raised error would also undo the attempt count).
create or replace function public.join_circle(code text) returns text
language plpgsql security definer set search_path = public as $$
declare t profiles; n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from join_attempts where user_id = auth.uid() and at < now() - interval '1 day';   -- kept one day only
  select count(*) into n from join_attempts where user_id = auth.uid() and at > now() - interval '1 hour';
  if n >= 10 then raise exception 'too_many_tries'; end if;
  insert into join_attempts(user_id) values (auth.uid());
  select * into t from profiles where invite_code = upper(regexp_replace(coalesce(code, ''), '\s', '', 'g'));
  if t.id is null or not t.shares_circle then return null; end if;
  if t.id = auth.uid() then raise exception 'own_code'; end if;
  if t.age_band in ('u13','13-17')
     and not exists (select 1 from circle_links where member = t.id and supporter = auth.uid())
     and (select count(*) from circle_links where member = t.id) >= 3 then raise exception 'circle_full'; end if;
  insert into circle_links(supporter, member) values (auth.uid(), t.id) on conflict do nothing;
  return coalesce(t.display_name, 'Friend');
end $$;

-- People I support (role 'member') show only what they chose to share; people who support me (role 'supporter') show no numbers.
drop function if exists public.my_circle();   -- 1.0.50: both_ways = we are each other's Guardian; the role alone said only half of it, and the app then told such a person "you have no Guardian"
create function public.my_circle()
returns table(user_id uuid, name text, week_km numeric, last_active timestamptz, role text, both_ways boolean)
language sql security definer set search_path = public stable as $$
  with l as (
    select member as uid, 'member'::text as role from circle_links where supporter = auth.uid()
    union all
    select supporter, 'supporter' from circle_links where member = auth.uid()
  ), u as (select uid, min(role) as role, count(distinct role) = 2 as both_ways from l group by uid)
  select u.uid, coalesce(p.display_name, 'Friend'),
    case when u.role = 'member' and coalesce(p.share_km, true)
      then coalesce((select round(sum(a.km), 1) from activities a where a.user_id = u.uid and a.started_at > now() - interval '7 days'), 0) end,
    case when u.role = 'member' and coalesce(p.share_last, true)
      then (select max(a.started_at) from activities a where a.user_id = u.uid) end,
    u.role, u.both_ways
  from u left join profiles p on p.id = u.uid;
$$;

-- Weekly race: people who turned "km" sharing off are left out.
create or replace function public.circle_week()
returns table (user_id uuid, name text, steps bigint, is_me boolean)
language sql security definer set search_path = public as $$
  with people as (
    select auth.uid() as uid
    union select member from circle_links where supporter = auth.uid()
    union select supporter from circle_links where member = auth.uid()
  )
  select p.uid, coalesce(pr.display_name, '?'),
         coalesce((select sum(s.steps) from daily_steps s where s.user_id = p.uid and s.day >= date_trunc('week', current_date)::date), 0),
         p.uid = auth.uid()
  from people p left join profiles pr on pr.id = p.uid
  where p.uid = auth.uid() or coalesce(pr.share_km, true)
  order by 3 desc limit 50;
$$;

create or replace function public.leave_circle(other uuid) returns void
language sql security definer set search_path = public as $$
  delete from circle_links where (supporter = auth.uid() and member = other) or (member = auth.uid() and supporter = other);
$$;

create or replace function public.rotate_invite_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  perform set_config('breath.rotate', 'on', true);
  update profiles set invite_code = new_invite_code() where id = auth.uid() returning invite_code into c;
  perform set_config('breath.rotate', '', true);
  if c is null then raise exception 'no_profile'; end if;
  return c;
end $$;

create or replace function public.cheers_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  if (select count(*) from cheers where from_user = new.from_user and to_user = new.to_user and created_at > now() - interval '1 day') >= 5 then
    raise exception 'cheer_limit';
  end if;
  return new;
end $$;
drop trigger if exists cheers_guard on public.cheers;
create trigger cheers_guard before insert on public.cheers for each row execute function public.cheers_guard();

create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from join_attempts where user_id = auth.uid();
  delete from redemptions where user_id = auth.uid();
  delete from daily_steps where user_id = auth.uid();
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
$$;

revoke execute on function public.leave_circle(uuid), public.rotate_invite_code() from public, anon;
grant execute on function public.leave_circle(uuid), public.rotate_invite_code() to authenticated;
revoke execute on function public.join_circle(text), public.my_circle(), public.circle_week(), public.delete_my_data() from public, anon;
grant execute on function public.join_circle(text), public.my_circle(), public.circle_week(), public.delete_my_data() to authenticated;

-- =====================================================================
-- 1.0.8: "Offer my support" links
--  accept_support(code): the code's owner (who offered to support) becomes MY supporter.
--  Works only if the owner turned "I'd like to support others" on; same 10-tries-an-hour limit;
--  an under-18 accepting is still limited to 3 supporters.
-- =====================================================================
create or replace function public.accept_support(code text) returns text
language plpgsql security definer set search_path = public as $$
declare t profiles; me profiles; n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from join_attempts where user_id = auth.uid() and at < now() - interval '1 day';
  select count(*) into n from join_attempts where user_id = auth.uid() and at > now() - interval '1 hour';
  if n >= 10 then raise exception 'too_many_tries'; end if;
  insert into join_attempts(user_id) values (auth.uid());
  select * into t from profiles where invite_code = upper(regexp_replace(coalesce(code, ''), '\s', '', 'g'));
  if t.id is null or not t.offers_support then return null; end if;
  if t.id = auth.uid() then raise exception 'own_code'; end if;
  select * into me from profiles where id = auth.uid();
  if me.age_band in ('u13','13-17')
     and not exists (select 1 from circle_links where member = auth.uid() and supporter = t.id)
     and (select count(*) from circle_links where member = auth.uid()) >= 3 then raise exception 'circle_full'; end if;
  insert into circle_links(supporter, member) values (t.id, auth.uid()) on conflict do nothing;
  return coalesce(t.display_name, 'Friend');
end $$;
revoke execute on function public.accept_support(text) from public, anon;
grant execute on function public.accept_support(text) to authenticated;

-- =====================================================================
-- Table permissions. New Supabase projects no longer grant these automatically,
-- so they are listed here explicitly (and kept minimal). Row-level security above
-- still decides WHICH rows each person may touch.
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.activities to authenticated;
grant select, delete on public.circle_links to authenticated;          -- links are only created by join_circle / accept_support
grant select, insert on public.cheers to authenticated;
grant select, insert on public.reports to authenticated;
grant select, insert, update on public.daily_steps to authenticated;
grant select on public.redemptions to authenticated;
revoke all on public.offers from anon, authenticated;
grant select (id, partner, title, details, lang, city, min_km_30d, url, ends_at) on public.offers to authenticated;
revoke all on public.join_attempts from anon, authenticated;

-- =====================================================================
-- 1.0.9: fair rankings
--  * each activity carries the app's own id (so re-sending is harmless) and whether its distance was estimated
--  * board(days, kind): one kind ranked by km, or kind = null for the total score (Green Points = km x points per km of that kind)
--  * estimated activities never count in rankings
-- =====================================================================
alter table public.activities add column if not exists client_id text;
alter table public.activities add column if not exists estimated boolean not null default false;
create unique index if not exists activities_client on public.activities(user_id, client_id);   -- several NULLs (old rows) are allowed

create or replace function public.kind_points(k text) returns numeric language sql immutable as $$
  select case k when 'walk' then 10 when 'run' then 10 when 'hike' then 12 when 'bike' then 4 when 'mtb' then 5 when 'wheel' then 10 else 0 end::numeric;
$$;

drop function if exists public.board(int);
drop function if exists public.board(int, text);
create or replace function public.board(days int default 7, kind text default null)
returns table(name text, km numeric, pts numeric, is_me boolean)
language sql security definer set search_path = public stable as $$
  select coalesce(p.display_name, 'Runner'), round(sum(a.km), 1), round(sum(a.km * kind_points(a.kind))), a.user_id = auth.uid()
  from activities a join profiles p on p.id = a.user_id
  where a.started_at > now() - make_interval(days => least(greatest(days, 1), 31))
    and not a.estimated
    and (board.kind is null or a.kind = board.kind)
    and (p.show_on_board or a.user_id = auth.uid())
  group by a.user_id, p.display_name
  order by case when board.kind is null then sum(a.km * kind_points(a.kind)) else sum(a.km) end desc
  limit 20;
$$;
revoke execute on function public.board(int, text) from public, anon;
grant execute on function public.board(int, text) to authenticated;
grant update, delete on public.activities to authenticated;

-- =====================================================================
-- 1.0.9: friends and Guardians by search and request
--  * every person gets a Breath ID (handle), e.g. @hadi.t — they can change it
--  * search: adults are found by name or Breath ID; under-18s only by their exact Breath ID,
--    and under-18s themselves can only search by exact Breath ID. Anyone can hide from search.
--  * requests: 'friend', 'guard_you' ("I'd like to be your Guardian"), 'guard_me' ("will you be my Guardian?")
--  * blocking removes friendship and Guardian links and stops new requests both ways
-- =====================================================================
alter table public.profiles add column if not exists handle text;
alter table public.profiles add column if not exists searchable boolean not null default true;
create unique index if not exists profiles_handle on public.profiles(handle);
do $$ begin
  alter table public.profiles add constraint profiles_handle_format check (handle ~ '^[a-z0-9._]{3,20}$');
exception when duplicate_object then null; end $$;

create table if not exists public.friendships (
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);
alter table public.friendships enable row level security;
drop policy if exists "friends: see mine" on public.friendships;
create policy "friends: see mine" on public.friendships for select using (auth.uid() in (user_a, user_b));

create table if not exists public.circle_requests (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('friend', 'guard_you', 'guard_me')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);
create unique index if not exists circle_requests_open on public.circle_requests(from_user, to_user, kind) where status = 'pending';
alter table public.circle_requests enable row level security;   -- only the functions below read or write it

create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "blocks: mine" on public.blocks;
create policy "blocks: mine" on public.blocks for select using (blocker = auth.uid());

create or replace function public.is_minor(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select age_band in ('u13', '13-17') from profiles where id = u), false);
$$;
create or replace function public.blocked_between(x uuid, y uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x));
$$;
create or replace function public.are_friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_a = least(x, y) and user_b = greatest(x, y));
$$;

create or replace function public.set_handle(h text) returns text
language plpgsql security definer set search_path = public as $$
declare v text := lower(trim(both '@ ' from coalesce(h, '')));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if v !~ '^[a-z0-9._]{3,20}$' then raise exception 'handle_format'; end if;
  if exists (select 1 from profiles where handle = v and id <> auth.uid()) then raise exception 'handle_taken'; end if;
  update profiles set handle = v where id = auth.uid();
  if not found then raise exception 'no_profile'; end if;
  return v;
end $$;

create or replace function public.search_people(q text)
returns table(user_id uuid, name text, handle text, relation text)
language plpgsql security definer set search_path = public stable as $$
declare v text := lower(trim(both '@ ' from coalesce(q, ''))); me_minor boolean := is_minor(auth.uid());
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if length(v) < 2 then return; end if;
  return query
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    case when are_friends(auth.uid(), p.id) then 'friend'
         when exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = auth.uid() and r.to_user = p.id) then 'sent'
         when exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = p.id and r.to_user = auth.uid()) then 'received'
         else 'none' end
  from profiles p
  where p.id <> auth.uid() and p.searchable and not blocked_between(auth.uid(), p.id)
    and (
      p.handle = v                                                     -- exact Breath ID: everyone
      or (not me_minor and not is_minor(p.id) and length(v) >= 3 and
          (p.handle like v || '%' or lower(p.display_name) like '%' || v || '%'))
    )
  order by (p.handle = v) desc, p.display_name
  limit 20;
end $$;

create or replace function public.send_request(to_user uuid, kind text) returns text
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if to_user = auth.uid() then raise exception 'own_code'; end if;
  if kind not in ('friend', 'guard_you', 'guard_me') then raise exception 'bad_kind'; end if;
  if not exists (select 1 from profiles where id = to_user) or blocked_between(auth.uid(), to_user) then raise exception 'not_found'; end if;
  select count(*) into n from circle_requests where from_user = auth.uid() and created_at > now() - interval '1 day';
  if n >= 30 then raise exception 'too_many_tries'; end if;
  if kind = 'friend' and are_friends(auth.uid(), to_user) then return 'already'; end if;
  -- they already asked me the same thing: accept it straight away
  if exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = send_request.to_user and r.to_user = auth.uid()
             and r.kind = case send_request.kind when 'guard_you' then 'guard_me' when 'guard_me' then 'guard_you' else 'friend' end) then
    perform answer_request((select r.id from circle_requests r where r.status = 'pending' and r.from_user = send_request.to_user and r.to_user = auth.uid()
             and r.kind = case send_request.kind when 'guard_you' then 'guard_me' when 'guard_me' then 'guard_you' else 'friend' end limit 1), true);
    return 'accepted';
  end if;
  insert into circle_requests(from_user, to_user, kind) values (auth.uid(), send_request.to_user, send_request.kind) on conflict do nothing;
  return 'sent';
end $$;

create or replace function public.answer_request(id uuid, accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare r circle_requests; g uuid; m uuid;
begin
  select * into r from circle_requests c where c.id = answer_request.id and c.to_user = auth.uid() and c.status = 'pending';
  if r.id is null then raise exception 'not_found'; end if;
  if not accept then update circle_requests set status = 'declined' where circle_requests.id = r.id; return 'declined'; end if;
  if blocked_between(r.from_user, r.to_user) then raise exception 'not_found'; end if;
  if r.kind = 'friend' then
    insert into friendships(user_a, user_b) values (least(r.from_user, r.to_user), greatest(r.from_user, r.to_user)) on conflict do nothing;
  else
    g := case r.kind when 'guard_you' then r.from_user else r.to_user end;   -- the Guardian
    m := case r.kind when 'guard_you' then r.to_user else r.from_user end;   -- the person they support
    if is_minor(m) and not exists (select 1 from circle_links where member = m and supporter = g)
       and (select count(*) from circle_links where member = m) >= 3 then raise exception 'circle_full'; end if;
    insert into circle_links(supporter, member) values (g, m) on conflict do nothing;
  end if;
  update circle_requests set status = 'accepted' where circle_requests.id = r.id;
  return 'accepted';
end $$;

create or replace function public.cancel_request(id uuid) returns void
language sql security definer set search_path = public as $$
  delete from circle_requests c where c.id = cancel_request.id and c.from_user = auth.uid() and c.status = 'pending';
$$;

create or replace function public.my_requests()
returns table(id uuid, other uuid, name text, handle text, kind text, incoming boolean, created_at timestamptz)
language sql security definer set search_path = public stable as $$
  select r.id, case when r.to_user = auth.uid() then r.from_user else r.to_user end,
         coalesce(p.display_name, 'Friend'), p.handle, r.kind, r.to_user = auth.uid(), r.created_at
  from circle_requests r join profiles p on p.id = case when r.to_user = auth.uid() then r.from_user else r.to_user end
  where r.status = 'pending' and auth.uid() in (r.from_user, r.to_user)
  order by r.created_at desc limit 50;
$$;

drop function if exists public.my_friends();   -- 1.0.10 adds a column; dropping keeps this file safe to run again
create function public.my_friends()
returns table(user_id uuid, name text, handle text, guards_me boolean, i_guard boolean, since timestamptz)
language sql security definer set search_path = public stable as $$
  select o.uid, coalesce(p.display_name, 'Friend'), p.handle,
    exists (select 1 from circle_links l where l.supporter = o.uid and l.member = auth.uid()),
    exists (select 1 from circle_links l where l.supporter = auth.uid() and l.member = o.uid),
    o.since
  from (select case when user_a = auth.uid() then user_b else user_a end as uid, created_at as since
        from friendships where auth.uid() in (user_a, user_b)) o
  left join profiles p on p.id = o.uid
  order by 2;
$$;

create or replace function public.unfriend(other uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships where user_a = least(auth.uid(), other) and user_b = greatest(auth.uid(), other);
$$;

create or replace function public.block_user(other uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if other = auth.uid() then return; end if;
  insert into blocks(blocker, blocked) values (auth.uid(), other) on conflict do nothing;
  delete from friendships where user_a = least(auth.uid(), other) and user_b = greatest(auth.uid(), other);
  delete from circle_links where (supporter = auth.uid() and member = other) or (member = auth.uid() and supporter = other);
  delete from circle_requests where (from_user = auth.uid() and to_user = other) or (from_user = other and to_user = auth.uid());
end $$;
create or replace function public.unblock_user(other uuid) returns void
language sql security definer set search_path = public as $$ delete from blocks where blocker = auth.uid() and blocked = other; $$;

-- cheers: friends can cheer each other too
drop policy if exists "cheers: send to circle" on public.cheers;
create policy "cheers: send to circle" on public.cheers for insert with check (
  from_user = auth.uid() and not public.blocked_between(auth.uid(), to_user) and (public.are_friends(auth.uid(), to_user) or exists (
    select 1 from public.circle_links l
    where (l.supporter = auth.uid() and l.member = to_user) or (l.member = auth.uid() and l.supporter = to_user))));

-- weekly race: friends join it too
create or replace function public.circle_week()
returns table (user_id uuid, name text, steps bigint, is_me boolean)
language sql security definer set search_path = public as $$
  with people as (
    select auth.uid() as uid
    union select member from circle_links where supporter = auth.uid()
    union select supporter from circle_links where member = auth.uid()
    union select case when user_a = auth.uid() then user_b else user_a end from friendships where auth.uid() in (user_a, user_b)
  )
  select p.uid, coalesce(pr.display_name, '?'),
         coalesce((select sum(s.steps) from daily_steps s where s.user_id = p.uid and s.day >= date_trunc('week', current_date)::date), 0),
         p.uid = auth.uid()
  from people p left join profiles pr on pr.id = p.uid
  where p.uid = auth.uid() or coalesce(pr.share_km, true)
  order by 3 desc limit 50;
$$;

create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from join_attempts where user_id = auth.uid();
  delete from circle_requests where from_user = auth.uid() or to_user = auth.uid();
  delete from friendships where auth.uid() in (user_a, user_b);
  delete from blocks where blocker = auth.uid() or blocked = auth.uid();
  delete from redemptions where user_id = auth.uid();
  delete from daily_steps where user_id = auth.uid();
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
$$;

grant select on public.friendships, public.blocks to authenticated;
revoke all on public.circle_requests from anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['set_handle(text)', 'search_people(text)', 'send_request(uuid, text)', 'answer_request(uuid, boolean)', 'cancel_request(uuid)',
    'my_requests()', 'my_friends()', 'unfriend(uuid)', 'block_user(uuid)', 'unblock_user(uuid)', 'circle_week()', 'delete_my_data()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
revoke execute on function public.is_minor(uuid) from public, anon, authenticated;   -- used only inside the functions above

-- =====================================================================
-- 1.0.9: Breath feed and groups
--  * posts go to friends or to one group; a route is stored only as the privacy-trimmed line the phone sends
--  * cheers (one per person), comments, reports (3 reports hide a post/comment/message until reviewed)
--  * groups: invite-only or public; under-18s can only join by invitation; owner/admins can remove members
--  * everything goes through the functions below (no direct table access), with daily limits against spam
-- =====================================================================
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  about text check (char_length(about) <= 300),
  visibility text not null default 'invite' check (visibility in ('invite', 'public')),
  owner uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);
create unique index if not exists group_invites_open on public.group_invites(group_id, user_id) where status = 'pending';
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references auth.users(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,      -- null = my friends
  kind text check (kind in ('walk', 'run', 'hike', 'bike', 'mtb', 'wheel')),
  km numeric, seconds int, co2_kg numeric, estimated boolean not null default false, commute boolean not null default false,
  route jsonb,                                                       -- privacy-trimmed segments only: [[[lat,lon],...],...]
  body text check (char_length(body) <= 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists posts_time on public.posts(created_at desc);
create table if not exists public.post_cheers (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists group_messages_time on public.group_messages(group_id, created_at desc);
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  target text not null check (target in ('post', 'comment', 'message')),
  target_id uuid not null,
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  unique (reporter, target, target_id)
);
do $$ declare t text; begin
  foreach t in array array['groups', 'group_members', 'group_invites', 'posts', 'post_cheers', 'comments', 'group_messages', 'content_reports'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
  end loop;
end $$;

create or replace function public.in_group(g uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = u);
$$;
create or replace function public.group_role(g uuid, u uuid) returns text language sql stable security definer set search_path = public as $$
  select role from group_members where group_id = g and user_id = u;
$$;
create or replace function public.can_see_post(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select not p.hidden and not blocked_between(p.author, u) and (p.author = u
    or (p.group_id is null and are_friends(p.author, u))
    or (p.group_id is not null and in_group(p.group_id, u)));
$$;
create or replace function public.daily_count(tbl text, col text, u uuid) returns int language plpgsql stable security definer set search_path = public as $$
declare n int; begin execute format('select count(*) from %I where %I = $1 and created_at > now() - interval ''1 day''', tbl, col) into n using u; return n; end $$;

-- ---------- posts ----------
create or replace function public.post_create(group_id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, commute boolean, route jsonb, body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare id uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if post_create.group_id is not null and not in_group(post_create.group_id, auth.uid()) then raise exception 'not_member'; end if;
  if daily_count('posts', 'author', auth.uid()) >= 20 then raise exception 'too_many_tries'; end if;
  if route is not null and (jsonb_typeof(route) <> 'array' or pg_column_size(route) > 60000) then raise exception 'bad_route'; end if;
  insert into posts(author, group_id, kind, km, seconds, co2_kg, estimated, commute, route, body)
  values (auth.uid(), post_create.group_id, kind, km, seconds, co2_kg, coalesce(estimated, false), coalesce(commute, false), route, nullif(trim(body), ''))
  returning posts.id into id;
  return id;
end $$;

create or replace function public.feed(grp uuid default null, before timestamptz default null)
returns table(id uuid, author uuid, name text, handle text, group_id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, commute boolean,
              route jsonb, body text, created_at timestamptz, cheers bigint, cheered boolean, comments bigint, mine boolean)
language sql security definer set search_path = public stable as $$
  select p.id, p.author, coalesce(pr.display_name, 'Friend'), pr.handle, p.group_id, p.kind, p.km, p.seconds, p.co2_kg, p.estimated, p.commute, p.route, p.body, p.created_at,
    (select count(*) from post_cheers c where c.post_id = p.id),
    exists (select 1 from post_cheers c where c.post_id = p.id and c.user_id = auth.uid()),
    (select count(*) from comments c where c.post_id = p.id and not c.hidden),
    p.author = auth.uid()
  from posts p left join profiles pr on pr.id = p.author
  where can_see_post(p, auth.uid())
    and (feed.grp is null and p.group_id is null or p.group_id = feed.grp)
    and (feed.before is null or p.created_at < feed.before)
  order by p.created_at desc limit 30;
$$;

create or replace function public.post_delete(id uuid) returns void language sql security definer set search_path = public as $$
  delete from posts p where p.id = post_delete.id and (p.author = auth.uid() or (p.group_id is not null and group_role(p.group_id, auth.uid()) in ('owner', 'admin')));
$$;

create or replace function public.post_cheer(id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare p posts;
begin
  select * into p from posts where posts.id = post_cheer.id;
  if p.id is null or not can_see_post(p, auth.uid()) then raise exception 'not_found'; end if;
  if exists (select 1 from post_cheers where post_id = p.id and user_id = auth.uid()) then
    delete from post_cheers where post_id = p.id and user_id = auth.uid(); return false;
  end if;
  insert into post_cheers(post_id, user_id) values (p.id, auth.uid()); return true;
end $$;

create or replace function public.post_comments(post uuid)
returns table(id uuid, author uuid, name text, handle text, body text, created_at timestamptz, mine boolean, can_delete boolean)
language plpgsql security definer set search_path = public stable as $$
declare p posts;
begin
  select * into p from posts where posts.id = post_comments.post;
  if p.id is null or not can_see_post(p, auth.uid()) then raise exception 'not_found'; end if;
  return query select c.id, c.author, coalesce(pr.display_name, 'Friend'), pr.handle, c.body, c.created_at, c.author = auth.uid(),
    c.author = auth.uid() or p.author = auth.uid() or (p.group_id is not null and group_role(p.group_id, auth.uid()) in ('owner', 'admin'))
  from comments c left join profiles pr on pr.id = c.author
  where c.post_id = p.id and not c.hidden and not blocked_between(c.author, auth.uid())
  order by c.created_at limit 200;
end $$;

create or replace function public.comment_add(post uuid, body text) returns uuid language plpgsql security definer set search_path = public as $$
declare p posts; id uuid;
begin
  select * into p from posts where posts.id = comment_add.post;
  if p.id is null or not can_see_post(p, auth.uid()) then raise exception 'not_found'; end if;
  if daily_count('comments', 'author', auth.uid()) >= 100 then raise exception 'too_many_tries'; end if;
  insert into comments(post_id, author, body) values (p.id, auth.uid(), trim(comment_add.body)) returning comments.id into id;
  return id;
end $$;

create or replace function public.comment_delete(id uuid) returns void language sql security definer set search_path = public as $$
  delete from comments c using posts p where c.id = comment_delete.id and p.id = c.post_id
    and (c.author = auth.uid() or p.author = auth.uid() or (p.group_id is not null and group_role(p.group_id, auth.uid()) in ('owner', 'admin')));
$$;

-- three different people reporting the same thing hide it until someone reviews it
create or replace function public.report_content(target text, target_id uuid, reason text) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into content_reports(reporter, target, target_id, reason) values (auth.uid(), report_content.target, report_content.target_id, left(reason, 300)) on conflict do nothing;
  select count(*) into n from content_reports r where r.target = report_content.target and r.target_id = report_content.target_id;
  if n >= 3 then
    if target = 'post' then update posts set hidden = true where posts.id = target_id;
    elsif target = 'comment' then update comments set hidden = true where comments.id = target_id;
    else update group_messages set hidden = true where group_messages.id = target_id; end if;
  end if;
end $$;

-- ---------- groups ----------
create or replace function public.group_create(name text, about text, visibility text) returns uuid language plpgsql security definer set search_path = public as $$
declare id uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from groups where owner = auth.uid()) >= 10 then raise exception 'too_many_tries'; end if;
  if is_minor(auth.uid()) and visibility = 'public' then raise exception 'young_public'; end if;
  insert into groups(name, about, visibility, owner) values (trim(group_create.name), nullif(trim(about), ''), coalesce(visibility, 'invite'), auth.uid()) returning groups.id into id;
  insert into group_members(group_id, user_id, role) values (id, auth.uid(), 'owner');
  return id;
end $$;

drop function if exists public.my_groups();
create or replace function public.my_groups()
returns table(id uuid, name text, about text, visibility text, role text, members bigint, last_message timestamptz)
language sql security definer set search_path = public stable as $$
  select g.id, g.name, g.about, g.visibility, m.role, (select count(*) from group_members x where x.group_id = g.id),
    (select max(created_at) from group_messages gm where gm.group_id = g.id)
  from groups g join group_members m on m.group_id = g.id and m.user_id = auth.uid() order by g.name;
$$;

create or replace function public.group_search(q text)
returns table(id uuid, name text, about text, members bigint, joined boolean)
language sql security definer set search_path = public stable as $$
  select g.id, g.name, g.about, (select count(*) from group_members x where x.group_id = g.id), in_group(g.id, auth.uid())
  from groups g where g.visibility = 'public' and not is_minor(auth.uid()) and length(trim(q)) >= 2 and lower(g.name) like '%' || lower(trim(q)) || '%'
  order by 4 desc limit 20;
$$;

create or replace function public.group_join(id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from groups g where g.id = group_join.id and g.visibility = 'public') then raise exception 'not_found'; end if;
  if is_minor(auth.uid()) then raise exception 'young_public'; end if;
  insert into group_members(group_id, user_id) values (group_join.id, auth.uid()) on conflict do nothing;
end $$;

-- members invite their friends; under-18s join only this way
create or replace function public.group_invite(group_id uuid, user_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not in_group(group_invite.group_id, auth.uid()) then raise exception 'not_member'; end if;
  if not are_friends(auth.uid(), group_invite.user_id) then raise exception 'not_friend'; end if;
  if in_group(group_invite.group_id, group_invite.user_id) then return; end if;
  if daily_count('group_invites', 'invited_by', auth.uid()) >= 50 then raise exception 'too_many_tries'; end if;
  insert into group_invites(group_id, user_id, invited_by) values (group_invite.group_id, group_invite.user_id, auth.uid()) on conflict do nothing;
end $$;

create or replace function public.my_group_invites()
returns table(id uuid, group_id uuid, name text, about text, invited_by text)
language sql security definer set search_path = public stable as $$
  select i.id, g.id, g.name, g.about, coalesce(p.display_name, 'Friend')
  from group_invites i join groups g on g.id = i.group_id left join profiles p on p.id = i.invited_by
  where i.user_id = auth.uid() and i.status = 'pending' order by i.created_at desc;
$$;

create or replace function public.group_answer(id uuid, accept boolean) returns void language plpgsql security definer set search_path = public as $$
declare i group_invites;
begin
  select * into i from group_invites x where x.id = group_answer.id and x.user_id = auth.uid() and x.status = 'pending';
  if i.id is null then raise exception 'not_found'; end if;
  update group_invites set status = case when accept then 'accepted' else 'declined' end where group_invites.id = i.id;
  if accept then insert into group_members(group_id, user_id) values (i.group_id, auth.uid()) on conflict do nothing; end if;
end $$;

create or replace function public.group_members_list(gid uuid)
returns table(user_id uuid, name text, handle text, role text)
language plpgsql security definer set search_path = public stable as $$
begin
  if not in_group(group_members_list.gid, auth.uid()) then raise exception 'not_member'; end if;
  return query select m.user_id, coalesce(p.display_name, 'Friend'), p.handle, m.role
    from group_members m left join profiles p on p.id = m.user_id where m.group_id = group_members_list.gid order by m.role, 2;
end $$;

create or replace function public.group_leave(id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from group_members where group_id = group_leave.id and user_id = auth.uid();
  -- the owner leaving hands the group to the longest-standing member, or ends an empty group
  if not exists (select 1 from group_members where group_id = group_leave.id) then delete from groups where groups.id = group_leave.id;
  elsif not exists (select 1 from group_members where group_id = group_leave.id and role = 'owner') then
    update group_members set role = 'owner' where group_id = group_leave.id and user_id =
      (select user_id from group_members where group_id = group_leave.id order by (role = 'admin') desc, joined_at limit 1);
    update groups set owner = (select user_id from group_members where group_id = group_leave.id and role = 'owner') where groups.id = group_leave.id;
  end if;
end $$;

create or replace function public.group_remove(id uuid, user_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  -- coalesce: a non-member has no role, which must count as "not allowed" (NULL would slip through)
  if coalesce(group_role(group_remove.id, auth.uid()), '') not in ('owner', 'admin') or coalesce(group_role(group_remove.id, group_remove.user_id), '') = 'owner' then raise exception 'not_allowed'; end if;
  delete from group_members where group_id = group_remove.id and group_members.user_id = group_remove.user_id;
end $$;

create or replace function public.group_set_admin(id uuid, user_id uuid, admin boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(group_role(group_set_admin.id, auth.uid()), '') <> 'owner' then raise exception 'not_allowed'; end if;
  update group_members set role = case when admin then 'admin' else 'member' end
  where group_id = group_set_admin.id and group_members.user_id = group_set_admin.user_id and role <> 'owner';
end $$;

-- ---------- group chat ----------
create or replace function public.group_chat(gid uuid, after timestamptz default null)
returns table(id uuid, author uuid, name text, body text, created_at timestamptz, mine boolean, can_delete boolean)
language plpgsql security definer set search_path = public stable as $$
begin
  if not in_group(group_chat.gid, auth.uid()) then raise exception 'not_member'; end if;
  return query select * from (
    select m.id, m.author, coalesce(p.display_name, 'Friend'), m.body, m.created_at, m.author = auth.uid(),
      m.author = auth.uid() or group_role(group_chat.gid, auth.uid()) in ('owner', 'admin')
    from group_messages m left join profiles p on p.id = m.author
    where m.group_id = group_chat.gid and not m.hidden and not blocked_between(m.author, auth.uid())
      and (group_chat.after is null or m.created_at > group_chat.after)
    order by m.created_at desc limit 100) x order by x.created_at;
end $$;

create or replace function public.group_send(id uuid, body text) returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  if not in_group(group_send.id, auth.uid()) then raise exception 'not_member'; end if;
  if daily_count('group_messages', 'author', auth.uid()) >= 300 then raise exception 'too_many_tries'; end if;
  insert into group_messages(group_id, author, body) values (group_send.id, auth.uid(), trim(group_send.body)) returning group_messages.id into mid;
  return mid;
end $$;

create or replace function public.message_delete(id uuid) returns void language sql security definer set search_path = public as $$
  delete from group_messages m where m.id = message_delete.id and (m.author = auth.uid() or group_role(m.group_id, auth.uid()) in ('owner', 'admin'));
$$;

create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from content_reports where reporter = auth.uid();
  delete from group_messages where author = auth.uid();
  delete from comments where author = auth.uid();
  delete from post_cheers where user_id = auth.uid();
  delete from posts where author = auth.uid();
  delete from group_invites where user_id = auth.uid() or invited_by = auth.uid();
  select public.group_leave(group_id) from group_members where user_id = auth.uid();
  delete from join_attempts where user_id = auth.uid();
  delete from circle_requests where from_user = auth.uid() or to_user = auth.uid();
  delete from friendships where auth.uid() in (user_a, user_b);
  delete from blocks where blocker = auth.uid() or blocked = auth.uid();
  delete from redemptions where user_id = auth.uid();
  delete from daily_steps where user_id = auth.uid();
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
$$;

do $$ declare f text; begin
  foreach f in array array['post_create(uuid, text, numeric, integer, numeric, boolean, boolean, jsonb, text)', 'feed(uuid, timestamptz)', 'post_delete(uuid)', 'post_cheer(uuid)',
    'post_comments(uuid)', 'comment_add(uuid, text)', 'comment_delete(uuid)', 'report_content(text, uuid, text)', 'group_create(text, text, text)', 'my_groups()',
    'group_search(text)', 'group_join(uuid)', 'group_invite(uuid, uuid)', 'my_group_invites()', 'group_answer(uuid, boolean)', 'group_members_list(uuid)',
    'group_leave(uuid)', 'group_remove(uuid, uuid)', 'group_set_admin(uuid, uuid, boolean)', 'group_chat(uuid, timestamptz)', 'group_send(uuid, text)',
    'message_delete(uuid)', 'delete_my_data()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['in_group(uuid, uuid)', 'group_role(uuid, uuid)', 'can_see_post(posts, uuid)', 'daily_count(text, text, uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;

-- =====================================================================
-- 1.0.9: challenges with in-app invitations
--  * two kinds: 'together' = a shared walk/ride at a time and meeting place (text only, never a live location),
--               'distance' = reach X car-free km together before the end date
--  * invite friends, or everyone in one of your groups; invitees accept or decline in the app
--  * progress counts only measured (not estimated) activities of the chosen kind between start and end
--  * under-18s: only their Guardians can invite them to a meetup ('together'); distance goals are fine with friends
-- =====================================================================
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator uuid not null references auth.users(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  type text not null check (type in ('together', 'distance')),
  title text not null check (char_length(title) between 2 and 60),
  kind text check (kind in ('walk', 'run', 'hike', 'bike', 'mtb', 'wheel')),   -- null = any way of moving
  goal_km numeric check (goal_km is null or goal_km between 1 and 10000),
  meet_at timestamptz,
  meet_place text check (char_length(meet_place) <= 80),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '92 days')
);
create table if not exists public.challenge_members (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'joined', 'declined')),
  invited_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
revoke all on public.challenges, public.challenge_members from anon, authenticated;

create or replace function public.is_guardian_of(g uuid, m uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from circle_links where supporter = g and member = m);
$$;

-- inviting one person, with the safety rules; returns true when an invitation was made
create or replace function public.challenge_invite_one(c challenges, who uuid, inviter uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if who = inviter or blocked_between(inviter, who) then return false; end if;
  if c.type = 'together' and is_minor(who) and not is_guardian_of(inviter, who) then return false; end if;
  insert into challenge_members(challenge_id, user_id, status, invited_by) values (c.id, who, 'invited', inviter) on conflict do nothing;
  return found;
end $$;

create or replace function public.challenge_create(type text, title text, kind text, goal_km numeric, meet_at timestamptz, meet_place text,
  ends_at timestamptz, group_id uuid, invitees uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare c challenges; u uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from challenges where creator = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many_tries'; end if;
  if challenge_create.group_id is not null and not in_group(challenge_create.group_id, auth.uid()) then raise exception 'not_member'; end if;
  if challenge_create.type = 'together' and challenge_create.meet_at is null then raise exception 'meet_at_needed'; end if;
  -- no meetups or goals in the past (5 minutes of grace for slow phones and clocks)
  if challenge_create.meet_at < now() - interval '5 minutes' or challenge_create.ends_at < now() then raise exception 'past_date'; end if;
  if challenge_create.type = 'distance' and challenge_create.goal_km is null then raise exception 'goal_needed'; end if;
  insert into challenges(creator, group_id, type, title, kind, goal_km, meet_at, meet_place, ends_at)
  values (auth.uid(), challenge_create.group_id, challenge_create.type, trim(challenge_create.title), challenge_create.kind, challenge_create.goal_km,
          challenge_create.meet_at, nullif(trim(challenge_create.meet_place), ''),
          coalesce(challenge_create.ends_at, coalesce(challenge_create.meet_at, now()) + interval '1 day'))
  returning * into c;
  insert into challenge_members(challenge_id, user_id, status) values (c.id, auth.uid(), 'joined');
  if c.group_id is not null then
    for u in select user_id from group_members where group_members.group_id = c.group_id loop perform challenge_invite_one(c, u, auth.uid()); end loop;
  end if;
  foreach u in array coalesce(invitees, '{}'::uuid[]) loop
    if are_friends(auth.uid(), u) then perform challenge_invite_one(c, u, auth.uid()); end if;
  end loop;
  return c.id;
end $$;

create or replace function public.challenge_progress(c challenges, u uuid) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(a.km), 0) from activities a
  where a.user_id = u and not a.estimated and a.started_at >= c.starts_at and a.started_at < c.ends_at and (c.kind is null or a.kind = c.kind);
$$;

create or replace function public.my_challenges()
returns table(id uuid, type text, title text, kind text, goal_km numeric, meet_at timestamptz, meet_place text, starts_at timestamptz, ends_at timestamptz,
              group_name text, creator_name text, my_status text, joined bigint, total_km numeric, my_km numeric, mine boolean)
language sql security definer set search_path = public stable as $$
  select c.id, c.type, c.title, c.kind, c.goal_km, c.meet_at, c.meet_place, c.starts_at, c.ends_at, g.name, coalesce(p.display_name, 'Friend'), m.status,
    (select count(*) from challenge_members x where x.challenge_id = c.id and x.status = 'joined'),
    (select coalesce(sum(challenge_progress(c, x.user_id)), 0) from challenge_members x where x.challenge_id = c.id and x.status = 'joined'),
    challenge_progress(c, auth.uid()), c.creator = auth.uid()
  from challenge_members m join challenges c on c.id = m.challenge_id
  left join groups g on g.id = c.group_id left join profiles p on p.id = c.creator
  where m.user_id = auth.uid() and m.status <> 'declined' and c.ends_at > now() - interval '14 days'
  order by (m.status = 'invited') desc, c.ends_at;
$$;

create or replace function public.challenge_board(id uuid)
returns table(user_id uuid, name text, status text, km numeric)
language plpgsql security definer set search_path = public stable as $$
declare c challenges;
begin
  select * into c from challenges where challenges.id = challenge_board.id;
  if c.id is null or not exists (select 1 from challenge_members x where x.challenge_id = c.id and x.user_id = auth.uid()) then raise exception 'not_found'; end if;
  return query select m.user_id, coalesce(p.display_name, 'Friend'), m.status, case when m.status = 'joined' then challenge_progress(c, m.user_id) else 0 end
    from challenge_members m left join profiles p on p.id = m.user_id
    where m.challenge_id = c.id and m.status <> 'declined' and not blocked_between(m.user_id, auth.uid())
    order by (m.status = 'joined') desc, 4 desc;
end $$;

create or replace function public.challenge_answer(id uuid, accept boolean) returns void language sql security definer set search_path = public as $$
  update challenge_members set status = case when accept then 'joined' else 'declined' end, updated_at = now()
  where challenge_id = challenge_answer.id and user_id = auth.uid();
$$;

create or replace function public.challenge_invite(id uuid, who uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where challenges.id = challenge_invite.id;
  if c.id is null or not exists (select 1 from challenge_members x where x.challenge_id = c.id and x.user_id = auth.uid() and x.status = 'joined') then raise exception 'not_found'; end if;
  if not are_friends(auth.uid(), who) then raise exception 'not_friend'; end if;
  return challenge_invite_one(c, who, auth.uid());
end $$;

create or replace function public.challenge_delete(id uuid) returns void language sql security definer set search_path = public as $$
  delete from challenges where challenges.id = challenge_delete.id and creator = auth.uid();
$$;

do $$ declare f text; begin
  foreach f in array array['challenge_create(text, text, text, numeric, timestamptz, text, timestamptz, uuid, uuid[])', 'my_challenges()', 'challenge_board(uuid)',
    'challenge_answer(uuid, boolean)', 'challenge_invite(uuid, uuid)', 'challenge_delete(uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['is_guardian_of(uuid, uuid)', 'challenge_invite_one(challenges, uuid, uuid)', 'challenge_progress(challenges, uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;

-- =====================================================================
-- 1.0.10: profiles, direct messages, nudges, notifications
--  * profile photo (small JPEG, max ~60 KB) and phone number, each visible to friends or to nobody
--  * profile_view: what a friend/Guardian may see — name, Breath ID, photo, weekly + total stats, phone — per the owner's choices
--  * direct messages between friends or Guardian links; blocked people can't write; reportable
--  * nudge: a Guardian's gentle "time to move" (max one every 6 hours to the same person)
--  * notifications: one list per person (bell in the app); each new row is also sent as a phone push when push is set up
-- =====================================================================
alter table public.profiles add column if not exists avatar text check (avatar is null or (avatar like 'data:image/jpeg;base64,%' and char_length(avatar) <= 90000));
alter table public.profiles add column if not exists avatar_vis text not null default 'friends' check (avatar_vis in ('friends', 'nobody'));
alter table public.profiles add column if not exists phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,24}$');
alter table public.profiles add column if not exists phone_vis text not null default 'nobody' check (phone_vis in ('friends', 'nobody'));
alter table public.profiles add column if not exists stats_vis text not null default 'friends' check (stats_vis in ('friends', 'nobody'));
alter table public.profiles add column if not exists lang text not null default 'en' check (lang in ('en', 'fa', 'it', 'de', 'nl'));

create or replace function public.linked(x uuid, y uuid) returns boolean language sql stable security definer set search_path = public as $$
  select are_friends(x, y) or exists (select 1 from circle_links where (supporter = x and member = y) or (supporter = y and member = x));
$$;

create or replace function public.profile_view(uid uuid)
returns table(user_id uuid, name text, handle text, avatar text, phone text, friend boolean, guards_me boolean, i_guard boolean, linked boolean,
              week_km numeric, total_km numeric, total_pts numeric, total_co2 numeric, activities bigint, active_days_30 bigint, since timestamptz)
language sql security definer set search_path = public stable as $$
  with p as (select * from profiles where id = profile_view.uid),
       l as (select (select linked(auth.uid(), profile_view.uid)) as ok, are_friends(auth.uid(), profile_view.uid) as fr, not blocked_between(auth.uid(), profile_view.uid) as nb)
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    case when l.ok and p.avatar_vis = 'friends' then p.avatar end,
    case when l.fr and p.phone_vis = 'friends' then p.phone end,
    l.fr,
    exists (select 1 from circle_links c where c.supporter = profile_view.uid and c.member = auth.uid()),
    exists (select 1 from circle_links c where c.supporter = auth.uid() and c.member = profile_view.uid),
    l.ok,
    case when l.ok and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id and not a.estimated and a.started_at > now() - interval '7 days') end,
    case when l.ok and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id and not a.estimated) end,
    case when l.ok and p.stats_vis = 'friends' then (select coalesce(round(sum(km * kind_points(kind))), 0) from activities a where a.user_id = p.id and not a.estimated) end,
    case when l.ok and p.stats_vis = 'friends' then (select coalesce(round(sum(co2_kg), 1), 0) from activities a where a.user_id = p.id and not a.estimated) end,
    case when l.ok and p.stats_vis = 'friends' then (select count(*) from activities a where a.user_id = p.id) end,
    case when l.ok and p.stats_vis = 'friends' then (select count(distinct a.started_at::date) from activities a where a.user_id = p.id and a.started_at > now() - interval '30 days') end,
    case when l.ok and p.stats_vis = 'friends' then (select min(a.started_at) from activities a where a.user_id = p.id) end
  from p, l where l.nb;
$$;

-- posts by one person that I'm allowed to see (their friends' feed posts; group posts only from groups we share)
create or replace function public.posts_of(uid uuid, before timestamptz default null)
returns table(id uuid, author uuid, name text, handle text, group_id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, commute boolean,
              route jsonb, body text, created_at timestamptz, cheers bigint, cheered boolean, comments bigint, mine boolean)
language sql security definer set search_path = public stable as $$
  select p.id, p.author, coalesce(pr.display_name, 'Friend'), pr.handle, p.group_id, p.kind, p.km, p.seconds, p.co2_kg, p.estimated, p.commute, p.route, p.body, p.created_at,
    (select count(*) from post_cheers c where c.post_id = p.id),
    exists (select 1 from post_cheers c where c.post_id = p.id and c.user_id = auth.uid()),
    (select count(*) from comments c where c.post_id = p.id and not c.hidden),
    p.author = auth.uid()
  from posts p left join profiles pr on pr.id = p.author
  where p.author = posts_of.uid and can_see_post(p, auth.uid()) and (posts_of.before is null or p.created_at < posts_of.before)
  order by p.created_at desc limit 20;
$$;

-- friends list now carries the small photo (only when the friend shares it with friends)
drop function if exists public.my_friends();
create function public.my_friends()
returns table(user_id uuid, name text, handle text, guards_me boolean, i_guard boolean, since timestamptz, avatar text)
language sql security definer set search_path = public stable as $$
  select o.uid, coalesce(p.display_name, 'Friend'), p.handle,
    exists (select 1 from circle_links l where l.supporter = o.uid and l.member = auth.uid()),
    exists (select 1 from circle_links l where l.supporter = auth.uid() and l.member = o.uid),
    o.since, case when p.avatar_vis = 'friends' then p.avatar end
  from (select case when user_a = auth.uid() then user_b else user_a end as uid, created_at as since
        from friendships where auth.uid() in (user_a, user_b)) o
  left join profiles p on p.id = o.uid
  order by 2;
$$;

-- ---------- notifications ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('friend', 'guard_you', 'guard_me', 'accepted', 'comment', 'post_cheer', 'cheer', 'nudge', 'dm', 'challenge', 'group')),
  actor uuid references auth.users(id) on delete cascade,
  ref uuid,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

-- push sending is set up by the owner: insert into push_config (url, secret) values ('https://<project>.supabase.co/functions/v1/push', '<secret>');
create table if not exists public.push_config (id int primary key default 1 check (id = 1), url text not null, secret text not null);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

create or replace function public.notify(u uuid, typ text, actor uuid, ref uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if u is null or u = actor or blocked_between(u, actor) then return; end if;
  -- the same thing from the same person within 10 minutes is one notification (e.g. many cheers or messages)
  if exists (select 1 from notifications n where n.user_id = u and n.type = typ and n.actor is not distinct from notify.actor and n.ref is not distinct from notify.ref
             and not n.read and n.created_at > now() - interval '10 minutes') then return; end if;
  insert into notifications(user_id, type, actor, ref) values (u, typ, actor, ref);
end $$;

-- every new notification is handed to the "push" Edge Function (if configured). Failure never blocks the app.
create or replace function public.notifications_push() returns trigger language plpgsql security definer set search_path = public as $$
declare c push_config;
begin
  select * into c from push_config where id = 1;
  if c.url is null or to_regproc('net.http_post') is null or not exists (select 1 from push_tokens where user_id = new.user_id) then return new; end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3)' using c.url,
      jsonb_build_object('user_id', new.user_id, 'type', new.type, 'ref', new.ref,
        'actor', (select coalesce(display_name, 'Friend') from profiles where id = new.actor), 'lang', (select lang from profiles where id = new.user_id)),
      jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret);
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications for each row execute function public.notifications_push();

create or replace function public.trg_requests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then perform notify(new.to_user, new.kind, new.from_user, new.id);
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' then perform notify(new.from_user, 'accepted', new.to_user, new.id); end if;
  return new;
end $$;
drop trigger if exists notify_requests on public.circle_requests;
create trigger notify_requests after insert or update on public.circle_requests for each row execute function public.trg_requests();

create or replace function public.trg_comments() returns trigger language plpgsql security definer set search_path = public as $$
begin perform notify((select author from posts where id = new.post_id), 'comment', new.author, new.post_id); return new; end $$;
drop trigger if exists notify_comments on public.comments;
create trigger notify_comments after insert on public.comments for each row execute function public.trg_comments();

create or replace function public.trg_post_cheers() returns trigger language plpgsql security definer set search_path = public as $$
begin perform notify((select author from posts where id = new.post_id), 'post_cheer', new.user_id, new.post_id); return new; end $$;
drop trigger if exists notify_post_cheers on public.post_cheers;
create trigger notify_post_cheers after insert on public.post_cheers for each row execute function public.trg_post_cheers();

create or replace function public.trg_cheers() returns trigger language plpgsql security definer set search_path = public as $$
begin perform notify(new.to_user, 'cheer', new.from_user, null); return new; end $$;
drop trigger if exists notify_cheers on public.cheers;
create trigger notify_cheers after insert on public.cheers for each row execute function public.trg_cheers();

create or replace function public.trg_group_invites() returns trigger language plpgsql security definer set search_path = public as $$
begin perform notify(new.user_id, 'group', new.invited_by, new.group_id); return new; end $$;
drop trigger if exists notify_group_invites on public.group_invites;
create trigger notify_group_invites after insert on public.group_invites for each row execute function public.trg_group_invites();

create or replace function public.trg_challenge_members() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status = 'invited' then perform notify(new.user_id, 'challenge', new.invited_by, new.challenge_id); end if; return new; end $$;
drop trigger if exists notify_challenge_members on public.challenge_members;
create trigger notify_challenge_members after insert on public.challenge_members for each row execute function public.trg_challenge_members();

create or replace function public.my_notifications()
returns table(id uuid, type text, actor uuid, actor_name text, ref uuid, read boolean, created_at timestamptz)
language sql security definer set search_path = public stable as $$
  select n.id, n.type, n.actor, coalesce(p.display_name, 'Friend'), n.ref, n.read, n.created_at
  from notifications n left join profiles p on p.id = n.actor
  where n.user_id = auth.uid() and (n.actor is null or not blocked_between(n.actor, auth.uid()))
  order by n.created_at desc limit 60;
$$;
create or replace function public.notifications_read() returns void language sql security definer set search_path = public as $$
  update notifications set read = true where user_id = auth.uid() and not read;
  delete from notifications where user_id = auth.uid() and created_at < now() - interval '60 days';
$$;
drop function if exists public.push_register(text);
create or replace function public.push_register(tok text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or length(coalesce(tok, '')) < 20 or length(tok) > 4096 then raise exception 'bad_token'; end if;
  insert into push_tokens(token, user_id) values (tok, auth.uid()) on conflict (token) do update set user_id = auth.uid(), updated_at = now();
end $$;
drop function if exists public.push_unregister(text);
create or replace function public.push_unregister(tok text) returns void language sql security definer set search_path = public as $$
  delete from push_tokens where push_tokens.token = push_unregister.tok and user_id = auth.uid();
$$;

-- ---------- nudge (Guardians only) ----------
create or replace function public.nudge(who uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from circle_links where supporter = auth.uid() and member = who) then raise exception 'not_guardian'; end if;
  if exists (select 1 from notifications where user_id = who and actor = auth.uid() and type = 'nudge' and created_at > now() - interval '6 hours') then raise exception 'too_many_tries'; end if;
  insert into notifications(user_id, type, actor) values (who, 'nudge', auth.uid());
end $$;

-- ---------- direct messages ----------
create table if not exists public.dm_messages (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references auth.users(id) on delete cascade,
  recipient uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  read boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists dm_pair on public.dm_messages(least(sender, recipient), greatest(sender, recipient), created_at desc);
alter table public.dm_messages enable row level security;
revoke all on public.dm_messages from anon, authenticated;

create or replace function public.dm_send(who uuid, body text) returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if blocked_between(auth.uid(), who) or not linked(auth.uid(), who) then raise exception 'not_friend'; end if;
  if (select count(*) from dm_messages where sender = auth.uid() and created_at > now() - interval '1 day') >= 500 then raise exception 'too_many_tries'; end if;
  insert into dm_messages(sender, recipient, body) values (auth.uid(), who, trim(dm_send.body)) returning id into mid;
  perform notify(who, 'dm', auth.uid(), null);
  return mid;
end $$;

create or replace function public.dm_thread(who uuid, after timestamptz default null)
returns table(id uuid, mine boolean, body text, created_at timestamptz, read boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if blocked_between(auth.uid(), who) then return; end if;
  update dm_messages set read = true where recipient = auth.uid() and sender = who and not read;
  return query select * from (
    select m.id, m.sender = auth.uid(), m.body, m.created_at, m.read from dm_messages m
    where ((m.sender = auth.uid() and m.recipient = who) or (m.sender = who and m.recipient = auth.uid())) and not m.hidden
      and (dm_thread.after is null or m.created_at > dm_thread.after)
    order by m.created_at desc limit 200) x order by x.created_at;
end $$;

create or replace function public.dm_list()
returns table(other uuid, name text, handle text, avatar text, last_body text, last_at timestamptz, last_mine boolean, unread bigint)
language sql security definer set search_path = public stable as $$
  with t as (
    select distinct on (case when sender = auth.uid() then recipient else sender end)
      case when sender = auth.uid() then recipient else sender end as other, body, created_at, sender = auth.uid() as mine
    from dm_messages where auth.uid() in (sender, recipient) and not hidden
    order by case when sender = auth.uid() then recipient else sender end, created_at desc)
  select t.other, coalesce(p.display_name, 'Friend'), p.handle, case when linked(auth.uid(), t.other) and p.avatar_vis = 'friends' then p.avatar end,
    left(t.body, 80), t.created_at, t.mine,
    (select count(*) from dm_messages m where m.sender = t.other and m.recipient = auth.uid() and not m.read and not m.hidden)
  from t left join profiles p on p.id = t.other
  where not blocked_between(auth.uid(), t.other)
  order by t.created_at desc limit 50;
$$;

-- reports can now also point at a direct message
alter table public.content_reports drop constraint if exists content_reports_target_check;
alter table public.content_reports add constraint content_reports_target_check check (target in ('post', 'comment', 'message', 'dm', 'profile', 'group'));
create or replace function public.report_content(target text, target_id uuid, reason text) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into content_reports(reporter, target, target_id, reason) values (auth.uid(), report_content.target, report_content.target_id, left(reason, 300)) on conflict do nothing;
  -- a reported direct message is hidden for the reporter's thread straight away (there is only one other person)
  if target = 'dm' then update dm_messages set hidden = true where dm_messages.id = target_id and recipient = auth.uid(); return; end if;
  select count(*) into n from content_reports r where r.target = report_content.target and r.target_id = report_content.target_id;
  if n >= 3 then
    if target = 'post' then update posts set hidden = true where posts.id = target_id;
    elsif target = 'comment' then update comments set hidden = true where comments.id = target_id;
    else update group_messages set hidden = true where group_messages.id = target_id; end if;
  end if;
end $$;

create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from push_tokens where user_id = auth.uid();
  delete from notifications where user_id = auth.uid() or actor = auth.uid();
  delete from dm_messages where sender = auth.uid() or recipient = auth.uid();
  delete from challenge_members where user_id = auth.uid();
  delete from challenges where creator = auth.uid();
  delete from content_reports where reporter = auth.uid();
  delete from group_messages where author = auth.uid();
  delete from comments where author = auth.uid();
  delete from post_cheers where user_id = auth.uid();
  delete from posts where author = auth.uid();
  delete from group_invites where user_id = auth.uid() or invited_by = auth.uid();
  select public.group_leave(group_id) from group_members where user_id = auth.uid();
  delete from join_attempts where user_id = auth.uid();
  delete from circle_requests where from_user = auth.uid() or to_user = auth.uid();
  delete from friendships where auth.uid() in (user_a, user_b);
  delete from blocks where blocker = auth.uid() or blocked = auth.uid();
  delete from redemptions where user_id = auth.uid();
  delete from daily_steps where user_id = auth.uid();
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
$$;

do $$ declare f text; begin
  foreach f in array array['my_friends()', 'profile_view(uuid)', 'posts_of(uuid, timestamptz)', 'my_notifications()', 'notifications_read()', 'push_register(text)', 'push_unregister(text)',
    'nudge(uuid)', 'dm_send(uuid, text)', 'dm_thread(uuid, timestamptz)', 'dm_list()', 'report_content(text, uuid, text)', 'delete_my_data()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['linked(uuid, uuid)', 'notify(uuid, text, uuid, uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;

-- =====================================================================
-- 1.0.12: phone pushes (Firebase Cloud Messaging through the "push" Edge Function)
--  * pg_net sends each new notification to the function; the function looks up the person's phone tokens and calls FCM v1
--  * every direct message is pushed (with a short preview, like Telegram); the bell still groups messages from one person
--  * the owner sets it up once: insert into push_config (url, secret) ...  (see supabase/functions/push/README.md)
-- =====================================================================
do $$ begin create extension if not exists pg_net with schema extensions; exception when others then null; end $$;   -- not available in plain Postgres (CI)

create or replace function public.push_send(u uuid, typ text, actor uuid, ref uuid, preview text default null) returns void
language plpgsql security definer set search_path = public as $$
declare c push_config;
begin
  select * into c from push_config where id = 1;
  if c.url is null or to_regproc('net.http_post') is null or not exists (select 1 from push_tokens where user_id = u) then return; end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3)' using c.url,
      jsonb_build_object('user_id', u, 'type', typ, 'ref', ref, 'actor_id', actor,
        'actor', (select coalesce(display_name, 'Friend') from profiles where id = actor),
        'preview', left(preview, 120), 'lang', (select lang from profiles where id = u)),
      jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret);
  exception when others then null;   -- a push problem must never stop the app
  end;
end $$;

create or replace function public.notifications_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type <> 'dm' then perform push_send(new.user_id, new.type, new.actor, new.ref); end if;   -- messages are pushed by dm_send
  return new;
end $$;

create or replace function public.dm_send(who uuid, body text) returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if blocked_between(auth.uid(), who) or not linked(auth.uid(), who) then raise exception 'not_friend'; end if;
  if (select count(*) from dm_messages where sender = auth.uid() and created_at > now() - interval '1 day') >= 500 then raise exception 'too_many_tries'; end if;
  insert into dm_messages(sender, recipient, body) values (auth.uid(), who, trim(dm_send.body)) returning id into mid;
  perform notify(who, 'dm', auth.uid(), null);
  perform push_send(who, 'dm', auth.uid(), mid, trim(dm_send.body));
  return mid;
end $$;
revoke execute on function public.push_send(uuid, text, uuid, uuid, text) from public, anon, authenticated;

-- =====================================================================
-- 1.0.13: chat like a messenger, group invite links, push diagnostics
--  * messages (direct and group) can reply to another message and carry a photo or a voice note (private "chat-media" bucket)
--  * every group message is pushed to the other members (group name as title, "Sender: text" as body)
--  * groups get an invite code / link (members share it; owner/admins renew it); under-18s still join only by a personal invitation
--  * push_status() / push_test(): what the server knows about phone pushes, so problems can be found from the app
-- =====================================================================

-- ---------- push: robust sending + a small log ----------
create table if not exists public.push_log (
  id bigserial primary key, at timestamptz not null default now(), user_id uuid, type text, info text
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

create or replace function public.has_pg_net() returns boolean language sql stable as $$
  select exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'net' and p.proname = 'http_post');
$$;

drop function if exists public.push_send(uuid, text, uuid, uuid, text);
create or replace function public.push_send(u uuid, typ text, actor uuid, ref uuid, preview text default null, title text default null) returns void
language plpgsql security definer set search_path = public as $$
declare c push_config; rid bigint; why text;
begin
  if u is null or not exists (select 1 from push_tokens where user_id = u) then return; end if;
  why := push_ok(u, typ);   -- the person decides how much may ring (1.0.31); the bell inside the app always has everything
  if why is not null then insert into push_log(user_id, type, info) values (u, typ, 'held: ' || why); return; end if;
  select * into c from push_config where id = 1;
  if c.url is null then insert into push_log(user_id, type, info) values (u, typ, 'push_config is empty'); return; end if;
  if not has_pg_net() then insert into push_log(user_id, type, info) values (u, typ, 'pg_net is not enabled'); return; end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3)' into rid using c.url,
      jsonb_build_object('user_id', u, 'type', typ, 'ref', ref, 'actor_id', actor,
        'actor', (select coalesce(display_name, 'Friend') from profiles where id = actor),
        'preview', left(preview, 120), 'title', left(title, 60), 'lang', (select lang from profiles where id = u)),
      jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret);
    insert into push_log(user_id, type, info) values (u, typ, 'queued #' || rid);
  exception when others then
    insert into push_log(user_id, type, info) values (u, typ, 'error: ' || left(sqlerrm, 200));   -- never stops the app
  end;
  delete from push_log where at < now() - interval '3 days';
end $$;
revoke execute on function public.push_send(uuid, text, uuid, uuid, text, text) from public, anon, authenticated;

-- What the server knows about my phone pushes (no secrets): set-up state, my phones, the last attempts and the function's answers.
create or replace function public.push_status() returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb := '[]'::jsonb; c push_config;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into c from push_config where id = 1;
  if has_pg_net() and to_regclass('net._http_response') is not null then
    execute $q$select coalesce(jsonb_agg(x order by x.created desc), '[]') from (
      select id, status_code, left(coalesce(error_msg, content::text, ''), 300) as answer, timed_out, created
      from net._http_response order by created desc limit 5) x$q$ into r;
  end if;
  return jsonb_build_object(
    'server', breath_schema(), 'pg_net', has_pg_net(), 'configured', c.url is not null,
    'url_ok', coalesce(c.url like 'https://%/functions/v1/push', false), 'secret_set', coalesce(length(c.secret) >= 16, false),
    'my_phones', (select count(*) from push_tokens where user_id = auth.uid()),
    'my_log', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'type', l.type, 'info', l.info) order by l.at desc), '[]')
               from (select * from push_log where user_id = auth.uid() order by at desc limit 5) l),
    'function_answers', r);
end $$;

create or replace function public.push_test() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from push_log where user_id = auth.uid() and type = 'test' and at > now() - interval '1 hour') >= 10 then raise exception 'too_many_tries'; end if;
  perform push_send(auth.uid(), 'test', auth.uid(), null, null, null);
  if not exists (select 1 from push_tokens where user_id = auth.uid()) then insert into push_log(user_id, type, info) values (auth.uid(), 'test', 'this phone has no push token on the server'); end if;
  return push_status();
end $$;

-- ---------- messages: replies, photos, voice notes ----------
alter table public.dm_messages add column if not exists reply_to uuid references public.dm_messages(id) on delete set null;
alter table public.dm_messages add column if not exists kind text not null default 'text';
alter table public.dm_messages add column if not exists media text;
alter table public.dm_messages add column if not exists secs int;
alter table public.group_messages add column if not exists reply_to uuid references public.group_messages(id) on delete set null;
alter table public.group_messages add column if not exists kind text not null default 'text';
alter table public.group_messages add column if not exists media text;
alter table public.group_messages add column if not exists secs int;
alter table public.dm_messages add column if not exists edited_at timestamptz;
alter table public.group_messages add column if not exists edited_at timestamptz;
alter table public.dm_messages drop constraint if exists dm_messages_body_check;
alter table public.group_messages drop constraint if exists group_messages_body_check;
do $$ begin
  alter table public.dm_messages add constraint dm_messages_content check (char_length(body) <= 1000 and (kind <> 'text' or char_length(body) >= 1)
    and kind in ('text', 'image', 'voice') and (kind = 'text') = (media is null) and (secs is null or secs between 0 and 300));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.group_messages add constraint group_messages_content check (char_length(body) <= 1000 and (kind <> 'text' or char_length(body) >= 1)
    and kind in ('text', 'image', 'voice') and (kind = 'text') = (media is null) and (secs is null or secs between 0 and 300));
exception when duplicate_object then null; end $$;

insert into storage.buckets (id, name, public) values ('chat-media', 'chat-media', false) on conflict (id) do nothing;
do $$ begin   -- Supabase has size and type limits on buckets (plain Postgres in CI does not)
  execute $u$update storage.buckets set file_size_limit = 3000000, allowed_mime_types = array['image/jpeg', 'audio/webm', 'audio/ogg', 'audio/mp4'] where id = 'chat-media'$u$;
exception when undefined_column then null; end $$;
-- a file may be read by its uploader and by the people of the conversation that contains it
create or replace function public.can_read_media(path text) returns boolean language sql stable security definer set search_path = public as $$
  select split_part(path, '/', 1) = auth.uid()::text
    or exists (select 1 from dm_messages m where m.media = path and auth.uid() in (m.sender, m.recipient) and not blocked_between(m.sender, m.recipient))
    or exists (select 1 from group_messages g where g.media = path and in_group(g.group_id, auth.uid()));
$$;
drop policy if exists "chat media: upload own folder" on storage.objects;
create policy "chat media: upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "chat media: read in conversation" on storage.objects;
create policy "chat media: read in conversation" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and public.can_read_media(name));

create or replace function public.media_ok(path text, k text) returns boolean language sql immutable as $$
  select case when k = 'text' then path is null
    else path ~ ('^[0-9a-f-]{36}/[0-9a-f-]{36}\.' || case k when 'image' then 'jpg' else '(webm|ogg|m4a)' end || '$') end;
$$;
create or replace function public.preview_of(k text, body text) returns text language sql immutable as $$
  select case k when 'image' then '📷 ' || coalesce(nullif(body, ''), 'Photo') when 'voice' then '🎤 Voice message' else body end;
$$;

create or replace function public.dm_post(who uuid, body text default '', reply_to uuid default null, kind text default 'text', media text default null, secs int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid; b text := trim(coalesce(dm_post.body, ''));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if blocked_between(auth.uid(), who) or not linked(auth.uid(), who) then raise exception 'not_friend'; end if;
  if (select count(*) from dm_messages where sender = auth.uid() and created_at > now() - interval '1 day') >= 500 then raise exception 'too_many_tries'; end if;
  if not media_ok(dm_post.media, dm_post.kind) or (dm_post.media is not null and split_part(dm_post.media, '/', 1) <> auth.uid()::text) then raise exception 'bad_media'; end if;
  if dm_post.reply_to is not null and not exists (select 1 from dm_messages m where m.id = dm_post.reply_to
       and ((m.sender = auth.uid() and m.recipient = who) or (m.sender = who and m.recipient = auth.uid()))) then raise exception 'not_found'; end if;
  insert into dm_messages(sender, recipient, body, reply_to, kind, media, secs) values (auth.uid(), who, b, dm_post.reply_to, dm_post.kind, dm_post.media, dm_post.secs) returning id into mid;
  perform notify(who, 'dm', auth.uid(), null);
  perform push_send(who, 'dm', auth.uid(), mid, preview_of(dm_post.kind, b));
  return mid;
end $$;

drop function if exists public.dm_thread2(uuid, timestamptz);   -- 1.0.14 added "edited_at"
create function public.dm_thread2(who uuid, after timestamptz default null)
returns table(id uuid, mine boolean, body text, created_at timestamptz, read boolean, kind text, media text, secs int,
              reply_to uuid, reply_mine boolean, reply_kind text, reply_body text, edited_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null or blocked_between(auth.uid(), who) then return; end if;
  update dm_messages set read = true where recipient = auth.uid() and sender = who and not read;
  return query select * from (
    select m.id, m.sender = auth.uid(), m.body, m.created_at, m.read, m.kind, m.media, m.secs,
      m.reply_to, r.sender = auth.uid(), r.kind, case when r.hidden then null else left(r.body, 120) end, m.edited_at
    from dm_messages m left join dm_messages r on r.id = m.reply_to
    where ((m.sender = auth.uid() and m.recipient = who) or (m.sender = who and m.recipient = auth.uid())) and not m.hidden
      and (dm_thread2.after is null or m.created_at > dm_thread2.after or m.edited_at > dm_thread2.after)
    order by m.created_at desc limit 300) x order by x.created_at;
end $$;

-- deleting my own message removes it for both people (like "delete for everyone")
create or replace function public.dm_delete(id uuid) returns void language sql security definer set search_path = public as $$
  delete from dm_messages m where m.id = dm_delete.id and m.sender = auth.uid();
$$;

-- conversations list (messenger style): last message with its kind, my ticks, unread count
create or replace function public.dm_chats()
returns table(other uuid, name text, handle text, avatar text, last_body text, last_kind text, last_at timestamptz, last_mine boolean, last_read boolean, unread bigint)
language sql security definer set search_path = public stable as $$
  with t as (
    select distinct on (case when sender = auth.uid() then recipient else sender end)
      case when sender = auth.uid() then recipient else sender end as other, body, kind, created_at, sender = auth.uid() as mine, read
    from dm_messages where auth.uid() in (sender, recipient) and not hidden
    order by case when sender = auth.uid() then recipient else sender end, created_at desc)
  select t.other, coalesce(p.display_name, 'Friend'), p.handle, case when linked(auth.uid(), t.other) and p.avatar_vis = 'friends' then p.avatar end,
    left(t.body, 80), t.kind, t.created_at, t.mine, t.read,
    (select count(*) from dm_messages m where m.sender = t.other and m.recipient = auth.uid() and not m.read and not m.hidden)
  from t left join profiles p on p.id = t.other
  where not blocked_between(auth.uid(), t.other)
  order by t.created_at desc limit 100;
$$;

create or replace function public.group_post(id uuid, body text default '', reply_to uuid default null, kind text default 'text', media text default null, secs int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid; b text := trim(coalesce(group_post.body, '')); gname text; me text; u uuid;
begin
  if not in_group(group_post.id, auth.uid()) then raise exception 'not_member'; end if;
  if daily_count('group_messages', 'author', auth.uid()) >= 300 then raise exception 'too_many_tries'; end if;
  if not media_ok(group_post.media, group_post.kind) or (group_post.media is not null and split_part(group_post.media, '/', 1) <> auth.uid()::text) then raise exception 'bad_media'; end if;
  if group_post.reply_to is not null and not exists (select 1 from group_messages m where m.id = group_post.reply_to and m.group_id = group_post.id) then raise exception 'not_found'; end if;
  insert into group_messages(group_id, author, body, reply_to, kind, media, secs)
    values (group_post.id, auth.uid(), b, group_post.reply_to, group_post.kind, group_post.media, group_post.secs) returning group_messages.id into mid;
  select name into gname from groups where groups.id = group_post.id;
  select coalesce(display_name, 'Friend') into me from profiles where profiles.id = auth.uid();
  for u in select m.user_id from group_members m where m.group_id = group_post.id and m.user_id <> auth.uid() and not blocked_between(m.user_id, auth.uid()) loop
    perform push_send(u, 'group_msg', auth.uid(), group_post.id, me || ': ' || preview_of(group_post.kind, b), gname);
  end loop;
  return mid;
end $$;

drop function if exists public.group_chat2(uuid, timestamptz);   -- 1.0.14 added "edited_at"
create function public.group_chat2(gid uuid, after timestamptz default null)
returns table(id uuid, author uuid, name text, body text, created_at timestamptz, mine boolean, can_delete boolean, kind text, media text, secs int,
              reply_to uuid, reply_name text, reply_kind text, reply_body text, edited_at timestamptz)
language plpgsql security definer set search_path = public stable as $$
begin
  if not in_group(group_chat2.gid, auth.uid()) then raise exception 'not_member'; end if;
  return query select * from (
    select m.id, m.author, coalesce(p.display_name, 'Friend'), m.body, m.created_at, m.author = auth.uid(),
      m.author = auth.uid() or group_role(group_chat2.gid, auth.uid()) in ('owner', 'admin'), m.kind, m.media, m.secs,
      m.reply_to, coalesce(rp.display_name, 'Friend'), r.kind, case when r.hidden then null else left(r.body, 120) end, m.edited_at
    from group_messages m left join profiles p on p.id = m.author
      left join group_messages r on r.id = m.reply_to left join profiles rp on rp.id = r.author
    where m.group_id = group_chat2.gid and not m.hidden and not blocked_between(m.author, auth.uid())
      and (group_chat2.after is null or m.created_at > group_chat2.after or m.edited_at > group_chat2.after)
    order by m.created_at desc limit 300) x order by x.created_at;
end $$;

-- groups in the chats list: last message and how many I haven't read (read marker moves when I open the chat)
create table if not exists public.group_reads (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.group_reads enable row level security;
revoke all on public.group_reads from anon, authenticated;
create or replace function public.group_read(gid uuid) returns void language sql security definer set search_path = public as $$
  insert into group_reads(group_id, user_id) select gid, auth.uid() where in_group(gid, auth.uid())
  on conflict (group_id, user_id) do update set read_at = now();
$$;
create or replace function public.group_chats()
returns table(id uuid, name text, members bigint, role text, last_body text, last_kind text, last_name text, last_at timestamptz, last_mine boolean, unread bigint)
language sql security definer set search_path = public stable as $$
  select g.id, g.name, (select count(*) from group_members x where x.group_id = g.id), m.role,
    left(l.body, 80), l.kind, coalesce(p.display_name, 'Friend'), coalesce(l.created_at, m.joined_at), l.author = auth.uid(),
    (select count(*) from group_messages x where x.group_id = g.id and x.author <> auth.uid() and not x.hidden and not blocked_between(x.author, auth.uid())
       and x.created_at > coalesce((select r.read_at from group_reads r where r.group_id = g.id and r.user_id = auth.uid()), m.joined_at))
  from groups g join group_members m on m.group_id = g.id and m.user_id = auth.uid()
  left join lateral (select * from group_messages x where x.group_id = g.id and not x.hidden and not blocked_between(x.author, auth.uid()) order by x.created_at desc limit 1) l on true
  left join profiles p on p.id = l.author
  order by coalesce(l.created_at, m.joined_at) desc;
$$;

-- ---------- group invite links ----------
alter table public.groups add column if not exists invite_code text;
create unique index if not exists groups_invite_code on public.groups(invite_code);
create or replace function public.group_link(gid uuid) returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not in_group(gid, auth.uid()) then raise exception 'not_member'; end if;
  select invite_code into c from groups where id = gid;
  if c is null then
    loop c := new_invite_code(); exit when not exists (select 1 from groups where invite_code = c) and not exists (select 1 from profiles where invite_code = c); end loop;
    update groups set invite_code = c where id = gid;
  end if;
  return c;
end $$;
create or replace function public.group_link_new(gid uuid) returns text language plpgsql security definer set search_path = public as $$
begin
  if coalesce(group_role(gid, auth.uid()), '') not in ('owner', 'admin') then raise exception 'not_allowed'; end if;
  update groups set invite_code = null where id = gid;
  return group_link(gid);
end $$;
-- look before joining: name, about, members (nothing about the people)
create or replace function public.group_by_code(code text) returns table(id uuid, name text, about text, members bigint, joined boolean)
language sql security definer set search_path = public stable as $$
  select g.id, g.name, g.about, (select count(*) from group_members x where x.group_id = g.id), in_group(g.id, auth.uid())
  from groups g where g.invite_code = upper(trim(code)) and auth.uid() is not null;
$$;
create or replace function public.group_join_code(code text) returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from join_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 20 then raise exception 'too_many_tries'; end if;
  insert into join_attempts(user_id) values (auth.uid());
  select id into g from groups where invite_code = upper(trim(code));
  if g is null then raise exception 'not_found'; end if;
  if is_minor(auth.uid()) and not in_group(g, auth.uid()) then raise exception 'young_link'; end if;   -- under-18s: only a personal invitation from a friend
  insert into group_members(group_id, user_id) values (g, auth.uid()) on conflict do nothing;
  return g;
end $$;

do $$ declare f text; begin
  foreach f in array array['push_status()', 'push_test()', 'dm_post(uuid, text, uuid, text, text, int)', 'dm_thread2(uuid, timestamptz)', 'dm_delete(uuid)', 'dm_chats()',
    'group_post(uuid, text, uuid, text, text, int)', 'group_chat2(uuid, timestamptz)', 'group_read(uuid)', 'group_chats()', 'group_link(uuid)', 'group_link_new(uuid)', 'group_by_code(text)', 'group_join_code(text)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['has_pg_net()', 'media_ok(text, text)', 'preview_of(text, text)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;
grant execute on function public.can_read_media(text) to authenticated;   -- used by the storage read rule

-- =====================================================================
-- 1.0.14: edit sent messages, "whoever invited me is my first Guardian"
-- =====================================================================
-- The push function reads the phone addresses with the service role. New Supabase projects don't grant tables to it
-- automatically, so without this line it saw no phones and sent nothing (the 1.0.12/1.0.13 notification bug).
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
    grant select, delete on public.push_tokens to service_role;
  end if;
end $$;
-- edit my own text (or a photo's caption) within 48 hours, like Telegram; "edited" shows next to the time
create or replace function public.dm_edit(id uuid, body text) returns void language plpgsql security definer set search_path = public as $$
begin
  update dm_messages m set body = trim(dm_edit.body), edited_at = now()
  where m.id = dm_edit.id and m.sender = auth.uid() and m.created_at > now() - interval '48 hours' and m.kind in ('text', 'image');
  if not found then raise exception 'not_allowed'; end if;
end $$;
create or replace function public.group_edit(id uuid, body text) returns void language plpgsql security definer set search_path = public as $$
begin
  update group_messages m set body = trim(group_edit.body), edited_at = now()
  where m.id = group_edit.id and m.author = auth.uid() and m.created_at > now() - interval '48 hours' and m.kind in ('text', 'image');
  if not found then raise exception 'not_allowed'; end if;
end $$;

-- The person who invited me (their invite code or Breath ID, typed by me or from their link) becomes my friend and my first Guardian.
-- I choose to enter it, so it is my consent; under-18s keep the limit of 3 Guardians and may only use a code or an exact ID.
create or replace function public.accept_inviter(code text) returns text language plpgsql security definer set search_path = public as $$
declare t profiles; v text := trim(both '@ ' from coalesce(code, '')); n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from join_attempts where user_id = auth.uid() and at < now() - interval '1 day';
  select count(*) into n from join_attempts where user_id = auth.uid() and at > now() - interval '1 hour';
  if n >= 10 then raise exception 'too_many_tries'; end if;
  insert into join_attempts(user_id) values (auth.uid());
  select * into t from profiles where invite_code = upper(regexp_replace(v, '\s', '', 'g')) or handle = lower(v) limit 1;
  if t.id is null then raise exception 'not_found'; end if;
  if t.id = auth.uid() then raise exception 'own_code'; end if;
  if blocked_between(t.id, auth.uid()) then raise exception 'not_found'; end if;
  if is_minor(auth.uid()) and not exists (select 1 from circle_links where member = auth.uid() and supporter = t.id)
     and (select count(*) from circle_links where member = auth.uid()) >= 3 then raise exception 'circle_full'; end if;
  insert into friendships(user_a, user_b) values (least(t.id, auth.uid()), greatest(t.id, auth.uid())) on conflict do nothing;
  insert into circle_links(supporter, member) values (t.id, auth.uid()) on conflict do nothing;
  perform notify(t.id, 'accepted', auth.uid(), null);
  return coalesce(t.display_name, 'Friend');
end $$;

do $$ declare f text; begin
  foreach f in array array['dm_edit(uuid, text)', 'group_edit(uuid, text)', 'accept_inviter(text)', 'dm_thread2(uuid, timestamptz)', 'group_chat2(uuid, timestamptz)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- =====================================================================
-- 1.0.15: Tiny Tree's AI answers — a daily allowance per person (the "assistant" function asks for one before calling the AI)
-- =====================================================================
create table if not exists public.assistant_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.assistant_usage enable row level security;
revoke all on public.assistant_usage from anon, authenticated;
create or replace function public.assistant_take() returns int language plpgsql security definer set search_path = public as $$
declare left_ int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into assistant_usage(user_id) values (auth.uid()) on conflict (user_id, day) do nothing;
  update assistant_usage set n = n + 1 where user_id = auth.uid() and day = current_date and n < 20 returning 20 - n into left_;
  if left_ is null then raise exception 'quota'; end if;
  delete from assistant_usage where day < current_date - 7;
  return left_;
end $$;
revoke execute on function public.assistant_take() from public, anon;
grant execute on function public.assistant_take() to authenticated;

-- =====================================================================
-- 1.0.16: mute chats and groups; chat pushes carry what the phone needs to build one Telegram-style notification per chat
-- =====================================================================
create table if not exists public.chat_mutes (
  user_id uuid not null references auth.users(id) on delete cascade,
  chat text not null check (chat ~ '^(dm|g):[0-9a-f-]{36}$'),     -- 'dm:<other person>' or 'g:<group>'
  until timestamptz,                                               -- null = until I turn it back on
  primary key (user_id, chat)
);
alter table public.chat_mutes enable row level security;
revoke all on public.chat_mutes from anon, authenticated;

create or replace function public.chat_mute(chat text, hours int default null) returns void language plpgsql security definer set search_path = public as $$
#variable_conflict use_variable
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if hours is not null and hours <= 0 then delete from chat_mutes m where m.user_id = auth.uid() and m.chat = chat_mute.chat; return; end if;
  insert into chat_mutes as m (user_id, chat, until) values (auth.uid(), chat_mute.chat, case when hours is null then null else now() + make_interval(hours => hours) end)
  on conflict on constraint chat_mutes_pkey do update set until = excluded.until;
end $$;
create or replace function public.my_mutes() returns table(chat text, until timestamptz) language sql security definer set search_path = public stable as $$
  select m.chat, m.until from chat_mutes m where m.user_id = auth.uid() and (m.until is null or m.until > now());
$$;
create or replace function public.is_muted(u uuid, chat text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_mutes m where m.user_id = u and m.chat = is_muted.chat and (m.until is null or m.until > now()));
$$;

-- messages: skip muted chats; the push says which chat it belongs to (the phone groups by it)
create or replace function public.dm_post(who uuid, body text default '', reply_to uuid default null, kind text default 'text', media text default null, secs int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid; b text := trim(coalesce(dm_post.body, ''));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if blocked_between(auth.uid(), who) or not linked(auth.uid(), who) then raise exception 'not_friend'; end if;
  if (select count(*) from dm_messages where sender = auth.uid() and created_at > now() - interval '1 day') >= 500 then raise exception 'too_many_tries'; end if;
  if not media_ok(dm_post.media, dm_post.kind) or (dm_post.media is not null and split_part(dm_post.media, '/', 1) <> auth.uid()::text) then raise exception 'bad_media'; end if;
  if dm_post.reply_to is not null and not exists (select 1 from dm_messages m where m.id = dm_post.reply_to
       and ((m.sender = auth.uid() and m.recipient = who) or (m.sender = who and m.recipient = auth.uid()))) then raise exception 'not_found'; end if;
  insert into dm_messages(sender, recipient, body, reply_to, kind, media, secs) values (auth.uid(), who, b, dm_post.reply_to, dm_post.kind, dm_post.media, dm_post.secs) returning id into mid;
  perform notify(who, 'dm', auth.uid(), null);
  if not is_muted(who, 'dm:' || auth.uid()) then perform push_send(who, 'dm', auth.uid(), mid, preview_of(dm_post.kind, b)); end if;
  return mid;
end $$;

create or replace function public.group_post(id uuid, body text default '', reply_to uuid default null, kind text default 'text', media text default null, secs int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid; b text := trim(coalesce(group_post.body, '')); gname text; me text; u uuid;
begin
  if not in_group(group_post.id, auth.uid()) then raise exception 'not_member'; end if;
  if daily_count('group_messages', 'author', auth.uid()) >= 300 then raise exception 'too_many_tries'; end if;
  if not media_ok(group_post.media, group_post.kind) or (group_post.media is not null and split_part(group_post.media, '/', 1) <> auth.uid()::text) then raise exception 'bad_media'; end if;
  if group_post.reply_to is not null and not exists (select 1 from group_messages m where m.id = group_post.reply_to and m.group_id = group_post.id) then raise exception 'not_found'; end if;
  insert into group_messages(group_id, author, body, reply_to, kind, media, secs)
    values (group_post.id, auth.uid(), b, group_post.reply_to, group_post.kind, group_post.media, group_post.secs) returning group_messages.id into mid;
  select name into gname from groups where groups.id = group_post.id;
  select coalesce(display_name, 'Friend') into me from profiles where profiles.id = auth.uid();
  for u in select m.user_id from group_members m where m.group_id = group_post.id and m.user_id <> auth.uid()
           and not blocked_between(m.user_id, auth.uid()) and not is_muted(m.user_id, 'g:' || group_post.id) loop
    perform push_send(u, 'group_msg', auth.uid(), group_post.id, me || ': ' || preview_of(group_post.kind, b), gname);
  end loop;
  return mid;
end $$;

do $$ declare f text; begin
  foreach f in array array['chat_mute(text, int)', 'my_mutes()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'revoke execute on function public.is_muted(uuid, text) from public, anon, authenticated';
end $$;

-- =====================================================================
-- 1.0.17: a friend's profile shows their recent days and activities (only when they share stats with friends; never routes)
-- =====================================================================
create or replace function public.friend_activities(uid uuid, days int default 60)
returns table(id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, started_at timestamptz)
language sql security definer set search_path = public stable as $$
  select a.id, a.kind, a.km, a.seconds, a.co2_kg, a.estimated, a.started_at
  from activities a join profiles p on p.id = a.user_id
  where a.user_id = friend_activities.uid
    and (friend_activities.uid = auth.uid() or (linked(auth.uid(), friend_activities.uid) and not blocked_between(auth.uid(), friend_activities.uid)
         and p.stats_vis = 'friends' and coalesce(p.share_km, true)))
    and a.started_at > now() - make_interval(days => least(greatest(coalesce(friend_activities.days, 60), 1), 120))
  order by a.started_at desc limit 300;
$$;
do $$ begin
  execute 'revoke execute on function public.friend_activities(uuid, int) from public, anon';
  execute 'grant execute on function public.friend_activities(uuid, int) to authenticated';
end $$;

-- =====================================================================
-- 1.0.18: message info (who has seen it, and when), read receipts you can turn off, reactions, pinned group message
-- =====================================================================
alter table public.profiles add column if not exists read_receipts boolean not null default true;
alter table public.dm_messages add column if not exists read_at timestamptz;
create or replace function public.dm_read_at() returns trigger language plpgsql as $$
begin
  if new.read and not old.read and new.read_at is null then new.read_at := now(); end if;
  return new;
end $$;
drop trigger if exists dm_read_at on public.dm_messages;
create trigger dm_read_at before update of read on public.dm_messages for each row execute function public.dm_read_at();

-- read receipts work both ways, like WhatsApp: if either person turned them off, neither sees "seen"
create or replace function public.receipts_on(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select read_receipts from profiles where id = u), true);
$$;
create or replace function public.set_read_receipts(on_ boolean) returns void language sql security definer set search_path = public as $$
  update profiles set read_receipts = coalesce(set_read_receipts.on_, true) where id = auth.uid();
$$;

-- Message info: only the author asks. dm → the friend's seen time; group → who has seen it and when.
create or replace function public.msg_info(chat text, msg uuid)
returns table(user_id uuid, name text, seen_at timestamptz)
language plpgsql security definer set search_path = public stable as $$
declare d dm_messages; g group_messages;
begin
  if not receipts_on(auth.uid()) then return; end if;
  if chat = 'dm' then
    select * into d from dm_messages where id = msg_info.msg and sender = auth.uid() and not hidden;
    if d.id is null then raise exception 'not_allowed'; end if;
    if d.read and receipts_on(d.recipient) then
      return query select d.recipient, coalesce((select display_name from profiles where id = d.recipient), 'Friend'), coalesce(d.read_at, d.created_at);
    end if;
  elsif chat = 'g' then
    select * into g from group_messages where id = msg_info.msg and author = auth.uid() and not hidden;
    if g.id is null then raise exception 'not_allowed'; end if;
    return query select r.user_id, coalesce(p.display_name, 'Friend'), r.read_at
      from group_reads r join group_members m on m.group_id = r.group_id and m.user_id = r.user_id left join profiles p on p.id = r.user_id
      where r.group_id = g.group_id and r.user_id <> auth.uid() and r.read_at >= g.created_at and receipts_on(r.user_id)
      order by r.read_at;
  else raise exception 'bad_chat';
  end if;
end $$;

-- Reactions (👍 ❤️ 🌿 👏 😂 🔥), one per person per message
create table if not exists public.msg_reactions (
  chat text not null check (chat in ('dm', 'g')),
  msg_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '🌿', '👏', '😂', '🔥')),
  created_at timestamptz not null default now(),
  primary key (msg_id, user_id)
);
alter table public.msg_reactions enable row level security;
revoke all on public.msg_reactions from anon, authenticated;
create or replace function public.can_see_msg(chat text, msg uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select case when chat = 'dm' then exists (select 1 from dm_messages m where m.id = msg and not m.hidden and (m.sender = u or m.recipient = u) and not blocked_between(m.sender, m.recipient))
              when chat = 'g' then exists (select 1 from group_messages m where m.id = msg and not m.hidden and in_group(m.group_id, u)) else false end;
$$;
create or replace function public.msg_react(chat text, msg uuid, emoji text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not can_see_msg(msg_react.chat, msg_react.msg, auth.uid()) then raise exception 'not_allowed'; end if;
  if msg_react.emoji is null or msg_react.emoji = '' then delete from msg_reactions r where r.msg_id = msg_react.msg and r.user_id = auth.uid(); return; end if;
  insert into msg_reactions as r (chat, msg_id, user_id, emoji) values (msg_react.chat, msg_react.msg, auth.uid(), msg_react.emoji)
  on conflict (msg_id, user_id) do update set emoji = excluded.emoji, created_at = now();
end $$;
create or replace function public.msg_reactions_of(chat text, ids uuid[])
returns table(msg_id uuid, emoji text, n bigint, mine boolean)
language sql security definer set search_path = public stable as $$
  select r.msg_id, r.emoji, count(*), bool_or(r.user_id = auth.uid())
  from msg_reactions r where r.msg_id = any(msg_reactions_of.ids[1:400]) and r.chat = msg_reactions_of.chat and can_see_msg(r.chat, r.msg_id, auth.uid())
  group by r.msg_id, r.emoji;
$$;

-- One pinned message per group (owner or admins)
alter table public.groups add column if not exists pinned_msg uuid;
create or replace function public.group_pin(gid uuid, msg uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from group_members m join groups g on g.id = m.group_id where m.group_id = gid and m.user_id = auth.uid() and (m.role in ('owner', 'admin') or g.visibility <> 'public')) then raise exception 'not_admin'; end if;   -- 1.0.42: in a private group everybody may pin
  if msg is not null and not exists (select 1 from group_messages x where x.id = msg and x.group_id = gid and not x.hidden) then raise exception 'not_found'; end if;
  update groups set pinned_msg = msg where id = gid;
end $$;
create or replace function public.group_pinned(gid uuid) returns table(id uuid, name text, body text, kind text)
language sql security definer set search_path = public stable as $$
  select m.id, coalesce(p.display_name, 'Friend'), case when m.kind = 'text' then left(m.body, 200) else null end, m.kind
  from groups g join group_messages m on m.id = g.pinned_msg left join profiles p on p.id = m.author
  where g.id = gid and in_group(gid, auth.uid()) and not m.hidden;
$$;
do $$ declare f text; begin
  foreach f in array array['set_read_receipts(boolean)', 'msg_info(text, uuid)', 'msg_react(text, uuid, text)', 'msg_reactions_of(text, uuid[])', 'group_pin(uuid, uuid)', 'group_pinned(uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'revoke execute on function public.can_see_msg(text, uuid, uuid) from public, anon, authenticated';
end $$;

-- =====================================================================
-- 1.0.19: pages (an Instagram-like profile), three levels per post, follow, reshare, photos in posts, moderation
--  * every post: 'me' (only the author), 'friends' or 'public'. Older posts stay 'friends'.
--  * a public page is opt-in and only for adults (a stated age group of 18+). Without it, nothing is ever public.
--  * under-18s can look at a public page (exact Breath ID) but can't follow, like, comment or reshare strangers
--  * three open reports hide something until a moderator looks; moderators decide in the app; the author gets the reason
-- =====================================================================
create table if not exists public.pages (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_public boolean not null default false,
  bio text check (char_length(bio) <= 160),
  updated_at timestamptz not null default now()
);
create table if not exists public.follows (
  follower uuid not null references auth.users(id) on delete cascade,
  followed uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followed), check (follower <> followed)
);
create index if not exists follows_followed on public.follows(followed);
-- make yourself a moderator (SQL editor):  insert into public.moderators select id from public.profiles where handle = '<your Breath ID>';
create table if not exists public.moderators (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.suspensions (
  user_id uuid primary key references auth.users(id) on delete cascade, until timestamptz not null, created_at timestamptz not null default now()
);
create table if not exists public.mod_log (
  id uuid primary key default gen_random_uuid(),
  moderator uuid references auth.users(id) on delete set null,
  author uuid references auth.users(id) on delete cascade,
  target text not null, target_id uuid not null,
  action text not null check (action in ('keep', 'remove', 'suspend')),
  reason text check (char_length(reason) <= 400), snippet text,
  created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['pages', 'follows', 'moderators', 'suspensions', 'mod_log'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
  end loop;
end $$;
alter table public.posts add column if not exists visibility text not null default 'friends' check (visibility in ('me', 'friends', 'public'));
alter table public.posts add column if not exists photo text;
alter table public.posts add column if not exists trimmed boolean not null default false;   -- route start and end hidden by at least 200 m (every post since 1.0.19)
alter table public.posts add column if not exists reshare_of uuid references public.posts(id) on delete cascade;
create index if not exists posts_author_time on public.posts(author, created_at desc);
create index if not exists posts_reshare on public.posts(reshare_of);
alter table public.content_reports add column if not exists resolved_at timestamptz;
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('friend', 'guard_you', 'guard_me', 'accepted', 'comment', 'post_cheer', 'cheer', 'nudge', 'dm', 'challenge', 'group',
  'follow', 'reshare', 'mod_removed', 'mod_done', 'comment_reply', 'nudge_water', 'nudge_sit', 'mention', 'mention_g', 'coffee', 'promise', 'promise_ok', 'promise_ask', 'promise_end', 'promise_mine', 'friend_post'));

create or replace function public.is_adult(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select age_band in ('18-24', '25-34', '35-49', '50+') from profiles where id = u), false);
$$;
create or replace function public.is_suspended(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from suspensions where user_id = u and until > now());
$$;
create or replace function public.is_moderator(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from moderators where user_id = u);
$$;
create or replace function public.page_public(u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from pages where user_id = u and is_public) and is_adult(u) and not is_suspended(u);
$$;
create or replace function public.can_see_post(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select not p.hidden and not blocked_between(p.author, u) and (p.author = u
    or (p.group_id is null and p.visibility in ('friends', 'public') and are_friends(p.author, u))
    or (p.group_id is null and p.visibility = 'public' and page_public(p.author))
    or (p.group_id is not null and in_group(p.group_id, u)));
$$;
-- like, comment, reshare: friends and group members as before; strangers on a public page only when they are adults
create or replace function public.can_react(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select can_see_post(p, u) and not is_suspended(u) and (p.author = u or are_friends(p.author, u) or p.group_id is not null or is_adult(u));
$$;
create or replace function public.react_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare p posts; who uuid;
begin
  who := case when tg_table_name = 'comments' then (to_jsonb(new)->>'author')::uuid else (to_jsonb(new)->>'user_id')::uuid end;
  select * into p from posts where id = new.post_id;
  if is_suspended(who) then raise exception 'suspended'; end if;
  if not can_react(p, who) then raise exception 'adults_only'; end if;
  return new;
end $$;
drop trigger if exists react_guard on public.comments;
create trigger react_guard before insert on public.comments for each row execute function public.react_guard();
drop trigger if exists react_guard on public.post_cheers;
create trigger react_guard before insert on public.post_cheers for each row execute function public.react_guard();
create or replace function public.posts_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin if is_suspended(new.author) then raise exception 'suspended'; end if; return new; end $$;
drop trigger if exists posts_guard on public.posts;
create trigger posts_guard before insert on public.posts for each row execute function public.posts_guard();

-- ---------- photos in posts ----------
insert into storage.buckets (id, name, public) values ('post-media', 'post-media', false) on conflict (id) do nothing;
do $$ begin
  execute $u$update storage.buckets set file_size_limit = 3000000, allowed_mime_types = array['image/jpeg'] where id = 'post-media'$u$;
exception when undefined_column then null; end $$;
create or replace function public.can_read_post_media(path text) returns boolean language sql stable security definer set search_path = public as $$
  select split_part(path, '/', 1) = auth.uid()::text
    or exists (select 1 from posts p where p.photo = path and (can_see_post(p, auth.uid())
      or (is_moderator(auth.uid()) and exists (select 1 from content_reports r where r.target = 'post' and r.target_id = p.id))));
$$;
grant execute on function public.can_read_post_media(text) to authenticated;
drop policy if exists "post media: upload own folder" on storage.objects;
create policy "post media: upload own folder" on storage.objects for insert to authenticated with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "post media: read" on storage.objects;
create policy "post media: read" on storage.objects for select to authenticated using (bucket_id = 'post-media' and public.can_read_post_media(name));
drop policy if exists "post media: delete own" on storage.objects;
create policy "post media: delete own" on storage.objects for delete to authenticated using (bucket_id = 'post-media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- posts ----------
create or replace function public.post_new(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid := nullif(p->>'group_id', '')::uuid; v text := coalesce(p->>'visibility', 'friends'); ph text := nullif(p->>'photo', '');
  o posts; ro uuid := nullif(p->>'reshare_of', '')::uuid; r jsonb := nullif(p->'route', 'null'::jsonb); nid uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if g is not null and not in_group(g, me) then raise exception 'not_member'; end if;
  if v not in ('me', 'friends', 'public') then raise exception 'bad_visibility'; end if;
  if v = 'public' and g is null and not page_public(me) then raise exception 'page_not_public'; end if;
  if daily_count('posts', 'author', me) >= 20 then raise exception 'too_many_tries'; end if;
  if r is not null and (jsonb_typeof(r) <> 'array' or pg_column_size(r) > 60000) then raise exception 'bad_route'; end if;
  if ph is not null and ph !~ ('^' || me::text || '/[0-9a-f-]{36}\.jpg$') then raise exception 'bad_photo'; end if;
  if ph is not null and is_minor(me) then raise exception 'adults_only'; end if;
  if ro is not null then
    select * into o from posts where id = ro;
    if o.reshare_of is not null then select * into o from posts where id = o.reshare_of; end if;   -- always point at the original
    if o.id is null or o.group_id is not null or o.visibility <> 'public' or not page_public(o.author) then raise exception 'not_public'; end if;
    if not can_react(o, me) then raise exception 'adults_only'; end if;
    insert into posts(author, group_id, visibility, body, reshare_of) values (me, g, v, nullif(trim(p->>'body'), ''), o.id) returning id into nid;
    perform notify(o.author, 'reshare', me, o.id);
    return nid;
  end if;
  if p->>'kind' is null and ph is null then raise exception 'empty_post'; end if;
  insert into posts(author, group_id, visibility, trimmed, photo, kind, km, seconds, co2_kg, estimated, commute, route, body)
  values (me, g, v, true, ph, p->>'kind', (p->>'km')::numeric, (p->>'seconds')::int, (p->>'co2_kg')::numeric, coalesce((p->>'estimated')::boolean, false), coalesce((p->>'commute')::boolean, false), r, nullif(trim(p->>'body'), ''))
  returning id into nid;
  return nid;
end $$;
create or replace function public.post_visibility(id uuid, v text) returns void language plpgsql security definer set search_path = public as $$
begin
  if v not in ('me', 'friends', 'public') then raise exception 'bad_visibility'; end if;
  if v = 'public' and not page_public(auth.uid()) then raise exception 'page_not_public'; end if;
  update posts p set visibility = v, route = case when v = 'public' and not p.trimmed then null else p.route end where p.id = post_visibility.id and p.author = auth.uid() and p.group_id is null;
end $$;
create or replace function public.post_json(p posts, u uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o posts; oj jsonb;
begin
  if p.reshare_of is not null then
    select * into o from posts where id = p.reshare_of;
    oj := case when o.id is not null and can_see_post(o, u) then (select jsonb_build_object('id', o.id, 'author', o.author, 'name', coalesce(display_name, 'Friend'), 'handle', handle, 'kind', o.kind, 'km', o.km, 'seconds', o.seconds,
      'co2_kg', o.co2_kg, 'estimated', o.estimated, 'route', o.route, 'photo', o.photo, 'body', o.body, 'created_at', o.created_at) from profiles where id = o.author) else jsonb_build_object('gone', true) end;
  end if;
  return (select jsonb_build_object('id', p.id, 'author', p.author, 'name', coalesce(pr.display_name, 'Friend'), 'handle', pr.handle, 'group_id', p.group_id, 'visibility', p.visibility, 'kind', p.kind, 'km', p.km, 'seconds', p.seconds,
    'co2_kg', p.co2_kg, 'estimated', p.estimated, 'commute', p.commute, 'route', p.route, 'photo', p.photo, 'body', p.body, 'created_at', p.created_at, 'orig', oj,
    'cheers', (select count(*) from post_cheers c where c.post_id = p.id), 'cheered', exists (select 1 from post_cheers c where c.post_id = p.id and c.user_id = u),
    'comments', (select count(*) from comments c where c.post_id = p.id and not c.hidden), 'reshares', (select count(*) from posts x where x.reshare_of = p.id and not x.hidden),
    'can_reshare', p.group_id is null and p.reshare_of is null and p.visibility = 'public' and page_public(p.author) and can_react(p, u),
    'can_react', can_react(p, u), 'mine', p.author = u)
    from (select 1) one left join profiles pr on pr.id = p.author);
end $$;
-- my feed: my own posts, friends, and the public pages I follow (never strangers' posts out of the blue)
create or replace function public.in_my_feed(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select can_see_post(p, u) and (p.author = u or are_friends(p.author, u) or exists (select 1 from follows f where f.follower = u and f.followed = p.author));
$$;
create or replace function public.feed2(grp uuid default null, before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  select post_json(p, auth.uid()) from posts p
  where (case when feed2.grp is null then p.group_id is null and in_my_feed(p, auth.uid()) else p.group_id = feed2.grp and can_see_post(p, auth.uid()) end)
    and (feed2.before is null or p.created_at < feed2.before)
  order by p.created_at desc limit 30;
$$;
-- app versions before 1.0.19 still call feed(): same rule
create or replace function public.feed(grp uuid default null, before timestamptz default null)
returns table(id uuid, author uuid, name text, handle text, group_id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, commute boolean,
              route jsonb, body text, created_at timestamptz, cheers bigint, cheered boolean, comments bigint, mine boolean)
language sql security definer set search_path = public stable as $$
  select p.id, p.author, coalesce(pr.display_name, 'Friend'), pr.handle, p.group_id, p.kind, p.km, p.seconds, p.co2_kg, p.estimated, p.commute, p.route, p.body, p.created_at,
    (select count(*) from post_cheers c where c.post_id = p.id),
    exists (select 1 from post_cheers c where c.post_id = p.id and c.user_id = auth.uid()),
    (select count(*) from comments c where c.post_id = p.id and not c.hidden),
    p.author = auth.uid()
  from posts p left join profiles pr on pr.id = p.author
  where (case when feed.grp is null then p.group_id is null and in_my_feed(p, auth.uid()) else p.group_id = feed.grp and can_see_post(p, auth.uid()) end)
    and (feed.before is null or p.created_at < feed.before)
  order by p.created_at desc limit 30;
$$;
create or replace function public.page_posts(uid uuid, before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  select post_json(p, auth.uid()) from posts p
  where p.author = page_posts.uid and can_see_post(p, auth.uid()) and (page_posts.before is null or p.created_at < page_posts.before)
  order by p.created_at desc limit 30;
$$;
create or replace function public.post_get(id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select post_json(p, auth.uid()) from posts p where p.id = post_get.id and can_see_post(p, auth.uid());
$$;
create or replace function public.my_media() returns setof text language sql stable security definer set search_path = public as $$
  select photo from posts where author = auth.uid() and photo is not null;
$$;

-- ---------- pages ----------
create or replace function public.page_view(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); pr profiles; pg pages; pub boolean; ok boolean;
begin
  select * into pr from profiles where id = page_view.uid;
  if pr.id is null or blocked_between(me, pr.id) then return null; end if;
  select * into pg from pages where user_id = pr.id;
  pub := page_public(pr.id); ok := pr.id = me or pub or linked(me, pr.id);
  return jsonb_build_object('user_id', pr.id, 'name', coalesce(pr.display_name, 'Friend'), 'handle', pr.handle, 'public', pub, 'mine', pr.id = me,
    'bio', case when ok then pg.bio end,
    'avatar', case when pr.id = me or pub or (ok and pr.avatar_vis = 'friends') then pr.avatar end,
    'followers', case when ok then (select count(*) from follows where followed = pr.id) end, 'following', case when ok then (select count(*) from follows where follower = pr.id) end,
    'i_follow', exists (select 1 from follows where follower = me and followed = pr.id), 'can_follow', pub and pr.id <> me and is_adult(me),
    'posts', (select count(*) from posts p where p.author = pr.id and can_see_post(p, me)),
    'km', (select coalesce(round(sum(p.km), 1), 0) from posts p where p.author = pr.id and not p.estimated and can_see_post(p, me)),
    'co2', (select coalesce(round(sum(p.co2_kg), 1), 0) from posts p where p.author = pr.id and not p.estimated and can_see_post(p, me)),
    'adult', case when pr.id = me then is_adult(me) end, 'moderator', case when pr.id = me then is_moderator(me) end,
    'suspended_until', case when pr.id = me then (select until from suspensions where user_id = me and until > now()) end);
end $$;
create or replace function public.page_save(pub boolean, bio text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if pub and not is_adult(auth.uid()) then raise exception 'adults_only'; end if;
  if pub and is_suspended(auth.uid()) then raise exception 'suspended'; end if;
  insert into pages as g (user_id, is_public, bio) values (auth.uid(), coalesce(page_save.pub, false), nullif(left(trim(page_save.bio), 160), ''))
  on conflict (user_id) do update set is_public = excluded.is_public, bio = excluded.bio, updated_at = now();
end $$;
create or replace function public.follow_set(uid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not follow_set.on_ then delete from follows where follower = auth.uid() and followed = follow_set.uid; return; end if;
  if not page_public(follow_set.uid) or blocked_between(auth.uid(), follow_set.uid) then raise exception 'not_public'; end if;
  if not is_adult(auth.uid()) then raise exception 'adults_only'; end if;
  if daily_count('follows', 'follower', auth.uid()) >= 200 then raise exception 'too_many_tries'; end if;
  insert into follows(follower, followed) values (auth.uid(), follow_set.uid) on conflict do nothing;
  if found then perform notify(follow_set.uid, 'follow', auth.uid(), null); end if;
end $$;
create or replace function public.my_follow_list(which text) returns table(user_id uuid, name text, handle text) language sql stable security definer set search_path = public as $$
  select p.id, coalesce(p.display_name, 'Friend'), p.handle from follows f join profiles p on p.id = case when my_follow_list.which = 'followers' then f.follower else f.followed end
  where (case when my_follow_list.which = 'followers' then f.followed else f.follower end) = auth.uid() order by f.created_at desc limit 300;
$$;
create or replace function public.follower_remove(uid uuid) returns void language sql security definer set search_path = public as $$
  delete from follows where follower = follower_remove.uid and followed = auth.uid();
$$;
create or replace function public.unfollow_on_block() returns trigger language plpgsql security definer set search_path = public as $$
begin delete from follows where (follower = new.blocker and followed = new.blocked) or (follower = new.blocked and followed = new.blocker); return new; end $$;
drop trigger if exists unfollow_on_block on public.blocks;
create trigger unfollow_on_block after insert on public.blocks for each row execute function public.unfollow_on_block();
-- deleting my data (delete_my_data ends with the profile) also clears the newer tables
create or replace function public.profile_gone() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from follows where follower = old.id or followed = old.id; delete from pages where user_id = old.id;
  delete from msg_reactions where user_id = old.id; delete from chat_mutes where user_id = old.id;
  delete from mod_log where author = old.id;
  return old;
end $$;
drop trigger if exists profile_gone on public.profiles;
create trigger profile_gone after delete on public.profiles for each row execute function public.profile_gone();

create or replace function public.search_people(q text)
returns table(user_id uuid, name text, handle text, relation text)
language plpgsql security definer set search_path = public stable as $$
declare v text := lower(trim(both '@ ' from coalesce(q, ''))); me_minor boolean := is_minor(auth.uid());
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if length(v) < 2 then return; end if;
  return query
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    case when are_friends(auth.uid(), p.id) then 'friend'
         when exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = auth.uid() and r.to_user = p.id) then 'sent'
         when exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = p.id and r.to_user = auth.uid()) then 'received'
         else 'none' end
  from profiles p
  where p.id <> auth.uid() and (p.searchable or page_public(p.id)) and not blocked_between(auth.uid(), p.id)
    and (p.handle = v
      or (not me_minor and not is_minor(p.id) and length(v) >= 3 and (p.handle like replace(v, '_', '\_') || '%' or lower(p.display_name) like '%' || v || '%')))
  order by (p.handle = v) desc, p.display_name
  limit 20;
end $$;

-- ---------- reports and moderation ----------
create or replace function public.report_content(target text, target_id uuid, reason text) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into content_reports as c (reporter, target, target_id, reason) values (auth.uid(), report_content.target, report_content.target_id, left(report_content.reason, 300)) on conflict do nothing;
  if report_content.target = 'dm' then update dm_messages set hidden = true where dm_messages.id = report_content.target_id and recipient = auth.uid(); return; end if;
  if report_content.target = 'profile' then return; end if;   -- a page is never hidden automatically, a moderator looks at it
  select count(*) into n from content_reports r where r.target = report_content.target and r.target_id = report_content.target_id and r.resolved_at is null;
  if n >= 3 then
    if report_content.target = 'post' then update posts set hidden = true where posts.id = report_content.target_id;
    elsif report_content.target = 'comment' then update comments set hidden = true where comments.id = report_content.target_id;
    else update group_messages set hidden = true where group_messages.id = report_content.target_id; end if;
  end if;
end $$;
create or replace function public.mod_item(tg text, tid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select case tg
    when 'post' then (select jsonb_build_object('author', author, 'body', body, 'photo', photo, 'kind', kind, 'route', route, 'hidden', hidden, 'created_at', created_at) from posts where id = tid)
    when 'comment' then (select jsonb_build_object('author', author, 'body', body, 'hidden', hidden, 'created_at', created_at) from comments where id = tid)
    when 'message' then (select jsonb_build_object('author', author, 'body', body, 'hidden', hidden, 'created_at', created_at) from group_messages where id = tid)
    when 'dm' then (select jsonb_build_object('author', sender, 'body', body, 'hidden', hidden, 'created_at', created_at) from dm_messages where id = tid)
    when 'profile' then (select jsonb_build_object('author', p.id, 'body', concat_ws(' · ', p.display_name, '@' || p.handle, g.bio), 'avatar', p.avatar, 'hidden', false, 'created_at', p.updated_at) from profiles p left join pages g on g.user_id = p.id where p.id = tid)
  end;
$$;
create or replace function public.mod_queue() returns setof jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  return query
  select i.j || jsonb_build_object('target', q.target, 'target_id', q.target_id, 'reports', q.n, 'reasons', q.reasons, 'first', q.first,
      'name', (select coalesce(display_name, 'Friend') from profiles where id = (i.j->>'author')::uuid), 'handle', (select handle from profiles where id = (i.j->>'author')::uuid),
      'before', (select count(*) from mod_log m where m.author = (i.j->>'author')::uuid and m.action <> 'keep'))
  from (select r.target, r.target_id, count(*) as n, min(r.created_at) as first, coalesce(jsonb_agg(distinct r.reason) filter (where r.reason is not null), '[]') as reasons
        from content_reports r where r.resolved_at is null group by 1, 2) q
  cross join lateral (select mod_item(q.target, q.target_id) as j) i
  where i.j is not null order by q.n desc, q.first limit 100;
end $$;
create or replace function public.mod_decide(target text, target_id uuid, action text, reason text default null) returns void language plpgsql security definer set search_path = public as $$
declare it jsonb; who uuid; lid uuid; tg text := mod_decide.target; tid uuid := mod_decide.target_id; act text := mod_decide.action;
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  if act not in ('keep', 'remove', 'suspend') then raise exception 'bad_action'; end if;
  if act <> 'keep' and coalesce(trim(mod_decide.reason), '') = '' then raise exception 'reason_needed'; end if;   -- the author must be told why
  it := mod_item(tg, tid); if it is null then raise exception 'not_found'; end if;
  who := (it->>'author')::uuid;
  if tg = 'post' then update posts set hidden = (act <> 'keep') where id = tid;
  elsif tg = 'comment' then update comments set hidden = (act <> 'keep') where id = tid;
  elsif tg = 'message' then update group_messages set hidden = (act <> 'keep') where id = tid;
  elsif tg = 'dm' and act <> 'keep' then update dm_messages set hidden = true where id = tid;
  elsif tg = 'profile' and act <> 'keep' then update pages set is_public = false where user_id = who; end if;
  if act = 'suspend' then insert into suspensions(user_id, until) values (who, now() + interval '30 days') on conflict (user_id) do update set until = excluded.until; end if;
  insert into mod_log(moderator, author, target, target_id, action, reason, snippet) values (auth.uid(), who, tg, tid, act, left(trim(mod_decide.reason), 400), left(it->>'body', 160)) returning id into lid;
  if act <> 'keep' then perform notify(who, 'mod_removed', null, lid); end if;
  perform notify(r.reporter, 'mod_done', null, tid) from content_reports r where r.target = tg and r.target_id = tid and r.resolved_at is null;
  update content_reports r set resolved_at = now() where r.target = tg and r.target_id = tid and r.resolved_at is null;
end $$;
create or replace function public.mod_notice(id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('target', target, 'action', action, 'reason', reason, 'snippet', snippet, 'created_at', created_at) from mod_log m where m.id = mod_notice.id and m.author = auth.uid();
$$;
do $$ declare f text; begin
  foreach f in array array['post_new(jsonb)', 'post_visibility(uuid, text)', 'feed2(uuid, timestamptz)', 'page_posts(uuid, timestamptz)', 'post_get(uuid)', 'my_media()', 'page_view(uuid)', 'page_save(boolean, text)',
    'follow_set(uuid, boolean)', 'my_follow_list(text)', 'follower_remove(uuid)', 'mod_queue()', 'mod_decide(text, uuid, text, text)', 'mod_notice(uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['is_adult(uuid)', 'is_suspended(uuid)', 'is_moderator(uuid)', 'page_public(uuid)', 'can_react(posts, uuid)', 'in_my_feed(posts, uuid)', 'post_json(posts, uuid)', 'mod_item(text, uuid)', 'can_see_post(posts, uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon, authenticated';
  end loop;
end $$;

-- =====================================================================
-- 1.0.20: profile photo gallery, posts of several activities or photos, edit a post, likes and replies on comments,
--   who liked, polls (groups) and stickers in chats, water / sitting nudges, no repeated requests, opt-in for anonymous totals
-- =====================================================================
alter table public.profiles add column if not exists insights boolean not null default false;   -- opt-in; nothing is computed from it yet
alter table public.pages add column if not exists photos text[] not null default '{}';
alter table public.posts add column if not exists photos text[];
alter table public.posts add column if not exists extra jsonb;       -- several activities in one post: {n, from, to, title, items: [{kind, km}], gain, steps}
alter table public.posts add column if not exists edited_at timestamptz;
alter table public.comments add column if not exists parent uuid references public.comments(id) on delete cascade;
create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (comment_id, user_id)
);
create table if not exists public.poll_votes (
  msg_id uuid not null references public.group_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  opt int not null check (opt between 0 and 7), created_at timestamptz not null default now(), primary key (msg_id, user_id)
);
do $$ declare t text; begin
  foreach t in array array['comment_likes', 'poll_votes'] loop
    execute 'alter table public.' || t || ' enable row level security'; execute 'revoke all on public.' || t || ' from anon, authenticated';
  end loop;
end $$;
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('friend', 'guard_you', 'guard_me', 'accepted', 'comment', 'post_cheer', 'cheer', 'nudge', 'dm', 'challenge', 'group',
  'follow', 'reshare', 'mod_removed', 'mod_done', 'comment_reply', 'nudge_water', 'nudge_sit', 'mention', 'mention_g', 'coffee', 'promise', 'promise_ok', 'promise_ask', 'promise_end', 'promise_mine', 'friend_post'));

-- totals on a profile now include walks Breath detected by itself (the app marks them with "about"); points and rankings still don't
create or replace function public.profile_view(uid uuid)
returns table(user_id uuid, name text, handle text, avatar text, phone text, friend boolean, guards_me boolean, i_guard boolean, linked boolean,
              week_km numeric, total_km numeric, total_pts numeric, total_co2 numeric, activities bigint, active_days_30 bigint, since timestamptz)
language sql security definer set search_path = public stable as $$
  with p as (select * from profiles where id = profile_view.uid),
       l as (select (select linked(auth.uid(), profile_view.uid)) as ok, are_friends(auth.uid(), profile_view.uid) as fr, not blocked_between(auth.uid(), profile_view.uid) as nb)
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    case when l.ok and p.avatar_vis = 'friends' then p.avatar end,
    case when l.fr and p.phone_vis = 'friends' then p.phone end,
    l.fr,
    exists (select 1 from circle_links c where c.supporter = profile_view.uid and c.member = auth.uid()),
    exists (select 1 from circle_links c where c.supporter = auth.uid() and c.member = profile_view.uid),
    l.ok,
    case when l.ok and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id and a.started_at > now() - interval '7 days') end,
    case when l.ok and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id) end,
    case when l.ok and p.stats_vis = 'friends' then (select coalesce(round(sum(km * kind_points(kind))), 0) from activities a where a.user_id = p.id and not a.estimated) end,
    case when l.ok and p.stats_vis = 'friends' then (select coalesce(round(sum(co2_kg), 1), 0) from activities a where a.user_id = p.id) end,
    case when l.ok and p.stats_vis = 'friends' then (select count(*) from activities a where a.user_id = p.id) end,
    case when l.ok and p.stats_vis = 'friends' then (select count(distinct a.started_at::date) from activities a where a.user_id = p.id and a.started_at > now() - interval '30 days') end,
    case when l.ok and p.stats_vis = 'friends' then (select min(a.started_at) from activities a where a.user_id = p.id) end
  from p, l where l.nb;
$$;
create or replace function public.send_request(to_user uuid, kind text) returns text
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if to_user = auth.uid() then raise exception 'own_code'; end if;
  if kind not in ('friend', 'guard_you', 'guard_me') then raise exception 'bad_kind'; end if;
  if not exists (select 1 from profiles where id = to_user) or blocked_between(auth.uid(), to_user) then raise exception 'not_found'; end if;
  select count(*) into n from circle_requests where from_user = auth.uid() and created_at > now() - interval '1 day';
  if n >= 30 then raise exception 'too_many_tries'; end if;
  if kind = 'friend' and are_friends(auth.uid(), to_user) then return 'already'; end if;
  if kind = 'guard_you' and exists (select 1 from circle_links c where c.supporter = auth.uid() and c.member = to_user) then return 'already'; end if;
  if kind = 'guard_me' and exists (select 1 from circle_links c where c.supporter = to_user and c.member = auth.uid()) then return 'already'; end if;
  if exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = auth.uid() and r.to_user = send_request.to_user and r.kind = send_request.kind) then return 'waiting'; end if;
  -- they already asked me the same thing: accept it straight away
  if exists (select 1 from circle_requests r where r.status = 'pending' and r.from_user = send_request.to_user and r.to_user = auth.uid()
             and r.kind = case send_request.kind when 'guard_you' then 'guard_me' when 'guard_me' then 'guard_you' else 'friend' end) then
    perform answer_request((select r.id from circle_requests r where r.status = 'pending' and r.from_user = send_request.to_user and r.to_user = auth.uid()
             and r.kind = case send_request.kind when 'guard_you' then 'guard_me' when 'guard_me' then 'guard_you' else 'friend' end limit 1), true);
    return 'accepted';
  end if;
  insert into circle_requests(from_user, to_user, kind) values (auth.uid(), send_request.to_user, send_request.kind) on conflict do nothing;
  return 'sent';
end $$;
create or replace function public.page_view(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); pr profiles; pg pages; pub boolean; ok boolean;
begin
  select * into pr from profiles where id = page_view.uid;
  if pr.id is null or blocked_between(me, pr.id) then return null; end if;
  select * into pg from pages where user_id = pr.id;
  pub := page_public(pr.id); ok := pr.id = me or pub or linked(me, pr.id);
  return jsonb_build_object('user_id', pr.id, 'name', coalesce(pr.display_name, 'Friend'), 'handle', pr.handle, 'public', pub, 'mine', pr.id = me,
    'bio', case when ok then pg.bio end,
    'avatar', case when pr.id = me or pub or (ok and pr.avatar_vis = 'friends') then pr.avatar end,
    'photos', case when pr.id = me or pub or (ok and pr.avatar_vis = 'friends') then to_jsonb(coalesce(pg.photos, '{}')) else '[]'::jsonb end,
    'followers', case when ok then (select count(*) from follows where followed = pr.id) end, 'following', case when ok then (select count(*) from follows where follower = pr.id) end,
    'i_follow', exists (select 1 from follows where follower = me and followed = pr.id), 'can_follow', pub and pr.id <> me and is_adult(me),
    'posts', (select count(*) from posts p where p.author = pr.id and can_see_post(p, me)),
    'km', (select coalesce(round(sum(p.km), 1), 0) from posts p where p.author = pr.id and can_see_post(p, me)),
    'co2', (select coalesce(round(sum(p.co2_kg), 1), 0) from posts p where p.author = pr.id and can_see_post(p, me)),
    'adult', case when pr.id = me then is_adult(me) end, 'moderator', case when pr.id = me then is_moderator(me) end,
    'suspended_until', case when pr.id = me then (select until from suspensions where user_id = me and until > now()) end);
end $$;
create or replace function public.post_json(p posts, u uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o posts; oj jsonb;
begin
  if p.reshare_of is not null then
    select * into o from posts where id = p.reshare_of;
    oj := case when o.id is not null and can_see_post(o, u) then (select jsonb_build_object('id', o.id, 'author', o.author, 'name', coalesce(display_name, 'Friend'), 'handle', handle, 'kind', o.kind, 'km', o.km, 'seconds', o.seconds,
      'co2_kg', o.co2_kg, 'estimated', o.estimated, 'route', o.route, 'photo', o.photo, 'photos', to_jsonb(o.photos), 'extra', o.extra, 'body', o.body, 'created_at', o.created_at) from profiles where id = o.author) else jsonb_build_object('gone', true) end;
  end if;
  return (select jsonb_build_object('id', p.id, 'author', case when p.as_page and not in_group(p.group_id, u) and p.author <> u then null else p.author end, 'name', case when p.as_page then (select g.name from groups g where g.id = p.group_id) else coalesce(pr.display_name, 'Friend') end, 'handle', case when p.as_page then null else pr.handle end, 'page', p.as_page, 'page_avatar', case when p.as_page then (select g.avatar from groups g where g.id = p.group_id) end,
    'can_del', p.author = u or (p.group_id is not null and coalesce(group_role(p.group_id, u), '') in ('owner', 'admin')), 'group_id', p.group_id, 'visibility', p.visibility, 'kind', p.kind, 'km', p.km, 'seconds', p.seconds,
    'co2_kg', p.co2_kg, 'estimated', p.estimated, 'commute', p.commute, 'route', p.route, 'photo', p.photo, 'photos', to_jsonb(p.photos), 'extra', p.extra, 'edited_at', p.edited_at, 'body', p.body, 'created_at', p.created_at, 'orig', oj,
    'cheers', (select count(*) from post_cheers c where c.post_id = p.id), 'cheered', exists (select 1 from post_cheers c where c.post_id = p.id and c.user_id = u),
    'comments', (select count(*) from comments c where c.post_id = p.id and not c.hidden), 'reshares', (select count(*) from posts x where x.reshare_of = p.id and not x.hidden),
    'can_reshare', p.group_id is null and p.reshare_of is null and p.visibility = 'public' and page_public(p.author) and can_react(p, u),
    'can_react', can_react(p, u), 'mine', p.author = u,
    'liker', (select coalesce(l.display_name, 'Friend') from post_cheers c join profiles l on l.id = c.user_id where c.post_id = p.id and c.user_id <> u and are_friends(c.user_id, u) order by c.created_at desc limit 1),
    'last_comment', (select jsonb_build_object('name', coalesce(l.display_name, 'Friend'), 'body', left(c.body, 120)) from comments c left join profiles l on l.id = c.author where c.post_id = p.id and not c.hidden and not blocked_between(c.author, u) order by c.created_at desc limit 1))
    from (select 1) one left join profiles pr on pr.id = p.author);
end $$;
create or replace function public.post_new(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid := nullif(p->>'group_id', '')::uuid; v text := coalesce(p->>'visibility', 'friends'); ph text := nullif(p->>'photo', '');
  phs text[]; ex jsonb := nullif(p->'extra', 'null'::jsonb);
  o posts; ro uuid := nullif(p->>'reshare_of', '')::uuid; r jsonb := nullif(p->'route', 'null'::jsonb); nid uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if g is not null and not in_group(g, me) then raise exception 'not_member'; end if;
  if coalesce((p->>'as_page')::boolean, false) and (g is null or coalesce(group_role(g, me), '') not in ('owner', 'admin') or not group_is_page(g)) then raise exception 'not_admin'; end if;
  if v not in ('me', 'friends', 'public') then raise exception 'bad_visibility'; end if;
  if v = 'public' and g is null and not page_public(me) then raise exception 'page_not_public'; end if;
  if daily_count('posts', 'author', me) >= 20 then raise exception 'too_many_tries'; end if;
  if r is not null and (jsonb_typeof(r) <> 'array' or pg_column_size(r) > 60000) then raise exception 'bad_route'; end if;
  select array_agg(x) into phs from (select x from jsonb_array_elements_text(case when jsonb_typeof(p->'photos') = 'array' then p->'photos' else '[]'::jsonb end) x limit 6) q;
  if ph is null then ph := phs[1]; end if;
  if exists (select 1 from unnest(phs) x where x !~ ('^' || me::text || '/[0-9a-f-]{36}\.jpg$')) then raise exception 'bad_photo'; end if;
  if ex is not null and (jsonb_typeof(ex) <> 'object' or pg_column_size(ex) > 6000) then raise exception 'bad_extra'; end if;
  if ph is not null and ph !~ ('^' || me::text || '/[0-9a-f-]{36}\.jpg$') then raise exception 'bad_photo'; end if;
  if ph is not null and is_minor(me) then raise exception 'adults_only'; end if;
  if ro is not null then
    select * into o from posts where id = ro;
    if o.reshare_of is not null then select * into o from posts where id = o.reshare_of; end if;   -- always point at the original
    if o.id is null or o.group_id is not null or o.visibility <> 'public' or not page_public(o.author) then raise exception 'not_public'; end if;
    if not can_react(o, me) then raise exception 'adults_only'; end if;
    insert into posts(author, group_id, visibility, body, reshare_of) values (me, g, v, nullif(trim(p->>'body'), ''), o.id) returning id into nid;
    perform notify(o.author, 'reshare', me, o.id);
    return nid;
  end if;
  if p->>'kind' is null and ph is null and nullif(trim(p->>'body'), '') is null then raise exception 'empty_post'; end if;
  insert into posts(author, group_id, visibility, trimmed, photo, photos, extra, kind, km, seconds, co2_kg, estimated, commute, route, body)
  values (me, g, v, true, ph, phs, ex, p->>'kind', (p->>'km')::numeric, (p->>'seconds')::int, (p->>'co2_kg')::numeric, coalesce((p->>'estimated')::boolean, false), coalesce((p->>'commute')::boolean, false), r, nullif(trim(p->>'body'), ''))
  returning id into nid;
  if coalesce((p->>'as_page')::boolean, false) then update posts set as_page = true where posts.id = nid; end if;
  return nid;
end $$;
create or replace function public.can_read_post_media(path text) returns boolean language sql stable security definer set search_path = public as $$
  select split_part(path, '/', 1) = auth.uid()::text
    or exists (select 1 from posts p where (p.photo = path or path = any (p.photos)) and (can_see_post(p, auth.uid())
      or (is_moderator(auth.uid()) and exists (select 1 from content_reports r where r.target = 'post' and r.target_id = p.id))))
    or exists (select 1 from pages g join profiles pr on pr.id = g.user_id where path = any (g.photos) and not blocked_between(g.user_id, auth.uid())
      and (page_public(g.user_id) or (linked(auth.uid(), g.user_id) and pr.avatar_vis = 'friends')));
$$;
create or replace function public.my_media() returns setof text language sql stable security definer set search_path = public as $$
  select photo from posts where author = auth.uid() and photo is not null
  union select unnest(photos) from posts where author = auth.uid() union select unnest(photos) from pages where user_id = auth.uid();
$$;
create or replace function public.page_photos_set(paths text[]) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if is_minor(auth.uid()) and coalesce(array_length(paths, 1), 0) > 0 then raise exception 'adults_only'; end if;
  if coalesce(array_length(paths, 1), 0) > 9 or exists (select 1 from unnest(paths) x where x !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$')) then raise exception 'bad_photo'; end if;
  insert into pages as g (user_id, photos) values (auth.uid(), coalesce(paths, '{}')) on conflict (user_id) do update set photos = excluded.photos, updated_at = now();
end $$;
-- small round photos for feeds and comments, only where that person shows theirs to me
create or replace function public.faces(ids uuid[]) returns table(user_id uuid, avatar text) language sql stable security definer set search_path = public as $$
  select p.id, p.avatar from profiles p where p.id = any (ids[1:60]) and p.avatar is not null and not blocked_between(p.id, auth.uid())
    and (p.id = auth.uid() or page_public(p.id) or (p.avatar_vis = 'friends' and linked(auth.uid(), p.id)));
$$;
create or replace function public.post_edit(id uuid, body text) returns void language plpgsql security definer set search_path = public as $$
begin
  update posts p set body = nullif(trim(post_edit.body), ''), edited_at = now() where p.id = post_edit.id and p.author = auth.uid()
    and (p.kind is not null or p.photo is not null or p.reshare_of is not null or nullif(trim(post_edit.body), '') is not null);
  if not found then raise exception 'not_allowed'; end if;
end $$;
create or replace function public.post_likers(id uuid) returns table(user_id uuid, name text, handle text) language sql stable security definer set search_path = public as $$
  select l.id, coalesce(l.display_name, 'Friend'), l.handle from post_cheers c join posts p on p.id = c.post_id join profiles l on l.id = c.user_id
  where p.id = post_likers.id and can_see_post(p, auth.uid()) and not blocked_between(l.id, auth.uid()) order by c.created_at desc limit 200;
$$;
create or replace function public.comment_new(post uuid, body text, parent uuid default null) returns uuid language plpgsql security definer set search_path = public as $$
declare p posts; c comments; nid uuid;
begin
  select * into p from posts where posts.id = comment_new.post;
  if p.id is null or not can_see_post(p, auth.uid()) then raise exception 'not_found'; end if;
  if daily_count('comments', 'author', auth.uid()) >= 100 then raise exception 'too_many_tries'; end if;
  if comment_new.parent is not null then
    select * into c from comments where comments.id = comment_new.parent and comments.post_id = p.id and not comments.hidden;
    if c.id is null then raise exception 'not_found'; end if;
  end if;
  insert into comments(post_id, author, body, parent) values (p.id, auth.uid(), trim(comment_new.body), coalesce(c.parent, c.id)) returning comments.id into nid;   -- one level of replies
  if c.id is not null and c.author <> auth.uid() and c.author <> p.author then perform notify(c.author, 'comment_reply', auth.uid(), p.id); end if;
  perform mention_tell(comment_new.body, 'mention', p.id, array[p.author, c.author]);      -- these two already heard about it
  return nid;
end $$;
create or replace function public.post_comments2(post uuid) returns setof jsonb language plpgsql stable security definer set search_path = public as $$
declare p posts;
begin
  select * into p from posts where posts.id = post_comments2.post;
  if p.id is null or not can_see_post(p, auth.uid()) then raise exception 'not_found'; end if;
  return query select jsonb_build_object('id', c.id, 'author', c.author, 'name', coalesce(pr.display_name, 'Friend'), 'handle', pr.handle, 'body', c.body, 'created_at', c.created_at, 'parent', c.parent, 'mine', c.author = auth.uid(),
    'can_delete', c.author = auth.uid() or p.author = auth.uid() or (p.group_id is not null and group_role(p.group_id, auth.uid()) in ('owner', 'admin')),
    'likes', (select count(*) from comment_likes l where l.comment_id = c.id), 'liked', exists (select 1 from comment_likes l where l.comment_id = c.id and l.user_id = auth.uid()))
  from comments c left join profiles pr on pr.id = c.author
  where c.post_id = p.id and not c.hidden and not blocked_between(c.author, auth.uid()) order by c.created_at limit 300;
end $$;
create or replace function public.comment_like(id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare p posts; cid uuid;
begin
  select c.id into cid from comments c where c.id = comment_like.id and not c.hidden;
  select x.* into p from posts x join comments c on c.post_id = x.id where c.id = cid;
  if cid is null or not can_see_post(p, auth.uid()) then raise exception 'not_found'; end if;
  if not can_react(p, auth.uid()) then raise exception 'adults_only'; end if;
  delete from comment_likes l where l.comment_id = cid and l.user_id = auth.uid(); if found then return false; end if;
  insert into comment_likes(comment_id, user_id) values (cid, auth.uid()); return true;
end $$;

-- ---------- chats: stickers and polls ----------
alter table public.dm_messages drop constraint if exists dm_messages_content;      -- the old rule only knew text, image and voice
alter table public.group_messages drop constraint if exists group_messages_content;
alter table public.dm_messages add constraint dm_messages_content check (char_length(body) <= 1000 and (kind in ('image', 'voice') or char_length(body) >= 1)
  and kind in ('text', 'image', 'voice', 'sticker') and (kind in ('image', 'voice')) = (media is not null) and (kind <> 'sticker' or body ~ '^[a-z_]{2,20}$') and (secs is null or secs between 0 and 300));
alter table public.group_messages add constraint group_messages_content check (char_length(body) <= 1000 and (kind in ('image', 'voice') or char_length(body) >= 1)
  and kind in ('text', 'image', 'voice', 'sticker', 'poll') and (kind in ('image', 'voice')) = (media is not null) and (kind <> 'sticker' or body ~ '^[a-z_]{2,20}$') and (secs is null or secs between 0 and 300));
create or replace function public.media_ok(path text, k text) returns boolean language sql immutable as $$
  select case when k in ('text', 'sticker', 'poll') then path is null
    else path ~ ('^[0-9a-f-]{36}/[0-9a-f-]{36}\.' || case k when 'image' then 'jpg' else '(webm|ogg|m4a)' end || '$') end;
$$;
create or replace function public.preview_of(k text, body text) returns text language plpgsql immutable as $$
begin
  return case k when 'image' then '📷 ' || coalesce(nullif(body, ''), 'Photo') when 'voice' then '🎤 Voice message' when 'sticker' then '🌱 Sticker' when 'poll' then '📊 ' || coalesce(body::jsonb->>'q', '') else body end;
exception when others then return body; end $$;
create or replace function public.poll_guard() returns trigger language plpgsql as $$
declare j jsonb;
begin
  if new.kind <> 'poll' then return new; end if;
  begin j := new.body::jsonb; exception when others then raise exception 'bad_poll'; end;
  if coalesce(char_length(j->>'q'), 0) not between 1 and 200 or jsonb_typeof(j->'o') is distinct from 'array' or jsonb_array_length(j->'o') not between 2 and 8 then raise exception 'bad_poll'; end if;
  return new;
end $$;
drop trigger if exists poll_guard on public.group_messages;
create trigger poll_guard before insert or update of body on public.group_messages for each row execute function public.poll_guard();
create or replace function public.poll_vote(msg uuid, opt int) returns void language plpgsql security definer set search_path = public as $$
declare m group_messages;
begin
  select * into m from group_messages g where g.id = poll_vote.msg and g.kind = 'poll' and not g.hidden;
  if m.id is null or not in_group(m.group_id, auth.uid()) then raise exception 'not_found'; end if;
  if poll_vote.opt is null then delete from poll_votes v where v.msg_id = m.id and v.user_id = auth.uid(); return; end if;
  if poll_vote.opt < 0 or poll_vote.opt >= jsonb_array_length(m.body::jsonb->'o') then raise exception 'bad_poll'; end if;
  insert into poll_votes(msg_id, user_id, opt) values (m.id, auth.uid(), poll_vote.opt) on conflict (msg_id, user_id) do update set opt = excluded.opt;
end $$;
create or replace function public.polls_of(ids uuid[]) returns table(msg_id uuid, opt int, n bigint, mine boolean) language sql stable security definer set search_path = public as $$
  select v.msg_id, v.opt, count(*), bool_or(v.user_id = auth.uid()) from poll_votes v join group_messages g on g.id = v.msg_id
  where v.msg_id = any (ids[1:100]) and in_group(g.group_id, auth.uid()) group by 1, 2;
$$;

-- ---------- Guardians: a gentle reminder to drink water or to stand up ----------
create or replace function public.nudge_care(who uuid, what text) returns void language plpgsql security definer set search_path = public as $$
begin
  if what not in ('water', 'sit') then raise exception 'bad_kind'; end if;
  if not exists (select 1 from circle_links where supporter = auth.uid() and member = nudge_care.who) then raise exception 'not_guardian'; end if;
  if exists (select 1 from notifications where user_id = nudge_care.who and actor = auth.uid() and type = 'nudge_' || what and created_at > now() - interval '2 hours') then raise exception 'too_many_tries'; end if;
  insert into notifications(user_id, type, actor) values (nudge_care.who, 'nudge_' || what, auth.uid());
end $$;
create or replace function public.set_insights(on_ boolean) returns void language sql security definer set search_path = public as $$
  update profiles set insights = coalesce(on_, false) and is_adult(id) where id = auth.uid();
$$;
create or replace function public.profile_gone() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from follows where follower = old.id or followed = old.id; delete from pages where user_id = old.id;
  delete from msg_reactions where user_id = old.id; delete from chat_mutes where user_id = old.id;
  delete from comment_likes where user_id = old.id; delete from poll_votes where user_id = old.id;
  delete from mod_log where author = old.id;
  return old;
end $$;
do $$ declare f text; begin
  foreach f in array array['page_photos_set(text[])', 'faces(uuid[])', 'post_edit(uuid, text)', 'post_likers(uuid)', 'comment_new(uuid, text, uuid)', 'post_comments2(uuid)', 'comment_like(uuid)', 'poll_vote(uuid, int)', 'polls_of(uuid[])',
    'nudge_care(uuid, text)', 'set_insights(boolean)', 'can_read_post_media(text)', 'my_media()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- =====================================================================
-- 1.0.22: @mentions in comments, posts, chats and groups
-- Suggestions: friends first, then people of the same group, then public pages, then anyone whose full ID was typed.
-- Someone is told only when they can open the place where they were mentioned, so a private post or chat never leaks.
-- =====================================================================
alter table public.profiles add column if not exists mention_all boolean not null default true;   -- false: only friends and people of my groups can notify me
create or replace function public.set_mention_all(on_ boolean) returns void language sql security definer set search_path = public as $$
  update profiles set mention_all = coalesce(set_mention_all.on_, true) where id = auth.uid();
$$;
-- the people a text points at (an e-mail address or a link is not a mention); at most 10 per text
create or replace function public.mentioned(body text) returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct p.id from (select m[1] as h from regexp_matches(lower(coalesce(mentioned.body, '')), '(?:^|[^a-z0-9._@/])@([a-z0-9._]{3,20})(?![a-z0-9._])', 'g') m limit 10) x
  join profiles p on p.handle in (x.h, rtrim(x.h, '.'));
$$;
-- tells them, once per place and 10 minutes; returns the ones who were told now
create or replace function public.mention_tell(body text, typ text, ref uuid, skip uuid[] default '{}') returns uuid[] language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); u uuid; told uuid[] := '{}'; p posts; near boolean; far int;
begin
  if me is null or position('@' in coalesce(mention_tell.body, '')) = 0 then return told; end if;
  if typ = 'mention' then select * into p from posts where posts.id = mention_tell.ref; end if;
  select count(*) into far from notifications n where n.actor = me and n.type in ('mention', 'mention_g') and n.created_at > now() - interval '1 day' and not linked(me, n.user_id);
  for u in select mentioned(mention_tell.body) loop
    if u = me or u = any (coalesce(skip, '{}')) or blocked_between(me, u) then continue; end if;
    if typ = 'mention' and not can_see_post(p, u) then continue; end if;
    if typ = 'mention_g' and not in_group(mention_tell.ref, u) then continue; end if;
    near := linked(me, u) or typ = 'mention_g' or (typ = 'mention' and p.group_id is not null);
    if not near and (is_minor(u) or is_minor(me) or far >= 30 or not (select mention_all from profiles where id = u)) then continue; end if;
    perform notify(u, typ, me, mention_tell.ref);
    if exists (select 1 from notifications n where n.user_id = u and n.type = typ and n.actor = me and n.ref = mention_tell.ref and n.created_at = now()) then told := told || u; if not near then far := far + 1; end if; end if;
  end loop;
  return told;
end $$;
create or replace function public.trg_post_mentions() returns trigger language plpgsql security definer set search_path = public as $$
begin perform mention_tell(new.body, 'mention', new.id); return new; end $$;
drop trigger if exists post_mentions on public.posts;
create trigger post_mentions after insert on public.posts for each row when (new.body is not null) execute function public.trg_post_mentions();

create or replace function public.mention_suggest(q text default '', grp uuid default null, post uuid default null, dm uuid default null)
returns table(user_id uuid, name text, handle text, relation text, sees boolean) language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); v text := lower(trim(both '@ ' from coalesce(mention_suggest.q, ''))); k text; mine boolean := is_minor(auth.uid()); p posts; g uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  v := left(v, 24); k := replace(replace(replace(v, '\', '\\'), '%', '\%'), '_', '\_');
  if mention_suggest.post is not null then select * into p from posts where posts.id = mention_suggest.post; if p.id is null or not can_see_post(p, me) then p := null; end if; end if;
  g := coalesce(mention_suggest.grp, p.group_id); if g is not null and not in_group(g, me) then g := null; end if;
  return query
  select x.id, x.n, x.h, x.rel, case when p.id is not null then can_see_post(p, x.id) when mention_suggest.grp is not null then in_group(mention_suggest.grp, x.id) when mention_suggest.dm is not null then x.id = mention_suggest.dm else true end
  from (
    select r.id, coalesce(r.display_name, 'Friend') as n, r.handle as h,
      case when linked(me, r.id) then 'friend' when g is not null and in_group(g, r.id) then 'member' when page_public(r.id) and not mine then 'public' else 'id' end as rel,
      r.searchable as srch
    from profiles r
    where r.id <> me and r.handle is not null
      and (v = '' or r.handle like k || '%' or lower(r.display_name) like k || '%' or lower(r.display_name) like '% ' || k || '%')
  ) x
  where not blocked_between(me, x.id) and (x.rel in ('friend', 'member') or (x.rel = 'public' and length(v) >= 2) or (x.h = v and (x.srch or page_public(x.id))))
  order by array_position(array['friend', 'member', 'public', 'id'], x.rel), (x.h = v) desc, x.n limit 8;
end $$;

-- group messages: a mentioned person hears it even when the group is muted, and only once (the mention replaces the normal push)
create or replace function public.group_post(id uuid, body text default '', reply_to uuid default null, kind text default 'text', media text default null, secs int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare mid uuid; b text := trim(coalesce(group_post.body, '')); gname text; me text; u uuid; told uuid[] := '{}';
begin
  if not in_group(group_post.id, auth.uid()) then raise exception 'not_member'; end if;
  if daily_count('group_messages', 'author', auth.uid()) >= 300 then raise exception 'too_many_tries'; end if;
  if not media_ok(group_post.media, group_post.kind) or (group_post.media is not null and split_part(group_post.media, '/', 1) <> auth.uid()::text) then raise exception 'bad_media'; end if;
  if group_post.reply_to is not null and not exists (select 1 from group_messages m where m.id = group_post.reply_to and m.group_id = group_post.id) then raise exception 'not_found'; end if;
  insert into group_messages(group_id, author, body, reply_to, kind, media, secs)
    values (group_post.id, auth.uid(), b, group_post.reply_to, group_post.kind, group_post.media, group_post.secs) returning group_messages.id into mid;
  if group_post.kind in ('text', 'image') then told := mention_tell(b, 'mention_g', group_post.id); end if;
  select name into gname from groups where groups.id = group_post.id;
  select coalesce(display_name, 'Friend') into me from profiles where profiles.id = auth.uid();
  for u in select m.user_id from group_members m where m.group_id = group_post.id and m.user_id <> auth.uid() and not m.user_id = any (told)
           and not blocked_between(m.user_id, auth.uid()) and not is_muted(m.user_id, 'g:' || group_post.id) loop
    perform push_send(u, 'group_msg', auth.uid(), group_post.id, me || ': ' || preview_of(group_post.kind, b), gname);
  end loop;
  return mid;
end $$;
do $$ declare f text; begin
  foreach f in array array['mentioned(text)', 'mention_tell(text, text, uuid, uuid[])', 'trg_post_mentions()'] loop execute 'revoke execute on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['set_mention_all(boolean)', 'mention_suggest(text, uuid, uuid, uuid)', 'group_post(uuid, text, uuid, text, text, int)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop;
end $$;

-- ============================================================ 1.0.29: speed for many people, and a tighter lock
-- Measured with 5,000 people, 400,000 messages and 100,000 posts: feed 964 -> a few ms, one chat 141 -> 1 ms.
create index if not exists comments_post on public.comments(post_id, created_at);
create index if not exists comments_author on public.comments(author);
create index if not exists comments_parent on public.comments(parent) where parent is not null;
create index if not exists posts_group_time on public.posts(group_id, created_at desc) where group_id is not null;
create index if not exists dm_sender on public.dm_messages(sender, created_at desc);
create index if not exists dm_recipient on public.dm_messages(recipient, created_at desc);
create index if not exists dm_unread on public.dm_messages(recipient, sender) where not read;
create index if not exists dm_pair2 on public.dm_messages(sender, recipient, created_at desc);
create index if not exists cheers_to on public.cheers(to_user, created_at desc);
create index if not exists cheers_from on public.cheers(from_user, created_at desc);
create index if not exists friendships_b on public.friendships(user_b);
create index if not exists circle_links_member on public.circle_links(member);
create index if not exists blocks_blocked on public.blocks(blocked);
create index if not exists requests_to on public.circle_requests(to_user) where status = 'pending';
create index if not exists requests_from on public.circle_requests(from_user, created_at desc);
create index if not exists group_members_user on public.group_members(user_id);
create index if not exists challenge_members_user on public.challenge_members(user_id);
create index if not exists notifications_actor on public.notifications(actor, created_at desc);
create index if not exists activities_time on public.activities(started_at);
create index if not exists comment_likes_user on public.comment_likes(user_id);
create index if not exists post_cheers_user on public.post_cheers(user_id);
-- Home feed: first the few people I follow or know, then only their posts (it used to test every post of everyone).
create or replace function public.feed2(grp uuid default null, before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  with ppl as (select auth.uid() as id union select user_b from friendships where user_a = auth.uid() union select user_a from friendships where user_b = auth.uid() union select followed from follows where follower = auth.uid()),
  pick as (
    select p.id from ppl cross join lateral (select x.id, x.created_at from posts x where x.author = ppl.id and x.group_id is null and (feed2.before is null or x.created_at < feed2.before) and can_see_post(x, auth.uid()) order by x.created_at desc limit 30) p
    where feed2.grp is null
    union all
    (select x.id from posts x where feed2.grp is not null and x.group_id = feed2.grp and in_group(feed2.grp, auth.uid()) and (feed2.before is null or x.created_at < feed2.before) and can_see_post(x, auth.uid()) order by x.created_at desc limit 30))
  select post_json(p, auth.uid()) from posts p where p.id in (select id from pick) order by p.created_at desc limit 30;
$$;

-- @ list: look only among people who can appear at all (friends, circle, the group, public pages, or the exact ID), same rules as before.
create or replace function public.mention_suggest(q text default '', grp uuid default null, post uuid default null, dm uuid default null)
returns table(user_id uuid, name text, handle text, relation text, sees boolean) language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); v text := lower(trim(both '@ ' from coalesce(mention_suggest.q, ''))); k text; mine boolean := is_minor(auth.uid()); p posts; g uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  v := left(v, 24); k := replace(replace(replace(v, '\', '\\'), '%', '\%'), '_', '\_');
  if mention_suggest.post is not null then select * into p from posts where posts.id = mention_suggest.post; if p.id is null or not can_see_post(p, me) then p := null; end if; end if;
  g := coalesce(mention_suggest.grp, p.group_id); if g is not null and not in_group(g, me) then g := null; end if;
  return query
  with near as (
    select f.user_b as id from friendships f where f.user_a = me union select f.user_a from friendships f where f.user_b = me
    union select c.member from circle_links c where c.supporter = me union select c.supporter from circle_links c where c.member = me),
  cand as (
    select n.id, 'friend'::text as rel from near n
    union all select m.user_id, 'member' from group_members m where g is not null and m.group_id = g and m.user_id not in (select n.id from near n)
    union all select pg.user_id, 'public' from pages pg where pg.is_public and not mine and length(v) >= 2 and page_public(pg.user_id)
      and pg.user_id not in (select n.id from near n) and (g is null or not in_group(g, pg.user_id))
    union all select r.id, 'id' from profiles r where r.handle = v and v <> '' and (r.searchable or page_public(r.id))),
  x as (
    select distinct on (r.id) r.id, coalesce(r.display_name, 'Friend') as n, r.handle as h, c.rel from cand c join profiles r on r.id = c.id
    where r.id <> me and r.handle is not null and (v = '' or r.handle like k || '%' or lower(r.display_name) like k || '%' or lower(r.display_name) like '% ' || k || '%') and not blocked_between(me, r.id)
    order by r.id, array_position(array['friend', 'member', 'public', 'id'], c.rel))
  select x.id, x.n, x.h, x.rel, case when p.id is not null then can_see_post(p, x.id) when mention_suggest.grp is not null then in_group(mention_suggest.grp, x.id) when mention_suggest.dm is not null then x.id = mention_suggest.dm else true end
  from x order by array_position(array['friend', 'member', 'public', 'id'], x.rel), (x.h = v) desc, x.n limit 8;
end $$;

-- deleting my data also clears the push log, and a group I made goes on to its next admin
-- ---------- 1.0.31: one person, two phones ----------
-- Which phones of mine are recording right now (a few letters about each; only I can see it)
create table if not exists public.live_devices (
  user_id uuid not null references auth.users(id) on delete cascade,
  device text not null check (length(device) between 6 and 40),
  name text not null default '' check (length(name) <= 40),
  kind text not null default '' check (length(kind) <= 10),
  started_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (user_id, device)
);
alter table public.live_devices enable row level security;
revoke all on public.live_devices from anon, authenticated;
create or replace function public.rec_ping(dev text, nm text, k text, live boolean) returns table(device text, name text, kind text, since timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if live then
    insert into live_devices as l (user_id, device, name, kind) values (auth.uid(), dev, left(coalesce(nm, ''), 40), left(coalesce(k, ''), 10))
      on conflict (user_id, device) do update set seen_at = now(), name = excluded.name, kind = excluded.kind, started_at = case when l.seen_at < now() - interval '30 minutes' then now() else l.started_at end;
  else delete from live_devices l where l.user_id = auth.uid() and l.device = dev; end if;
  delete from live_devices l where l.user_id = auth.uid() and l.seen_at < now() - interval '1 day';
  return query select l.device, l.name, l.kind, l.started_at from live_devices l where l.user_id = auth.uid() and l.device <> dev and l.seen_at > now() - interval '30 minutes';
end $$;
grant execute on function public.rec_ping(text, text, text, boolean) to authenticated;

-- The same walk from two phones: each sends its track, each joins the two (www/fusion.js). Kept two days, seen by nobody else.
create table if not exists public.track_parts (
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null check (length(client_id) between 1 and 40),
  device text not null check (length(device) between 6 and 40),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  data jsonb not null check (pg_column_size(data) < 400000),
  at timestamptz not null default now(),
  primary key (user_id, client_id)
);
alter table public.track_parts enable row level security;
revoke all on public.track_parts from anon, authenticated;
create or replace function public.track_put(cid text, dev text, st timestamptz, en timestamptz, d jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from track_parts where at < now() - interval '2 days';
  if (select count(*) from track_parts where user_id = auth.uid()) > 40 then raise exception 'too_many'; end if;
  insert into track_parts(user_id, client_id, device, started_at, ended_at, data) values (auth.uid(), cid, dev, st, en, d)
    on conflict (user_id, client_id) do update set data = excluded.data, started_at = excluded.started_at, ended_at = excluded.ended_at;
end $$;
create or replace function public.track_twin(dev text, st timestamptz, en timestamptz) returns table(client_id text, device text, data jsonb)
language sql stable security definer set search_path = public as $$
  select t.client_id, t.device, t.data from track_parts t where t.user_id = auth.uid() and t.device <> dev and t.started_at < en and t.ended_at > st and t.at > now() - interval '2 days'
  order by least(t.ended_at, en) - greatest(t.started_at, st) desc limit 1;
$$;
grant execute on function public.track_put(text, text, timestamptz, timestamptz, jsonb), public.track_twin(text, timestamptz, timestamptz) to authenticated;

-- The same time counts once: of two activities that overlap by more than half and come from two phones, only the longer one stays.
alter table public.activities add column if not exists device text;
create or replace function public.activities_once() returns trigger language plpgsql security definer set search_path = public as $$
declare o record; e timestamptz := new.started_at + make_interval(secs => new.seconds);
begin
  if new.device is null or new.seconds < 60 or new.user_id is distinct from auth.uid() then return new; end if;
  for o in select id, seconds from activities a where a.user_id = new.user_id and a.device is not null and a.device <> new.device
             and a.started_at < e and a.started_at > new.started_at - interval '1 day' and a.started_at + make_interval(secs => a.seconds) > new.started_at
             and extract(epoch from least(e, a.started_at + make_interval(secs => a.seconds)) - greatest(new.started_at, a.started_at)) > 0.5 * least(new.seconds, a.seconds) loop
    if o.seconds >= new.seconds then return null; end if;
    delete from activities where id = o.id;
  end loop;
  return new;
end $$;
drop trigger if exists activities_once on public.activities;
create trigger activities_once before insert on public.activities for each row execute function public.activities_once();
-- the speed check holds for corrections too
drop trigger if exists activities_guard on public.activities;
create trigger activities_guard before insert or update of km, seconds, kind on public.activities for each row execute function public.activities_guard();

-- Steps: every phone reports its own number; the day is the highest of them, never the sum.
alter table public.daily_steps add column if not exists devs jsonb not null default '{}'::jsonb;
create or replace function public.steps_put(dev text, days jsonb) returns table(day date, steps int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare r record; n int;
begin
  if auth.uid() is null or length(dev) not between 6 and 40 or jsonb_typeof(days) <> 'object' then raise exception 'bad_request'; end if;
  for r in select key::date as d, value::numeric as v from jsonb_each_text(days) limit 10 loop
    continue when r.d < current_date - 8 or r.d > current_date + 1;
    n := least(100000, greatest(0, round(r.v)))::int;
    insert into daily_steps as x (user_id, day, steps, devs) values (auth.uid(), r.d, n, jsonb_build_object(dev, n))
      on conflict (user_id, day) do update set devs = x.devs || excluded.devs, updated_at = now(),
        steps = (select max(least(100000, z.value::int)) from jsonb_each_text(x.devs || excluded.devs) z);
  end loop;
  return query select s.day, s.steps from daily_steps s where s.user_id = auth.uid() and s.day > current_date - 8;
end $$;
grant execute on function public.steps_put(text, jsonb) to authenticated;

-- "Delete my account": the sign-in with the e-mail goes too. If the project does not allow it, the data is gone all the same.
create or replace function public.forget_login() returns void language plpgsql security definer set search_path = public as $$
begin delete from auth.users where id = auth.uid(); exception when others then null; end $$;
grant execute on function public.forget_login() to authenticated;

-- ---------- 1.0.31: how much may ring ----------
-- lvl: calm = only what someone says to me; normal = also reactions, five a day at most; all = everything. Quiet hours: nothing rings but direct messages.
alter table public.profiles add column if not exists notify jsonb not null default '{}'::jsonb check (pg_column_size(notify) < 500);
create or replace function public.set_notify(j jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles set notify = jsonb_build_object('lvl', case when j->>'lvl' in ('calm', 'normal', 'all') then j->>'lvl' else 'normal' end,
    'from', least(23, greatest(0, coalesce((j->>'from')::int, 22))), 'to', least(23, greatest(0, coalesce((j->>'to')::int, 8))),
    'tz', case when exists (select 1 from pg_timezone_names z where z.name = j->>'tz') then j->>'tz' else 'UTC' end) where id = auth.uid();
end $$;
grant execute on function public.set_notify(jsonb) to authenticated;
create or replace function public.push_ok(u uuid, typ text) returns text language plpgsql stable security definer set search_path = public as $$
declare n jsonb; lvl text; h int; a int; b int; z text;
begin
  select p.notify into n from profiles p where p.id = u; if n is null or typ = 'test' then return null; end if;
  lvl := coalesce(n->>'lvl', 'normal'); z := coalesce(n->>'tz', 'UTC');
  if n ? 'from' and typ not in ('dm', 'nudge') then a := (n->>'from')::int; b := (n->>'to')::int; h := extract(hour from now() at time zone z)::int;
    if (a > b and (h >= a or h < b)) or (a < b and h >= a and h < b) then return 'quiet hours'; end if; end if;
  if typ not in ('post_cheer', 'cheer', 'comment', 'comment_reply', 'follow', 'reshare', 'accepted', 'nudge_water', 'nudge_sit') or lvl = 'all' then return null; end if;
  if lvl = 'calm' then return 'calm'; end if;
  if typ in ('post_cheer', 'follow') and exists (select 1 from push_log l where l.user_id = u and l.type = typ and l.info like 'queued%' and l.at > now() - interval '3 hours') then return 'one of this kind in three hours'; end if;
  if (select count(*) from push_log l where l.user_id = u and l.info like 'queued%' and l.at > now() - interval '24 hours'
      and l.type in ('post_cheer', 'cheer', 'comment', 'comment_reply', 'follow', 'reshare', 'accepted', 'nudge_water', 'nudge_sit')) >= 5 then return 'five today'; end if;
  return null;
end $$;

-- ---------- 1.0.32: a group can have a page, challenge another group, and stand in the ranking ----------
alter table public.groups add column if not exists is_page boolean not null default false;
alter table public.groups add column if not exists avatar text check (avatar is null or (length(avatar) < 90000 and avatar like 'data:image/jpeg;base64,%'));
alter table public.groups add column if not exists city text check (char_length(city) <= 60);
alter table public.groups add column if not exists country text check (country ~ '^[A-Z]{2}$');
alter table public.posts add column if not exists as_page boolean not null default false;
-- where I live, only the city, only if I say so (adults): for the ranking of cities and countries
alter table public.profiles add column if not exists city text check (char_length(city) <= 60);
alter table public.profiles add column if not exists country text check (country ~ '^[A-Z]{2}$');
create index if not exists groups_place on public.groups(country, lower(city)) where is_page;
create index if not exists profiles_place on public.profiles(country, lower(city)) where country is not null;
create index if not exists posts_page on public.posts(group_id, created_at desc) where as_page;
create table if not exists public.group_follows (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, group_id)
);
create index if not exists group_follows_group on public.group_follows(group_id);
create table if not exists public.group_duels (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.groups(id) on delete cascade,
  b uuid not null references public.groups(id) on delete cascade,
  title text check (char_length(title) <= 60),
  kind text check (kind in ('walk', 'run', 'hike', 'bike', 'mtb', 'wheel')),
  days int not null check (days between 1 and 31),
  status text not null default 'asked' check (status in ('asked', 'on', 'no')),
  starts_at timestamptz, ends_at timestamptz, na int, nb int,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (a <> b)
);
create index if not exists group_duels_a on public.group_duels(a, created_at desc);
create index if not exists group_duels_b on public.group_duels(b, created_at desc);
alter table public.group_follows enable row level security;
alter table public.group_duels enable row level security;
revoke all on public.group_follows, public.group_duels from anon, authenticated;

drop function if exists public.my_groups();
create function public.my_groups() returns table(id uuid, name text, about text, visibility text, role text, members bigint, last_message timestamptz, is_page boolean, avatar text, city text, country text)
language sql security definer set search_path = public stable as $$
  select g.id, g.name, g.about, g.visibility, m.role, (select count(*) from group_members x where x.group_id = g.id), (select max(created_at) from group_messages gm where gm.group_id = g.id), g.is_page, g.avatar, g.city, g.country
  from groups g join group_members m on m.group_id = g.id and m.user_id = auth.uid() order by g.name;
$$;
grant execute on function public.my_groups() to authenticated;
create or replace function public.group_is_page(g uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from groups x where x.id = g and x.is_page and is_adult(x.owner) and not is_suspended(x.owner));
$$;
create or replace function public.can_see_post(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select not p.hidden and not blocked_between(p.author, u) and (p.author = u
    or (p.group_id is null and p.visibility in ('friends', 'public') and are_friends(p.author, u))
    or (p.group_id is null and p.visibility = 'public' and page_public(p.author))
    or (p.group_id is not null and in_group(p.group_id, u))
    or (p.group_id is not null and p.as_page and group_is_page(p.group_id)));
$$;
create or replace function public.can_react(p posts, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select can_see_post(p, u) and not is_suspended(u) and (p.author = u or are_friends(p.author, u) or (p.group_id is not null and in_group(p.group_id, u)) or is_adult(u));
$$;
-- km of the members since a moment, each from the day they joined; measured activities only
create or replace function public.group_km(g uuid, since timestamptz, till timestamptz default null, k text default null) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(round(sum(a.km), 1), 0) from group_members m join activities a on a.user_id = m.user_id and a.started_at >= greatest(group_km.since, m.joined_at)
    and (group_km.till is null or a.started_at < group_km.till) and not a.estimated and (group_km.k is null or a.kind = group_km.k) where m.group_id = g;
$$;
create or replace function public.group_page_save(gid uuid, page boolean, about text, city text, country text, avatar text default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce(group_role(gid, auth.uid()), '') not in ('owner', 'admin') then raise exception 'not_admin'; end if;
  if page and (not is_adult(auth.uid()) or not is_adult((select owner from groups where id = gid))) then raise exception 'adults_only'; end if;
  if page and is_suspended(auth.uid()) then raise exception 'suspended'; end if;
  update groups g set is_page = coalesce(group_page_save.page, false), about = nullif(left(trim(group_page_save.about), 300), ''),
    city = nullif(left(trim(group_page_save.city), 60), ''), country = case when group_page_save.country ~ '^[A-Z]{2}$' then group_page_save.country end,
    avatar = case when group_page_save.avatar = '' then null else coalesce(group_page_save.avatar, g.avatar) end where g.id = gid;
end $$;
create or replace function public.group_page(gid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare g groups; me uuid := auth.uid(); n int; r text; w numeric; m numeric; pg boolean;
begin
  select * into g from groups where id = gid; if g.id is null then return null; end if;
  r := group_role(gid, me); pg := group_is_page(gid); if r is null and not pg then return null; end if;
  select count(*) into n from group_members where group_id = gid; w := group_km(gid, now() - interval '7 days'); m := group_km(gid, now() - interval '30 days');
  return jsonb_build_object('id', g.id, 'name', g.name, 'about', g.about, 'avatar', g.avatar, 'city', g.city, 'country', g.country, 'page', pg, 'open', g.visibility = 'public', 'role', r, 'members', n,
    'followers', (select count(*) from group_follows f where f.group_id = gid), 'i_follow', exists (select 1 from group_follows f where f.group_id = gid and f.user_id = me), 'can_follow', pg and r is null and is_adult(me),
    'week_km', w, 'month_km', m, 'per', round(m / greatest(n, 1), 1), 'co2', round(m * 0.17, 1), 'can_page', coalesce(r in ('owner', 'admin'), false) and is_adult(me));
end $$;
create or replace function public.group_page_posts(gid uuid, before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  select post_json(p, auth.uid()) from posts p where p.group_id = group_page_posts.gid and p.as_page and can_see_post(p, auth.uid()) and (group_page_posts.before is null or p.created_at < group_page_posts.before) order by p.created_at desc limit 30;
$$;
create or replace function public.group_follow(gid uuid, on_ boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not group_follow.on_ then delete from group_follows where user_id = auth.uid() and group_id = gid; return; end if;
  if not group_is_page(gid) then raise exception 'not_public'; end if; if not is_adult(auth.uid()) then raise exception 'adults_only'; end if;
  insert into group_follows(group_id, user_id) values (gid, auth.uid()) on conflict do nothing;
end $$;
create or replace function public.group_find(q text) returns table(id uuid, name text, avatar text, city text, country text, members bigint, role text) language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.avatar, g.city, g.country, (select count(*) from group_members m where m.group_id = g.id), group_role(g.id, auth.uid()) from groups g
  where g.is_page and group_is_page(g.id) and is_adult(auth.uid()) and length(trim(q)) >= 2 and (g.name ilike '%' || replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%' or lower(g.city) = lower(trim(q))) order by 6 desc limit 20;
$$;
-- ranking of groups: only pages with at least three people; by km for each member, so a small group has the same chance
create or replace function public.group_board(days int default 7, ctry text default null, cty text default null, by_total boolean default false)
returns table(id uuid, name text, avatar text, city text, country text, members int, km numeric, per numeric, mine boolean) language sql stable security definer set search_path = public as $$
  with g as (select x.id, x.name, x.avatar, x.city, x.country, (select count(*)::int from group_members m where m.group_id = x.id) as n from groups x
    where x.is_page and group_is_page(x.id) and (ctry is null or x.country = ctry) and (cty is null or lower(x.city) = lower(cty))),
  s as (select g.*, group_km(g.id, now() - make_interval(days => least(greatest(group_board.days, 1), 366))) as s from g where g.n >= 3)
  select s.id, s.name, s.avatar, s.city, s.country, s.n, s.s, round(s.s / s.n, 1), in_group(s.id, auth.uid()) from s where s.s > 0
  order by case when by_total then s.s else s.s / s.n end desc, s.name limit 50;
$$;
create or replace function public.set_place(city text, country text) returns void language plpgsql security definer set search_path = public as $$
begin
  if set_place.country is not null and not is_adult(auth.uid()) then raise exception 'adults_only'; end if;
  update profiles p set city = nullif(left(trim(set_place.city), 60), ''), country = case when set_place.country ~ '^[A-Z]{2}$' then set_place.country end where p.id = auth.uid();
end $$;
-- ranking of cities and countries: sums only, and only places with at least three people
create or replace function public.place_board(scope text default 'city', days int default 7, ctry text default null)
returns table(place text, country text, people int, km numeric, per numeric, mine boolean) language sql stable security definer set search_path = public as $$
  with p as (select x.id, case when scope = 'city' then lower(x.city) else x.country end as k, x.city, x.country from profiles x where x.country is not null and (scope <> 'city' or x.city is not null) and (ctry is null or x.country = ctry) and is_adult(x.id)),
  s as (select p.k, p.country, min(p.city) as city, count(distinct p.id)::int as n, coalesce(sum(a.km), 0) as km, bool_or(p.id = auth.uid()) as me from p
    left join activities a on a.user_id = p.id and not a.estimated and a.started_at > now() - make_interval(days => least(greatest(place_board.days, 1), 31)) group by p.k, p.country)
  select case when scope = 'city' then s.city else s.country end, s.country, s.n, round(s.km, 1), round(s.km / s.n, 1), s.me from s where s.n >= 3 and s.km > 0 order by s.km / s.n desc limit 50;
$$;
-- inside the group: who walked how much (members only; who hides from rankings is shown only to themselves)
create or replace function public.group_rank(gid uuid, days int default 7) returns table(user_id uuid, name text, km numeric, me boolean) language sql stable security definer set search_path = public as $$
  select m.user_id, coalesce(p.display_name, 'Friend'), coalesce(round(sum(a.km), 1), 0), m.user_id = auth.uid() from group_members m left join profiles p on p.id = m.user_id
    left join activities a on a.user_id = m.user_id and not a.estimated and a.started_at > now() - make_interval(days => least(greatest(group_rank.days, 1), 31))
  where m.group_id = gid and in_group(gid, auth.uid()) and not blocked_between(m.user_id, auth.uid()) and (coalesce(p.show_on_board, false) or m.user_id = auth.uid()) group by m.user_id, p.display_name order by 3 desc limit 100;
$$;
-- group against group: one asks, an admin of the other says yes, then it starts; the result is km for each member
create or replace function public.duel_new(mine uuid, other uuid, title text, kind text, days int) returns uuid language plpgsql security definer set search_path = public as $$
declare nid uuid; r record;
begin
  if coalesce(group_role(duel_new.mine, auth.uid()), '') not in ('owner', 'admin') then raise exception 'not_admin'; end if;
  if duel_new.mine = duel_new.other then raise exception 'same_group'; end if;
  if not group_is_page(duel_new.mine) or not group_is_page(duel_new.other) then raise exception 'not_public'; end if;
  if (select count(*) from group_duels d where d.a = duel_new.mine and d.created_at > now() - interval '1 day') >= 5 then raise exception 'too_many_tries'; end if;
  if exists (select 1 from group_duels d where ((d.a = duel_new.mine and d.b = duel_new.other) or (d.b = duel_new.mine and d.a = duel_new.other)) and (d.status = 'asked' or (d.status = 'on' and d.ends_at > now()))) then raise exception 'already'; end if;
  insert into group_duels(a, b, title, kind, days, created_by) values (duel_new.mine, duel_new.other, nullif(left(trim(duel_new.title), 60), ''), duel_new.kind, least(31, greatest(1, duel_new.days)), auth.uid()) returning id into nid;
  for r in select user_id from group_members where group_id = duel_new.other and role in ('owner', 'admin') and not blocked_between(user_id, auth.uid()) loop perform notify(r.user_id, 'challenge', auth.uid(), nid); end loop;
  return nid;
end $$;
create or replace function public.duel_answer(id uuid, yes boolean) returns void language plpgsql security definer set search_path = public as $$
declare d group_duels;
begin
  select * into d from group_duels x where x.id = duel_answer.id for update;
  if d.id is null or d.status <> 'asked' or coalesce(group_role(d.b, auth.uid()), '') not in ('owner', 'admin') then raise exception 'not_found'; end if;
  if not yes then update group_duels x set status = 'no' where x.id = d.id; return; end if;
  update group_duels x set status = 'on', starts_at = now(), ends_at = now() + make_interval(days => d.days),
    na = (select count(*) from group_members where group_id = d.a), nb = (select count(*) from group_members where group_id = d.b) where x.id = d.id;
end $$;
create or replace function public.duel_cancel(id uuid) returns void language sql security definer set search_path = public as $$
  delete from group_duels d where d.id = duel_cancel.id and d.status = 'asked' and group_role(d.a, auth.uid()) in ('owner', 'admin');
$$;
create or replace function public.duels(gid uuid default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', d.id, 'title', d.title, 'kind', d.kind, 'days', d.days, 'status', d.status, 'starts_at', d.starts_at, 'ends_at', d.ends_at, 'over', d.ends_at < now(),
    'a', jsonb_build_object('id', ga.id, 'name', ga.name, 'avatar', ga.avatar, 'n', greatest(coalesce(d.na, 1), ma.n), 'km', sa.km, 'per', round(sa.km / greatest(coalesce(d.na, 1), ma.n, 1), 2), 'mine', in_group(ga.id, auth.uid())),
    'b', jsonb_build_object('id', gb.id, 'name', gb.name, 'avatar', gb.avatar, 'n', greatest(coalesce(d.nb, 1), mb.n), 'km', sb.km, 'per', round(sb.km / greatest(coalesce(d.nb, 1), mb.n, 1), 2), 'mine', in_group(gb.id, auth.uid())),
    'can_answer', d.status = 'asked' and coalesce(group_role(d.b, auth.uid()), '') in ('owner', 'admin'), 'can_cancel', d.status = 'asked' and coalesce(group_role(d.a, auth.uid()), '') in ('owner', 'admin'))
  from group_duels d join groups ga on ga.id = d.a join groups gb on gb.id = d.b
    cross join lateral (select count(*)::int as n from group_members where group_id = d.a) ma cross join lateral (select count(*)::int as n from group_members where group_id = d.b) mb
    cross join lateral (select case when d.status = 'on' then group_km(d.a, d.starts_at, d.ends_at, d.kind) else 0 end as km) sa cross join lateral (select case when d.status = 'on' then group_km(d.b, d.starts_at, d.ends_at, d.kind) else 0 end as km) sb
  where d.status <> 'no' and (d.status = 'on' or d.created_at > now() - interval '14 days') and coalesce(d.ends_at, now()) > now() - interval '30 days'
    and (case when duels.gid is null then in_group(d.a, auth.uid()) or in_group(d.b, auth.uid())
      else (d.a = duels.gid or d.b = duels.gid) and (in_group(duels.gid, auth.uid()) or (d.status = 'on' and group_is_page(duels.gid))) end)
  order by (d.status = 'asked') desc, d.ends_at desc nulls first limit 30;
$$;
grant execute on function public.group_page_save(uuid, boolean, text, text, text, text), public.group_page(uuid), public.group_page_posts(uuid, timestamptz), public.group_follow(uuid, boolean), public.group_find(text), public.group_board(int, text, text, boolean),
  public.set_place(text, text), public.place_board(text, int, text), public.group_rank(uuid, int), public.duel_new(uuid, uuid, text, text, int), public.duel_answer(uuid, boolean), public.duel_cancel(uuid), public.duels(uuid) to authenticated;
-- the feed: also the pages of groups I belong to or follow
create or replace function public.feed2(grp uuid default null, before timestamptz default null) returns setof jsonb language sql stable security definer set search_path = public as $$
  with ppl as (select auth.uid() as id union select user_b from friendships where user_a = auth.uid() union select user_a from friendships where user_b = auth.uid() union select followed from follows where follower = auth.uid()),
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

-- =====================================================================
-- 1.0.33: found by the simulated weeks of tests/db_sim.py
--  * an ended group challenge keeps its result, whoever joins, leaves or uploads afterwards
--  * no activities from the future, no kilometres without time
--  * the ranking of places needs three people who really walked (otherwise the sum says what one of them did)
--  * pages to follow: a list of public pages
-- =====================================================================
create or replace function public.activities_guard() returns trigger language plpgsql as $$
declare kmh numeric;
begin
  if new.started_at > now() + interval '10 minutes' then new.started_at := now(); end if;   -- the clock of that phone is wrong
  if new.seconds < 1 and new.km > 0.05 then raise exception 'speed_not_plausible'; end if;
  if new.seconds > 0 then
    kmh := new.km / (new.seconds / 3600.0);
    if (new.kind = 'walk' and kmh > 12) or (new.kind = 'run' and kmh > 25) or (new.kind = 'hike' and kmh > 10)
       or (new.kind = 'bike' and kmh > 45) or (new.kind = 'mtb' and kmh > 40) or (new.kind = 'wheel' and kmh > 20) then
      raise exception 'speed_not_plausible';
    end if;
  end if;
  new.co2_kg := round(new.km * 0.17, 3);
  return new;
end $$;
drop trigger if exists activities_guard on public.activities;
create trigger activities_guard before insert or update of km, seconds, kind, started_at on public.activities for each row execute function public.activities_guard();

alter table public.group_duels add column if not exists fin jsonb;   -- the result, written once: {an, akm, bn, bkm}
create or replace function public.duel_now(d group_duels) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(d.fin, jsonb_build_object(
    'an', greatest(coalesce(d.na, 1), (select count(*) from group_members where group_id = d.a), 1), 'akm', case when d.status = 'on' then group_km(d.a, d.starts_at, d.ends_at, d.kind) else 0 end,
    'bn', greatest(coalesce(d.nb, 1), (select count(*) from group_members where group_id = d.b), 1), 'bkm', case when d.status = 'on' then group_km(d.b, d.starts_at, d.ends_at, d.kind) else 0 end));
$$;
-- phones without internet get a day to send what they recorded before the end; then the result is written down
create or replace function public.duels_close() returns void language sql security definer set search_path = public as $$
  update group_duels d set fin = duel_now(d) where d.status = 'on' and d.fin is null and d.ends_at < now() - interval '1 day';
$$;
-- somebody comes or goes: everything that has already ended is written down first
create or replace function public.duel_keep() returns trigger language plpgsql security definer set search_path = public as $$
declare g uuid := case when tg_op = 'DELETE' then old.group_id else new.group_id end;
begin
  update group_duels d set fin = duel_now(d) where (d.a = g or d.b = g) and d.status = 'on' and d.fin is null and d.ends_at < now();
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists duel_keep on public.group_members;
create trigger duel_keep before insert or delete on public.group_members for each row execute function public.duel_keep();
drop function if exists public.duels(uuid);
create function public.duels(gid uuid default null) returns setof jsonb language plpgsql security definer set search_path = public as $$
begin
  perform duels_close();
  return query select jsonb_build_object('id', d.id, 'title', d.title, 'kind', d.kind, 'days', d.days, 'status', d.status, 'starts_at', d.starts_at, 'ends_at', d.ends_at, 'over', coalesce(d.ends_at < now(), false), 'final', d.fin is not null,
    'a', jsonb_build_object('id', ga.id, 'name', ga.name, 'avatar', ga.avatar, 'n', (r.j->>'an')::int, 'km', (r.j->>'akm')::numeric, 'per', round((r.j->>'akm')::numeric / (r.j->>'an')::numeric, 2), 'mine', in_group(ga.id, auth.uid())),
    'b', jsonb_build_object('id', gb.id, 'name', gb.name, 'avatar', gb.avatar, 'n', (r.j->>'bn')::int, 'km', (r.j->>'bkm')::numeric, 'per', round((r.j->>'bkm')::numeric / (r.j->>'bn')::numeric, 2), 'mine', in_group(gb.id, auth.uid())),
    'can_answer', d.status = 'asked' and coalesce(group_role(d.b, auth.uid()), '') in ('owner', 'admin'), 'can_cancel', d.status = 'asked' and coalesce(group_role(d.a, auth.uid()), '') in ('owner', 'admin'))
  from group_duels d join groups ga on ga.id = d.a join groups gb on gb.id = d.b cross join lateral (select duel_now(d) as j) r
  where d.status <> 'no' and (d.status = 'on' or d.created_at > now() - interval '14 days') and coalesce(d.ends_at, now()) > now() - interval '30 days'
    and (case when duels.gid is null then in_group(d.a, auth.uid()) or in_group(d.b, auth.uid())
      else (d.a = duels.gid or d.b = duels.gid) and (in_group(duels.gid, auth.uid()) or (d.status = 'on' and group_is_page(duels.gid))) end)
  order by (d.status = 'asked') desc, d.ends_at desc nulls first, d.id limit 30;
end $$;
create or replace function public.place_board(scope text default 'city', days int default 7, ctry text default null)
returns table(place text, country text, people int, km numeric, per numeric, mine boolean) language sql stable security definer set search_path = public as $$
  with p as (select x.id, case when scope = 'city' then lower(x.city) else x.country end as k, x.city, x.country from profiles x where x.country is not null and (scope <> 'city' or x.city is not null) and (ctry is null or x.country = ctry) and is_adult(x.id)),
  s as (select p.k, p.country, min(p.city) as city, count(distinct p.id)::int as n, count(distinct a.user_id) as w, coalesce(sum(a.km), 0) as km, bool_or(p.id = auth.uid()) as me from p
    left join activities a on a.user_id = p.id and not a.estimated and a.started_at > now() - make_interval(days => least(greatest(place_board.days, 1), 366)) group by p.k, p.country)
  select case when scope = 'city' then s.city else s.country end, s.country, s.n, round(s.km, 1), round(s.km / s.n, 1), s.me from s where s.w >= 3 and s.km > 0 order by s.km / s.n desc, 1 limit 50;
$$;
-- people I blocked, or who blocked me, are not in my ranking
drop function if exists public.board(int, text);
create or replace function public.board(days int default 7, kind text default null)
returns table(name text, km numeric, pts numeric, is_me boolean)
language sql security definer set search_path = public stable as $$
  select coalesce(p.display_name, 'Runner'), round(sum(a.km), 1), round(sum(a.km * kind_points(a.kind))), a.user_id = auth.uid()
  from activities a join profiles p on p.id = a.user_id
  where a.started_at > now() - make_interval(days => least(greatest(days, 1), 31)) and not a.estimated and (board.kind is null or a.kind = board.kind)
    and (a.user_id = auth.uid() or (p.show_on_board and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = a.user_id) or (b.blocked = auth.uid() and b.blocker = a.user_id))))
  group by a.user_id, p.display_name
  order by case when board.kind is null then sum(a.km * kind_points(a.kind)) else sum(a.km) end desc, a.user_id
  limit 20;
$$;
-- ---------- one button: follow (owner, 2026-12-24: "a friend is a follower, two separate things confuse people") ----------
-- A public page is followed at once; a private one asks its owner. When both follow each other, or a request was accepted, the two are friends (table
-- friendships): only then posts for friends, numbers and direct messages open. Friends count as followers of each other.
create or replace function public.person_rel(me uuid, uid uuid) returns text language sql stable security definer set search_path = public as $$
  select case when are_friends(me, uid) then 'friend'
    when exists (select 1 from circle_requests r where r.status = 'pending' and r.kind = 'friend' and r.from_user = uid and r.to_user = me) then 'received'
    when exists (select 1 from circle_requests r where r.status = 'pending' and r.kind = 'friend' and r.from_user = me and r.to_user = uid) then 'sent'
    when page_public(uid) and exists (select 1 from follows f where f.follower = me and f.followed = uid) then 'follow' else 'none' end;
$$;
create or replace function public.followers_of(uid uuid) returns table(id uuid, at timestamptz) language sql stable security definer set search_path = public as $$
  select x.id, max(x.at) from (select f.follower as id, f.created_at as at from follows f where f.followed = uid
    union all select case when d.user_a = uid then d.user_b else d.user_a end, d.created_at from friendships d where uid in (d.user_a, d.user_b)) x group by x.id;
$$;
create or replace function public.followed_by(uid uuid) returns table(id uuid, at timestamptz) language sql stable security definer set search_path = public as $$
  select x.id, max(x.at) from (select f.followed as id, f.created_at as at from follows f where f.follower = uid
    union all select case when d.user_a = uid then d.user_b else d.user_a end, d.created_at from friendships d where uid in (d.user_a, d.user_b)) x group by x.id;
$$;
create or replace function public.person_follow(uid uuid, on_ boolean) returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); rel text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if person_follow.uid = me then raise exception 'own_code'; end if;
  if not person_follow.on_ then
    delete from follows where follower = me and followed = person_follow.uid; perform unfriend(person_follow.uid);
    delete from circle_requests r where r.from_user = me and r.to_user = person_follow.uid and r.kind = 'friend' and r.status = 'pending'; return 'none';
  end if;
  if not exists (select 1 from profiles where id = person_follow.uid) or blocked_between(me, person_follow.uid) then raise exception 'not_found'; end if;
  rel := person_rel(me, person_follow.uid); if rel in ('friend', 'follow', 'sent') then return rel; end if;
  if rel = 'none' and page_public(person_follow.uid) and is_adult(me) then
    perform follow_set(person_follow.uid, true);
    if page_public(me) and exists (select 1 from follows f where f.follower = person_follow.uid and f.followed = me) then
      insert into friendships(user_a, user_b) values (least(me, person_follow.uid), greatest(me, person_follow.uid)) on conflict do nothing; end if;
  else perform send_request(person_follow.uid, 'friend'); end if;   -- their own request is waiting: this accepts it
  return person_rel(me, person_follow.uid);
end $$;
create or replace function public.my_follow_list(which text) returns table(user_id uuid, name text, handle text) language sql stable security definer set search_path = public as $$
  select p.id, coalesce(p.display_name, 'Friend'), p.handle from (select u.id, max(u.at) as at from (select * from followers_of(auth.uid()) where which in ('followers', 'friends') union all select * from followed_by(auth.uid()) where which <> 'followers') u group by u.id) l
    join profiles p on p.id = l.id order by l.at desc limit 300;
$$;
create or replace function public.follower_remove(uid uuid) returns void language sql security definer set search_path = public as $$
  delete from follows where follower = follower_remove.uid and followed = auth.uid(); select unfriend(follower_remove.uid);
$$;
create or replace function public.page_view(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); pr profiles; pg pages; pub boolean; ok boolean;
begin
  select * into pr from profiles where id = page_view.uid;
  if pr.id is null or blocked_between(me, pr.id) then return null; end if;
  select * into pg from pages where user_id = pr.id;
  pub := page_public(pr.id); ok := pr.id = me or pub or linked(me, pr.id);
  return jsonb_build_object('user_id', pr.id, 'name', coalesce(pr.display_name, 'Friend'), 'handle', pr.handle, 'public', pub, 'mine', pr.id = me,
    'bio', case when ok then pg.bio end,
    'avatar', case when pr.id = me or pub or (ok and pr.avatar_vis = 'friends') then pr.avatar end,
    'photos', case when pr.id = me or pub or (ok and pr.avatar_vis = 'friends') then to_jsonb(coalesce(pg.photos, '{}')) else '[]'::jsonb end,
    'followers', case when ok then (select count(*) from followers_of(pr.id)) end, 'following', case when ok then (select count(*) from followed_by(pr.id)) end,
    'friends', case when ok then (select count(*) from (select f.id from followers_of(pr.id) f union select g.id from followed_by(pr.id) g) z) end, 'i_follow', person_rel(me, pr.id) in ('friend', 'follow'), 'rel', case when pr.id <> me then person_rel(me, pr.id) end, 'can_follow', pub and pr.id <> me and is_adult(me),
    'posts', (select count(*) from posts p where p.author = pr.id and can_see_post(p, me)),
    'km', (select coalesce(round(sum(p.km), 1), 0) from posts p where p.author = pr.id and can_see_post(p, me)),
    'co2', (select coalesce(round(sum(p.co2_kg), 1), 0) from posts p where p.author = pr.id and can_see_post(p, me)),
    'adult', case when pr.id = me then is_adult(me) end, 'moderator', case when pr.id = me then is_moderator(me) end,
    'suspended_until', case when pr.id = me then (select until from suspensions where user_id = me and until > now()) end);
end $$;
create or replace function public.search_people(q text)
returns table(user_id uuid, name text, handle text, relation text)
language plpgsql security definer set search_path = public stable as $$
declare v text := lower(trim(both '@ ' from coalesce(q, ''))); me_minor boolean := is_minor(auth.uid());
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if length(v) < 2 then return; end if;
  return query
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    person_rel(auth.uid(), p.id)
  from profiles p
  where p.id <> auth.uid() and (p.searchable or page_public(p.id)) and not blocked_between(auth.uid(), p.id)
    and (p.handle = v
      or (not me_minor and not is_minor(p.id) and length(v) >= 3 and (p.handle like replace(v, '_', '\_') || '%' or lower(p.display_name) like '%' || v || '%')))
  order by (p.handle = v) desc, p.display_name
  limit 20;
end $$;
-- ---------- a friend sees my page, a Guardian also sees my activities (owner, 2026-12-24) ----------
-- Until 1.0.32 every friend saw kilometres, days and activities. The race of the week: people joined through a Guardian, and friends who chose to be in the ranking.
create or replace function public.profile_view(uid uuid)
returns table(user_id uuid, name text, handle text, avatar text, phone text, friend boolean, guards_me boolean, i_guard boolean, linked boolean,
              week_km numeric, total_km numeric, total_pts numeric, total_co2 numeric, activities bigint, active_days_30 bigint, since timestamptz)
language sql security definer set search_path = public stable as $$
  with p as (select * from profiles where id = profile_view.uid),
       l as (select (select linked(auth.uid(), profile_view.uid)) as ok, are_friends(auth.uid(), profile_view.uid) as fr, not blocked_between(auth.uid(), profile_view.uid) as nb, (is_guardian_of(auth.uid(), profile_view.uid) or auth.uid() = profile_view.uid) as gu)
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    case when l.ok and p.avatar_vis = 'friends' then p.avatar end,
    case when l.fr and p.phone_vis = 'friends' then p.phone end,
    l.fr,
    exists (select 1 from circle_links c where c.supporter = profile_view.uid and c.member = auth.uid()),
    exists (select 1 from circle_links c where c.supporter = auth.uid() and c.member = profile_view.uid),
    l.ok,
    case when l.gu and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id and a.started_at > now() - interval '7 days') end,
    case when l.gu and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id) end,
    case when l.gu and p.stats_vis = 'friends' then (select coalesce(round(sum(km * kind_points(kind))), 0) from activities a where a.user_id = p.id and not a.estimated) end,
    case when l.gu and p.stats_vis = 'friends' then (select coalesce(round(sum(co2_kg), 1), 0) from activities a where a.user_id = p.id) end,
    case when l.gu and p.stats_vis = 'friends' then (select count(*) from activities a where a.user_id = p.id) end,
    case when l.gu and p.stats_vis = 'friends' then (select count(distinct a.started_at::date) from activities a where a.user_id = p.id and a.started_at > now() - interval '30 days') end,
    case when l.gu and p.stats_vis = 'friends' then (select min(a.started_at) from activities a where a.user_id = p.id) end
  from p, l where l.nb;
$$;

create or replace function public.friend_activities(uid uuid, days int default 60)
returns table(id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, started_at timestamptz)
language sql security definer set search_path = public stable as $$
  select a.id, a.kind, a.km, a.seconds, a.co2_kg, a.estimated, a.started_at
  from activities a join profiles p on p.id = a.user_id
  where a.user_id = friend_activities.uid
    and (friend_activities.uid = auth.uid() or (is_guardian_of(auth.uid(), friend_activities.uid) and not blocked_between(auth.uid(), friend_activities.uid)
         and p.stats_vis = 'friends' and coalesce(p.share_km, true)))
    and a.started_at > now() - make_interval(days => least(greatest(coalesce(friend_activities.days, 60), 1), 120))
  order by a.started_at desc limit 300;
$$;

create or replace function public.circle_week()
returns table (user_id uuid, name text, steps bigint, is_me boolean)
language sql security definer set search_path = public as $$
  with people as (
    select auth.uid() as uid
    union select member from circle_links where supporter = auth.uid()
    union select supporter from circle_links where member = auth.uid()
    union select case when user_a = auth.uid() then user_b else user_a end from friendships where auth.uid() in (user_a, user_b)
  )
  select p.uid, coalesce(pr.display_name, '?'),
         coalesce((select sum(s.steps) from daily_steps s where s.user_id = p.uid and s.day >= date_trunc('week', current_date)::date), 0),
         p.uid = auth.uid()
  from people p left join profiles pr on pr.id = p.uid
  where p.uid = auth.uid() or (coalesce(pr.share_km, true) and (pr.show_on_board or exists (select 1 from circle_links c where (c.supporter = auth.uid() and c.member = p.uid) or (c.member = auth.uid() and c.supporter = p.uid))))
  order by 3 desc limit 50;
$$;


-- ---------- the garden over time, for a Guardian (owner, 2026-12-24) ----------
-- The last 7 days against the 7 before, the last 30 against the 30 before; today is left out, it is not over. Kilometres and days come from recorded activities,
-- which a Guardian could already see. Steps and the personal goal are counted in only after the person said yes (profiles.guard_full, off for everybody at first).
-- Rest days are never sent anywhere, so nobody learns why a day was quiet.
alter table public.profiles add column if not exists guard_full boolean not null default false;
create or replace function public.set_guard_full(on_ boolean) returns void language sql security definer set search_path = public as $$ update profiles set guard_full = coalesce(set_guard_full.on_, false) where id = auth.uid(); $$;
create or replace function public.guard_garden(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); p profiles; first date; today date := current_date; res jsonb;
begin
  select * into p from profiles where id = guard_garden.uid;
  if me is null or p.id is null or not is_guardian_of(me, p.id) or blocked_between(me, p.id) then raise exception 'not_guardian'; end if;
  if p.stats_vis <> 'friends' or not coalesce(p.share_km, true) then return jsonb_build_object('ok', false); end if;
  select min(x.d) into first from (select min(a.started_at)::date as d from activities a where a.user_id = p.id union all select min(s.day) from daily_steps s where s.user_id = p.id and p.guard_full) x;
  with d as (select i, today - i as day from generate_series(1, 60) i where first is not null and today - i >= first),
  v as (select d.i, d.day, coalesce(a.km, 0) as km, case when p.guard_full then s.steps end as steps, (coalesce(a.km, 0) > 0 or (p.guard_full and coalesce(s.steps, 0) >= 1000)) as act
    from d left join (select a.started_at::date as day, sum(a.km) as km from activities a where a.user_id = p.id and a.started_at > now() - interval '62 days' group by 1) a on a.day = d.day
    left join daily_steps s on s.user_id = p.id and s.day = d.day),
  w as (select * from (values ('week', 'now', 1, 7), ('week', 'before', 8, 14), ('month', 'now', 1, 30), ('month', 'before', 31, 60)) x(span, part, a, b)),
  g as (select w.span, w.part, jsonb_build_object('days', count(v.i), 'full', count(v.i) = w.b - w.a + 1, 'active', count(*) filter (where v.act), 'quiet', count(*) filter (where not v.act), 'km', coalesce(round(sum(v.km), 1), 0),
      'run', coalesce((select max(n) from (select count(*) as n from (select z.day, z.i + row_number() over (order by z.day) as k from v z where z.act and z.i between w.a and w.b) q group by q.k) r), 0),
      'goal', case when p.guard_full and p.goal_steps > 0 then round(avg(least(v.steps::numeric / p.goal_steps, 1)) * 100) end, 'hit', case when p.guard_full and p.goal_steps > 0 then count(*) filter (where v.steps >= p.goal_steps) end) as j
    from w left join v on v.i between w.a and w.b group by w.span, w.part, w.a, w.b)
  select jsonb_build_object('ok', true, 'full', p.guard_full, 'week', (select jsonb_object_agg(g.part, g.j) from g where g.span = 'week'), 'month', (select jsonb_object_agg(g.part, g.j) from g where g.span = 'month'),
    'gap', case when coalesce(p.share_last, true) then coalesce((select min(v.i) from v where v.act), case when first is null then null else 60 end) - 1 end,
    'today', case when coalesce(p.share_last, true) then exists (select 1 from activities a where a.user_id = p.id and a.started_at::date = today) end) into res;
  return res;
end $$;
grant execute on function public.set_guard_full(boolean), public.guard_garden(uuid) to authenticated;

-- public pages to follow, of people and of groups; without a word: groups of my city first, then those with the most followers. Adults only, like following itself. The city of a person is never shown.
create or replace function public.pages_find(q text default '') returns table(sort text, id uuid, name text, handle text, avatar text, city text, followers bigint, i_follow boolean)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id, (select lower(p.city) from profiles p where p.id = auth.uid()) as city, lower(trim(both '@ ' from coalesce(pages_find.q, ''))) as v),
  pt as (select replace(replace(replace(me.v, '\', '\\'), '%', '\%'), '_', '\_') as v from me),
  L as (
    select 'person'::text as sort, p.id, coalesce(p.display_name, 'Friend') as name, p.handle, p.avatar, null::text as city, (select count(*) from followers_of(p.id)) as fl, person_rel(me.id, p.id) in ('friend', 'follow') as mine
      from pages g join profiles p on p.id = g.user_id, me, pt where g.is_public and p.id <> me.id and page_public(p.id) and not blocked_between(me.id, p.id) and (me.v = '' or p.display_name ilike '%' || pt.v || '%' or p.handle like pt.v || '%')
    union all
    select 'group', g.id, g.name, null, g.avatar, g.city, (select count(*) from group_follows f where f.group_id = g.id), exists (select 1 from group_follows f where f.user_id = me.id and f.group_id = g.id)
      from groups g, me, pt where g.is_page and group_is_page(g.id) and not in_group(g.id, me.id) and (me.v = '' or g.name ilike '%' || pt.v || '%' or lower(g.city) = me.v))
  select L.sort, L.id, L.name, L.handle, L.avatar, L.city, L.fl, L.mine from L, me where me.id is not null and is_adult(me.id) order by L.mine, (me.city is not null and lower(L.city) = me.city) desc, L.fl desc, L.name limit 30;
$$;
grant execute on function public.duels(uuid), public.pages_find(text), public.person_follow(uuid, boolean) to authenticated;

-- =====================================================================
-- 1.0.34: virtual coffee (docs/virtual-coffee.md)
--  * 50 points of measured activities = 1 cup (5 km on foot, 12.5 km by bike); no daily limit, what is left over stays in the next cup
--  * welcome: 1 cup, once per account, after an e-mail is saved
--  * invitation: 3 cups for the inviter when the new person moves 5 km on foot in one day or 15 km in the first 7 days (bike: same points)
--  * a cup is a thank-you inside the app: no money, no cafe takes part yet. Only these functions write; the phone alone cannot.
-- =====================================================================
create or replace function public.coffee_start() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-24 00:00+01' $$;
create table if not exists public.coffee_moves (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  n int not null check (n <> 0),
  why text not null check (why in ('welcome', 'invite', 'used')),
  ref uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists coffee_welcome_once on public.coffee_moves(user_id) where why = 'welcome';
create unique index if not exists coffee_invite_once on public.coffee_moves(ref) where why = 'invite';
create index if not exists coffee_moves_user on public.coffee_moves(user_id);
create table if not exists public.coffee_invites (
  new_user uuid primary key references auth.users(id) on delete cascade,
  inviter uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists coffee_invites_by on public.coffee_invites(inviter);
create table if not exists public.coffee_codes (
  hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  until timestamptz not null
);
create index if not exists coffee_codes_user on public.coffee_codes(user_id);
do $$ declare t text; begin
  foreach t in array array['coffee_moves', 'coffee_invites', 'coffee_codes'] loop
    execute 'alter table public.' || t || ' enable row level security'; execute 'revoke all on public.' || t || ' from anon, authenticated';
  end loop;
end $$;
-- when an account began: "new" for the invitation. Everybody who is here before 1.0.34 is not new.
alter table public.profiles add column if not exists born timestamptz;
update public.profiles set born = coalesce(updated_at, now()) - interval '1 year' where born is null;
alter table public.profiles alter column born set default now();
create or replace function public.profiles_born() returns trigger language plpgsql as $$
begin if tg_op = 'INSERT' then new.born := now(); else new.born := old.born; end if; return new; end $$;
drop trigger if exists profiles_born on public.profiles;
create trigger profiles_born before insert or update of born on public.profiles for each row execute function public.profiles_born();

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
-- did the new person really move? best day and first week, in points
create or replace function public.coffee_way(u uuid, since timestamptz) returns table(day numeric, week numeric) language sql stable security definer set search_path = public as $$
  with a as (select (x.started_at at time zone 'Europe/Rome')::date as d, x.started_at, x.km * kind_points(x.kind) as p from activities x where x.user_id = u and not x.estimated and x.started_at >= since)
  select coalesce((select max(s) from (select sum(p) as s from a group by d) q), 0), coalesce((select sum(p) from a where started_at < since + interval '7 days'), 0);
$$;
create or replace function public.coffee_check() returns trigger language plpgsql security definer set search_path = public as $$
declare i coffee_invites; w record;
begin
  select * into i from coffee_invites where new_user = new.user_id and done_at is null for update;
  if i.new_user is null then return null; end if;
  select * into w from coffee_way(i.new_user, i.started_at);
  if w.day >= 50 or w.week >= 150 then
    update coffee_invites set done_at = now() where new_user = i.new_user;
    insert into coffee_moves(user_id, n, why, ref) values (i.inviter, 3, 'invite', i.new_user) on conflict do nothing;
    perform notify(i.inviter, 'coffee', i.new_user, null);
  end if;
  return null;
end $$;
drop trigger if exists coffee_check on public.activities;
create trigger coffee_check after insert or update of km, kind, estimated on public.activities for each row execute function public.coffee_check();

-- the person whose code was used: friend, first Guardian and, if I am new, the inviter for the three cups
create or replace function public.accept_inviter(code text) returns text language plpgsql security definer set search_path = public as $$
declare t profiles; v text := trim(both '@ ' from coalesce(code, '')); n int; b timestamptz;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from join_attempts where user_id = auth.uid() and at < now() - interval '1 day';
  select count(*) into n from join_attempts where user_id = auth.uid() and at > now() - interval '1 hour';
  if n >= 10 then raise exception 'too_many_tries'; end if;
  insert into join_attempts(user_id) values (auth.uid());
  select * into t from profiles where invite_code = upper(regexp_replace(v, '\s', '', 'g')) or handle = lower(v) limit 1;
  if t.id is null then raise exception 'not_found'; end if;
  if t.id = auth.uid() then raise exception 'own_code'; end if;
  if blocked_between(t.id, auth.uid()) then raise exception 'not_found'; end if;
  if is_minor(auth.uid()) and not exists (select 1 from circle_links where member = auth.uid() and supporter = t.id)
     and (select count(*) from circle_links where member = auth.uid()) >= 3 then raise exception 'circle_full'; end if;
  insert into friendships(user_a, user_b) values (least(t.id, auth.uid()), greatest(t.id, auth.uid())) on conflict do nothing;
  insert into circle_links(supporter, member) values (t.id, auth.uid()) on conflict do nothing;
  select p.born into b from profiles p where p.id = auth.uid();
  if b > now() - interval '7 days' and not exists (select 1 from coffee_invites x where x.new_user = t.id and x.inviter = auth.uid()) then   -- two new people cannot invite each other
    insert into coffee_invites(new_user, inviter, started_at) values (auth.uid(), t.id, b) on conflict do nothing;
  end if;
  perform notify(t.id, 'accepted', auth.uid(), null);
  return coalesce(t.display_name, 'Friend');
end $$;

-- my cup: {cups, pts (0 to 50 in the cup that fills now), got, used, mail, welcome, invites: [{name, done, day, week}]}; the way of a new person only for the Guardian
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
      from (select f.display_name, i.done_at, i.started_at, w.day, w.week, exists (select 1 from circle_links c join profiles o on o.id = c.member where c.member = i.new_user and c.supporter = me and o.stats_vis = 'friends') as g
            from coffee_invites i join profiles f on f.id = i.new_user cross join lateral coffee_way(i.new_user, i.started_at) w
            where i.inviter = me and not blocked_between(me, i.new_user) order by i.started_at desc limit 20) q));
end $$;

-- one code for one cup, five minutes. Only its hash is kept; nothing about the person is in it. The scanning app for cafes comes later, so nothing takes a cup off yet.
create or replace function public.coffee_code() returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; e timestamptz := now() + interval '5 minutes';
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if coffee_cups(me) < 1 then raise exception 'no_cup'; end if;
  c := 'BREATH1:' || upper(replace(gen_random_uuid()::text, '-', ''));
  delete from coffee_codes where user_id = me or until < now();
  insert into coffee_codes(hash, user_id, until) values (encode(sha256(convert_to(c, 'utf8')), 'hex'), me, e);
  return jsonb_build_object('code', c, 'until', e);
end $$;
grant execute on function public.coffee_mine(), public.coffee_code() to authenticated;

-- 1.0.45: the key of a phone for handing in steps while the app is closed (functions further down)
create table if not exists public.bg_keys (user_id uuid not null references auth.users(id) on delete cascade, dev text not null check (length(dev) between 6 and 40), hash text not null unique, ways jsonb not null default '[]'::jsonb, seen timestamptz, primary key (user_id, dev));
alter table public.bg_keys enable row level security; revoke all on public.bg_keys from anon, authenticated;
create or replace function public.delete_my_data() returns void
language sql security definer set search_path = public as $$
  delete from bg_keys where user_id = auth.uid();
  delete from push_tokens where user_id = auth.uid();
  delete from notifications where user_id = auth.uid() or actor = auth.uid();
  delete from dm_messages where sender = auth.uid() or recipient = auth.uid();
  delete from challenge_members where user_id = auth.uid();
  delete from challenges where creator = auth.uid();
  delete from content_reports where reporter = auth.uid();
  delete from group_messages where author = auth.uid();
  delete from comments where author = auth.uid();
  delete from post_cheers where user_id = auth.uid();
  delete from posts where author = auth.uid();
  delete from group_invites where user_id = auth.uid() or invited_by = auth.uid();
  select public.group_leave(group_id) from group_members where user_id = auth.uid();
  update groups g set owner = (select m.user_id from group_members m where m.group_id = g.id order by (m.role = 'admin') desc, m.joined_at limit 1)
    where g.owner = auth.uid() and exists (select 1 from group_members m where m.group_id = g.id);
  delete from push_log where user_id = auth.uid();
  delete from join_attempts where user_id = auth.uid();
  delete from circle_requests where from_user = auth.uid() or to_user = auth.uid();
  delete from friendships where auth.uid() in (user_a, user_b);
  delete from blocks where blocker = auth.uid() or blocked = auth.uid();
  delete from redemptions where user_id = auth.uid();
  delete from coffee_moves where user_id = auth.uid();
  delete from coffee_invites where auth.uid() in (new_user, inviter);
  delete from coffee_codes where user_id = auth.uid();
  delete from live_devices where user_id = auth.uid();
  delete from group_follows where user_id = auth.uid();
  delete from track_parts where user_id = auth.uid();
  delete from daily_steps where user_id = auth.uid();
  delete from cheers where from_user = auth.uid() or to_user = auth.uid();
  delete from circle_links where supporter = auth.uid() or member = auth.uid();
  delete from activities where user_id = auth.uid();
  delete from reports where user_id = auth.uid();
  delete from profiles where id = auth.uid();
  select public.forget_login();
$$;

-- cheering: the same rule as before, asked only about myself
create or replace function public.may_cheer(other uuid) returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not blocked_between(auth.uid(), other) and linked(auth.uid(), other);
$$;
grant execute on function public.may_cheer(uuid) to authenticated;
alter policy "cheers: send to circle" on public.cheers with check (from_user = auth.uid() and may_cheer(to_user));

-- Privacy page: cloud data goes 12 months after the last sign of life (the app saves the profile whenever it is open). The same steps as "Delete all", one person after another.
create or replace function public.purge_inactive() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; old timestamptz := now() - interval '12 months';
begin
  delete from stat_weeks where seen < current_date - 365;
  for r in select p.id from profiles p where p.updated_at < old and not exists (select 1 from activities a where a.user_id = p.id and a.started_at > old)
             and not exists (select 1 from daily_steps d where d.user_id = p.id and d.day > old::date) and not exists (select 1 from dm_messages m where m.sender = p.id and m.created_at > old) limit 200 loop
    perform set_config('request.jwt.claim.sub', r.id::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', r.id)::text, true), set_config('request.uid', r.id::text, true);
    continue when auth.uid() is distinct from r.id;
    begin perform set_config('storage.allow_delete_query', 'true', true); delete from storage.objects where owner = r.id; exception when others then null; end;
    perform delete_my_data(); n := n + 1;
  end loop;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.uid', '', true);
  return n;
end $$;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('breath-inactive', '17 3 * * *', 'select public.purge_inactive()');
exception when others then raise notice 'pg_cron is not there: purge_inactive() has to be started by hand'; end $$;

-- ---------- 1.0.35: honest CO2. Only a way that somebody would have driven counts as saved; everything else is 0 until the person has answered ----------
alter table public.activities add column if not exists car boolean;   -- null = not asked yet, true = "I would have driven", false = by tram, bus or not at all
create or replace function public.activities_guard() returns trigger language plpgsql as $$
declare kmh numeric;
begin
  if new.started_at > now() + interval '10 minutes' then new.started_at := now(); end if;   -- the clock of that phone is wrong
  if new.seconds < 1 and new.km > 0.05 then raise exception 'speed_not_plausible'; end if;
  if new.seconds > 0 then
    kmh := new.km / (new.seconds / 3600.0);
    if (new.kind = 'walk' and kmh > 12) or (new.kind = 'run' and kmh > 25) or (new.kind = 'hike' and kmh > 10)
       or (new.kind = 'bike' and kmh > 45) or (new.kind = 'mtb' and kmh > 40) or (new.kind = 'wheel' and kmh > 20) then
      raise exception 'speed_not_plausible';
    end if;
  end if;
  new.co2_kg := case when new.car then round(new.km * 0.17, 3) else 0 end;
  return new;
end $$;
drop trigger if exists activities_guard on public.activities;
update public.activities set co2_kg = 0 where car is not true and co2_kg is distinct from 0;   -- while the trigger is away: an old row must not fail its speed check here
update public.posts set co2_kg = 0 where co2_kg > 0 and created_at < timestamptz '2026-12-26 00:00+01';
create trigger activities_guard before insert or update of km, seconds, kind, started_at, car, co2_kg on public.activities for each row execute function public.activities_guard();
create or replace function public.group_page(gid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare g groups; me uuid := auth.uid(); n int; r text; w numeric; m numeric; c numeric; pg boolean;
begin
  select * into g from groups where id = gid; if g.id is null then return null; end if;
  r := group_role(gid, me); pg := group_is_page(gid); if r is null and not pg then return null; end if;
  select count(*) into n from group_members where group_id = gid; w := group_km(gid, now() - interval '7 days'); m := group_km(gid, now() - interval '30 days');
  select coalesce(sum(a.co2_kg), 0) into c from group_members x join activities a on a.user_id = x.user_id and a.started_at >= greatest(now() - interval '30 days', x.joined_at) and not a.estimated where x.group_id = gid;
  return jsonb_build_object('id', g.id, 'name', g.name, 'about', g.about, 'avatar', g.avatar, 'city', g.city, 'country', g.country, 'page', pg, 'open', g.visibility = 'public', 'role', r, 'members', n,
    'followers', (select count(*) from group_follows f where f.group_id = gid), 'i_follow', exists (select 1 from group_follows f where f.group_id = gid and f.user_id = me), 'can_follow', pg and r is null and is_adult(me),
    'week_km', w, 'month_km', m, 'per', round(m / greatest(n, 1), 1), 'co2', round(c, 1), 'can_page', coalesce(r in ('owner', 'admin'), false) and is_adult(me));
end $$;

-- ---------- 1.0.35: who stays. Only with a yes, adults only. A row hangs on a random number made on the phone (sid); no account, name, place or route is written beside it ----------
create table if not exists public.stat_weeks (
  sid uuid not null, wk int not null check (wk between 0 and 52), start date not null,   -- start = Monday of the week of the yes; wk = weeks since then
  opened int not null default 0, days int not null default 0, trips int not null default 0, guard boolean not null default false, seen date not null default current_date, primary key (sid, wk));
alter table public.stat_weeks enable row level security;   -- no policy: only the three functions below reach it
revoke all on public.stat_weeks from anon, authenticated;
create or replace function public.stat_ping(sid uuid, start date, wk int, opened int, days int, trips int, guard boolean) returns void language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not is_adult(auth.uid()) then raise exception 'adults_only'; end if;
  if stat_ping.sid is null or stat_ping.wk not between 0 and 52 or extract(isodow from stat_ping.start) <> 1 or stat_ping.start + stat_ping.wk * 7 not between current_date - 15 and current_date + 1 then raise exception 'bad_week'; end if;
  insert into stat_weeks as s (sid, wk, start, opened, days, trips, guard) values (stat_ping.sid, stat_ping.wk, stat_ping.start, greatest(0, least(7, stat_ping.opened)), greatest(0, least(7, stat_ping.days)), greatest(0, least(99, stat_ping.trips)), coalesce(stat_ping.guard, false))
  on conflict (sid, wk) do update set opened = greatest(s.opened, excluded.opened), days = greatest(s.days, excluded.days), trips = excluded.trips, guard = s.guard or excluded.guard, seen = current_date;
end $$;
create or replace function public.stat_stop(sid uuid) returns void language sql security definer set search_path = public as $$ delete from stat_weeks s where s.sid = stat_stop.sid; $$;
-- For moderators: of the people who began at least k weeks ago, how many opened Breath in week k, had 3 active days, and how many ways replaced a car; with and without a Guardian in their first two weeks.
-- Groups of fewer than 5 people are left out. Only weeks that are over count.
create or replace function public.stat_report() returns table(guard boolean, wk int, people int, opened int, active int, trips numeric) language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  return query
  with p as (select s.sid, min(s.start) as start, bool_or(s.guard and s.wk <= 1) as g from stat_weeks s group by s.sid)
  select p.g, k.k, count(*)::int, count(*) filter (where s.opened > 0)::int, count(*) filter (where s.days >= 3)::int, round(coalesce(sum(s.trips), 0)::numeric / count(*), 1)
  from p cross join generate_series(0, 26) as k(k) left join stat_weeks s on s.sid = p.sid and s.wk = k.k
  where p.start + (k.k + 1) * 7 <= current_date group by p.g, k.k having count(*) >= 5 order by k.k, p.g;
end $$;
grant execute on function public.stat_ping(uuid, date, int, int, int, int, boolean), public.stat_stop(uuid), public.stat_report() to authenticated;

-- =====================================================================
-- 1.0.39: the promise of the week (owner, 2026-12-26: people should become Guardians and take their own Guardian seriously)
--  * somebody promises ONE of their Guardians something for seven days: days on the move, kilometres, or ways instead of the car
--  * the Guardian sees this one number and hears about the end of the week; giving the promise is the yes to that
--  * the server counts recorded activities itself; the phone cannot say "kept". Nothing is ever called a failure.
-- =====================================================================
create table if not exists public.promises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  guardian uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('days', 'km', 'car')),
  target int not null check (target between 1 and 100),
  from_day date not null default current_date,
  to_day date not null default current_date + 6,
  heard_at timestamptz,
  told boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists promises_user on public.promises(user_id, to_day desc);
create index if not exists promises_guardian on public.promises(guardian, to_day desc);
alter table public.promises enable row level security;
revoke all on public.promises from anon, authenticated;
create or replace function public.promise_done(who uuid, k text, a date, b date) returns numeric language sql stable security definer set search_path = public as $$
  select case promise_done.k when 'days' then count(distinct x.started_at::date) when 'km' then coalesce(round(sum(x.km), 1), 0) else count(*) filter (where x.car) end::numeric
  from activities x where x.user_id = promise_done.who and x.started_at >= promise_done.a and x.started_at < promise_done.b + 1;
$$;
create or replace function public.promises_close(who uuid default null) returns int language plpgsql security definer set search_path = public as $$
declare p record; n int := 0;
begin
  for p in update promises q set told = true where not q.told and q.to_day < current_date and (promises_close.who is null or promises_close.who in (q.user_id, q.guardian)) returning q.* loop
    if is_guardian_of(p.guardian, p.user_id) and not blocked_between(p.guardian, p.user_id) then
      insert into notifications(user_id, type, actor, ref) values (p.guardian, 'promise_end', p.user_id, p.id), (p.user_id, 'promise_mine', p.guardian, p.id);
    end if; n := n + 1;
  end loop; delete from promises q where q.to_day < current_date - 120; return n;
end $$;
create or replace function public.promise_give(guardian uuid, kind text, target int) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); pid uuid;
begin
  if me is null or not is_guardian_of(promise_give.guardian, me) or blocked_between(me, promise_give.guardian) then raise exception 'not_guardian'; end if;
  if promise_give.kind not in ('days', 'km', 'car') or promise_give.target is null or promise_give.target < 1 or promise_give.target > (case promise_give.kind when 'days' then 7 when 'km' then 100 else 14 end) then raise exception 'bad_promise'; end if;
  perform pg_advisory_xact_lock(hashtext('promise' || me::text));
  if exists (select 1 from promises p where p.user_id = me and p.to_day >= current_date) then raise exception 'promise_open'; end if;
  if (select count(*) from promises p where p.user_id = me and p.created_at > now() - interval '1 day') >= 5 then raise exception 'too_many_tries'; end if;
  insert into promises(user_id, guardian, kind, target) values (me, promise_give.guardian, promise_give.kind, promise_give.target) returning id into pid;
  insert into notifications(user_id, type, actor, ref) values (promise_give.guardian, 'promise', me, pid);
  return pid;
end $$;
-- taken back: only my own and only while the week runs. It simply goes away.
create or replace function public.promise_drop(pid uuid) returns void language plpgsql security definer set search_path = public as $$
begin delete from promises p where p.id = promise_drop.pid and p.user_id = auth.uid() and p.to_day >= current_date; if found then delete from notifications n where n.ref = promise_drop.pid and n.type = 'promise'; end if; end $$;
create or replace function public.promise_heard(pid uuid) returns void language plpgsql security definer set search_path = public as $$
declare u uuid; me uuid := auth.uid();
begin
  update promises p set heard_at = now() where p.id = promise_heard.pid and p.guardian = me and p.heard_at is null and is_guardian_of(me, p.user_id) returning p.user_id into u;
  if u is not null and not blocked_between(me, u) then insert into notifications(user_id, type, actor, ref) values (u, 'promise_ok', me, promise_heard.pid); end if;
end $$;
create or replace function public.promise_ask(who uuid) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not is_guardian_of(me, promise_ask.who) or blocked_between(me, promise_ask.who) then raise exception 'not_guardian'; end if;
  if exists (select 1 from promises p where p.user_id = promise_ask.who and p.to_day >= current_date) then raise exception 'promise_open'; end if;
  if exists (select 1 from notifications n where n.user_id = promise_ask.who and n.actor = me and n.type = 'promise_ask' and n.created_at > now() - interval '3 days') then raise exception 'too_many_tries'; end if;
  insert into notifications(user_id, type, actor) values (promise_ask.who, 'promise_ask', me);
end $$;
-- mine and those given to me, the last eight weeks
create or replace function public.my_promises() returns table(id uuid, mine boolean, other uuid, other_name text, kind text, target int, done numeric, from_day date, to_day date, running boolean, heard boolean, kept boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := auth.uid();
begin
  if me is null then return; end if; perform promises_close(me);
  return query select p.id, p.user_id = me, o.uid, coalesce(f.display_name, 'Friend'), p.kind, p.target, d.n, p.from_day, p.to_day, p.to_day >= current_date, p.heard_at is not null, d.n >= p.target
    from promises p cross join lateral (select case when p.user_id = me then p.guardian else p.user_id end as uid) o left join profiles f on f.id = o.uid
    cross join lateral (select promise_done(p.user_id, p.kind, p.from_day, p.to_day) as n) d
    where me in (p.user_id, p.guardian) and p.to_day > current_date - 56 and is_guardian_of(p.guardian, p.user_id) and not blocked_between(p.guardian, p.user_id) order by p.to_day desc, p.created_at desc limit 80;
end $$;
grant execute on function public.my_promises(), public.promise_give(uuid, text, int), public.promise_drop(uuid), public.promise_heard(uuid), public.promise_ask(uuid) to authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('breath-promises', '40 5 * * *', 'select public.promises_close()'); end if;
exception when others then raise notice 'pg_cron is not ready: promises close when somebody opens the page'; end $$;

-- =====================================================================
-- 1.0.40: the order of the photos and the route in a post that is already there (owner, 2026-12-26). Only the author, and only the same photos in another order.
-- =====================================================================
create or replace function public.post_arrange(id uuid, paths text[], ra int default 0) returns void language plpgsql security definer set search_path = public as $$
declare p posts; old text[];
begin
  select * into p from posts where posts.id = post_arrange.id and author = auth.uid() for update;
  if p.id is null then raise exception 'not_allowed'; end if;
  old := coalesce(p.photos, case when p.photo is null then '{}'::text[] else array[p.photo] end);
  if (select array_agg(x order by x) from unnest(paths) x) is distinct from (select array_agg(x order by x) from unnest(old) x) then raise exception 'bad_photo'; end if;
  update posts set photos = nullif(paths, '{}'), photo = paths[1], extra = coalesce(posts.extra, '{}'::jsonb) || jsonb_build_object('ra', greatest(0, least(coalesce(post_arrange.ra, 0), coalesce(array_length(paths, 1), 0)))), edited_at = now() where posts.id = p.id;
end $$;
grant execute on function public.post_arrange(uuid, text[], int) to authenticated;

-- =====================================================================
-- 1.0.42: friends from the contacts (owner, 2026-12-26)
--  * the phone sends SHA-256 fingerprints of the numbers, never the names; they are compared and not stored
--  * only adults who said yes ("people who have my number may find me") can be found, only by adults, never across a block
--  * a number belongs to one account; it is written by the person and not checked by SMS, so finding is only a suggestion: friendship still needs a yes
--  * 5000 numbers a day for each account, so nobody can try out numbers one after the other
-- =====================================================================
create table if not exists public.phone_finds (user_id uuid primary key references public.profiles(id) on delete cascade, hash text not null unique check (hash ~ '^[0-9a-f]{64}$'));
create table if not exists public.contact_asks (user_id uuid not null references public.profiles(id) on delete cascade, day date not null default current_date, n int not null default 0, primary key (user_id, day));
alter table public.phone_finds enable row level security; alter table public.contact_asks enable row level security;   -- no rules: only the two functions below
revoke all on public.phone_finds, public.contact_asks from anon, authenticated;
create or replace function public.set_phone_find(number text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); h text;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if number is null then delete from phone_finds where user_id = me; return; end if;
  if not is_adult(me) then raise exception 'adults_only'; end if;
  if number !~ '^\+[0-9]{8,15}$' then raise exception 'bad_number'; end if;
  h := encode(sha256(convert_to(number, 'UTF8')), 'hex');
  if exists (select 1 from phone_finds f where f.hash = h and f.user_id <> me) then raise exception 'number_taken'; end if;
  insert into phone_finds(user_id, hash) values (me, h) on conflict (user_id) do update set hash = excluded.hash;
end $$;
create or replace function public.phone_find_on() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from phone_finds where user_id = auth.uid()) $$;
create or replace function public.contacts_find(hashes text[]) returns table(h text, user_id uuid, name text, handle text, relation text) language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k int := coalesce(array_length(hashes, 1), 0); total int;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if not is_adult(me) then raise exception 'adults_only'; end if;
  if k = 0 then return; end if; if k > 1000 then raise exception 'too_many'; end if;
  delete from contact_asks c where c.user_id = me and c.day < current_date;
  insert into contact_asks as c (user_id, n) values (me, k) on conflict on constraint contact_asks_pkey do update set n = c.n + excluded.n returning c.n into total;
  if total > 5000 then raise exception 'too_many_tries'; end if;
  return query select f.hash, p.id, coalesce(p.display_name, 'Friend'), p.handle, person_rel(me, p.id) from phone_finds f join profiles p on p.id = f.user_id
    where f.hash = any (hashes) and f.user_id <> me and is_adult(f.user_id) and not blocked_between(me, f.user_id) order by p.display_name limit 200;
end $$;
grant execute on function public.set_phone_find(text), public.phone_find_on(), public.contacts_find(text[]) to authenticated;

-- 1.0.42: one pinned message in a chat of two (owner, 2026-12-26): both see it, both can change it; it goes with the message
create table if not exists public.dm_pins (a uuid not null references public.profiles(id) on delete cascade, b uuid not null references public.profiles(id) on delete cascade, msg uuid not null references public.dm_messages(id) on delete cascade, primary key (a, b), check (a < b));
alter table public.dm_pins enable row level security; revoke all on public.dm_pins from anon, authenticated;
create or replace function public.dm_pin(other uuid, msg uuid) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or blocked_between(me, other) then raise exception 'not_allowed'; end if;
  if msg is null then delete from dm_pins p where p.a = least(me, other) and p.b = greatest(me, other); return; end if;
  if not exists (select 1 from dm_messages m where m.id = msg and not m.hidden and ((m.sender = me and m.recipient = other) or (m.sender = other and m.recipient = me))) then raise exception 'not_found'; end if;
  insert into dm_pins(a, b, msg) values (least(me, other), greatest(me, other), dm_pin.msg) on conflict on constraint dm_pins_pkey do update set msg = excluded.msg;
end $$;
create or replace function public.dm_pinned(other uuid) returns table(id uuid, body text, kind text) language sql stable security definer set search_path = public as $$
  select m.id, case when m.kind = 'text' then left(m.body, 200) else null end, m.kind from dm_pins p join dm_messages m on m.id = p.msg
  where p.a = least(auth.uid(), dm_pinned.other) and p.b = greatest(auth.uid(), dm_pinned.other) and not m.hidden and not blocked_between(auth.uid(), dm_pinned.other);
$$;
grant execute on function public.dm_pin(uuid, uuid), public.dm_pinned(uuid) to authenticated;

-- ---------- 1.0.45: a Guardian sees the day also while the app is closed (the owner, 2026-12-27) ----------
-- The phone counts in the background, but it could tell the server only when Breath was opened. Now every phone gets a key of its own for one thing:
-- handing in the steps of the last days and the rides Android noticed. The key reads nothing. The server keeps only its fingerprint.
create or replace function public.bg_key(dev text) returns text language plpgsql security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null or bg_key.dev is null or length(bg_key.dev) not between 6 and 40 then raise exception 'bad_request'; end if;
  if (select count(*) from bg_keys b where b.user_id = auth.uid() and b.dev <> bg_key.dev) >= 8 then delete from bg_keys b where b.user_id = auth.uid() and b.dev = (select o.dev from bg_keys o where o.user_id = auth.uid() order by o.seen nulls first limit 1); end if;
  insert into bg_keys(user_id, dev, hash) values (auth.uid(), bg_key.dev, encode(sha256(convert_to(k, 'UTF8')), 'hex')) on conflict on constraint bg_keys_pkey do update set hash = excluded.hash;
  return k;
end $$;
-- false = this key is not known (any more); the phone then forgets it. ways = [{k: kind, s: seconds, km, t: start in ms, e: estimated}], the whole list each time.
create or replace function public.bg_put(k text, days jsonb, ways jsonb default '[]'::jsonb) returns boolean language plpgsql security definer set search_path = public as $$
declare b bg_keys; r record; n int; w jsonb;
begin
  if k is null or length(k) <> 64 or pg_column_size(days) > 2000 or pg_column_size(ways) > 6000 or jsonb_typeof(days) <> 'object' or jsonb_typeof(ways) <> 'array' then return false; end if;
  select * into b from bg_keys x where x.hash = encode(sha256(convert_to(k, 'UTF8')), 'hex'); if b.user_id is null then return false; end if;
  for r in select key::date as d, value::numeric as v from jsonb_each_text(days) limit 10 loop
    continue when r.d < current_date - 8 or r.d > current_date + 1; n := least(100000, greatest(0, round(r.v)))::int;
    -- the app may know more than the counter (a watch): what this phone has said before is never made smaller here
    insert into daily_steps as x (user_id, day, steps, devs) values (b.user_id, r.d, n, jsonb_build_object(b.dev, n))
      on conflict (user_id, day) do update set updated_at = now(), devs = x.devs || jsonb_build_object(b.dev, greatest(n, coalesce((x.devs ->> b.dev)::int, 0))), steps = greatest(x.steps, n);
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('kind', z.kd, 'km', z.km, 'seconds', z.s, 'started_at', z.st, 'estimated', z.e) order by z.st), '[]'::jsonb) into w from (
    select q ->> 'k' as kd, round((q ->> 'km')::numeric, 2) as km, (q ->> 's')::int as s, to_timestamp((q ->> 't')::numeric / 1000) as st, coalesce((q ->> 'e')::boolean, false) as e from jsonb_array_elements(ways) q limit 20) z
    where z.kd in ('walk', 'run', 'bike') and z.km between 0.1 and 200 and z.s between 60 and 43200 and z.st between now() - interval '3 days' and now() + interval '10 minutes'
      and z.km / (z.s / 3600.0) <= case z.kd when 'walk' then 12 when 'run' then 25 else 45 end;
  update bg_keys x set ways = w, seen = now() where x.user_id = b.user_id and x.dev = b.dev;
  return true;
end $$;
-- what a phone noticed is only for the days around it: after three days it is wiped, also when that phone never answers again
create or replace function public.bg_tidy() returns void language sql security definer set search_path = public as $$ update bg_keys set ways = '[]'::jsonb where ways <> '[]'::jsonb and seen < now() - interval '3 days'; $$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('breath-tidy', '50 4 * * *', 'select public.bg_tidy()'); end if;
exception when others then raise notice 'pg_cron is not ready: old entries go with the next hand-in'; end $$;
-- What a Guardian sees of single days: the steps (only after the person said yes) and what a phone noticed but has not handed in yet. No place, no route, no weight.
create or replace function public.guard_days(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; s jsonb; w jsonb; a timestamptz;
begin
  select * into p from profiles where id = guard_days.uid;
  if auth.uid() is null or p.id is null or not is_guardian_of(auth.uid(), p.id) or blocked_between(auth.uid(), p.id) then raise exception 'not_guardian'; end if;
  if p.stats_vis <> 'friends' or not coalesce(p.share_km, true) then return jsonb_build_object('ok', false); end if;
  if p.guard_full then select coalesce(jsonb_object_agg(d.day, d.steps), '{}'::jsonb), max(d.updated_at) into s, a from daily_steps d where d.user_id = p.id and d.day > current_date - 15; end if;
  select coalesce(jsonb_agg(q.x), '[]'::jsonb) into w from (select distinct on (z.x ->> 'kind', date_trunc('hour', (z.x ->> 'started_at')::timestamptz)) z.x from bg_keys b, jsonb_array_elements(b.ways) z(x) where b.user_id = p.id and (z.x ->> 'started_at')::timestamptz > now() - interval '3 days'
      and not exists (select 1 from activities c where c.user_id = p.id and c.started_at < (z.x ->> 'started_at')::timestamptz + make_interval(secs => (z.x ->> 'seconds')::int) and c.started_at + make_interval(secs => c.seconds) > (z.x ->> 'started_at')::timestamptz)) q;
  return jsonb_build_object('ok', true, 'full', p.guard_full, 'kcal', p.guard_full and not is_minor(p.id), 'steps', s, 'ways', w,
    'at', case when coalesce(p.share_last, true) then greatest(a, (select max(b.seen) from bg_keys b where b.user_id = p.id)) end);
end $$;
grant execute on function public.bg_key(text), public.guard_days(uuid) to authenticated;

-- ---------- 1.0.48: names kept for Breath's own groups: "Torino-vip" and the like, "Decelio" (his wish of 2026-12-28) ----------
-- A name is only stopped when a group gets it anew; groups that carry one already stay. Vipiteno (a town) and vipassana are fine.
create or replace function public.name_reserved(n text) returns boolean language sql immutable set search_path = public as $$
  select coalesce(lower(n) ~ 'v[^[:alnum:]]*i[^[:alnum:]]*p([^a-z]|$)' or lower(n) ~ 'decelio' or replace(replace(replace(replace(n, U&'\200C', ''), ' ', ''), '-', ''), '.', '') ~ '(وی|وي)(آی|ای|آي)(پی|پي)', false);
$$;
create or replace function public.group_name_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and name_reserved(new.name) and auth.uid() is not null and not exists (select 1 from moderators m where m.user_id = auth.uid()) then raise exception 'name_reserved'; end if;
  return new;
end $$;
drop trigger if exists group_name_guard on public.groups;
create trigger group_name_guard before insert or update of name on public.groups for each row execute function public.group_name_guard();

-- ---------- 1.0.50: the admin panel (his wish of 2026-12-28) ----------
-- Only for people in the table moderators. Totals, names and dates; never private messages, places, routes, steps or kilometres of one person.
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(), author uuid references auth.users(id) on delete set null,
  fa text check (char_length(fa) <= 400), en text check (char_length(en) <= 400), created_at timestamptz not null default now(), check (coalesce(fa, en) is not null)
);
alter table public.news enable row level security;
revoke all on public.news from anon, authenticated;
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  return jsonb_build_object(
    'people', (select count(*) from profiles), 'new7', (select count(*) from profiles where born > now() - interval '7 days'),
    'today', (select count(*) from profiles where updated_at > now() - interval '24 hours'), 'week', (select count(*) from profiles where updated_at > now() - interval '7 days'),
    'acts7', (select count(*) from activities where started_at > now() - interval '7 days'), 'km7', (select coalesce(round(sum(km)), 0) from activities where started_at > now() - interval '7 days'),
    'guarded', (select count(distinct member) from circle_links), 'posts7', (select count(*) from posts where created_at > now() - interval '7 days'),
    'reports', (select count(*) from (select distinct target, target_id from content_reports where resolved_at is null) q), 'suspended', (select count(*) from suspensions where until > now()),
    'days', (select jsonb_agg(jsonb_build_object('d', d.d::date, 'n', (select count(*) from profiles where born >= d.d and born < d.d + interval '1 day'), 'a', (select count(distinct user_id) from activities where started_at >= d.d and started_at < d.d + interval '1 day')) order by d.d)
      from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d(d)));
end $$;
create or replace function public.admin_people(q text default '') returns jsonb language plpgsql stable security definer set search_path = public as $$
declare w text := lower(ltrim(trim(coalesce(q, '')), '@'));
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  return (select coalesce(jsonb_agg(x.j order by x.o desc), '[]') from (
    select p.born as o, jsonb_build_object('id', p.id, 'name', coalesce(p.display_name, 'Friend'), 'handle', p.handle, 'born', p.born, 'seen', p.updated_at, 'mod', is_moderator(p.id), 'me', p.id = auth.uid(),
      'until', (select until from suspensions s where s.user_id = p.id and until > now()), 'removed', (select count(*) from mod_log m where m.author = p.id and m.action <> 'keep')) as j
    from profiles p where w = '' or strpos(lower(coalesce(p.handle, '')), w) > 0 or strpos(lower(coalesce(p.display_name, '')), w) > 0 order by p.born desc limit 30) x);
end $$;
-- days = 0 lifts it. The person is told why; every decision is written down.
create or replace function public.admin_suspend(uid uuid, days int, reason text default null) returns void language plpgsql security definer set search_path = public as $$
declare lid uuid; why text := left(trim(coalesce(admin_suspend.reason, '')), 400);
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  if not exists (select 1 from profiles where id = uid) then raise exception 'not_found'; end if;
  if uid = auth.uid() or is_moderator(uid) then raise exception 'is_moderator'; end if;
  if days is null or days < 0 or days > 365 then raise exception 'bad_days'; end if;
  if days > 0 and why = '' then raise exception 'reason_needed'; end if;
  if days = 0 then delete from suspensions where user_id = uid;
  else insert into suspensions(user_id, until) values (uid, now() + make_interval(days => days)) on conflict (user_id) do update set until = excluded.until; end if;
  insert into mod_log(moderator, author, target, target_id, action, reason) values (auth.uid(), uid, 'profile', uid, case when days = 0 then 'keep' else 'suspend' end, nullif(why, '')) returning id into lid;
  if days > 0 then perform notify(uid, 'mod_removed', null, lid); end if;
end $$;
create or replace function public.admin_health() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare bad int := null; jobs jsonb := null; c push_config;
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  select * into c from push_config where id = 1;
  begin execute $q$select count(*) from net._http_response where created > now() - interval '24 hours' and (status_code is null or status_code >= 400)$q$ into bad; exception when others then bad := null; end;
  begin execute $q$select coalesce(jsonb_agg(jsonb_build_object('job', j.jobname, 'ok', r.status = 'succeeded', 'at', r.start_time) order by j.jobname), '[]') from cron.job j
    left join lateral (select status, start_time from cron.job_run_details d where d.jobid = j.jobid order by start_time desc limit 1) r on true$q$ into jobs; exception when others then jobs := null; end;
  return jsonb_build_object('server', breath_schema(), 'push_set', c.url is not null and length(coalesce(c.secret, '')) >= 16, 'phones', (select count(*) from push_tokens),
    'sent', (select count(*) from push_log where at > now() - interval '24 hours' and info like 'queued%'), 'held', (select count(*) from push_log where at > now() - interval '24 hours' and info like 'held%'),
    'failed', (select count(*) from push_log where at > now() - interval '24 hours' and info not like 'queued%' and info not like 'held%'), 'refused', bad, 'jobs', jobs, 'mb', round(pg_database_size(current_database()) / 1048576.0));
end $$;
-- A word to everybody: a card on Home for two weeks, no ringing. Three a day at most.
create or replace function public.news_send(fa text, en text) returns int language plpgsql security definer set search_path = public as $$
declare a text := nullif(trim(news_send.fa), ''); b text := nullif(trim(news_send.en), '');
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  if coalesce(a, b) is null then raise exception 'empty'; end if;
  if (select count(*) from news n where n.created_at > now() - interval '24 hours') >= 3 then raise exception 'too_many'; end if;
  insert into news(author, fa, en) values (auth.uid(), left(a, 400), left(b, 400));
  return (select count(*) from profiles);
end $$;
create or replace function public.news_drop(nid uuid) returns void language plpgsql security definer set search_path = public as $$
begin if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if; delete from news where id = nid; end $$;
-- the newest one of the last two weeks, but nothing from before somebody joined
create or replace function public.news_now() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', n.id, 'fa', n.fa, 'en', n.en, 'at', n.created_at) from news n, profiles p where p.id = auth.uid() and n.created_at > greatest(p.born, now() - interval '14 days') order by n.created_at desc limit 1;
$$;
grant execute on function public.my_circle(), public.admin_overview(), public.admin_people(text), public.admin_suspend(uuid, int, text), public.admin_health(), public.news_send(text, text), public.news_drop(uuid), public.news_now() to authenticated;

-- ---------- 1.0.53: names kept so that nobody can pass for somebody else (his wish of 2026-12-29) ----------
-- kind: us = Breath itself (also with "team", "support" ... or digits behind it) · all = famous names and brands · id = only as a Breath ID or a group's name, because people are really called that (Paris, Sofia, Nafas).
-- More names later:  insert into public.reserved_names values ('newname', 'all');  Written without spaces, dots and accents, small letters. Who carries such a name already keeps it; moderators may use them.
create table if not exists public.reserved_names (word text primary key, kind text not null check (kind in ('us', 'all', 'id')));
alter table public.reserved_names enable row level security;
revoke all on public.reserved_names from anon, authenticated;
insert into public.reserved_names (word, kind)
  select w, 'us' from unnest(regexp_split_to_array('breath breathapp decelio offerio travelbest admin administrator administration moderator mod support helpdesk help official staff team security system root webmaster postmaster noreply info contact press legal privacy billing payment verify verified verification notification notifications guardian guardians sapling پشتیبانی پشتیبان ادمین مدیریت مدیر رسمی ناظر دسیلیو تیمنفس نفسرسمی اپنفس', '\s+')) w
  on conflict (word) do nothing;
insert into public.reserved_names (word, kind)
  select w, 'all' from unnest(regexp_split_to_array('google googlemaps googlefit googleplay android youtube gmail apple applehealth iphone icloud microsoft windows samsung samsunghealth xiaomi huawei nokia sony amazon alexa netflix spotify disney openai chatgpt anthropic claudeai facebook instagram whatsapp messenger telegram signalapp tiktok snapchat twitter linkedin pinterest reddit discord wikipedia mozilla firefox supabase github gitlab cloudflare
 strava komoot garmin fitbit polar suunto adidas nike puma reebok newbalance asics decathlon northface patagonia redbull cocacola pepsi nestle starbucks mcdonalds burgerking lavazza illy ikea uniqlo gucci prada rolex ferrari lamborghini maserati fiat tesla bmw audi mercedesbenz porsche volkswagen toyota renault peugeot hyundai uber ubereats lyft glovo deliveroo justeat foodora booking bookingcom airbnb tripadvisor trivago ryanair easyjet klm lufthansa itaairways emirates paypal revolut n26 visa mastercard americanexpress satispay unicredit intesasanpaolo rabobank abnamro
 trenitalia gtt gttorino atm atac bvg ns nsreizigers gvb ovchipkaart deutschebahn swapfiets flixbus eurostar politecnicoditorino politecnicotorino polito unito polimi unibo tudelft uva vuamsterdam comuneditorino comunedimilano cittaditorino gemeenteamsterdam regionepiemonte polizia poliziadistato carabinieri politie police vigilidelfuoco croceroja crocerossa redcross ambulance interpol europol nato unitednations unicef unesco worldhealthorganization europeanunion europeancommission europeanparliament greenpeace wwf nasa esa fifa uefa olympics ioc juventus juventusfc torinofc acmilan intermilan asroma sslazio sscnapoli realmadrid fcbarcelona ajax psv feyenoord manchesterunited manchestercity liverpoolfc chelseafc arsenalfc bayernmunich psg persepolis persepolisfc esteghlal
 snapp digikala divar cafebazaar tapsi irancell hamrahaval bbc bbcpersian cnn reuters nytimes theguardian aljazeera rainews larepubblica corrieredellasera iraninternational voa
 cristianoronaldo leomessi lionelmessi neymarjr kylianmbappe erlinghaaland zlatanibrahimovic gianluigibuffon francescototti davidbeckham lebronjames michaeljordan stephencurry rogerfederer rafaelnadal novakdjokovic janniksinner serenawilliams usainbolt eliudkipchoge lewishamilton charlesleclerc maxverstappen michaelphelps valentinorossi alidaei alikarimi mehditaremi sardarazmoun hassanyazdani
 elonmusk billgates stevejobs markzuckerberg jeffbezos sundarpichai timcook satyanadella samaltman warrenbuffett donaldtrump joebiden barackobama kamalaharris hillaryclinton vladimirputin volodymyrzelensky xijinping narendramodi emmanuelmacron angelamerkel friedrichmerz olafscholz giorgiameloni sergiomattarella matteosalvini silvioberlusconi mariodraghi markrutte geertwilders ursulavonderleyen keirstarmer borisjohnson kingcharles princewilliam katemiddleton popefrancis popeleo dalailama gretathunberg davidattenborough
 taylorswift beyonce justinbieber selenagomez arianagrande billieeilish ladygaga edsheeran eminem kanyewest kimkardashian kyliejenner dualipa harrystyles michaeljackson freddiemercury bobmarley laurapausini maneskin andreabocelli chiaraferragni khabylame mrbeast pewdiepie oprahwinfrey tomcruise leonardodicaprio bradpitt angelinajolie johnnydepp willsmith dwaynejohnson keanureeves tomholland emmawatson scarlettjohansson robertdowneyjr
 googoosh mohammadrezashajarian homayounshajarian shadmehraghili asgharfarhadi golshiftehfarahani shirinebadi masihalinejad rezapahlavi گوگوش داریوشاقبالی محمدرضاشجریان همایونشجریان شادمهرعقیلی علیدایی علیکریمی مهدیطارمی سرداراآزمون سردارآزمون اصغرفرهادی گلشیفتهفراهانی رضاپهلوی اسنپ دیجیکالا دیوار کافهبازار ایرانسل همراهاول پرسپولیس استقلال', '\s+')) w where length(w) > 1
 on conflict (word) do nothing;
insert into public.reserved_names (word, kind)
  select w, 'id' from unnest(regexp_split_to_array('nafas nafasapp نفس drake adele madonna rihanna shakira ebi dariush zara italo bolt who wise ing lime voi dott meta threads zendaya messi ronaldo neymar mbappe haaland sinner trump biden obama putin zelensky macron merkel meloni salvini mattarella draghi musk zuckerberg bezos beyonce
 torino turin milano milan roma rome napoli naples firenze florence bologna genova genoa venezia venice verona padova palermo catania bari trieste trento bolzano aosta cuneo asti alessandria novara vercelli biella pisa siena lucca modena parma ferrara ravenna rimini perugia ancona pescara cagliari lecce messina salerno bergamo brescia monza como pavia piemonte lombardia toscana sicilia sardegna italia italy
 amsterdam rotterdam denhaag thehague utrecht eindhoven groningen tilburg breda nijmegen arnhem haarlem leiden delft maastricht enschede almere amersfoort zwolle nederland netherlands holland
 berlin hamburg munich munchen koln cologne frankfurt stuttgart dusseldorf leipzig dresden bremen hannover bonn heidelberg freiburg deutschland germany brussels bruxelles antwerp antwerpen gent ghent bruges belgium luxembourg paris lyon marseille lille nice bordeaux toulouse france london manchester birmingham liverpool edinburgh glasgow dublin madrid barcelona valencia sevilla bilbao malaga lisbon lisboa porto zurich geneva geneve basel bern lausanne wien vienna graz salzburg prague praha budapest warsaw warszawa krakow copenhagen stockholm oslo helsinki athens istanbul ankara bucharest sofia zagreb ljubljana belgrade
 newyork nyc losangeles sanfrancisco chicago boston washington toronto montreal vancouver sydney melbourne tokyo seoul beijing shanghai singapore dubai doha
 tehran teheran mashhad isfahan esfahan shiraz tabriz karaj qom ahvaz kermanshah rasht yazd kerman hamedan urmia iran تهران مشهد اصفهان شیراز تبریز کرج قم اهواز کرمانشاه رشت یزد کرمان همدان ارومیه ایران تورین میلان رم ناپل فلورانس بولونیا جنوا ونیز آمستردام روتردام لاهه اوترخت آیندهوون برلین هامبورگ مونیخ پاریس لندن مادرید بارسلونا وین استانبول هلند ایتالیا آلمان', '\s+')) w where length(w) > 1
  on conflict (word) do nothing;
-- the same name however it is written: "Torino Official", "torino_official", "Beyoncé"
create or replace function public.name_key(n text) returns text language sql immutable set search_path = public as $$
  select regexp_replace(translate(translate(lower(coalesce(n, '')), 'àáâãäåèéêëìíîïòóôõöùúûüñçýÿšžğış', 'aaaaaaeeeeiiiiooooouuuuncyyszgis'), 'يىكةأإۀ', 'ییکهااه'), '[^a-z0-9ء-ۓ۰-۹]+', '', 'g');
$$;
-- place: id = a Breath ID, group = a group's name, person = the name of a person
create or replace function public.name_kept(n text, place text) returns boolean language sql stable security definer set search_path = public as $$
  with k as (select name_key(n) as k, regexp_replace(name_key(n), '[0-9۰-۹]+$', '') as b)
  select not (place = 'id' and lower(n) ~ '^breath\.[0-9]{3,}$') and (name_reserved(n) or exists (
    select 1 from reserved_names r, k where (r.kind <> 'id' or place <> 'person') and (
      k.k in (r.word, r.word || 'official', 'official' || r.word, 'real' || r.word, 'the' || r.word, r.word || 'رسمی', r.word || 'app')
      or (r.kind = 'us' and length(r.word) > 2 and k.b in (r.word, r.word || 'team', r.word || 'support', r.word || 'help', r.word || 'admin', r.word || 'group', r.word || 'hq', 'team' || r.word)))));
$$;
create or replace function public.group_name_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and name_kept(new.name, 'group') and auth.uid() is not null and not is_moderator(auth.uid()) then raise exception 'name_reserved'; end if;
  return new;
end $$;
create or replace function public.set_handle(h text) returns text language plpgsql security definer set search_path = public as $$
declare v text := lower(trim(both '@ ' from coalesce(h, '')));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if v !~ '^[a-z0-9._]{3,20}$' then raise exception 'handle_format'; end if;
  if exists (select 1 from profiles where handle = v and id <> auth.uid()) then raise exception 'handle_taken'; end if;
  if name_kept(v, 'id') and not is_moderator(auth.uid()) and not exists (select 1 from profiles where id = auth.uid() and handle = v) then raise exception 'name_reserved'; end if;
  update profiles set handle = v where id = auth.uid();
  if not found then raise exception 'no_profile'; end if;
  return v;
end $$;
-- A person's name comes with every save of the profile, so a kept name is not refused (that would stop everything else from being saved): the name from before stays. The app asks name_free() first and says it plainly.
create or replace function public.person_name_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare was text;
begin
  if auth.uid() is null or new.display_name is null then return new; end if;
  select display_name into was from profiles where id = new.id;
  if new.display_name is distinct from was and name_kept(new.display_name, 'person') and not is_moderator(auth.uid()) then new.display_name := coalesce(was, 'Friend'); end if;
  return new;
end $$;
drop trigger if exists person_name_guard on public.profiles;
create trigger person_name_guard before insert or update of display_name on public.profiles for each row execute function public.person_name_guard();
create or replace function public.name_free(n text, place text) returns boolean language sql stable security definer set search_path = public as $$
  select is_moderator(auth.uid()) or not name_kept(n, place);
$$;
-- ends one side only: 'mine' = this person is no longer my Guardian, 'theirs' = I am no longer the Guardian of this person (leave_circle ends both)
create or replace function public.guard_end(other uuid, side text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if side = 'mine' then delete from circle_links where member = auth.uid() and supporter = other;
  elsif side = 'theirs' then delete from circle_links where supporter = auth.uid() and member = other;
  else raise exception 'bad_side'; end if;
end $$;
grant execute on function public.name_free(text, text), public.guard_end(uuid, text), public.set_handle(text) to authenticated;

-- =====================================================================
-- 1.0.54: days that a Guardian does not see (his wish of 2026-12-29)
--  * one rule for a day: who = null means all my Guardians (also those who come later), otherwise only the people in the list
--  * hidden is hidden in every number: single days, sums, the garden, the race of the week, rankings. The other side is told only "nothing to show", never "quiet"
--  * a running promise shows this Guardian the other days only; when the week is over, "kept" stays kept
--  * the days are those of the person's own clock (tz), not of the server
-- =====================================================================
create table if not exists public.day_hides (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  who uuid[],
  tz text not null default 'UTC',
  primary key (user_id, day)
);
alter table public.day_hides enable row level security;
revoke all on public.day_hides from anon, authenticated;
create or replace function public.day_hidden(owner uuid, viewer uuid, d date) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from day_hides h where h.user_id = day_hidden.owner and h.day = day_hidden.d and day_hidden.viewer is distinct from h.user_id
    and (day_hidden.viewer = any(h.who) or (h.who is null and is_guardian_of(day_hidden.viewer, h.user_id))));
$$;
create or replace function public.way_hidden(owner uuid, viewer uuid, at_ timestamptz) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from day_hides h where h.user_id = way_hidden.owner and h.day between (way_hidden.at_ at time zone 'UTC')::date - 1 and (way_hidden.at_ at time zone 'UTC')::date + 1
    and h.day = (way_hidden.at_ at time zone h.tz)::date and way_hidden.viewer is distinct from h.user_id
    and (way_hidden.viewer = any(h.who) or (h.who is null and is_guardian_of(way_hidden.viewer, h.user_id))));
$$;
create or replace function public.promise_seen(owner uuid, viewer uuid, k text, a date, b date) returns numeric language sql stable security definer set search_path = public as $$
  select case promise_seen.k when 'days' then count(distinct x.started_at::date) when 'km' then coalesce(round(sum(x.km), 1), 0) else count(*) filter (where x.car) end::numeric
  from activities x where x.user_id = promise_seen.owner and x.started_at >= promise_seen.a and x.started_at < promise_seen.b + 1 and not way_hidden(x.user_id, promise_seen.viewer, x.started_at);
$$;
-- who = null: all Guardians; an empty list: shown to everybody again.
create or replace function public.my_hidden_days() returns table(d date, w uuid[]) language sql stable security definer set search_path = public as $$
  select h.day, h.who from day_hides h where h.user_id = auth.uid() order by h.day;
$$;
create or replace function public.hide_days(days date[], who uuid[], tz text default 'UTC') returns table(d date, w uuid[]) language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := auth.uid(); L uuid[]; z text := 'UTC';
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if hide_days.days is null or cardinality(hide_days.days) not between 1 and 200 or exists (select 1 from unnest(hide_days.days) x where x is null or x < current_date - 400 or x > current_date + 62) then raise exception 'bad_days'; end if;
  if exists (select 1 from pg_timezone_names n where n.name = hide_days.tz) then z := hide_days.tz; end if;
  if hide_days.who is not null and cardinality(hide_days.who) = 0 then delete from day_hides h where h.user_id = me and h.day = any(hide_days.days);
  else
    if hide_days.who is not null then select array_agg(distinct x) into L from unnest(hide_days.who) x where is_guardian_of(x, me); if L is null then raise exception 'not_guardian'; end if; end if;
    insert into day_hides as h (user_id, day, who, tz) select me, x, L, z from (select distinct unnest(hide_days.days) as x) q on conflict on constraint day_hides_pkey do update set who = excluded.who, tz = excluded.tz;
  end if;
  return query select h.day, h.who from day_hides h where h.user_id = me order by h.day;
end $$;
-- the functions through which a Guardian sees numbers, once more, now without the hidden days
create or replace function public.profile_view(uid uuid)
returns table(user_id uuid, name text, handle text, avatar text, phone text, friend boolean, guards_me boolean, i_guard boolean, linked boolean,
              week_km numeric, total_km numeric, total_pts numeric, total_co2 numeric, activities bigint, active_days_30 bigint, since timestamptz)
language sql security definer set search_path = public stable as $$
  with p as (select * from profiles where id = profile_view.uid),
       l as (select (select linked(auth.uid(), profile_view.uid)) as ok, are_friends(auth.uid(), profile_view.uid) as fr, not blocked_between(auth.uid(), profile_view.uid) as nb, (is_guardian_of(auth.uid(), profile_view.uid) or auth.uid() = profile_view.uid) as gu)
  select p.id, coalesce(p.display_name, 'Friend'), p.handle,
    case when l.ok and p.avatar_vis = 'friends' then p.avatar end,
    case when l.fr and p.phone_vis = 'friends' then p.phone end,
    l.fr,
    exists (select 1 from circle_links c where c.supporter = profile_view.uid and c.member = auth.uid()),
    exists (select 1 from circle_links c where c.supporter = auth.uid() and c.member = profile_view.uid),
    l.ok,
    case when l.gu and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at) and a.started_at > now() - interval '7 days') end,
    case when l.gu and p.stats_vis = 'friends' and coalesce(p.share_km, true) then (select coalesce(round(sum(km), 1), 0) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at)) end,
    case when l.gu and p.stats_vis = 'friends' then (select coalesce(round(sum(km * kind_points(kind))), 0) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at) and not a.estimated) end,
    case when l.gu and p.stats_vis = 'friends' then (select coalesce(round(sum(co2_kg), 1), 0) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at)) end,
    case when l.gu and p.stats_vis = 'friends' then (select count(*) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at)) end,
    case when l.gu and p.stats_vis = 'friends' then (select count(distinct a.started_at::date) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at) and a.started_at > now() - interval '30 days') end,
    case when l.gu and p.stats_vis = 'friends' then (select min(a.started_at) from activities a where a.user_id = p.id and not way_hidden(p.id, auth.uid(), a.started_at)) end
  from p, l where l.nb;
$$;
create or replace function public.friend_activities(uid uuid, days int default 60)
returns table(id uuid, kind text, km numeric, seconds int, co2_kg numeric, estimated boolean, started_at timestamptz)
language sql security definer set search_path = public stable as $$
  select a.id, a.kind, a.km, a.seconds, a.co2_kg, a.estimated, a.started_at
  from activities a join profiles p on p.id = a.user_id
  where a.user_id = friend_activities.uid
    and (friend_activities.uid = auth.uid() or (is_guardian_of(auth.uid(), friend_activities.uid) and not blocked_between(auth.uid(), friend_activities.uid)
         and p.stats_vis = 'friends' and coalesce(p.share_km, true)))
    and not way_hidden(a.user_id, auth.uid(), a.started_at)
    and a.started_at > now() - make_interval(days => least(greatest(coalesce(friend_activities.days, 60), 1), 120))
  order by a.started_at desc limit 300;
$$;
create or replace function public.circle_week()
returns table (user_id uuid, name text, steps bigint, is_me boolean)
language sql security definer set search_path = public as $$
  with people as (
    select auth.uid() as uid
    union select member from circle_links where supporter = auth.uid()
    union select supporter from circle_links where member = auth.uid()
    union select case when user_a = auth.uid() then user_b else user_a end from friendships where auth.uid() in (user_a, user_b)
  )
  select p.uid, coalesce(pr.display_name, '?'),
         coalesce((select sum(s.steps) from daily_steps s where s.user_id = p.uid and not day_hidden(p.uid, auth.uid(), s.day) and s.day >= date_trunc('week', current_date)::date), 0),
         p.uid = auth.uid()
  from people p left join profiles pr on pr.id = p.uid
  where p.uid = auth.uid() or (coalesce(pr.share_km, true) and (pr.show_on_board or exists (select 1 from circle_links c where (c.supporter = auth.uid() and c.member = p.uid) or (c.member = auth.uid() and c.supporter = p.uid))))
  order by 3 desc limit 50;
$$;
create or replace function public.my_circle()
returns table(user_id uuid, name text, week_km numeric, last_active timestamptz, role text, both_ways boolean)
language sql security definer set search_path = public stable as $$
  with l as (
    select member as uid, 'member'::text as role from circle_links where supporter = auth.uid()
    union all
    select supporter, 'supporter' from circle_links where member = auth.uid()
  ), u as (select uid, min(role) as role, count(distinct role) = 2 as both_ways from l group by uid)
  select u.uid, coalesce(p.display_name, 'Friend'),
    case when u.role = 'member' and coalesce(p.share_km, true)
      then coalesce((select round(sum(a.km), 1) from activities a where a.user_id = u.uid and not way_hidden(u.uid, auth.uid(), a.started_at) and a.started_at > now() - interval '7 days'), 0) end,
    case when u.role = 'member' and coalesce(p.share_last, true)
      then (select max(a.started_at) from activities a where a.user_id = u.uid and not way_hidden(u.uid, auth.uid(), a.started_at)) end,
    u.role, u.both_ways
  from u left join profiles p on p.id = u.uid;
$$;
create or replace function public.group_rank(gid uuid, days int default 7) returns table(user_id uuid, name text, km numeric, me boolean) language sql stable security definer set search_path = public as $$
  select m.user_id, coalesce(p.display_name, 'Friend'), coalesce(round(sum(a.km), 1), 0), m.user_id = auth.uid() from group_members m left join profiles p on p.id = m.user_id
    left join activities a on a.user_id = m.user_id and not a.estimated and not way_hidden(m.user_id, auth.uid(), a.started_at) and a.started_at > now() - make_interval(days => least(greatest(group_rank.days, 1), 366))
  where m.group_id = gid and in_group(gid, auth.uid()) and not blocked_between(m.user_id, auth.uid()) and (coalesce(p.show_on_board, false) or m.user_id = auth.uid()) group by m.user_id, p.display_name order by 3 desc limit 100;
$$;
-- 1.0.63 (his wish of 2027-01-02): a name in the ranking opens the page. Only people who may also be found in the search, and my own circle; for the others user_id stays empty and the row cannot be tapped.
drop function if exists public.board(int, text);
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
revoke execute on function public.board(int, text) from public, anon;
grant execute on function public.board(int, text) to authenticated;
create or replace function public.guard_garden(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); p profiles; first date; today date := current_date; res jsonb;
begin
  select * into p from profiles where id = guard_garden.uid;
  if me is null or p.id is null or not is_guardian_of(me, p.id) or blocked_between(me, p.id) then raise exception 'not_guardian'; end if;
  if p.stats_vis <> 'friends' or not coalesce(p.share_km, true) then return jsonb_build_object('ok', false); end if;
  select min(x.d) into first from (select min(a.started_at)::date as d from activities a where a.user_id = p.id and not way_hidden(p.id, me, a.started_at) union all select min(s.day) from daily_steps s where s.user_id = p.id and p.guard_full and not day_hidden(p.id, me, s.day)) x;
  with d as (select i, today - i as day from generate_series(1, 60) i where first is not null and today - i >= first and not day_hidden(p.id, me, today - i)),
  v as (select d.i, row_number() over (order by d.i) as n, d.day, coalesce(a.km, 0) as km, case when p.guard_full then s.steps end as steps, (coalesce(a.km, 0) > 0 or (p.guard_full and coalesce(s.steps, 0) >= 1000)) as act
    from d left join (select a.started_at::date as day, sum(a.km) as km from activities a where a.user_id = p.id and not way_hidden(p.id, me, a.started_at) and a.started_at > now() - interval '62 days' group by 1) a on a.day = d.day
    left join daily_steps s on s.user_id = p.id and s.day = d.day),
  w as (select * from (values ('week', 'now', 1, 7), ('week', 'before', 8, 14), ('month', 'now', 1, 30), ('month', 'before', 31, 60)) x(span, part, a, b)),
  g as (select w.span, w.part, jsonb_build_object('days', count(v.i), 'full', count(v.i) = w.b - w.a + 1, 'active', count(*) filter (where v.act), 'quiet', count(*) filter (where not v.act), 'km', coalesce(round(sum(v.km), 1), 0),
      'run', coalesce((select max(n) from (select count(*) as n from (select z.day, z.n + row_number() over (order by z.day) as k from v z where z.act and z.i between w.a and w.b) q group by q.k) r), 0),
      'goal', case when p.guard_full and p.goal_steps > 0 then round(avg(least(v.steps::numeric / p.goal_steps, 1)) * 100) end, 'hit', case when p.guard_full and p.goal_steps > 0 then count(*) filter (where v.steps >= p.goal_steps) end) as j
    from w left join v on v.i between w.a and w.b group by w.span, w.part, w.a, w.b)
  select jsonb_build_object('ok', true, 'full', p.guard_full, 'week', (select jsonb_object_agg(g.part, g.j) from g where g.span = 'week'), 'month', (select jsonb_object_agg(g.part, g.j) from g where g.span = 'month'),
    'gap', case when coalesce(p.share_last, true) then coalesce((select min(v.n) from v where v.act), case when first is null then null else 60 end) - 1 end,
    'today', case when coalesce(p.share_last, true) and not day_hidden(p.id, me, today) then exists (select 1 from activities a where a.user_id = p.id and not way_hidden(p.id, me, a.started_at) and a.started_at::date = today) end) into res;
  return res;
end $$;
create or replace function public.guard_days(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p profiles; s jsonb; w jsonb; a timestamptz;
begin
  select * into p from profiles where id = guard_days.uid;
  if auth.uid() is null or p.id is null or not is_guardian_of(auth.uid(), p.id) or blocked_between(auth.uid(), p.id) then raise exception 'not_guardian'; end if;
  if p.stats_vis <> 'friends' or not coalesce(p.share_km, true) then return jsonb_build_object('ok', false); end if;
  if p.guard_full then select coalesce(jsonb_object_agg(d.day, d.steps), '{}'::jsonb), max(d.updated_at) into s, a from daily_steps d where d.user_id = p.id and d.day > current_date - 15 and not day_hidden(p.id, auth.uid(), d.day); end if;
  select coalesce(jsonb_agg(q.x), '[]'::jsonb) into w from (select distinct on (z.x ->> 'kind', date_trunc('hour', (z.x ->> 'started_at')::timestamptz)) z.x from bg_keys b, jsonb_array_elements(b.ways) z(x) where b.user_id = p.id and (z.x ->> 'started_at')::timestamptz > now() - interval '3 days' and not way_hidden(p.id, auth.uid(), (z.x ->> 'started_at')::timestamptz)
      and not exists (select 1 from activities c where c.user_id = p.id and c.started_at < (z.x ->> 'started_at')::timestamptz + make_interval(secs => (z.x ->> 'seconds')::int) and c.started_at + make_interval(secs => c.seconds) > (z.x ->> 'started_at')::timestamptz)) q;
  return jsonb_build_object('ok', true, 'full', p.guard_full, 'kcal', p.guard_full and not is_minor(p.id), 'steps', s, 'ways', w,
    'off', (select coalesce(jsonb_agg(h.day order by h.day), '[]'::jsonb) from day_hides h where h.user_id = p.id and h.day between current_date - 15 and current_date + 1 and day_hidden(p.id, auth.uid(), h.day)),
    'at', case when coalesce(p.share_last, true) and not way_hidden(p.id, auth.uid(), now()) then greatest(a, (select max(b.seen) from bg_keys b where b.user_id = p.id)) end);
end $$;
create or replace function public.my_promises() returns table(id uuid, mine boolean, other uuid, other_name text, kind text, target int, done numeric, from_day date, to_day date, running boolean, heard boolean, kept boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := auth.uid();
begin
  if me is null then return; end if; perform promises_close(me);
  return query select p.id, p.user_id = me, o.uid, coalesce(f.display_name, 'Friend'), p.kind, p.target, d.m, p.from_day, p.to_day, p.to_day >= current_date, p.heard_at is not null, d.m >= p.target
    from promises p cross join lateral (select case when p.user_id = me then p.guardian else p.user_id end as uid) o left join profiles f on f.id = o.uid
    cross join lateral (select promise_done(p.user_id, p.kind, p.from_day, p.to_day) as n) f1
    cross join lateral (select case when p.user_id = me then f1.n when p.to_day < current_date and f1.n >= p.target then p.target else promise_seen(p.user_id, me, p.kind, p.from_day, p.to_day) end as m) d
    where me in (p.user_id, p.guardian) and p.to_day > current_date - 56 and is_guardian_of(p.guardian, p.user_id) and not blocked_between(p.guardian, p.user_id) order by p.to_day desc, p.created_at desc limit 80;
end $$;
-- the sums beside an invitation: not shown while one of the days in them is hidden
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
grant execute on function public.my_hidden_days(), public.hide_days(date[], uuid[], text) to authenticated;

-- ---------- 1.0.55: what Google Play asks of an app in which people write to each other ----------
-- who agreed to the terms of use, to which version and when; a group can be reported like a page
alter table public.profiles add column if not exists terms_v text;
alter table public.profiles add column if not exists terms_at timestamptz;
create or replace function public.terms_accept(v text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if terms_accept.v is null or terms_accept.v !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise exception 'bad_version'; end if;
  update profiles set terms_v = terms_accept.v, terms_at = now() where id = auth.uid() and terms_v is distinct from terms_accept.v;
end $$;
alter table public.content_reports drop constraint if exists content_reports_target_check;
alter table public.content_reports add constraint content_reports_target_check check (target in ('post', 'comment', 'message', 'dm', 'profile', 'group'));
create or replace function public.report_content(target text, target_id uuid, reason text) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into content_reports as c (reporter, target, target_id, reason) values (auth.uid(), report_content.target, report_content.target_id, left(report_content.reason, 300)) on conflict do nothing;
  if report_content.target = 'dm' then update dm_messages set hidden = true where dm_messages.id = report_content.target_id and recipient = auth.uid(); return; end if;
  if report_content.target in ('profile', 'group') then return; end if;   -- a page is never hidden automatically, a moderator looks at it
  select count(*) into n from content_reports r where r.target = report_content.target and r.target_id = report_content.target_id and r.resolved_at is null;
  if n >= 3 then
    if report_content.target = 'post' then update posts set hidden = true where posts.id = report_content.target_id;
    elsif report_content.target = 'comment' then update comments set hidden = true where comments.id = report_content.target_id;
    else update group_messages set hidden = true where group_messages.id = report_content.target_id; end if;
  end if;
end $$;
-- a removed group keeps its members and messages, but loses its name, text and picture, and nobody finds it any more
create or replace function public.mod_item(tg text, tid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select case tg
    when 'post' then (select jsonb_build_object('author', author, 'body', body, 'photo', photo, 'kind', kind, 'route', route, 'hidden', hidden, 'created_at', created_at) from posts where id = tid)
    when 'comment' then (select jsonb_build_object('author', author, 'body', body, 'hidden', hidden, 'created_at', created_at) from comments where id = tid)
    when 'message' then (select jsonb_build_object('author', author, 'body', body, 'hidden', hidden, 'created_at', created_at) from group_messages where id = tid)
    when 'dm' then (select jsonb_build_object('author', sender, 'body', body, 'hidden', hidden, 'created_at', created_at) from dm_messages where id = tid)
    when 'profile' then (select jsonb_build_object('author', p.id, 'body', concat_ws(' · ', p.display_name, '@' || p.handle, g.bio), 'avatar', p.avatar, 'hidden', false, 'created_at', p.updated_at) from profiles p left join pages g on g.user_id = p.id where p.id = tid)
    when 'group' then (select jsonb_build_object('author', g.owner, 'body', concat_ws(' · ', g.name, g.about), 'avatar', g.avatar, 'hidden', false, 'created_at', g.created_at) from groups g where g.id = tid)
  end;
$$;
create or replace function public.mod_decide(target text, target_id uuid, action text, reason text default null) returns void language plpgsql security definer set search_path = public as $$
declare it jsonb; who uuid; lid uuid; tg text := mod_decide.target; tid uuid := mod_decide.target_id; act text := mod_decide.action;
begin
  if not is_moderator(auth.uid()) then raise exception 'not_moderator'; end if;
  if act not in ('keep', 'remove', 'suspend') then raise exception 'bad_action'; end if;
  if act <> 'keep' and coalesce(trim(mod_decide.reason), '') = '' then raise exception 'reason_needed'; end if;   -- the author must be told why
  it := mod_item(tg, tid); if it is null then raise exception 'not_found'; end if;
  who := (it->>'author')::uuid;
  if tg = 'post' then update posts set hidden = (act <> 'keep') where id = tid;
  elsif tg = 'comment' then update comments set hidden = (act <> 'keep') where id = tid;
  elsif tg = 'message' then update group_messages set hidden = (act <> 'keep') where id = tid;
  elsif tg = 'dm' and act <> 'keep' then update dm_messages set hidden = true where id = tid;
  elsif tg = 'profile' and act <> 'keep' then update pages set is_public = false where user_id = who;
  elsif tg = 'group' and act <> 'keep' then update groups set name = 'Group ' || left(id::text, 4), about = null, avatar = null, is_page = false, visibility = 'invite' where id = tid; end if;
  if act = 'suspend' then insert into suspensions(user_id, until) values (who, now() + interval '30 days') on conflict (user_id) do update set until = excluded.until; end if;
  insert into mod_log(moderator, author, target, target_id, action, reason, snippet) values (auth.uid(), who, tg, tid, act, left(trim(mod_decide.reason), 400), left(it->>'body', 160)) returning id into lid;
  if act <> 'keep' then perform notify(who, 'mod_removed', null, lid); end if;
  perform notify(r.reporter, 'mod_done', null, tid) from content_reports r where r.target = tg and r.target_id = tid and r.resolved_at is null;
  update content_reports r set resolved_at = now() where r.target = tg and r.target_id = tid and r.resolved_at is null;
end $$;
grant execute on function public.terms_accept(text), public.report_content(text, uuid, text) to authenticated;
revoke execute on function public.mod_item(text, uuid) from public, anon, authenticated;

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

-- Nobody without an account may call our functions or read our tables; "are these two friends / has one blocked the other" is only for the server itself.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.prorettype = 'trigger'::regtype as trg, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname <> 'breath_schema' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute 'revoke execute on function ' || f.sig || ' from public, anon';
    if f.trg or f.proname in ('are_friends', 'blocked_between', 'name_kept', 'name_key', 'day_hidden', 'way_hidden', 'promise_seen', 'receipts_on', 'push_ok', 'group_km', 'group_is_page', 'duel_now', 'duels_close', 'person_rel', 'followers_of', 'followed_by', 'coffee_points', 'coffee_walked', 'coffee_day_start', 'coffee_cups', 'coffee_way', 'purge_inactive', 'promise_done', 'promises_close', 'bg_tidy', 'posts_tidy') then execute 'revoke execute on function ' || f.sig || ' from authenticated'; end if;
  end loop;
  execute 'revoke all on all tables in schema public from anon';
end $$;
-- the one thing a phone may do with its own key while the app is closed; without a known key it does nothing
grant execute on function public.bg_put(text, jsonb, jsonb) to anon, authenticated;
-- kept for people with an account: used by the rules of tables and of the photo storage
grant execute on function public.can_read_media(text), public.can_read_post_media(text), public.kind_points(text), public.new_invite_code(), public.dm_read_at() to authenticated;
-- "who is asking" is worked out once per question instead of once per row
do $$ declare r record; q text; w text; begin
  for r in select * from pg_policies where schemaname = 'public' loop
    q := replace(replace(r.qual, '( SELECT auth.uid() AS uid)', 'auth.uid()'), 'auth.uid()', '(select auth.uid())');
    w := replace(replace(r.with_check, '( SELECT auth.uid() AS uid)', 'auth.uid()'), 'auth.uid()', '(select auth.uid())');
    execute format('alter policy %I on public.%I', r.policyname, r.tablename) || coalesce(' using (' || q || ')', '') || coalesce(' with check (' || w || ')', '');
  end loop;
end $$;

-- =====================================================================
-- Server version: the app and the live CI check read this to see whether the newest schema.sql was run.
-- Bump it together with the app version whenever this file changes.
-- =====================================================================
create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.65' $$;
grant execute on function public.breath_schema() to anon, authenticated;
-- tell the Supabase API to see the new tables and functions straight away
notify pgrst, 'reload schema';
