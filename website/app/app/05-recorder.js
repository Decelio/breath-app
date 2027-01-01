// recording a walk or ride: GPS, route, time, the recording screen's numbers
// ---------- tracking ----------
// Distance comes from GPS fixes smoothed by a Kalman filter (variance grows with time by the
// process noise q and shrinks with each fix by its reported accuracy). On foot, the phone's
// step sensor keeps counting with the screen off and gives a fallback distance.
const RouteP = plug('BreathRoute');   // RoutePlugin.java: the position, the recording service and its file
// Process noise q = 0.7 x typical speed; commit a new point only past max(8 m, 3 sigma).
// Tuned on simulated noisy tracks: distance error within about 1.5% for walk, run and bike.
const Q = { walk: 1.0, run: 2.1, hike: 0.85, bike: 3.9, mtb: 2.8, wheel: 1.05 };   // m/s process noise
const STRIDE = { walk: 0.76, run: 1.1, hike: 0.66 };                             // m per step
const FOOT = { walk: 1, run: 1, hike: 1 };
const isRide = (k) => k === 'bike' || k === 'mtb' || k === 'wheel';
function hav(a, b) { const R = 6371000, r = Math.PI / 180, dLa = (b.la - a.la) * r, dLo = (b.lo - a.lo) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
function speedColor(ms) { const k = ms * 3.6, cs = getComputedStyle(document.documentElement);
  const v = (n, f) => cs.getPropertyValue(n).trim() || f;
  return k < 5 ? v('--sky', '#38BDF8') : k < 9 ? v('--green', '#22C55E') : k < 15 ? v('--sun', '#FBBF24') : k < 22 ? v('--pink', '#EC4899') : v('--purple', '#8B5CF6'); }
function Kalman(q) { this.q = q; this.v = -1; }
Kalman.prototype.step = function (la, lo, acc, t) {
  acc = Math.max(3, acc);
  if (this.v < 0) { this.la = la; this.lo = lo; this.t = t; this.v = acc * acc; return; }
  const dt = (t - this.t) / 1000; if (dt > 0) { this.v += dt * this.q * this.q; this.t = t; }
  const k = this.v / (this.v + acc * acc); this.la += k * (la - this.la); this.lo += k * (lo - this.lo); this.v = (1 - k) * this.v;
};
function stride() { const b = STRIDE[S.trk ? S.trk.kind : 'walk'] || 0.76; return D.profile.sex === 'f' ? b * 0.93 : b; }
function trkSecs() { const T = S.trk; return (T.acc + (T.state === 'run' ? Date.now() - T.since : 0)) / 1000; }
function newTrack(kind) { return { kind: kind || 'walk', state: 'idle', acc: 0, since: 0, start: 0, m: 0, pts: [], skipped: 0, gps: real ? 'wait' : 'sim', accM: null,
  watch: null, bgWatch: null, brk: true, simA: 0, gain: 0, alt: null, kf: null, stepBase: null, steps: 0, lastGood: 0, gapMs: 0, lastTick: 0, hist: [], line: 0, waitAt: Date.now(), here: null }; }
function trkSteps() { const T = S.trk; if (!T || !FOOT[T.kind]) return 0; if (!native) return Math.round(T.m / stride());
  if (!D.steps.last) return T.steps;
  if (T.stepBase == null) { T.stepBase = D.steps.last - (T.steps || 0); }   // sensor arrived late: start counting now
  const n = Math.round(D.steps.last - T.stepBase); return Math.max(T.steps, n <= 60 + trkSecs() * 4 ? n : T.steps); }
function trkMeters() { // GPS distance, or step distance when GPS was missing for a good part of the time
  const T = S.trk, gpsM = T.m, stepM = trkSteps() * stride(), secs = Math.max(1, trkSecs());
  const gap = T.gapMs + (T.state === 'run' && native && !catching && Date.now() - Math.max(T.lastGood, T.since) > (T.quiet ? 45000 : 15000) ? Date.now() - Math.max(T.lastGood, T.since) : 0);
  if (FOOT[T.kind] && stepM > gpsM && (gap / 1000 / secs > 0.3 || GPS_NO[T.gps])) { T.src = 'steps'; return stepM; }
  T.src = 'gps'; return gpsM;
}
async function startMotion() { if (!MotionP || !D.settings.fusion) return; try { const r = await MotionP.start(); S.motionOn = !!r.started; } catch (e) { S.motionOn = false; } }
async function readMotion() {
  if (!S.motionOn || !MotionP) return; try { const m = await MotionP.read(); if (m && m.ready) S.motion = m; } catch (e) {}
}
// ---------- the recorder (1.0.21) ----------
// Every position is written to a file by RouteService (Android), also with the screen off or Breath closed. The app reads that file line by line,
// so nothing is lost: missed lines are read when the app wakes up, and a recording that outlived the app is picked up again (resumeRoute).
const GPS_NO = { denied: 1, off: 1 };
let catching = false, fixOn = null;
async function openTrack(kind) {
  const T = S.trk = newTrack(kind); go('track'); startMotion();
  if (FOOT[kind] && native && D.settings.stepsOn !== false) startSteps();
  if (!real || (!RouteP && !Geo)) { T.gps = 'sim'; updateTrack(); return; }
  if (Notif) { try { const p = await Notif.checkPermissions(); if (p.display !== 'granted') await Notif.requestPermissions(); } catch (e) {} }
  if (RouteP && await gpsReady(true)) return;
  if (RouteP) return;
  try {
    let p = await Geo.checkPermissions();
    if (p.location !== 'granted') p = await Geo.requestPermissions({ permissions: ['location'] });
    if (p.location !== 'granted') { T.gps = 'denied'; updateTrack(); return; }
    T.watch = await Geo.watchPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 2000, interval: 1500, minimumUpdateInterval: 1000 },
      (pos, err) => { if (err || !pos) { if (S.trk) { S.trk.gps = WEBAPP ? webErr(err) : 'weak'; updateTrack(); } return; } const c = pos.coords; feed({ la: c.latitude, lo: c.longitude, acc: c.accuracy, alt: c.altitude, v: c.speed == null ? undefined : c.speed, t: WEBAPP ? Date.now() : pos.timestamp || Date.now() }); });
  } catch (e) { T.gps = 'denied'; updateTrack(); }
}
// Permission, exact position, location switched on: says what is missing and starts listening. True when the phone can give positions.
async function gpsReady(ask) {
  const T = S.trk; if (!T || !RouteP) return false;
  try {
    if (!fixOn) fixOn = RouteP.addListener('fix', onFix);
    let r = await RouteP.state(); if (ask && !r.fine) r = await RouteP.ask();
    if (S.trk !== T) return false;
    T.fine = !!r.fine;
    if (!r.coarse) T.gps = 'denied'; else if (!r.on) T.gps = 'off'; else if (!r.fine) T.gps = 'approx'; else if (T.gps !== 'ok' && T.gps !== 'weak') T.gps = 'wait';
    if (!r.coarse) { updateTrack(); return false; }
    if (!recording()) { const w = await RouteP.warm({ on: true }); if (w && w.last && !T.here) { T.last = [w.last.la, w.last.lo]; if (S.screen === 'track' && !T.pts.length) paintTrackMap(); } }
    updateTrack(); return !GPS_NO[T.gps];
  } catch (e) { T.gps = 'weak'; updateTrack(); return false; }
}
function onFix(f) { const T = S.trk; if (!T) { if (S.gpsTest) { S.gpsTest = f; paintGpsTest(); } return; }
  if (!f.line) { if (!recording()) feed(f); return; }
  if (f.line === T.line + 1 && !catching) { T.line = f.line; feed(f); } else catchUp(); }
