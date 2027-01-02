# Checklist of 2026-12-28 (his wish: what is not done, what was removed, what he was asked and did not answer)

## START HERE (2027-01-02, 12:31; he proposed to go on in a new chat)

**Added 2027-01-02, afternoon:** the rankings of three months and a year are BUILT in work/1.0.64 (versionCode 68, schema 1.0.64), not released: waits for his yes, then update-1.0.64.sql BEFORE the app. Also in it since his answer of 14:12: "Last 7 days", "Show my password", "Delete account" on the page Account.
**His answers of 14:12:** 1.0.63 passed Google and is published in the test; ways counted by the steps of the phone with a known beginning and end go on giving coffee and points (settled, do not ask again).
**His words of 2027-01-02, 16:54:** update-1.0.64.sql is run and fine; 1.0.64 is NOT released for now ("the changes are not enough for a version, let us sit and check"). He wants the Guardian page thought through again from what users say, the other parts too, and an answer to "why should anybody install Breath". Research and proposal: docs/research-guardian.md; waits for his yes.
**Waits for his yes: a new order of Settings** (he: "still not satisfied, confusing and unclear, better categories"). Proposed: top tiles My page, Coffee, Badges, Rewards; six rows with a line under each: Account (photos, e-mail, password, gender, phone number, delete) · Steps and activity (daily goal, soil minimum, detection, route, watch, checks) · Reminders and notifications (only what rings, rest days) · Privacy (plus read receipts and @all) · Look and language (language, calendar, themes, playful, the sapling assistant, card of the week) · Data and backup; then Tools (with My reports and Mutualism) and Help (guide, support, about). Nothing is removed. Change docs/app-map.json only after his yes.

**Added 2027-01-02, 13:01:**
- Google Play stopped version 67 (1.0.63) at "Missing sign-in details". He filled in the form (App content > Sign-in details, answer Yes) with HIS OWN account, which is a moderator. Advised, not confirmed: make a demo account (adult, used for nothing else), put it into the form, Save, Publishing overview > Send for review, and only then change the password of his own account. Ask him whether this is done and whether the version was sent for review. Never ask for the password.
- Points and coffee, read in the code: km x points of the kind (walk, run, wheel 10, hike 12, bike 4, mtb 5), only ways with est = false. Ways counted by the steps of the phone with a known beginning and end (a.sw, f.cut) DO count; only guesses (f.guess, or neither steps nor GPS) do not. The earlier answer "they do not count" was wrong and he was told. Proposed: leave it so; no answer yet.
Released and live: app and web version 1.0.63, server 1.0.63 (run, checked). Work goes on in branch work/1.0.64; the version number there is still 1.0.63.
**Decided by him (2027-01-02, 12:31: "سی روز گذشته بمونه، رنک سه ماهه و یک ساله هم بد نیست"), to build in 1.0.64:**
- Rankings: the last 30 days stay; the label "This month" becomes "last 30 days" (five languages). Two new spans: three months and one year.
- The server caps every ranking at 31 days: least(greatest(days, 1), 31) in board, group_board, place_board, group_rank (the LAST definition of each in schema.sql counts). Raise it to 366 there, NOT in duel_new. Needs a short update-1.0.64.sql for him. Look at the speed of a year with many people (index on started_at). People who joined lately have less to show: say so in the "i" text. The rules of hidden days stay.
**Waits for his answer:** may a walk counted only by the phone's own steps give coffee and rank points? Now: no; proposed: leave it so.
**Waits for him:** the aab of 1.0.63 in the closed test; "Copy report" from the admin panel one day after installing (why no reminder came on 1 January); the yes on the card in History for 22 December; a real photo of spring for the site; does he want breath.html in the new style.
**Google:** the 14 days count while at least 12 testers stay opted in without a break; about 15 January at the earliest he can apply for production.
**Never tried on real devices:** back button in Safari on an iPhone; the counting of walks whose end Android never told, with a real walk.
**People nearby who have Breath** (both visible, rough distance, adults only): issue 27, after the six-week test. Supabase maintenance: 5 January, 13:00 to 16:00.

