// The start of the week (1.0.48): the week that has just ended beside this person's own usual week. No DOM; tests/week.test.js.
// weeks[0] = last week, weeks[1] = the one before ... { min: active minutes, steps: average of the counted days or null, days: active days, long: longest way in minutes, rest: days of rest, full: was Breath there from the first day of that week? }
// Nobody is compared before there are three full weeks, and never with a week of rest or illness.
(function () {
  const avg = (L) => L.reduce((s, x) => s + x, 0) / L.length, clamp = (a, x, b) => Math.max(a, Math.min(b, x));
  function review(weeks) {
    const now = weeks[0]; if (!now || !now.full) return { state: 'new', better: [] };
    if (now.rest >= 4) return { state: 'rest', better: [] };
    const old = weeks.slice(1, 5).filter((w) => w.full && w.rest < 4); if (old.length < 2) return { state: 'new', better: [] };
    const of = (k) => { const L = old.map((w) => w[k]).filter((x) => x != null); return L.length < 2 || now[k] == null ? null : { a: now[k], b: avg(L) }; };
    const V = { min: of('min'), steps: of('steps'), days: of('days'), long: of('long') };
    // minutes when ways are recorded, otherwise the steps of the phone
    const main = V.min && V.min.a >= 10 && V.min.b >= 10 ? 'min' : V.steps ? 'steps' : V.min && V.min.a >= 10 ? 'min' : null; if (!main) return { state: V.min && V.min.b >= 10 ? 'none' : 'new', better: [] };
    const up = { min: (x) => x.a - x.b >= Math.max(5, x.b * 0.1), steps: (x) => x.a - x.b >= Math.max(300, x.b * 0.05), days: (x) => x.a - Math.round(x.b) >= 1 && x.a - x.b >= 0.7, long: (x) => x.a - x.b >= Math.max(3, x.b * 0.1) };
    const m = V[main], less = main === 'min' ? m.b - m.a >= Math.max(5, m.b * 0.1) : m.b - m.a >= Math.max(300, m.b * 0.05), state = up[main](m) ? 'up' : less ? 'calm' : 'same';
    const better = ['steps', 'min', 'days', 'long'].filter((k) => k !== main && V[k] && up[k](V[k])).slice(0, 2).map((k) => ({ k, a: V[k].a, b: V[k].b }));
    // a little more: about a tenth of the usual week, 5 to 20 minutes; after a calm week ten at most
    const more = clamp(5, Math.round((main === 'min' ? m.b : 75) * 0.1 / 5) * 5, state === 'calm' ? 10 : 20);
    return { state, main, a: m.a, b: m.b, better, more };
  }
  /** a different line every week, from another group than the week before; ok(i) says which lines fit this person */
  function line(week, n, ok) { for (let i = 0; i < n; i++) { const k = (((week * 17 + i) % n) + n) % n; if (!ok || ok(k)) return k; } return 0; }
  window.WeekStart = { review, line };
})();
