# Breath (نفس) — handoff for new sessions
Owner: Hadi (Decelio, decelio.com, Turin). Answers in Persian or English, wants outlines approved before big builds.

## Product philosophy (agreed 2026-12-16)
1. **Earth first**: replace short trips with walking/cycling — e.g. walk part of the commute ("get off two stops early", "walk to the next tram stop"). Goal: less pollution; indirectly supports cities and public transport.
2. **Personal rewards**: discounts, free coffee, health-insurance cashback for staying active.
3. **Data value, privacy-safe**: only aggregated, anonymised mobility insights (opt-in) for cities/businesses; never sell personal or Health Connect data (Play + GDPR rules).
Social: free comments with report/block; strong safety (privacy zones, hide start/end, no exact live location to strangers, minors protected).

## Stack
Capacitor 7 web app in `www/` (app.js, cloud.js, i18n*.js — en, fa, it, de, nl) + Android shell `android/` (package com.decelio.breath, minSdk 26).
Native Java: StepLog/StepStore/StepWorker/BootReceiver (background steps), StepsWidget, AutoDetect, Motion, Health Connect via @capgo/capacitor-health.
Server: Supabase (`supabase/schema.sql`, RLS tests in `supabase/test/`). Credentials in `www/config.js` (URL + publishable/anon key; never the secret key). Download link and join page URL are also there.

## Checks (run all before delivering)
node tests/static.test.js · python3 tests/e2e.py · python3 tests/e2e_cloud.py · python3 tests/e2e_social.py · (android) ./gradlew testDebugUnitTest lintDebug assembleDebug bundleRelease
Store assets: `python3 tests/store_shots.py`, texts in `store/listing.md`.
Signing key is NOT in the repo (owner keeps Breath-upload-key.zip).

## Status
**1.0.12 (2026-12-18): Firebase push.** google-services.json (project breath-6faa8) in android/app; @capacitor/push-notifications; setupPush() in app.js; push_send() + Edge Function supabase/functions/push (setup steps in its README; owner deploys via dashboard, Verify JWT off, secrets FIREBASE_SERVICE_ACCOUNT + PUSH_SECRET). Challenges refuse past dates. Owner wishlist for next builds (outline approved first): Telegram-like chat (replies, voice, media, one thread), calendar export + in-app reminders for challenges, group invite links/join by ID, social redesign closer to Telegram, Tiny Tree animated assistant (hybrid brain: offline answers + AI via Supabase with daily cap).
**1.0.11 (2026-12-18): friend requests + bell fixed.** Root cause: server never got the 1.0.10 schema (owner ran schema.sql from main/1.0.9 — main is ancient; always give the owner the raw link of the release branch: https://raw.githubusercontent.com/HadiGhavi/breath-app/release/<version>/supabase/schema.sql). App now falls back to a basic profile save on an older server and shows a "server needs an update" card; `breath_schema()` must be bumped with every version (static test enforces package.json = config.js = build.gradle = schema.sql). schema.sql must stay re-runnable (CI runs it twice). cloud_smoke.py does a real two-person request/notification/DM flow. Note: the Android release does NOT wait for the live check (only test + database jobs).
1.0.10: notifications table + bell (triggers on requests/comments/cheers/invites; nudge; dm), profiles (profile_view, posts_of; avatar 160px jpeg, phone, *_vis), direct messages (dm_*), Guardian nudge + "walk together", pull-to-refresh (refreshNow), session fix in cloud.js (timeouts, single-flight renew, needsNew/startOver). Owner decision: in-app calls postponed (cost); tel:/WhatsApp links only. Push: push_tokens/push_config + trigger via pg_net are in schema; still TODO = Firebase google-services.json from owner, Edge Function "push" (FCM v1, service-account key kept ONLY in Supabase secrets), @capacitor/push-notifications in app.
1.0.9 (stages a-d): History tab + per-kind rankings with total points (estimated activities excluded), friends/Guardians by Breath ID search + requests + blocks, Breath feed (posts with trimmed route, cheers, comments, reports), groups (invites, chat, admins), challenges (together/distance), automatic background GPS (AutoTrackService, opt-in, ACCESS_BACKGROUND_LOCATION). Together tabs: Feed / People / Groups / Challenges. Owner decisions (2026-12-17): fully automatic background GPS; search by name+ID for adults, exact ID for minors; rankings per kind + total points.
Live server check in CI: tests/cloud_smoke.py. After any schema change the owner re-runs supabase/schema.sql in the Supabase SQL editor.
1.0.8: mascot is Tiny Tree (mascot.js, function still named Nafi), invite/support deep links (breath://join, website/join.html, accept_support RPC), Health Connect optional (no forced install), info (i) sheets (texts info_<key>). Supabase project: kcvobqnjzsuxlgthzsxq (EU, Stockholm).
1.0.7 built (route share images with privacy trimming/zones, safer circles enforced in Supabase, auto-detect fixes). 1.0.6: Health Connect, widget, weekly race, partner rewards. Not on Play yet: owner tests first, then Play internal testing, then closed test (12 testers × 14 days).
Next: see 1.0.12 wishlist; owner testing on the phone; moderation review screen for hidden (reported) content; Play internal testing (needs the background-location declaration).
Tests added in 1.0.7: `python3 tests/e2e_social.py`, and `psql -f supabase/test/social.sql` after stub.sql + schema.sql (prints SOCIAL_RULES_OK). Web-demo test hook: `window.BreathTest` (never present in the Android app).