// Lines written while the app slept (or jumped over): read them all in order, then draw once.
async function catchUp() {
  const T = S.trk; if (!T || !RouteP || catching || !T.start) return; catching = true;
  try { const L = (await RouteP.lines({ from: T.line })).lines || []; if (S.trk === T) for (const l of L) { T.line++; const f = parseLine(l); if (f && f.k === 'F') feed(f); } } catch (e) {}
  catching = false; if (S.trk === T) { paintTrackMap(); updateTrack(); updateMini(); }
}
function parseLine(l) { const c = String(l || '').split(','); if (c.length < 2) return null; if (c[0] !== 'F') return { k: c[0], t: +c[1] };
  return { k: 'F', t: +c[1], la: +c[2], lo: +c[3], acc: +c[4], v: +c[5], alt: +c[6] > -9000 ? +c[6] : null }; }
// The app was closed (or killed) in the middle of a walk: rebuild it from the file and go on.
async function resumeRoute() {
  if (!RouteP || S.trk) return false; let r; try { r = await RouteP.state(); } catch (e) { return false; }
  if (!r.active || !r.start) return false;
  const L = (await RouteP.lines({ from: 0 })).lines || [], T = S.trk = newTrack(r.kind); T.start = r.start; T.line = L.length; T.gps = 'wait'; T.back = true; T.plan = D.planNow || null;
  if (!fixOn) fixOn = RouteP.addListener('fix', onFix);
  catching = true; T.state = 'pause'; let last = r.start;
  for (const l of L) { const f = parseLine(l); if (!f) continue; if (f.k === 'R') { if (T.state !== 'run') { T.state = 'run'; T.since = f.t; T.brk = true; T.lastGood = f.t; } } else if (f.k === 'P') { if (T.state === 'run') { T.acc += Math.max(0, f.t - T.since); T.state = 'pause'; T.brk = true; } } else { last = Math.max(last, f.t); feed(f); } }
  catching = false; T.steps = FOOT[T.kind] ? Math.round(T.m / stride()) : 0; T.stepBase = null;
  if (T.state === 'run' && !r.running && Date.now() - last > 20 * 6e4) { T.acc += Math.max(0, last - T.since); T.state = 'pause'; T.brk = true; RouteP.pause({}).catch(() => {}); }   // it stopped long ago: keep what is there
  else if (!r.running) RouteP.revive().catch(() => {});
  startMotion(); if (FOOT[T.kind]) startSteps(); go('track'); toast(t('trkBackT')); return true;
}
function feed(f) {   // one position: { la, lo, acc, t, alt }
  const T = S.trk; if (!T) return; const t0 = f.t || Date.now();
  T.accM = f.acc; T.here = { la: f.la, lo: f.lo, acc: f.acc }; if (!catching) T.waitAt = 0;
  if (T.gps !== 'approx' || f.acc <= 50) T.gps = f.acc > 30 ? 'weak' : 'ok';
  if (f.acc > 50) { drawHere(); updateTrack(); return; }                       // too vague for the route, but still worth showing where you are
  if (!T.kf) T.kf = new Kalman(Q[T.kind] || 3);
  // Sensor fusion: when the accelerometer says the phone is still, trust the old position and
  // ignore GPS wander; when it says we are moving or turning, let the filter follow more freely.
  const mo = catching || Date.now() - t0 > 6000 || (S.motion && S.motion.still && f.v > 0.7) ? null : S.motion;   // GPS itself measures speed: that beats a phone lying still on handlebars             // the sensor speaks about now, not about lines written while the app slept
  T.kf.q = Q[T.kind] || 3;
  if (mo) { const base = Q[T.kind] || 3; T.kf.q = mo.still ? base * 0.15 : base * (0.55 + 0.9 * (mo.motion || 0) + Math.min(1.2, (mo.turning || 0) * 0.8)); }
  const was = T.here;
  T.kf.step(f.la, f.lo, f.acc, t0);
  const p = { la: T.kf.la, lo: T.kf.lo, t: t0, a: Math.round(f.acc) }; T.here = { la: p.la, lo: p.lo, acc: f.acc };
  if (T.state === 'auto') { const lp = T.pts[T.pts.length - 1]; if (lp && hav(lp, p) > 12) { T.state = 'run'; T.since = Date.now(); T.brk = true; T.lastMove = Date.now(); markRoute(); speak(t('autoResumed')); } }
  if (T.state !== 'run') { drawHere(); updateTrack(); return; }
  (T.raw || (T.raw = [])).push({ la: f.la, lo: f.lo, t: t0, acc: f.acc, v: f.v, still: !!(mo && mo.still), gap: T.brk });   // for finalPath()
  if (f.acc <= 30) { const from = Math.max(T.lastGood, T.since); const w = t0 - from; T.quiet = w > 15000 && w < 45000 && !!was && hav(was, p) < 60;   // sitting still: the phone asks GPS only every 30 s (StillGuard.java); that is no lost signal
    if (w > 15000 && !T.quiet) T.gapMs += w; T.lastGood = Math.max(T.lastGood, t0); }
  if (f.alt != null) { if (T.alt == null) T.alt = f.alt; else if (f.alt - T.alt > 4) { T.gain += f.alt - T.alt; T.alt = f.alt; } else if (T.alt - f.alt > 4) T.alt = f.alt; }
  const prev = T.pts[T.pts.length - 1];
  if (!prev || T.brk) { if (prev) p.gap = 1; T.pts.push(p); T.brk = false; paintRoute(); return; }
  const d = hav(prev, p), dt = Math.max(1, (p.t - prev.t) / 1000);
  if (mo && mo.still && d < 25) { T.zupt = (T.zupt || 0) + 1; drawHere(); updateTrack(); return; }   // zero-velocity update: phone isn't moving
  if (d < Math.max(8, 3 * Math.sqrt(T.kf.v))) { drawHere(); updateTrack(); return; }   // still within the noise: don't add distance
  const v = d / dt;
  if (v > KMH_CAP[T.kind] / 3.6) { T.skipped += d; p.gap = 1; T.pts.push(p); paintRoute(); return; }
  if (v > 0.6) { T.lastMove = t0; T.mv = (T.mv || 0) + Math.min(dt, 60); }   // moving time out of the points themselves: with the screen off nothing ticks once a second
  T.m += d; p.v = v; T.pts.push(p); paintRoute();
}
// the notification's clock and the file follow pause / go on
function markRoute() { const T = S.trk; if (!RouteP || !T || !T.start) return; const base = Date.now() - T.acc - (T.state === 'run' ? Date.now() - T.since : 0); (T.state === 'run' ? RouteP.resume({ base }) : RouteP.pause({ base })).catch(() => {}); }
const trkSegs = (T) => { const o = []; let c = []; for (const p of T.pts) { if (p.gap && c.length) { o.push(c); c = []; } c.push([p.la, p.lo, p.v || 1.4]); } if (c.length) o.push(c); return o; };
const paintRoute = () => { drawHere(true); updateTrack(); };
function drawHere(route) { const T = S.trk; if (catching || !T || S.screen !== 'track') return; if (S.plan) { planSeen(); return; } if (!mapsOn()) { if (route) { const el = document.getElementById('tMap'); if (el) el.innerHTML = routeSvg(T.pts.map((p) => [p.la, p.lo, p.v])); } return; }
  BMap.update(Object.assign({ here: T.here }, route ? { routes: planLine(T).concat({ segs: trkSegs(T) }) } : {})); }
