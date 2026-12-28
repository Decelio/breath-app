// The start of the week: who is compared, with what, and what is called better. Run: node tests/week.test.js
global.window = {}; require('../www/week.js'); const W = window.WeekStart; let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const w = (min, steps, days, long, o) => Object.assign({ min, steps, days, long, rest: 0, full: true }, o);
const usual = [w(70, 5000, 3, 25), w(80, 5200, 3, 26), w(75, 4900, 3, 24), w(75, 5100, 3, 25)], r = (x) => W.review([x, ...usual]);
let x = r(w(95, 5700, 4, 40)); ok(x.state === 'up' && x.main === 'min' && x.b === 75 && x.better.length === 2, 'a better week ' + JSON.stringify(x));
ok(r(w(76, 5050, 3, 25)).state === 'same' && !r(w(76, 5050, 3, 25)).better.length, 'the same week'); ok(r(w(40, 3900, 2, 20)).state === 'calm' && r(w(40, 3900, 2, 20)).more <= 10, 'a calm week');
ok(r(w(40, 5900, 2, 20)).better[0].k === 'steps', 'a calm week can have something better too');
ok(r(w(0, null, 0, 0, { rest: 6 })).state === 'rest', 'a week of rest'); ok(W.review([w(90, 5000, 3, 20), usual[0], w(0, null, 0, 0, { full: false })]).state === 'new', 'too early');
{ const y = W.review([w(90, 5000, 4, 20), w(0, null, 0, 0, { rest: 7 }), w(80, 5000, 3, 20), w(70, 5000, 3, 20)]); ok(y.b === 75, 'an ill week is no usual week'); }
{ const s = [0, 0, 0].map(() => w(0, 4000, 3, 0)), y = W.review([w(0, 4600, 4, 0), ...s]); ok(y.main === 'steps' && y.state === 'up' && y.b === 4000 && !y.better.some((q) => q.k === 'min'), 'only steps'); }
ok(W.review([w(0, null, 0, 0), w(0, null, 0, 0), w(0, null, 0, 0)]).state === 'new', 'nothing at all'); ok(r(w(0, null, 0, 0)).state === 'none', 'nothing recorded last week'); ok(r(w(2, 4000, 2, 20)).main === 'steps', 'slow walks: steps, not "0 minutes"');
ok(W.review([]).state === 'new', 'empty');
for (let i = 0; i < 4000; i++) { const R = () => Math.random(), rnd = () => w(R() * 400, R() < 0.2 ? null : R() * 2e4, Math.floor(R() * 8), R() * 200, { rest: Math.floor(R() * 8), full: R() > 0.1 }), z = W.review([...Array(5)].map(rnd)); if (z.main) { ok(z.more >= 5 && z.more <= 20 && isFinite(z.a) && isFinite(z.b), 'numbers'); ok(z.better.every((q) => q.a > q.b), 'better must be better'); ok(z.state !== 'up' || z.a > z.b, 'up'); ok(z.state !== 'calm' || z.a < z.b, 'calm'); } }
ok(new Set([...Array(60)].map((_, i) => W.line(2900 + i, 60))).size === 60, 'sixty weeks, sixty lines'); ok([...Array(300)].every((_, i) => W.line(i, 60, (k) => k !== 55) !== 55), 'a line that does not fit');
global.window = {}; require('../www/i18n.js'); for (const L of ['en', 'fa']) { const T = window.I18N[L].wlL.split('|'); ok(T.length === 60 && new Set(T).size === 60 && T.every((s) => /\p{Extended_Pictographic}/u.test(s) && s.length < 110), L + ': sixty lines, each with a picture'); }
console.log(bad ? bad + ' failed' : 'week checks passed'); process.exit(bad ? 1 : 0);
