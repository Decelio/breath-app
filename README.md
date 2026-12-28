# Breath (نفس)

Move more, breathe cleaner — together. Breath is a bilingual (English / فارسی) Android app that
turns walking, running and cycling into a measurable benefit for you and the planet.
Part of the Decelio ecosystem (decelio.com).

Copyright © 2026 Decelio. All rights reserved. The code can be read here, but it is not open source: no licence to copy, change or redistribute it is given.
Third-party parts keep their own licences.

Changes: see [CHANGELOG.md](CHANGELOG.md).

## What's inside
- `www/` — the whole app (plain HTML/CSS/JS, no build step)
  - `app.js` logic, `i18n.js` texts (EN + FA), `mascot.js` Tiny Tree, the mascot, `cloud.js` server sync, `config.js` server settings
- `android/` — the Android shell (Capacitor 7) incl. a native step-counter plugin
- `supabase/schema.sql` — the free backend: tables, security rules, functions
- `.github/workflows/build-apk.yml` — GitHub builds the APK on every push (see the Actions tab)

## Install on a phone
Download the APK from the latest GitHub Actions run (artifact **Breath-APK**) or from Releases,
open it on the phone and allow "Install unknown apps". Requires Android 6+.

## Turn on the free cloud (real leaderboards, support circle, reports)
1. Create a free project at https://supabase.com.
2. SQL Editor → New query → paste `supabase/schema.sql` **from the newest `release/…` branch** (not `main`, which is old), e.g. https://raw.githubusercontent.com/Decelio/breath-app/release/1.0.11/supabase/schema.sql → Run. It is safe to run again after every update; Together → People shows "The Breath server needs an update" when it is behind the app.
3. Authentication → Sign In / Providers → turn on **Allow anonymous sign-ins**.
4. Project Settings → API: copy the **Project URL** and **anon public** key into `www/config.js`.
5. Push to GitHub (or run the build) — the new APK is connected.

City staff can update report status in Supabase → Table Editor → `reports` → `status`
(`received`, `forwarded`, `progress`, `solved`). Photos are in Storage → `report-photos`.

## Build locally
Needs Node 20+, Java 21 and the Android SDK 35.
```
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
```
APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Known limits (1.0.1)
- GPS tracking needs the app open (screen can dim). Background tracking needs a foreground service — planned.
- Steps are counted from the first time you turn the sensor on each day.
- This is a debug build for testing, not a Play Store release (needs a signing key).
