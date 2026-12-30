# Night log
What the nightly runs changed, measured and left open. Newest first, the last 10 nights.

## 2026-12-30 (branch work/1.0.58, new, from the released 1.0.57; the version number was not raised)
Theme: what a person types is understood. No Android and no server change, so no emulator run and no database tests.
- Defects: (1) phone numbers with Persian or Arabic digits, or pasted with invisible direction signs, dots, slashes or long dashes, were refused in Settings and in "friends from the contacts"; (2) the number of a Guardian typed with such digits lost them: WhatsApp was opened without a person, or only the share sheet came; (3) invitation codes and the Breath ID with such digits were "not valid"; (4) a group name of exactly eight Latin letters or digits was taken for a code and never looked for; (5) search in the chat list and in a chat was exact by sign: ي did not find ی, "نیم فاصله" not "نیم‌فاصله", "jose" not "José".
- Now digits / phoneTxt / seekIn / bothWays in 01-core.js; use them for every new field. The server is asked as typed first and only when nothing was found once more in plain letters, so no search that worked before can find less.
- Test: tests/e2e_typed.py (new, also in CI; fa, en, de): 57 failures before, none after. 1,000 messages are searched in 7 ms (on this computer, not on a phone).
- Random taps: 1,500 in fa and en before the changes, 1,500 in it, de and nl after them (tests/monkey.py knows only fa and en): no error.
- Open: (1) somebody who wrote his own NAME with ي or ك is still not found by ی and ک: the server compares sign by sign; needs a schema change. (2) A password typed with Persian digits is another password than the one with 0-9: left alone, because changing it could lock people out. (3) Everything open from 2026-12-29 stays open.

## 2026-12-29 (branch work/1.0.56)
Theme: large letters and small phones; and whole days once more. No Android and no server change, so no emulator run and no database tests.
- How it was looked for: a copy of www/ with every font size times 1.3 (what a phone set to large text does to a WebView; the browser has no switch for it), and all e2e suites on it with a check for words that are cut, covered or outside their box. Two places were wrong with normal letters too.
- Defect: in a sheet higher than the screen the content was pressed together instead of scrolling. The post one shares again: 254 of 415 px to be seen, no numbers, no text. Rows of the everyday way with a long address: words outside the row. Now `:where(.ov>.card.col)>*` does not shrink (weaker than any class).
- Defects with large letters or 330 px: numbers in the four boxes on Home, tabs of the rankings, "Not saved", the buttons under Together, the rows of the people I guard. What does not fit beside something goes under it. At 360 px and normal letters the Guardian page looks the same as before (compared by eye, en and fa).
- "≈" no longer stands alone at the end of a line.
- Defect: "today / yesterday / 2 days ago" (bell, Guardian, admin panel) counted blocks of 24 hours: 23:00 yesterday was "today" all morning.
- Defect, open since 2026-12-26: promDone counted walks up to 72 minutes after the last day; the server does not. The app ends with the last day now.
- Defect: the oldest day under "Previous days", and of the 30 days when choosing, was cut at the present time of the day.
- Tests: tests/e2e_letters.py (new, also in CI: more than 40 lines of trouble before, none after), more in e2e_health.py (ten moments of the clock) and e2e_social.py; each failed before its fix. e2e_hold.py was red from 0:00 to 1:00 with the old code too, because its walk of "an hour ago" was yesterday; the test is mended, the app was right.
- 3,600 random taps (tests/monkey.py, before the changes): no error.
- Open: (1) the server counts the days of a promise in UTC, the app in local time: a walk between 0:00 and 1:00 (summer 2:00) in Italy lies on another day there; needs a schema change. (2) With large letters the 14 day numbers under the chart of the Guardian page touch each other. (3) Tried with 1.3 only; Android offers up to 2. (4) Not seen on a real phone or emulator with large text.