function paintTrackMap() { const T = S.trk; if (!T || S.screen !== 'track') return; if (S.plan) { planSeen(); return; } if (mapsOn() && BMap.cur && BMap.cur.key === 'track' && (T.here || !T.last)) drawHere(true); else makeTrackMap(); }
function trkTick() { // once a second while running: GPS gap time, pace history, demo movement
  const T = S.trk; if (!T || T.state !== 'run') return;
  const now = Date.now(); T.lastTick = now;
  if (native && RouteP && T.start && now - (T.pollAt || 0) > 20000) { T.pollAt = now; if (now - (T.lastGood || 0) > 15000) catchUp(); }
  if (T.gps === 'sim' || !real) { const v = KINDS[T.kind].sim / 3.6; T.m += v; T.simA += 0.035; if (T.kind === 'hike' || T.kind === 'mtb') T.gain += 0.12;
    const base = { la: 45.0625, lo: 7.6625 }, p = { la: base.la + Math.sin(T.simA) * 0.004 + T.simA * 0.0004, lo: base.lo + Math.cos(T.simA * 1.3) * 0.005, t: now, v };
    const prev = T.pts[T.pts.length - 1]; T.pts.push(p); T.here = { la: p.la, lo: p.lo, acc: 5 }; drawHere(true); }
  readMotion();
  T.hist.push([now, trkMeters()]); while (T.hist.length && now - T.hist[0][0] > 60000) T.hist.shift();
  if (!real) T.mv = (T.mv || 0) + 1;
  if (native && D.settings.autopause && (T.kind === 'run' || isRide(T.kind)) && trkSecs() > 30 && now - (T.lastMove || T.since) > 12000 && (!S.motion || S.motion.still || S.motion.motion < 0.12)) {
    T.acc += now - T.since; T.state = 'auto'; markRoute(); speak(t('autoPaused')); updateTrack(); return; }
  spokenUpdate(T); suggestKind(T);
}
function spokenUpdate(T) {
  if (!D.settings.voiceUpdates || !TTS) return; const step = isRide(T.kind) ? 2000 : 1000, m = trkMeters(), n = Math.floor(m / step);
  if (n > (T.spoken || 0)) { T.spoken = n; const secs = trkSecs();
    speak(isRide(T.kind) ? tf('spokenRide', { km: num(n * step / 1000), v: num(m / 1000 / (secs / 3600), 1) }) : tf('spokenFoot', { km: num(n), pace: paceTxt(secs, m) })); }
}
function suggestKind(T) {
  const secs = trkSecs(); if (secs < 90 || T.sugDone || T.sug || Math.floor(secs) % 15) return;
  const kmh = trkMeters() / 1000 / (secs / 3600), spm = FOOT[T.kind] && native && T.stepBase != null ? trkSteps() / (secs / 60) : null; let k = null;
  if (kmh > 11 && (spm === null || spm < 50)) k = T.kind === 'mtb' ? null : 'bike';
  else if (kmh > 7.5 && kmh < 20 && (spm === null || spm > 135)) k = 'run';
  else if (kmh > 1.5 && kmh < 6.5 && (T.kind === 'run' || isRide(T.kind)) && T.kind !== 'wheel') k = 'walk';
  if ((k === 'walk' || T.kind === 'walk') && T.gain / (secs / 3600) > 250) k = 'hike';
  if (k && k !== T.kind) { T.sug = k; const el = document.getElementById('tSug'); if (el) { el.style.display = ''; el.querySelector('b').textContent = tf('sugText', { k: t(k) }); } }
}
function paceTxt(secs, m) { if (m < 30) return '–'; const p = secs / 60 / (m / 1000); if (p > 60) return '–'; const mm = Math.floor(p), ss = Math.round((p - mm) * 60);
  return num(mm) + ':' + (ss < 10 ? num(0) : '') + num(ss === 60 ? 59 : ss); }
