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
select t.ok(send_request('00000000-0000-0000-0000-0000000000a5', 'guard_you') = 'sent', 'Marco offers to be... (second direction request)');
select t.as_user('00000000-0000-0000-0000-0000000000a5');
select t.ok(send_request('00000000-0000-0000-0000-0000000000a6', 'guard_me') = 'accepted', 'a matching request is accepted straight away');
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
set role anon;
select t.fails($$select search_people('sara')$$, 'permission denied');
select t.fails($$select accept_support('ABC')$$, 'permission denied');
reset role;
select 'SOCIAL_RULES_OK' as result;
