// How much longer may the way be? (1.0.33) Nobody has the same way every day, so this looks at minutes, not at routes:
// the last eight weeks of your own walking (or riding) say what is easy for you and where it is going. No DOM; tested by tests/trend.test.js with made-up people.
// days[0] = yesterday, days[1] = the day before ... { m: minutes in all, x: the longest one at a stretch }. picks = the last choices in the planner, newest first (1 = the longer way, 0 = the usual one).
// -> { want, max: minutes more on foot, foot: a way of up to so many minutes may be offered completely on foot, dir: 'new'|'back'|'up'|'steady'|'down', typ }
(function () {
  const MIN = 4, TOP = 20, clamp = (a, x, b) => Math.max(a, Math.min(b, x));
  const med = (L) => { if (!L.length) return 0; const s = L.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  function of(days, picks) {
    const D = (days || []).slice(0, 56).map((d) => ({ m: Math.max(0, +(d && d.m) || 0), x: Math.max(0, +(d && d.x) || 0) })), start = { want: 5, max: 10, foot: 25 };
    const act = D.map((d, i) => i).filter((i) => D[i].m >= 5), near = act.filter((i) => i < 28); let gap = 0; while (gap < D.length && D[gap].m < 5) gap++;
    const typ = Math.round(med(near.map((i) => Math.min(D[i].x || D[i].m, 180))));
    if (near.length < 6 || Math.max(...act, 0) < 13) return Object.assign(start, { dir: 'new', typ });
    // after an unusual break: gently, for the first days too. "Unusual" = five days or more, and longer than this person's normal pauses (some walk only at the week-end)
    const runs = [[0, gap]]; for (let i = 0; i + 1 < act.length; i++) runs.push([i + 1, act[i + 1] - act[i] - 1]);
    const back = runs.slice(0, 4).some(([k, g]) => { if (g < 5) return false; const o = runs.filter((r) => r[0] > k && r[1] > 0).map((r) => r[1]).sort((x, y) => x - y); return g >= Math.min(7, (o.length > 2 ? o[Math.floor(o.length * 0.8)] : 3) + 2); });
    if (back) return { want: MIN, max: 10, foot: Math.round(clamp(25, typ * 0.8, 60)), dir: 'back', typ };
    // the direction: the middle of all slopes between the weeks; one wild day counts at most double
    const cap = 2 * med(act.map((i) => D[i].m)), W = []; for (let w = 0; w < 8 && w * 7 + 6 < D.length; w++) { const L = D.slice(w * 7, w * 7 + 7); W.push(L.reduce((s, d) => s + Math.min(d.m, cap), 0)); }
    while (W.length && W[W.length - 1] === 0) W.pop(); const avg = W.reduce((s, x) => s + x, 0) / Math.max(1, W.length), S = []; for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) S.push((W[i] - W[j]) / (j - i));
    const slope = W.length >= 3 && avg ? med(S) / avg : 0, dir = slope >= 0.05 ? 'up' : slope <= -0.08 ? 'down' : 'steady';
    const P = (picks || []).slice(0, 10), yes = P.length >= 5 ? P.reduce((s, x) => s + (x ? 1 : 0), 0) / P.length : 0.5;
    const like = yes <= 0.2 ? 0.6 : yes >= 0.8 ? 1.2 : 1, k = dir === 'up' ? 1.15 : dir === 'down' ? 0.75 : 1;
    const want = Math.round(clamp(MIN, typ * 0.25 * like * k, TOP));
    return { want, max: Math.round(clamp(10, want * 1.5, 30)), foot: Math.round(clamp(25, typ * (dir === 'down' || yes <= 0.2 ? 1 : 1.2), 75)), dir, typ };
  }
  /** One day later. st = { d: day number, w: last answer, lv: minutes this person has got used to, y/n: the choices of this week }; pick = the last choice, if there was one.
   *  Every week in which the longer way was mostly taken: one minute more. That is how one stop becomes two, and one day the whole way. */
  function step(st, days, picks, day, pick) {
    const r = of(days, picks); st = Object.assign({ d: day, w: 0, lv: 0, y: 0, n: 0, wk: day }, st || {}); if (pick != null) st[pick ? 'y' : 'n']++;
    if (day - st.wk >= 7) { const k = st.y + st.n; if (r.dir === 'back') { if (!st.b) st.lv = Math.round(st.lv * 0.6); st.b = 1; } else if (k >= 2 && st.y >= k * 0.6) st.lv = Math.min(Math.max(st.lv, st.w || 0) + 1, Math.round(r.typ * 0.6) + 4, TOP); else if (k >= 2 && st.y <= k * 0.2) st.lv = Math.max(0, st.lv - 2); if (r.dir !== 'back') st.b = 0; st.y = st.n = 0; st.wk = day; }
    if (r.dir !== 'new' && r.dir !== 'back') r.want = Math.max(r.want, st.lv);
    if (st.w && r.want > st.w + 2) r.want = day === st.d ? st.w : st.w + 2;   // never a sudden step up
    r.max = Math.round(clamp(Math.max(10, r.max === 10 ? 10 : 0), r.want * 1.5, 30)); if (r.dir === 'new' || r.dir === 'back') r.max = 10; st.w = r.want; st.d = day; return Object.assign(r, { st }); }
  window.Trend = { of, step, MIN, TOP };
})();
