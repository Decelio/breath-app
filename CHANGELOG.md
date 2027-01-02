# Changelog

## 1.0.64 (in work, not released)
**The new structure (his yes of 2027-01-02, 17:03; server: supabase/update-1.0.65.sql after 1.0.64).** Why: docs/research-guardian.md.
- Guardian, "I guard": first ONE person who could use a word now, with one ready action; the others in short rows. "Our week": seven days of both, a golden ring on a day on which both moved. Only yes or no, no kilometres. The Guardian can keep his own days to himself.
- Guardian, "my Guardians": first their words, with "Thank you" and "Answer"; then my promise, our week, "I set off now", and how the Guardian shall help: cheer / ask after two quiet days / walk along. The next promise is never bigger than what was reached.
- "I heard you" is now "I am with you". The drawing promise / seen / result is gone.
- Invitation with a promise: "I want to walk on 3 days this week. Will you be my Guardian?"; the join page shows it before anything is installed.
- First start: days for this week and "tell somebody who matters to you", in place of two explaining cards.
- Home: the Guardian is the first row of "This week".
- Settings: four tiles and six parts with a line under each, then Tools, Help, and Management (moderators). Back from a page behind a page leads to the page before.
Moved: daily step goal and the least steps of a day to Steps and activity; figure and photos to My account; read receipts and @all to Privacy; the sapling and the card of the week to Look and language; My reports and Mutualism to Tools; guide, support, about to Help; panel, reported content, who stays to Management. Removed: the drawing of the three steps; two cards of the first start (the same text stands in the "i").
His words of 2027-01-02: "سی روز گذشته بمونه، رنک سه ماهه و یک ساله هم بد نیست". **Server: run supabase/update-1.0.64.sql first.**
- Rankings of people, groups, cities and countries also over three months (90 days) and a year (365 days). The button "This month" is called "Last 30 days", which is what it always counted.
- The "i" says that whoever joined lately has less to show in the long ones. Hidden days stay hidden there too.
- On a server before 1.0.64 the two long buttons are not shown, because it would quietly answer with 31 days.
- Speed, measured with 5,000 people and 915,000 activities: a year of people 5.9 s, now 1.6 s (the question "is this day hidden?" is asked only for people who hide one).
- A late answer of one span can no longer land under another button.
- A fault of 1.0.58: in the ranking of groups the button for the sum of all members read "All rankings"; it is "Together" again.
- His wishes of 2027-01-02, 14:12: "This week" in the rankings reads "Last 7 days"; on the page Account the button is called "Show my password" and there is "Delete account" (the same action as "Delete all" under Your data, which stays). A password that is saved already cannot be shown: the page says why and that a new one can be written without the old one.
Moved: in the ranking of groups, "for each member / together" stands in a row of its own. Removed: nothing.

## 1.0.63 (in work, not released)
**Server: run supabase/update-1.0.63.sql first.**
- His words of 2027-01-02: in the browser version, back left the app. Now it closes one level at a time (webTrail/webBack in 11-render.js) and leaves only from the first page.
- Found in the review of 2027-01-02: one tap that opened two levels left back with only one of them; a day Health Connect refuses in the thirty days of the full report would have looked like a broken watch.
- Walks saved far too long before 1.0.61 (22 December: 243 minutes for 1.9 km): History shows the old and the new length and asks (his decision of 2026-12-28; it had been written down and never built).
- A name in the ranking of people, in the ranking inside a group and in the race of the week opens the page, with the button to ask. Only people who may be found in the search, and the own circle; nobody under 18.
- Night of 2027-01-01, walks the phone notices by itself: when Android never told the end of the first walk, the way there and the way back came as one signal, and since 1.0.61 only the longer one was saved. Now each is a walk of its own, with its own route if there is one.
- Twenty minutes or more without steps inside such a walk no longer count as walking, and the phone's own steps give the distance (a day could say 7.4 km instead of 2.8).
- What a Guardian sees while Breath is closed follows the steps too: 1.9 km no longer look like 19 km until the app is opened.
Moved: nothing. Removed: nothing. Walks saved before change only with a yes on the card in History.

## 1.0.62 (2027-01-01)
His yes: "آره، ادیت ها رو بکن". **Server: run supabase/update-1.0.62.sql first.**
- Settings inside Settings is gone: General, Tracking, Reminders and Privacy stand on the first page.
- A virtual coffee is filled within one day from 4 January on (docs/virtual-coffee.md, 6). Coffees earned before stay.
Moved: the four parts of Settings, one level up, same number of taps. Removed: the row "Settings" on the page Settings.

## 1.0.61 (2027-01-01)
His question: a Guardian saw 282 active minutes on 22 December. **Server unchanged (1.0.59).**
- The cause, read in his own rows: one walk of 1.886 km "lasted" 243 minutes, because Android never told its end, and a Guardian's page took the whole time. My own health page used another rule. Now one rule for both (Fit.active): a way slower than anybody walks counts only for as long as its distance can take. That day is about 55 minutes now.
- A noticed walk with far too few steps for its time takes its time from the steps (trimWalk).
- The moving time of a recording was counted once a second, which stops with the screen off; now it comes out of the points.
- Step check: 30 days instead of 8, with the time and length of each way and who counted in Health Connect.
- The code in the mail has six digits (Supabase > Authentication > Email > OTP length, changed on 2027-01-01 at his wish).
- No reminder for water or sitting on 1 January: a new installation starts with both switched off and nothing said so. The page after signing in again offers both switches now.
- Full report of one phone in the admin panel (16p-report.js, PhoneReport.java, CareLog.java): phone, permissions, battery, what became of every reminder, who ended Breath, faults of the pages, steps and detection; and a test reminder.
- "Remind me after" showed four times "Active minutes this week" (since 1.0.37, when the health page gave the same key another text): minutes again, and the static test compares every text with what it is given.
- Reminders that were due and never rang are noticed (HealthAlarm.missed) and said in Settings and on Home, with the battery page and, on Xiaomi, Autostart.
- The card about the watch waits twenty hours: a watch sends in batches.
Moved: nothing. Removed: nothing. Old entries keep the length they were saved with.

## 1.0.60 (2027-01-01)
His report of the evening: "strange new faults in this version". **Server unchanged (1.0.59).**
- Steps after a new installation: the counter of the phone begins at zero, and the steps the account already knew of that day were thrown away. Now the day goes on from there (D.stepPlus).
- The permission for Health Connect goes with the app, and nobody said so. Now the page "Welcome back" offers to connect the watch, and Home says when the app of a watch is on the phone but its steps do not arrive.
- One number of kilometres for a day (dayWay): Home counted all steps (6.7), History only the recorded ways (2.2). Now Home, History, the calendar and the page of the day say the same, and History names the rest: "Other steps".
- The ring at night was white on white when the goal was reached: now gold, with a tick.
- A fault of 1.0.59: the title of the backup page read "Welcome back". Repaired; the tool that writes texts now refuses a key that exists.
- Guardian has two tabs beside each other: the people I guard, my Guardians. Each shows its own number, a message opens the right one.
- Chat has two tabs: private, groups. My Breath ID stands on top.
- Social begins with my own page, then friends, then explore.
- Night of 2026-12-31, in Persian "this month" is the month of the calendar everywhere: the map (this month, 3 months), its bars, the voice and the challenge of the month still counted from the 1st of the other calendar (on 1 January one day instead of eleven). Each bar now holds the month it is called after, weeks begin on Saturday. Choosing days to hide: "next month" showed the same month again.
- A shared day without a recorded way said "0 km"; now the kilometres of its page.
- Signing in a second time on the same day lost the steps of the morning (only in 1.0.60, never released).
- "Older posts" is there again after a page was read to its end and opened anew, or another person's page after it.
- History draws faster again (90 days on a slowed computer: 320 to 268 ms).
Moved: my page from the small picture into Social (the picture leads there); my ID from "new chat" to the top of Chat; the plus into the head of Social. Removed: nothing.

## 1.0.59 (2026-12-31)
**Server: run supabase/update-1.0.59.sql (from 1.0.55), and deploy the push function again (a new kind of message).**
- Installed again without losing anything (his report of 31 December: he removed Breath, installed it from Google Play, signed in, and others no longer saw his posts). (1) A Guardian who is not also a friend saw an empty page: now a Guardian sees what a friend sees. (2) An error looked like "no posts": now it is said, with "try again". (3) A new installation overwrote the settings of the account with its own first ones (age, who sees what, pictures of the page): now the account wins, and the server never lets a known age be wiped. (4) After signing in one page says what came back and what did not. (5) Routes that were in posts come back from there. (6) tests/e2e_again.py plays "remove, install, sign in" before every release.
- A deleted post can be brought back for 30 days: My page, "Removed posts".
- Social has four tabs (his plan, his yes): Guardian, Chat, Social, Rankings. Each searches its own things. Guardian: the people I guard first, whoever waits for my answer on top, then my Guardians, my promise and what they said to me. Chat: friends in a row, a tap writes to them. Social: friends or everybody (explore), tiles or one below the other. Rankings: challenges first, then people, groups, cities, countries.
- Explore: posts of adults with a public page, for adults only, with report and block.
- A bell on a friend's page: a message when that friend posts. Off until turned on.
- My Breath ID stands on my page and in "new chat". The plus for a new post stands at the top of my page and of Social, no longer among the posts (his words, 31 December).
- The e-mail address is proved by a code; a wrong one can be corrected there. Nobody is locked out without it.
- "This week 0.0 km" for a person I guard is now a sentence: no walk yet this week.
- Battery in "map and route check": allowed in the background is no longer a red cross. It says what "Unrestricted" adds and where to tap.
- Surprises: 22, and 6 days of the year. The button stands at the bottom and sleeps for a moment, so that quick taps do not close it.
Moved: "Together" is now Rankings (challenges) and Chat (groups, invitations to a group); people behind "Add" in Chat; public pages behind Explore; my ID (see above); new post. Removed: the search button in the head of Social, "All rankings" (the tab is it), the coloured rings in the feed (friends stand in Chat).

## 1.0.58 (2026-12-31)
Server unchanged (1.0.55).
- What a Guardian sees is right (his report of 31 December: days with a zero although he had been active; only minutes). (1) Steps and calories of a day are shared only after a yes; without it the days without a recorded way were drawn as 0. Now they are "?" = no news, with one sentence. (2) A new installation, where nobody had answered yet, switched that yes off on the server: no longer. (3) An error or a list that was still on its way looked like fourteen zeros: now it is said. (4) Two uploads at the same moment could drop an activity that was saved in between: repaired, and every six hours the last 14 days are compared with the server and sent again if missing.
- The chart of a Guardian shows kilometres, steps, calories or minutes, whatever is shared; the day shows all of them.
- "See what my Guardians see" (Social, Guardian): the same page, filled with what the server really has. There Breath asks once, in plain words, whether steps may be seen too.
- A promise has three steps on both sides: promise, seen, result; one wide button for each person.
- Rankings also at the top of Social, Together (the race of the week stands in the same card); the way through History stays.
- On Guardian and Together the sapling stands at the end of the page and no longer over the buttons.
- A walk that came without its route while Android does not allow "all the time": Home says so first, before "we saved your walk"; looked at again each time Breath is opened.
- "This week" in Health begins on the same day as on Home (Saturday in the Persian calendar): Home said 142 minutes, Health 85.
- Surprises: thirteen, and four that belong to a day of the year, each with two texts. The sapling opens the assistant 0.3 s later so that ten taps can be counted.
- Invitations lead to decelio.com/breath.html#get: first the group of testers, then the test version on Google Play.
- Night of 2026-12-30, what a person types is understood: a phone number written with Persian or Arabic digits, or pasted with invisible signs, dots or slashes, was refused; the number of a Guardian written like that opened WhatsApp without a person. The same digits work now in invitation codes, in the Breath ID, in the e-mail address and in the weight (Arabic ones).
- Looking for a group whose name has exactly eight letters or digits ("Cyclists") said "link not valid", because it was taken for a code. Now a code is tried first and then the name.
- Search in chats and messages: ي and ی, ك and ک, a half space, a space or nothing, é and e, ۱۲ and 12 are the same. People, groups, pages, cities and addresses: asked as typed, and once more with plain letters when nothing was found.
Moved: the race of the week, inside the same page, from "Your challenges" into the card of the rankings; the sapling on two pages. Without the yes for steps, "quiet days" and "days in a row" are no longer shown to a Guardian, because they cannot be known. Removed: nothing.

