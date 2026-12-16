// Breath settings.
// To turn on the free cloud (real leaderboards + support circle), create a free
// Supabase project, run supabase/schema.sql in its SQL editor, then paste the two
// values from Project Settings -> API below. Leave them empty to stay offline.
window.BREATH_CONFIG = {
  version: '1.0.6',
  supabaseUrl: '',      // e.g. 'https://abcdefgh.supabase.co'
  supabaseAnonKey: ''   // the "anon public" key (safe to ship: data is protected by row-level security)
};
