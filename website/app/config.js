// Breath settings.
// To turn on the free cloud (real leaderboards + support circle), create a free
// Supabase project, run supabase/schema.sql in its SQL editor, then paste the two
// values from Project Settings -> API below. Leave them empty to stay offline.
window.BREATH_CONFIG = {
  webApp: true,
  version: '1.0.34',
  guide: '1.0.34',    // the guide in the app (gNew, GUIDE) was brought up to date for this version; the static test wants it equal to version
  schema: '1.0.34',   // the server version this app needs (supabase/schema.sql); unchanged when an app update needs nothing new on the server
  supabaseUrl: 'https://kcvobqnjzsuxlgthzsxq.supabase.co',
  supabaseAnonKey: 'sb_publishable_US9aXEF4Lyx5RhIhZAzfMw_Ul-ZhIDC',  // the publishable ("anon public") key (safe to ship: data is protected by row-level security)
  // Where people get the app (change to the Google Play link after launch) and the page invite links open.
  downloadUrl: 'https://github.com/Decelio/breath-app/releases/latest/download/Breath.apk',
  joinUrl: 'https://decelio.com/join.html',
  // Finding ways and places (planner.js). Shared, free servers: fine for tests and a small number of people, one question a second, no commercial use.
  // Before many people come: an own OSRM server or openrouteservice, then only change these two lines.
  routing: 'https://routing.openstreetmap.de',
  places: 'https://photon.komoot.io',
  // Timetables of trams, buses, metro and trains. Transitous: only while Breath is open source, free and small; later an own MOTIS server.
  transit: 'https://api.transitous.org'
};