function trkStart() { const T = S.trk; let first = false; if (T.state === 'auto') { T.state = 'pause'; } if (T.state === 'run') { T.acc += Date.now() - T.since; T.state = 'pause'; T.brk = true; }
  else { if (!T.start) { first = true; T.start = Date.now(); T.stepBase = D.steps.last || null; } else if (T.stepBase != null && D.steps.last) { T.steps = trkSteps(); T.stepBase = D.steps.last - T.steps; }
    T.since = Date.now(); T.lastTick = 0; T.lastGood = first && T.gps === 'ok' ? Date.now() : T.lastGood || Date.now(); T.lastMove = Date.now(); T.state = 'run'; T.brk = true; haptic(); keepAwake(true);
    if (T.kf && T.here && T.here.acc <= 30 && (T.gps === 'ok' || T.gps === 'weak') && first) { T.pts.push({ la: T.kf.la, lo: T.kf.lo, t: Date.now() }); T.brk = false; } }   // the route starts right where you stand
  if (first && RouteP && native) { T.line = 1; RouteP.start({ kind: T.kind, start: T.start, title: tf('recTitle', { k: t(T.kind) }), text: t('bgMsg'), stillT: t('stillT'), stillB: t('stillB'), every: D.settings.saver ? 4000 : 1000 }).catch((e) => { T.err = String((e && e.message) || e); if (S.trk === T) { gpsReady(true).then((ok) => { if (ok) RouteP.start({ kind: T.kind, start: T.start, title: tf('recTitle', { k: t(T.kind) }), text: t('bgMsg') }).catch(() => {}); }); } }); }
  else if (native) markRoute();
  if (first) twinPing(true);
  if (first && S.screen === 'track') render(true); drawHere(true); updateTrack(); }
