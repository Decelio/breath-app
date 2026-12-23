// The route planner on an invented city: a grid of streets every 100 m with a wall and a dead end. Run: node tests/planner.test.js
global.window = {}; require('../www/planner.js'); const P = window.Planner; P.gap = 0;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const LA = 45.07, LO = 7.68, M = 111320, K = M * Math.cos(LA * Math.PI / 180), G = 100, xy = (p) => [(p[1] - LO) * K, (p[0] - LA) * M], ll = (x, y) => [LA + y / M, LO + x / K];
let asked = [], down = false;
// shortest way on the grid (breadth first), a wall at y = 500 for x from -600 to 300
function grid(a, b) { const s = a.map((v) => Math.round(v / G)), e = b.map((v) => Math.round(v / G)), k = (x, y) => x + ',' + y, from = { [k(...s)]: null }, Q = [s];
  while (Q.length) { const [x, y] = Q.shift(); if (x === e[0] && y === e[1]) break; for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const nx = x + dx, ny = y + dy; if (Math.abs(nx) > 60 || Math.abs(ny) > 60 || k(nx, ny) in from) continue; if (Math.max(y, ny) === 5 && Math.min(y, ny) === 4 && nx >= -6 && nx <= 3) continue; from[k(nx, ny)] = [x, y]; Q.push([nx, ny]); } }
  const o = []; let c = e; while (c) { o.unshift(c); c = from[k(...c)]; } return o.map(([x, y]) => ll(x * G, y * G)); }
global.fetch = async (u) => { asked.push(u); if (down) throw new Error('x');
  if (u.includes('/api/')) return { status: 200, json: async () => ({ features: [{ properties: { name: 'Parco del Valentino', city: 'Torino', country: 'Italia' }, geometry: { coordinates: [7.6855, 45.0555] } }, { properties: { name: 'Parco del Valentino', city: 'Torino', country: 'Italia' }, geometry: { coordinates: [7.6856, 45.0556] } }, { properties: { street: 'Via Roma', housenumber: '5', city: 'Torino' }, geometry: { coordinates: [7.68, 45.07] } }] }) };
  const pts = u.split('/').pop().split('?')[0].split(';').map((x) => x.split(',').map(Number)).map(([lo, la]) => xy([la, lo])); let W = []; for (let i = 1; i < pts.length; i++) W = W.concat(grid(pts[i - 1], pts[i]).slice(i > 1 ? 1 : 0));
  return { status: 200, json: async () => ({ code: 'Ok', waypoints: [{ distance: 3 }, { distance: 3 }], routes: [{ geometry: { coordinates: W.map((p) => [p[1], p[0]]) }, distance: P.len(W) }] }) }; };
(async () => {
  const A = ll(0, 0), B = ll(1200, 0);
  let r = await P.plan({ from: A, to: B, kind: 'walk', addM: 500, history: [] }), id = Object.fromEntries(r.map((x) => [x.id, x]));
  ok(Math.abs(id.short.m - 1200) < 20, 'shortest is ' + id.short.m); ok(id.more && id.more.m > 1400 && id.more.m < 2000, 'a little more is ' + (id.more && id.more.m)); ok(P.twice(id.more.pts) < 0.16, 'the longer way goes back on itself'); ok(!id.new, 'a new way without any history');
  ok(P.dist(id.more.pts[0], A) < 60 && P.dist(id.more.pts[id.more.pts.length - 1], B) < 60, 'the longer way ends elsewhere'); ok(asked.length <= 6, asked.length + ' questions for one plan');
  // known streets: the ways of the past are avoided
  r = await P.plan({ from: A, to: B, kind: 'walk', addM: 500, history: [id.short.pts, id.more.pts] }); id = Object.fromEntries(r.map((x) => [x.id, x])); const best = Math.max(...r.map((x) => x.fresh)); ok(id.short.fresh < 0.1, 'the usual way looks new: ' + id.short.fresh); ok(best > 0.4, 'no new way offered: ' + best);
  const n0 = asked.length; await P.plan({ from: A, to: B, kind: 'walk', addM: 500, history: [] }); ok(asked.length === n0, 'the same question was asked twice');
  // loops
  for (const m of [1500, 3000, 6000]) { const L = await P.loop({ from: A, kind: 'walk', m, history: [] }); ok(L.length && Math.abs(L[0].m - m) / m < 0.25, `loop of ${m} is ${L[0] && L[0].m}`); ok(L[0].tw < 0.25, 'loop walks back on itself ' + L[0].tw); ok(P.dist(L[0].pts[0], L[0].pts[L[0].pts.length - 1]) < 60, 'loop does not come back'); }
  ok((asked.filter((u) => u.includes('routed-bike')).length) === 0, 'walking asked the bike server'); await P.plan({ from: A, to: ll(3000, 300), kind: 'bike', addM: 800, history: [] }); ok(asked.some((u) => u.includes('routed-bike')), 'cycling asked the foot server');
  // small parts
  ok(P.peel([[0, 0], [0, 1e-3], [0, 2e-3], [0, 1e-3], [1e-3, 1e-3]]).length === 3, 'a dead end stays in the route');
  const al = P.along(id.short.pts, ll(600, 30)); ok(Math.abs(al.off - 30) < 3 && Math.abs(al.left - 600) < 110, 'on the way: ' + JSON.stringify(al));
  for (const [t, e] of [[ll(10, 0), 'near'], [ll(40000, 0), 'long']]) { let m = ''; try { await P.plan({ from: A, to: t, kind: 'walk', addM: 300 }); } catch (x) { m = x.message; } ok(m === e, `expected ${e}, got ${m}`); }
  let S = await P.search('valentino', A, 'it'); ok(S.length === 2 && S[0].n === 'Parco del Valentino' && S[1].n === 'Via Roma 5', 'search: ' + JSON.stringify(S)); ok(!/45\.07\d\d/.test(asked[asked.length - 1]), 'the search sends the exact position');
  down = true; P.clear(); let e = ''; try { await P.plan({ from: A, to: B, kind: 'walk', addM: 500 }); } catch (x) { e = x.message; } ok(e === 'net', 'no internet gives ' + e);
  console.log(fails ? fails + ' planner check(s) failed' : 'planner checks passed'); process.exit(fails ? 1 : 0);
})();
