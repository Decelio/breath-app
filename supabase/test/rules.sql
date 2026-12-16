-- Row-level security tests for the weekly race and rewards. Expected errors are part of the test.
\set ON_ERROR_STOP 1
grant all on all tables in schema public to authenticated;
revoke select on public.offers from authenticated;
grant select (id, partner, title, details, lang, city, min_km_30d, url, ends_at) on public.offers to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-00000000000c');
insert into profiles (id, display_name) values ('00000000-0000-0000-0000-00000000000a','Hadi'),('00000000-0000-0000-0000-00000000000b','Sara'),('00000000-0000-0000-0000-00000000000c','Stranger');
insert into circle_links values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a');
insert into offers (partner,title,min_km_30d,code) values ('Caffè Verde','10% off',5,'BREATH10');
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into daily_steps (day, steps) values (current_date, 1488) on conflict (user_id, day) do update set steps = excluded.steps;
insert into daily_steps (day, steps) values (current_date, 5200) on conflict (user_id, day) do update set steps = excluded.steps;
set request.uid = '00000000-0000-0000-0000-00000000000b';
insert into daily_steps (day, steps) values (current_date, 3000);
set request.uid = '00000000-0000-0000-0000-00000000000c';
insert into daily_steps (day, steps) values (current_date, 9999);
set request.uid = '00000000-0000-0000-0000-00000000000a';
select name, steps, is_me from circle_week();
select count(*) as steps_rows_visible_to_a from daily_steps;
select id, partner, title from offers;
\set ON_ERROR_STOP 0
select code from offers;
select redeem_offer(1);
insert into daily_steps (day, steps) values (current_date - 30, 100);
\set ON_ERROR_STOP 1
insert into activities (kind, km, seconds, started_at) values ('walk', 6, 4000, now() - interval '1 day');
select redeem_offer(1) as code_after_6km;
select delete_my_data();
select count(*) as rows_left from daily_steps;