async function stopWatch(T) { if (MotionP && S.motionOn) { try { await MotionP.stop(); } catch (e) {} S.motionOn = false; S.motion = null; }
  if (!T) return; if (RouteP) { try { await RouteP.warm({ on: false }); await RouteP.stop(); } catch (e) {} } if (T.watch && Geo) { try { await Geo.clearWatch({ id: T.watch }); } catch (e) {} } }
// recorded by mistake (the other phone does it): nothing is kept
async function dropTrack() { const T = S.trk; D.planNow = null; planQuiet(); twinPing(false); keepAwake(false); await stopWatch(T); S.trk = null; trkPics(null); save(); go('home'); }
// At the end the whole route is worked out once more, now that it is known what came after every moment (path.js). Only when the answer is close to the one
// seen while walking: a ride in a car in between, or a distance taken from steps, stays as it was.
function finalPath(T) {
  if (!real || T.gps === 'sim' || !window.Path || T.src === 'steps' || T.skipped > 0 || !T.raw || T.m < 100) return;
  let r = null; try { r = Path.smooth(T.raw, T.kind); } catch (e) {} if (!r || r.pts.length < 5 || Math.abs(r.m - T.m) > Math.max(60, T.m * 0.2)) return;
  T.live = T.m; T.m = r.m; T.pts = r.pts.map((p) => ({ la: p[0], lo: p[1], t: p[2], v: p[3], a: 6, gap: p[4] || 0 }));
}
async function trkFinish() {
  const T = S.trk; if (!T) return; if (T.state === 'run') { if (RouteP) await catchUp(); T.acc += Date.now() - T.since; T.state = 'pause'; }
  D.planNow = null; planQuiet(); await stopWatch(T);
  trkMeters(); finalPath(T); const secs = T.acc / 1000, meters = trkMeters(), steps = trkSteps();
  if ((!real || T.gps === 'sim' ? secs < 10 && meters < 20 : meters < TINY_HAND * 1000 && !(D.trkPh || []).length)) { S.trk = null; trkPics(null); toast(t('tooShort')); go('home'); return; }
  const km = meters / 1000, before = level();
  const a = { id: Date.now().toString(36), kind: T.kind, km, secs, moving: Math.round(Math.min(secs, T.src === 'steps' ? steps / STEP_MIN * 60 : T.mv || 0)), co2: 0, ts: T.start || Date.now(), end: Date.now(), skippedKm: T.skipped / 1000, sim: !real || T.gps === 'sim', gain: Math.round(T.gain), steps, src: T.src || 'gps',
    pts: simplify(T.pts.map((p) => [+p.la.toFixed(5), +p.lo.toFixed(5), p.v ? +p.v.toFixed(1) : 0])) };
  if (a.pts.length < 2 && !a.sim) a.noMap = GPS_NO[T.gps] || T.gps === 'approx' ? T.gps : 'weak';   // so the page can say why there is no map
  // the everyday way: marked as such, with the answer of last time (it can be changed on the next page)
  if (T.plan && T.plan.daily) { a.commute = true; a.dw = T.plan.daily; if (D.daily && D.daily.car) a.car = D.daily.car; } a.co2 = carCo2(a);
  const pts = Math.round(km * PTS_PER_KM[T.kind]);
  const track = T.pts.map((p) => [p.la, p.lo, p.t, p.a || 8, p.gap || 0]);
  trkPics(a); D.acts.push(a); keepRoutes([a]); addPoints(pts); if (WEBAPP) { keepAwake(false); D.stepHist[today()] = webSteps(); } save(); Cloud.enabled && Cloud.queue(a); twinDone(a, track, T);
  checkMissions(); const fresh = checkBadges();
  S.sum = { a, pts, fresh, levelUp: level() > before ? level() : 0 }; S.trk = null;
  S.upN = 0; go('summary'); confetti(); haptic('success'); if (window.Tree) setTimeout(() => Tree.react('saved'), 1200); cloudSync(); updateSoil(); scheduleReminders(false);
}
// Fewer points, same shape (Douglas-Peucker): 3 m tolerance, coarser only when a route is still very long.
function simplify(P, max) { max = max || 700; if (P.length < 3) return P; let tol = 3, out = P;
  const kLa = 110540, kLo = 111320 * Math.cos(P[0][0] * Math.PI / 180);
  do { const keep = new Uint8Array(P.length), st = [[0, P.length - 1]]; keep[0] = keep[P.length - 1] = 1;
    while (st.length) { const [i, j] = st.pop(), ax = P[i][1] * kLo, ay = P[i][0] * kLa, bx = P[j][1] * kLo - ax, by = P[j][0] * kLa - ay, L = bx * bx + by * by; let mx = 0, at = -1;
      for (let k = i + 1; k < j; k++) { const px = P[k][1] * kLo - ax, py = P[k][0] * kLa - ay, u = L ? Math.max(0, Math.min(1, (px * bx + py * by) / L)) : 0, d = Math.hypot(px - u * bx, py - u * by); if (d > mx) { mx = d; at = k; } }
      if (mx > tol) { keep[at] = 1; st.push([i, at], [at, j]); } }
    out = P.filter((q, i) => keep[i]); tol *= 1.6; } while (out.length > max); return out; }