## 2026-12-27 (branch work/1.0.47)
Theme: walks and rides the phone notices by itself (with "record the route" on): each one once, with its own length.
- Defects, all in pullAuto (08-detect.js), all older than 1.0.46: (1) the phone starts a new recording after every stop; only the first one near was used and the rest was added as a way of its own: a ride of 7.5 km with two minutes at a light became 11.5 km; (2) a few steps to the bike took the route of the ride: 6.5 -> 13 km; (3) start and "back again" at the same moment saved a way twice; (4) with "save by itself" off, a waiting way grew each time the app was opened while an earlier kind had no end yet, and one that was put away came back; (5) a waiting way that went on was counted partly twice (time changed before the length was worked out); (6) a start at the very moment of the last end was not read; (7) the route of a very straight way was thrown away, because its points were counted after simplifying.
- WayFinder.java (what a Guardian sees with the app closed) had 1, 2 and 6 in a milder form: it guessed although it had measured. Same rules now.
- Measured on 400 made-up days with stops, lost recordings and the app opened at any moment (not real walks): kilometres in the app against the true ones, saved by itself: +39% -> -3%; waiting for a yes: +16% -> -3%. Days more than 10% too long: 316 and 175 -> 0. Days more than 10% too short: 3 and 9 -> 12 (pieces under five minutes do not count, that is the rule).
- Test: tests/detect-pull.test.js runs the real pullAuto in node, with fixed cases and made-up days; WayFinderTest.java has two new tests. Both failed before.
- Emulator (branch phone/night1227, the one run of the night): the ride with a stop is one ride, nothing twice after opening again, the Android tests pass. Its two FAIL lines are defect 7, found by that run and mended after it, so THE LAST FIX WAS NOT ON A PHONE: next time push phone/detect<n> and expect ALL GOOD.
- e2e_follow and e2e_social were red on this branch because of the draft of the Guardian page; they follow the new page now.
- Open: activities saved too long before stay so. They could be found (an automatic one whose estimate is far above speed x time), but changing somebody's history needs the owner's word. promDone (see 2026-12-26) still not compared with the server. No server change, so no database tests.

## 2026-12-26 (branch work/1.0.42)
Theme: the sapling that walks on Home, right and lighter.
- Defect: www/nafi-live.js measures whether the phone keeps up. While a window was in front, or Home was scrolled down, it looked only every 0.4 s and counted that as slowness: after about ten seconds the sapling walked with half its pictures until the app was started again (30 instead of 60 a second); on a phone that is slow already it could stop altogether. The pause is no longer measured.
- Speed: how much a point follows each joint is worked out once and not for every picture; whether the sapling is seen is asked ten times a second and not sixty (each question made the page work out its layout). Processor slowed 6 times: 1.12 -> 0.64 ms for one picture, without what the graphics chip does. The whole main thread with Home open, no slowing, middle of four runs: 174 -> 163 ms of every second; single runs differ by more than that, so take it as "a little less", not as an exact number. Not measured on a phone.
- Test: tests/sapling.test.js (no browser needed) with the positions of the old code in tests/sapling.walk.json; it failed on the pause before the fix. Pictures of the old and the new sapling (en, fa, three levels, three moments) differ no more than two runs of the old one.
- New to measure with: tests/bench_idle.py (work while a page only stands there), tests/bench_start.py (start with a long history).
- tests/e2e_guard.py was red every night from 0:00 to 0:50, with the old code too: its walk of "today" began 50 minutes ago, so yesterday. The app was right; the test now begins it today.
- Seen, not changed: promDone (16d-promise) counts for a promise also a walk up to 1 hour 12 minutes after its last day (864e5 * 1.05). To be compared with how the server counts.
- Looked into, nothing to do: the slow start with a long history that was open since 2026-12-25. Processor slowed 6 times: first page after 154 ms with 1,400 activities and 153 ms with none, everything quiet after 551 and 469 ms.
- Open: most of what is left on Home is the browser putting together 60 pictures a second. 30 would about halve it, but the walk would look less smooth: the owner decides. No Android or server change, so no emulator run and no database tests.

## 2026-12-25 (branch work/1.0.38)
Theme: counting days, right and fast.
- Defect: daysAgo() was "n times 24 hours". After a change of the clocks the days in a row were one too many from 23:00 to 24:00 (all winter) or one too few from 0:00 to 1:00 (all summer). The ranges "week", "yesterday", "last week" (share, map, voice, Health Connect) lost or gained activities near midnight in the days around the change. Now dayStart / daysAgo / onDay in 01-core.js; use these, never `* 864e5`, for days. The Java side already used the calendar.
- Test: tests/e2e_health.py sets the clock to ten moments around both changes (Europe/Rome). It failed before the fix.
- Speed: activities of a day are found by time and not by making a text for each one; one number formatter for each language; the numbers asked every five seconds are worked out only when they are on the screen. Two years with 1,400 activities, processor slowed 6 times, median of three runs: Home 225 -> 124 ms, History 138 -> 76 ms. Start of the app: no clear difference.
- Checked: with the same data and clock, Home, History, Health, Patterns, Ranks, Places and a day page are the same before and after (en, fa; Rome, Tehran). All node and e2e tests pass. No Android or server change, so no emulator run and no database tests.
- Open: start with a long history is still slow (about 1.7 s in the same test); not looked into yet. The number of days in a row can change once by one after the update, late in the evening, because it is right now.
