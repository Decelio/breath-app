// Many routes together (1.0.27): a colour for each activity, and a line that grows thicker every time the same way was used.
// Everything is worked out on the phone. list = [{ id, segs: [[[la, lo, v], ...], ...] }], oldest first.
(() => {
  const FEW = ['#1F8A5B', '#E4572E', '#2E6FDB', '#E0A100', '#8E44AD', '#00A0A8', '#C2185B', '#6B7A1E'];
  const RAMP = ['#46327E', '#365C8D', '#277F8E', '#1FA187', '#4AC16D', '#D9C614'];           // old → new
  const HEAT = ['#7DBB42', '#F2C230', '#F0852D', '#D7301F', '#7A0A2B'];                       // 1, 2, 3–4, 5–9, 10+ times
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (f) => { const x = Math.max(0, Math.min(0.9999, f)) * (RAMP.length - 1), i = Math.floor(x), a = hex(RAMP[i]), b = hex(RAMP[i + 1]); return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * (x - i)).toString(16).padStart(2, '0')).join(''); };
  const colors = (n) => Array.from({ length: n }, (_, i) => (n <= FEW.length ? FEW[i] : mix(i / (n - 1))));
  // by type of activity: one clear colour per type, lighter and darker shades for the single activities
  const KIND = { walk: '#1F9D5B', run: '#E4572E', hike: '#9A6324', bike: '#2E6FDB', mtb: '#8E44AD', wheel: '#00A0A8' }, kindOf = (k) => KIND[k] || KIND.walk;
  const shade = (h, f) => '#' + hex(h).map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f).toString(16).padStart(2, '0')).join('');
  const kindColors = (list) => { const n = {}, i = {}; list.forEach((a) => { n[a.kind] = (n[a.kind] || 0) + 1; }); return list.map((a) => { const m = n[a.kind], j = i[a.kind] = (i[a.kind] || 0) + 1; return m < 2 ? kindOf(a.kind) : shade(kindOf(a.kind), 0.34 - 0.62 * (j - 1) / (m - 1)); }); };
  const heatOf = (n) => HEAT[n >= 10 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n - 1];
  const wide = (n) => 1 + Math.min(7, Math.max(0, n - 1)) * 0.5;
  // The phone's position is only right to some metres, so "the same way" means: within about one cell (28 m) of an earlier pass.
  function passes(list, mode) {
    const first = list.flatMap((a) => a.segs).find((s) => s.length); if (!first) return { lines: [], max: 0, top: null };
    const KX = 111320 * Math.cos(first[0][0] * Math.PI / 180), KY = 110540, xy = (p) => [p[1] * KX, p[0] * KY];
    let len = 0; for (const a of list) for (const s of a.segs) for (let i = 1; i < s.length; i++) { const p = xy(s[i - 1]), q = xy(s[i]); len += Math.hypot(q[0] - p[0], q[1] - p[1]); }
    const CELL = 28, STEP = len > 9e5 ? 40 : 14, GAP = Math.round(200 / STEP), cells = new Map(), tracks = [], at = [], runs = [];
    list.forEach((a, ai) => { let k = 0; at.length = 0; for (const s of a.segs) { if (s.length < 2) continue; let T = [];
      const mark = (la, lo) => { const cx = Math.floor(lo * KX / CELL), cy = Math.floor(la * KY / CELL); k++; at[k] = [lo * KX, la * KY]; let rank = 0;
        // the same way again only after really having been away: walking about indoors or in one square is not many passes
        const away = (from) => { const q = at[(from + k) >> 1]; return !q || Math.hypot(q[0] - at[k][0], q[1] - at[k][1]) > 90; };
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const id = (cx + dx) + ',' + (cy + dy); let c = cells.get(id); if (!c) cells.set(id, c = { n: 0, a: -1, k: 0 });
          if (c.a !== ai || (k - c.k > GAP && away(c.k))) c.n++; c.a = ai; c.k = k; if (!dx && !dy) rank = c.n; }
        T.push([la, lo, cx + ',' + cy, rank]); };
      mark(s[0][0], s[0][1]);
      for (let i = 1; i < s.length; i++) { const p = xy(s[i - 1]), q = xy(s[i]), d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d > 600) { if (T.length > 1) tracks.push({ ai, T }); T = []; k += GAP + 1; mark(s[i][0], s[i][1]); continue; }       // a hole in the recording is not a road
        const m = Math.max(1, Math.round(d / STEP)); if (d < STEP * 0.6 && i < s.length - 1) { T.push([s[i][0], s[i][1], null, 0]); continue; }
        for (let j = 1; j <= m; j++) mark(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * j / m, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * j / m); }
      if (T.length > 1) tracks.push({ ai, T }); } });
    const cols = mode === 'kind' ? kindColors(list) : colors(list.length), out = []; let max = 0;
    for (const { ai, T } of tracks) { let n = 1, r = 1; const v = T.map((p) => { if (p[2]) { n = cells.get(p[2]).n; r = p[3]; } return [n, r]; });
      // small jumps of the position must not make the line flicker: use the middle value of its neighbours
      const med = (i, w) => { const L = []; for (let j = Math.max(0, i - 4); j <= Math.min(v.length - 1, i + 4); j++) L.push(v[j][w]); L.sort((a, b) => a - b); return L[L.length >> 1]; };
      runs.push(T.map((p, i) => [p[0], p[1], med(i, 0)]));
      let cur = null; T.forEach((p, i) => { const a = med(i, 0), b = Math.min(a, med(i, 1)); max = Math.max(max, a);
        const w = mode === 'heat' ? wide(a) : wide(a - b + 1), c = mode === 'heat' ? heatOf(a) : cols[ai];
        if (!cur || cur.w !== w || cur.c !== c) { const last = cur && cur.seg[cur.seg.length - 1]; cur = { seg: last ? [last] : [], w, c, i: ai, n: a }; out.push(cur); } cur.seg.push([p[0], p[1]]); }); }
    // the widest first: every later pass stays visible as a stripe on top, like the bars of a histogram
    out.sort(mode === 'heat' ? (a, b) => a.n - b.n : (a, b) => b.w - a.w || a.i - b.i);
    return { lines: out.filter((l) => l.seg.length > 1), max, top: topWay(runs, max) };
  }
  // the way used most: the longest piece (at least 150 m) that was passed n times or more, for the largest n that has one. { n, m: metres, at: its middle }
  function topWay(runs, max) { const D1 = (p, q) => { const k = 111320 * Math.cos(p[0] * Math.PI / 180); return Math.hypot((q[1] - p[1]) * k, (q[0] - p[0]) * 110540); };
    for (let n = max; n > 1; n--) { let best = null; for (const T of runs) { let s = 0, m = 0; for (let i = 0; i <= T.length; i++) { if (i < T.length && T[i][2] >= n) { if (i > s) m += D1(T[i - 1], T[i]); continue; } if (m >= 150 && (!best || m > best.m)) { let w = 0, j = s; while (j < i - 1 && w < m / 2) { w += D1(T[j], T[j + 1]); j++; } best = { n, m, at: [T[j][0], T[j][1]] }; } s = i + 1; m = 0; } } if (best) return best; }
    return null; }
  // Which activities belong on one map: those whose areas touch or lie near each other (3 km, or a third of the larger one). Gives lists of positions, oldest first.
  function places(list) { const B = list.map((a) => { const P = a.segs.flat(); let b = [90, 180, -90, -180]; for (const p of P) b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; return b; });
    const KM = (b) => 111.32 * Math.cos((b[0] + b[2]) / 2 * Math.PI / 180), size = (b) => Math.hypot((b[2] - b[0]) * 110.54, (b[3] - b[1]) * KM(b)), gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]) * 110.54, Math.max(0, a[1] - b[3], b[1] - a[3]) * KM(a));
    const g = list.map((x, i) => i), root = (i) => (g[i] === i ? i : (g[i] = root(g[i]))); for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) if (gap(B[i], B[j]) <= Math.max(3, Math.max(size(B[i]), size(B[j])) / 3)) { const p = root(i), q = root(j); if (p !== q) g[Math.max(p, q)] = Math.min(p, q); }
    const out = new Map(); list.forEach((x, i) => { const r = root(i); if (!out.has(r)) out.set(r, []); out.get(r).push(i); }); return [...out.values()]; }
  // Bars for a range: a day each, then weeks, then months. val(a) = the number to add up. cal = the calendar of the person: wd(d) = place of the day in its week, first(d) = first day of its month (without it: from Monday, from the 1st).
  function bins(list, from, to, val, cal) {
    const C = cal || { wd: (d) => (d.getDay() + 6) % 7, first: (d) => new Date(d.getFullYear(), d.getMonth(), 1) }, one = (d) => { const f = new Date(C.first(d)); f.setHours(0, 0, 0, 0); return f; };
    const day = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; }, a = day(from), z = day(to), days = Math.round((z - a) / 864e5) + 1, unit = days <= 31 ? 'day' : days <= 190 ? 'week' : 'month', B = [];
    let d = new Date(a); if (unit === 'week') d.setDate(d.getDate() - C.wd(d)); if (unit === 'month') d = one(d);
    while (d <= z && B.length < 240) { const s = d.getTime(); if (unit === 'day') d.setDate(d.getDate() + 1); else if (unit === 'week') d.setDate(d.getDate() + 7); else d = one(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 32, 12)); B.push({ from: s, to: d.getTime(), sum: 0, parts: [] }); }
    for (const x of list) { const b = B.find((q) => x.ts >= q.from && x.ts < q.to), v = val(x); if (b && v > 0) { b.sum += v; b.parts.push([x.id, v]); } }
    return { unit, bins: B, max: Math.max(0, ...B.map((q) => q.sum)) };
  }
  window.Routes = { passes, places, bins, colors, kindColors, kindOf, RAMP, HEAT, wide };
})();