## 1.0.57 (2026-12-30)
Server unchanged (1.0.55). The push function has the three languages again: deploy it once more, until then notifications in Italian, German and Dutch come in English.
- Italian, German and Dutch are back (his wish of 2026-12-30: his Italian friends should be able to use it). 745 texts of the last three weeks are new, the others were kept. The person the promise is given to is "Guardiano" in Italian and "Guardian" in German and Dutch, no longer "Begleiter" or "bewaker". The pages for moderators stay in English.
- Breath starts in the language of the phone. The invitation page speaks all five languages.
- Long words: the labels of the bottom bar, the card of a promise and the names of the looks stay in their places in every language, on small phones and with large letters. All screen tests run in five languages.
- The "i" of recording said one sentence twice (English).
Moved or removed: nothing. Not yet back: the three languages of the website.

## 1.0.56 (2026-12-30)
Server unchanged (1.0.55).
- Walks Android says nothing about (his reports of 30 December: after the update nothing until the phone was restarted, later the end of a walk without its beginning). (1) The step worker looks by itself: steps just now, and half a minute later still walking? Then the route is recorded from there (StepStart.java, only with "Record routes automatically"). What came before is added from the steps, with "≈" and without a line. On foot only. Checked about every quarter of an hour. Android refuses it while battery saving holds Breath back (seen on an emulator with Android 14); the page "Is a walk or ride missing?" then says so, with a button. (2) Android is asked afresh with a new address, the old request is taken back first: after an update, a restart, or a walk it missed. (3) Opening Breath in the middle of a walk no longer asks anew. Whether (2) and (3) were the cause is not proven.
- The notification of an automatic recording is there at once and no longer up to ten seconds later.
- A recording that ends after twelve minutes of standing no longer counts those minutes as walking.
- The report of "Is a walk or ride missing?" says which recordings were begun by the steps.
- Texts: privacy policy says plainly what goes to the server by itself from 13 on; terms name pictures of real violence, as the page in the app already did; store texts the same.
- "Why is there no way to share the path?" (his question, with four pictures): the walk had no usable route, so map, film and line were left out without a word. The share page now says why (found without location, hidden by privacy, not readable) and has the button that helps; on Xiaomi phones also a word about Autostart and battery.
- The share page reads the route again when it was not loaded yet.
- Distances from steps or time carry the sign for an estimate everywhere.
- Night of 2026-12-29: a sheet higher than the screen pressed its content together (the post one shares again was cut to 254 of 415 px, long addresses of the everyday way stuck out of their rows); now it scrolls. Large letters of the phone, and narrow phones: numbers on Home, names and buttons in Social, tabs of the rankings stay in their boxes (tests/e2e_letters.py).
- "Today", "yesterday" and "2 days ago" are days on the calendar and not blocks of 24 hours. The app counted walks up to 72 minutes after the last day for a promise, the server did not; now the promise ends with its last day (the server counts days in UTC, so up to two hours of difference in Italy stay).
- "Previous days" in History showed only a part of its oldest day (cut at the time of the day it was); now whole days.
Moved or removed: nothing.