const recording = () => !!(S.trk && S.trk.start && S.trk.state !== 'idle');
// While recording, closing the tracker only minimises it: the walk goes on and a live bar stays on top of every screen (1.0.18)
function trkClose() { if (recording()) { go('home'); return; } keepAwake(false); D.planNow = null; planQuiet(); stopWatch(S.trk); S.trk = null; go('home'); }
function vMini() { if (!recording() || S.screen === 'track' || S.screen === 'ob') return ''; const T = S.trk, K = KINDS[T.kind], run = T.state === 'run';
  if (S.miniS) return `<button class="mini sm c-${K.c}" data-a="mini-big" aria-label="${t('miniBig')}"><span class="mini-dot${run ? ' on' : ''}"></span>${ic(K.ic, 20)}<b id="miniT">${clock(trkSecs())}</b><span id="miniK" class="sr"></span></button>`;
  return `<div class="mini c-${K.c}" role="region" aria-label="${t('trkBack')}"><button class="mini-open" data-a="trk-open"><span class="mini-dot${run ? ' on' : ''}"></span>${ic(K.ic, 18)}<b id="miniT">${clock(trkSecs())}</b><span id="miniK">${num(trkMeters() / 1000, 2)} ${t('km')}</span></button>
   <button class="mini-btn" data-a="trk-go" aria-label="${t(run ? 'pause' : 'resume')}">${ic(run ? 'pause' : 'play', 18)}</button><button class="mini-btn mini-s" data-a="mini-small" aria-label="${t('miniSmall')}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 6l6 6-6 6M13 6l6 6-6 6"/></svg></button></div>`; }
