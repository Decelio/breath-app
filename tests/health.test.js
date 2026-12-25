// Calories, minutes that count, trend. Run: node tests/health.test.js
global.window = {}; require('../www/health.js'); const H = window.Fit; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} instead of ${b}`);
const act = (kind, km, min, o) => Object.assign({ kind, km, secs: min * 60 }, o);
near(H.met('walk', 5.95), 4.8, .1, 'brisk walk'); near(H.met('run', 9.7), 9.3, .01, 'run'); near(H.met('bike', 21), 8, .01, 'ride'); ok(H.met('walk', 0) === 2 && H.met('run', 99) === 14.8 && H.met('new', 5) > 0, 'edges');
near(H.kcal(act('walk', 5, 60), 70), 196, 1, 'an hour of walking, 70 kg'); near(H.kcal(act('walk', 5, 60), 100), 280, 1, '100 kg'); near(H.kcal(act('run', 9.7, 60), 70), 581, 2, 'an hour of running'); ok(H.kcal(act('walk', 0, 0), 70) === 0, 'nothing'); ok(H.kcal(act('walk', 5, 120, { moving: 3600 }), 70) < 200, 'a long pause burns nothing');
for (const k of ['walk', 'run', 'bike', 'mtb', 'hike', 'wheel']) for (let v = 1, p = 0; v < 45; v++) { const m = H.met(k, v); ok(m >= p, k + ' ' + v + ' falls'); p = m; }
near(H.stepKcal(10000, 70), 299, 15, '10,000 steps'); ok(H.stepKcal(-5, 70) === 0, 'never negative');
near(H.minutes(act('walk', 2.5, 30)), 30, .01, 'walk counts once'); near(H.minutes(act('run', 5, 30)), 60, .01, 'run counts twice'); ok(H.minutes(act('walk', .8, 30)) === 0, 'strolling does not count');
ok(H.trend([0, 0, 0, 0, 0, 0, 0, 0]).way === 'new' && H.trend([0, 0, 0, 0, 0, 30, 40, 50]).way === 'new', 'too early'); ok(H.trend([30, 30, 30, 30, 60, 60, 60, 60]).way === 'up' && H.trend([60, 60, 60, 60, 30, 30, 30, 30]).way === 'down' && H.trend([50, 55, 50, 52, 50, 54, 51, 52]).way === 'same', 'up, down, same');
ok(H.place(500) === 0 && H.place(4500) === .5 && H.place(20000) === 1, 'ladder');
console.log(fails ? fails + ' health check(s) failed' : 'health checks passed'); process.exit(fails ? 1 : 0);
