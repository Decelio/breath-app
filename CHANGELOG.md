# Changelog

## 1.0.2 — 2026-12-15
**Tracking that works in your pocket**
- Background GPS service: tracking continues with the screen locked ("Breath is tracking" notification).
- Kalman-filtered GPS positions with noise-aware distance (tested on simulated noisy tracks: about 1.5% distance error vs. up to +270% for raw GPS).
- Steps during each activity from the phone's step sensor; distance falls back to steps when GPS is weak.
- Average and current pace (walk/run/hike) or speed (bike/mountain bike/wheelchair); elevation gain.
- Steps shown first as "your help to Earth", with CO₂ saved.

**More activities & maps**
- New types: hike, mountain bike, wheelchair (plus walk, run, bike), each with its own anti-cheat speed limit and points.
- Insights → Map: all your routes on one map, colored and filterable by type. Tap any activity for its own map and details.

**Look & motivation**
- Vivid redesign: gradient headers per section, stronger colors, mascot only in playful mode.
- New professional "breath waves" app icon.
- Impact & rewards story after onboarding and from Home: CO₂ saved, kindness to yourself and others, Bronze/Silver/Gold tiers for future partner offers.
- Together works without a server: send your weekly update to your Guardian, ask for cheers, offer support, join the monthly challenge.

**Fixes**
- Headers no longer squeezed; impact pages advance correctly; all Together buttons respond.

## 1.0.1 — 2026-12-15
**New look**
- Happy colors for each part of the app: green (Home), purple (Insights), pink (Together), sunny yellow (Me), sky blue (breathing).
- Rounded everything: Nunito rounded font, pill buttons, soft cards.
- Nafi, an original mascot who changes mood and grows a sprout, leaves and a flower as you level up.
- Happy-face Earth app icon and splash screen.
- Themes: Happy, Calm, Dark. Playful mode (on by default for under-18s) with bigger Nafi and more celebrations.

**First-run questions (all optional)**
- Name, how you describe yourself, age group, daily step goal, what matters most, whether you want to support others, whether you want a supporter, permissions.
- Extra protection for under-18s: hidden from public boards (enforced on the server too), initial-only names, guidance to choose a parent as Guardian.

**Real monitoring**
- Real GPS tracking on a map (OpenStreetMap / CARTO), route colored by speed, auto-follow, pace and CO₂.
- Anti-cheat: segments too fast for walking/running/cycling are not counted (also checked on the server).
- Battery saver mode (less frequent GPS).
- Real all-day step counting with the phone's step sensor (native plugin).
- Daily move reminder and optional water reminders; haptic feedback.

**Motivation**
- Earth Score from distance, CO₂ saved, active days and community (per the concept spec).
- Green Points, 6 levels (Seed → Forest hero), streaks, 3 daily missions, 11 badges, confetti.
- Insights: 12-week activity heatmap, time-of-day histogram, transport mix, weekly chart.

**Together**
- Support circle with invite codes: Guardians see your weekly km and last active day only after you consent, and can send preset cheers.
- Monthly 50 km challenge, invite friends.

**City**
- Report a problem with photo, category, note and location; status steps Received → Sent to the city → Being fixed → Fixed.

**Data & privacy**
- Offline-first: everything works without a server. Optional free Supabase backend (`supabase/schema.sql`) with row-level security on every table.
- Share cards with the Breath watermark (ghost mode hides route start and end).
- Export and delete all data (GDPR).

## 1.0.0 — 2026-12-15
- First Android test build: bilingual (EN/FA) prototype with simulated tracking, Earth Score, leaderboard, campus challenge, breathing break and privacy settings.
