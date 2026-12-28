# Breath on Google Play: where we are and what comes next
Texts of the listing, data safety and location: store/listing.md. Nothing private (address, phone) in this file.

## Account (2026-12-28)
Personal account opened. Google checks his identity (some days), then the phone number; the Android phone is confirmed in the app "Google Play Console". "Create app" is closed until all three are done. Trader status: he decides (deadline 1 February 2027).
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
| Account deletion | https://decelio.com/delete.html (must be published first) |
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
