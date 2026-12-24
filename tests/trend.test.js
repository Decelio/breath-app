// The planner's "a little longer" for thousands of made-up people: nobody can try this by hand for half a year.
const fs = require('fs'), path = require('path'); global.window = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../www/trend.js'), 'utf8'))(window); const T = window.Trend.of, step = window.Trend.step;
let bad = 0; const fail = (m, x) => { if (bad++ < 25) console.log('FAIL ' + m, x === undefined ? '' : JSON.stringify(x)); };
let seed = 20261224; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const sane = (r, who) => { if (![r.want, r.max, r.foot].every(Number.isInteger) || r.want < 4 || r.want > 20 || r.max < 10 || r.max > 30 || r.want > r.max || r.foot < 25 || r.foot > 75 || !/^(new|back|up|steady|down)$/.test(r.dir)) fail('out of range: ' + who, r); return r; };
const flat = (n, m) => [...Array(n)].map(() => ({ m, x: m }));
// 1. plain cases
for (const x of [undefined, null, [], [{}], [{ m: NaN, x: null }], [{ m: -5, x: -5 }], flat(56, 0), flat(3, 1e9), flat(56, 1e9)]) sane(T(x, []), 'strange data');
if (T([], []).dir !== 'new' || T(flat(7, 30), []).dir !== 'new') fail('a week is no trend');
{ const r = T(flat(56, 20), []); if (r.dir !== 'steady' || r.want !== 5) fail('20 minutes a day', r); } { const r = T(flat(56, 60), []); if (r.want !== 15 || r.max < 20 || r.foot < 60) fail('an hour a day', r); }
{ const up = [...Array(56)].map((_, i) => ({ m: 50 - i * 0.6, x: 40 - i * 0.4 })); if (T(up, []).dir !== 'up') fail('clearly more every week', T(up, [])); if (T(up.slice().reverse(), []).dir !== 'down') fail('clearly less every week', T(up.slice().reverse(), [])); }
{ const a = T(flat(56, 40), [0, 0, 0, 0, 0, 0]), b = T(flat(56, 40), []), c = T(flat(56, 40), [1, 1, 1, 1, 1, 1]); if (!(a.want < b.want && b.want < c.want)) fail('choices do not count', [a, b, c]); }
// one very long hike changes next to nothing
for (let n = 0; n < 500; n++) { const D = [...Array(56)].map(() => { const m = rnd() < 0.75 ? 10 + rnd() * 40 : 0; return { m, x: m * 0.7 }; }), a = T(D, []), E = D.slice(); E[Math.floor(rnd() * 7)] = { m: 400, x: 400 }; const b = T(E, []); if (Math.abs(a.want - b.want) > 2) fail('one hike moved it', [a, b]); }
// 2. half a year of a life, day by day: other ways every day, week-ends, illness, holidays, a phone left at home
const KINDS = {
  still: { m: 6, days: 0.5 }, commuter: { m: 22, days: 0.8, week: true }, weekend: { m: 70, days: 0.95, end: true }, walker: { m: 45, days: 0.9 }, sporty: { m: 90, days: 0.95 }, erratic: { m: 30, days: 0.55, noise: 1.1 } };
rnd(); const stat = {};
for (const [name, K] of Object.entries(KINDS)) for (const mood of ['always', 'never', 'half']) for (let p = 0; p < 120; p++) {
  const D = [], picks = [], base = K.m * (0.7 + rnd() * 0.6), ill = 60 + Math.floor(rnd() * 80), long = 5 + Math.floor(rnd() * 16); let prev = null, W = [], jump = 0, st = null, pick = null;
  for (let d = 0; d < 182; d++) {
    const r = sane(step(st, D, picks, d, pick), name); st = JSON.parse(JSON.stringify(r.st)); pick = null; W.push(r.want);
    if (prev && d > 0) { const up = r.want - prev.want; if (up > 0) jump = Math.max(jump, up); }
    if (prev && r.max > 12 && r.dir === 'new') fail('a newcomer gets a long way', r);
    if (d > ill + 6 && d <= ill + long && name !== 'weekend' && r.dir !== 'back' && r.dir !== 'new') fail(`${name}: ill for ${d - ill} days and still pushed`, r);
    if (d === ill + long + 1 && long >= 8 && name !== 'weekend' && r.want > 5) fail(`${name}: first day after ${long} ill days asks for ${r.want}`, r);
    const wd = d % 7, on = !(d >= ill && d < ill + long) && (K.week ? wd < 5 : K.end ? wd > 4 : true) && rnd() < K.days;
    let m = on ? Math.max(5, base * (1 + gauss() * (K.noise || 0.35))) : 0, x = m ? m * (0.5 + rnd() * 0.5) : 0;
    if (on && (mood === 'always' || (mood === 'half' && rnd() < 0.5))) { m += r.want; x += r.want; pick = 1; } else if (on) pick = 0; if (pick != null) picks.unshift(pick);
    picks.length = Math.min(picks.length, 10); D.unshift({ m, x }); prev = r; }
  const a = W.slice(14, 42).reduce((s, x) => s + x, 0) / 28, z = W.slice(-28).reduce((s, x) => s + x, 0) / 28; (stat[name + ' ' + mood] = stat[name + ' ' + mood] || []).push([a, z, jump]);
  if (mood === 'never' && z > Math.max(4, base * 0.25) + 3) fail(`${name}: never takes it and is still asked for ${z.toFixed(1)}`, base);
  const top = Math.max(...W); if (mood === 'always' && !/still|erratic/.test(name) && top < a + 2 && a < 17) fail(`${name}: takes every longer way for half a year and gets no further (${a.toFixed(1)} -> ${top})`, base);
  if (jump > 2) fail(`${name}: jumps by ${jump} minutes from one day to the next`); }
for (const [k, L] of Object.entries(stat)) { const f = (i) => (L.reduce((s, x) => s + x[i], 0) / L.length).toFixed(1); console.log(k.padEnd(18), 'after a month', f(0).padStart(5), ' after half a year', f(1).padStart(5), ' biggest step up in a day', Math.max(...L.map((x) => x[2]))); }
console.log(bad ? bad + ' problem(s)' : 'trend checks passed'); process.exit(bad ? 1 : 0);
