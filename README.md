# Breath (نفس) v3 — Android demo

A bilingual (English / فارسی) campus activity app demo: log walks, runs and rides,
see CO₂ saved (Earth Score), campus leaderboards, a campus challenge, a 1-minute
breathing break and privacy settings. All data is sample data.

## Get the APK without installing anything (GitHub builds it)

1. Create a new **private** repository on github.com (e.g. `breath-app`).
2. Upload everything in this folder: on the repository page choose
   **Add file → Upload files**, drag in all the files and folders
   (including the hidden `.github` folder), then **Commit changes**.
   - Tip: GitHub's web uploader skips hidden folders on some systems. If the
     build doesn't start, create the file `.github/workflows/build-apk.yml`
     by hand (**Add file → Create new file**) and paste its contents.
3. Open the **Actions** tab. The "Build Breath APK" run starts by itself
   (or click **Run workflow**). It takes about 5–8 minutes.
4. When it's green, open the run and download **Breath-APK** at the bottom.
   It's a zip with `app-debug.apk` inside.
5. Send the APK to your phone (Google Drive, email, USB), open it, and allow
   "Install unknown apps" for the app you opened it from when Android asks.

## Build it on your own computer instead

Needs Node 20+, Java 21 and Android Studio (Android SDK 35).

```
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
```
The APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`.
Or open the `android` folder in Android Studio and press Run with your phone
plugged in (USB debugging on).

## Changing the app

The whole app is `www/index.html` (texts for both languages are in the `T`
object at the top of the script). Edit it, then run `npx cap sync android`
(or just push to GitHub and the APK is rebuilt).

## Notes
- This is a **debug** APK for testing on your own phone, not for the Play Store.
  A store release needs a signing key and `./gradlew bundleRelease`.
- Tracking is simulated (no real GPS yet). Real GPS, step counting and a backend
  are the next build step.
- CO₂ saved assumes about 0.17 kg per km for an average car.
