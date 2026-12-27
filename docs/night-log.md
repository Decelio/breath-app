# Night log
What the nightly runs changed, measured and left open. Newest first, the last 10 nights.

## 2026-12-26 (branch work/1.0.42)
Theme: the sapling that walks on Home, right and lighter.
- Defect: www/nafi-live.js measures whether the phone keeps up. While a window was in front, or Home was scrolled down, it looked only every 0.4 s and counted that as slowness: after about ten seconds the sapling walked with half its pictures until the app was started again (30 instead of 60 a second); on a phone that is slow already it could stop altogether. The pause is no longer measured.
- Speed: how much a point follows each joint is worked out once and not for every picture; whether the sapling is seen is asked ten times a second and not sixty (each question made the page work out its layout). Processor slowed 6 times: 1.12 -> 0.64 ms for one picture, without what the graphics chip does. The whole main thread with Home open, no slowing, middle of four runs: 174 -> 163 ms of every second; single runs differ by more than that, so take it as "a little less", not as an exact number. Not measured on a phone.
- Test: tests/sapling.test.js (no browser needed) with the positions of the old code in tests/sapling.walk.json; it failed on the pause before the fix. Pictures of the old and the new sapling (en, fa, three levels, three moments) differ no more than two runs of the old one.
- New to measure with: tests/bench_idle.py (work while a page only stands there), tests/bench_start.py (start with a long history).
- tests/e2e_guard.py was red every night from 0:00 to 0:50, with the old code too: its walk of "today" began 50 minutes ago, so yesterday. The app was right; the test now begins it today.
- Seen, not changed: promDone (16d-promise) counts for a promise also a walk up to 1 hour 12 minutes after its last day (864e5 * 1.05). To be compared with how the server counts.
- Looked into, nothing to do: the slow start with a long history that was open since 2026-12-25. Processor slowed 6 times: first page after 154 ms with 1,400 activities and 153 ms with none, everything quiet after 551 and 469 ms.
- Open: most of what is left on Home is the browser putting together 60 pictures a second. 30 would about halve it, but the walk would look less smooth. Decided by the owner on 2026-12-27: it stays at 60. No Android or server change, so no emulator run and no database tests.

## 2026-12-25 (branch work/1.0.38)
Theme: counting days, right and fast.
- Defect: daysAgo() was "n times 24 hours". After a change of the clocks the days in a row were one too many from 23:00 to 24:00 (all winter) or one too few from 0:00 to 1:00 (all summer). The ranges "week", "yesterday", "last week" (share, map, voice, Health Connect) lost or gained activities near midnight in the days around the change. Now dayStart / daysAgo / onDay in 01-core.js; use these, never `* 864e5`, for days. The Java side already used the calendar.
- Test: tests/e2e_health.py sets the clock to ten moments around both changes (Europe/Rome). It failed before the fix.
- Speed: activities of a day are found by time and not by making a text for each one; one number formatter for each language; the numbers asked every five seconds are worked out only when they are on the screen. Two years with 1,400 activities, processor slowed 6 times, median of three runs: Home 225 -> 124 ms, History 138 -> 76 ms. Start of the app: no clear difference.
- Checked: with the same data and clock, Home, History, Health, Patterns, Ranks, Places and a day page are the same before and after (en, fa; Rome, Tehran). All node and e2e tests pass. No Android or server change, so no emulator run and no database tests.
- Open: start with a long history is still slow (about 1.7 s in the same test); not looked into yet. The number of days in a row can change once by one after the update, late in the evening, because it is right now.
