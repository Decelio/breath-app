-- Support-circle safety tests (1.0.7). Every check raises an error if it fails; the last line prints SOCIAL_RULES_OK.
-- Run after stub.sql + schema.sql:  psql -v ON_ERROR_STOP=1 -f supabase/test/social.sql
\set ON_ERROR_STOP 1
\set QUIET 1
\pset tuples_only on
create schema if not exists t; grant usage on schema t to authenticated, anon;
create or replace function t.ok(cond boolean, what text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAILED: %', what; end if; end $$;
-- runs a statement that must fail with an error containing "want"
create or replace function t.fails(stmt text, want text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then
    if position(want in sqlerrm) = 0 then raise exception 'FAILED: % gave "%" instead of "%"', stmt, sqlerrm, want; end if; return; end;
  raise exception 'FAILED: % should have failed with "%"', stmt, want;
end $$;
create or replace function t.as_user(u text) returns void language sql as $$ select set_config('request.uid', u, false) $$;
grant execute on all functions in schema t to authenticated, anon;

-- 1.0.48: names kept for Breath's own groups
do $$ declare n text; begin
  foreach n in array array['Torino-vip', 'VIP Milano', 'torinovip', 'Roma V.I.P.', 'V I P', 'Decelio club', 'تورین وی‌آی‌پی', 'تورین وی آی پی'] loop if not name_reserved(n) then raise exception 'not kept: %', n; end if; end loop;
  foreach n in array array['Vipiteno walkers', 'Vipassana', 'Turin commuters', 'پیاده‌روی تورین', 'Viva Piemonte'] loop if name_reserved(n) then raise exception 'wrongly kept: %', n; end if; end loop; end $$;
insert into auth.users values ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000b1'),('00000000-0000-0000-0000-0000000000c1'),
  ('00000000-0000-0000-0000-0000000000d1'),('00000000-0000-0000-0000-0000000000e1'),('00000000-0000-0000-0000-0000000000f1'),('00000000-0000-0000-0000-0000000000a9');
set role authenticated;

-- 1. profiles get an 8-character code the client cannot choose or change
select t.as_user('00000000-0000-0000-0000-0000000000a1');
insert into profiles (id, display_name, invite_code) values ('00000000-0000-0000-0000-0000000000a1', 'Hadi', 'AAAAAA');
select t.ok((select invite_code ~ '^[A-HJ-NP-Z2-9]{8}$' from profiles), 'code is 8 safe characters and ignores the client value');
create temp table codes as select invite_code as c from profiles;
update profiles set invite_code = 'HACKED12';
select t.ok((select invite_code from profiles) = (select c from codes), 'client cannot overwrite its code');
-- the app's upsert (on_conflict merge) keeps the code too
insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Hadi R') on conflict (id) do update set display_name = excluded.display_name;
select t.ok((select invite_code from profiles) = (select c from codes), 'profile upsert keeps the code');

-- 2. a code works only after its owner agreed to share
select t.as_user('00000000-0000-0000-0000-0000000000b1');
insert into profiles (id, display_name, shares_circle) values ('00000000-0000-0000-0000-0000000000b1', 'Sara', true);
select t.ok(join_circle((select c from codes)) is null, 'code is not usable before consent');
select t.ok((select count(*) from my_circle()) = 0, 'no link was made before consent');
select t.as_user('00000000-0000-0000-0000-0000000000a1');
update profiles set shares_circle = true;
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok(join_circle(lower(' ' || (select c from codes) || ' ')) = 'Hadi R', 'code works after consent (any case, spaces)');
select t.fails($$select join_circle((select invite_code from profiles where id = auth.uid()))$$, 'own_code');

-- 3. what supporters see follows the owner's choices; owners see no numbers about their supporters
insert into daily_steps (day, steps) values (current_date, 4000);
select t.as_user('00000000-0000-0000-0000-0000000000a1');
insert into activities (kind, km, seconds, started_at) values ('walk', 3, 2400, now() - interval '1 hour');
insert into daily_steps (day, steps) values (current_date, 7000);
select t.ok((select week_km is null and last_active is null and role = 'supporter' from my_circle()), 'owner sees no numbers about a supporter');
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select week_km = 3 and last_active is not null and role = 'member' from my_circle()), 'supporter sees km and last active by default');
select t.ok((select count(*) from circle_week()) = 2, 'weekly race shows both people');
select t.as_user('00000000-0000-0000-0000-0000000000a1');
update profiles set share_km = false, share_last = false;
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select week_km is null and last_active is null from my_circle()), 'switched-off km and last-active are hidden by the server');
select t.ok((select count(*) from circle_week() where not is_me) = 0, 'weekly race leaves out someone who hides km');
select t.ok((select count(*) from activities) = 0, 'supporter cannot read the activities table directly');
select t.ok((select count(*) from daily_steps where user_id <> auth.uid()) = 0, 'supporter cannot read others'' steps directly');
select t.ok((select count(*) from profiles) = 1, 'supporter cannot read other profiles');

-- 4. cheers: only inside a circle, at most 5 a day to the same person, dates can't be faked
select t.fails($$insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000a1', 9)$$, 'cheers_kind_check');
insert into cheers (to_user, kind) select '00000000-0000-0000-0000-0000000000a1', 1 from generate_series(1, 4);
insert into cheers (to_user, kind, created_at) values ('00000000-0000-0000-0000-0000000000a1', 2, now() - interval '3 days');
select t.fails($$insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000a1', 3)$$, 'cheer_limit');
select t.as_user('00000000-0000-0000-0000-0000000000c1');
insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000c1', 'Stranger');
select t.fails($$insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000a1', 1)$$, 'row-level security');
select t.fails($$insert into circle_links (supporter, member) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1')$$, 'permission denied');
select t.fails($$insert into cheers (from_user, to_user, kind) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 1)$$, 'row-level security');

-- 5. guessing codes: 10 tries an hour, then blocked even for a right code
select t.ok(join_circle('WRONG' || g) is null, 'wrong code ' || g) from generate_series(1, 10) g;
select t.fails($$select join_circle((select c from codes))$$, 'too_many_tries');
select t.fails($$select count(*) from join_attempts$$, 'permission denied');   -- attempt log is not readable
select t.fails($$delete from join_attempts$$, 'permission denied');
select t.fails($$select join_circle((select c from codes))$$, 'too_many_tries');   -- clearing the log yourself doesn't reset the limit

-- 6. under-18s: at most 3 supporters; an existing supporter can re-join
select t.as_user('00000000-0000-0000-0000-0000000000d1');
insert into profiles (id, display_name, age_band, shares_circle, show_on_board) values ('00000000-0000-0000-0000-0000000000d1', 'M.', '13-17', true, true);
select t.ok((select not show_on_board from profiles), 'under-18 is never on public boards');
create temp table kid as select invite_code as c from profiles;
grant select on kid to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000b1'); select t.ok(join_circle((select c from kid)) is not null, 'kid supporter 1');
select t.as_user('00000000-0000-0000-0000-0000000000e1'); select t.ok(join_circle((select c from kid)) is not null, 'kid supporter 2');
select t.as_user('00000000-0000-0000-0000-0000000000f1'); select t.ok(join_circle((select c from kid)) is not null, 'kid supporter 3');
select t.as_user('00000000-0000-0000-0000-0000000000a9'); select t.fails($$select join_circle((select c from kid))$$, 'circle_full');
select t.as_user('00000000-0000-0000-0000-0000000000f1'); select t.ok(join_circle((select c from kid)) is not null, 'existing supporter can re-join');

-- 7. removing someone and replacing the code
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select leave_circle('00000000-0000-0000-0000-0000000000b1');
select t.ok((select count(*) from my_circle()) = 0, 'owner removed the supporter');
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select count(*) from my_circle() where user_id = '00000000-0000-0000-0000-0000000000a1') = 0, 'removed supporter no longer sees the owner');
select t.as_user('00000000-0000-0000-0000-0000000000e1');
insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000d1', 1);   -- allowed while in the circle
select t.as_user('00000000-0000-0000-0000-0000000000d1');
select leave_circle('00000000-0000-0000-0000-0000000000e1');                             -- the teen removes a supporter
select t.ok((select count(*) from my_circle()) = 2, 'teen now has 2 supporters');
select t.as_user('00000000-0000-0000-0000-0000000000e1');
select t.fails($$insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000d1', 1)$$, 'row-level security');
select t.ok((select count(*) from my_circle()) = 0, 'removed supporter sees nothing');
select t.as_user('00000000-0000-0000-0000-0000000000a1');
select t.ok(rotate_invite_code() <> (select c from codes), 'new code is different');
select t.ok((select invite_code ~ '^[A-HJ-NP-Z2-9]{8}$' from profiles), 'new code has the safe format');
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok(join_circle((select c from codes)) is null, 'old code stops working');

-- 8. delete my data also clears the attempt log; anonymous visitors can't call the functions
select t.as_user('00000000-0000-0000-0000-0000000000c1');
select delete_my_data();
reset role;
select t.ok((select count(*) from join_attempts where user_id = '00000000-0000-0000-0000-0000000000c1') = 0, 'delete_my_data clears join attempts');
set role anon;
select t.fails($$select join_circle('ABC')$$, 'permission denied');
select t.fails($$select leave_circle('00000000-0000-0000-0000-0000000000a1')$$, 'permission denied');
select t.fails($$select rotate_invite_code()$$, 'permission denied');
-- 9. "Offer my support" links (1.0.8): only for people who offer support; owner becomes the clicker's supporter
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000a2'),('00000000-0000-0000-0000-0000000000b2');
set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000a2');
insert into profiles (id, display_name, offers_support) values ('00000000-0000-0000-0000-0000000000a2', 'Coach', false);
create temp table coach as select invite_code as c from profiles where id = auth.uid();
grant select on coach to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000b2');
insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000b2', 'Runner');
select t.ok(accept_support((select c from coach)) is null, 'offer link does nothing while the owner does not offer support');
select t.as_user('00000000-0000-0000-0000-0000000000a2'); update profiles set offers_support = true;
select t.as_user('00000000-0000-0000-0000-0000000000b2');
select t.ok(accept_support((select c from coach)) = 'Coach', 'offer link works once the owner offers support');
select t.ok((select role = 'supporter' and week_km is null from my_circle()), 'the coach is now my supporter, and I see no numbers about them');
select t.as_user('00000000-0000-0000-0000-0000000000a2');
select t.ok((select role = 'member' from my_circle()), 'the coach sees me as someone they support');
select t.fails($$select accept_support((select invite_code from profiles where id = auth.uid()))$$, 'own_code');
-- a teen with 2 supporters (from section 6) can accept one more, then the circle is full
select t.as_user('00000000-0000-0000-0000-0000000000d1');
select t.ok(accept_support((select c from coach)) = 'Coach', 'teen accepts a third supporter');
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000c2'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000c2');
insert into profiles (id, display_name, offers_support) values ('00000000-0000-0000-0000-0000000000c2', 'Other', true);
create temp table other as select invite_code as c from profiles where id = auth.uid(); grant select on other to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000d1');
select t.fails($$select accept_support((select c from other))$$, 'circle_full');
-- 10. Fair rankings (1.0.9): per kind by km, total by points; estimated activities never count; re-sent activities are ignored
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000e9'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000e9');
insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000e9', 'Rider');
insert into activities (client_id, kind, km, seconds, started_at, estimated) values
  ('b1', 'bike', 10, 1800, now() - interval '1 day', false),
  ('w1', 'walk', 2, 1500, now() - interval '1 day', false),
  ('b2', 'bike', 50, 7200, now() - interval '2 days', true);
