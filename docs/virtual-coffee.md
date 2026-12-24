# Virtual coffee (قهوهٔ مجازی): definitions
Status: PROPOSED 2026-12-24, nothing is built. His words: no support yet to win cafes around Polito; for now only the definitions; instead of points call it "virtual coffee"; the app gives a QR; later we build another app that scans it and one coffee goes off; telling bars "give somebody a coffee from me" is a story of its own (later).

## Words
| Word | Meaning |
|---|---|
| Virtual coffee | A cup in Breath that fills by moving. It is a thank-you inside the app. It is not money, cannot be sold, and no cafe has promised anything yet |
| Full cup | One coffee that can be used once |
| QR | A code for one use of one cup, valid for a few minutes |
| Bar app | A second, later app for the person behind the counter: scans, and one cup goes off |

## Rules (defaults to be confirmed)
1. 200 points = 1 coffee: about 20 km on foot or 50 km by bike (kind_points: walk 10, bike 4 a km). At most one full cup a day.
2. Only measured activities count, and only the server counts them. Missions, breathing, sharing and estimated walks keep growing the sapling but fill no cup: the phone alone could be tricked.
3. Counting starts on the day of the release. An activity deleted later takes its part back, never below zero.
4. The sapling, its level and the rankings stay as they are. On the screens where "points" is a reward, the cup is shown instead.
5. A cup does not expire while no cafe takes part.

## QR
- Shows only a random one-time code (no name, no e-mail, no account number). Made by the server, valid 5 minutes, a new one each time.
- Using it is one step on the server: code valid and unused -> cup minus one -> both sides see it. A photo of the QR or a second scan does nothing.
- Needs internet. Until the bar app exists the page says plainly: "No cafe takes part yet. This is how it will work."

## Server (sketch)
`coffee_moves` (user, +1 / -1, why, when; only functions write), `coffee_codes` (hash of the code, user, until, used_at, used_by), `bars` + `bar_people`; functions `coffee_mine()`, `coffee_code()`, `coffee_use(code)` (only bar people). The old `offers` / `redeem_offer` stay unused.

## Texts that promise too much today
imp4P, g6P, rewardsSoon, info_rewards and the site speak of real discounts, free coffee and insurance money. While there is no partner they must say what is true: a virtual coffee, and that we look for cafes.

## Order
1. In Breath: the cup, how it fills, the page with the QR (marked as a preview), guide, i, site, five languages, tests.
2. The bar app: one screen, scan, "1 coffee used", list of today. First tested between his two phones.
3. Gift: send a full cup to a friend in the chat. Moves a cup between two people; no bar has to know.
4. A real cafe, when there is support. Who pays for the coffee, tax and Italian rules for prizes have to be asked from an expert first.
