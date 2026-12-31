// The finished route, worked out again with everything we know by then (1.0.37). While you walk, the filter in 05-recorder.js only knows the past;
// afterwards every moment also knows what came next. A Kalman filter that carries place AND speed runs forward, then a smoother (Rauch-Tung-Striebel) runs back.
// - GPS errors last for many seconds, so a fix counts less than its accuracy says (R0) and a sudden jump counts very little (gate).
// - The speed that GPS measures by itself (Doppler) is far better than the difference of two places: it corrects the speed along the way.
// - When the motion sensor said "still", the speed is zero.
// Pure functions, no DOM; tested and measured against the old way by tests/path.test.js.
// fixes = [{ la, lo, t (ms), acc (m), v (m/s or undefined), gap (true = a pause or a hole before it), still }] -> { pts: [[la, lo, t, v, gap]], m }
(function () {
  const GAP = 10, LAG = 1;   // GPS errors stay alike for some seconds
  const K = 111320, KIND = { walk: [0.22, 3], run: [0.4, 7], hike: [0.22, 3], bike: [0.7, 16], mtb: [0.7, 14], wheel: [0.35, 6] };   // how quickly the speed changes (m/s per root second), and the most it can be
  // 4 x 4 matrices as flat arrays; state = [east, north, speed east, speed north]
  const mul = (A, B) => { const R = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) R[i * 4 + j] = A[i * 4] * B[j] + A[i * 4 + 1] * B[4 + j] + A[i * 4 + 2] * B[8 + j] + A[i * 4 + 3] * B[12 + j]; return R; };
  const tr = (A) => A.map((_, i) => A[(i % 4) * 4 + (i >> 2)]);
  function inv(A) { const M = [0, 1, 2, 3].map((i) => A.slice(i * 4, i * 4 + 4).concat([0, 1, 2, 3].map((j) => (i === j ? 1 : 0)))); for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; if (Math.abs(M[p][i]) < 1e-12) return null; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let c = 0; c < 8; c++) M[i][c] /= d; for (let r = 0; r < 4; r++) if (r !== i) { const f = M[r][i]; for (let c = 0; c < 8; c++) M[r][c] -= f * M[i][c]; } } return M.flatMap((r) => r.slice(4)); }
  // one measured number z = h.x with variance R
  function take(x, P, h, e, R) { const Ph = [0, 1, 2, 3].map((i) => P[i * 4] * h[0] + P[i * 4 + 1] * h[1] + P[i * 4 + 2] * h[2] + P[i * 4 + 3] * h[3]), s = h[0] * Ph[0] + h[1] * Ph[1] + h[2] * Ph[2] + h[3] * Ph[3] + R; for (let i = 0; i < 4; i++) x[i] += Ph[i] / s * e; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) P[i * 4 + j] -= Ph[i] * Ph[j] / s; }
  function run(F, kind) { const [qa, top] = KIND[kind] || KIND.walk, la0 = F[0].la, lo0 = F[0].lo, C = Math.cos(la0 * Math.PI / 180) * K, n = F.length, S = new Array(n); let x, P, bad = 0;
    for (let i = 0; i < n; i++) { const f = F[i], zx = (f.lo - lo0) * C, zy = (f.la - la0) * K, acc = Math.max(3, f.acc || 10);
      if (!i || bad > 5) { x = [zx, zy, 0, 0]; P = [acc * acc, 0, 0, 0, 0, acc * acc, 0, 0, 0, 0, 4, 0, 0, 0, 0, 4]; bad = 0; S[i] = { x: x.slice(), P: P.slice(), cut: i > 0 }; continue; }
      const t = Math.max(0.05, Math.min(60, (f.t - F[i - 1].t) / 1000)), A = [1, 0, t, 0, 0, 1, 0, t, 0, 0, 1, 0, 0, 0, 0, 1], q = qa * qa; x = [x[0] + x[2] * t, x[1] + x[3] * t, x[2], x[3]]; P = mul(mul(A, P), tr(A)); const q3 = q * t * t * t / 3, q2 = q * t * t / 2; P[0] += q3; P[5] += q3; P[2] += q2; P[8] += q2; P[7] += q2; P[13] += q2; P[10] += q * t; P[15] += q * t;
      const xp = x.slice(), Pp = P.slice();
      // the place: a fix far from where we must be counts little, and errors that last for seconds count less than their number says
      let R = acc * acc * Math.max(1, Math.min(LAG, LAG / t)); const ex = zx - x[0], ey = zy - x[1], d2 = (ex * ex + ey * ey) / ((P[0] + P[5]) / 2 + acc * acc); if (d2 > 6) R *= d2 / 6 * (d2 > 30 ? 4 : 1); bad = d2 > 30 ? bad + 1 : 0; take(x, P, [1, 0, 0, 0], zx - x[0], R); take(x, P, [0, 1, 0, 0], zy - x[1], R);
      // the speed along the way we are going; standing still = no speed at all
      const s = Math.hypot(x[2], x[3]), v = f.v != null && f.v >= 0 && f.v < top * 1.5 ? f.v : null;
      if (f.still || (v != null && v < 0.3)) { take(x, P, [0, 0, 1, 0], -x[2], 0.05); take(x, P, [0, 0, 0, 1], -x[3], 0.05); } else if (v != null && s > 0.4) take(x, P, [0, 0, x[2] / s, x[3] / s], v - s, 0.16);
      S[i] = { x: x.slice(), P: P.slice(), xp, Pp, A }; }
    // back again: what came later corrects what was before
    for (let i = n - 2; i >= 0; i--) { const s = S[i], q = S[i + 1]; if (q.cut) continue; const I = inv(q.Pp); if (!I) continue; const G = mul(mul(s.P, tr(q.A)), I), d = q.x.map((v, k) => v - q.xp[k]); for (let k = 0; k < 4; k++) s.x[k] += G[k * 4] * d[0] + G[k * 4 + 1] * d[1] + G[k * 4 + 2] * d[2] + G[k * 4 + 3] * d[3]; }
    return { S: S.map((s) => ({ x: s.x[0], y: s.x[1], u: s.x[2], w: s.x[3], cut: s.cut })), la0, lo0, C }; }
  function smooth(fixes, kind) { const F = (fixes || []).filter((f) => f && isFinite(f.la) && isFinite(f.lo) && f.acc <= 50).sort((p, q) => p.t - q.t).filter((f, i, L) => !i || f.t > L[i - 1].t); if (F.length < 5) return null;
    const [, top] = KIND[kind] || KIND.walk; let pts = [], m = 0, from = 0;
    for (let i = 1; i <= F.length; i++) { if (i < F.length && !F[i].gap && F[i].t - F[i - 1].t < 60000) continue; const P = F.slice(from, i); from = i; if (P.length < 2) continue; const { S, la0, lo0, C } = run(P, kind); let last = null;
      for (let j = 0; j < S.length; j++) { const s = S[j], v = Math.hypot(s.u, s.w), end = j === S.length - 1; if (last) { const d = Math.hypot(s.x - last.x, s.y - last.y); if (d < GAP && !end) continue; if (s.cut || d / Math.max(0.5, (P[j].t - last.t) / 1000) > top * 1.6) { last = { x: s.x, y: s.y, t: P[j].t }; pts.push([la0 + s.y / K, lo0 + s.x / C, P[j].t, v, 1]); continue; } if (!(end && d < 2)) m += d; }
        last = { x: s.x, y: s.y, t: P[j].t }; pts.push([la0 + s.y / K, lo0 + s.x / C, P[j].t, v, pts.length && j === 0 ? 1 : 0]); } }
    return pts.length > 1 ? { pts, m } : null; }
  window.Path = { smooth };
})();
