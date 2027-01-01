// What moving does for the body, in numbers (1.0.37). Pure functions, no DOM; tests/health.test.js.
// Effort values (MET) come from the 2024 Compendium of Physical Activities. Energy = what the way cost ON TOP of sitting still: (MET - 1) x kg x hours.
// Minutes that count: the World Health Organization counts brisk movement once and hard movement twice; its advice for adults is 150 a week.
(function () {
  const TAB = { walk: [[2, 2], [3.4, 2.8], [4, 3], [5, 3.8], [6, 4.8], [6.8, 5.5], [7.5, 7]], run: [[6, 6.5], [8, 8.5], [9.7, 9.3], [11.3, 11], [12.9, 12], [16, 14.8]], bike: [[8, 3.5], [14, 4], [17.5, 6.8], [21, 8], [24, 10], [30, 12]], mtb: [[6, 6], [14, 8.5], [22, 11]], hike: [[2, 4], [4, 5.3], [6, 6]], wheel: [[2, 2.5], [5, 3.8], [9, 6]] };
  function met(kind, kmh) { const L = TAB[kind] || TAB.walk; if (!(kmh > 0)) return L[0][1]; if (kmh <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (kmh <= L[i][0]) { const [a, m] = L[i - 1], [b, n] = L[i]; return m + (n - m) * (kmh - a) / (b - a); } return L[L.length - 1][1]; }
  // Hours really spent moving (1.0.61). A way slower than anybody walks had stops in it, or Android never told its end: on 22 December 1.9 km "lasted" 243 minutes, and a Guardian read 282 active minutes.
  // Above the first speed the time of the way itself counts; below it no more than the distance can have taken. One rule for my own pages and for what a Guardian sees.
  const PACE = { walk: [3, 4], hike: [2, 3], run: [6, 7.5], bike: [9, 12], mtb: [6, 8], wheel: [2.5, 3.5] };
  const hours = (a) => { const h = Math.max(0, a.secs || 0) / 3600, km = +a.km || 0, [lo, usual] = PACE[a.kind] || PACE.walk; if (!h || !(km > 0)) return 0; const v = km / h; return v >= lo ? h : Math.max(km / usual, km * v / (lo * lo)); };
  const active = (a) => hours(a) * 3600, effort = (a) => { const h = hours(a); return h > 0 ? met(a.kind, a.km / h) : 0; };
  const kcal = (a, kg) => Math.max(0, effort(a) - 1) * kg * hours(a);
  // steps outside a recorded way: 1,000 steps = 0.75 km at a calm 4.8 km an hour
  const stepKcal = (n, kg) => Math.max(0, n) * 0.00075 / 4.8 * (met('walk', 4.8) - 1) * kg;
  const minutes = (a) => { const e = a.secs > 0 ? met(a.kind, a.km / (a.secs / 3600)) : 0, m = hours(a) * 60; return e >= 6 ? m * 2 : e >= 3 ? m : 0; };
  // weeks = minutes of the full weeks, oldest first: the last four against the four before
  function trend(weeks) { const L = weeks.slice(-8), first = L.findIndex((x) => x > 0); if (first < 0 || L.length - first < 4) return { way: 'new' }; const now = L.slice(-4), old = L.slice(Math.max(0, first), -4), av = (q) => q.reduce((s, x) => s + x, 0) / q.length; if (old.length < 2) return { way: 'new', now: av(now) };
    const a = av(now), b = av(old); return { way: a > b * 1.1 + 3 ? 'up' : a < b * 0.9 - 3 ? 'down' : 'same', now: a, old: b }; }
  // How well the habit has settled (1.0.39). weeks = the last four spans of seven days, oldest first, { on: good days, rest: days of rest }; age = days since the first entry.
  // A good week = 4 good days; days of rest lower the bar, they never count against anybody.
  const goodWeek = (w) => { const free = 7 - Math.min(7, w.rest || 0); return free === 0 ? null : w.on >= Math.max(1, Math.round(free * 4 / 7)); };
  function routine(weeks, age) { const L = weeks.slice(-4).map(goodWeek).filter((x) => x != null), n = L.filter(Boolean).length; if (age < 14 || L.length < 2) return { state: 'new', n, of: L.length };
    const last = L.slice(-2); return { state: n >= L.length - 1 && last[last.length - 1] ? 'set' : last.some(Boolean) ? 'grow' : n ? 'calm' : 'start', n, of: L.length }; }
  // the step ladder of the large study (Lancet Public Health 2025): 2,000 steps is the start, around 7,000 most of the gain is reached
  const place = (steps) => Math.max(0, Math.min(1, (steps - 2000) / 5000));
  window.Fit = { met, active, kcal, stepKcal, minutes, trend, routine, place, WEEK: 150 };
})();
