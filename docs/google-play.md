# Breath on Google Play: where we are and what comes next
Texts of the listing, data safety and location: store/listing.md. Nothing private (address, phone) in this file.

## Account (2026-12-29)
Personal account, verified; "Create app" is open. Public release is not possible at once: a personal account first needs a closed test, 12 people opted in for 14 days in a row, then an application (usually answered within 7 days). Trader status: he decides (deadline 1 February 2027).
Risk: Google wants organisation accounts for "health apps, such as medical apps and human subjects research apps"; activity and fitness is not named, not excluded either. Category in the health declaration: Activity and fitness, nothing medical.

## First upload
1. Create app: Breath, app, default language English.
2. **App signing, before the first bundle**: choose to use our own key (export and upload the private key of Breath with the tool Google offers there). With a key made by Google, nobody who has the APK could update. CI proves with Breath-play.apk that a bundle signed with our key installs over the last APK (Android 14). A phone with Android 8 that has an APK cannot take over (old signature).
3. Upload the .aab from the CI artifact "Breath-APK" to internal testing, then closed testing.
4. Closed test: 12 people opted in for 14 days in a row (personal account).

## App content
| Form | Answer |
|---|---|
| Privacy policy | https://decelio.com/privacy.html |
| Account deletion | https://decelio.com/delete.html (published 2026-12-28) |
| Health apps | Activity and fitness; Health Connect: READ_STEPS only |
| Background location | text in store/listing.md, a 30 s film from his phone |
| Contacts | finding friends, only after a tap |
| Foreground service, location | recording a walk or ride with a notification |
| Target age | never "designed for children"; teenagers use it, so say so |
| Content rating | people write to each other, share pictures, reports and moderation exist |

## Must be solved before the public release
- Timetables: Transitous is only for open-source, non-commercial apps. Breath is neither (decision of 2026-12-28). Own MOTIS server or a paid service; until then the lines of trams and buses are only for our own small test.
- Routing (FOSSGIS) and place search (Photon): shared free servers, not for many people.
- Invitations still give the APK of GitHub (config.js downloadUrl). In the version for Google Play they should lead to the page of the store. Needs his yes.
- Name and address in privacy.html, terms of use (draft: docs/terms-draft.md).

## How often (checked 2026-12-29)
- No hard number found for releases a day. Google's API guide asks for at most one alpha/beta update a day and fewer in production. Closed test and production go through review (hours to 7 days); internal testing is there within minutes.
- Proposal, waits for his yes: internal testing = every build (he and a few people); closed test = at most one a day, better two a week; production = one a week or every two weeks.
- Update notice = Google Play In-App Updates (flexible; immediate only for a serious fault). Nothing of it is in the app yet (1.0.53). An app from Play must never update itself from the APK of GitHub.

## Proposed goal of 1.0.54 (waits for his yes)
Ready for the closed test: in-app update notice, links to the store in the Play version (downloadUrl), a timetable source that may be used or trams and buses switched off in the Play version.
Store pictures en/fa were taken new on 2026-12-29; Social (3) shows an empty page and CO2 is 0.0: make better demo data before the closed test.
