// Two phones, one person (1.0.31): both recorded the same walk; this joins the two into one route that is better than either.
// The more exact phone counts more at every moment (weights 1 / accuracy²), a hole in one is filled by the other, and nothing is counted twice.
// If the two were apart, they were not in the same pocket: nothing is joined ({ same: false }).
// Pure functions, tested by tests/fusion.test.js. A track = [[lat, lon, time in ms, accuracy in m, 1 after a break], …]
(() => {
  const R = 6371000, D2R = Math.PI / 180, HOLE = 15000, STEP = 3000;
  const dist = (a, b) => { const x = (b[1] - a[1]) * D2R * Math.cos((a[0] + b[0]) / 2 * D2R), y = (b[0] - a[0]) * D2R; return R * Math.hypot(x, y); };
  const med = (L) => { const s = L.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
  // where this phone was at time t: between two fixes, or null in a hole or a break
  function reader(T) { let i = 0; return (t) => { if (t < T[0][2] || t > T[T.length - 1][2]) return null; if (T[i][2] > t) i = 0; while (i < T.length - 2 && T[i + 1][2] <= t) i++; const a = T[i], b = T[Math.min(i + 1, T.length - 1)], w = b[2] - a[2];
    if (b[4] || (w > HOLE && dist(a, b) > 40)) return t - a[2] < 1500 ? a : null;   // no signal for a while, but standing still is no hole
    const f = w ? (t - a[2]) / w : 0; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, t, Math.max(a[3] || 10, b[3] || 10)]; }; }
  function gapAt(A, B, lag, step) { const a = reader(A), b = reader(B), from = Math.max(A[0][2], B[0][2] + lag), to = Math.min(A[A.length - 1][2], B[B.length - 1][2] + lag), L = []; for (let t = from; t <= to; t += step) { const p = a(t), q = b(t - lag); if (p && q) L.push([dist(p, q), p[3] + q[3]]); } return L; }
  function fuse(A, B) {
    if (!A || !B || A.length < 2 || B.length < 2) return { same: false };
    if (A[0][2] > B[0][2] || (A[0][2] === B[0][2] && A[0][0] > B[0][0])) [A, B] = [B, A];   // the same answer on both phones
    const L = gapAt(A, B, 0, 5000); if (L.length < 12) return { same: false, why: 'time' };   // together for less than a minute
    const near = (L) => L.filter(([d, acc]) => d < Math.max(60, acc * 2.5)).length / L.length; if (near(L) < 0.7) return { same: false, why: 'apart' };
    let lag = 0, best = med(L.map((x) => x[0])); for (let s = -10; s <= 10; s++) { if (!s) continue; const M = gapAt(A, B, s * 1000, 5000), m = M.length >= 12 ? med(M.map((x) => x[0])) : 1e9; if (m < best * 0.85 - 0.3) { best = m; lag = s * 1000; } }   // clocks that differ by some seconds
    if (lag) B = B.map((p) => [p[0], p[1], p[2] + lag, p[3], p[4]]);
    const a = reader(A), b = reader(B), P = []; let hole = false, both = 0, n = 0, off = null;
    for (let t = A[0][2], end = Math.max(A[A.length - 1][2], B[B.length - 1][2]); t <= end; t += STEP) {
      const p = a(t), q = b(t); if (!p && !q) { hole = true; off = null; continue; } n++; let x;
      if (p && q) { both++; const w = 1 / Math.max(3, p[3]) ** 2, v = 1 / Math.max(3, q[3]) ** 2, s = w + v; x = [(p[0] * w + q[0] * v) / s, (p[1] * w + q[1] * v) / s, t, Math.sqrt(1 / s)]; off = [[x[0] - p[0], x[1] - p[1]], [x[0] - q[0], x[1] - q[1]], t]; }
      else { const o = p || q, d = off && off[p ? 0 : 1], f = d ? Math.max(0, 1 - (t - off[2]) / 30000) : 0; x = [o[0] + (d ? d[0] * f : 0), o[1] + (d ? d[1] * f : 0), t, o[3]]; }   // only one phone sees the sky: glide over to it, no jump
      if (hole && P.length) x[4] = 1; hole = false; P.push(x);
    }
    // a light smoothing, never across a break
    const S = P.map((p, i) => { const l = P[i - 1], r = P[i + 1]; return !l || !r || p[4] || r[4] ? p : [(l[0] + 2 * p[0] + r[0]) / 4, (l[1] + 2 * p[1] + r[1]) / 4, p[2], p[3]]; });
    const out = [S[0]]; let m = 0, secs = 0; for (let i = 1; i < S.length; i++) { if (!S[i][4]) secs += STEP / 1000; const last = out[out.length - 1], d = dist(last, S[i]); if (S[i][4]) { out.push(S[i]); continue; } if (d < 4 && i < S.length - 1) continue; m += d; out.push(S[i]); }
    return { same: true, pts: out, m, secs, lag: lag / 1000, both: both / n };
  }
  // small enough to send: 1 fix in 3 seconds is plenty. [lat·1e5, lon·1e5, seconds since the first, accuracy, break]
  function pack(T) { if (!T.length) return null; const o = []; let last = -1e9; T.forEach((p, i) => { if (p[4] || p[2] - last >= 2500 || i === T.length - 1) { o.push([Math.round(p[0] * 1e5), Math.round(p[1] * 1e5), Math.round((p[2] - T[0][2]) / 1000), Math.round(p[3] || 10)].concat(p[4] ? [1] : [])); last = p[2]; } }); return { t0: T[0][2], p: o }; }
  const unpack = (x) => (x && Array.isArray(x.p) ? x.p.map((p) => [p[0] / 1e5, p[1] / 1e5, x.t0 + p[2] * 1000, p[3] || 10, p[4]]) : []);
  window.Fusion = { fuse, pack, unpack, dist };
})();
