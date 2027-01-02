# Breath on Google Play: where we are and what comes next
Texts of the listing, data safety and location: store/listing.md. Nothing private (address, phone) in this file.

## Account (2026-12-29)
Personal account, verified; "Create app" is open. Public release is not possible at once: a personal account first needs a closed test, 12 people opted in for 14 days in a row, then an application (usually answered within 7 days). Trader status: he decides (deadline 1 February 2027). Version for the closed test: 1.0.57, `Breath-1.0.57-GooglePlay.aab` in the release (the draft with 59 was never sent).
Risk: Google wants organisation accounts for "health apps, such as medical apps and human subjects research apps"; activity and fitness is not named, not excluded either. Category in the health declaration: Activity and fitness, nothing medical.

## Order (2026-12-29)
Internal testing first (a few people, no 14 days, does not count for the rule), then the closed test with 12 or more. Nothing here is public. The own key has to be set before the first person installs from Play: Google allows a change until the first open or production release, but whoever installed with another key would have to delete the app and lose data.

## First upload
1. Create app: Breath, app, default language English.
2. **App signing, before the first bundle**: choose to use our own key (export and upload the private key of Breath with the tool Google offers there). With a key made by Google, nobody who has the APK could update. CI proves with Breath-play.apk that a bundle signed with our key installs over the last APK (Android 14). A phone with Android 8 that has an APK cannot take over (old signature).
   The tool needs Java and the key file on his computer. Without Java: he sends the PUBLIC encryption key that Play Console shows (never the keystore or its password), and a CI job runs the tool with the secrets it already has; the result is encrypted for Google.
3. Upload `Breath-<version>-GooglePlay.aab` from the release to internal testing, then closed testing.
4. Closed test: 12 people opted in for 14 days in a row (personal account).

## App content (answers for 1.0.55)
| Form | Answer |
|---|---|
| Privacy policy | https://decelio.com/privacy.html |
| Account deletion | https://decelio.com/delete.html |
| Terms of use | https://decelio.com/terms.html |
| Child safety standards (only if the category were Social; ready all the same) | https://decelio.com/terms.html#children , contact contact@decelio.com |
| App access | SOME functions are restricted (corrected 2027-01-02: the robot found the sign-in sheet in version 67 and asked for details; the old answer "no login needed" was wrong). A demo account of an adult, used for nothing else; its password only in the Play Console, never here |
| Category | Health & Fitness (not Social: other rules) |
| Health apps | Activity and fitness; Health Connect: READ_STEPS only |
| Background location | text in store/listing.md, a 30 s film from his phone; the disclosure comes before the Android question |
| Contacts (READ_CONTACTS) | friend matching on the server; the picker is not enough because friends are found among all numbers; only after a tap and a page that explains it, numbers leave the phone only as SHA-256 codes, nothing is kept |
| Foreground service, location | recording a walk or ride with a notification |
| Target age | 13-15, 16-17, 18 and over. Never under 13: there nothing is online |
| Content rating | people write to each other, share pictures and voice messages; not everybody can see the place of others; reports, blocking and moderation exist |
| Ads, data safety | store/listing.md |

## Must be solved before the public release
- An own timetable server (MOTIS) or a paid one, if trams and buses are to come back in the version from Google Play.
- Routing (FOSSGIS) and place search (Photon): shared free servers, not for many people.
- Name and address of the provider in privacy.html and terms.html; a look by a lawyer.
- When the page of the store is public, put its link into getUrl() (01-core.js).

## How often (checked 2026-12-29)
- No hard number found for releases a day. Google's API guide asks for at most one alpha/beta update a day and fewer in production. Closed test and production go through review (hours to 7 days); internal testing is there within minutes.
- Proposal, waits for his yes: internal testing = every build (he and a few people); closed test = at most one a day, better two a week; production = one a week or every two weeks.
- Update notice = Google Play In-App Updates (flexible; immediate only for a serious fault). Nothing of it is in the app yet (1.0.53). An app from Play must never update itself from the APK of GitHub.
