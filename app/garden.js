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
  // 1.0.47: how is today, beside what is usual for this person? days[0] = today, then back in time: { m: active minutes }. Only his own days are compared, never other people.
  // usual = the middle one of his active days. A day that is not over is judged by the hour: at noon nobody has done his day yet.
  const LOOKS = ['off', 'wait', 'new', 'up', 'same', 'early', 'calm', 'still', 'back'];
  function look(days, hour) {
    // miss = a day nothing arrived from. off = a day that is not shown to this Guardian: it is neither quiet nor active, it is simply left out
    const L = (days || []).map((d) => Math.max(0, n(d.m) || 0)), past = L.slice(1).filter((x, i) => !days[i + 1].off && !days[i + 1].miss), act = past.filter((x) => x >= 5).sort((a, b) => a - b), t = L[0] || 0;
    if (days && days[0] && days[0].off) return { s: 'off', usual: null, now: 0, run: 0, week: null };
    if (days && days[0] && days[0].miss) return { s: 'wait', usual: null, now: 0, run: 0, week: null };   // nothing has arrived yet: that says nothing about the person (1.0.58)
    if (act.length < 4) return { s: 'new', usual: null, now: t, run: 0, week: null };
    const h = act.length >> 1, usual = act.length % 2 ? act[h] : (act[h - 1] + act[h]) / 2, low = usual * 0.35; let run = 0; while (run < past.length && past[run] < low) run++;
    const f = Math.min(1, Math.max(0, (hour - 7) / 14)), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, first = past.reduce((x, v, i) => (v > 0 ? i : x), 0), w = first >= 12 ? [avg(past.slice(0, 7)), avg(past.slice(7, 14))] : null;
    const s = run >= 2 ? (t >= low ? 'back' : 'still') : t >= usual * 1.25 ? 'up' : t >= usual * 0.75 ? 'same' : hour < 16 || t >= usual * f * 0.75 ? 'early' : 'calm';
    return { s, usual, now: t, run, week: !w ? null : w[0] > w[1] * 1.2 + 3 ? 'up' : w[0] < w[1] * 0.8 - 3 ? 'less' : 'same' };
  }
  root.Garden = { rows, mood, MOODS, look, LOOKS };
  if (typeof module !== 'undefined') module.exports = root.Garden;
})(typeof window !== 'undefined' ? window : globalThis);
