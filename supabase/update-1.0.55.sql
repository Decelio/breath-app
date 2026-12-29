-- Breath: from server 1.0.54 to 1.0.55. Short, so that the Supabase editor can also save it. Only for a server that already says 1.0.54;
-- schema.sql beside this file is always complete and may be run instead. Running this twice does no harm.
do $$ begin if public.breath_schema() not in ('1.0.54', '1.0.55') then raise exception 'This server is %, run schema.sql instead', public.breath_schema(); end if; end $$;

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
revoke execute on function public.terms_accept(text) from public, anon;

create or replace function public.breath_schema() returns text language sql immutable as $$ select '1.0.55' $$;
notify pgrst, 'reload schema';
select public.breath_schema() as server_version;