**2027-01-02, 10:15:** 1.0.63 released after a review (his words "یه بررسی عمیق بکن ... بعد بیا ورژن بده برا گوگل"). Server 1.0.63 is run (checked). Waiting for him: the aab into the closed test, the full report of his phone, should a walk counted only by the phone's own steps give coffee and rank points (now: no), "this month" in the rankings = last 30 days or the month of the calendar.

**2027-01-01, 21:29:** 1.0.61 released on his words "با بحثایی که شده ورژن بده". 22:16: his yes to the coffee rule and to Settings without Settings: 1.0.62. Waiting for him: update-1.0.62.sql, the aab, correcting the old walk of 22 December, the full report of his phone (why no reminder came on 1 January although both switches are on).

## Order (proposed 2026-12-28 evening, waits for his yes)
1. Google Play: account, declarations, internal test, closed test. The first 12 people of the six-week test are its testers.
2. Six-week test (docs/six-weeks.md): one-page guide, invitation, three ways of known length.
3. Guardian of a parent (issue 23), then the health notebook (20), sleep and patterns (22).

## Before Google Play
- The app asks Health Connect for more than it uses in the first plan: check heart rate, weight and every WRITE permission; take out what no feature needs (Google wants a reason for each one).
- READ_CONTACTS and ACCESS_BACKGROUND_LOCATION: declaration, a short video, the words in the app before the question.
- The key: people who have the APK must be able to update from Play with their data (own signing key in Play App Signing). Prove it on the emulator first.
- privacy.html: name and address; data safety form; page to delete an account; pictures of the store in spoken Persian.
- Own routing server or a paid one before many people come (issue 5), licence (issue 7).

## Mine
- Site pictures still show the old written Persian.
- Guide and invitation for the six-week test.
- The film through the city in final quality was never finished on the emulator (too slow without a graphics chip); needs his phone.
- The last fix of the ride recording (27 December) was checked by tests, not on the emulator: push phone/detect<n>.
- Forest league (1), sapling to personalise (2), one complete look.

## Decided on 2026-12-28, 18:28
- Workouts of a watch: read them too (new Health Connect permission READ_EXERCISE; explain it in the app and in the Play form; the same way must not count twice).
- Old ways that were saved too long: correct them, but ask the person first (show old and new length).
- The walk together after quiet days ("rescuer"): yes, without a coffee, after the six-week test.
- The sapling on Home stays as smooth as it is.
- Licence: **not open source** (his decision of 2026-12-28, 19:47; it replaces the AGPL yes of the same evening). No LICENSE file. What follows: Transitous (trams, buses, trains) accepts only open-source and non-commercial apps, so the planner needs an own MOTIS server or a paid service before Google Play; and the repo may become private only after the site and the APK have another public home (the Cloudflare worker reads the branch `site`, the download link is a GitHub release).
- worker text and push function are pasted (checked: assetlinks.json on decelio.com has both keys).
- He sees no problem with the rights to the pictures of the looks; his decision.

## Found in his two pictures of History (the copies in Dual)
- They do not agree on any day (22 Dec: 16.6 against 1.9 km; 26 Dec: nothing against 4.3 km).
- The card above counts measured ways only (2 km in the Persian copy), the calendar shows an estimate when nothing was measured. So nearly all ways of the Persian copy are guesses without a route: find out why that copy gets no place in the background (permission "all the time", battery limits, second profile), and mark an estimate in the calendar with ≈.
- The month of the card begins on the 1st of the Gregorian month, the calendar under it is Persian: the same month for both.
- The title says "۱۴۰۵ دی"; it must be "دی ۱۴۰۵".
- "Is a walk or ride missing?" shows nothing for the ride of 27 December: Android told Breath nothing at all. Look at battery limits, not at the arithmetic.
- Watch: Samsung Health may read everything ("Allow all") and Breath may read steps. Permissions are not the fault. Next: does Health Connect hold steps written by Samsung Health?

## Still open with him
1. Health Connect > Data and access > Activity > Steps: is there an entry of Samsung Health? 2. Picture of the map faults. 3. Three ways of known length. 4. Play developer account (his Google account is not one). 5. Moderator: SQL given on 2026-12-28. 6. Whom are we made for first: he spoke with people of 33 to 38, the looks aim at teenagers.