## 1.0.55 (2026-12-29)
Server: run update-1.0.55.sql (short, from 1.0.54) or schema.sql.
What Google Play asks for (his yes of 2026-12-29: "do everything ... only tell me what you removed or changed"):
- Terms of use (website/terms.html, with the standards for the safety of children). New people agree with the button on the page with name and age; everybody else sees the rules once before Social. Home, recording and History are never locked. The server keeps version and time.
- Under 13: nothing online. Steps, ways, health and looks work on the phone.
- A group can be reported; the moderators can remove its name, text and picture.
- An app from Google Play: notice of a new version (Google's own in-app update), no timetables of trams and buses (Transitous may not be used there), instead a button to Google Maps.
- The question before "location all the time" says in its first words that the location is collected, also when the app is closed.
- docs/google-play.md has the answer for every form.
- Fault he reported (2026-12-29): the moving route of shared ways was gone. When the map could not be reached once, the part that makes the pictures stayed empty until Breath was closed. Now it begins anew, tries again by itself and at once when the internet is back; the same for still maps. tests/e2e_moving.py.
Moved or removed: friends, chats, rankings and posts for people under 13; trams and buses in the version from Google Play only.

## 1.0.54 (2026-12-29)
Server: run schema.sql again (1.0.54).
- Hidden days (his wish): one day or several, from one Guardian, some or all of them; up to two months ahead. Ways in: a day in History, holding a day in the calendar, Social > Guardian > last row (www/app/16m-hide.js). Table day_hides; the day is missing in every number a Guardian sees (single days, sums, garden, race of the week, rankings, running promise). A kept promise stays kept. The Guardian reads "nothing to show", never "quiet".
- Explained in the "i" of the Guardian page, of History, of the sheet itself, in the guide, what's new and by the assistant.
- Google Play: the bundle lies in the release, new pictures and release notes in store/, an app that came from Google Play invites to our page instead of an APK.
Moved or removed: the store texts in Italian, German and Dutch went to later/ (the app speaks English and Persian), their old pictures are gone. In the app: nothing.

## 1.0.53 (2026-12-29)
Server: run schema.sql again (1.0.53).
- Holding a finger (his wish): on an activity = open, share, select several, delete; on a person = visit page, message, remove from friends, end one side of being Guardians (new on the server: guard_end); on a chat or group = open, mute; on a challenge = open, share (www/app/16l-hold.js). Everything can still be reached with taps. Several selected activities can be deleted together.
- Reserved names (his wish): Breath's own names, about 400 well-known people and brands, city names, everything with "vip". Table reserved_names, name_kept(); for Breath IDs, group names and the names of people. Ordinary first names (Paris, Sofia, Dariush, Nafas) stay free as a person's name. Who has such a name already keeps it; moderators may use them.
- Nothing may get lost (his rule): tests/keep.test.js compares every button, window, server call and phone function with docs/kept.json of the released versions; one gone = nothing is published. The workflow now runs every tests/*.test.js (stepwalks had been missing).
- The mission on the site in spoken Persian (his words of 2026-12-29).
Moved or removed: nothing.

## 1.0.52
Server: nothing new (schema stays 1.0.50).
- Walks are found in the steps themselves (his report of 2026-12-29: two walks of more than a kilometre were in the steps but not in History). Until now a way only came into being when Android said "a walk begins". Now the phone's own step recorder (StepMinutes.java, minute by minute, only on the phone), Health Connect if connected, and our readings every quarter of an hour (Walked.java, kept 36 hours) are asked too: stepWalks/walksOfSteps in 08-detect.js, tests/stepwalks.test.js. Such a walk says "from your steps" and has no map.
- Steps of two days are not mixed any more (1,469 in the Dual copy, 3,099 in the other): the copy that slept since the evening got the steps of the morning in one lump and shared them between both days by a guess. Now the counter is read right after midnight (Midnight.java), and after a long sleep the phone's recorder says on which day the steps were taken (StepLog.minutes). Test: StepLogTest.asleepSinceTheEvening.
- My Breath ID can be changed on "Edit page", under the name (it stays behind the search button of Social too).
Moved or removed: nothing.

## 1.0.51 (2026-12-29)
Server: nothing new (schema stays 1.0.50).
- Social in order (his wish: "crowded again and not to be understood"; plan approved 2026-12-29, issue 26). Four tabs: Guardian, Together, Feed, Chats; it opens on Guardian (www/app/16k-together.js). Guardian: my promise, my Guardians, the people I guard with one button each. Together: group against group, my challenges with the step race and the 50 km of the month, my groups. Somebody new sees one sentence and one button.
- Looks took the place of the colour themes in Settings (his wish). Rainbow, fresh, ocean, blossom and lavender are gone; who used one has Breath again. The dark one stays as the look "Breath at night", so that nobody loses dark mode.
- Ending a Guardian asks first, and the person goes from the page at once.
Moved: people (search, requests, my Breath ID, friends, invite) from a tab to the search button at the top; public pages behind it; groups and challenges out of "+", which is gone from the top; what Guardians see, reminders, people without Breath and the code to the last row of Guardian; group against group starts in "New challenge"; sharing, reminders, calendar and deleting of a challenge open with a tap on it.
Removed: the card of virtual coffee in Social (it is in Settings), the sentence of the sapling over the buttons of Social, the five colour themes.

## 1.0.50 (2026-12-28)
Server: run supabase/schema.sql (schema 1.0.50).
- Admin panel for moderators (Settings, Admin panel; www/app/16j-admin.js): totals and 14 days, people by name or Breath ID with suspending (7, 30, 365 days, with a reason) and lifting, health of the server and of the notifications, a word to everybody (a card on Home for two weeks, no ringing). admin_overview, admin_people, admin_suspend, admin_health, news_send, news_drop, news_now; tests/e2e_admin.py. No messages, places, routes, steps or kilometres of one person.
- Fixed: two people who are each other's Guardian were told "you have no Guardian" (my_circle gave only one of the two roles; now both_ways, and the app also asks my_friends, so it is right on the old server too). Guardians added by hand and ones who have not answered are named, and the page says how many there are.
- My name at the top of "Edit page".
- The bar while recording: pulled from left to right (or with the button >>) it becomes a small tab at the right edge, so the way back at the top is free.
- Fixed (his report): a request, comment, like or nudge seen in the bell stayed in the notification bar, because only chats were ever cleared there. ChatNotifier.clearSeen + seenBar(): opening the bell, or nothing left unread, clears them; a chat that was still open is cleared when one comes back to it; "you walked ..." goes once Breath has shown the walk. Reminders and a running recording stay.
- Social: the numbers of likes, comments and reshares beside their icons, like Instagram (his wish); the title of the comments carries their number.
Moved: the note about a suspension no longer says "30 days", the date is on the page of the person. The line "N likes" under a post is now the number beside the heart (the same list opens). "Liked by <friend> and N others" stays.

## 1.0.49 (2026-12-28)
Server: nothing to do (schema stays 1.0.48).
- Fixed: when Android ended Breath while it recorded a way by itself, the file kept its name cur_ and nobody read it; the way was saved as an estimate without a route. AutoTrackService.rescue() finishes such files with the time of their last point, one cut-off line no longer loses the whole route, and Android starts the recording again (START_REDELIVER_INTENT). Found while looking for the difference between the two Dual copies; that it is THE reason is not proved yet.
- "Is a walk or ride missing?" says when ways get no map (route recording off, or location only while open) with a button; the copied report also names permission, profile number, standby and recordings broken off.
- Fixed: Settings showed the moderator's rows only after "My page" had been opened once.
- Calendar: "≈" for a day with only estimated kilometres (also on the page of the day), "دی ۱۴۰۵" instead of "۱۴۰۵ دی"; "this month" everywhere on the phone is the month of the calendar on the page.
- Google Play: website/delete.html (account deletion), docs/google-play.md, a check in CI that the bundle as Play would deliver it installs over the last APK.
- The code is not open source (his decision of 2026-12-28).
Moved or removed: nothing.

## 1.0.48 (2026-12-28)
Server: run supabase/schema.sql (schema 1.0.48).
- Home, the first three days of a week: one of 60 lines, like from a friend, and under it last week beside this person's own usual week (minutes, or steps when nothing is recorded), what got better, the advice of the World Health Organization (under 18 the one for their age) and one small idea with a button (a promise, or the planner). The cross closes it until next week, a switch in Settings turns it off (www/week.js, www/app/16i-week.js, docs/week-lines.md).
- No comparison before three full weeks; nothing is held against a week of rest; the card stays away while somebody rests.
- The same review stands on the page Health.
- Names like "Torino-vip" and "Decelio" are kept for Breath's own groups (name_reserved, trigger group_name_guard). Groups that already carry one stay.
Moved or removed: nothing.

## 1.0.47 (2026-12-28)
Server: nothing to do (schema stays 1.0.45).
- Fixed: a moving map shared to my page or a chat of Breath arrived as a still one, because both threw the film away. The post (extra.mv) and the card in a chat (mv, r) now carry the route and the kind, and the phone of the reader draws the map and lets the line grow over it (07d-moving.js, BMap.scene). No video is stored on the server. Inside Breath the 3D map stands still while the line moves; the real flight is in the film for other apps.
- A card in a chat shows its map (same cut route as a post). Older versions show the numbers as before.
- A tap on Instagram, WhatsApp, save … before the film is made: it is made and then goes out (filmThen); before, the buttons were dead.
- New film "through the city": low over the streets, buildings in clear colours, never further away than zoom 14.9; long ways get up to 18 s (FILM.city, PAL.city). For one activity.
- Every bar chart has a scale (roundTop, scaled in 12-screens): the Guardian page, the range and the chosen days in History, the weeks of the health page, the hours of the day.
- Fixed: the Guardian page named two different "usual" days (85 in the sentence, 101 below). One calculation now.
- Watch: the sheet of Health Connect checks the whole way of the steps (WatchApps.java: is the app of the watch here, does this version know Health Connect, may it write steps; then Breath's own permission and the last steps) with a button for each repair, and says how to prove that the watch itself is read.
- The 3D city is drawn like a city (cityLayers/cityImage in map.js): walls with windows, coloured roofs, shadows, trees, signs with the names of known places. Also on the map of a finished way and of all ways (button 3D, D.settings.map3d), to be turned with two fingers; not while recording.
- All Persian texts of the app, the site, the store and the push messages in everyday spoken Persian (his wish of 2026-12-28); his own mission text on the site is unchanged.
- Fixed: the first visit to Social could stay on "Loading" until one went to another tab and back (his report of 2026-12-28). A question to the server that gets no answer in 3 seconds is asked once more (ask in cloud.js), Social opens with the last posts and chats (soc-last, only on the phone), they are fetched 2.5 s after the start, and a failure has a button "Try again". Test: tests/e2e_first.py.
Moved or removed: nothing.

## 1.0.46 (2026-12-28)
Server: nothing to do (schema stays 1.0.45).
A ride was missing on the owner's phone. What was wrong in the app and is mended:
- A lost start or end signal of Android could swallow the ride after it, and a guessed walk lying over a ride made it disappear. One kind now ends the one before it (autoPieces in 08-detect, the same in WayFinder.java; tests/detect.test.js).
- After an update Android forgets Breath. BootReceiver asks again (as before), now waits for the answer, and StepWorker asks once more two minutes later, when a request failed, and every twelve hours.
- History > "Is a walk or ride missing?": what the phone noticed in two days, what could not be used, "It was my bike" for a ride taken for a car.
- History: one line for each kind of activity in a day, the single ways after a tap.
- Fixed: walks and rides noticed by the phone could be saved too long. A ride with a short stop was recorded in two parts and the second part was added once more (7.5 km became 11.5); a few steps before a ride took the ride's route (6.5 km became 13). Every recording now belongs to one way (tracksOf in 08-detect, the same in WayFinder.java for the Guardian).
- Fixed: the same way could be saved twice when the app started and came back at the same moment; with "save by itself" off, a waiting way could grow each time the app was opened, and one that was put away could return.
- Fixed: a way that began the very moment the one before it ended could be lost.
- Fixed: the measured route of a very straight way was thrown away and its length guessed.
- Not changed: activities that were saved too long before this version stay as they are.
- Guardian: a new page for somebody one guards (his yes of 2026-12-28): how today is beside this person's own usual days, one suggestion with a button, a chart of 14 days (kind, about how many calories, the usual day as a dashed line), one day with its hours and three numbers, a guide in pictures behind the "i" (vLook, lookGuide, Garden.look). Everything else lies under "All numbers".
- Site: LinkedIn at the foot of every page.
Moved or removed: the single ways of a day lie one tap deeper when there are several of one kind. Guardian: the list of single activities is gone, the table of weeks and months and the tools lie under "All numbers", one tap deeper.

## 1.0.45 (2026-12-27)
Server: run schema 1.0.45 (steps of a closed app, the day of a Guardian).
- The tree of the day and the rings in History follow everything of the day, not steps alone: a ride, a run, a hike count as many steps as use the same energy (dayMore/dayAll in 12d-health). 9 km by bike is about 5,000. The page of the day says how much came on top.
- Guardian: the day in numbers (steps, by bike, calories for an average weight), and "last news". Steps and calories only after the person's yes; none of the calories under 18.
- Fixed: a Guardian saw nothing until the other person opened Breath. The phone hands in steps, and the ways Android noticed, in the background (HandIn.java, WayFinder.java; bg_key, bg_put, guard_days).
- Chat: reactions open when a message is held, not at a touch. Two quick taps are still a heart.
- Fixed: a chat could start or jump to the top. The box counts from its end now.
- Watch: steps are read day by day (a watch that writes every minute pushed today out of the answer), days from the watch are no longer lost when the phone counted less, a refusal is shown, and Health Connect lists which app sends steps and when.
- Found by testing everything once: English texts said "Together" where the tab is called Social; the name sent to the map servers still said 1.0.37; a dead link at the foot of breath.html; the privacy page about shared pictures and One in ten. New test tests/monkey.py.
Moved or removed: one tap on a message no longer opens the menu (holding does).

## 1.0.44 (2026-12-27)
Server: nothing to do (schema stays 1.0.42).
- Fixed: when a friend is your Guardian and you guard him too, the two labels covered his name in Social > People (his picture). They stand under the name now; a long name is shortened.
- Fixed: the trees of the week now fit the steps. A ride counted as steps and made a full tree on a day with few; the height went in jumps and hardly changed above 8,000. Now the height follows the steps evenly up to 14,000, and the fruit too.
- "1 days left" is "1 day left".
Moved or removed: the two labels moved from beside the name to under it; rides no longer make the tree of a day taller (they stay on the page of the day).

## 1.0.43 (2026-12-27)
Server: nothing to do (schema stays 1.0.42).
- One in ten (www/app/16h-ten.js, his idea): how often do you go by car in a week? One tenth of that is the aim for four weeks; a ring counts the trips with the answer "by car"; when it is reached, two in ten. Home > CO2 of this week > One in ten; a bar in the row "The Earth" of this week. The number stays on the phone. On the site: a section under the mission with three measured numbers and their sources (docs/ten-percent.md).
- Films of several activities (www/app/07c-films.js): days in their order, a colour for each type, its day on top, sums that grow, a scene for each place that is far from the others (at most 5; the one with the most activities last), both flat and 3D.
- A thick line has a meaning everywhere: samples with their number (once, 3 times, 6 times), the way used most marked on the pictures and films and written under the map with its length.
- Fixed: on a phone with weak graphics the 3D film of one way (1.0.42) could freeze the app. The app now measures the phone first; a slow one gets the 3D map with a camera that stands still (emulator without graphics chip: no answer for 45 minutes before, 30 to 80 seconds after).
- Fixed: with four types of activity the label on shared pictures ran out of the picture.
Moved or removed: nothing.

## 1.0.42 (2026-12-27)
Server: run schema.sql 1.0.42 (contacts).
- Sharing: two films for one activity, "the line grows" and "a flight over your route" (3D). Made on the phone (www/film.js, app/07b-film.js, BMap.film), mp4, 1080 wide, with the kilometres and time counting up. Only the private part of a route is shown.
- Back on the first page asks before Breath closes.
- Friends from the contacts (Social, People): only after a tap and Android's question; numbers go to the server as codes and are not stored; found are only adults who switched it on (off by default).
- Chat: one tap on a message opens reactions and options (two taps = a heart); a message can be pinned in chats of two, and by every member of a private group; only what changed is drawn (tests/bench_chat.py, 200 messages, processor slowed 6 times: 140 ms before, 5 ms after).
- Every delete asks first (www/app/16g-sure.js).
- The sapling on Home walked with half its pictures until the app was started again, after about ten seconds behind an open window (or with Home scrolled down): the pause was taken for a slow phone. Each picture of it now also needs less work, the movement is the same (tests/sapling.test.js).
Moved or removed: a tap on a message of mine opened "message info"; it is now a line in the menu that opens. "Copy" is hidden while a film is in front, because phones cannot paste films.

## 1.0.41 (2026-12-26)
Nothing new on the server (schema 1.0.40).
- Chat: pull a message to the left to answer it, like Telegram. It existed, but a finger that moved a little up or down made the phone scroll and the answer was lost.
- Calories of today on the first page, beside every trip and in every day of History (not for people under 18).
- Posts: two fingers enlarge a photo or route (three times, four times in the full-screen view); one swipe moves one photo, however hard; the like is red in every look.
- Groups: "عضو می‌شوم" with a heading instead of a bare "پیوستن".
- Site: unknown addresses no longer show the old site, the Persian pages count as pages of their own, robots.txt and sitemap.xml (needs the new Cloudflare worker).
Moved or removed: nothing. A fourth box (calories) stands on the first page.

## 1.0.40 (2026-12-26)
Faults reported by the owner. Server: run schema.sql 1.0.40 (it contains 1.0.39).
- The keyboard no longer closes and opens: the text box stays in the page while the rest is drawn anew (morph/keepChat in 11-render).
- What was written is never lost: not when the keyboard closes, not when a chat is left, not when sending fails.
- On a phone Enter makes a new line and the green button sends; with a real keyboard Enter still sends.
- A sent message stays visible until the server's copy arrives; quick messages one after the other all stay.
- A message that was read leaves the bell, also when it was read on another phone.
- History: nothing under 200 m is saved by itself, nothing under 50 m by hand (unless it has a photo). Old ones leave the list once and stay in D.tiny; steps are untouched. The calendar shows no "0.0".
- Virtual coffee: cups were always kept on the server; the page now says so, shows what each day added and works without a net (last count).
- tests/e2e_chat.py; tests/phone/chat.mjs with the real Android keyboard (branch phone/chat<n>).
- Writing a post: a tap no longer jumps to the top (every open window keeps its place while the page is drawn anew); back, a tap beside and Cancel ask first and can keep a draft (D.drafts, under "New post").
- The route is the first slide of a post and stays when more than six photos are chosen. Photos and route can be moved with the finger or with buttons, before sending and later with "Edit" (post_arrange). Cropping follows its photo after a move.
- Pull to refresh no longer starts inside a window that slid up.
- No text says any more that Breath is free or has no ads (app, assistant, site, join page); static test.
- tests/e2e_post.py.
Moved or removed: in posts with photos and a route the route is now first (it was last), also in posts that are already there; activities under 200 m (automatic) and under 50 m (by hand) are no longer in the list.

## 1.0.39 (2026-12-26)
Owner: run supabase/schema.sql (1.0.39) and redeploy the push function (texts for promises).
- Guardians: an own page under Social. The promise of the week: something for seven days (days on the move, kilometres, trips without the car) to one Guardian; "I heard you"; ask for a promise; a word that fits; both hear when the week is over. Counted by the server.
- Home: "This week" with three rows: the body, the Earth, the Guardian.
- Healthy routine from four weeks (Fit.routine). After every trip: active minutes, calories, the week and the promise.
- Looks: a small preview, changed only after a yes.
- Signed out: "Sign in with e-mail" first; a new account only after a second question.
- Site: a section for health and one for Guardians, titles for search. Store text rewritten for walking, step counter, calories.
- docs/app-map.json + tests/e2e_map.py: what must always be found, and with how many taps.
Moved or removed
- People (search, my Breath ID, requests) and Guardians are tabs of Social again; before they were behind +.
- What belongs to Guardians (my Guardians, people I support, keep me on track, live circle, what they see) moved from People to Guardians.
- "Trips instead of the car" on Home is now a row of "This week"; the everyday way moved to "Where to?".
- In Persian نگهبان is now نگاهبان everywhere.

## 1.0.38 (2026-12-26)
- Nine ready-made looks: Laughing girl, Grumpy me, Little cabbage, Yellow raincoat, Girl with cats, Boy and robot, Green traveller, Bird of light, Forest man (dark). Each has its own picture on Home, History, Social and Settings, in the idea of the day and on the play button; all but Grumpy me change in the evening. A small companion walks along the bar of steps.
- No new looks from one's own pictures. Those made with 1.0.37 stay and can still be changed or deleted.
- Days in a row: around the change of the clocks a day has 23 or 25 hours. In the hour before midnight 25 October was counted twice all winter, in the hour after midnight 29 March was lost all summer. Days are now counted on the calendar; "this week", "yesterday" and "last week" too.
- Home and History are drawn faster when there are many activities.

## 1.0.37 (2026-12-25)
- Looks from your own pictures: picture on Home, a soft copy behind the other pages, colours, menu bar, cards, play button and shapes (leaves, blossoms, rain, butterflies, sparkles, paws, books, snow). Angle, zoom, place, light, contrast, colour, warmth and mirror can be changed. The pictures stay on the phone.
- Health page: active minutes against 150 a week, calories, trend over eight weeks, steadiness, what the habit does. Weight is optional and stays on the phone; no calories for under-18s.
- Route: at the end of a recording the whole way is worked out once more, forwards and backwards.
- The reminders to stand up and to walk go away by themselves after walking.
- "You help it stay alive" instead of "you water it".
- Site: health, challenges, rewards.

## 1.0.36 (2026-12-25)
- The sapling on Home walks: the picture is cut into parts and every joint follows a recorded human stride (CMU motion capture). No more bending of the belly.
- CO2 on Home: the week instead of today; open trips show "up to ..." and ask for the answer instead of a zero. One answer for all old trips.
- Photos on the way with the camera button while recording; they join the activity and its post. Several photos at once from the gallery.
- Somebody's page: what they share comes first; activities and Guardian tools open on a tap.
- The ring says "steps to today's goal" / "Today's goal is done".
- Site: clearer texts (mission, apps, promises), nothing promises "no ads" or "no paid part" for ever, only that it is so now.
- GitHub: experiments and the live server check no longer send "Run failed" mails; ideas and plans are issues with the labels بعدی, ایده, کنار گذاشته.

## 1.0.35 (2026-12-25)
- Private signature: the APK is signed with the owner's key and still installs over every older version. From here on an APK that only has the old public key is refused by Android 9 and newer.
- Honest CO2: after a trip Breath asks how the person would have gone otherwise. Only "by car" counts (170 g for each km). Everything recorded before starts at 0 and counts once it is answered. The Earth Score follows. The server works it out itself (activities.car).
- Home: trips instead of the car this week, with the open questions one tap away.
- Everyday way: home and work or university, saved only on the phone; offered on the chosen days, to work in the morning, home afterwards. Its trips remember the answer to the question.
- Forgot password: a code by e-mail and a new password, inside the app.
- Who stays: only after a yes, adults only: weekly numbers beside a random number, with and without a Guardian. A table for the owner under Settings.
- The sapling on Home moves softly: hips, shoulders, head, cape and leaves; now and then it shakes its shoulders. Blossoms and fruit grow from twigs between the leaves.
- Week garden: the tree of a day follows the steps: short under 2,000, taller with every 2,000, blossoms and fruit from 6,000 until it is full at about 14,000.
- Pages: posts stand as a puzzle that two fingers or two buttons make larger or smaller (4, 3, 2 in a row or one below the other), now also on group pages. My picture at the top of Social opens my own page.
- English and Persian only for now; Italian, German and Dutch wait in later/.

## 1.0.34 (2026-12-24)
- Virtual coffee: 5 km on foot or 12.5 km by bike fill one cup, no daily limit, what is left over stays. One as a welcome after saving an e-mail, three for the inviter when a new person moves 5 km in one day or 15 km in the first 7 days (by bike 12.5 or 37.5). Counted by the server from recorded activities only. A code (QR) for one cup, five minutes, says plainly that no cafe takes part yet.
- Reminders for water and moving use the words of the installed version. Until now an alarm kept the words of the day it was planned, so a copy of Breath that had not been opened since the update still spoke of a thirsty sapling.
- Privacy: no backup of the app into the Google account; accounts in the cloud without any sign of life for 12 months are deleted every night, as the privacy page says; age of consent for the Netherlands.
- The APK is a release build now (cannot be debugged) with the same signature. The hand-over to a private key is ready and waits for the two secrets of the repository.
- Texts: no promise of discounts or insurance money any more, eight glasses without a watered sapling, no "team in Europe".

## 1.0.33 (2026-12-24)
- People: following and friendship are one thing now. A friend sees my page; a friend and Guardian also sees my activities. A public page is added at once, a private one is asked. Posts for friends and messages open when both added each other or a request was accepted. Friends no longer see kilometres, days and activities; Guardians do.
- Guardian: how the garden goes, last 7 days beside the 7 before and last 30 beside the 30 before (active days, days without activity, longest run, kilometres; steps and the goal only after the person switches it on), and a message that fits these weeks, to change and send.
- Social looks like Instagram: friends and groups in a row (a coloured ring = something new in two days), posts from edge to edge, thin tabs, profile without a frame around the picture and only the main picture until it is tapped. Groups, the page of a group and challenges look like Telegram.
- Planner: how much more walking comes from the person: grows slowly, gets smaller after a break, learns from what is chosen. Worked out on the phone.
- Public pages: a list of people and groups under Social, +.
- Notifications say plainly what they are ("Water reminder"); no thirsty or waiting sapling any more.
- Move reminder: asks the step counter whether the person walked in the last interval; snoozed reminders and the daily walk ask too. A tapped reminder opens a page: do it, 15 minutes, an hour, not today, off.
- A tap beside an open window closes it; written words need a second tap.
- Server: the result of an ended group challenge is kept; no activities from the future or without time; a city needs three people who walked; blocked people are not in my ranking.
- Tests: made-up people for half a year (trend), made-up worlds for every ranking and challenge, thousands of random taps on groups, friends and challenges.
- "A team in Europe".

## 1.0.32 (2026-12-24)
- Groups: a public page with picture, text, city and followers; admins post as the group. Group against group for 3 to 30 days, decided by the kilometres per member.
- Rankings of groups, cities and countries, next to the ranking of people. The city is chosen by hand, never taken from GPS; at least three people are needed.
- History: choosing several days or activities shows a bar chart at the top (km, time, steps, activities); days with only steps can be chosen too.
- Steps: after a pause in the background, old steps could be written to the wrong time or day; this was seen most with two copies of Breath on one phone. Fixed. Long gaps are spread by the usual rhythm of a day. Settings > Step check shows what the counter said and copies a report.
- Days in a row: the water in the soil. A quiet day (under 1000 steps, the person can choose) drinks one saved drop and the number stays; without water it goes three days back, never straight to zero. A friendly word the next morning, once. "I could not walk" makes the last days, or the coming ones, a rest; no reason is asked or stored. It replaces the shields.
- Map: stops, shops, sights, schools, house numbers; walking parts dotted; stop names on a planned way.
- Guide rewritten: every section, with buttons to it, and what is new. From now on it changes with every version (a test checks it).
- Site: fuller first page, own pages for Offerio and TravelBest.

## 1.0.31 (2026-12-24)
- Planner: tram, bus, metro and train first, with times and stops; then the same way with a few minutes more on foot (one stop earlier or later). Long walks are no longer made longer. A notification before your stop.
- Account: e-mail and password (optional); sign in on a new phone and activities, points, friends and groups come back.
- Two phones with one account: a notice when both record, one joined route, counted once; steps are not added up.
- History: Persian calendar in Persian (Settings can change it), "Previous days" under today, choosing across days.
- An "i" in every section: what it is, how to use it, how to change it; the story of the sapling in pictures.
- First questions: name, age, e-mail. A page explains what a Guardian (a gardener) is and where to find one.
- Reminders: Quiet, Normal or Everything, with a sentence that says how often Breath rings; quiet hours; at most five reactions a day.
- An activity deleted on the phone is deleted on the server too.
- Site: the technology of Breath.

## 1.0.30 (2026-12-24)
No server work beyond 1.0.29.
New
- The way, inside Breath: "Where to?" on the recording page and in today's idea. Search a place or tap the map; choose the shortest way, a little more (enough for today's minutes, at least 5) or a new way (streets you have not walked). Walking or cycling, with your own pace.
- A loop: 15 to 90 minutes, back where you started, two to choose from.
- The chosen way stays on the recording map, with what is left; a buzz and a line when you leave it, a word when you arrive. Also opens in Google Maps.
- Ways come from OpenStreetMap (FOSSGIS), places from Photon (komoot). Asked once before the first use; what you walked before never leaves the phone. Addresses of the servers are in config.js.
Fixed
- "20 minutes sitting" in the sheet of today's idea is now "20 minutes".

## 1.0.29 (2026-12-23)
Server: run supabase/schema.sql once (1.0.29). The app also works before that.
Fixed
- Routes could disappear: everything lived in 5 MB of page storage, and when that was full all routes but the last 20 were thrown away without a word. Routes now live in the phone's database (IndexedDB); old ones are moved at the first start.
- "Delete everything" without internet deleted only the phone, not the server. It now deletes nothing until the server has answered, and says so.
- A forgotten recording kept the GPS at full power. After 10 minutes at one place it asks every 30 seconds, after an hour it reminds you once; the first real move brings it back.
- The app asked Google's font server at every start (slow or blocked in some countries, and Google saw it). All fonts come from the phone.
New (second layer)
- Rest days (Settings > Reminders): the run of days waits, reminders are silent.
- Backup file and opening it on another phone (Settings > Your data); a route as GPX (activity page).
Changed
- First start: 7 steps instead of 10 (name, gender and age together; inviter and Guardian together); no zeros on the first pages.
- CO2 texts say plainly that it is what a car would have emitted, and that nothing is saved when you would not have driven. Units in Persian are Persian.
Server
- Indexes and a new home feed: with 5,000 people, 400,000 messages and 100,000 posts the feed takes 36 ms instead of 964, one chat 0.4 instead of 141, the @ list 0.7 instead of 288.
- Without an account only the version can be asked. "Are these two friends" and "has one blocked the other" can no longer be called from outside.
- delete_my_data also clears the push log and hands a group on to its next admin.
Code
- www/app.js is now 17 files in www/app/, in the order of index.html. 95 unused texts and dead functions removed. New tests: tests/e2e_store.py, StillGuardTest.

## 1.0.28 (2026-12-23)
No server work: this version runs on schema 1.0.22.
New
- A little more than usual: Home suggests today's minutes from your own last three weeks, one small step up (20 becomes 25), with a way to get them (one stop early, the longer way home, ...). The next step comes when the last one has become usual; easier after a break or a very long day; never more than an hour. Progress while recording, 5 points when reached, and the daily walk reminder says the same. For people who mostly cycle it speaks of cycling. (coach.js, tests/coach.test.js)
- Several activities of different types: a clear colour per type (walking green, cycling blue, ...), shades for the single ones, with km per type; on the map, on pictures (with a small key) and in posts.
Fixed
- A post of several activities lost the colours, the thickness and the types (one green line). It now carries them, for everyone who sees it. Posts made before stay as they were.
- The route preview in the post sheet was squeezed away.
- Walking about in one building no longer counts as passing the same way many times.

## 1.0.27 (2026-12-23)
No server work: this version runs on schema 1.0.22.
Changed
- History shows only today's activities; every other day opens from the calendar. "Choose several" lists all days, with one tap for a whole day.
New
- Several activities together (History > More > Map, or choose several > See together): a colour for each, a colour scale from old to new when there are more than eight, and a line that grows thicker the more often the way was used. Second view: how often. Ranges: week, month, 3 months, all, own dates.
- Bars for the range (km, time, number), by day, week or month, in the colours of the map; tap a bar for its value.
- Share pictures of several activities give each its own colour (before: all one colour).

## 1.0.26 (2026-12-23)
No server work: this version runs on schema 1.0.22.
Changed
- Week garden: the character of the logo stands on its green hill, bigger with more steps and in blossom at the goal; a day without steps is a sprout, a day to come an empty pale hill (the brown seeds looked wrong).
- Reporting damage in the city is no longer one of the day's ideas on Home; it stays under Settings > Tools.

## 1.0.25 (2026-12-23)
No server work: this version runs on schema 1.0.22.
New
- Snooze on every water, daily walk and "time to move" reminder: "In 15 min", "In 1 hour" or "Dismiss", without opening the app. A snoozed "time to move" stays quiet if you walked in the meantime. (HealthAlarm.java; tests/phone/remind.mjs)
- Website: people moving and planting instead of empty nature (Unsplash).

## 1.0.24 (2026-12-23)
No server work: this version runs on schema 1.0.22.
Changed
- The Sapling in the app is now the character of the logo (cut out of the owner's picture: docs/make-mascot.py -> www/sapling.js). Seven moods with their own faces, a small movement when it is large, and it still grows with the level: sprout, flowers, blossoms, fruit, butterfly and ladybug. Used everywhere: home, helper button, stickers, share pictures.
Fixed
- The bottom bar is again Social and Settings, as agreed in 1.0.18 (1.0.23 had renamed them Friends and Me).
- Today's missions with their green ticks are back, one tap from the idea card on Home.

## 1.0.23 (2026-12-23)
No server work: this version runs on schema 1.0.22.
Fixed
- Step counts that could not be true (170,681 on one day in a "Dual app" copy). Any lower counter value, and the start of a second phone profile, was taken for a phone restart, and all steps since the phone was switched on were added to today. A restart is now recognised by the phone's own restart number, every jump is compared with the time that passed, and an impossible one is not counted. Wrong days already saved are cleared at the first start. (StepLog.java, 6 new tests)
New
- Logo: the walking sapling from the owner's picture, everywhere (docs/make-logo.py makes all sizes).
- Home: a drawn landscape by day, evening and night, the sapling in its ring, one idea for today, the week as a garden, at most one notice (www/scene.js, vHome).
Changed
- Simpler first layer, nothing removed: Friends = News and Chats, the rest behind +; History = calendar and list, the rest behind More; water, breathing, reports, voice and mutualism under Me > Tools; Earth Score under History > More > Patterns.

## 1.0.22 (2026-12-23)
Owner: run supabase/schema.sql (1.0.22) and redeploy the push function (texts for mentions).
New
- @mentions in comments, posts, chats and groups (www/mention.js + mention_suggest / mention_tell in schema.sql). Suggestions: friends, people of the group, public pages, then a full ID. The mentioned person gets a bell entry and a push, also when the group is muted, but only if they can open that place. At most 10 per text, 30 strangers a day; under-18s hear only from friends and groups. Setting: "Anyone can mention me". Unread mention = @ badge in the chats list.
- Chat look rebuilt: mine right and theirs left in every language, grouped bubbles with a tail, faces in groups, quotes in the writer's colour with a picture preview, real ticks, time inside the last line, photos edge to edge, one floating input with the reply inside, swipe left to reply.
- Comments look rebuilt: name and time on one line, folded replies, likes beside the comment, author label, the answered comment above the input, @name put in when answering a reply.
Changed
- About 770 Persian texts in the app and the Persian website rewritten as natural Persian instead of word-by-word translation.
Fixed
- "Your routes never leave your phone" (in every language) now says: except the ones you share. "No messages found" in people search. The starter list spoke of you as the sapling.

## 1.0.21 (2026-12-23)
No server work: this version runs on schema 1.0.20.
Fixed
- Recording on the map. The route used to live only in the app's memory, and a missing or approximate location permission, location switched off, or a slow location service left it empty without a word. Breath now has its own recorder (RouteService): every position goes to a file at once, also with the screen off; a walk survives when Android closes the app. The GPS chip is asked directly when Google's service stays silent. The recording screen says what is missing and has the button that solves it.
- Walks found automatically: a map card explains why they have no map and asks for location "all the time"; a partly recorded walk keeps the part it has.
- Voice: services that don't know the language (Persian, on many newer phones) are skipped; Google's own speech window is used instead, and what works is remembered. The sentences are understood by meaning (voice.js): questions about any number and period, follow-ups, several glasses, a new goal, messages to friends (always asks before sending), sharing, opening pages.
- Texts that said photos and routes never leave the phone (not true for profile photos and posts since 1.0.19/1.0.20).
- The strips behind the clock and the gesture bar have the app's colour.
New
- Maps: vector maps in Breath's colours (MapLibre + OpenFreeMap, free, no key), live position, full screen, kilometre marks. Feed, page and grid show routes on a real map.
- Share studio: one screen, swipe through finished pictures (map, 3D map, night, poster, your photo, the sapling's meadow, two stickers), title, numbers, colour, part of a route, then the destination.
- Photos: place and zoom when adding, sharp copies, full-screen viewer with zoom, a photo strip on the page, posts in their own shape, crop in posts, photos on an activity (stay on the phone until shared).
- Activity page: name it, pace per kilometre, commute switch. Settings → Tracking → Map and route check with a live test and a report to copy; the same for voice.
- Tests: tests/voice.test.js (90+ sentences, five languages) and a real Android emulator with a moving GPS (branches phone/**).

## 1.0.20 (2026-12-22)
Fixed
- Back: closes one thing at a time and returns to the page you came from. A day opened in History no longer sends you out of the app. A test opens every sheet and presses back.
- Voice commands: new listener (VoicePlugin) that tries Google's speech services before the phone's default, shows words as you speak, stops by itself, answers in the same sheet and asks again when it did not understand. Works with Sapling's knowledge too.
- Sapling answers every suggested question (and many typed ones) on the phone. It no longer calls the AI function, which is not deployed.
- Main photo: always first, sent at once. Friends (or everyone on a public page) can swipe through all photos in good quality.
- "Last 14 days" on a friend's profile; pale activity icons; totals that showed 0 because detected walks were left out (now marked with ≈; points and rankings still use measured trips only).
- The same friend or Guardian request cannot be sent twice; a waiting one is shown with Cancel.
- decelio.com opens inside Breath instead of Chrome.
- schema.sql can be run again on a server that already has the newer notification types.
New
- "+" in the feed and on My page: one activity, several, today / 7 days / this month as one post with all routes, or only photos (up to 6) or words. Edit a post. Older posts load.
- One Share sheet everywhere (after a walk, a day, a week, several chosen in History, or only a part of a route): my page, a chat, or a picture / sticker.
- Likes and comments: double tap with a heart, who liked, comment likes, replies, quick emoji, faces, last comment under the post.
- Chat: Sapling stickers, polls in groups, sending an activity, voice speed and real sound waves, next voice note plays by itself, double tap for a heart, large emoji, "newest messages" button.
- Care card on Home: water counter and the two reminders (water, sitting). Guardians can nudge for water or standing up.
- Mutualism page; everyone looks after a sapling (texts, guide, website); a quieter, more poetic voice; tap a number to see what it means.
- Opt-in for anonymous totals: off by default, stores the choice only.
- Android 16 (API 36).
Owner: run schema.sql of this release, redeploy the push function (3 new texts).

## 1.0.19 (2026-12-22)
- Share studio: map, own photo, colour, see-through sticker, route line; post or story shape; map looks (standard, light, dark, nature); route colour; choose the numbers (now with elevation); "gift to Mother Earth" line; straight to Instagram or WhatsApp, save to the gallery, copy, or more. The map-look button is also on the maps in the app.
- My page: photo, words about you, counters and a three-column grid. Every post: only me, friends or public. Public pages are opt-in, for adults, found by Breath ID or a page link; follow is separate from friends. Reshare, photos in posts (re-encoded, no camera details), page links (join.html?t=p&h=ID).
- Every new post hides at least the first and last 200 m of its route. An older post made public loses its route picture, because it may have been trimmed less.
- Reports ask for a reason. Moderators review reported content in the app (keep, remove, remove + 30-day pause); the author reads the reason, the reporter hears back.
- New look: nature colours by default (the others stay in Settings), one icon set (Tabler, MIT), Home around the growing sapling, a recording screen with one very large number, picture-first posts.
- Server: run supabase/schema.sql of this release; redeploy the push function (4 new texts).

## 1.0.18 — 2026-12-22 (new navigation, live recording bar, Telegram-style chat, new look)
- **Navigation:** Home · History · ● · Social · Settings ("Insights" is now "My activity history", "Together" is "Social", "Me" is "Settings"). Material 3 bottom bar with a pill behind the active tab.
- **Recording never locks the app:** closing the tracker (or the back button) only minimises it — the walk goes on, a live bar (time, km, pause) stays on top of every screen, the centre button turns red and brings you back.
- **Missions:** finished ones get a green tick and a "Done" tag instead of a strike-through.
- **Chat like Telegram:** tap your own message for *Message info* (seen time in a private chat; who has seen it, and when, in a group); emoji reactions (👍 ❤️ 🌿 👏 😂 🔥) from the long-press menu; forward; pin a message in a group (admins); search inside a chat; tap a quote to jump to the original.
- **Read receipts** (Settings → Notifications): on by default; turning them off hides your "seen" from others and theirs from you, like WhatsApp. Server: `read_receipts`, `dm_messages.read_at`, `msg_info`, `msg_reactions` + `msg_react`/`msg_reactions_of`, `groups.pinned_msg` + `group_pin`/`group_pinned`.
- **Guardians on Breath accounts are real people:** "Add Guardian" now searches Breath users (name or Breath ID) and sends a request they must accept; a made-up name finds nobody. A phone-only contact (WhatsApp/SMS/email) is still possible but clearly labelled as such.
- **History shows your gift to Mother Earth:** CO₂ spared this month and in total, km on your own power, a trees-per-day comparison, and CO₂ for every day in the list.
- The saved-activity refrain is now "Mother Earth thanks you 🌍".
- **New look:** one design layer for the whole app — calmer type scale and weights, 8-pt spacing, softer cards with hairline borders, Material 3 nav, bottom sheets with a drag handle, skeleton loaders instead of "…", focus rings on inputs.

## 1.0.17 — 2026-12-22 (friend profiles, history by day, sharing)
- **Full friend profile:** a whole page instead of a small sheet — large photo (tap to open it big), stats, their last 14 days (tap a day for that day's walks and rides), recent activities and posts. Group members open it too. Server: `friend_activities(uid, days)` — only for friends/Guardians who share stats with friends, never routes.
- **History by day:** a month calendar in Insights → History (green ring = share of the step goal, km under each day). Tap any day — or a bar of "This week" on Home — for that day's page: steps, km, CO₂, points, every activity, previous/next day.
- **Sharing:** one sheet for everything. Send an activity, a day, your week or a challenge as a card to a friend or group inside Breath (cards travel as ⟦breath:{json}⟧ in a normal message and are drawn as cards), or share outside as a picture (new day/week picture) or text.
- Website: calm redesign with real photos (Unsplash licence), self-hosted Inter/Vazirmatn, apps shown as a growing family, how the apps connect; Breath page lost the drawn tree.

## 1.0.16 — 2026-12-21 (Telegram-style notifications, mute, long press, automatic saving, guide, new website)
- **Walks and rides are saved automatically** (no question each time) — on by default, chosen at the start (Permissions step), switchable in Settings; Home says how many were saved and links to History.
- **Chat notifications like Telegram:** one notification per chat with its last lines and the number of new messages ("Sara (3)"), group name as title; several chats are bundled. Opening the chat clears it; tapping opens that chat. (Chat pushes are now data messages built by `BreathMessagingService` / `ChatNotifier`.)
- **Mute chats and groups** (1 h, 8 h, 1 day, until turned on) from the bell in the chat header; muted chats show a crossed bell and a grey counter; the server sends no push for them (`chat_mutes`).
- **Health reminders** (Settings → Health reminders): your waking hours; "time to move" after 45/60/90/120 min without movement during those hours (native check in the background step worker, needs ~30 steps to count as moving); a water reminder every 2/3/4 h. Off until you turn them on.
- **Breath page on the website** (decelio.com/breath.html; the Decelio home page stays and links to it) **in all app languages** (English, فارسی, Italiano, Deutsch, Nederlands): language menu in the header, `?lang=xx`, browser language by default, remembered; RTL for Persian.
- **The mascot is now a sapling — نهال** (Sapling · Germoglio · Setzling · Zaailing). Info sheets, the guide and About link to the Breath page on decelio.com in the app's language.
- **New Decelio home page** in 5 languages: mutualism (Earth first, then a healthier life), the three apps with their philosophies (Breath, Offerio, TravelBest), how they form one ecosystem, and why Breath exists.
- **Message menu on long press** (and right click), not on a simple tap — like Telegram.
- **Share a group link inside Breath:** "Send in Breath" lists your chats and groups first, then "Other apps…".
- **New chat wallpaper:** fresh green Breath gradient with a route line, bike, footsteps and a leaf.
- **Voice commands:** Breath's own listening sheet with live words, stops after a pause (max 10 s); if nothing was heard it offers Try again or Type instead (Google's pop-up gave up after 2–3 s on some phones).
- **Profiles:** tap a name in the feed or in a group chat to open that person; a profile that can't load says so and offers to retry.
- **Philosophy and role:** new "How Breath works" guide (Me → How Breath works): Earth first, you are a Tiny Tree (ambassador of the Earth), your first week, Guardians, together, what's coming, how Breath helps the Earth, pass it on. The four intro screens after onboarding now tell the same story. Home shows "Your first steps as a Tiny Tree" (walk, invite, challenge, guide) until done.
- **Website** (`website/index.html`) rewritten around the philosophy, the Tiny Tree role, the first week, Guardians, rewards, cities and an FAQ. The Cloudflare Worker now serves the whole site from the `site` branch, so future site updates need no Cloudflare edits.

## 1.0.15 — 2026-12-18 (updates keep your data, keyboard, links, all notifications stay, Tiny Tree)
- **Updates install over the old version** (no more uninstalling, so your history stays): test APKs are now always signed with one fixed key (`android/app/breath-debug.keystore`). Before, every build got a new random key. *One last uninstall is needed to move to 1.0.15; from then on, updates install on top.*
- **Chat stays above the keyboard:** with Android 15's edge-to-edge screens the page no longer shrank for the keyboard; Breath now follows the keyboard itself.
- **Links:** web addresses in messages are tappable; Breath invite links (group or Guardian) open inside the app. Invite links on decelio.com now open Breath directly (Android App Links) once `website/.well-known/assetlinks.json` is on the site.
- **Every notification stays** (they replaced each other before); Android stacks them. Notification permission is asked at the very first start.
- **Photos and voice messages appear at once** (from the phone's own copy) and upload in the background; photos are smaller (1080 px).
- **"typing…"** in chats (Supabase Realtime broadcast; nothing stored); the other side fetches a new message right away instead of waiting for the next check.
- **Redesign:** feed cards like Strava (title, three big numbers, route, cheers bar); challenge cards like Meetup (calendar tile, time and place, who's going, I'm going / Can't go, reminders, calendar); People list like Telegram contacts with a message button.
- **Tiny Tree assistant:** the tree lives on every main page, sways, greets once a day per page, reacts (activity saved, goal), and opens a chat: your own numbers and the app's explanations answer on the phone in your language; other questions go to an optional AI (`assistant` function, 20 a day). Can be hidden in Settings.
- Fixed: dialogs where the action button was invisible (no colour), the assistant's input row on small screens.

## 1.0.14 — 2026-12-18 (notifications really sent, edit messages, first Guardian, microphone)
- **Why no phone notification arrived:** the push function reads the phones' addresses with Supabase's service role, and new Supabase projects don't give that role access to tables. It saw "no phone" for everyone and sent nothing. `schema.sql` now grants it (`push_tokens` only), and the function says so clearly if it ever can't read them. Found with a live probe in CI.
- **Notifications off?** If Android blocks Breath's notifications, the bell and Settings show a card with **Open settings** (straight to Breath's notification page); Breath checks again when you come back.
- **Edit sent messages** (direct and group, 48 hours, like Telegram): tap your message → Edit; the text goes back into the box; "edited" shows next to the time; the other side sees the new text on the next refresh.
- **Voice messages:** Breath now asks Android for the microphone itself (the web view couldn't, so the request failed and sent people to settings, where the permission wasn't listed). If it's refused, a sheet explains and opens Breath's settings. Added MODIFY_AUDIO_SETTINGS for recording in the web view.
- **Start of the app:** "Want someone to support you?" is gone (nothing to act on yet). Instead: **"Did a friend invite you?"** — type their Breath ID or invite code (filled in automatically from their link) and they become your **friend and first Guardian** (`accept_inviter`). Sharing Breath (Invite friends) now sends a link that does exactly this, plus your Breath ID. The "I'll be your Guardian" link also makes you friends now.
- CI live check: a push probe registers a fake phone, sends a test push and prints the function's answers.

## 1.0.13 — 2026-12-18 (messenger chat, group links, calendar, push check)
- **Chats like a messenger** (Together → **Chats**): one list for people and groups with photo/initial, last message ("You: …", 📷, 🎤), time, ✓/✓✓ and unread badges; search; pencil button for a new chat, a new group or joining with a code.
- **Conversation screen** for direct and group chats: one thread (mine / theirs), day separators, ✓ sent and ✓✓ read, coloured sender names in groups, **reply** (tap a message → Reply, or swipe it) with the quoted message, **photos** (resized to 1280 px), **voice messages** (tap the mic, up to 2 minutes), copy, **delete for both** (own direct messages), delete (group admins), report. Wallpaper with little leaves; dark theme in Telegram's night colours. Opening a group goes straight to its chat; the ⓘ shows members, feed and the invite link.
- **Group invite links:** every group has an 8-letter code and a link (decelio.com/join.html?c=CODE&t=gr); share or copy it, owners/admins can make a new one (the old one stops working). Anyone can join with the link or by typing the code (Groups → "Join with a link or code"). Under-18s still join only through a personal invitation.
- **Phone notifications for group messages** (group name as title, "Sender: text" as body) and for every direct message; with Breath open, a short banner instead.
- **Challenges → calendar and reminders:** "Add to calendar" opens the phone's calendar with the event filled in (Google Calendar on the web otherwise); reminders inside Breath with suggested times (1 day and 2 hours before; also 1 h, 30 min, at the start), suggested automatically when you create or join a meetup.
- **Settings → Notifications → "Check phone notifications":** checks every link (app, permission, Firebase address, server, pg_net, push set-up, the push function's answer, test notification received) and shows a ✓/✗ list with what to do; "Copy report" for support.
- Server: `push_send` checks pg_net reliably and logs every attempt (`push_log`), `push_status()`, `push_test()`; `dm_post`, `dm_thread2`, `dm_delete`, `dm_chats`, `group_post`, `group_chat2`, `group_read`, `group_chats`, `group_link`, `group_link_new`, `group_by_code`, `group_join_code`; private `chat-media` bucket with read rules for the people of the conversation only. Edge Function: group messages, test pushes, clearer errors.
- Website: `join.html` understands group links (t=gr) — upload it to decelio.com again.

## 1.0.12 — 2026-12-18 (phone notifications)
- **Phone notifications (Firebase Cloud Messaging):** friend and Guardian requests, accepted requests, comments, cheers, nudges, challenge and group invitations, and **every direct message** (sender as title and a short preview, like a chat app) now arrive on the phone even when Breath is closed. One notification per conversation/person is replaced instead of piling up. Tapping opens the right place. Android 13+ asks for notification permission once; turning off Settings → Notifications unregisters the phone.
- New "Friends and messages" notification channel with a leaf icon.
- Server: `push_send()` (pg_net → Edge Function), `notifications_push` sends everything except messages, `dm_send` pushes each message. Edge Function `supabase/functions/push` (FCM v1, service-account key only in Supabase secrets, removes dead phone tokens). Setup steps in `supabase/functions/push/README.md`.
- **Challenges can't be set in the past:** the date pickers start today, the app checks the phone's clock, and the server refuses past dates too.
- Seeing a friend's profile after a request is accepted needed the 1.0.10 server functions; it works now that the server is updated (checked live in CI).

## 1.0.11 — 2026-12-18 (friend requests and the bell fixed)
- **Cause of "friend requests don't work, no notifications":** the Supabase server was still on an older `schema.sql` (the file from `main`/1.0.9 had been run, not the 1.0.10 one). The 1.0.10 app saves new profile fields (language, photo and phone choices); the old server refused them, the app ignored the error, so the profile and Breath ID were never saved, people could not be found or asked, and the bell's functions did not exist.
- **The app now copes with an older server:** if the profile is refused because of an unknown column, it saves the basic profile again so friends and requests keep working, and a clear card "The Breath server needs an update" appears on Together → People and in the bell.
- **Server version check:** new `breath_schema()` returns the schema version; the app and the live CI check compare it with the app version. `schema.sql` ends with a schema reload for the Supabase API.
- **`schema.sql` can be run again safely.** Running the 1.0.10 file a second time stopped with "cannot change return type of existing function" (`my_friends`); fixed, and CI now runs the file twice.
- **Signed out for real now shows the "Signed out" card.** A refused sign-in renewal kept the dead access token, so every call failed silently instead of offering to start over. Starting over now makes exactly one new account.
- The People lists refresh by themselves when the bell brings a new or accepted request; a request to someone who no longer exists says so instead of "couldn't reach the server".
- One version everywhere: `package.json` was still 1.0.9, so the 1.0.10 APK had been published as release **v1.0.9**. A static check now keeps package.json, config.js, build.gradle and schema.sql on the same version.
- Live CI check (`tests/cloud_smoke.py`) now runs the whole flow with two real anonymous people: profile with every app column, Breath ID, search, friend request, incoming request, bell notification, accept, "accepted" notification, profile, direct message, cleanup.
- Phone pushes outside the app still need Firebase (next step): the bell works while Breath is open or when it comes back to the front.

## 1.0.10 — 2026-12-17 (profiles, messages, notifications)
- **Notifications bell** (Home and Together): friend and Guardian requests, accepted requests, comments, cheers on posts, cheers, nudges, messages, challenge and group invitations. Unread badge; checked when the app opens, comes back to the front, and every 45 s while open; a toast shows a new one. Tapping opens the right place. The same list will feed instant phone pushes (Firebase, next build).
- **Profiles** for friends and Guardians: main photo (small copy, can be hidden), Breath ID, relation, activity (km this week and total, points, CO₂, active days, number of activities — can be hidden), their posts, and Call / WhatsApp buttons only if they chose to share their number. Settings → Privacy: "Friends see my main photo", "Friends see my activity", phone number + "Friends see my phone number" (not for under-18s). Friends list shows photos.
- **Direct messages** between friends and Guardian links: conversations list in Together → People with unread counts, live refresh every 6 s, report (hides at once), blocking stops messages. Group chats as before. In-app calls are postponed (they need a paid relay server).
- **Guardian tools** on the profile: **Nudge** (a friendly "time for a little walk?", at most once every 6 h), **Walk together** (opens a "Go together" challenge with that person already invited), cheer, weekly km.
- **Pull to refresh** on every screen and sheet.
- **Fix: search stopped working after a request.** Network calls now time out after 15 s, token renewal runs once even when many calls need it, and a failed renewal no longer silently creates a new empty account; a clear "Signed out" card offers to start over. The search button shows when it is busy.
- Typing is kept when the screen refreshes in the background.
- Server: `profile_view`, `posts_of`, `notifications` (+ triggers), `my_notifications`, `notifications_read`, `nudge`, `dm_messages`, `dm_send`, `dm_thread`, `dm_list`, `push_tokens`, `push_config`, `push_register/unregister`; profiles get `avatar`, `avatar_vis`, `phone`, `phone_vis`, `stats_vis`, `lang`. Rule checks in `supabase/test/social.sql` section 14.

## 1.0.9 — 2026-12-17 (challenges and automatic routes)
- **Challenges** (Together → Challenges, the weekly race's "Challenge a friend", and "Challenge the group" in every group): **Go together** (a shared walk/ride at a time and a written public meeting place — never a live location) or **Distance goal** (car-free km together before a date). Invite chosen friends or a whole group; invitations are accepted or declined in the app; progress counts only measured activities of the chosen kind; "Who's in" board. Under-18s can be invited to a meetup only by their Guardians.
- **Record routes automatically** (Settings → Tracking, off by default): when Android detects a walk, run or ride, a background service records the route with GPS even with Breath closed (notification while recording; stops after 12 min without movement or 4 h). When Breath opens, each recording is matched to its detected activity, which then has a real map and measured distance (no "≈"). A recording whose end Android missed still becomes a suggestion. Inaccurate fixes, standing jitter and impossible jumps are filtered out.
- Needs location "Allow all the time"; Play Console declaration text and video script are in `store/listing.md`. Privacy policy updated.
- Server: `challenges`, `challenge_members`, `challenge_create`, `my_challenges`, `challenge_board`, `challenge_answer`, `challenge_invite`, `challenge_delete` (+ rule checks).

## 1.0.9-c — 2026-12-17 (Breath feed and groups)
- **Together** now has three tabs: **Feed**, **People**, **Groups** (opens on Feed when online).
- **Post to Breath** from any activity (History → activity): choose your friends or one of your groups, add a few words. Only the privacy-trimmed route line is uploaded (start/end and private zones removed, at most 300 points).
- Feed cards: route drawing, distance (≈ when estimated), time, CO₂, commute tag; **cheer** (one per person, tap again to undo), **comments**, **report**; delete your own posts and comments (post authors and group admins may remove comments).
- **Groups**: create (by invitation, or public for adults), invite friends, accept/decline invitations, search and join public groups (adults only), posts, **chat** (refreshes every few seconds while open), members list; owners make admins; admins remove members and messages; leaving hands the group to the next admin/member.
- **Safety**: three different people reporting a post, comment or message hide it; blocked people's posts and comments disappear; under-18s only join groups by invitation; daily limits (20 posts, 100 comments, 300 messages).
- Fixed during testing: a stranger could have removed group members or made admins (a missing-role check let it through); a new feed function had replaced the activity thumbnails. A static check now catches duplicate function names.
- Privacy policy updated (posts, groups, chat, reports, Breath ID).

## 1.0.9-b — 2026-12-17 (friends and Guardians by search and request)
- **Breath ID** for everyone (e.g. @hadi.t), made from the name on first sync; edit and share it in Together → Friends.
- **Search people**: adults by name or Breath ID; under-18s are only found by their exact Breath ID and can themselves only search exact IDs. "Findable in search" can be switched off in Settings → Privacy.
- **Requests**: add as friend, offer to be someone's Guardian, or ask someone to be yours. Incoming requests can be accepted or declined, sent ones cancelled; a matching request from the other side is accepted straight away.
- Per-person sheet: cheer, Guardian requests, end the Guardian link, remove friend, **block** (ends every link and stops search and requests both ways).
- Friends can cheer each other and join the weekly race. Under-18s still have at most 3 Guardians.
- Server: `friendships`, `circle_requests`, `blocks`, `set_handle`, `search_people`, `send_request`, `answer_request`, `cancel_request`, `my_requests`, `my_friends`, `unfriend`, `block_user`, `unblock_user` (+ ~40 new rule checks).

## 1.0.9-a — 2026-12-17 (history, fair rankings, honest numbers)
- **History** (Insights → History, first tab): every activity day by day with day totals, a filter per kind and "show earlier". Tap one for its route, sharing or deleting (deleting also removes it from the server).
- **Rankings**: one board per kind (walk, run, hike, bike, mountain bike, wheelchair) by km, plus **All (points)**: Green Points = km × points per km of that kind, so 5 km by bike no longer equals 5 km on foot. The made-up sample names are gone.
- **Estimated activities** (detected automatically, no route) are marked "≈ … estimated" everywhere and never count in rankings. Server: `activities.client_id` + `estimated`, `board(days, kind)`; re-sent activities are ignored.
- **Detected activities**: the "Detected" box shows all waiting activities with a count (it showed only the last 4 — older rides were hidden).
- **Patterns calendar** no longer counts a recorded walk twice (once as activity, once as phone steps).
- **Share image without a route**: Tiny Tree instead of an empty box, "≈" on estimated values, and a clear "detected automatically · distance estimated" line.

## 1.0.8 — 2026-12-16 (Tiny Tree, invite links, gentle guidance)
**Meet Tiny Tree**
- The mascot is now Tiny Tree (fa: درختک, it: Alberello, de: Bäumchen, nl: Boompje): a little sapling whose crown grows with your level — new leaves, then flowers, then fruit, and at the top level a ladybug and a blue butterfly come to visit.

**Invite and support links**
- "Offer my support" now sends a link: when your friend taps it, Breath opens and asks "Someone wants to be your Guardian — accept?". Accepting adds you to their circle (server: new `accept_support`, only works if you offered support; same limits as codes).
- Sharing your circle code also sends a tap-to-join link (decelio.com/join.html). The page opens Breath if installed, otherwise offers the download, and always shows the code.
- "Invite friends" and the support texts include the download link (GitHub for now; one setting in config.js switches it to Google Play).
- Every release now also has a fixed-name `Breath.apk`, so `…/releases/latest/download/Breath.apk` is always the newest version.

**Health Connect is optional**
- No more Health Connect step in the first-run questions and no more jumping to Google Play: the phone's own step counter works without any other app.
- Settings → Health Connect has a "How it works" guide, including how to share Galaxy Watch steps through Samsung Health. Installing Health Connect is offered only as an optional extra.

**Gentle guidance everywhere**
- A small "i" next to every section (steps, missions, start moving, this week, recent, report a problem, breathing, insights, weekly race, rewards, Guardians, reminders, people you support, live circle, monthly challenge, badges, settings, sharing) opens a short, warm explanation in all 5 languages. The Earth Score explains itself when you open it.

**Server**
- Supabase project connected (URL in config.js); run the latest `supabase/schema.sql` once.

## 1.0.7 — 2026-12-16 (route sharing, safer circles, reliable auto-detect)
**Share your route (Strava-like)**
- New share sheet with a live preview: three styles — **Map** (route coloured by speed on OpenStreetMap), **Clean** (glowing route on a dark card) and **Story** (9:16, optional transparent background to put on your own photo).
- Choose what the image shows: distance, time, pace/speed, CO₂, Green Points, steps. Choices are remembered.
- "Part of my commute": the image says "X km of my trip without a car" — Breath's Earth-first idea, made shareable. Auto-detected walks right before or after a bus, tram or car ride are marked as commute automatically.
- Works in all 5 languages; Persian images are laid out right-to-left. Only the weekday is shown, never the date or time. First share of the day gives +3 Green Points.
- Falls back to the Clean style with a note when map tiles can't load.

**Route privacy**
- The first and last 200 m of every shared route are cut off (choose 200 / 400 / 800 m). This replaces the old "8 % of points" rule, which hid only ~80 m of a 1 km walk.
- Private zones (home, school, work): add your current location in Settings, or "hide this start area" from the share sheet; the route is cut wherever it passes through one. Routes that are too short to share safely are hidden completely.
- Under-18s: hiding is always on (at least 400 m) and the Map style is off.

**Safer support circles (server + app)**
- An invite code only works after its owner agreed to share; 8-character codes without look-alike letters; at most 10 code tries per hour (attempt log kept one day).
- "What your Guardians see" is now enforced on the server: weekly km and last active day are only sent if allowed, and people who support you never get numbers about each other. The Streak and Earth Score switches were removed because those were never shared.
- Remove anyone from your live circle, and make a new code (the old one stops working) at any time.
- Under-18s can have at most 3 supporters. Cheers: at most 5 a day to the same person (dates can't be faked); cheer points capped at 5 cheers a day.

**Auto-detection fixes**
- Detection now survives phone restarts and app updates (it silently stopped until the app was opened).
- A walk split by short stops (traffic lights, a shop) is merged instead of being thrown away as several pieces under 5 minutes.
- An activity still in progress when you open the app is no longer lost.
- Distance of detected walks/runs uses Health Connect steps for that time when connected, instead of a fixed speed.
- The "activity detected" notification is in your language; the permission is asked only when you turn the feature on, not at every app start.

**Tests**
- New `tests/e2e_social.py` (share sheet in 5 languages, privacy maths, Guardians, live circle with a mocked server, auto-detect logic) and `supabase/test/social.sql` (~45 server rule checks), both in CI. New Java unit test for the notification text.

## 1.0.6 — 2026-12-16 (first Play Store build)
**Steps that match your watch**
- Health Connect: Breath can read steps from Health Connect (watch, band, Samsung Health, Google Fit). Each day uses the higher of the phone's own count and Health Connect, with sources de-duplicated per hour, so the same steps are never counted twice. Only READ_STEPS is requested.
- Prompts to connect in onboarding, Settings → Tracking and once on Home; opens the Play Store if Health Connect is missing.

**New**
- Home-screen widget: today's steps, progress to your goal and CO₂ saved, in your language. Updates while the app is closed.
- Weekly step race with friends (Together, top of the page): you and everyone in your circle, ranked on this week's steps, with a share button.
- Partner rewards: local partners publish offers that unlock after a number of km in 30 days, checked on the server; codes are only revealed after unlocking.
- Server (Supabase): new tables daily_steps, offers, redemptions and functions circle_week(), redeem_offer(); "delete my data" also clears them.

**Launch**
- App ID is now com.decelio.breath (installs as a new app; uninstall the old demo first).
- Minimum Android 8.0 (API 26), needed by Health Connect.
- Release signing with an upload key, Play-ready App Bundle (.aab), store listing pack in 5 languages with screenshots, feature graphic, Data safety and Health Connect answers (store/).
- Privacy policy: Health Connect section and new data rows.

**Fixes found by CI**
- Italian "5 giorni rimasti" pill was cut off; link buttons were underlined.
- WorkManager failed to compile after adding the Health plugin (empty ListenableFuture stub): Guava added.

**CI/CD**
- New cloud-mode UI test with a mocked server (race, rewards, unlock flow, steps upload) in 5 languages.
- New database job: runs the real schema on Postgres 16 and checks the row-level security rules (strangers can't see your steps, codes stay hidden until unlocked, km threshold enforced, old days can't be edited, delete removes everything).
- Signed release bundle built in CI when the signing secrets are set.

## 1.0.5 — 2026-12-16
**Step counting fixed (missing steps when Breath was closed)**
- Cause: each day's step count started from the first time Breath was opened that day, and a phone restart reset the sensor. Steps walked before opening the app were lost (e.g. 682 counted vs 1,488 on a watch).
- Fix: steps are now logged natively every ~15 minutes in the background (WorkManager), even when Breath is closed, split correctly across midnight, and kept through phone restarts (boot receiver). The app reads its daily totals from this log.
- Fixed: on phones set to Persian or other locales, step dates could be written in local digits and not match the app's days.

**CI/CD**
- New automated test suite run on every push (GitHub Actions) and locally with `npm run ci`:
  static checks (syntax, all 5 translations complete with matching placeholders, every button has a handler, GPS distance error under 5% on simulated noisy tracks);
  end-to-end checks of every screen in 5 languages and 6 themes (no JS errors, no overflow, no cut text, no "undefined"/"NaN", no untranslated keys, 44px tap targets, labelled buttons);
  native unit tests for the step log; Android lint; signed APK as a build artifact.

**Bugs found by the tests and fixed**
- Switches and "Skip"/"Close" pills were smaller than the 44px minimum tap size.
- Tracking header was too crowded on small phones: activity name and GPS status were cut off.
- Voice "send" button had no label for screen readers.
- German bottom-bar label "Gemeinsam" was clipped.

## 1.0.4 — 2026-12-15
**Fixes you reported**
- **Map:** the old tile provider (CARTO) started returning an "API KEY REQUIRED" image. Breath now uses keyless OpenStreetMap tiles, with two further fallbacks, a check that rejects blank/placeholder tiles, and a drawn route if no tiles load at all.
- **Everything is in sync:** one place computes steps, CO₂, streak, points and totals, and every screen refreshes live. The run screen and Home can no longer disagree.
- **Steps on the run screen:** a live ring showing today's steps against your goal, the steps taken during this activity, and today's CO₂ — updating every second, also while paused.
- **Themes repaint the whole app:** background, cards, text, nav bar, charts, activity buttons, route colours and confetti all follow the theme. Six themes: Rainbow, Fresh, Ocean, Blossom, Lavender, Dark.
- **Friends:** a Remove button on every person, with confirmation; clearer Add buttons for people who follow you and people you support.
- **Fewer notifications:** a master "Allow notifications" switch; detected-activity notifications are now off by default and limited to one per 4 hours; water reminders cut from 5 a day to 3; all notifications use Android's quiet importance.

**New**
- **Support & feedback** page: send an idea, a bug or a thank-you, with optional app and phone details, plus a one-tap diagnostic copy.
- **About Breath**: version, Decelio copyright and trademark notice, open-source credits (Leaflet, OpenStreetMap, Capacitor, fonts) and a link to the privacy policy.
- **Sensor correction (your suggestion):** a native plugin samples the accelerometer and gyroscope at about 5 Hz. When the phone is still, GPS drift is ignored (zero-velocity update); when you move or turn, the Kalman filter loosens so corners are not cut. It can be turned off in Settings → Tracking.
- **Playful mode** now explains itself: Nafi the mascot, confetti and celebration messages; off gives a plain, grown-up look.

## 1.0.3 — 2026-12-15
**Automatic**
- Automatic activity detection (Android Activity Recognition): walks, runs and rides are noticed even when Breath is closed; "Detected for you" inbox on Home, optional auto-save, and a notification after 10+ minute activities.
- Live activity-type suggestion while tracking ("Looks like cycling — switch?") from speed, step cadence and climbing.
- Moving time, plus auto-pause for runs and rides (off for walks, following common practice).

**Voice**
- Voice assistant in 5 languages: start/pause/finish activities, ask steps, week or Earth Score, start breathing, send your Guardian update, open the map.
- Spoken updates every km (every 2 km on a bike).

**Guardians, rebuilt**
- My Guardians with photo, relationship and how to reach them (WhatsApp, SMS, email or any app); one-tap weekly update.
- Weekly check-in reminder, "if I go quiet" nudge, milestone sharing, people I support with ready-made cheer messages, live circle consent controls.

**Profile & look**
- Multiple profile photos with a main photo.
- Me page simplified into a clean list with sub-pages (Profile & photos, Badges, Rewards, Reports, Settings, Voice commands, Your data).
- Six distinct themes: Rainbow, Fresh, Ocean, Blossom (pink), Lavender, Dark.
- Languages: English, فارسی, Italiano, Deutsch, Nederlands (drop-down), with local number formats.

**Motivation (from research)**
- Streak shields: earn one per 7-day streak; it protects a missed day instead of resetting your streak.
- Adaptive step goal suggestions after a week of data; gentle "welcome back" messages; "Start your first walk" for new users.

**Maps**
- Map reliability: size refresh after layout, second tile source, and a drawn route when the map can't load.

## 1.0.2 — 2026-12-15
**Tracking that works in your pocket**
- Background GPS service: tracking continues with the screen locked ("Breath is tracking" notification).
- Kalman-filtered GPS positions with noise-aware distance (tested on simulated noisy tracks: about 1.5% distance error vs. up to +270% for raw GPS).
- Steps during each activity from the phone's step sensor; distance falls back to steps when GPS is weak.
- Average and current pace (walk/run/hike) or speed (bike/mountain bike/wheelchair); elevation gain.
- Steps shown first as "your help to Earth", with CO₂ saved.

**More activities & maps**
- New types: hike, mountain bike, wheelchair (plus walk, run, bike), each with its own anti-cheat speed limit and points.
- Insights → Map: all your routes on one map, colored and filterable by type. Tap any activity for its own map and details.

**Look & motivation**
- Vivid redesign: gradient headers per section, stronger colors, mascot only in playful mode.
- New professional "breath waves" app icon.
- Impact & rewards story after onboarding and from Home: CO₂ saved, kindness to yourself and others, Bronze/Silver/Gold tiers for future partner offers.
- Together works without a server: send your weekly update to your Guardian, ask for cheers, offer support, join the monthly challenge.

**Fixes**
- Headers no longer squeezed; impact pages advance correctly; all Together buttons respond.

## 1.0.1 — 2026-12-15
**New look**
- Happy colors for each part of the app: green (Home), purple (Insights), pink (Together), sunny yellow (Me), sky blue (breathing).
- Rounded everything: Nunito rounded font, pill buttons, soft cards.
- Nafi, an original mascot who changes mood and grows a sprout, leaves and a flower as you level up.
- Happy-face Earth app icon and splash screen.
- Themes: Happy, Calm, Dark. Playful mode (on by default for under-18s) with bigger Nafi and more celebrations.

**First-run questions (all optional)**
- Name, how you describe yourself, age group, daily step goal, what matters most, whether you want to support others, whether you want a supporter, permissions.
- Extra protection for under-18s: hidden from public boards (enforced on the server too), initial-only names, guidance to choose a parent as Guardian.

**Real monitoring**
- Real GPS tracking on a map (OpenStreetMap / CARTO), route colored by speed, auto-follow, pace and CO₂.
- Anti-cheat: segments too fast for walking/running/cycling are not counted (also checked on the server).
- Battery saver mode (less frequent GPS).
- Real all-day step counting with the phone's step sensor (native plugin).
- Daily move reminder and optional water reminders; haptic feedback.

**Motivation**
- Earth Score from distance, CO₂ saved, active days and community (per the concept spec).
- Green Points, 6 levels (Seed → Forest hero), streaks, 3 daily missions, 11 badges, confetti.
- Insights: 12-week activity heatmap, time-of-day histogram, transport mix, weekly chart.

**Together**
- Support circle with invite codes: Guardians see your weekly km and last active day only after you consent, and can send preset cheers.
- Monthly 50 km challenge, invite friends.

**City**
- Report a problem with photo, category, note and location; status steps Received → Sent to the city → Being fixed → Fixed.

**Data & privacy**
- Offline-first: everything works without a server. Optional free Supabase backend (`supabase/schema.sql`) with row-level security on every table.
- Share cards with the Breath watermark (ghost mode hides route start and end).
- Export and delete all data (GDPR).

## 1.0.0 — 2026-12-15
- First Android test build: bilingual (EN/FA) prototype with simulated tracking, Earth Score, leaderboard, campus challenge, breathing break and privacy settings.
