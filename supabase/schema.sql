-- Breath 1.0.2 — free Supabase backend.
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
  invite_code text unique not null default upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6)),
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

create or replace function public.my_circle()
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
