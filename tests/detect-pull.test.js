// What the app makes of the signals AND the routes the phone recorded by itself (pullAuto in www/app/08-detect.js): each way once, nothing doubled, however often the app is opened. Run: node tests/detect-pull.test.js
const fs = require('fs'), at = (f) => fs.readFileSync(require('path').join(__dirname, '../www/app/' + f), 'utf8'), rec = at('05-recorder.js'), src = at('08-detect.js');
const cut = (s, a, b) => s.slice(s.indexOf(a), b ? s.indexOf(b, s.indexOf(a)) : undefined);
// a phone with its signals and recordings; every question to it takes a moment, as on a real one
function phone(ev, tracks, set) {
  const D = { acts: [], inbox: [], autoSeen: 0, profile: {}, settings: Object.assign({ auto: true, autoSave: true, autoGps: true }, set) }, S = { screen: '' }, wait = () => new Promise((r) => setTimeout(r, 1)), T = tracks.slice();
  const AutoDet = { getEvents: async () => { await wait(); return { events: ev.slice() }; }, getTracks: async () => { await wait(); return { tracks: T.slice() }; }, deleteTrack: async ({ name }) => { const i = T.findIndex((x) => x.name === name); if (i >= 0) T.splice(i, 1); }, clearTracksBefore: async () => {}, clearBefore: async () => {} };
  const app = new Function('D', 'S', 'AutoDet', 'Steps', `const Health = null, seenBar = () => {}, TINY_AUTO = .2, KMH_CAP = { walk: 12, run: 25, bike: 45 }, PTS_PER_KM = { walk: 1, run: 1, bike: 1 }, Cloud = {}, window = {}, sum = (a, f) => a.reduce((s, x) => s + f(x), 0), save = () => {}, render = save, keepRoutes = save, addPoints = save, checkMissions = save, checkBadges = save;
    ${cut(rec, 'const STRIDE', '\n')}\n${cut(rec, 'function hav', '\nfunction')}\n${cut(rec, 'function simplify', '\nconst recording')}\n${cut(src, 'const AUTO_SPEED')}\nreturn { pullAuto, saveDetected, autoKm, drop: (v) => (${cut(at('16-actions.js'), "'in-drop': ", '\n').slice(11).replace(/,$/, '')})({ dataset: { v } }) };`)(D, S, AutoDet, set && set.mins ? { getPieces: async () => ({ mins: set.mins, marks: [] }) } : null); D.stepSeen = T0 - m;
  return Object.assign(app, { D, ev, T });
}
const T0 = Date.now() - 6 * 36e5, m = 6e4, e = (k, on, x) => ({ k, e: on, t: T0 + x * m });
// a recording: straight on at `kmh` from minute a to minute b, beginning at kilometre `from`
const track = (kind, a, b, kmh, from = a / 60 * kmh) => { const pts = []; for (let s = 0; s <= (b - a) * 60; s += 5) pts.push([45 + (from + s / 3600 * kmh) / 111.195, 7.6, kmh / 3.6, 8, T0 + a * m + s * 1000]); return { name: `done_${a}_${b}_${kind}`, kind, start: T0 + a * m, end: T0 + b * m, pts }; };
const any = phone([], []), kmOf = (x) => (x.auto ? x.km : any.autoKm(x));
const say = (L) => L.slice().sort((a, b) => a.ts - b.ts).map((x) => `${x.kind} ${Math.round((x.ts - T0) / m)}-${Math.round((x.ts - T0) / m + x.secs / 60)} ${kmOf(x).toFixed(1)}km${x.gps ? '' : '~'}`).join(', ');
let bad = 0; const is = (name, got, want) => { if (got !== want) { bad++; console.log(`FAIL ${name}: ${got || 'nothing'} instead of ${want || 'nothing'}`); } };
(async () => {
  let p = phone([e('bike', 1, 0), e('bike', 0, 30)], [track('bike', 0, 30, 15)]); await p.pullAuto(); is('a ride with its route', say(p.D.acts), 'bike 0-30 7.5km');
  p = phone([e('bike', 1, 0), e('bike', 0, 12), e('bike', 1, 14), e('bike', 0, 30)], [track('bike', 0, 12, 15), track('bike', 14, 30, 15)]); await p.pullAuto(); is('a ride with a stop of two minutes, recorded in two parts', say(p.D.acts), 'bike 0-30 7.5km');
  p = phone([e('walk', 1, 0), e('walk', 0, 4), e('bike', 1, 4), e('bike', 0, 30)], [track('walk', 0, 4, 5), track('bike', 4, 30, 15)]); await p.pullAuto(); is('a few steps to the bike, then a ride', say(p.D.acts), 'bike 4-30 6.5km');
  p = phone([e('walk', 1, 0), e('walk', 0, 10), e('bike', 1, 10), e('bike', 0, 30), e('walk', 1, 30), e('walk', 0, 40)], [track('walk', 30, 40, 5), track('bike', 10, 30, 15), track('walk', 0, 10, 5)]); await p.pullAuto(); is('walk, ride, walk: each with its own route', say(p.D.acts), 'walk 0-10 0.8km, bike 10-30 5.0km, walk 30-40 0.8km');
  p = phone([e('bike', 1, 0), e('bike', 0, 30)], [track('bike', 0, 30, 15)]); await Promise.all([p.pullAuto(), p.pullAuto()]); is('asked twice at the same moment', say(p.D.acts), 'bike 0-30 7.5km');
  // the bus never told its end, so the phone reports the same walk again each time the app opens
  const bus = [e('vehicle', 1, 0), e('walk', 1, 20), e('walk', 0, 28)], open3 = async () => { await p.pullAuto(); await p.pullAuto(); await p.pullAuto(); };
  p = phone(bus, [track('walk', 20, 28, 5)], { autoSave: false }); await open3(); is('waiting for a yes, the app opened three times', say(p.D.inbox), 'walk 20-28 0.7km');
  p = phone([e('vehicle', 1, 0), e('walk', 1, 20), e('walk', 0, 30)], [track('walk', 20, 28, 5)], { autoSave: false }); await open3(); is('the recording ends two minutes before the signal', say(p.D.inbox), 'walk 20-28 0.7km');
  p = phone(bus, [track('walk', 20, 28, 5)]); await open3(); is('saved by itself, the app opened three times', say(p.D.acts), 'walk 20-28 0.7km');
  p = phone(bus.slice(), [track('walk', 20, 28, 5)], { autoSave: false }); await p.pullAuto(); p.ev.push(e('walk', 1, 29), e('walk', 0, 37)); p.T.push(track('walk', 29, 37, 5)); await open3(); is('waiting, and the walk went on', say(p.D.inbox), 'walk 20-37 1.4km~');
  // 1.0.56: Android said nothing; the recording was begun by the steps in the ninth minute of a walk of twenty, 105 steps a minute
  const late = (a, b) => Object.assign(track('walk', a, b, 4.8), { late: true }), mins = (a, b) => Array.from({ length: b - a }, (_, i) => [T0 + (a + i) * m, T0 + (a + i + 1) * m, 105]);
  p = phone([], [late(9, 20)], { mins: mins(0, 20) }); await open3(); is('begun late: the beginning comes from the steps', say(p.D.acts), 'walk 0-20 1.6km~'); is('and its line stays', String(p.D.acts.length && p.D.acts[0].pts.length > 1 && p.T.length === 0), 'true');
  p = phone([e('walk', 1, 9), e('walk', 0, 20)], [late(9, 20)], { mins: mins(0, 20) }); await open3(); is('begun late, then Android spoke after all', say(p.D.acts), 'walk 0-20 1.6km~');
  p = phone([], [late(9, 20)], {}); await open3(); is('begun late, no minutes known', say(p.D.acts), 'walk 9-20 0.9km');
  p = phone([], [late(1, 20)], { mins: mins(0, 20) }); await open3(); is('begun nearly in time: measured', say(p.D.acts), 'walk 1-20 1.5km');
  { const d = Date.now() - T0 - 25 * m, sh = (x) => Object.assign(x, { start: x.start + d, end: x.end + d, pts: x.pts.map((q) => [q[0], q[1], q[2], q[3], q[4] + d]) }); p = phone([], [sh(late(0, 15))], {}); await open3(); is('ended ten minutes ago: wait for the steps', say(p.D.acts) + p.T.length, '1'); }
  p = phone([e('walk', 1, 0), e('walk', 0, 243)], [], { mins: mins(0, 25).concat([[T0 + 100 * m, T0 + 101 * m, 60], [T0 + 200 * m, T0 + 201 * m, 40]]) }); await open3(); is('Android never told the end: the time comes from the steps', say(p.D.acts), 'walk 0-25 2.0km~');
  p = phone([e('walk', 1, 0), e('walk', 0, 40)], [], { mins: mins(0, 40) }); await open3(); is('a real walk of forty minutes stays as it is', say(p.D.acts), 'walk 0-40 3.2km~');
  p = phone(bus, [], { autoSave: false }); await p.pullAuto(); p.drop('a' + (T0 + 20 * m)); await p.pullAuto(); is('a walk that was put away stays away', say(p.D.inbox), '');
  p = phone([e('bike', 1, 0), e('bike', 0, 20)], [track('bike', 0, 20, 15)]); await p.pullAuto(); p.ev.push(e('run', 1, 20), e('run', 0, 34)); await p.pullAuto(); is('a run that begins the moment the ride ends', say(p.D.acts), 'bike 0-20 5.0km, run 20-34 2.2km~');
  p = phone([], [track('walk', 0, 20, 5)]); await p.pullAuto(); is('a recording without signals', say(p.D.acts), 'walk 0-20 1.7km');
  p = phone([e('bike', 1, 0), e('walk', 1, 10), e('walk', 0, 12), e('bike', 0, 14)], [track('bike', 0, 10, 15), track('walk', 10, 12, 15)]); await p.pullAuto(); is('a ride taken for a walk for two minutes', say(p.D.acts), 'bike 0-12 3.0km');
  p = phone([e('bike', 1, 0), e('bike', 0, 40)], [track('bike', 0, 10, 15)]); await p.pullAuto(); is('only a quarter was recorded', say(p.D.acts), 'bike 0-40 10.0km~');
  p = phone([e('walk', 1, 0), e('walk', 0, 10), e('bike', 1, 10), e('bike', 0, 30)], [track('walk', 1, 11, 5), track('bike', 11, 31, 15)]); await p.pullAuto(); is('the phone tells it a minute late', say(p.D.acts), 'walk 1-10 0.8km, bike 11-30 5.0km');
  // chaos: days of made-up ways with stops, asked at any moment, also twice at once: never more time or distance than there was
  let x = 11; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648, V = { walk: 5, run: 10, bike: 15 };
  for (let n = 0; n < 400 && bad < 5; n++) { p = phone([], [], { autoSave: n % 3 > 0 }); let t = 0, km = 0, last = 0; const told = [];
    for (let i = 0; i < 7; i++) { const k = ['walk', 'bike', 'run'][Math.floor(rnd() * 3)], d = Math.round(4 + rnd() * 25), late = Math.round(rnd() * 2) / 2; p.ev.push(e(k, 1, t), e(k, 0, t + d)); if (rnd() > .15) p.T.push(track(k, t + late, t + d, V[k], km + V[k] * late / 60)); km += V[k] * d / 60; last = t + d; told.push(`${k} ${t}-${t + d}`); t += d + Math.round(rnd() * 12) / 2;
      if (rnd() > .5) await (rnd() > .5 ? Promise.all([p.pullAuto(), p.pullAuto()]) : p.pullAuto()); }
    await open3(); const L = p.D.acts.concat(p.D.inbox).sort((a, b) => a.ts - b.ts), got = L.reduce((s, a) => s + kmOf(a), 0);
    if (got > km * 1.02 + .3 || L.some((a, i) => i && a.ts < L[i - 1].ts + L[i - 1].secs * 1000 - 1000)) { bad++; console.log(`FAIL chaos ${n}: ${say(L)} (${got.toFixed(1)} km) out of ${told.join(', ')} (${km.toFixed(1)} km)`); } }
  console.log(bad ? bad + ' check(s) of the noticed ways failed' : 'checks of the noticed ways passed'); process.exit(bad ? 1 : 0);
})();