## Words (his, 2026-12-28)
"کنار گذاشته" = we decided to take it out because it was no use. "بعداً" = we want it, it only waits. Issues carry these labels.
- **بعداً**: Italian, German, Dutch (only so that releases are faster; later/); real coffee; satellite map; calls; video in chats.
- **کنار گذاشته**: own pictures as a look; shields for days in a row (now the water in the soil); separate "follow" for people; the looks Claude drew; the thirsty sapling in the water reminder.

## Added on 2026-12-30
- He says a moving route could be shared in an earlier version and is gone: code of 1.0.47 to 1.0.55 still has all three films; a picture from his phone is needed.
- StepStart on his phone: does a walk that Android misses get its route? Report line "begun by steps".
- Data safety form in the Play Console: steps and activity are sent by themselves from 13 on, so "required", and e-mail is in the list. Compare the preview.
- Later: change the password of the key file (it was seen in a picture), then the two secrets.

## Added on 2026-12-31
- Google Play: the closed test (Alpha) is live with 1.0.57; 4 of 12 testers; countries Germany, Iran, Italy, Netherlands. He has installed it from Google Play himself. From now on every version comes as an aab into the same closed test.
- "Item not found" for some testers. To check in this order: member of the group (not only invited), opted in through the link, the same Google account in the Play Store, the country of that account is in the list, still opted in to the internal test (Google: then not eligible for the closed one until they leave it).
- Proposed for 1.0.58, built on 2026-12-31 in 1.0.58 after his message of 9:52, release WAITS FOR HIS YES: (1) rankings at the top of Social > Together, the way through History stays, the step race stays; (2) Guardian page in two parts, "my Guardian" and "I am the Guardian of", each person with three steps promise, seen, result, one wide button under it; (3) ten taps on the sapling itself.
- Seen in the pictures of e2e_guard.py: the floating sapling (.tt-fab, 62 px, bottom 92 px) covers "ask for a promise" on the Guardian page. Proposal: on Guardian and Together it stands at the end of the page.
- Why ten taps on the sapling did nothing: the first tap opens the assistant (tt-open), and the counter in 16l-hold.js goes back to 0 on everything with data-a. Holding it for 1.6 s works. Proposal: open the assistant 0.3 s later when no second tap follows.
- Routes that did not come in 1.0.55: to be tried by him with 1.0.57 and Breath closed.
- His walk of 31 December (1.0.57 from Google Play, 20 minutes) had no route: the location was not on "all the time", he checked it himself. Not a fault of the recorder; the fault was that nothing told him. To be tried again with the permission.
- Proposals for simplicity that need his yes (told to him on 2026-12-31): one kind of points instead of several; Settings inside Settings; the old "circle" with its own code beside Guardians.
- His decisions of 2026-12-31, 10:51: the two Alex accounts are left alone; no more countries needed (most installed after a few tries); from now on DEBUGGING before anything new, so the five proposals for simplicity wait. 7 of 12 testers; he hopes for 12 the same day. The video for Google stays as it is (Google's page asks for nothing about icons).
- For iPhone visitors (10:53): every address on the site is a link; inside Telegram, Instagram or Chrome one tap opens Safari (x-safari-https), copying stays beside it. The one-tap link was not tried on a real iPhone.
- Checked on 2026-12-31: the push function on the server has all five languages; the worker is pasted (join.html leads to the group and the test).

## 1.0.59 (his messages of 2026-12-31, 14:30, 15:25, 16:03: one big version, take longer, both things together)
- 1.0.58 is live in the closed test and on his phone (installed from Google Play after removing the APK; the old routes went with it).
- Owner to do before or with the release: update-1.0.59.sql, push function again, upload the aab. No change in Supabase > Authentication is needed for the code by mail (it is the mail for a forgotten password).
- Waits for his yes: a copy of the routes in the cloud, only for those who want it (the privacy text would change). A daily backup of the database: Supabase gives it only in a paid plan, or a private repo with a weekly encrypted copy.
- The page "Social" of friends shows posts one below the other at first and explore as tiles; the button changes it.
- Why the friends of 31 December did not see the posts is not proven: on the server each of the five friends could read all six; only the Guardian who is no friend could not.
