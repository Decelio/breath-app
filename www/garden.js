/* The garden over time, for a Guardian (1.0.33). Pure: what the two spans say about each other and which kind word fits.
   Input = guard_garden() of the server: { ok, full, week: { now, before }, month: { now, before }, gap, today }; a span = { days, full, active, quiet, km, run, goal, hit }.
   A quieter week is never called a failure: the reason may be illness, a trip or work, and nobody here knows it. */
(function (root) {
  'use strict';
  const MOODS = ['start', 'back', 'quiet', 'goal', 'up', 'near', 'steady', 'small', 'less'];
  const n = (x) => (x == null || isNaN(+x) ? null : +x);
  // rows to compare; `before` is null while the earlier span is not complete (a new person has nothing to be compared with)
  function rows(j, span) {
    const s = (j || {})[span] || {}, a = s.now || {}, b = s.before && s.before.full ? s.before : null, L = ['active', 'quiet', 'run', 'km'].concat(a.goal != null ? ['goal'] : []);
    return L.map((k) => { const now = n(a[k]) || 0, was = b && b[k] != null ? n(b[k]) : null; return { k, now, was, d: was == null ? null : Math.round((now - was) * 10) / 10 }; });
  }
  function mood(j) {
    const w = (j || {}).week || {}, m = (j || {}).month || {}, a = w.now || {}, b = w.before && w.before.full ? w.before : null, act = n(a.active) || 0, km = n(a.km) || 0, gap = n((j || {}).gap);
    if (!act && !(n((m.now || {}).active) || 0) && !(j || {}).today) return 'start';
    if ((j || {}).today && gap != null && gap >= 3) return 'back';
    if (!act || (gap != null && gap >= 4)) return 'quiet';
    if (a.goal != null && (n(a.goal) >= 90 || n(a.hit) >= 5)) return 'goal';
    if (b) { const da = act - (n(b.active) || 0), k0 = n(b.km) || 0;
      if (da >= 2 || (da >= 0 && km > k0 * 1.25 + 1)) return 'up';
      if (da <= -2 || (da <= 0 && km < k0 * 0.65 - 1)) return 'less'; }
    if (a.goal != null && n(a.goal) >= 70) return 'near';
    return act >= 4 ? 'steady' : 'small';
  }
  root.Garden = { rows, mood, MOODS };
  if (typeof module !== 'undefined') module.exports = root.Garden;
})(typeof window !== 'undefined' ? window : globalThis);