// 1.0.50 (his wish): on an iPhone the bar lay over the back button. Pulled from left to right it becomes a tab at the right edge, in the middle of the height, where no page has a button; a tap brings it back.
let mp = null;
document.addEventListener('touchstart', (e) => { const m = e.touches.length === 1 && e.target.closest && e.target.closest('.mini:not(.sm)'); mp = m ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0 } : null; }, { passive: true });
document.addEventListener('touchmove', (e) => { if (!mp) return; const q = e.touches[0]; mp.dx = q.clientX - mp.x; if (Math.abs(q.clientY - mp.y) > 40 && mp.dx < 40) { mp.dx = 0; } const el = document.querySelector('.mini:not(.sm)'); if (el) el.style.transform = mp.dx > 6 ? `translateX(${mp.dx}px)` : ''; }, { passive: true });
const miniEnd = (e) => { if (!mp) return; const go = e.type === 'touchend' && mp.dx > 60, moved = mp.dx > 10; mp = null; const el = document.querySelector('.mini:not(.sm)'); if (el) el.style.transform = ''; if (moved && e.cancelable) e.preventDefault(); if (go) A['mini-small'](); };   // preventDefault: the pull is not also a tap on the bar
document.addEventListener('touchend', miniEnd, { passive: false }); document.addEventListener('touchcancel', miniEnd, { passive: false });
function updateMini() { const a = document.getElementById('miniT'), b = document.getElementById('miniK'); if (!a || !recording()) return; a.textContent = clock(trkSecs()); b.textContent = num(trkMeters() / 1000, 2) + ' ' + t('km'); }
// What stands between you and a map, said on the recording screen itself, with the button that solves it
function gpsWhy(T) { if (!real || !T || T.gps === 'sim') return ''; if (T.gps === 'denied' || T.gps === 'off' || T.gps === 'approx') return T.gps; return !T.pts.length && T.waitAt && Date.now() - T.waitAt > 25000 ? 'sky' : ''; }
function paintGpsHelp(T) { const el = document.getElementById('tHelp'); if (!el) return; const w = gpsWhy(T); if (el.dataset.w === w) return; el.dataset.w = w; el.style.display = w ? '' : 'none'; if (w) el.innerHTML = `<div class="grow"><b>${t('gh_' + w)}</b><div class="mut">${t('gh_' + w + 'H')}</div></div>${w === 'sky' ? '' : `<button class="btn sm" data-a="gps-fix" data-v="${w}">${t(w === 'off' ? 'ghOn' : 'ghAllow')}</button>`}`; }
// "Allow all the time" is explained before Android asks for it
const vBgAsk = () => sheet('bg-x', `<div class="row" style="gap:12px"><div class="icon">${ic('map', 22)}</div><h3 class="grow">${t('bgT')}</h3></div><p style="margin:0;line-height:1.7">${t('bgP')}</p><div class="tint" style="line-height:1.7"><b>${t('bgHow')}</b></div><div class="mut">${t('bgPriv')}</div><button class="btn" data-a="bg-go">${t('next')}</button>`);
async function autoGpsOn() { try { const r = await AutoDet.setGps({ on: true }); S.gpsOk = !!r.granted; D.settings.autoGps = !!r.granted; if (!r.granted) { toast(t('autoGpsDenied')); AutoDet.setGps({ on: false }).catch(() => {}); } else { D.settings.auto = true; toast(t('autoGpsOn')); startAuto(true); } } catch (e) { D.settings.autoGps = false; toast(t('autoGpsDenied')); } save(); if (S.meSub === 'gps') loadGpsState(); render(true); }
async function gpsFix(w) { if (WEBAPP && S.trk && !recording()) { const k = S.trk.kind; await stopWatch(S.trk); await openTrack(k); render(true); if (S.trk && S.trk.gps === 'denied') toast(t('webLoc')); return; } if (!RouteP) return; try { if (w === 'off') await RouteP.turnOn(); else if (w === 'battery') await RouteP.batteryPage(); else { const r = await RouteP.ask(); if (!r.fine) openSettings('app'); } } catch (e) {} if (S.trk) gpsReady(false); if (S.meSub === 'gps') loadGpsState(); }
async function loadGpsState() { if (!RouteP) { S.gpsSt = { web: 1 }; return; } try { S.gpsSt = await RouteP.state(); S.gpsOk = !!S.gpsSt.bg; } catch (e) { S.gpsSt = { err: String(e.message || e) }; } if (S.meSub === 'gps') render(true); }
// Settings → map check: every condition with a tick, and a live test that shows your dot on the map
function vGps() { const G = S.gpsSt, F = S.gpsTest && S.gpsTest !== 'wait' ? S.gpsTest : null; if (!native) return `${subHead(t('gpsPage'))}<div class="card mut">${t('mapAppOnly')}</div>`;
  const row = (ok, k, fix) => `<div class="row" style="padding:12px 0;border-bottom:1px solid var(--line);align-items:flex-start"><span class="tick${ok ? ' on' : ''}" style="${ok ? '' : 'border-color:var(--pink);color:var(--pink-d)'}">${ic(ok ? 'check' : 'x', 15)}</span><div class="grow"><b>${t('gc_' + k)}</b>${ok ? '' : `<div class="mut">${t('gc_' + k + 'H')}</div>`}</div>${ok || !fix ? '' : fix}</div>`, b = (v) => `<button class="btn sm" data-a="gps-fix" data-v="${v}">${t('ghAllow')}</button>`;
  return `${subHead(t('gpsPage'))}<p class="mut" style="margin:0">${t('gpsPageH')}</p>
  ${!G ? '<div class="skel" style="height:160px"></div>' : `<div class="card col" style="gap:0;padding:6px 18px">${row(G.fine, 'exact', b('denied'))}${row(G.on, 'on', b('off'))}${row(G.bg && D.settings.autoGps, 'auto', `<button class="btn sm" data-a="autogps">${t('ghAllow')}</button>`)}${G.battery ? row(true, 'battery') : G.restricted ? row(false, 'batteryX', b('battery')) : `<div class="row" id="gcNote" style="padding:12px 0;align-items:flex-start"><span class="tick">${ic('info', 15)}</span><div class="grow"><b>${t('gc_batteryN')}</b><div class="mut" style="line-height:1.7">${t('gc_batteryNH')}</div></div><button class="btn sm soft" data-a="gps-fix" data-v="battery">${t('open')}</button></div>`}</div>
  <div class="card col"><b>${t('gpsTest')}</b><div class="map" id="gMap" style="height:260px"></div><div id="gTxt" class="mut" role="status">${gpsTestTxt()}</div><button class="btn" data-a="gps-test" ${S.gpsTest === 'wait' ? 'disabled' : ''}>${ic('aim', 18)}${t('gpsTestBtn')}</button></div>
  <button class="btn line" data-a="gps-copy">${ic('copy', 18)}${t('pd_copy')}</button>`}`; }
const gpsTestTxt = () => S.gpsTest === 'wait' ? t('gps_wait') : S.gpsTest ? tf('gpsTestOk', { m: num(Math.round(S.gpsTest.acc)) }) : t('gpsTestH');
async function gpsTestGo() { if (!RouteP) return; S.gpsTest = 'wait'; S.gpsT0 = Date.now(); render(true); if (!fixOn) fixOn = RouteP.addListener('fix', onFix); const r = await RouteP.ask().catch(() => ({})); if (!r.coarse) { S.gpsTest = null; toast(t('gh_denied')); return loadGpsState(); } await RouteP.warm({ on: true }).catch(() => {});
  setTimeout(() => { if (!S.trk) RouteP.warm({ on: false }).catch(() => {}); if (S.gpsTest === 'wait') { S.gpsTest = null; toast(t('gh_skyH')); } S.gpsDone = Date.now(); if (S.meSub === 'gps') render(true); }, 45000); }
