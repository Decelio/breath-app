// Two phones on one walk. Run: node tests/fusion.test.js
global.window = {}; require('../www/fusion.js'); const F = window.Fusion; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283 * rnd());
const LA = 45.06, LO = 7.68, K = 111320, C = Math.cos(LA * Math.PI / 180), ll = (x, y) => [LA + y / K, LO + x / K / C];
// the true walk: 1.3 m/s along streets with corners every 200 m
const true_ = (s) => { let d = s * 1.3, x = 0, y = 0, k = 0; while (d > 0) { const q = Math.min(200, d); if (k % 2) y += q; else x += q; d -= q; k++; } return [x, y]; };
const T0 = 1766570400000; let ex = 0, ey = 0;
function phone(from, to, acc, o = {}) { const L = []; ex = ey = 0; for (let s = from; s <= to; s += o.every || 2) { if (o.hole && s > o.hole[0] && s < o.hole[1]) continue; ex = ex * 0.9 + g() * acc * 0.3; ey = ey * 0.9 + g() * acc * 0.3; const [x, y] = true_(s + (o.shift || 0)); L.push([...ll(x + ex + (o.dx || 0), y + ey), T0 + s * 1000 + (o.clock || 0), acc]); } return L; }
const err = (P) => { const e = P.map((p) => { const [x, y] = true_((p[2] - T0) / 1000); return F.dist(p, ll(x, y)); }); return Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length); }, long = (P) => P.reduce((s, p, i) => s + (i ? F.dist(P[i - 1], p) : 0), 0);
const A = phone(0, 1500, 6), B = phone(20, 1480, 12, { every: 3 }), r = F.fuse(A, B), true_m = 1500 * 1.3;
ok(r.same, 'the same walk was not seen'); ok(err(r.pts) < Math.min(err(A), err(B)) * 1.02, `joined ${err(r.pts).toFixed(1)} m, phones ${err(A).toFixed(1)} and ${err(B).toFixed(1)} m`); ok(Math.abs(r.m - true_m) / true_m < 0.06, `distance ${r.m.toFixed(0)} of ${true_m}`); ok(Math.abs(r.m - true_m) < Math.abs(long(B) - true_m), 'the joined distance is no better');
const q = F.fuse(B, A); ok(Math.abs(q.m - r.m) < 0.01 && q.pts.length === r.pts.length, 'the two phones come to different answers');
// one phone loses the signal: the other one fills the hole
const H = F.fuse(phone(0, 1500, 6, { hole: [400, 900] }), B); ok(H.same && Math.abs(H.m - true_m) / true_m < 0.07 && !H.pts.some((p) => p[4]), 'the hole is not filled: ' + H.m); let jump = 0; H.pts.forEach((p, i) => { if (i) jump = Math.max(jump, F.dist(H.pts[i - 1], p)); }); ok(jump < 25, 'a jump of ' + jump);
// one after the other with an overlap
const S = F.fuse(phone(0, 700, 8), phone(500, 1500, 8)); ok(S.same && Math.abs(S.m - true_m) / true_m < 0.07, 'one phone stopped earlier: ' + S.m);
const Ck = F.fuse(A, phone(0, 1500, 7, { clock: 6000 })); ok(Ck.same && Math.abs(Ck.lag) >= 4, 'clocks that differ: ' + Ck.lag);
// someone else with the same account
ok(!F.fuse(A, phone(0, 1500, 8, { dx: 600 })).same, 'two people were joined'); ok(!F.fuse(A, phone(0, 1500, 8, { shift: 300 })).same, 'someone five minutes ahead was joined'); ok(!F.fuse(A, phone(1520, 1900, 8)).same, 'two walks in a row were joined'); ok(!F.fuse(A, []).same && !F.fuse(null, A).same, 'nothing was joined');
const u = F.unpack(JSON.parse(JSON.stringify(F.pack(A)))); ok(F.dist(u[5], A[Math.round((u[5][2] - T0) / 2000)]) < 2, 'sending loses the place'); ok(JSON.stringify(F.pack(phone(0, 7200, 8))).length < 90000, 'two hours are too big');
console.log(fails ? fails + ' fusion check(s) failed' : 'fusion checks passed'); process.exit(fails ? 1 : 0);
