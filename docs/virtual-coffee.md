# Virtual coffee (قهوهٔ مجازی): definitions
Status: agreed 2026-12-24 and built in 1.0.34 (order, step 1). His words: no support yet to win cafes around Polito; for now only the definitions; instead of points call it "virtual coffee"; the app gives a QR; later we build another app that scans it and one coffee goes off; telling bars "give somebody a coffee from me" is a story of its own (later).

## Words
| Word | Meaning |
|---|---|
| Virtual coffee | A cup in Breath that fills by moving. It is a thank-you inside the app. It is not money, cannot be sold, and no cafe has promised anything yet |
| Full cup | One coffee that can be used once |
| QR | A code for one use of one cup, valid for a few minutes |
| Bar app | A second, later app for the person behind the counter: scans, and one cup goes off |

## Rules (defaults to be confirmed)
1. 50 points = 1 coffee: 5 km on foot (his decision, 2026-12-24: 20 km is out of reach). By bike that is 12.5 km with today's kind_points (walk 10, bike 4 a km); agreed with the outline of 1.0.34. No daily limit (his decision, 2026-12-24): 10 km = 2 coffees, 15 km = 3, and so on; what is left over (2 km of 7) stays in the next cup.
1b. Gifts (agreed 2026-12-24, 18:19):
   - Welcome: 1 coffee, once per account, after an e-mail is saved.
   - Invitation: 3 coffees for the person whose code was used, once per new person, when the new person has walked 5 km in one day OR 15 km in the first 7 days (his rule: not the install counts, but that somebody moves and sees that the way leads somewhere). After the first week only "5 km in one day" is left; it has no end date (default, not discussed). Only measured walks.
   - Cycling counts at the same rate (12.5 km in a day / 37.5 km in the week), agreed with the outline of 1.0.34. A new person = a profile younger than 7 days; two new people cannot invite each other.
   - Privacy: a plain friend never sees activities, so the inviter sees the kilometres of the new person only as their Guardian; otherwise just "not yet" / "done".
2. Only measured activities count, and only the server counts them. Missions, breathing, sharing and estimated walks keep growing the sapling but fill no cup: the phone alone could be tricked.
3. Counting starts on the day of the release. An activity deleted later takes its part back, never below zero.
4. The sapling, its level and the rankings stay as they are. On the screens where "points" is a reward, the cup is shown instead.
5. Cups are kept: they add up from day to day and stay until they are used (his wish, 2026-12-26). The page shows what each day added (cofDays, counted on the phone like coffee_points on the server).

6. CHANGED in 1.0.62 (his yes of 2027-01-01, 22:16): from 4 January 2027 a cup is filled within one day: 5 km on foot = 1, 10 km = 2 (by bike 12.5 km each), no daily limit. What does not fill a cup ends with the day; coffees of different days add up. Everything before that day is counted the old way, so nobody loses a cup; only the unfinished rest ends. Kilometres of recorded activities, not steps: the server cannot check steps. Day = Europe/Rome. Server coffee_day_start(), coffee_walked(); phone COF_DAY. This replaces the last half of rule 1 ("what is left over stays").

## QR
- Shows only a random one-time code (no name, no e-mail, no account number). Made by the server, valid 5 minutes, a new one each time.
- Using it is one step on the server: code valid and unused -> cup minus one -> both sides see it. A photo of the QR or a second scan does nothing.
- Needs internet. Until the bar app exists the page says plainly: "No cafe takes part yet. This is how it will work."

## Server (1.0.34)
`coffee_moves` (+1 welcome, +3 invite, -n used), `coffee_invites` (new_user, inviter, started_at, done_at), `coffee_codes` (hash, until); `coffee_mine()`, `coffee_code()`, trigger `coffee_check` on activities, `coffee_start()` = 2026-12-24. Cups from kilometres are worked out, not stored. For the bar app later: `bars`, `bar_people`, `coffee_use(code)`; before a real cafe the server has to trust the kilometres (today they come from the phone, only speed and overlap are checked). The old `offers` / `redeem_offer` stay unused.

## Order
1. In Breath: the cup, how it fills, the page with the QR (marked as a preview), guide, i, site, five languages, tests.
2. The bar app: one screen, scan, "1 coffee used", list of today. First tested between his two phones.
3. Gift: send a full cup to a friend in the chat. Moves a cup between two people; no bar has to know.
4. A real cafe, when there is support. Who pays for the coffee, tax and Italian rules for prizes have to be asked from an expert first.