function paintGpsTest() { const f = S.gpsTest, el = document.getElementById('gMap'), x = document.getElementById('gTxt'); if (!el || !f || f === 'wait') return; if (!S.gpsFirst) S.gpsFirst = Math.round((Date.now() - S.gpsT0) / 1000); if (x) x.textContent = gpsTestTxt(); if (!mapsOn()) return; const h = { la: f.la, lo: f.lo, acc: f.acc }; if (BMap.cur && BMap.cur.key === 'gps' && el.contains(BMap.cur.box)) BMap.update({ here: h }); else BMap.show(el, { key: 'gps', look: mapLook(), live: true, routes: [], here: h, colorOf: speedColor, onfail: mapFail(el, () => '') }); }
const gpsReport = () => 'Breath ' + VERSION + '\n' + JSON.stringify(Object.assign({}, S.gpsSt, { autoGps: !!D.settings.autoGps, test: S.gpsTest && S.gpsTest.acc ? { acc: Math.round(S.gpsTest.acc), src: S.gpsTest.src, first: S.gpsFirst } : S.gpsTest, map: window.BMap ? { gl: BMap.canGL(), err: BMap.lastError } : null, withMap: D.acts.filter((a) => (a.pts || []).length > 1).length, acts: D.acts.length }), null, 1);
const mapNeed = () => native && !isYoung() && D.settings.auto && (!D.settings.autoGps || S.gpsOk === false) && D.acts.some((a) => a.auto && !a.gps && a.ts > Date.now() - 2 * 864e5);
const gpsLook = () => { if (AutoDet && AutoDet.gpsState && !IOS) AutoDet.gpsState().then((r) => { if (S.gpsOk !== !!r.granted) { S.gpsOk = !!r.granted; if (S.screen === 'home' || S.meSub) render(true); } }).catch(() => {}); };
const mapCard = () => { if (!native || !D.settings.auto || (D.settings.autoGps && S.gpsOk !== false) || D.mapCardOff === today()) return ''; if (D.mapCardOff && D.acts.filter((a) => a.ts > Date.now() - 3 * 864e5 && a.auto && !a.gps).length < 1) return '';
  return `<div class="card col c-green" style="gap:10px"><div class="row" style="align-items:flex-start;gap:12px"><div class="icon">${ic('map', 22)}</div><div class="grow"><b>${t('mapCardT')}</b><div class="mut">${t('mapCardH')}</div></div><button class="icon" data-a="mapcard-x" aria-label="${t('close')}" style="background:none;color:var(--mut)">${ic('x', 18)}</button></div><button class="btn" data-a="autogps">${ic('route', 18)}${t('mapCardBtn')}</button></div>`; };
function updateTrack() {
  const T = S.trk; if (!T || S.screen !== 'track') return;
  const secs = trkSecs(), m = trkMeters(), km = m / 1000, ride = isRide(T.kind);
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('tSteps', num(trkSteps())); set('tDist', num(km, 2)); set('tTime', clock(secs)); set('tCo2', num(km * CO2_PER_KM, 2)); set('tGain', num(T.gain) + ' m');
  const h = T.hist, w = h.length > 1 ? [h[0], h[h.length - 1]] : null, dm = w ? w[1][1] - w[0][1] : 0, ds = w ? (w[1][0] - w[0][0]) / 1000 : 0;
  if (ride) { set('tPace', secs > 5 ? num(km / (secs / 3600), 1) : '–'); set('tNow', ds > 10 ? num(dm / 1000 / (ds / 3600), 1) : '–'); }
  else { set('tPace', paceTxt(secs, m)); set('tNow', ds > 10 && dm > 10 ? paceTxt(ds, dm) : '–'); }
  const ub = document.getElementById('tUp'); if (ub) { const p = T.up || (T.up = upPlan()), same = p.ride === ride, d = p.done + secs / 60; ub.style.display = same && p.why !== 'rest' ? '' : 'none'; ub.querySelector('i').style.width = Math.min(100, d / p.goal * 100) + '%'; ub.querySelector('span').textContent = d >= p.goal ? tf('upDone', { n: num(p.goal) }) : tf('upLeft', { l: num(Math.ceil(p.goal - d)), n: num(p.goal) });
    if (same && d >= p.goal && p.done < p.goal && !T.upSaid) { T.upSaid = true; toast(tf('upDone', { n: num(p.goal) })); haptic('success'); } }
  set('tSrc', T.src === 'steps' ? t('srcSteps') : t('srcGps'));
  const g = T.gps === 'ok' ? tf('gpsOk', { m: num(Math.round(T.accM || 0)) }) : t('gps_' + T.gps); paintGpsHelp(T);
  set('tGps', T.state === 'auto' ? t('autoPausedShort') : g); set('tBtn', T.state === 'run' ? t('pause') : T.state === 'pause' || T.state === 'auto' ? t('resume') : t('start'));
  const b = document.getElementById('tBtn'); if (b) b.className = 'btn grow ' + (T.state === 'run' ? 'soft' : '');
  const f = document.getElementById('tFin'); if (f) f.disabled = !T.start;
  const ch = document.getElementById('tKinds'); if (ch) ch.style.display = T.start ? 'none' : '';
  const sk = document.getElementById('tSkip'); if (sk) sk.textContent = T.skipped > 30 ? tf('skipped', { km: num(T.skipped / 1000, 2) }) : '';
  planTick();
}
