# Night log
What the nightly runs changed, measured and left open. Newest first, the last 10 nights.

## 2026-12-25 (branch work/1.0.38)
Theme: counting days, right and fast.
- Defect: daysAgo() was "n times 24 hours". After a change of the clocks the days in a row were one too many from 23:00 to 24:00 (all winter) or one too few from 0:00 to 1:00 (all summer). The ranges "week", "yesterday", "last week" (share, map, voice, Health Connect) lost or gained activities near midnight in the days around the change. Now dayStart / daysAgo / onDay in 01-core.js; use these, never `* 864e5`, for days. The Java side already used the calendar.
- Test: tests/e2e_health.py sets the clock to ten moments around both changes (Europe/Rome). It failed before the fix.
- Speed: activities of a day are found by time and not by making a text for each one; one number formatter for each language; the numbers asked every five seconds are worked out only when they are on the screen. Two years with 1,400 activities, processor slowed 6 times, median of three runs: Home 225 -> 124 ms, History 138 -> 76 ms. Start of the app: no clear difference.
- Checked: with the same data and clock, Home, History, Health, Patterns, Ranks, Places and a day page are the same before and after (en, fa; Rome, Tehran). All node and e2e tests pass. No Android or server change, so no emulator run and no database tests.
- Open: start with a long history is still slow (about 1.7 s in the same test); not looked into yet. The number of days in a row can change once by one after the update, late in the evening, because it is right now.
