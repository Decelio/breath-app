# Changelog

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