insert into activities (client_id, kind, km, seconds, started_at) values ('b1', 'bike', 10, 1800, now() - interval '1 day') on conflict (user_id, client_id) do nothing;
select t.ok((select count(*) from activities) = 3, 're-sent activity is ignored');
select t.ok((select km = 10 from board(7, 'bike') where is_me), 'bike board counts only measured bike km');
select t.ok((select km = 2 from board(7, 'walk') where is_me), 'walk board counts only walks');
select t.ok((select pts = 60 from board(7, null) where is_me), 'total = 10 km bike x 4 + 2 km walk x 10 points');
select t.ok((select count(*) from board(7, 'run') where is_me) = 0, 'no row for a kind I did not do');
delete from activities where client_id = 'w1';
select t.ok((select count(*) from activities) = 2, 'an activity can be deleted by its owner');
-- 11. Friends and Guardians by search and request (1.0.9)
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000a5'),('00000000-0000-0000-0000-0000000000a6'),('00000000-0000-0000-0000-0000000000a7'),('00000000-0000-0000-0000-0000000000a8'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000a5'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000a5', 'Sara Rossi');
select t.ok(set_handle('@Sara.R') = 'sara.r', 'Breath ID is cleaned and saved');
select t.fails($$select set_handle('no spaces!')$$, 'handle_format');
select t.as_user('00000000-0000-0000-0000-0000000000a6'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000a6', 'Marco');
select t.fails($$select set_handle('sara.r')$$, 'handle_taken');
select set_handle('marco_92');
select t.as_user('00000000-0000-0000-0000-0000000000a7'); insert into profiles (id, display_name, age_band) values ('00000000-0000-0000-0000-0000000000a7', 'Teen T', '13-17');
select set_handle('teen.t');
select t.as_user('00000000-0000-0000-0000-0000000000a8'); insert into profiles (id, display_name, searchable) values ('00000000-0000-0000-0000-0000000000a8', 'Sara Hidden', false);
select set_handle('sara.hidden');
-- search as Marco (adult)
select t.as_user('00000000-0000-0000-0000-0000000000a6');
select t.ok((select count(*) from search_people('sara') where name = 'Sara Rossi') = 1, 'adult found by name');
select t.ok((select count(*) from search_people('sara.') ) = 1, 'adult found by Breath ID prefix; hidden person is not');
select t.ok((select count(*) from search_people('teen')) = 0, 'under-18 is not found by name');
select t.ok((select count(*) from search_people('teen.t')) = 1, 'under-18 is found by exact Breath ID');
select t.ok((select count(*) from search_people('sara.hidden')) = 0, 'someone hidden from search is not found even by exact ID');
select t.ok((select count(*) from search_people('s')) = 0, 'one letter returns nothing');
-- an under-18 can only search exact IDs
select t.as_user('00000000-0000-0000-0000-0000000000a7');
select t.ok((select count(*) from search_people('sara')) = 0, 'under-18 cannot browse by name');
select t.ok((select count(*) from search_people('marco_92')) = 1, 'under-18 finds an exact Breath ID');
-- friend request flow
select t.as_user('00000000-0000-0000-0000-0000000000a6');
select t.ok(send_request('00000000-0000-0000-0000-0000000000a5', 'friend') = 'sent', 'friend request sent');
select t.ok((select relation = 'sent' from search_people('sara.r')), 'search shows the request as sent');
select t.as_user('00000000-0000-0000-0000-0000000000a5');
select t.ok((select count(*) from my_requests() where incoming and kind = 'friend') = 1, 'Sara sees the incoming request');
select t.ok(answer_request((select id from my_requests() where incoming limit 1), true) = 'accepted', 'Sara accepts');
select t.ok((select count(*) from my_friends()) = 1, 'they are friends');
insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000a6', 1);   -- friends can cheer each other
-- Guardian requests, both directions
select t.ok(send_request('00000000-0000-0000-0000-0000000000a6', 'guard_me') = 'sent', 'Sara asks Marco to be her Guardian');
select t.as_user('00000000-0000-0000-0000-0000000000a6');
select t.fails($$select answer_request(gen_random_uuid(), true)$$, 'not_found');
select answer_request((select id from my_requests() where incoming and kind = 'guard_me' limit 1), true);
select t.ok((select i_guard from my_friends() where user_id = '00000000-0000-0000-0000-0000000000a5'), 'Marco is now Sara''s Guardian');
select t.ok((select role = 'member' from my_circle() where user_id = '00000000-0000-0000-0000-0000000000a5'), 'and Sara appears as someone Marco supports');
select t.ok(send_request('00000000-0000-0000-0000-0000000000a5', 'guard_you') = 'already', 'Marco is already her Guardian: no second request');
select t.as_user('00000000-0000-0000-0000-0000000000a5');
select t.ok(send_request('00000000-0000-0000-0000-0000000000a6', 'guard_me') = 'already', 'she already has him as Guardian');
-- declining, cancelling, rate of requests
select t.as_user('00000000-0000-0000-0000-0000000000a7');
select t.ok(send_request('00000000-0000-0000-0000-0000000000a6', 'friend') = 'sent', 'teen sends a request');
select cancel_request((select id from my_requests() limit 1));
select t.ok((select count(*) from my_requests()) = 0, 'request cancelled');
select send_request('00000000-0000-0000-0000-0000000000a6', 'friend');
select t.as_user('00000000-0000-0000-0000-0000000000a6');
select t.ok(answer_request((select id from my_requests() where incoming and kind = 'friend' limit 1), false) = 'declined', 'Marco declines');
select t.ok((select count(*) from my_requests() where incoming) = 0, 'declined request is gone');
select t.fails($$select * from circle_requests$$, 'permission denied');
-- blocking
select t.as_user('00000000-0000-0000-0000-0000000000a5');
select block_user('00000000-0000-0000-0000-0000000000a6');
select t.ok((select count(*) from my_friends()) = 0, 'blocking removes the friendship');
select t.ok((select count(*) from my_circle()) = 0, 'blocking removes Guardian links');
select t.as_user('00000000-0000-0000-0000-0000000000a6');
select t.ok((select count(*) from search_people('sara.r')) = 0, 'a blocked person cannot find you');
select t.fails($$select send_request('00000000-0000-0000-0000-0000000000a5', 'friend')$$, 'not_found');
select t.fails($$insert into cheers (to_user, kind) values ('00000000-0000-0000-0000-0000000000a5', 1)$$, 'row-level security');
select t.as_user('00000000-0000-0000-0000-0000000000a5'); select unblock_user('00000000-0000-0000-0000-0000000000a6');
select t.as_user('00000000-0000-0000-0000-0000000000a6');
select t.ok((select count(*) from search_people('sara.r')) = 1, 'after unblocking, search works again');
-- 12. Feed and groups (1.0.9)
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000b5'),('00000000-0000-0000-0000-0000000000b6'),('00000000-0000-0000-0000-0000000000b7'),('00000000-0000-0000-0000-0000000000b8'),('00000000-0000-0000-0000-0000000000b9'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000b5'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000b5', 'Ali');
select t.as_user('00000000-0000-0000-0000-0000000000b6'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000b6', 'Bea');
select t.as_user('00000000-0000-0000-0000-0000000000b7'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000b7', 'Cyrus');
select t.as_user('00000000-0000-0000-0000-0000000000b8'); insert into profiles (id, display_name, age_band) values ('00000000-0000-0000-0000-0000000000b8', 'Kid', '13-17');
select t.as_user('00000000-0000-0000-0000-0000000000b9'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000b9', 'Stranger');
-- Ali and Bea are friends; Ali and Kid are friends
select t.as_user('00000000-0000-0000-0000-0000000000b5'); select send_request('00000000-0000-0000-0000-0000000000b6', 'friend'); select send_request('00000000-0000-0000-0000-0000000000b8', 'friend');
select t.as_user('00000000-0000-0000-0000-0000000000b6'); select answer_request((select id from my_requests() where incoming limit 1), true);
select t.as_user('00000000-0000-0000-0000-0000000000b8'); select answer_request((select id from my_requests() where incoming limit 1), true);
-- posts to friends
select t.as_user('00000000-0000-0000-0000-0000000000b5');
create temp table pid as select post_create(null, 'bike', 8.2, 1700, 1.39, false, true, '[[[45.06,7.66],[45.07,7.67]]]'::jsonb, 'Got off two stops early!') as id;
grant select on pid to authenticated;
select t.ok((select count(*) from feed()) = 1, 'author sees own post');
select t.fails($$select post_create(null, 'bike', 1, 100, 0.1, false, false, '{"a":1}'::jsonb, 'x')$$, 'bad_route');
select t.fails($$select * from posts$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-0000000000b6');
select t.ok((select count(*) from feed() where body = 'Got off two stops early!' and commute) = 1, 'a friend sees the post');
select t.ok(post_cheer((select id from pid)), 'friend cheers');
select t.ok((select cheers = 1 and cheered from feed() where id = (select id from pid)), 'cheer counted once');
select t.ok(not post_cheer((select id from pid)), 'second tap removes the cheer');
select post_cheer((select id from pid));
select comment_add((select id from pid), 'Bravo!');
select t.ok((select count(*) from post_comments((select id from pid))) = 1, 'comment visible');
select t.as_user('00000000-0000-0000-0000-0000000000b9');
select t.ok((select count(*) from feed()) = 0, 'a stranger sees nothing');
select t.fails($$select post_cheer((select id from pid))$$, 'not_found');
select t.fails($$select comment_add((select id from pid), 'spam')$$, 'not_found');
select t.fails($$select * from post_comments((select id from pid))$$, 'not_found');
-- post author can delete a comment on their post; blocked people's comments disappear for the blocker
select t.as_user('00000000-0000-0000-0000-0000000000b5');
select t.ok((select can_delete from post_comments((select id from pid)) limit 1), 'post author may delete comments');
select block_user('00000000-0000-0000-0000-0000000000b6');
select t.ok((select count(*) from post_comments((select id from pid))) = 0, 'comments from blocked people are hidden');
select unblock_user('00000000-0000-0000-0000-0000000000b6');
select t.as_user('00000000-0000-0000-0000-0000000000b6'); select t.ok((select count(*) from feed()) = 0, 'after a block the friendship is gone (no feed)');
select send_request('00000000-0000-0000-0000-0000000000b5', 'friend');
select t.as_user('00000000-0000-0000-0000-0000000000b5'); select answer_request((select id from my_requests() where incoming limit 1), true);
-- reports: 3 different people hide a post
select report_content('post', (select id from pid), 'test');
select t.as_user('00000000-0000-0000-0000-0000000000b6'); select report_content('post', (select id from pid), 'test'); select report_content('post', (select id from pid), 'again');
select t.ok((select count(*) from feed() where id = (select id from pid)) = 1, 'two reports do not hide yet (same person counts once)');
select t.as_user('00000000-0000-0000-0000-0000000000b8'); select report_content('post', (select id from pid), 'test');
select t.as_user('00000000-0000-0000-0000-0000000000b6');
select t.ok((select count(*) from feed() where id = (select id from pid)) = 0, 'three people reporting hides the post');
-- groups: invite-only group, invites only to friends, under-18 joins only by invitation
select t.as_user('00000000-0000-0000-0000-0000000000b5');
select t.fails($$select group_create('Torino-vip', null, 'invite')$$, 'name_reserved');
-- 1.0.53: names nobody may take
select t.fails($$select group_create('Torino', null, 'invite')$$, 'name_reserved'); select t.fails($$select group_create('تهران', null, 'invite')$$, 'name_reserved'); select t.fails($$select group_create('Breath Team', null, 'invite')$$, 'name_reserved');
select t.fails($$select set_handle('breath')$$, 'name_reserved'); select t.fails($$select set_handle('Breath_Support')$$, 'name_reserved'); select t.fails($$select set_handle('support.24')$$, 'name_reserved'); select t.fails($$select set_handle('cristiano.ronaldo')$$, 'name_reserved');
select t.fails($$select set_handle('torino_official')$$, 'name_reserved'); select t.fails($$select set_handle('milano.vip')$$, 'name_reserved'); select t.fails($$select set_handle('nafas')$$, 'name_reserved');
do $$ declare n text; begin
  foreach n in array array['sofia.2911', 'breath.4821', 'hadi', 'marco.polo', 'nafas.ahmadi', 'milan.k', 'breathless', 'supporter_anna'] loop if not name_free(n, 'id') then raise exception 'ID wrongly kept: %', n; end if; end loop;
  foreach n in array array['Sofia', 'Paris', 'Nafas', 'نفس', 'Milan', 'Ronaldo', 'Hadi', 'مریم', 'Florence', 'Guido', 'Dariush', 'Adele', 'Zara'] loop if not name_free(n, 'person') then raise exception 'person wrongly kept: %', n; end if; end loop;
  foreach n in array array['Beyoncé', 'Elon Musk', 'Breath Support', 'ADMIN', 'Decelio', 'علی دایی', 'پشتیبانی'] loop if name_free(n, 'person') then raise exception 'person not kept: %', n; end if; end loop;
  foreach n in array array['Torino commuters', 'Messi fans', 'Amsterdam by foot', 'پیاده‌روی تهران'] loop if not name_free(n, 'group') then raise exception 'group wrongly kept: %', n; end if; end loop; end $$;
create temp table nm as select display_name as n from profiles where id = auth.uid();
update profiles set display_name = 'Elon Musk' where id = auth.uid(); select t.ok((select display_name from profiles where id = auth.uid()) = (select n from nm), 'a famous name is not taken over, the old one stays');
select t.fails($$select guard_end('00000000-0000-0000-0000-0000000000b6', 'x')$$, 'bad_side');
create temp table gid as select group_create('Turin commuters', 'Walk part of the way', 'invite') as id;
grant select on gid to authenticated;
select t.fails($$select group_invite((select id from gid), '00000000-0000-0000-0000-0000000000b9')$$, 'not_friend');
select group_invite((select id from gid), '00000000-0000-0000-0000-0000000000b6'); select group_invite((select id from gid), '00000000-0000-0000-0000-0000000000b8');
select t.as_user('00000000-0000-0000-0000-0000000000b8');
select t.fails($$select group_create('Teens', null, 'public')$$, 'young_public');
select t.ok((select count(*) from my_group_invites()) = 1, 'teen sees the invitation');
select group_answer((select id from my_group_invites() limit 1), true);
select t.ok((select count(*) from my_groups()) = 1, 'teen joined by invitation');
select t.as_user('00000000-0000-0000-0000-0000000000b6');
select group_answer((select id from my_group_invites() limit 1), false);
select t.ok((select count(*) from my_groups()) = 0, 'declined invitation: not a member');
select t.fails($$select group_join((select id from gid))$$, 'not_found');
-- group posts and chat are for members only
select t.as_user('00000000-0000-0000-0000-0000000000b5');
select post_create((select id from gid), 'walk', 2, 1500, 0.34, false, true, null, 'Group walk Saturday?');
select group_send((select id from gid), 'Ciao a tutti!');
select t.as_user('00000000-0000-0000-0000-0000000000b8');
select t.ok((select count(*) from feed((select id from gid))) = 1, 'member sees the group post');
select t.ok((select count(*) from feed()) = 0, 'group posts do not appear in the friends feed');
select t.ok((select count(*) from group_chat((select id from gid))) = 1, 'member reads the chat');
select group_send((select id from gid), 'Ciao!');
select t.ok((select count(*) from group_chat((select id from gid), now() - interval '1 hour')) = 2, 'chat polling with "after" works');
select t.as_user('00000000-0000-0000-0000-0000000000b9');
select t.fails($$select * from group_chat((select id from gid))$$, 'not_member');
select t.fails($$select group_send((select id from gid), 'hi')$$, 'not_member');
select t.fails($$select * from feed((select id from gid))$$, 'not_member') where false;   -- feed simply returns nothing:
select t.ok((select count(*) from feed((select id from gid))) = 0, 'non-member sees no group posts');
select t.fails($$select * from group_members_list((select id from gid))$$, 'not_member');
-- public groups: adults join freely, teens cannot even find them
select t.as_user('00000000-0000-0000-0000-0000000000b7');
create temp table pub as select group_create('Bike to work Turin', 'Public group', 'public') as id; grant select on pub to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000b6');
select t.ok((select count(*) from group_search('bike to')) = 1, 'adult finds the public group');
select group_join((select id from pub));
select t.as_user('00000000-0000-0000-0000-0000000000b8');
select t.ok((select count(*) from group_search('bike')) = 0, 'teen does not see public groups');
select t.fails($$select group_join((select id from pub))$$, 'young_public');
-- admins: owner makes an admin, admin removes a member, nobody removes the owner; owner leaving hands over the group
select t.as_user('00000000-0000-0000-0000-0000000000b7');
select group_set_admin((select id from pub), '00000000-0000-0000-0000-0000000000b6', true);
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000ba'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000ba'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000ba', 'Dee'); select group_join((select id from pub));
select t.as_user('00000000-0000-0000-0000-0000000000b6');
select group_remove((select id from pub), '00000000-0000-0000-0000-0000000000ba');
select t.ok((select count(*) from group_members_list((select id from pub))) = 2, 'admin removed a member');
select t.fails($$select group_remove((select id from pub), '00000000-0000-0000-0000-0000000000b7')$$, 'not_allowed');
select t.as_user('00000000-0000-0000-0000-0000000000b7'); select group_leave((select id from pub));
select t.as_user('00000000-0000-0000-0000-0000000000b6');
select t.ok((select role = 'owner' from my_groups() where id = (select id from pub)), 'when the owner leaves, the admin becomes owner');
select t.as_user('00000000-0000-0000-0000-0000000000b9');
select t.fails($$select group_set_admin((select id from pub), '00000000-0000-0000-0000-0000000000b9', true)$$, 'not_allowed');
select t.fails($$select group_remove((select id from pub), '00000000-0000-0000-0000-0000000000b6')$$, 'not_allowed');   -- a stranger cannot remove members
-- delete my data removes posts, comments and memberships
select t.as_user('00000000-0000-0000-0000-0000000000b5'); select delete_my_data();
select t.as_user('00000000-0000-0000-0000-0000000000b8');
select t.ok((select count(*) from feed((select id from gid))) = 0, 'deleted user''s group posts are gone');
select t.ok((select count(*) from group_members_list((select id from gid))) = 1, 'the group continues with the remaining member');
-- 13. Challenges (1.0.9)
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000c5'),('00000000-0000-0000-0000-0000000000c6'),('00000000-0000-0000-0000-0000000000c7'),('00000000-0000-0000-0000-0000000000c8'),('00000000-0000-0000-0000-0000000000c9'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000c5'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000c5', 'Coach');
select t.as_user('00000000-0000-0000-0000-0000000000c6'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000c6', 'Pal');
select t.as_user('00000000-0000-0000-0000-0000000000c7'); insert into profiles (id, display_name, age_band) values ('00000000-0000-0000-0000-0000000000c7', 'Teen G', '13-17');
select t.as_user('00000000-0000-0000-0000-0000000000c8'); insert into profiles (id, display_name, age_band) values ('00000000-0000-0000-0000-0000000000c8', 'Teen F', '13-17');
select t.as_user('00000000-0000-0000-0000-0000000000c9'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000c9', 'Nobody');
-- Coach is friends with Pal, Teen G (and is Teen G's Guardian) and Teen F (friend only)
select t.as_user('00000000-0000-0000-0000-0000000000c5'); select send_request('00000000-0000-0000-0000-0000000000c6', 'friend'); select send_request('00000000-0000-0000-0000-0000000000c7', 'friend'); select send_request('00000000-0000-0000-0000-0000000000c8', 'friend'); select send_request('00000000-0000-0000-0000-0000000000c7', 'guard_you');
select t.as_user('00000000-0000-0000-0000-0000000000c6'); select answer_request((select id from my_requests() where incoming limit 1), true);
select t.as_user('00000000-0000-0000-0000-0000000000c7'); select answer_request(id, true) from my_requests() where incoming;
select t.as_user('00000000-0000-0000-0000-0000000000c8'); select answer_request((select id from my_requests() where incoming limit 1), true);
select t.as_user('00000000-0000-0000-0000-0000000000c5');
select t.fails($$select challenge_create('together', 'Ride', null, null, null, null, null, null, null)$$, 'meet_at_needed');
select t.fails($$select challenge_create('distance', 'Far', null, 10, null, null, now() + interval '200 days', null, null)$$, 'challenges_check');
select t.fails($$select challenge_create('together', 'Yesterday ride', null, null, now() - interval '1 day', null, null, null, null)$$, 'past_date');
select t.fails($$select challenge_create('distance', 'Old goal', null, 10, null, null, now() - interval '2 days', null, null)$$, 'past_date');
create temp table ch as select challenge_create('together', 'Saturday ride', 'bike', null, now() + interval '2 days', 'Piazza Castello', now() + interval '3 days', null,
  array['00000000-0000-0000-0000-0000000000c6', '00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000c8', '00000000-0000-0000-0000-0000000000c9']::uuid[]) as id;
grant select on ch to authenticated;
select t.ok((select count(*) from challenge_board((select id from ch))) = 3, 'invited: creator + friend + the teen they guard (not the stranger, not the teen they don''t guard)');
select t.ok((select count(*) from challenge_board((select id from ch)) where user_id = '00000000-0000-0000-0000-0000000000c8') = 0, 'a teen is not invited to a meetup by a non-Guardian');
create temp table cd as select challenge_create('distance', '50 km by bike', 'bike', 50, null, null, now() + interval '7 days', null, array['00000000-0000-0000-0000-0000000000c6', '00000000-0000-0000-0000-0000000000c8']::uuid[]) as id;
grant select on cd to authenticated;
select t.ok((select count(*) from challenge_board((select id from cd)) where user_id = '00000000-0000-0000-0000-0000000000c8') = 1, 'a teen friend can join a distance goal');
-- Pal accepts and rides; walks and estimated rides don't count
select t.as_user('00000000-0000-0000-0000-0000000000c6');
select t.ok((select my_status = 'invited' from my_challenges() where id = (select id from cd)), 'Pal sees the invitation');
select challenge_answer((select id from cd), true);
insert into activities (client_id, kind, km, seconds, started_at, estimated) values ('cb1', 'bike', 12, 2400, now(), false), ('cb2', 'bike', 30, 3600, now(), true), ('cw1', 'walk', 3, 2000, now(), false);
select t.ok((select my_km = 12 from my_challenges() where id = (select id from cd)), 'only measured bike km count');
select t.ok((select total_km = 12 and joined = 2 from my_challenges() where id = (select id from cd)), 'total and joined count');
select challenge_answer((select id from ch), false);
select t.ok((select count(*) from my_challenges() where id = (select id from ch)) = 0, 'a declined challenge disappears');
select t.fails($$select challenge_invite((select id from cd), '00000000-0000-0000-0000-0000000000c9')$$, 'not_friend');
select challenge_delete((select id from cd));
select t.ok((select count(*) from my_challenges() where id = (select id from cd)) = 1, 'only the creator can delete');
select t.as_user('00000000-0000-0000-0000-0000000000c9');
select t.fails($$select * from challenge_board((select id from cd))$$, 'not_found');
select t.fails($$select * from challenges$$, 'permission denied');
-- a group challenge invites every member
select t.as_user('00000000-0000-0000-0000-0000000000c5');
create temp table cg as select group_create('Coach club', null, 'invite') as id; grant select on cg to authenticated;
select group_invite((select id from cg), '00000000-0000-0000-0000-0000000000c6');
select t.as_user('00000000-0000-0000-0000-0000000000c6'); select group_answer((select id from my_group_invites() limit 1), true);
select t.as_user('00000000-0000-0000-0000-0000000000c5');
create temp table cgc as select challenge_create('distance', 'Club 100 km', null, 100, null, null, now() + interval '30 days', (select id from cg), null) as id; grant select on cgc to authenticated;
select t.ok((select count(*) from challenge_board((select id from cgc))) = 2, 'group challenge invited the group');
select t.ok((select group_name = 'Coach club' from my_challenges() where id = (select id from cgc)), 'the group name is shown');
select challenge_delete((select id from cd));
select t.ok((select count(*) from my_challenges() where id = (select id from cd)) = 0, 'creator deleted the challenge');
-- 14. Profiles, notifications, nudges, direct messages (1.0.10)
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000d5'),('00000000-0000-0000-0000-0000000000d6'),('00000000-0000-0000-0000-0000000000d7'),('00000000-0000-0000-0000-0000000000d8'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000d5'); insert into profiles (id, display_name, phone, phone_vis, avatar) values ('00000000-0000-0000-0000-0000000000d5', 'Gina', '+39 333 1234567', 'friends', 'data:image/jpeg;base64,AAAA');
select t.as_user('00000000-0000-0000-0000-0000000000d6'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000d6', 'Leo');
select t.as_user('00000000-0000-0000-0000-0000000000d7'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000d7', 'Stranger');
select t.as_user('00000000-0000-0000-0000-0000000000d8'); insert into profiles (id, display_name, age_band) values ('00000000-0000-0000-0000-0000000000d8', 'Teen L', '13-17');
-- a request makes a notification for the receiver; accepting tells the sender
select t.as_user('00000000-0000-0000-0000-0000000000d5'); select send_request('00000000-0000-0000-0000-0000000000d6', 'friend');
select t.as_user('00000000-0000-0000-0000-0000000000d6'); select t.ok((select count(*) from my_notifications() where type = 'friend' and actor = '00000000-0000-0000-0000-0000000000d5') = 1, 'friend request notifies the receiver');
select t.ok((select count(*) from my_notifications() where not read) = 1, 'one unread notification');
select answer_request((select id from my_requests() where incoming limit 1), true);
select notifications_read(); select t.ok((select count(*) from my_notifications() where not read) = 0, 'mark all read');
select t.as_user('00000000-0000-0000-0000-0000000000d5'); select t.ok((select count(*) from my_notifications() where type = 'accepted') = 1, 'accepting tells the sender');
select t.fails($$select * from notifications$$, 'permission denied');
select t.fails($$select notify('00000000-0000-0000-0000-0000000000d6', 'nudge', '00000000-0000-0000-0000-0000000000d5', null)$$, 'permission denied');
-- profile: friends see photo, phone, stats; strangers see none of it
select t.as_user('00000000-0000-0000-0000-0000000000d6');
select t.ok((select avatar is not null and phone = '+39 333 1234567' and total_km is null and activities is null and friend from profile_view('00000000-0000-0000-0000-0000000000d5')), 'a friend sees photo and phone, not the activities');
select t.as_user('00000000-0000-0000-0000-0000000000d7');
select t.ok((select avatar is null and phone is null and total_km is null and not linked from profile_view('00000000-0000-0000-0000-0000000000d5')), 'a stranger sees only the name');
select t.fails($$select dm_send('00000000-0000-0000-0000-0000000000d5', 'hi')$$, 'not_friend');
select t.as_user('00000000-0000-0000-0000-0000000000d5'); update profiles set avatar_vis = 'nobody', phone_vis = 'nobody', stats_vis = 'nobody' where id = '00000000-0000-0000-0000-0000000000d5';
select t.as_user('00000000-0000-0000-0000-0000000000d6');
select t.ok((select avatar is null and phone is null and week_km is null from profile_view('00000000-0000-0000-0000-0000000000d5')), 'hidden photo, phone and stats stay hidden from friends');
select t.fails($$update profiles set phone = 'abc' where id = auth.uid()$$, 'phone_check');
-- direct messages between friends
select dm_send('00000000-0000-0000-0000-0000000000d5', 'Ciao Gina, walk tomorrow?');
select t.fails($$select dm_send('00000000-0000-0000-0000-0000000000d5', '')$$, 'dm_messages_content');
select t.as_user('00000000-0000-0000-0000-0000000000d5');
select t.ok((select count(*) from my_notifications() where type = 'dm') = 1, 'a message notifies');
select t.ok((select unread from dm_list() where other = '00000000-0000-0000-0000-0000000000d6') = 1, 'conversation list shows one unread');
select t.ok((select count(*) from dm_thread('00000000-0000-0000-0000-0000000000d6')) = 1, 'thread has the message');
select t.ok((select unread from dm_list() where other = '00000000-0000-0000-0000-0000000000d6') = 0, 'reading the thread marks it read');
select dm_send('00000000-0000-0000-0000-0000000000d6', 'Sure!'); select dm_send('00000000-0000-0000-0000-0000000000d6', 'At 8?');
select t.as_user('00000000-0000-0000-0000-0000000000d6'); select t.ok((select count(*) from my_notifications() where type = 'dm' and not read) = 1, 'messages in a row make one notification, not many');
select t.fails($$select * from dm_messages$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-0000000000d7'); select t.ok((select count(*) from dm_thread('00000000-0000-0000-0000-0000000000d5')) = 0, 'a stranger cannot read anyone''s thread');
-- reporting a message hides it for the reporter; blocking stops messages
select t.as_user('00000000-0000-0000-0000-0000000000d6'); select report_content('dm', (select id from dm_thread('00000000-0000-0000-0000-0000000000d5') where not mine limit 1), 'rude');
select t.ok((select count(*) from dm_thread('00000000-0000-0000-0000-0000000000d5') where not mine) = 1, 'reported message is hidden');
select block_user('00000000-0000-0000-0000-0000000000d5');
select t.fails($$select dm_send('00000000-0000-0000-0000-0000000000d5', 'hello?')$$, 'not_friend');
select t.as_user('00000000-0000-0000-0000-0000000000d5'); select t.fails($$select dm_send('00000000-0000-0000-0000-0000000000d6', 'hello?')$$, 'not_friend');
-- nudges: only a Guardian, at most once every 6 hours
select t.as_user('00000000-0000-0000-0000-0000000000d8'); select send_request('00000000-0000-0000-0000-0000000000d6', 'guard_me');
select t.as_user('00000000-0000-0000-0000-0000000000d6'); select answer_request((select id from my_requests() where incoming limit 1), true);
select nudge('00000000-0000-0000-0000-0000000000d8');
select t.fails($$select nudge('00000000-0000-0000-0000-0000000000d8')$$, 'too_many_tries');
select t.as_user('00000000-0000-0000-0000-0000000000d7'); select t.fails($$select nudge('00000000-0000-0000-0000-0000000000d8')$$, 'not_guardian');
select t.as_user('00000000-0000-0000-0000-0000000000d8'); select t.ok((select count(*) from my_notifications() where type = 'nudge') = 1, 'the teen gets the nudge');
select t.ok((select avatar is null from profile_view('00000000-0000-0000-0000-0000000000d6')), 'Guardian has no photo, so none is shown');
select dm_send('00000000-0000-0000-0000-0000000000d6', 'thanks for the nudge');
-- push tokens are private and deleting my data removes messages and notifications
select push_register(repeat('x', 40));
select t.fails($$select push_register('short')$$, 'bad_token');
select t.fails($$select * from push_tokens$$, 'permission denied');
select delete_my_data();
reset role;
select t.ok((select count(*) from dm_messages where '00000000-0000-0000-0000-0000000000d8' in (sender, recipient)) = 0, 'delete my data removes messages');
select t.ok((select count(*) from notifications where '00000000-0000-0000-0000-0000000000d8' in (user_id, actor)) = 0, 'delete my data removes notifications');
select t.ok((select count(*) from push_tokens where user_id = '00000000-0000-0000-0000-0000000000d8') = 0, 'delete my data removes push tokens');
set role authenticated;
set role anon;
select t.fails($$select * from my_challenges()$$, 'permission denied');
select t.fails($$select * from feed()$$, 'permission denied');
select t.fails($$select search_people('sara')$$, 'permission denied');
select t.fails($$select accept_support('ABC')$$, 'permission denied');
reset role; set role authenticated;
-- 15. Messenger-style chat, group links, push diagnostics (1.0.13)
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000f5'),('00000000-0000-0000-0000-0000000000f6'),('00000000-0000-0000-0000-0000000000f7'),('00000000-0000-0000-0000-0000000000f8'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f5'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000f5', 'Mia');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000f6', 'Noa');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000f7', 'Outsider');
select t.as_user('00000000-0000-0000-0000-0000000000f8'); insert into profiles (id, display_name, age_band) values ('00000000-0000-0000-0000-0000000000f8', 'Teen M', '13-17');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select send_request('00000000-0000-0000-0000-0000000000f6', 'friend');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select answer_request((select id from my_requests() where incoming limit 1), true);
create temp table m1 as select dm_post('00000000-0000-0000-0000-0000000000f5', 'Ride at 8?') as id; grant select on m1 to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f5');
select t.ok((select count(*) from dm_thread2('00000000-0000-0000-0000-0000000000f6')) = 1, 'thread2 shows the message');
create temp table m2 as select dm_post('00000000-0000-0000-0000-0000000000f6', 'Yes!', (select id from m1)) as id; grant select on m2 to authenticated;
select t.ok((select reply_body from dm_thread2('00000000-0000-0000-0000-0000000000f6') where id = (select id from m2)) = 'Ride at 8?', 'a reply carries the quoted text');
select t.ok((select reply_mine from dm_thread2('00000000-0000-0000-0000-0000000000f6') where id = (select id from m2)) = false, 'the quote says whose message it was');
select dm_post('00000000-0000-0000-0000-0000000000f6', '', null, 'image', '00000000-0000-0000-0000-0000000000f5/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg');
select t.ok((select last_kind from dm_chats() where other = '00000000-0000-0000-0000-0000000000f6') = 'image', 'chat list knows the last message is a photo');
select t.fails($$select dm_post('00000000-0000-0000-0000-0000000000f6', '', null, 'image', '00000000-0000-0000-0000-0000000000f6/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg')$$, 'bad_media');
select t.fails($$select dm_post('00000000-0000-0000-0000-0000000000f6', '', null, 'image', '../etc/passwd')$$, 'bad_media');
select t.fails($$select dm_post('00000000-0000-0000-0000-0000000000f6', '')$$, 'dm_messages_content');
select t.ok(can_read_media('00000000-0000-0000-0000-0000000000f5/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg'), 'sender can read the photo');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok(can_read_media('00000000-0000-0000-0000-0000000000f5/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg'), 'receiver can read the photo');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok(not can_read_media('00000000-0000-0000-0000-0000000000f5/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg'), 'a stranger cannot read the photo');
select t.fails($$select dm_post('00000000-0000-0000-0000-0000000000f5', 'hi')$$, 'not_friend');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select dm_delete((select id from m1)); select t.ok((select count(*) from dm_thread2('00000000-0000-0000-0000-0000000000f6') where id = (select id from m1)) = 1, 'only the sender can delete a message');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select dm_delete((select id from m1)); select t.ok((select count(*) from dm_thread2('00000000-0000-0000-0000-0000000000f5') where id = (select id from m1)) = 0, 'the sender deletes for both');
-- group link
select t.as_user('00000000-0000-0000-0000-0000000000f5');
create temp table g15 as select group_create('Tram walkers', null, 'invite') as id; grant select on g15 to authenticated;
create temp table c15 as select group_link((select id from g15)) as c; grant select on c15 to authenticated;
select t.ok((select c from c15) ~ '^[A-HJ-NP-Z2-9]{8}$', 'group link code is 8 safe characters');
select t.ok(group_link((select id from g15)) = (select c from c15), 'the link stays the same');
select t.as_user('00000000-0000-0000-0000-0000000000f7');
select t.fails($$select group_link((select id from g15))$$, 'not_member');
select t.ok((select name from group_by_code(lower((select c from c15)))) = 'Tram walkers', 'anyone with the code sees the group name first');
select t.ok(group_join_code((select c from c15)) = (select id from g15), 'joining with the code works');
select t.fails($$select group_link_new((select id from g15))$$, 'not_allowed');
select group_post((select id from g15), 'Hello all');
select t.ok((select count(*) from group_chat2((select id from g15))) = 1, 'group chat2 shows the message');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select unread from group_chats() where id = (select id from g15)) = 1, 'the group shows one unread message');
select group_read((select id from g15)); select t.ok((select unread from group_chats() where id = (select id from g15)) = 0, 'opening the chat marks it read');
select t.ok((select last_body from group_chats() where id = (select id from g15)) = 'Hello all', 'chats list shows the last message');
select t.as_user('00000000-0000-0000-0000-0000000000f8'); select t.fails($$select group_join_code((select c from c15))$$, 'young_link');
select t.fails($$select group_join_code('ZZZZZZZZ')$$, 'not_found');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok(group_link_new((select id from g15)) <> (select c from c15), 'an admin can renew the link');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.fails($$select group_join_code((select c from c15))$$, 'not_found');
-- 1.0.14: edit, inviter becomes the first Guardian
select t.as_user('00000000-0000-0000-0000-0000000000f5');
create temp table m3 as select dm_post('00000000-0000-0000-0000-0000000000f6', 'Meet at 7') as id; grant select on m3 to authenticated;
select dm_edit((select id from m3), 'Meet at 8');
select t.ok((select body from dm_thread2('00000000-0000-0000-0000-0000000000f6') where id = (select id from m3)) = 'Meet at 8', 'my message can be edited');
select t.ok((select edited_at is not null from dm_thread2('00000000-0000-0000-0000-0000000000f6') where id = (select id from m3)), 'an edit is marked');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.fails($$select dm_edit((select id from m3), 'hacked')$$, 'not_allowed');
reset role; insert into auth.users values ('00000000-0000-0000-0000-0000000000fa'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000fa'); insert into profiles (id, display_name) values ('00000000-0000-0000-0000-0000000000fa', 'Newbie');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select set_handle('noa.k');
select t.as_user('00000000-0000-0000-0000-0000000000fa');
select t.fails($$select accept_inviter('nobody.here')$$, 'not_found');
select t.ok(accept_inviter('@Noa.K') = 'Noa', 'whoever invited me can be entered by Breath ID');
select t.ok((select guards_me from my_friends() where user_id = '00000000-0000-0000-0000-0000000000f6'), 'the inviter is my friend and my Guardian');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok(exists (select 1 from my_notifications() where type = 'accepted' and actor = '00000000-0000-0000-0000-0000000000fa'), 'the inviter is told');
-- 1.0.15: Tiny Tree AI allowance (20 a day)
select t.as_user('00000000-0000-0000-0000-0000000000f7');
do $q$ begin for i in 1..20 loop perform assistant_take(); end loop; end $q$;
select t.fails($$select assistant_take()$$, 'quota');
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- 1.0.16: mute a chat
select t.as_user('00000000-0000-0000-0000-0000000000f6');
select chat_mute('dm:00000000-0000-0000-0000-0000000000f5', null);
select t.ok((select count(*) from my_mutes() where chat = 'dm:00000000-0000-0000-0000-0000000000f5') = 1, 'a chat can be muted');
select chat_mute('dm:00000000-0000-0000-0000-0000000000f5', 0);
select t.ok((select count(*) from my_mutes()) = 0, 'and unmuted');
select t.fails($$select chat_mute('anything', 8)$$, 'chat_mutes_chat_check');
select t.fails($$select is_muted(auth.uid(), 'x')$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- 1.0.17: a friend's recent activities (never for strangers)
select t.as_user('00000000-0000-0000-0000-0000000000fa'); insert into activities (kind, km, seconds) values ('walk', 2, 1500);
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from friend_activities('00000000-0000-0000-0000-0000000000fa', 30)) = 1 and (select total_km = 2 from profile_view('00000000-0000-0000-0000-0000000000fa')), 'a Guardian does');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok((select count(*) from friend_activities('00000000-0000-0000-0000-0000000000fa', 30)) = 0, 'a stranger sees none');
select t.as_user('00000000-0000-0000-0000-0000000000fa'); update profiles set stats_vis = 'nobody' where id = auth.uid();
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from friend_activities('00000000-0000-0000-0000-0000000000fa', 30)) = 0, 'hidden stats hide the activities too');
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- 1.0.18: message info, read receipts, reactions, pinned message
select t.as_user('00000000-0000-0000-0000-0000000000f6');
create temp table m9 as select dm_post('00000000-0000-0000-0000-0000000000f5', 'Seen?') as id; grant select on m9 to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select count(*) from dm_thread2('00000000-0000-0000-0000-0000000000f6');
select t.as_user('00000000-0000-0000-0000-0000000000f6');
select t.ok((select count(*) from msg_info('dm', (select id from m9))) = 1 and (select seen_at from msg_info('dm', (select id from m9))) is not null, 'the sender sees when the friend read it');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.fails($$select * from msg_info('dm', (select id from m9))$$, 'not_allowed');
select set_read_receipts(false);
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from msg_info('dm', (select id from m9))) = 0, 'no seen time when the reader turned receipts off');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select set_read_receipts(true);
select msg_react('dm', (select id from m9), '🌿');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select n from msg_reactions_of('dm', array[(select id from m9)])) = 1, 'a reaction is shown to both');
select t.fails($$select msg_react('dm', (select id from m9), '💩')$$, 'msg_reactions_emoji_check');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.fails($$select msg_react('dm', (select id from m9), '👍')$$, 'not_allowed');
select t.ok((select count(*) from msg_reactions_of('dm', array[(select id from m9)])) = 0, 'outsiders see no reactions');
select t.as_user('00000000-0000-0000-0000-0000000000c5');
create temp table gm as select group_post((select id from cg), 'Pin me') as id; grant select on gm to authenticated;
select group_pin((select id from cg), (select id from gm));
select t.as_user('00000000-0000-0000-0000-0000000000c6');
select t.ok((select body from group_pinned((select id from cg))) = 'Pin me', 'members see the pinned message');
select group_pin((select id from cg), null); select t.ok((select count(*) = 0 from group_pinned((select id from cg))), 'in a private group every member may pin'); reset role; update groups set visibility = 'public' where id = (select id from cg); set role authenticated; select t.as_user('00000000-0000-0000-0000-0000000000c6'); select t.fails($$select group_pin((select id from cg), null)$$, 'not_admin'); reset role; update groups set visibility = 'invite' where id = (select id from cg); set role authenticated; select t.as_user('00000000-0000-0000-0000-0000000000c6');
select group_read((select id from cg));
select t.as_user('00000000-0000-0000-0000-0000000000c5');
select t.ok((select count(*) from msg_info('g', (select id from gm))) = 1, 'the author sees who in the group has seen it');
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- 1.0.19: pages, post visibility, follow, reshare, moderation   (f5 Mia adult + public, f6 Noa friend, f7 Outsider adult, f8 teen)
select t.as_user('00000000-0000-0000-0000-0000000000f5'); update profiles set age_band = '25-34', handle = 'mia_page' where id = auth.uid();
select t.as_user('00000000-0000-0000-0000-0000000000f7'); update profiles set age_band = '25-34' where id = auth.uid();
select t.as_user('00000000-0000-0000-0000-0000000000f8'); select t.fails($$select page_save(true, 'hi')$$, 'adults_only');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.fails($$select page_save(true, 'no age given')$$, 'adults_only');
select t.as_user('00000000-0000-0000-0000-0000000000f5');
select t.fails($$select post_new('{"kind":"walk","km":2,"seconds":1200,"visibility":"public"}')$$, 'page_not_public');
select page_save(true, 'Walking Turin');
create temp table pp as select post_new('{"kind":"walk","km":2,"seconds":1200,"co2_kg":0.3,"visibility":"public","body":"public walk"}') as pub, post_new('{"kind":"walk","km":3,"seconds":1200,"visibility":"friends"}') as fr, post_new('{"kind":"bike","km":4,"seconds":1200,"visibility":"me"}') as me; grant select on pp to authenticated;
select t.fails($$select post_new('{"kind":"walk","photo":"00000000-0000-0000-0000-0000000000f6/00000000-0000-0000-0000-000000000001.jpg"}')$$, 'bad_photo');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from page_posts('00000000-0000-0000-0000-0000000000f5') x where x->>'id' in (select pub::text from pp union select fr::text from pp union select me::text from pp)) = 2, 'a friend sees public + friends, not only-me');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok((select count(*) from page_posts('00000000-0000-0000-0000-0000000000f5')) = 1, 'a stranger sees only the public post');
select t.ok((select count(*) from feed2()) = 0 and (select count(*) from feed()) = 0, 'public posts of strangers do not appear in the feed by themselves');
select t.ok((page_view('00000000-0000-0000-0000-0000000000f5')->>'public')::boolean and page_view('00000000-0000-0000-0000-0000000000f5')->>'bio' = 'Walking Turin', 'the public page opens');
select follow_set('00000000-0000-0000-0000-0000000000f5', true); select t.ok((select count(*) from feed2()) = 1, 'following brings the public post into the feed');
select post_cheer((select pub from pp)); select comment_add((select pub from pp), 'Nice');
select t.fails($$select comment_add((select fr from pp), 'x')$$, 'not_found');
select t.fails($$select post_new(jsonb_build_object('reshare_of', (select fr from pp)))$$, 'not_public');
create temp table rs as select post_new(jsonb_build_object('reshare_of', (select pub from pp), 'body', 'look')) as id; grant select on rs to authenticated;
select t.ok((select post_get(id)->'orig'->>'body' from rs) = 'public walk', 'a reshare carries the original');
select t.fails($$select * from mod_queue()$$, 'not_moderator');
select t.as_user('00000000-0000-0000-0000-0000000000f8'); select t.ok((select count(*) from page_posts('00000000-0000-0000-0000-0000000000f5')) = 1, 'a teen can look at a public page');
select t.fails($$select post_new(jsonb_build_object('kind','walk','photo', auth.uid()::text || '/00000000-0000-0000-0000-000000000001.jpg'))$$, 'adults_only'); select t.fails($$select post_cheer((select pub from pp))$$, 'adults_only'); select t.fails($$select comment_add((select pub from pp), 'hey')$$, 'adults_only'); select t.fails($$select follow_set('00000000-0000-0000-0000-0000000000f5', true)$$, 'adults_only');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select count(*) from my_notifications() where type in ('follow', 'reshare')) = 2, 'follow and reshare are announced');
select t.ok((page_view('00000000-0000-0000-0000-0000000000f5')->>'followers')::int = (select count(*) from my_follow_list('followers')) and (select count(*) from my_follow_list('followers')) = 1 + (select count(*) from my_friends()), 'followers are counted, friends too');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select report_content('post', (select pub from pp), 'spam');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select report_content('post', (select pub from pp), 'spam');
reset role; insert into moderators values ('00000000-0000-0000-0000-0000000000fa'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000fa'); select t.ok((select count(*) from mod_queue() q where q->>'target' = 'post' and (q->>'reports')::int = 2) = 1, 'the moderator sees the reported post');
select t.fails($$select mod_decide('post', (select pub from pp), 'remove')$$, 'reason_needed');
select mod_decide('post', (select pub from pp), 'suspend', 'Advertising');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok((select count(*) from page_posts('00000000-0000-0000-0000-0000000000f5')) = 0, 'removed and suspended: nothing public any more');
select t.ok((select post_get(id)->'orig'->>'gone' from rs) = 'true', 'a reshare of a removed post shows nothing of it');
select t.ok((select count(*) from my_notifications() where type = 'mod_done') = 1, 'the reporter hears back');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select mod_notice(ref)->>'reason' from my_notifications() where type = 'mod_removed') = 'Advertising', 'the author is told why');
select t.fails($$select post_new('{"kind":"walk","km":1,"seconds":600}')$$, 'suspended');
reset role; delete from suspensions; delete from content_reports; set role authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- 1.0.20: gallery, comment replies and likes, polls, stickers, requests, care nudges   (f5 Mia public, f6 Noa friend, f7 Outsider adult, f8 teen)
select t.as_user('00000000-0000-0000-0000-0000000000f5');
select page_photos_set(array['00000000-0000-0000-0000-0000000000f5' || '/00000000-0000-0000-0000-000000000011.jpg']);
select t.fails($$select page_photos_set(array['00000000-0000-0000-0000-0000000000f6/00000000-0000-0000-0000-000000000011.jpg'])$$, 'bad_photo');
create temp table p20 as select post_new(jsonb_build_object('visibility', 'public', 'body', 'week', 'kind', 'walk', 'km', 12, 'seconds', 7200, 'extra', '{"n":3}'::jsonb, 'photos', jsonb_build_array('00000000-0000-0000-0000-0000000000f5' || '/00000000-0000-0000-0000-000000000012.jpg', '00000000-0000-0000-0000-0000000000f5' || '/00000000-0000-0000-0000-000000000013.jpg'))) as id; grant select on p20 to authenticated;
select t.ok((select jsonb_array_length(post_get(id)->'photos') = 2 and post_get(id)->'extra'->>'n' = '3' from p20), 'several photos and activities in one post');
select post_new('{"visibility":"friends","body":"only words"}'); select t.fails($$select post_new('{"visibility":"friends"}')$$, 'empty_post');
select post_edit(id, 'my week') from p20;
select post_arrange(id, array['00000000-0000-0000-0000-0000000000f5/00000000-0000-0000-0000-000000000013.jpg', '00000000-0000-0000-0000-0000000000f5/00000000-0000-0000-0000-000000000012.jpg'], 9) from p20;
select t.ok((select post_get(id)->'photos'->>0 like '%13.jpg' and post_get(id)->>'photo' like '%13.jpg' and post_get(id)->'extra'->>'ra' = '2' and post_get(id)->'extra'->>'n' = '3' from p20), 'photos and route change places');
select t.fails($$select post_arrange((select id from p20), array['00000000-0000-0000-0000-0000000000f5/00000000-0000-0000-0000-000000000013.jpg'], 0)$$, 'bad_photo');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok(jsonb_array_length(page_view('00000000-0000-0000-0000-0000000000f5')->'photos') = 1 and can_read_post_media('00000000-0000-0000-0000-0000000000f5/00000000-0000-0000-0000-000000000011.jpg') and can_read_post_media('00000000-0000-0000-0000-0000000000f5/00000000-0000-0000-0000-000000000013.jpg'), 'a public page shows its gallery');
select t.fails($$select post_edit((select id from p20), 'x')$$, 'not_allowed');
select t.fails($$select post_arrange((select id from p20), array['x'], 0)$$, 'not_allowed');
create temp table c20 as select comment_new((select id from p20), 'first') as id; grant select on c20 to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select comment_new((select id from p20), 'reply', (select id from c20)); select t.ok(comment_like((select id from c20)), 'a comment can be liked');
select t.ok((select count(*) from post_comments2((select id from p20)) c where c->>'parent' = (select id::text from c20)) = 1 and (select (c->>'likes')::int from post_comments2((select id from p20)) c where c->>'id' = (select id::text from c20)) = 1, 'replies and likes come back');
select post_cheer((select id from p20)); select t.ok((select count(*) from post_likers((select id from p20))) = 1, 'who liked');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok((select count(*) from my_notifications() where type = 'comment_reply') = 1, 'a reply is announced');
select t.as_user('00000000-0000-0000-0000-0000000000f8'); select t.fails($$select comment_like((select id from c20))$$, 'adults_only'); select t.fails($$select page_photos_set(array[auth.uid()::text || '/00000000-0000-0000-0000-000000000011.jpg'])$$, 'adults_only');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); create temp table g20 as select group_create('Polls', null, 'invite') as id; grant select on g20 to authenticated;
select t.fails($$select group_post((select id from g20), 'no json', null, 'poll')$$, 'bad_poll');
create temp table m20 as select group_post((select id from g20), '{"q":"When?","o":["Sat","Sun"]}', null, 'poll') as id; grant select on m20 to authenticated;
select poll_vote((select id from m20), 1); select poll_vote((select id from m20), 0); select t.ok((select count(*) = 1 and bool_and(opt = 0 and mine) from polls_of(array[(select id from m20)])), 'one vote each, it can change');
select t.fails($$select poll_vote((select id from m20), 5)$$, 'bad_poll');
select group_post((select id from g20), 'happy', null, 'sticker'); select dm_post('00000000-0000-0000-0000-0000000000f6', 'happy', null, 'sticker');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.fails($$select poll_vote((select id from m20), 1)$$, 'not_found');
select t.fails($$select nudge_care('00000000-0000-0000-0000-0000000000f5', 'water')$$, 'not_guardian');
select send_request('00000000-0000-0000-0000-0000000000f5', 'guard_you'); select t.ok(send_request('00000000-0000-0000-0000-0000000000f5', 'guard_you') = 'waiting', 'the same request is not sent twice');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select answer_request((select id from my_requests() where kind = 'guard_you' and incoming limit 1), true);
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok(send_request('00000000-0000-0000-0000-0000000000f5', 'guard_you') = 'already', 'already a Guardian'); select nudge_care('00000000-0000-0000-0000-0000000000f5', 'water'); select nudge_care('00000000-0000-0000-0000-0000000000f5', 'sit'); select t.fails($$select nudge_care('00000000-0000-0000-0000-0000000000f5', 'water')$$, 'too_many_tries');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select count(*) from my_notifications() where type in ('nudge_water', 'nudge_sit')) = 2, 'care nudges arrive'); select set_insights(true);
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select send_request('00000000-0000-0000-0000-0000000000f7', 'guard_me');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok(send_request('00000000-0000-0000-0000-0000000000f6', 'guard_you') = 'accepted', 'a matching request is accepted straight away');
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- mentions: f5 (public page), f6 a friend of f5, f7 its Guardian, f8 a minor
select set_handle('m.five');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select set_handle('m.six'); select t.as_user('00000000-0000-0000-0000-0000000000f7'); select set_handle('m.seven'); select t.as_user('00000000-0000-0000-0000-0000000000f8'); select set_handle('m.eight');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select relation from mention_suggest('') order by 1 limit 1) = 'friend' and (select count(*) from mention_suggest('')) >= 1, 'an empty @ suggests friends');
select t.ok((select handle from mention_suggest('m.si') limit 1) = 'm.six', 'suggestions follow the letters');
create temp table p22 as select post_new('{"body":"walk with @m.six. and mail a@m.seven","visibility":"friends"}'::jsonb) as id; grant select on p22 to authenticated;
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from my_notifications() where type = 'mention' and ref = (select id from p22)) = 1, 'a mention in a post is announced');
select t.as_user('00000000-0000-0000-0000-0000000000f7'); select t.ok((select count(*) from my_notifications() where type = 'mention' and ref = (select id from p22)) = 0, 'an e-mail address is not a mention');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); create temp table g22 as select group_create('Mention', null, 'invite') as id; grant select on g22 to authenticated;
select group_post((select id from g22), 'hello @m.six @m.nobody');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from my_notifications() where type = 'mention_g' and ref = (select id from g22)) = 0, 'someone outside the group hears nothing');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select not sees from mention_suggest('m.six', (select id from g22)) limit 1), 'the list says who cannot see the group');
reset role; insert into group_members(group_id, user_id) values ((select id from g22), '00000000-0000-0000-0000-0000000000f6');
set role authenticated; select t.as_user('00000000-0000-0000-0000-0000000000f5'); select group_post((select id from g22), 'hello @m.six, and @M.SIX again'); select group_post((select id from g22), '@m.six');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from my_notifications() where type = 'mention_g' and ref = (select id from g22)) = 1, 'a member is told once');
select t.fails($$select mention_tell('@m.five', 'mention', null)$$, 'permission denied');
select set_mention_all(false);
select t.as_user('00000000-0000-0000-0000-0000000000f5');
-- push diagnostics
select t.ok((push_status()->>'my_phones')::int = 0 and (push_status()->>'configured')::boolean = false, 'push status works without set-up');
select t.ok(push_test() ? 'my_log', 'push test answers with the status');
select t.fails($$select * from push_log$$, 'permission denied');
select t.fails($$select push_send(auth.uid(), 'test', null, null)$$, 'permission denied');
-- 1.0.31: two phones of one person, and how much may ring
select t.as_user('00000000-0000-0000-0000-0000000000f5');
select t.ok((select count(*) from rec_ping('phone-one', 'A54', 'walk', true)) = 0, 'one phone sees no other'); select t.ok((select name from rec_ping('phone-two', 'S23', 'walk', true)) = 'A54', 'the second phone hears of the first');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from rec_ping('phone-six', 'X', 'walk', true)) = 0, 'phones of other people are invisible');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); select t.ok((select count(*) from rec_ping('phone-one', 'A54', 'walk', false)) = 1, 'stopping leaves the other'); select t.ok((select count(*) from rec_ping('phone-two', 'S23', 'walk', true)) = 0, 'a stopped phone is gone');
select track_put('w1', 'phone-one', now() - interval '40 minutes', now() - interval '10 minutes', '{"t0":1,"p":[]}'); select t.ok((select client_id from track_twin('phone-two', now() - interval '38 minutes', now())) = 'w1', 'the twin is found'); select t.ok((select count(*) from track_twin('phone-one', now() - interval '38 minutes', now())) = 0, 'my own phone is no twin');
select t.as_user('00000000-0000-0000-0000-0000000000f6'); select t.ok((select count(*) from track_twin('phone-two', now() - interval '38 minutes', now())) = 0, 'the track of someone else is invisible'); select t.fails($$select * from track_parts$$, 'permission denied'); select t.fails($$select * from live_devices$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-0000000000f5'); delete from activities where user_id = auth.uid();
insert into activities(client_id, device, kind, km, seconds, started_at) values ('w1', 'phone-one', 'walk', 2, 1800, now() - interval '40 minutes');
insert into activities(client_id, device, kind, km, seconds, started_at) values ('w2', 'phone-two', 'walk', 2.1, 1700, now() - interval '39 minutes') on conflict (user_id, client_id) do nothing;
select t.ok((select string_agg(client_id, ',') from activities where user_id = auth.uid()) = 'w1', 'the same walk counts once');
insert into activities(client_id, device, kind, km, seconds, started_at) values ('w3', 'phone-two', 'walk', 2.4, 2100, now() - interval '42 minutes'); select t.ok((select string_agg(client_id, ',') from activities where user_id = auth.uid()) = 'w3', 'the longer one stays');
insert into activities(client_id, device, kind, km, seconds, started_at) values ('w4', 'phone-one', 'walk', 1, 700, now() - interval '3 hours'); insert into activities(client_id, device, kind, km, seconds, started_at) values ('w5', 'phone-two', 'walk', 1, 700, now() - interval '5 minutes'); select t.ok((select count(*) from activities where user_id = auth.uid()) = 3, 'other walks stay');
select t.fails($$update activities set km = 90 where client_id = 'w3'$$, 'speed_not_plausible');
select steps_put('phone-one', jsonb_build_object(current_date::text, 4000)); select steps_put('phone-two', jsonb_build_object(current_date::text, 3500)); select t.ok((select steps from daily_steps where user_id = auth.uid() and day = current_date) = 4000, 'steps are not added up'); select steps_put('phone-one', jsonb_build_object(current_date::text, 3000)); select t.ok((select steps from daily_steps where user_id = auth.uid() and day = current_date) = 3500, 'a corrected number counts');
select set_notify('{"lvl":"calm","from":0,"to":0,"tz":"Europe/Rome"}'); reset role; select t.ok(push_ok('00000000-0000-0000-0000-0000000000f5', 'post_cheer') = 'calm' and push_ok('00000000-0000-0000-0000-0000000000f5', 'dm') is null and push_ok('00000000-0000-0000-0000-0000000000f5', 'friend') is null, 'calm: only what someone says to me');
set role authenticated; select set_notify(jsonb_build_object('lvl', 'all', 'from', extract(hour from now() at time zone 'Europe/Rome')::int, 'to', (extract(hour from now() at time zone 'Europe/Rome')::int + 1) % 24, 'tz', 'Europe/Rome')); reset role; select t.ok(push_ok('00000000-0000-0000-0000-0000000000f5', 'group') = 'quiet hours' and push_ok('00000000-0000-0000-0000-0000000000f5', 'dm') is null, 'quiet hours');
set role authenticated; select set_notify('{"from":0,"to":0,"tz":"nowhere"}'); reset role; insert into push_log(user_id, type, info) select '00000000-0000-0000-0000-0000000000f5', 'comment', 'queued #1' from generate_series(1, 5); select t.ok(push_ok('00000000-0000-0000-0000-0000000000f5', 'comment') = 'five today' and push_ok('00000000-0000-0000-0000-0000000000f5', 'mention') is null, 'five reactions a day');
set role authenticated; select t.fails($$select push_ok(auth.uid(), 'dm')$$, 'permission denied');
-- 1.0.32: pages of groups, group against group, ranking of groups and places
reset role;
insert into auth.users(id) select ('00000000-0000-0000-0000-0000000032' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 8) n on conflict do nothing;
insert into profiles(id, display_name, age_band, show_on_board) select ('00000000-0000-0000-0000-0000000032' || lpad(n::text, 2, '0'))::uuid, 'P' || n, case when n = 8 then '13-17' else '25-34' end, n <> 3 from generate_series(1, 8) n on conflict (id) do update set age_band = excluded.age_band, show_on_board = excluded.show_on_board;
create temp table g32(k text, id uuid); grant all on g32 to authenticated; set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000003201'); insert into g32 select 'a', group_create('Polito Walkers', 'We walk', 'public');
select t.as_user('00000000-0000-0000-0000-000000003204'); insert into g32 select 'b', group_create('Unito Riders', null, 'invite');
reset role; insert into group_members(group_id, user_id, joined_at) select id, u::uuid, now() - interval '20 days' from g32, unnest(array['00000000-0000-0000-0000-000000003202', '00000000-0000-0000-0000-000000003203']) u where k = 'a'; insert into group_members(group_id, user_id, joined_at) select id, u::uuid, now() - interval '20 days' from g32, unnest(array['00000000-0000-0000-0000-000000003205', '00000000-0000-0000-0000-000000003206']) u where k = 'b'; update group_members set joined_at = now() - interval '20 days' where group_id in (select id from g32); set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000003202'); select t.fails($$select group_page_save((select id from g32 where k = 'a'), true, null, null, null)$$, 'not_admin');
select t.as_user('00000000-0000-0000-0000-000000003207'); select t.ok(group_page((select id from g32 where k = 'a')) is null, 'a group without a page is invisible'); 
select t.as_user('00000000-0000-0000-0000-000000003201'); select group_page_save((select id from g32 where k = 'a'), true, 'We walk', 'Torino', 'IT'); select t.as_user('00000000-0000-0000-0000-000000003204'); select group_page_save((select id from g32 where k = 'b'), true, null, 'torino', 'IT');
select t.as_user('00000000-0000-0000-0000-000000003202'); insert into activities(kind, km, seconds, started_at) values ('walk', 6, 4000, now() - interval '1 day'); select t.as_user('00000000-0000-0000-0000-000000003205'); insert into activities(kind, km, seconds, started_at) values ('walk', 3, 2400, now() - interval '1 day'); insert into activities(kind, km, seconds, started_at, estimated) values ('walk', 30, 24000, now() - interval '1 day', true);
select t.as_user('00000000-0000-0000-0000-000000003207'); select t.ok((group_page((select id from g32 where k = 'a'))->>'week_km')::numeric = 6 and group_page((select id from g32 where k = 'a'))->>'role' is null, 'the page shows sums'); select t.ok((select string_agg(name || ' ' || per, ', ') from group_board(7, 'IT', 'TORINO')) = 'Polito Walkers 2.0, Unito Riders 1.0', 'ranking of groups in a city'); select t.ok((select count(*) from group_board(7, 'NL')) = 0, 'another country');
select t.ok((select count(*) from group_rank((select id from g32 where k = 'a'))) = 0, 'names of members stay inside');
select t.as_user('00000000-0000-0000-0000-000000003202'); select t.ok((select count(*) from group_rank((select id from g32 where k = 'a'))) = 2, 'who hides from rankings is hidden in the group too');
select t.fails($$select post_new(jsonb_build_object('group_id', (select id from g32 where k = 'a'), 'as_page', true, 'body', 'x'))$$, 'not_admin');
select t.as_user('00000000-0000-0000-0000-000000003201'); insert into g32 select 'p', post_new(jsonb_build_object('group_id', (select id from g32 where k = 'a'), 'as_page', true, 'body', 'Sunday walk')); insert into g32 select 'q', post_new(jsonb_build_object('group_id', (select id from g32 where k = 'a'), 'body', 'only for us'));
select t.as_user('00000000-0000-0000-0000-000000003207'); select t.ok((select count(*) from group_page_posts((select id from g32 where k = 'a'))) = 1, 'strangers see page posts only'); select t.ok((select j->>'name' = 'Polito Walkers' and j->>'author' is null from group_page_posts((select id from g32 where k = 'a')) j), 'the page speaks, not the person'); select t.ok(post_get((select id from g32 where k = 'q')) is null, 'other posts of the group stay inside');
select t.ok((select count(*) from feed2() where feed2->>'id' = (select id::text from g32 where k = 'p')) = 0, 'not in my feed'); select group_follow((select id from g32 where k = 'a'), true); select t.ok((select count(*) from feed2() where feed2->>'id' = (select id::text from g32 where k = 'p')) = 1, 'followed pages are in my feed');
select t.as_user('00000000-0000-0000-0000-000000003208'); select t.fails($$select group_follow((select id from g32 where k = 'a'), true)$$, 'adults_only'); select t.fails($$select set_place('Torino', 'IT')$$, 'adults_only');
select t.as_user('00000000-0000-0000-0000-000000003202'); select t.fails($$select duel_new((select id from g32 where k = 'a'), (select id from g32 where k = 'b'), null, null, 7)$$, 'not_admin');
select t.as_user('00000000-0000-0000-0000-000000003201'); insert into g32 select 'd', duel_new((select id from g32 where k = 'a'), (select id from g32 where k = 'b'), 'Derby', 'walk', 7); select t.fails($$select duel_new((select id from g32 where k = 'a'), (select id from g32 where k = 'b'), null, null, 7)$$, 'already'); select t.fails($$select duel_answer((select id from g32 where k = 'd'), true)$$, 'not_found');
select t.as_user('00000000-0000-0000-0000-000000003204'); select t.ok((select count(*) from my_notifications() where type = 'challenge') = 1, 'the other admin is told'); select duel_answer((select id from g32 where k = 'd'), true);
select t.as_user('00000000-0000-0000-0000-000000003206'); insert into activities(kind, km, seconds, started_at) values ('walk', 9, 7000, now() + interval '1 second'), ('bike', 20, 4000, now() + interval '1 second'); select t.ok((select (j->'b'->>'per')::numeric = 3 and (j->'a'->>'per')::numeric = 0 and not (j->>'can_answer')::boolean from duels() j), 'the result is km for each member, of the agreed kind');
select t.as_user('00000000-0000-0000-0000-000000003207'); select t.ok((select count(*) from duels()) = 0 and (select count(*) from duels((select id from g32 where k = 'a'))) = 1, 'a running challenge is on the page');
select set_place('Torino', 'IT'); select t.ok((select count(*) from place_board('city')) = 0, 'one person is no city'); select t.as_user('00000000-0000-0000-0000-000000003202'); select set_place('torino ', 'IT'); select t.as_user('00000000-0000-0000-0000-000000003205'); select set_place('TORINO', 'IT'); select t.ok((select count(*) from place_board('city')) = 0, 'three people, two of them walked: the sum would say too much'); select t.as_user('00000000-0000-0000-0000-000000003207'); insert into activities(kind, km, seconds, started_at) values ('walk', 1.5, 1200, now() - interval '2 hours'); select t.ok((select people = 3 and km = 10.5 and mine from place_board('city')), 'a city from three walkers on'); select t.ok((select place from place_board('country')) = 'IT', 'countries');
-- 1.0.33: the future, an ended challenge, pages to follow
insert into activities(client_id, kind, km, seconds, started_at) values ('fut', 'walk', 1, 900, now() + interval '3 days'); select t.ok((select started_at <= now() from activities where client_id = 'fut' and user_id = auth.uid()), 'no walk from the future'); delete from activities where client_id = 'fut'; select t.fails($$insert into activities(kind, km, seconds) values ('walk', 5, 0)$$, 'speed_not_plausible');
reset role; update group_duels set starts_at = now() - interval '7 days', ends_at = now() - interval '1 minute' where id = (select id from g32 where k = 'd'); update activities set started_at = now() - interval '1 day' where user_id = '00000000-0000-0000-0000-000000003206';
create temp table r33 as select 1 as x, ''::text as j; grant all on r33 to authenticated; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003206'); update r33 set j = (select (j->'a'->>'per') || ' ' || (j->'b'->>'per') || ' ' || (j->>'over') from duels() j); select t.ok((select j from r33) not like '0% 0%', 'there is a result: ' || (select j from r33));
select group_leave((select id from g32 where k = 'b')); select t.as_user('00000000-0000-0000-0000-000000003207'); select group_join((select id from g32 where k = 'a')); select t.ok((select (j->'a'->>'per') || ' ' || (j->'b'->>'per') || ' ' || (j->>'over') from duels() j) = (select j from r33), 'who leaves or joins after the end changes nothing');
select t.fails($$select duels_close()$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-000000003202'); select page_save(true, 'Hello'); select t.as_user('00000000-0000-0000-0000-000000003205'); select t.ok((select string_agg(sort || ':' || name, ',' order by sort) from pages_find('')where name in ('P2', 'Polito Walkers')) = 'group:Polito Walkers,person:P2', 'pages to follow'); select t.ok((select bool_and(city is null) from pages_find('') where sort = 'person'), 'nobody learns the city of a person'); select t.ok((select count(*) from pages_find('torino') where sort = 'person') = 0, 'nor by searching for it');
select follow_set('00000000-0000-0000-0000-000000003202', true); select t.ok((select i_follow and followers = 1 from pages_find('P2') where sort = 'person'), 'followed'); select t.as_user('00000000-0000-0000-0000-000000003208'); select t.ok((select count(*) from pages_find('')) = 0, 'not for minors');
-- 1.0.33: one button. public = followed at once; private = asks; both ways or accepted = friends; one tap back = nothing left
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-0000000034' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 5) n;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-0000000034' || lpad(n::text, 2, '0'))::uuid, 'Qwerty' || n, case n when 4 then '13-17' when 5 then null else '25-34' end from generate_series(1, 5) n; set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000003401'); select page_save(true, 'one'); select post_new(jsonb_build_object('kind', 'walk', 'body', 'for friends', 'visibility', 'friends'));
select t.as_user('00000000-0000-0000-0000-000000003402'); select t.ok(person_follow('00000000-0000-0000-0000-000000003401', true) = 'follow', 'a public page is followed at once'); select t.ok(page_view('00000000-0000-0000-0000-000000003401')->>'rel' = 'follow' and (select count(*) from page_posts('00000000-0000-0000-0000-000000003401')) = 0, 'a public page is followed at once, posts for friends stay closed');
select t.fails($$select dm_post('00000000-0000-0000-0000-000000003401', 'hi', null, null, null)$$, ''); select t.ok(person_follow('00000000-0000-0000-0000-000000003401', true) = 'follow', 'twice is the same as once');
select t.as_user('00000000-0000-0000-0000-000000003401'); select t.ok(person_follow('00000000-0000-0000-0000-000000003402', true) = 'sent', 'a private page is asked, even when its owner follows me'); select t.ok((select relation from search_people('Qwerty2')) = 'sent', 'search shows it');
select t.as_user('00000000-0000-0000-0000-000000003402'); select t.ok(page_view('00000000-0000-0000-0000-000000003401')->>'rel' = 'received' and person_follow('00000000-0000-0000-0000-000000003401', true) = 'friend', 'following back accepts the request'); select t.ok((select count(*) from page_posts('00000000-0000-0000-0000-000000003401')) = 1 and (select count(*) from my_friends()) = 1, 'friends see the posts for friends');
select t.ok((page_view('00000000-0000-0000-0000-000000003401')->>'followers')::int = 1 and (select count(*) from my_follow_list('followers')) = 1 and (select count(*) from my_follow_list('following')) = 1, 'a friend is one follower, not two');
select t.ok(person_follow('00000000-0000-0000-0000-000000003401', false) = 'none', 'the answer'); select t.ok((select count(*) from my_friends()) = 0 and (select count(*) from page_posts('00000000-0000-0000-0000-000000003401')) = 0, 'one tap back leaves nothing');
select page_save(true, 'two'); select person_follow('00000000-0000-0000-0000-000000003401', true); select t.as_user('00000000-0000-0000-0000-000000003401'); select t.ok(person_follow('00000000-0000-0000-0000-000000003402', true) = 'friend', 'two public pages that follow each other are friends'); select follower_remove('00000000-0000-0000-0000-000000003402'); select t.ok(page_view('00000000-0000-0000-0000-000000003402')->>'rel' = 'follow' and (select count(*) from my_follow_list('followers')) = 0, 'a removed follower is no friend either');
select t.as_user('00000000-0000-0000-0000-000000003404'); select t.ok(person_follow('00000000-0000-0000-0000-000000003401', true) = 'sent', 'a teen asks, also at a public page'); select t.ok(person_follow('00000000-0000-0000-0000-000000003401', false) = 'none', 'the answer'); select t.ok(page_view('00000000-0000-0000-0000-000000003401')->>'rel' = 'none', 'and may take it back');
select t.as_user('00000000-0000-0000-0000-000000003405'); select t.ok(person_follow('00000000-0000-0000-0000-000000003401', true) = 'sent', 'without an age it is a request too'); select t.fails($$select person_follow('00000000-0000-0000-0000-000000003405', true)$$, 'own_code');
select t.as_user('00000000-0000-0000-0000-000000003401'); select block_user('00000000-0000-0000-0000-000000003403'); select t.as_user('00000000-0000-0000-0000-000000003403'); select t.fails($$select person_follow('00000000-0000-0000-0000-000000003401', true)$$, 'not_found'); select t.fails($$select followers_of('00000000-0000-0000-0000-000000003401')$$, 'permission denied'); select t.fails($$select person_rel('00000000-0000-0000-0000-000000003401', '00000000-0000-0000-0000-000000003402')$$, 'permission denied');
-- 1.0.33: the garden over time, only for a Guardian, steps and goal only after a yes
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-0000000035' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 3) n;
insert into profiles(id, display_name, age_band, goal_steps) select ('00000000-0000-0000-0000-0000000035' || lpad(n::text, 2, '0'))::uuid, 'Garden' || n, '25-34', 6000 from generate_series(1, 3) n; update profiles set show_on_board = false where display_name like 'Garden_'; insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000003501', '00000000-0000-0000-0000-000000003502'); insert into friendships values ('00000000-0000-0000-0000-000000003502', '00000000-0000-0000-0000-000000003503');
insert into activities(user_id, kind, km, seconds, started_at) select '00000000-0000-0000-0000-000000003502', 'walk', 2, 1500, current_date - i + interval '10 hours' from unnest(array[1, 2, 3, 5, 9, 10, 40]) i; insert into daily_steps(user_id, day, steps) select '00000000-0000-0000-0000-000000003502', current_date - i, case when i = 4 then 6500 when i = 6 then 1500 else 3000 end from generate_series(1, 14) i;
create temp table g35 as select '{}'::jsonb as j where false; grant all on g35 to authenticated; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003501'); insert into g35 select guard_garden('00000000-0000-0000-0000-000000003502');
select t.ok((select (j->'week'->'now'->>'active')::int = 4 and (j->'week'->'now'->>'quiet')::int = 3 and (j->'week'->'now'->>'run')::int = 3 and (j->'week'->'now'->>'km')::numeric = 8 and (j->'week'->'before'->>'active')::int = 2 and (j->'month'->'now'->>'active')::int = 6 and (j->'month'->'before'->>'days')::int = 10 and not (j->'month'->'before'->>'full')::boolean and (j->>'gap')::int = 0 from g35), 'weeks and months are compared');
select t.ok((select j->'week'->'now'->>'goal' is null and not (j->>'full')::boolean from g35), 'no steps and no goal without a yes');
select t.as_user('00000000-0000-0000-0000-000000003502'); select set_guard_full(true); select t.fails($$select guard_garden('00000000-0000-0000-0000-000000003501')$$, 'not_guardian'); select t.as_user('00000000-0000-0000-0000-000000003501'); delete from g35; insert into g35 select guard_garden('00000000-0000-0000-0000-000000003502');
select t.ok((select (j->'week'->'now'->>'active')::int = 7 and (j->'week'->'now'->>'hit')::int = 1 and (j->'week'->'now'->>'goal')::int = 54 from g35), 'after a yes steps and the goal count: ' || (select (j->'week'->'now')::text from g35));
select t.as_user('00000000-0000-0000-0000-000000003503'); select t.fails($$select guard_garden('00000000-0000-0000-0000-000000003502')$$, 'not_guardian'); select t.ok((select friend and total_km is null and active_days_30 is null from profile_view('00000000-0000-0000-0000-000000003502')) and (select count(*) from friend_activities('00000000-0000-0000-0000-000000003502')) = 0 and (select count(*) from circle_week() where not is_me) = 0, 'a friend sees the page, not the activities, nor the steps of the week');
select t.as_user('00000000-0000-0000-0000-000000003501'); select t.ok((select total_km = 14 from profile_view('00000000-0000-0000-0000-000000003502')) and (select count(*) from friend_activities('00000000-0000-0000-0000-000000003502')) = 7, 'a Guardian sees them'); select t.as_user('00000000-0000-0000-0000-000000003502'); update profiles set show_on_board = true where id = auth.uid(); select t.as_user('00000000-0000-0000-0000-000000003503'); select t.ok((select count(*) from circle_week() where not is_me) = 1, 'whoever joined the ranking is in the race of friends'); select t.as_user('00000000-0000-0000-0000-000000003503'); select t.ok((select count(*) from my_follow_list('friends')) = 1 and (page_view('00000000-0000-0000-0000-000000003502')->>'friends')::int = 1, 'one number: friends'); select t.as_user('00000000-0000-0000-0000-000000003502'); update profiles set share_km = false where id = auth.uid(); select t.as_user('00000000-0000-0000-0000-000000003501'); select t.ok(guard_garden('00000000-0000-0000-0000-000000003502') = '{"ok": false}'::jsonb, 'whoever hides the distance hides the garden');
-- 1.0.34: virtual coffee
reset role; insert into auth.users(id, email) select ('00000000-0000-0000-0000-0000000036' || lpad(n::text, 2, '0'))::uuid, case when n = 1 then 'a@b.c' end from generate_series(1, 7) n;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-0000000036' || lpad(n::text, 2, '0'))::uuid, 'Cup' || n, '25-34' from generate_series(1, 7) n;
alter table profiles disable trigger profiles_born; update profiles set born = now() - interval '3 days' where display_name like 'Cup_'; update profiles set born = now() - interval '1 year' where display_name = 'Cup5'; alter table profiles enable trigger profiles_born;
create or replace function coffee_start() returns timestamptz language sql immutable as $$ select now() - interval '60 days' $$;   -- so that the test does not depend on today
create or replace function coffee_day_start() returns date language sql immutable as $$ select (now() + interval '30 days')::date $$;   -- first the count of 1.0.34, further down the one of 1.0.62
create temp table cc as select invite_code as c from profiles where display_name = 'Cup1'; create temp table cc2 as select invite_code as c from profiles where display_name = 'Cup2'; grant all on cc, cc2 to authenticated;
set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000003601'); select t.ok((coffee_mine()->>'cups')::int = 1 and (coffee_mine()->>'welcome')::boolean, 'an e-mail gives one welcome cup, once');
insert into activities(kind, km, seconds, started_at) values ('walk', 7, 6000, now() - interval '5 hours'); select t.ok((coffee_mine()->>'cups')::int = 2 and (coffee_mine()->>'pts')::numeric = 20, '7 km: one cup, 2 km stay in the next');
insert into activities(kind, km, seconds, started_at) values ('walk', 8, 6000, now() - interval '3 hours'); select t.ok((coffee_mine()->>'cups')::int = 4, '15 km on one day are three cups, no daily limit');
insert into activities(kind, km, seconds, started_at) values ('bike', 12.5, 3000, now() - interval '1 hour'); select t.ok((coffee_mine()->>'cups')::int = 5, '12.5 km by bike are one');
insert into activities(kind, km, seconds, started_at, estimated) values ('walk', 9, 6000, now() - interval '9 hours', true); select t.ok((coffee_mine()->>'cups')::int = 5, 'an estimated walk fills nothing');
delete from activities where kind = 'bike' and user_id = auth.uid(); select t.ok((coffee_mine()->>'cups')::int = 4, 'a deleted ride takes its part back');
select t.fails($$insert into coffee_moves(user_id, n, why) values (auth.uid(), 50, 'invite')$$, 'permission denied'); select t.fails($$select * from coffee_codes$$, 'permission denied'); select t.fails($$select coffee_cups('00000000-0000-0000-0000-000000003601')$$, 'permission denied'); select t.fails($$select purge_inactive()$$, 'permission denied');
update profiles set born = now() + interval '1 day' where id = auth.uid(); select t.ok((select born < now() from profiles where id = auth.uid()), 'nobody can make himself new');
-- the invitation: 5 km in a day
select t.as_user('00000000-0000-0000-0000-000000003602'); select t.ok(not (coffee_mine()->>'welcome')::boolean and (coffee_mine()->>'cups')::int = 0, 'no e-mail, no welcome cup'); select t.fails($$select coffee_code()$$, 'no_cup');
select accept_inviter((select c from cc)); insert into activities(kind, km, seconds, started_at) values ('walk', 4.9, 4000, now()); select t.as_user('00000000-0000-0000-0000-000000003601');
select t.ok((coffee_mine()->>'cups')::int = 4 and coffee_mine()->'invites'->0->>'done' = 'false' and (coffee_mine()->'invites'->0->>'day')::int = 49, '4.9 km are not enough, the Guardian sees how far');
select t.as_user('00000000-0000-0000-0000-000000003602'); insert into activities(kind, km, seconds, started_at) values ('walk', 0.1, 100, now()); insert into activities(kind, km, seconds, started_at) values ('walk', 6, 5000, now());
select t.as_user('00000000-0000-0000-0000-000000003601'); select t.ok((coffee_mine()->>'cups')::int = 7 and (coffee_mine()->>'gifts')::int = 3 and coffee_mine()->'invites'->0->>'done' = 'true' and coffee_mine()->'invites'->0->>'day' is null, '5 km in a day: three cups, once'); reset role;
select t.ok((select count(*) from notifications where user_id = '00000000-0000-0000-0000-000000003601' and type = 'coffee') = 1, 'the inviter hears it once'); set role authenticated;
-- 15 km in the first week, spread over days; a plain friend does not see the way
select t.as_user('00000000-0000-0000-0000-000000003603'); select accept_inviter((select c from cc)); insert into activities(kind, km, seconds, started_at) select 'walk', 4.8, 4000, now() - make_interval(days => d) from unnest(array[0, 1, 2]) d;
select leave_circle('00000000-0000-0000-0000-000000003601'); select t.as_user('00000000-0000-0000-0000-000000003601'); select t.ok((coffee_mine()->>'gifts')::int = 3 and (select bool_and(x->>'day' is null) from jsonb_array_elements(coffee_mine()->'invites') x), '14.4 km: not yet, and not my Guardian: no kilometres');
select t.as_user('00000000-0000-0000-0000-000000003603'); insert into activities(kind, km, seconds, started_at) values ('bike', 1.5, 400, now() - interval '1 day'); select t.as_user('00000000-0000-0000-0000-000000003601'); select t.ok((coffee_mine()->>'gifts')::int = 6, '15 km in the week, bike in the same measure');
-- an old account, walks from before the account, two who invite each other
select t.as_user('00000000-0000-0000-0000-000000003605'); select accept_inviter((select c from cc)); insert into activities(kind, km, seconds, started_at) values ('walk', 9, 7000, now()); select t.as_user('00000000-0000-0000-0000-000000003601'); select t.ok((coffee_mine()->>'gifts')::int = 6, 'an old account is not a new person');
select t.as_user('00000000-0000-0000-0000-000000003606'); select accept_inviter((select c from cc2)); insert into activities(kind, km, seconds, started_at) values ('walk', 9, 7000, now() - interval '20 days'); select t.as_user('00000000-0000-0000-0000-000000003602'); select t.ok((coffee_mine()->>'gifts')::int = 0, 'walks from before the account do not count');
select t.as_user('00000000-0000-0000-0000-000000003601'); select accept_inviter((select c from cc2)); select t.as_user('00000000-0000-0000-0000-000000003602'); select t.ok(jsonb_array_length(coffee_mine()->'invites') = 1, 'two new people cannot invite each other');
-- the code: nothing about me, five minutes, only the hash is kept, a new one replaces the old one
select t.as_user('00000000-0000-0000-0000-000000003601'); select t.ok(coffee_code()->>'code' ~ '^BREATH1:[0-9A-F]{32}$' and coffee_code()->>'code' <> coffee_code()->>'code', 'a new code each time'); reset role;
select t.ok((select count(*) = 1 and bool_and(hash ~ '^[0-9a-f]{64}$' and until between now() + interval '4 minutes' and now() + interval '6 minutes') from coffee_codes where user_id = '00000000-0000-0000-0000-000000003601'), 'one code, as a hash');
insert into coffee_moves(user_id, n, why) values ('00000000-0000-0000-0000-000000003602', -99, 'used'); set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003602'); select t.ok((coffee_mine()->>'cups')::int = 0, 'never below zero');
-- 12 months without a sign of life
reset role; alter table profiles disable trigger user; update profiles set updated_at = now() - interval '13 months' where display_name in ('Cup4', 'Cup5'); update profiles set updated_at = now() - interval '11 months' where display_name = 'Cup7'; alter table profiles enable trigger user;
select t.ok(purge_inactive() = 1, 'one account goes'); select t.ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-000000003604') and (select count(*) from profiles where display_name in ('Cup5', 'Cup7')) = 2, 'only the one that was silent; a walk last week or 11 months keep it');
-- 1.0.35: CO2 only for a way that replaced a car; whatever the phone claims
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003602'); insert into activities(client_id, kind, km, seconds, co2_kg, started_at) values ('co-a', 'walk', 2, 1500, 9, now()), ('co-b', 'walk', 2, 1500, 9, now());
select t.ok((select bool_and(co2_kg = 0 and car is null) from activities where client_id in ('co-a', 'co-b')), 'nothing saved before the answer');
update activities set car = true where client_id = 'co-a'; update activities set car = false where client_id = 'co-b'; select t.ok((select co2_kg from activities where client_id = 'co-a') = 0.34 and (select co2_kg from activities where client_id = 'co-b') = 0, 'a car: counted; a tram: not');
update activities set co2_kg = 50 where client_id = 'co-b'; select t.ok((select co2_kg from activities where client_id = 'co-b') = 0, 'the number cannot be written by hand'); update activities set car = false where client_id = 'co-a'; select t.ok((select co2_kg from activities where client_id = 'co-a') = 0, 'changed my mind');
-- who stays: weeks of a random number, no account beside it
create temp table sw as select date_trunc('week', current_date)::date as m; grant select on sw to authenticated;
select stat_ping('00000000-0000-4000-8000-000000000001', (select m from sw), 0, 2, 9, 3, false); select stat_ping('00000000-0000-4000-8000-000000000001', (select m from sw), 0, 1, 1, 4, true);
select t.fails($$select * from stat_weeks$$, 'permission denied'); select t.fails($$select stat_report()$$, 'not_moderator'); select t.fails($$select stat_ping(gen_random_uuid(), (select m from sw) - 70, 0, 1, 1, 1, false)$$, 'bad_week'); select t.fails($$select stat_ping(gen_random_uuid(), (select m + 1 from sw), 0, 1, 1, 1, false)$$, 'bad_week');
select t.as_user('00000000-0000-0000-0000-0000000000c1'); reset role;
select t.ok((select count(*) = 1 and max(opened) = 2 and max(days) = 7 and max(trips) = 4 and bool_and(guard) from stat_weeks), 'one row per week, the most of each'); select t.ok(not exists (select 1 from information_schema.columns where table_name = 'stat_weeks' and column_name ~ 'user|name|lat|lon'), 'nobody can be read from it');
insert into stat_weeks(sid, wk, start, opened, days, trips, guard) select ('00000000-0000-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid, k, (select m from sw) - 21, 1, case when i < 4 then 3 else 1 end, i, i <= 6 from generate_series(1, 10) i, generate_series(0, 2) k where k = 0 or i in (1, 2, 8);
insert into moderators values ('00000000-0000-0000-0000-000000003602') on conflict do nothing; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003602');
select t.ok((select count(*) = 3 and bool_and(guard) from stat_report()) and (select people = 6 and opened = 2 and active = 2 and trips = 0.5 from stat_report() where wk = 1), 'only groups of five and more, only weeks that are over');
select stat_stop('00000000-0000-4000-8000-000000000001'); reset role; select t.ok(not exists (select 1 from stat_weeks where sid = '00000000-0000-4000-8000-000000000001'), 'stopped: the rows are gone'); delete from moderators where user_id = '00000000-0000-0000-0000-000000003602'; delete from stat_weeks;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003601'); select delete_my_data(); reset role; select t.ok(not exists (select 1 from coffee_moves where user_id = '00000000-0000-0000-0000-000000003601') and not exists (select 1 from coffee_codes), 'delete all takes the cups too');
-- 1.0.63: a name in the ranking opens the page only of people who may be found in the search, or of my circle; never for or of somebody under 18
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000630' || i)::uuid from generate_series(1, 4) i on conflict do nothing;
insert into profiles(id, display_name, age_band, show_on_board, searchable) values ('00000000-0000-0000-0000-000000006301', 'Rk1', '25-34', true, true), ('00000000-0000-0000-0000-000000006302', 'Rk2', '25-34', true, true), ('00000000-0000-0000-0000-000000006303', 'Rk3', '25-34', true, false), ('00000000-0000-0000-0000-000000006304', 'Rk4', '13-17', false, false) on conflict (id) do update set display_name = excluded.display_name, age_band = excluded.age_band, show_on_board = excluded.show_on_board, searchable = excluded.searchable;
insert into activities(user_id, kind, km, seconds, started_at) select ('00000000-0000-0000-0000-00000000630' || i)::uuid, 'hike', 30 + i, 30000, now() - interval '9 hours' from generate_series(1, 4) i;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000006301');
select t.ok((select user_id = '00000000-0000-0000-0000-000000006302' from board(7, 'hike') where name = 'Rk2'), 'somebody who may be found can be opened'); select t.ok((select count(*) = 1 and bool_and(user_id is null) from board(7, 'hike') where name = 'Rk3'), 'who hides from the search stays closed');
select t.as_user('00000000-0000-0000-0000-000000006304'); select t.ok((select bool_and(user_id is null) from board(7, 'hike') where not is_me), 'under 18 opens nobody'); reset role;
-- 1.0.64: rankings of three months and a year; never further back than a year; a day somebody hides from me stays hidden in the long ones too
insert into activities(user_id, kind, km, seconds, started_at) select '00000000-0000-0000-0000-000000006302', 'hike', k, 3600 * k, now() - d * interval '1 day' from (values (1, 20), (2, 60), (4, 200), (8, 400)) v(k, d);
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000006301');
select t.ok((select array_agg((select km from board(d, 'hike') where name = 'Rk2') order by d) = array[32, 33, 35, 39, 39]::numeric[] from unnest(array[7, 30, 90, 365, 9999]) d), 'board: 7, 30, 90 days, a year, never more'); reset role;
insert into day_hides(user_id, day, tz, who) values ('00000000-0000-0000-0000-000000006302', ((now() - interval '60 days') at time zone 'UTC')::date, 'UTC', array['00000000-0000-0000-0000-000000006301'::uuid]);
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000006301'); select t.ok((select km = 33 from board(90, 'hike') where name = 'Rk2'), 'a hidden day is not in the long ranking of the one it is hidden from');
select t.as_user('00000000-0000-0000-0000-000000006303'); select t.ok((select km = 35 from board(90, 'hike') where name = 'Rk2'), 'the others still see it'); reset role; delete from day_hides where user_id = '00000000-0000-0000-0000-000000006302';
-- our week: both directions, hidden days, the switch of the Guardian, a stranger sees nobody, the kind of help
insert into circle_links(member, supporter) values ('00000000-0000-0000-0000-000000006302', '00000000-0000-0000-0000-000000006303') on conflict do nothing;
update profiles set stats_vis = 'friends', share_km = true where id = '00000000-0000-0000-0000-000000006302';
delete from activities where user_id in ('00000000-0000-0000-0000-000000006302', '00000000-0000-0000-0000-000000006303') and started_at > now() - interval '8 days';
insert into activities(user_id, kind, km, seconds, started_at) values ('00000000-0000-0000-0000-000000006302', 'walk', 1, 900, now() - interval '1 day'), ('00000000-0000-0000-0000-000000006302', 'walk', 1, 900, now() - interval '3 days'), ('00000000-0000-0000-0000-000000006303', 'walk', 1, 900, now() - interval '2 days');
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000006303');
select t.ok((select x -> 'days' = '[0,0,0,1,0,1,0]'::jsonb and (x ->> 'i')::boolean and not (x ->> 'mine')::boolean from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6302'), 'our week: the Guardian sees the days');
select t.ok(not our_week('no/where')::text like '%km%', 'our week: no kilometres, a wrong clock does no harm');
select t.as_user('00000000-0000-0000-0000-000000006302'); select t.ok((select x -> 'days' = '[0,0,0,0,1,0,0]'::jsonb from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6303'), 'our week: and his days are seen too');
select promise_help(promise_give('00000000-0000-0000-0000-000000006303', 'days', 3), 'ask'); select t.ok((select x ->> 'myhelp' = 'ask' from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6303'), 'how he shall help');
select t.as_user('00000000-0000-0000-0000-000000006303'); select t.ok((select x ->> 'help' = 'ask' from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6302'), 'the Guardian knows how to help'); select set_guard_back(false);
select promise_help(p.id, 'walk') from my_promises() p; select t.ok((select x ->> 'help' = 'ask' from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6302'), 'only the person decides how to be helped');
select t.as_user('00000000-0000-0000-0000-000000006302'); select t.ok((select x -> 'days' = 'null'::jsonb from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6303'), 'the Guardian keeps his days to himself');
select t.as_user('00000000-0000-0000-0000-000000006301'); select t.ok(jsonb_array_length(our_week('UTC') -> 'L') = 0, 'a stranger sees nobody'); reset role;
insert into day_hides(user_id, day, tz) values ('00000000-0000-0000-0000-000000006302', (now() at time zone 'UTC')::date - 1, 'UTC'); set role authenticated; select t.as_user('00000000-0000-0000-0000-000000006303');
select t.ok((select x -> 'days' = '[0,0,0,1,0,-1,0]'::jsonb from jsonb_array_elements(our_week('UTC') -> 'L') x where x ->> 'id' like '%6302'), 'a hidden day is only hidden'); reset role; delete from day_hides where user_id = '00000000-0000-0000-0000-000000006302'; delete from promises where user_id = '00000000-0000-0000-0000-000000006302'; delete from circle_links where member = '00000000-0000-0000-0000-000000006302';
-- 1.0.62: a cup within one day; the rest of a day does not go on; cups from before stay
insert into auth.users(id) values ('00000000-0000-0000-0000-000000003608'); insert into profiles(id, display_name, age_band) values ('00000000-0000-0000-0000-000000003608', 'Cup8', '25-34') on conflict (id) do nothing;
create or replace function coffee_start() returns timestamptz language sql immutable as $$ select (date_trunc('day', now() at time zone 'Europe/Rome') - interval '20 days') at time zone 'Europe/Rome' $$;
create or replace function coffee_day_start() returns date language sql immutable as $$ select (now() at time zone 'Europe/Rome')::date - 10 $$;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003608');
insert into activities(kind, km, seconds, started_at) select 'walk', v.km, 5000, (date_trunc('day', now() at time zone 'Europe/Rome') - v.ago * interval '1 day' + v.h * interval '1 hour') at time zone 'Europe/Rome' from (values (3, 15, 9), (4, 14, 9), (2, 13, 9)) v(km, ago, h);
select t.ok((coffee_mine()->>'cups')::int = 1, 'before the change 3 + 4 + 2 km are one cup, and it stays');
insert into activities(kind, km, seconds, started_at) select 'walk', v.km, 5000, (date_trunc('day', now() at time zone 'Europe/Rome') - v.ago * interval '1 day' + v.h * interval '1 hour') at time zone 'Europe/Rome' from (values (4.9, 9, 9), (3, 8, 9), (2, 8, 15), (4, 7, 9), (7, 5, 9), (10, 4, 9)) v(km, ago, h);
select t.ok((coffee_mine()->>'cups')::int = 5 and (coffee_mine()->>'walked')::int = 5, '4.9 none, 3 + 2 on one day one, 4 none, 7 one, 10 two'); select t.ok((coffee_mine()->>'pts')::numeric = 0 and (coffee_mine()->>'d')::date = (now() at time zone 'Europe/Rome')::date, 'a new day begins with an empty cup');
select t.fails($$select coffee_walked(auth.uid())$$, 'permission denied'); reset role;
create or replace function coffee_day_start() returns date language sql immutable as $$ select date '2027-01-04' $$;
create or replace function coffee_start() returns timestamptz language sql immutable as $$ select timestamptz '2026-12-24 00:00+01' $$;
-- 1.0.39: the promise of the week: only to one's own Guardian, counted by the server, told at the end
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000390' || i)::uuid from generate_series(1, 4) i on conflict do nothing;
insert into profiles(id, display_name) select ('00000000-0000-0000-0000-00000000390' || i)::uuid, 'Prom' || i from generate_series(1, 4) i on conflict (id) do update set display_name = excluded.display_name;
insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000003902', '00000000-0000-0000-0000-000000003901') on conflict do nothing;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003901');
select t.fails($$select promise_give('00000000-0000-0000-0000-000000003903', 'days', 3)$$, 'not_guardian'); select t.fails($$select promise_give('00000000-0000-0000-0000-000000003902', 'days', 8)$$, 'bad_promise'); select t.fails($$select promise_give('00000000-0000-0000-0000-000000003902', 'steps', 3)$$, 'bad_promise');
select promise_give('00000000-0000-0000-0000-000000003902', 'days', 2); select t.fails($$select promise_give('00000000-0000-0000-0000-000000003902', 'km', 3)$$, 'promise_open'); select t.fails($$select * from promises$$, 'permission denied');
insert into activities(client_id, kind, km, seconds, started_at) values ('pr-a', 'walk', 2, 1500, now()), ('pr-b', 'walk', 1, 900, now());
select t.ok((select count(*) = 1 and bool_and(mine and running and not heard and done = 1 and target = 2 and not kept and other_name = 'Prom2') from my_promises()), 'two ways on one day are one day');
select t.as_user('00000000-0000-0000-0000-000000003902'); select t.ok((select count(*) = 1 and bool_and(not mine and other_name = 'Prom1' and done = 1) from my_promises()), 'the Guardian sees the number'); select t.ok((select count(*) = 1 from my_notifications() where type = 'promise'), 'the Guardian hears of it');
select t.fails($$select promise_ask('00000000-0000-0000-0000-000000003901')$$, 'promise_open'); select promise_heard((select id from my_promises())); select promise_heard((select id from my_promises()));
select t.as_user('00000000-0000-0000-0000-000000003903'); select t.ok((select count(*) = 0 from my_promises()), 'nobody else sees it'); select t.fails($$select promise_ask('00000000-0000-0000-0000-000000003901')$$, 'not_guardian');
select t.as_user('00000000-0000-0000-0000-000000003901'); select t.ok((select count(*) = 1 from my_notifications() where type = 'promise_ok') and (select heard from my_promises()), 'heard, told once');
reset role; select t.ok(promises_close() = 0, 'a running week is not closed'); update promises set from_day = current_date - 7, to_day = current_date - 1 where user_id = '00000000-0000-0000-0000-000000003901'; alter table activities disable trigger user; update activities set started_at = now() - interval '3 days' where client_id = 'pr-a'; update activities set started_at = now() - interval '2 days' where client_id = 'pr-b'; alter table activities enable trigger user;
select t.ok(promises_close() = 1 and promises_close() = 0, 'closed once'); set role authenticated;
select t.ok((select bool_and(kept and not running and done = 2) from my_promises()) and (select count(*) = 1 from my_notifications() where type = 'promise_mine'), 'kept, and I hear it'); select t.as_user('00000000-0000-0000-0000-000000003902'); select t.ok((select count(*) = 1 from my_notifications() where type = 'promise_end'), 'the Guardian hears the end');
select promise_ask('00000000-0000-0000-0000-000000003901'); select t.fails($$select promise_ask('00000000-0000-0000-0000-000000003901')$$, 'too_many_tries'); select t.fails($$select promises_close()$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-000000003901'); select promise_give('00000000-0000-0000-0000-000000003902', 'km', 5); select promise_drop((select id from my_promises() where running)); select t.ok((select count(*) = 1 from my_promises()), 'taken back');
reset role; delete from circle_links where member = '00000000-0000-0000-0000-000000003901'; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000003901'); select t.ok((select count(*) = 0 from my_promises()), 'no Guardian any more, nothing to see');
select t.as_user('00000000-0000-0000-0000-000000003902'); select delete_my_data(); reset role; select t.ok((select count(*) = 0 from promises), 'gone with the account');
-- 1.0.42: friends from the contacts: only grown-ups who said yes, never across a block, nothing kept of what was asked
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000420' || i)::uuid from generate_series(1, 5) i on conflict do nothing;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-00000000420' || i)::uuid, 'Con' || i, case when i = 4 then '13-17' else '25-34' end from generate_series(1, 5) i on conflict (id) do update set display_name = excluded.display_name, age_band = excluded.age_band;
create or replace function t.hn(n text) returns text language sql as $$ select encode(sha256(convert_to(n, 'UTF8')), 'hex') $$;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000004202'); select t.ok(not phone_find_on(), 'off until I turn it on'); select set_phone_find('+393330000002'); select t.ok(phone_find_on(), 'on'); select t.fails($$select set_phone_find('3330000002')$$, 'bad_number'); select t.fails($$select * from phone_finds$$, 'permission denied'); select t.fails($$select * from contact_asks$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-000000004203'); select t.fails($$select set_phone_find('+393330000002')$$, 'number_taken'); select set_phone_find('+393330000003');
select t.as_user('00000000-0000-0000-0000-000000004204'); select t.fails($$select set_phone_find('+393330000004')$$, 'adults_only'); select t.fails($$select * from contacts_find(array['x'])$$, 'adults_only');
select t.as_user('00000000-0000-0000-0000-000000004201');
select t.ok((select array_agg(name order by name) = array['Con2', 'Con3'] and bool_and(relation = 'none') from contacts_find(array[t.hn('+393330000002'), t.hn('+393330000003'), t.hn('+393330000009')])), 'who said yes is found');
reset role; insert into blocks(blocker, blocked) values ('00000000-0000-0000-0000-000000004203', '00000000-0000-0000-0000-000000004201'); update profiles set age_band = '13-17' where id = '00000000-0000-0000-0000-000000004202'; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000004201');
select t.ok((select count(*) = 0 from contacts_find(array[t.hn('+393330000002'), t.hn('+393330000003')])), 'not a minor, not across a block'); select t.fails($$select * from contacts_find((select array_agg('x' || i) from generate_series(1, 1001) i))$$, 'too_many');
select count(*) from contacts_find((select array_agg('x' || i) from generate_series(1, 1000) i)), generate_series(1, 1); select count(*) from contacts_find((select array_agg('y' || i) from generate_series(1, 1000) i)); select count(*) from contacts_find((select array_agg('z' || i) from generate_series(1, 1000) i)); select count(*) from contacts_find((select array_agg('w' || i) from generate_series(1, 1000) i));
select t.fails($$select * from contacts_find((select array_agg('v' || i) from generate_series(1, 1000) i))$$, 'too_many_tries');
select t.as_user('00000000-0000-0000-0000-000000004203'); select set_phone_find(null); reset role; select t.ok((select count(*) = 1 from phone_finds), 'switched off: gone'); set role authenticated; select t.as_user('00000000-0000-0000-0000-000000004202'); select delete_my_data(); reset role; select t.ok((select count(*) = 0 from phone_finds), 'gone with the account');
-- 1.0.42: a pinned message in a chat of two, and in private groups for every member
reset role;
insert into dm_messages(id, sender, recipient, body) values ('00000000-0000-0000-0001-000000004201', '00000000-0000-0000-0000-000000004201', '00000000-0000-0000-0000-000000004205', 'meet at six');
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000004205'); select dm_pin('00000000-0000-0000-0000-000000004201', '00000000-0000-0000-0001-000000004201'); select t.fails($$select * from dm_pins$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-000000004201'); select t.ok((select count(*) = 1 and max(body) = 'meet at six' from dm_pinned('00000000-0000-0000-0000-000000004205')), 'both see it');
select t.as_user('00000000-0000-0000-0000-000000004203'); select t.ok((select count(*) = 0 from dm_pinned('00000000-0000-0000-0000-000000004205')), 'nobody else sees it'); select t.fails($$select dm_pin('00000000-0000-0000-0000-000000004205', '00000000-0000-0000-0001-000000004201')$$, 'not_found');
select t.as_user('00000000-0000-0000-0000-000000004201'); select dm_delete('00000000-0000-0000-0001-000000004201'); select t.ok((select count(*) = 0 from dm_pinned('00000000-0000-0000-0000-000000004205')), 'gone with the message');
reset role;
-- 1.0.45: steps and rides handed in while the app is closed; what a Guardian sees of a day
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000450' || i)::uuid from generate_series(1, 3) i on conflict do nothing;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-00000000450' || i)::uuid, 'Bg' || i, '25-34' from generate_series(1, 3) i on conflict (id) do update set age_band = excluded.age_band;
insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000004502', '00000000-0000-0000-0000-000000004501') on conflict do nothing;
create temp table k45(k text); grant all on k45 to anon, authenticated; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000004501'); insert into k45 select bg_key('dev-aaaa1'); select t.fails($$select * from bg_keys$$, 'permission denied');
select steps_put('dev-aaaa1', jsonb_build_object(current_date, 3000)); reset role; set role anon;
select t.ok(not bg_put(repeat('a', 64), '{}'::jsonb), 'an unknown key does nothing'); select t.fails($$select bg_key('dev-aaaa1')$$, 'permission denied'); select t.fails($$select guard_days('00000000-0000-0000-0000-000000004501')$$, 'permission denied');
select t.ok(bg_put((select k from k45), jsonb_build_object(current_date, 2000, current_date - 40, 900), jsonb_build_array(jsonb_build_object('k', 'bike', 's', 1800, 'km', 9, 't', extract(epoch from now() - interval '2 hours') * 1000), jsonb_build_object('k', 'bike', 's', 60, 'km', 90, 't', extract(epoch from now()) * 1000), jsonb_build_object('k', 'plane', 's', 600, 'km', 1, 't', extract(epoch from now()) * 1000))), 'the key hands in'); reset role;
select t.ok((select count(*) = 1 and max(steps) = 3000 from daily_steps where user_id = '00000000-0000-0000-0000-000000004501'), 'never smaller, no old day'); set role anon; select bg_put((select k from k45), jsonb_build_object(current_date, 5200), '[]'::jsonb || jsonb_build_array(jsonb_build_object('k', 'bike', 's', 1800, 'km', 9, 't', extract(epoch from now() - interval '2 hours') * 1000))); reset role; set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000004502'); create temp table g45 as select guard_days('00000000-0000-0000-0000-000000004501') as j; select t.ok((select (j ->> 'ok')::boolean and j ->> 'steps' is null and not (j ->> 'kcal')::boolean and jsonb_array_length(j -> 'ways') = 1 and (j -> 'ways' -> 0 ->> 'km')::numeric = 9 from g45), 'the ride is seen, steps only after a yes');
select t.as_user('00000000-0000-0000-0000-000000004503'); select t.fails($$select guard_days('00000000-0000-0000-0000-000000004501')$$, 'not_guardian');
select t.as_user('00000000-0000-0000-0000-000000004501'); select set_guard_full(true); insert into activities(client_id, kind, km, seconds, started_at) values ('a45', 'bike', 9.1, 1790, now() - interval '119 minutes');
select t.as_user('00000000-0000-0000-0000-000000004502'); select t.ok((select (j -> 'steps' ->> current_date::text)::int = 5200 and (j ->> 'kcal')::boolean and jsonb_array_length(j -> 'ways') = 0 and j ->> 'at' is not null from (select guard_days('00000000-0000-0000-0000-000000004501') as j) q), 'steps after a yes; the ride is not counted twice');
reset role; update profiles set age_band = '13-17' where id = '00000000-0000-0000-0000-000000004501'; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000004502'); select t.ok(not (guard_days('00000000-0000-0000-0000-000000004501') ->> 'kcal')::boolean, 'no calories of a minor');
select t.as_user('00000000-0000-0000-0000-000000004501'); select delete_my_data(); reset role; select t.ok((select count(*) = 0 from bg_keys), 'the key goes with the account'); set role anon; select t.ok(not bg_put((select k from k45), '{}'::jsonb), 'and hands in nothing more'); reset role; set role authenticated;
-- 1.0.50: the admin panel, and two people who are each other's Guardian
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000500' || i)::uuid from generate_series(1, 4) i on conflict do nothing;
insert into profiles(id, display_name, age_band, handle) select ('00000000-0000-0000-0000-00000000500' || i)::uuid, 'Adm' || i, '25-34', 'adm.' || i from generate_series(1, 4) i on conflict (id) do nothing;
insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000005002', '00000000-0000-0000-0000-000000005003'), ('00000000-0000-0000-0000-000000005003', '00000000-0000-0000-0000-000000005002'), ('00000000-0000-0000-0000-000000005004', '00000000-0000-0000-0000-000000005003') on conflict do nothing;
insert into moderators values ('00000000-0000-0000-0000-000000005001') on conflict do nothing; set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000005003'); select t.ok((select both_ways from my_circle() where user_id = '00000000-0000-0000-0000-000000005002') and not (select both_ways from my_circle() where user_id = '00000000-0000-0000-0000-000000005004'), 'each other''s Guardian');
select t.fails($$select admin_overview()$$, 'not_moderator'); select t.fails($$select admin_people('')$$, 'not_moderator'); select t.fails($$select admin_health()$$, 'not_moderator'); select t.fails($$select news_send('a', 'b')$$, 'not_moderator'); select t.fails($$select admin_suspend('00000000-0000-0000-0000-000000005002', 7, 'x')$$, 'not_moderator'); select t.fails($$select news_drop('00000000-0000-0000-0000-000000005002')$$, 'not_moderator'); select t.fails($$select * from news$$, 'permission denied');
select t.as_user('00000000-0000-0000-0000-000000005001'); select t.ok((select (j ->> 'people')::int >= 4 and jsonb_array_length(j -> 'days') = 14 from (select admin_overview() as j) q), 'overview'); select t.ok(admin_health() ->> 'server' = breath_schema(), 'health');
select t.ok((select jsonb_array_length(admin_people('@adm.')) = 4), 'found by Breath ID'); select t.ok((select admin_people('adm.2') -> 0 ?| array['km', 'steps', 'phone', 'email', 'route', 'age_band']) = false, 'nothing private'); select t.ok(jsonb_array_length(admin_people('%')) = 0, 'a percent sign is only a letter');
select t.fails($$select admin_suspend('00000000-0000-0000-0000-000000005002', 7, ' ')$$, 'reason_needed'); select t.fails($$select admin_suspend('00000000-0000-0000-0000-000000005001', 7, 'x')$$, 'is_moderator'); select t.fails($$select admin_suspend('00000000-0000-0000-0000-000000005002', 9999, 'x')$$, 'bad_days');
select admin_suspend('00000000-0000-0000-0000-000000005002', 7, 'spam'); select t.ok((select admin_people('adm.2') -> 0 ->> 'until' is not null), 'suspended');
select t.as_user('00000000-0000-0000-0000-000000005002'); select t.fails($$select post_new('{"body": "hi", "visibility": "friends"}'::jsonb)$$, 'suspended'); select t.ok((select count(*) = 1 from my_notifications() where type = 'mod_removed'), 'told why');
select t.as_user('00000000-0000-0000-0000-000000005001'); select admin_suspend('00000000-0000-0000-0000-000000005002', 0); select t.ok((select admin_people('adm.2') -> 0 ->> 'until' is null), 'lifted'); select t.fails($$select news_send(' ', null)$$, 'empty'); reset role; update profiles set born = born where false; set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000005001'); select pg_sleep(0.01); select news_send('سلام', 'Hello'); reset role; update news set created_at = clock_timestamp() + interval '1 second'; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005003'); select t.ok(news_now() ->> 'en' = 'Hello', 'everybody hears it');
select t.as_user('00000000-0000-0000-0000-000000005001'); select news_drop((news_now() ->> 'id')::uuid); select t.ok(news_now() is null, 'taken back'); reset role;
-- 1.0.54: days a Guardian does not see. 5401 = the person, 5402 and 5403 = Guardians, 5404 = a friend
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000540' || i)::uuid from generate_series(1, 4) i on conflict do nothing;
insert into profiles(id, display_name, age_band, show_on_board) select ('00000000-0000-0000-0000-00000000540' || i)::uuid, 'Hid' || i, '25-34', true from generate_series(1, 4) i on conflict (id) do update set display_name = excluded.display_name, age_band = excluded.age_band, show_on_board = true;
insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000005402', '00000000-0000-0000-0000-000000005401'), ('00000000-0000-0000-0000-000000005403', '00000000-0000-0000-0000-000000005401') on conflict do nothing;
insert into friendships(user_a, user_b) values ('00000000-0000-0000-0000-000000005401', '00000000-0000-0000-0000-000000005404') on conflict do nothing;
insert into promises(user_id, guardian, kind, target, from_day, to_day) values ('00000000-0000-0000-0000-000000005401', '00000000-0000-0000-0000-000000005402', 'km', 50, current_date - 5, current_date + 1);
insert into promises(user_id, guardian, kind, target, from_day, to_day, told) values ('00000000-0000-0000-0000-000000005401', '00000000-0000-0000-0000-000000005402', 'km', 3, current_date - 7, current_date - 1, true);
create or replace function t.g(i int) returns jsonb language sql as $$ select jsonb_build_object('acts', (select count(*) from friend_activities(u)), 'week', (select week_km from profile_view(u)), 'n', (select activities from profile_view(u)), 'race', (select steps from circle_week() where user_id = u), 'circle', (select week_km from my_circle() where user_id = u),
  'board', (select km from board(7, 'walk') where name = 'Hid1'), 'days', guard_days(u) -> 'steps', 'off', guard_days(u) -> 'off', 'gkm', guard_garden(u) #> '{week,now,km}', 'gq', guard_garden(u) #> '{week,now,quiet}', 'gd', guard_garden(u) #> '{week,now,days}', 'run', guard_garden(u) #> '{week,now,run}',
  'p', (select done from my_promises() where running), 'pe', (select done from my_promises() where not running), 'kept', (select kept from my_promises() where not running)) from (select '00000000-0000-0000-0000-000000005401'::uuid as u) q $$;
grant execute on function t.g(int) to authenticated;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005401'); select set_guard_full(true);
insert into activities(client_id, kind, km, seconds, started_at) select 'h' || i, 'walk', 2, 1500, (current_date - i) + interval '12 hours' from generate_series(1, 4) i;
reset role; insert into daily_steps(user_id, day, steps) select '00000000-0000-0000-0000-000000005401', current_date - i, 4000 from generate_series(0, 4) i on conflict (user_id, day) do update set steps = 4000; set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000005402'); create temp table h0 as select t.g(1) as j; select t.ok((select (j ->> 'acts')::int = 4 and (j ->> 'week')::numeric = 8 and (j ->> 'gkm')::numeric = 8 and (j ->> 'run')::int = 4 and (j ->> 'p')::numeric = 8 and j -> 'off' = '[]'::jsonb from h0), 'before: everything');
select t.fails($$select * from day_hides$$, 'permission denied'); select t.fails($$select day_hidden('00000000-0000-0000-0000-000000005401', '00000000-0000-0000-0000-000000005403', current_date)$$, 'permission denied'); select t.ok((select count(*) = 0 from my_hidden_days()), 'nobody sees the rules of others');
-- hidden from one of two
select t.as_user('00000000-0000-0000-0000-000000005401'); select t.ok((select count(*) = 2 from hide_days(array[current_date - 2, current_date - 3], array['00000000-0000-0000-0000-000000005402']::uuid[], 'UTC')), 'two days, one Guardian');
select t.ok((select count(*) = 4 from friend_activities('00000000-0000-0000-0000-000000005401')) and (select done = 8 from my_promises() where running), 'I see everything of mine');
select t.as_user('00000000-0000-0000-0000-000000005402'); create temp table h1 as select t.g(1) as j;
select t.ok((select (j ->> 'acts')::int = 2 and (j ->> 'week')::numeric = 4 and (j ->> 'n')::int = 2 and (j ->> 'circle')::numeric = 4 and (j ->> 'board')::numeric = 4 and (j ->> 'gkm')::numeric = 4 and not (j -> 'days') ? (current_date - 2)::text and (j -> 'days') ? (current_date - 1)::text and jsonb_array_length(j -> 'off') = 2 from h1), 'gone from every number');
select t.ok((select (h1.j ->> 'gq')::int = (h0.j ->> 'gq')::int and (h1.j ->> 'gd')::int = (h0.j ->> 'gd')::int - 2 and (h1.j ->> 'run')::int = 2 from h0, h1), 'a hidden day is neither quiet nor a break'); select t.ok((select (j ->> 'p')::numeric = 4 and (j ->> 'pe')::numeric = 3 and (j ->> 'kept')::boolean from h1), 'promises: the running one without it, the kept one stays kept');
select t.as_user('00000000-0000-0000-0000-000000005403'); select t.ok((select (j ->> 'acts')::int = 4 and (j ->> 'week')::numeric = 8 and j -> 'off' = '[]'::jsonb from (select t.g(1) as j) q), 'the other Guardian still sees them');
-- from all, a friend is not touched, and somebody who becomes a Guardian later is meant too
select t.as_user('00000000-0000-0000-0000-000000005401'); select count(*) from hide_days(array[current_date - 1], null, 'Europe/Rome');
select t.as_user('00000000-0000-0000-0000-000000005403'); select t.ok((select (j ->> 'acts')::int = 3 from (select t.g(1) as j) q), 'hidden from all');
reset role; insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000005404', '00000000-0000-0000-0000-000000005401'); set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005404'); select t.ok((select (j ->> 'acts')::int = 3 from (select t.g(1) as j) q), 'a new Guardian too');
-- the clock of the person decides: 23:30 in UTC is already the next day in Tehran
select t.as_user('00000000-0000-0000-0000-000000005401'); insert into activities(client_id, kind, km, seconds, started_at) values ('h9', 'walk', 1, 700, ((current_date - 6) + time '23:30') at time zone 'UTC'); select count(*) from hide_days(array[current_date - 5], null, 'Asia/Tehran');
select t.as_user('00000000-0000-0000-0000-000000005403'); select t.ok((select count(*) = 3 from friend_activities('00000000-0000-0000-0000-000000005401')), 'by the clock of the person');
-- shown again, and what is not allowed
select t.as_user('00000000-0000-0000-0000-000000005401'); select t.ok((select count(*) = 0 from hide_days(array[current_date - 1, current_date - 2, current_date - 3, current_date - 5], array[]::uuid[], 'nonsense')), 'shown again'); select t.fails($$select * from hide_days(array[current_date], array['00000000-0000-0000-0000-000000004201']::uuid[])$$, 'not_guardian'); select t.fails($$select * from hide_days(array[current_date + 100], null)$$, 'bad_days'); select t.fails($$select * from hide_days(array[]::date[], null)$$, 'bad_days');
select t.as_user('00000000-0000-0000-0000-000000005402'); select t.ok((select t.g(1) -> 'days' = h0.j -> 'days' from h0), 'as before');
select t.as_user('00000000-0000-0000-0000-000000005401'); select count(*) from hide_days(array[current_date + 3], null, 'UTC'); select delete_my_data(); reset role; select t.ok((select count(*) = 0 from day_hides where user_id = '00000000-0000-0000-0000-000000005401'), 'gone with the account');
-- the same person was invited by a Guardian: the best day and the week beside the invitation go as soon as a day in them is hidden
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000541' || i)::uuid from generate_series(1, 2) i on conflict do nothing;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-00000000541' || i)::uuid, 'Inv' || i, '25-34' from generate_series(1, 2) i on conflict (id) do update set age_band = excluded.age_band;
insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000005412', '00000000-0000-0000-0000-000000005411'); insert into coffee_invites(inviter, new_user, started_at) values ('00000000-0000-0000-0000-000000005412', '00000000-0000-0000-0000-000000005411', now() - interval '2 days') on conflict do nothing;
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005411'); insert into activities(client_id, kind, km, seconds, started_at) values ('i1', 'walk', 1, 800, now() - interval '1 day');
select t.as_user('00000000-0000-0000-0000-000000005412'); select t.ok((select x ->> 'week' is not null and x ->> 'day' is not null from jsonb_array_elements(coffee_mine() -> 'invites') x), 'the way of somebody I guard');
select t.as_user('00000000-0000-0000-0000-000000005411'); select count(*) from hide_days(array[current_date - 1], null, 'UTC');
select t.as_user('00000000-0000-0000-0000-000000005412'); select t.ok((select x ->> 'week' is null and x ->> 'day' is null from jsonb_array_elements(coffee_mine() -> 'invites') x), 'no sum with a hidden day in it'); reset role;
-- a new function that reads activities or steps must ask way_hidden / day_hidden, or be named here with a reason: only my own numbers, sums of whole groups or cities, challenges one has joined, the server's own work
do $$ declare bad text; begin
  select string_agg(p.proname, ', ' order by p.proname) into bad from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~ '(\mactivities\M|\mdaily_steps\M|\mbg_keys\M|coffee_way|coffee_points|challenge_progress|promise_done)' and p.prosrc !~ '(way_hidden|day_hidden|promise_seen)'
    and p.proname not in ('activities_once', 'admin_overview', 'bg_key', 'bg_put', 'bg_tidy', 'challenge_board', 'challenge_progress', 'coffee_check', 'coffee_cups', 'coffee_points', 'coffee_walked', 'coffee_way', 'delete_my_data', 'duel_now', 'group_board', 'group_km', 'group_page', 'my_challenges', 'my_counts', 'place_board', 'promise_done', 'purge_inactive', 'redeem_offer', 'steps_put');
  if bad is not null then raise exception 'shows days without asking whether they are hidden: %', bad; end if;
end $$;
-- 1.0.55: the terms of use, and reports about a group
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000550' || i)::uuid from generate_series(1, 2) i on conflict do nothing; insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-00000000550' || i)::uuid, 'Trm' || i, '25-34' from generate_series(1, 2) i on conflict (id) do nothing;
insert into groups(id, name, about, visibility, owner) values ('00000000-0000-0000-0055-000000000001', 'Bad words', 'worse words', 'public', '00000000-0000-0000-0000-000000005501'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000005502'); select terms_accept('2026-12-29'); select t.fails($$select terms_accept('x')$$, 'bad_version'); reset role; select t.ok((select terms_v = '2026-12-29' and terms_at is not null from profiles where id = '00000000-0000-0000-0000-000000005502'), 'kept who agreed'); set role authenticated;
select t.as_user('00000000-0000-0000-0000-000000005502'); select report_content('group', '00000000-0000-0000-0055-000000000001', 'spam'); reset role;
insert into moderators values ('00000000-0000-0000-0000-000000005001') on conflict do nothing; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005001');
select t.ok((select count(*) = 1 from mod_queue() q where q ->> 'target' = 'group' and q ->> 'body' like 'Bad words%'), 'the moderators see it'); select mod_decide('group', '00000000-0000-0000-0055-000000000001', 'remove', 'insults'); reset role;
select t.ok((select name like 'Group %' and about is null and visibility = 'invite' from groups where id = '00000000-0000-0000-0055-000000000001'), 'name and text are gone'); select t.ok((select count(*) = 0 from content_reports where target = 'group' and resolved_at is null), 'settled');
-- 1.0.59: posts for Guardians too, posts that come back, explore, the bell of a friend, an age that is never wiped
reset role; insert into auth.users(id) select ('00000000-0000-0000-0000-00000000590' || i)::uuid from generate_series(1, 6) i on conflict do nothing;
insert into profiles(id, display_name, age_band) select ('00000000-0000-0000-0000-00000000590' || i)::uuid, 'Pst' || i, case when i = 6 then '13-17' else '25-34' end from generate_series(1, 6) i on conflict (id) do update set age_band = excluded.age_band, display_name = excluded.display_name;
insert into friendships(user_a, user_b) values ('00000000-0000-0000-0000-000000005901', '00000000-0000-0000-0000-000000005902'); insert into circle_links(supporter, member) values ('00000000-0000-0000-0000-000000005903', '00000000-0000-0000-0000-000000005901');
set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005902'); select t.ok(not post_bell('00000000-0000-0000-0000-000000005901'), 'the bell is off at first'); select t.ok(post_bell('00000000-0000-0000-0000-000000005901', true), 'the bell is on');
select t.as_user('00000000-0000-0000-0000-000000005904'); select t.fails($$select post_bell('00000000-0000-0000-0000-000000005901', true)$$, 'not_friends');
select t.as_user('00000000-0000-0000-0000-000000005901'); select post_new('{"kind":"walk","km":1.2,"seconds":900,"body":"first","visibility":"friends"}'); select post_new('{"kind":"walk","km":2,"seconds":1500,"body":"only me","visibility":"me"}');
select t.as_user('00000000-0000-0000-0000-000000005902'); select t.ok((select count(*) = 1 from my_notifications() where type = 'friend_post'), 'one bell for the post of a friend, none for the one only for himself'); select t.ok((select count(*) = 1 from page_posts('00000000-0000-0000-0000-000000005901')), 'a friend sees the post');
select t.as_user('00000000-0000-0000-0000-000000005903'); select t.ok((select count(*) = 1 from page_posts('00000000-0000-0000-0000-000000005901')), 'a Guardian who is no friend sees it too'); select t.ok((select count(*) = 1 from feed2() x where x ->> 'body' = 'first'), 'and in the feed'); select t.ok((select count(*) = 0 from my_notifications() where type = 'friend_post'), 'no bell without asking');
select t.as_user('00000000-0000-0000-0000-000000005904'); select t.ok((select count(*) = 0 from page_posts('00000000-0000-0000-0000-000000005901')), 'a stranger does not'); select t.ok((select count(*) = 0 from explore() x where x ->> 'name' = 'Pst1'), 'explore has nothing of a private page');
select t.as_user('00000000-0000-0000-0000-000000005901'); select post_delete((select (x ->> 'id')::uuid from page_posts('00000000-0000-0000-0000-000000005901') x where x ->> 'body' = 'first')); select t.ok((select count(*) = 1 from page_posts('00000000-0000-0000-0000-000000005901')), 'removed'); select t.ok((select count(*) = 1 and min((x ->> 'days')::int) = 30 from posts_removed() x), 'it waits 30 days');
select t.as_user('00000000-0000-0000-0000-000000005902'); select t.ok((select count(*) = 0 from page_posts('00000000-0000-0000-0000-000000005901')), 'nobody sees a removed post'); select t.ok((select count(*) = 0 from posts_removed()), 'nor the list'); reset role; create temp table t59 as select id from posts where body = 'first' and author = '00000000-0000-0000-0000-000000005901'; grant select on t59 to authenticated; set role authenticated;
select t.fails($$select post_restore((select id from t59))$$, 'not_found'); select post_erase((select id from t59));
select t.as_user('00000000-0000-0000-0000-000000005901'); select post_restore((select id from t59)); select t.ok((select count(*) = 2 from page_posts('00000000-0000-0000-0000-000000005901')), 'back again'); select t.ok((my_counts() ->> 'posts')::int = 2 and (my_counts() ->> 'friends')::int = 1, 'the counts');
select post_delete((select id from t59)); reset role; update posts set deleted_at = now() - interval '31 days' where id = (select id from t59); select t.ok(posts_tidy() = 1, 'one is cleared away'); select t.ok(not exists (select 1 from posts where id = (select id from t59)), 'gone after 30 days');
update profiles set age_band = null where id = '00000000-0000-0000-0000-000000005901'; select t.ok((select age_band = '25-34' from profiles where id = '00000000-0000-0000-0000-000000005901'), 'an empty age does not wipe a known one'); update profiles set age_band = '35-49' where id = '00000000-0000-0000-0000-000000005901'; select t.ok((select age_band = '35-49' from profiles where id = '00000000-0000-0000-0000-000000005901'), 'a new one counts');
set role authenticated; select page_save(true, 'hello'); reset role; insert into pages(user_id, is_public) values ('00000000-0000-0000-0000-000000005901', true) on conflict (user_id) do update set is_public = true; set role authenticated; select t.as_user('00000000-0000-0000-0000-000000005901'); select post_new('{"kind":"walk","km":3,"seconds":2000,"body":"for all","visibility":"public"}');
select t.ok((select count(*) = 0 from explore() x where x ->> 'body' = 'for all'), 'never my own'); select t.as_user('00000000-0000-0000-0000-000000005904'); select t.ok((select count(*) = 1 from explore() x where x ->> 'body' = 'for all'), 'an adult finds it in explore'); select t.as_user('00000000-0000-0000-0000-000000005906'); select t.ok((select count(*) = 0 from explore()), 'a minor sees no explore');
select t.as_user('00000000-0000-0000-0000-000000005905'); select block_user('00000000-0000-0000-0000-000000005901'); select t.ok((select count(*) = 0 from explore() x where x ->> 'body' = 'for all'), 'nor somebody who blocked the author'); reset role;
select 'SOCIAL_RULES_OK' as result;
-- 1.0.29: without an account only the version number may be asked, and nobody can ask who is friends with whom or who blocked whom
reset role;
do $$ declare bad text; begin
  select string_agg(p.oid::regprocedure::text, ', ') into bad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname not in ('breath_schema', 'bg_put') and has_function_privilege('anon', p.oid, 'execute') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
  if bad is not null then raise exception 'anon can call: %', bad; end if;
  if has_function_privilege('authenticated', 'public.are_friends(uuid, uuid)', 'execute') or has_function_privilege('authenticated', 'public.blocked_between(uuid, uuid)', 'execute') then raise exception 'friend graph is open'; end if;
end $$;
select 'LOCKS_OK';
