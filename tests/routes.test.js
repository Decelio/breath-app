const fs = require('fs'), path = require('path'); global.window = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../www/routes.js'), 'utf8'))(window); const R = window.Routes;
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
// a street of 1 km with 8 m of position noise; dy moves it to another street
const street = (dy, back) => { const P = []; for (let i = 0; i <= 60; i++) P.push([45.06 + dy / 110540 + rnd() * 16 / 110540, 7.68 + i * 17 / 78600, 1.4]); return back ? P.reverse() : P; };
const A = (id, ...segs) => ({ id, segs });
const share = (r, n) => { const len = (l) => l.seg.length; const all = r.lines.reduce((s, l) => s + len(l), 0); return r.lines.filter((l) => l.n === n).reduce((s, l) => s + len(l), 0) / all; };
let r = R.passes([A('a', street(0)), A('b', street(0)), A('c', street(0))], 'act'); ok(share(r, 3) > 0.85, 'three walks on one street count as 3: ' + share(r, 3)); ok(new Set(r.lines.map((l) => l.c)).size === 3, 'three colours'); ok(r.lines[0].w >= r.lines[r.lines.length - 1].w, 'widest is drawn first');
r = R.passes([A('a', street(0)), A('b', street(200))], 'act'); ok(share(r, 1) > 0.95, 'two streets 200 m apart are not the same: ' + share(r, 1));
r = R.passes([A('a', street(0).concat(street(0, true)))], 'heat'); ok(share(r, 2) > 0.6, 'there and back in one walk counts as 2: ' + share(r, 2));
r = R.passes([A('a', street(0))], 'heat'); ok(share(r, 1) > 0.97, 'one walk is 1');
r = R.passes([A('a', [[45, 7], [45.001, 7]]), A('b', [[46, 9], [46.001, 9]])], 'act'); ok(r.lines.length === 2 && r.lines.every((l) => l.seg.every((p) => Math.abs(p[0] - l.seg[0][0]) < 0.01)), 'no line between two activities');
r = R.passes([A('a', [[45, 7], [45.001, 7], [45.02, 7], [45.021, 7]])], 'act'); ok(r.lines.length === 2, 'a hole in the recording stays a hole');
{ const P = []; for (let i = 0; i < 1500; i++) P.push([45.06 + rnd() * 50 / 110540, 7.68 + rnd() * 50 / 78600]); r = R.passes([A('in', P)], 'heat'); ok(r.max <= 2, 'an hour in one building is not many passes: ' + r.max); }
{ const K = (id, kind, s) => ({ id, kind, segs: [s] }); r = R.passes([K('a', 'walk', street(0)), K('b', 'bike', street(200)), K('c', 'bike', street(400))], 'kind'); const c = [0, 1, 2].map((i) => r.lines.find((l) => l.i === i).c); ok(new Set(c).size === 3 && c[0] === R.kindOf('walk'), 'types have their own colours'); const blue = (h) => parseInt(h.slice(5), 16) > parseInt(h.slice(3, 5), 16); ok(!blue(c[0]) && blue(c[1]) && blue(c[2]), 'both rides are blue'); }
{ r = R.passes([A('a', street(0)), A('b', street(0)), A('c', street(200))], 'act'); ok(r.top && r.top.n === 2 && r.top.m > 700 && r.top.m < 1300 && Math.abs(r.top.at[0] - 45.06) < 0.0004, 'the way used most: ' + JSON.stringify(r.top)); ok(R.passes([A('a', street(0))], 'act').top === null, 'once is not "most"'); }
{ const far = street(0).map((p) => [p[0] + 0.4, p[1]]), near = street(1500); ok(JSON.stringify(R.places([A('a', street(0)), A('b', far), A('c', near), A('d', far)])) === '[[0,2],[1,3]]', 'places: ' + JSON.stringify(R.places([A('a', street(0)), A('b', far), A('c', near), A('d', far)]))); }
ok(R.passes([], 'act').lines.length === 0 && R.passes([A('x', [])], 'act').lines.length === 0, 'nothing to draw');
const big = Array.from({ length: 300 }, (_, i) => A('w' + i, street((i % 9) * 150))), t0 = Date.now(); R.passes(big, 'act'); ok(Date.now() - t0 < 1500, 'fast enough: ' + (Date.now() - t0) + ' ms');
ok(new Set(R.colors(8)).size === 8 && new Set(R.colors(40)).size > 30, 'colours differ');
const d = (y, m, x, h) => new Date(y, m, x, h || 12).getTime();
let b = R.bins([{ id: 1, ts: d(2026, 11, 3), km: 2 }, { id: 2, ts: d(2026, 11, 3, 18), km: 3 }], d(2026, 11, 1), d(2026, 11, 23), (a) => a.km); ok(b.unit === 'day' && b.bins.length === 23 && b.bins[2].sum === 5 && b.bins[2].parts.length === 2, 'days');
b = R.bins([{ id: 1, ts: d(2026, 9, 26, 1), km: 2 }], d(2026, 9, 1), d(2026, 11, 23), (a) => a.km); ok(b.unit === 'week' && b.bins.reduce((s, q) => s + q.sum, 0) === 2 && new Date(b.bins[0].from).getDay() === 1, 'weeks over the clock change');
b = R.bins([{ id: 1, ts: d(2026, 0, 31), km: 2 }], d(2026, 0, 1), d(2026, 11, 23), (a) => a.km); ok(b.unit === 'month' && b.bins.length === 12 && b.bins[0].sum === 2, 'months');
console.log(bad ? bad + ' problem(s)' : 'routes checks passed'); process.exit(bad ? 1 : 0);
