// Breath 1.0.1 — app logic. Plain JS, no build step. Texts live in i18n.js.
{
const VERSION = (window.BREATH_CONFIG || {}).version || '1.0.1';
const app = document.getElementById('app');
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const plug = (n) => { if (!native) return null; try { return Cap.Plugins[n] || Cap.registerPlugin(n); } catch (e) { return null; } };
const Geo = plug('Geolocation'), Notif = plug('LocalNotifications'), Hap = plug('Haptics'),
  Share = plug('Share'), FS = plug('Filesystem'), AppP = plug('App'), Steps = plug('StepCounter');
const CO2_PER_KM = 0.17;                       // kg CO2 avoided vs an average car
const KMH_CAP = { walk: 12, run: 25, bike: 45 }; // faster segments are not counted (anti-cheat)
const PTS_PER_KM = { walk: 10, run: 10, bike: 4 };
const LEVELS = [0, 100, 300, 700, 1500, 3000];
const KEY = 'breath.v1';

// ---------- data ----------
function defaults() {
  return {
    lang: (navigator.language || '').startsWith('fa') ? 'fa' : 'en',
    profile: { name: '', sex: '', age: '', goalSteps: 6000, focus: '', offer: null, want: null, onboarded: false },
    settings: { theme: 'happy', playful: null, remind: true, remindAt: '18:00', water: false, saver: false, showLb: null, ghost: true, stepsOn: false, shareGuardian: false },
    acts: [], stepHist: {}, steps: { date: '', base: 0, last: 0, today: 0 },
    points: 0, breaths: [], missionsDone: {}, goalDays: {}, cheersSent: [], reports: [], badges: {},
    cloud: { token: '', refresh: '', exp: 0, uid: '', code: '', queue: [] }
  };
}
const D = (() => {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const b = defaults(); if (!d) return b;
  for (const k of Object.keys(b)) if (d[k] === undefined) d[k] = b[k];
  d.profile = Object.assign(b.profile, d.profile); d.settings = Object.assign(b.settings, d.settings); d.cloud = Object.assign(b.cloud, d.cloud);
  return d;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { pruneRoutes(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e2) {} } };
function pruneRoutes() { D.acts.slice(0, -20).forEach((a) => { delete a.pts; }); D.reports.slice(0, -8).forEach((r) => { delete r.thumb; }); }
Cloud.init(D, save);

// ---------- ui state ----------
const S = { screen: D.profile.onboarded ? 'home' : 'ob', ob: 0, obEdit: false, insTab: 'ranks', range: 'week', scoreOpen: false,
  breathe: false, bt: 0, toast: '', trk: null, sum: null, report: null, cheerFor: null, board: null, circle: null, cheersIn: null,
  confirmDel: false, stepsState: native ? 'off' : 'demo', busy: false, joinMsg: '', shareImg: null };
let map = null, mapLayer = null, toastTimer = null;

// ---------- helpers ----------
const t = (k) => (I18N[D.lang] && I18N[D.lang][k] !== undefined ? I18N[D.lang][k] : (I18N.en[k] !== undefined ? I18N.en[k] : k));
const tf = (k, o) => t(k).replace(/\{(\w+)\}/g, (m, x) => (o[x] !== undefined ? o[x] : m));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d) => { let s = Number(n || 0).toFixed(d || 0); const p = s.split('.'); s = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : '');
  if (D.lang === 'fa') s = s.replace(/[0-9]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'[+c]).replace(/,/g, '٬').replace(/\./g, '٫'); return s; };
const dk = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const today = () => dk(Date.now());
const daysAgo = (n) => dk(Date.now() - n * 864e5);
const clock = (secs) => { secs = Math.max(0, Math.round(secs)); const h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60), s = secs % 60;
  return (h ? num(h) + ':' + (m < 10 ? num(0) : '') : '') + num(m) + ':' + (s < 10 ? num(0) : '') + num(s); };
const isYoung = () => D.profile.age === 'u13' || D.profile.age === '13-17';
const playful = () => (D.settings.playful === null ? isYoung() : D.settings.playful);
const showLb = () => (D.settings.showLb === null ? !isYoung() : D.settings.showLb);
const haptic = (type) => { try { if (Hap) type === 'success' ? Hap.notification({ type: 'SUCCESS' }) : Hap.impact({ style: 'MEDIUM' }); } catch (e) {} };
function toast(msg) { S.toast = msg; clearTimeout(toastTimer); paintToast(); toastTimer = setTimeout(() => { S.toast = ''; paintToast(); }, 2600); }
function paintToast() { let el = document.getElementById('toast'); if (!S.toast) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); app.appendChild(el); } el.textContent = S.toast; }
function confetti() { const c = document.createElement('div'); c.className = 'conf'; const cols = ['#22C55E', '#EC4899', '#8B5CF6', '#FBBF24', '#38BDF8', '#86EFAC'];
  for (let i = 0; i < 46; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length];
    p.style.animationDelay = (Math.random() * 0.6) + 's'; p.style.transform = 'rotate(' + (Math.random() * 180) + 'deg)'; c.appendChild(p); }
  app.appendChild(c); setTimeout(() => c.remove(), 3400); }

const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M10 22l2-6 3 3v3M8 12l3-4 4 2 2 3M11 8l-1 6"/>',
  run: '<circle cx="15" cy="4" r="2"/><path d="M5 21l4-5 3 2 1-5 4 2M9 10l3-3 3 1"/>',
  bike: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-8h5l3 8M10 8l2 8"/>',
  leaf: '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7"/>', flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 2 3 4"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8"/>', check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>',
  pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>', drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  wrench: '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2.5 2.5 0 0 1-3.5-3.5l9-9A4 4 0 0 0 14 6z"/>', users: '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M15 20a4.5 4.5 0 0 1 7-3.7"/>',
  gift: '<rect x="4" y="10" width="16" height="10" rx="3"/><path d="M3 10h18v-3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0"/>', play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'
};
const ic = (n, s) => `<svg aria-hidden="true" width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

// ---------- derived numbers ----------
function actsSince(days) { const from = Date.now() - days * 864e5; return D.acts.filter((a) => a.ts >= from); }
const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
function stepsToday() { return native ? (D.steps.date === today() ? D.steps.today : 0) : 3240; }
function dayKm(key) { return sum(D.acts.filter((a) => dk(a.ts) === key), (a) => a.km); }
function activeDay(key) { return D.acts.some((a) => dk(a.ts) === key) || !!D.goalDays[key]; }
function streak() { let n = 0, i = activeDay(today()) ? 0 : 1; while (activeDay(daysAgo(i))) { n++; i++; } return n; }
function level() { let l = 0; LEVELS.forEach((v, i) => { if (D.points >= v) l = i; }); return l; }
function earth() {
  const wk = actsSince(7), km = sum(wk, (a) => a.km), co2 = km * CO2_PER_KM;
  let days = 0; for (let i = 0; i < 7; i++) if (activeDay(daysAgo(i))) days++;
  const circle = (S.circle || []).length, cheers = D.cheersSent.filter((x) => x > Date.now() - 7 * 864e5).length,
    reps = D.reports.filter((r) => r.ts > Date.now() - 7 * 864e5).length;
  const parts = { dist: Math.min(40, km / 15 * 40), co2: Math.min(25, co2 / 2.5 * 25), freq: Math.min(20, days / 5 * 20), comm: Math.min(15, circle * 5 + cheers * 2 + reps * 3) };
  return { score: Math.round(parts.dist + parts.co2 + parts.freq + parts.comm), parts, km, co2, days };
}
function addPoints(n) { const before = level(); D.points += n; save(); if (level() > before) { S.levelUp = level(); } }

// ---------- missions ----------
const MISSIONS = {
  walk1: () => sum(D.acts.filter((a) => dk(a.ts) === today()), (a) => a.km) >= 1,
  breathe: () => D.breaths.some((b) => dk(b) === today()),
  half: () => stepsToday() >= D.profile.goalSteps / 2,
  goal: () => stepsToday() >= D.profile.goalSteps,
  bike: () => D.acts.some((a) => a.kind === 'bike' && dk(a.ts) === today()),
  cheer: () => D.cheersSent.some((x) => dk(x) === today()),
  report: () => D.reports.some((r) => dk(r.ts) === today())
};
function missionsToday() {
  const pool = ['walk1', 'breathe', 'half', 'goal', 'bike', 'report'].concat(Cloud.enabled ? ['cheer'] : []);
  let h = 0; for (const c of today()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pick = []; while (pick.length < 3) { const m = pool[h % pool.length]; if (!pick.includes(m)) pick.push(m); h = (h * 1103515245 + 12345) >>> 0; }
  return pick.map((id) => ({ id, done: MISSIONS[id]() }));
}
function checkMissions() {
  if (!D.profile.onboarded) return;
  const k = today(); D.missionsDone[k] = D.missionsDone[k] || [];
  missionsToday().forEach((m) => { if (m.done && !D.missionsDone[k].includes(m.id)) { D.missionsDone[k].push(m.id); addPoints(5); toast(tf('missionDone', { m: t('m_' + m.id) })); haptic('success'); } });
  save();
}

// ---------- badges ----------
const BADGES = [
  ['first', 'green', () => D.acts.length >= 1], ['km10', 'sky', () => sum(D.acts, (a) => a.km) >= 10], ['km50', 'purple', () => sum(D.acts, (a) => a.km) >= 50],
  ['streak3', 'sun', () => streak() >= 3], ['streak7', 'pink', () => streak() >= 7], ['early', 'sky', () => D.acts.some((a) => new Date(a.ts).getHours() < 8)],
  ['rider', 'purple', () => sum(D.acts.filter((a) => a.kind === 'bike'), (a) => a.km) >= 20], ['goal', 'green', () => Object.keys(D.goalDays).length >= 1],
  ['calm', 'sky', () => D.breaths.length >= 5], ['helper', 'pink', () => D.cheersSent.length >= 3], ['fixer', 'sun', () => D.reports.length >= 1]
];
function checkBadges() { const fresh = []; BADGES.forEach(([id, , ok]) => { if (!D.badges[id] && ok()) { D.badges[id] = Date.now(); fresh.push(id); addPoints(10); } }); save(); return fresh; }

// ---------- steps (real sensor) ----------
function onSteps(v) {
  const st = D.steps, k = today();
  if (st.date !== k) { st.date = k; st.base = v; }
  else if (v < st.last) { st.base = v - (st.last - st.base); }
  st.last = v; st.today = Math.max(0, Math.round(v - st.base)); D.stepHist[k] = st.today;
  if (st.today >= D.profile.goalSteps && !D.goalDays[k]) { D.goalDays[k] = 1; addPoints(20); save(); confetti(); haptic('success'); toast(t('goalReached')); checkMissions(); }
  save();
  const el = document.getElementById('stepsNow'); if (el) el.textContent = num(st.today);
}
let stepsListening = false;
async function startSteps() {
  if (!Steps) return false;
  try {
    const a = await Steps.isAvailable(); if (!a.available) { S.stepsState = 'none'; return false; }
    if (!stepsListening) { Steps.addListener('step', (e) => onSteps(e.steps)); stepsListening = true; }
    await Steps.start(); S.stepsState = 'on'; D.settings.stepsOn = true; save(); return true;
  } catch (e) { S.stepsState = 'denied'; return false; }
}

// ---------- reminders ----------
async function scheduleReminders(ask) {
  if (!Notif) return false;
  try {
    await Notif.cancel({ notifications: [101, 201, 202, 203, 204, 205].map((id) => ({ id })) }).catch(() => {});
    const list = [];
    if (D.settings.remind) { const [h, m] = D.settings.remindAt.split(':').map(Number); list.push({ id: 101, title: t('nMoveTitle'), body: t('nMoveBody'), schedule: { on: { hour: h, minute: m } } }); }
    if (D.settings.water) [10, 12, 14, 16, 18].forEach((h, i) => list.push({ id: 201 + i, title: t('nWaterTitle'), body: t('nWaterBody'), schedule: { on: { hour: h, minute: 0 } } }));
    if (!list.length) return true;
    let p = await Notif.checkPermissions();
    if (p.display !== 'granted') { if (!ask) return false; p = await Notif.requestPermissions(); if (p.display !== 'granted') return false; }
    await Notif.schedule({ notifications: list }); return true;
  } catch (e) { return false; }
}

// ---------- cloud ----------
function cloudName() { const n = (D.profile.name || '').trim(); if (!n) return isYoung() ? 'B.' : t('friend'); return isYoung() ? n[0].toUpperCase() + '.' : n.slice(0, 24); }
async function cloudSync() {
  if (!Cloud.enabled || !D.profile.onboarded) return;
  try {
    await Cloud.syncProfile({ display_name: cloudName(), age_band: D.profile.age || null, goal_steps: D.profile.goalSteps, show_on_board: showLb(), offers_support: !!D.profile.offer, wants_support: !!D.profile.want });
    await Cloud.flush(); await syncReports();
  } catch (e) { /* stays queued, retried next time */ }
}
async function syncReports() {
  if (!Cloud.enabled) return;
  for (const r of D.reports) {
    if (!r.cloudId) { try { r.cloudId = await Cloud.report(r); save(); } catch (e) { return; } }
  }
  try { const st = await Cloud.reportStatus(); (st || []).forEach((x) => { const r = D.reports.find((q) => q.cloudId === x.id); if (r) r.status = x.status; }); save(); } catch (e) {}
}

// ---------- tracking ----------
function hav(a, b) { const R = 6371000, r = Math.PI / 180, dLa = (b.la - a.la) * r, dLo = (b.lo - a.lo) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
function speedColor(ms) { const k = ms * 3.6; return k < 5 ? '#38BDF8' : k < 9 ? '#22C55E' : k < 15 ? '#FBBF24' : k < 22 ? '#EC4899' : '#8B5CF6'; }
function trkSecs() { const T = S.trk; return (T.acc + (T.state === 'run' ? Date.now() - T.since : 0)) / 1000; }
function newTrack(kind) { return { kind: kind || 'walk', state: 'idle', acc: 0, since: 0, start: 0, m: 0, pts: [], skipped: 0, gps: native ? 'wait' : 'sim', accM: null, watch: null, brk: true, simA: 0, last: null }; }

async function openTrack(kind) {
  S.trk = newTrack(kind); go('track');
  if (!native || !Geo) { S.trk.gps = 'sim'; updateTrack(); return; }
  try {
    let p = await Geo.checkPermissions();
    if (p.location !== 'granted') p = await Geo.requestPermissions({ permissions: ['location'] });
    if (p.location !== 'granted') { S.trk.gps = 'denied'; updateTrack(); return; }
    S.trk.watch = await Geo.watchPosition({ enableHighAccuracy: !D.settings.saver, timeout: 20000, maximumAge: 2000, interval: D.settings.saver ? 10000 : 3000, minimumUpdateInterval: D.settings.saver ? 8000 : 2000 }, onPos);
  } catch (e) { S.trk.gps = 'denied'; updateTrack(); }
}
function onPos(pos, err) {
  const T = S.trk; if (!T) return;
  if (err || !pos) { T.gps = 'weak'; updateTrack(); return; }
  const c = pos.coords, p = { la: c.latitude, lo: c.longitude, t: pos.timestamp || Date.now() };
  T.accM = c.accuracy; T.gps = c.accuracy > 35 ? 'weak' : 'ok'; T.last = p;
  if (T.state !== 'run' || c.accuracy > 35) { updateTrack(); drawHere(p); return; }
  const prev = T.pts[T.pts.length - 1];
  if (!prev || T.brk) { T.pts.push(p); T.brk = false; drawHere(p); updateTrack(); return; }
  const d = hav(prev, p), dt = Math.max(1, (p.t - prev.t) / 1000);
  if (d < 4) { updateTrack(); return; }
  const v = d / dt;
  if (v > KMH_CAP[T.kind] / 3.6) { T.skipped += d; T.brk = false; p.gap = 1; T.pts.push(p); updateTrack(); return; }
  T.m += d; p.v = v; T.pts.push(p); drawSeg(prev, p, v); drawHere(p); updateTrack();
}
function simStep() { // demo movement when GPS isn't available
  const T = S.trk; if (!T || T.gps !== 'sim' && T.gps !== 'denied' || T.state !== 'run') return;
  const v = { walk: 5, run: 10, bike: 16 }[T.kind] / 3.6; T.m += v; T.simA += 0.035;
  const base = { la: 45.0625, lo: 7.6625 }, p = { la: base.la + Math.sin(T.simA) * 0.004 + T.simA * 0.0004, lo: base.lo + Math.cos(T.simA * 1.3) * 0.005, t: Date.now(), v };
  const prev = T.pts[T.pts.length - 1]; T.pts.push(p); if (prev) drawSeg(prev, p, v); drawHere(p);
}
function trkStart() { const T = S.trk; if (T.state === 'run') { T.acc += Date.now() - T.since; T.state = 'pause'; T.brk = true; }
  else { if (!T.start) T.start = Date.now(); T.since = Date.now(); T.state = 'run'; T.brk = true; haptic(); } updateTrack(); }
async function trkFinish() {
  const T = S.trk; if (!T) return; if (T.state === 'run') { T.acc += Date.now() - T.since; T.state = 'pause'; }
  if (T.watch && Geo) { try { await Geo.clearWatch({ id: T.watch }); } catch (e) {} }
  const secs = T.acc / 1000;
  if (secs < 10 && T.m < 20) { S.trk = null; toast(t('tooShort')); go('home'); return; }
  const km = T.m / 1000, before = level();
  const a = { id: Date.now().toString(36), kind: T.kind, km, secs, co2: km * CO2_PER_KM, ts: T.start || Date.now(), skippedKm: T.skipped / 1000, sim: T.gps === 'sim' || T.gps === 'denied',
    pts: T.pts.filter((p, i) => i % Math.max(1, Math.ceil(T.pts.length / 300)) === 0).map((p) => [+p.la.toFixed(5), +p.lo.toFixed(5), p.v ? +p.v.toFixed(1) : 0]) };
  const pts = Math.round(km * PTS_PER_KM[T.kind]);
  D.acts.push(a); addPoints(pts); save(); Cloud.enabled && Cloud.queue(a);
  checkMissions(); const fresh = checkBadges();
  S.sum = { a, pts, fresh, levelUp: level() > before ? level() : 0 }; S.trk = null;
  go('summary'); confetti(); haptic('success'); cloudSync();
}
function trkClose() { const T = S.trk; if (T && T.watch && Geo) Geo.clearWatch({ id: T.watch }).catch(() => {}); S.trk = null; go('home'); }
function updateTrack() {
  const T = S.trk; if (!T || S.screen !== 'track') return;
  const secs = trkSecs(), km = T.m / 1000, pace = km > 0.05 ? secs / 60 / km : 0;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('tDist', num(km, 2)); set('tTime', clock(secs)); set('tPace', pace ? num(Math.floor(pace)) + ':' + String(Math.round(pace % 1 * 60)).padStart(2, '0').replace(/[0-9]/g, (c) => (D.lang === 'fa' ? '۰۱۲۳۴۵۶۷۸۹'[+c] : c)) : '–');
  set('tCo2', num(km * CO2_PER_KM, 2));
  const g = T.gps === 'ok' ? tf('gpsOk', { m: num(T.accM || 0) }) : t('gps_' + T.gps);
  set('tGps', g); set('tBtn', T.state === 'run' ? t('pause') : T.state === 'pause' ? t('resume') : t('start'));
  const b = document.getElementById('tBtn'); if (b) b.className = 'btn grow ' + (T.state === 'run' ? 'soft' : '');
  const f = document.getElementById('tFin'); if (f) f.disabled = !T.start;
  const ch = document.getElementById('tKinds'); if (ch) ch.style.display = T.start ? 'none' : '';
  const sk = document.getElementById('tSkip'); if (sk) sk.textContent = T.skipped > 30 ? tf('skipped', { km: num(T.skipped / 1000, 2) }) : '';
}

// ---------- maps ----------
function killMap() { if (map) { try { map.remove(); } catch (e) {} map = null; mapLayer = null; } }
function makeMap(id, pts, live) {
  killMap(); const el = document.getElementById(id); if (!el) return;
  if (!native || !window.L) { el.innerHTML = routeSvg(pts); return; } // the web demo can't load map tiles
  map = L.map(el, { zoomControl: false, attributionControl: true }).setView(pts.length ? [pts[pts.length - 1][0], pts[pts.length - 1][1]] : [45.0703, 7.6869], 16);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd', attribution: '© OpenStreetMap © CARTO' }).addTo(map);
  mapLayer = L.layerGroup().addTo(map);
  for (let i = 1; i < pts.length; i++) L.polyline([[pts[i - 1][0], pts[i - 1][1]], [pts[i][0], pts[i][1]]], { color: speedColor(pts[i][2] || 1.4), weight: 7, lineCap: 'round' }).addTo(mapLayer);
  if (pts.length > 1) map.fitBounds(pts.map((p) => [p[0], p[1]]), { padding: [30, 30] });
  map.userMoved = false; map.on('dragstart', () => { map.userMoved = true; });
}
function drawSeg(a, b, v) {
  if (map && mapLayer) { if (!a.gap) L.polyline([[a.la, a.lo], [b.la, b.lo]], { color: speedColor(v), weight: 7, lineCap: 'round' }).addTo(mapLayer); }
  else { const el = document.getElementById('tMap'); if (el && S.trk) el.innerHTML = routeSvg(S.trk.pts.map((p) => [p.la, p.lo, p.v])); }
}
let hereMarker = null;
function drawHere(p) { if (!map) return; if (hereMarker) mapLayer.removeLayer(hereMarker);
  hereMarker = L.circleMarker([p.la, p.lo], { radius: 9, color: '#fff', weight: 4, fillColor: '#22C55E', fillOpacity: 1 }).addTo(mapLayer);
  if (!map.userMoved) map.panTo([p.la, p.lo], { animate: true }); }
function routeSvg(pts) {
  if (!pts || pts.length < 2) return `<div style="height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;color:var(--green-d)">${Nafi('wave', 84, level())}<b>${t('routeHere')}</b></div>`;
  const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]), mnA = Math.min(...la), mxA = Math.max(...la), mnO = Math.min(...lo), mxO = Math.max(...lo);
  const w = 340, h = 230, pad = 24, sx = (w - 2 * pad) / Math.max(1e-6, (mxO - mnO)), sy = (h - 2 * pad) / Math.max(1e-6, (mxA - mnA)), s = Math.min(sx, sy);
  const X = (o) => pad + (o - mnO) * s + ((w - 2 * pad) - (mxO - mnO) * s) / 2, Y = (a) => h - pad - (a - mnA) * s - ((h - 2 * pad) - (mxA - mnA) * s) / 2;
  let segs = ''; for (let i = 1; i < pts.length; i++) segs += `<line x1="${X(pts[i - 1][1]).toFixed(1)}" y1="${Y(pts[i - 1][0]).toFixed(1)}" x2="${X(pts[i][1]).toFixed(1)}" y2="${Y(pts[i][0]).toFixed(1)}" stroke="${speedColor(pts[i][2] || 1.4)}" stroke-width="7" stroke-linecap="round"/>`;
  const e = pts[pts.length - 1];
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="${w}" height="${h}" fill="var(--green-t)"/><path d="M0 70H340M0 150H340M90 0V230M230 0V230" stroke="#fff" stroke-width="9" opacity=".7"/>${segs}<circle cx="${X(e[1])}" cy="${Y(e[0])}" r="9" fill="#22C55E" stroke="#fff" stroke-width="4"/></svg>`;
}

// ---------- share card ----------
async function shareCard(a) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, '#22C55E'); g.addColorStop(0.55, '#38BDF8'); g.addColorStop(1, '#8B5CF6');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = 'rgba(255,255,255,.18)'; rr(x, 70, 300, 940, 620, 60); x.fill();
  let pts = (a.pts || []); if (D.settings.ghost && pts.length > 12) pts = pts.slice(Math.ceil(pts.length * 0.08), Math.floor(pts.length * 0.92));
  if (pts.length > 1) { const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]), mnA = Math.min(...la), mxA = Math.max(...la), mnO = Math.min(...lo), mxO = Math.max(...lo);
    const s = Math.min(800 / Math.max(1e-6, mxO - mnO), 500 / Math.max(1e-6, mxA - mnA)), ox = 140 + (800 - (mxO - mnO) * s) / 2, oy = 360 + (500 - (mxA - mnA) * s) / 2;
    x.strokeStyle = '#fff'; x.lineWidth = 18; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
    pts.forEach((p, i) => { const X = ox + (p[1] - mnO) * s, Y = oy + 500 - (p[0] - mnA) * s - (500 - (mxA - mnA) * s); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.stroke(); }
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Nafi('cheer', 260, level()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  await new Promise((r) => { img.onload = r; img.onerror = r; }); try { x.drawImage(img, 760, 40, 260, 260); } catch (e) {}
  x.fillStyle = '#fff'; x.font = '900 92px Nunito, Vazirmatn, sans-serif'; x.fillText(num(a.km, 2) + ' ' + t('km'), 80, 170);
  x.font = '800 46px Nunito, Vazirmatn, sans-serif'; x.fillText(t(a.kind) + ' · ' + clock(a.secs), 80, 245);
  x.font = '800 54px Nunito, Vazirmatn, sans-serif'; x.fillText(num(a.co2, 2) + ' kg CO₂ ' + t('savedShort'), 80, 1040);
  x.font = '700 40px Nunito, Vazirmatn, sans-serif'; x.fillText(tf('ptsEarned', { n: num(Math.round(a.km * PTS_PER_KM[a.kind])) }), 80, 1110);
  x.fillStyle = 'rgba(255,255,255,.92)'; rr(x, 80, 1190, 920, 100, 50); x.fill();
  x.fillStyle = '#15803D'; x.font = '900 48px Nunito, sans-serif'; x.fillText('Breath', 130, 1257); x.font = '700 34px Nunito, sans-serif'; x.fillStyle = '#374151'; x.fillText('· ' + t('tagShort'), 300, 1255);
  const url = c.toDataURL('image/png');
  if (native && FS && Share) {
    try { const w = await FS.writeFile({ path: 'breath-share.png', data: url.split(',')[1], directory: 'CACHE' });
      await Share.share({ title: 'Breath', text: tf('shareText', { km: num(a.km, 2) }), files: [w.uri] }); return; } catch (e) { if (String(e).includes('cancel')) return; }
  }
  S.shareImg = url; render();
}
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
async function shareText(text) { if (native && Share) { try { await Share.share({ text }); return; } catch (e) { return; } }
  try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (e) { toast(text); } }

// ---------- reports ----------
const photoIn = document.getElementById('photoIn');
photoIn.addEventListener('change', async () => {
  const f = photoIn.files && photoIn.files[0]; photoIn.value = ''; if (!f || !S.report) return;
  const img = new Image(); img.src = URL.createObjectURL(f); await new Promise((r) => { img.onload = r; img.onerror = r; });
  const make = (max, q) => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  S.report.photo = make(1280, 0.72); S.report.thumb = make(420, 0.6); URL.revokeObjectURL(img.src); render();
});
async function openReport() {
  S.report = { cat: '', note: '', photo: null, thumb: null, loc: null, locState: native ? 'wait' : 'none' }; render();
  if (!native || !Geo) return;
  try { let p = await Geo.checkPermissions(); if (p.location !== 'granted') p = await Geo.requestPermissions({ permissions: ['location'] });
    if (p.location !== 'granted') { S.report.locState = 'none'; render(); return; }
    const pos = await Geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    if (S.report) { S.report.loc = { la: +pos.coords.latitude.toFixed(6), lo: +pos.coords.longitude.toFixed(6), acc: Math.round(pos.coords.accuracy) }; S.report.locState = 'ok'; render(); }
  } catch (e) { if (S.report) { S.report.locState = 'none'; render(); } }
}
function sendReport() {
  const R = S.report; if (!R || !R.cat) return;
  const note = (document.getElementById('rNote') || {}).value || '';
  D.reports.push({ id: Date.now().toString(36), ts: Date.now(), cat: R.cat, note: note.slice(0, 400), loc: R.loc, thumb: R.thumb, photo: Cloud.enabled ? R.photo : null, status: 'received' });
  addPoints(10); save(); checkMissions(); checkBadges(); S.report = null; toast(t('reportSent')); haptic('success'); render(); syncReports().then(() => { D.reports.forEach((r) => { if (r.cloudId) delete r.photo; }); save(); });
}

// ---------- navigation & render ----------
function go(screen) { if (S.screen === 'track' && screen !== 'track') killMap(); S.screen = screen; S.confirmDel = false; render(); const s = app.querySelector('.scr'); if (s) s.scrollTop = 0; onEnter(screen); }
async function onEnter(screen) {
  if (screen === 'together' && Cloud.enabled) { try { S.circle = await Cloud.circle(); S.cheersIn = await Cloud.cheers(); } catch (e) { S.circle = S.circle || []; } if (S.screen === 'together') render(true); }
  if (screen === 'insights' && Cloud.enabled) loadBoard();
}
async function loadBoard() { S.board = 'loading'; render(true); try { S.board = await Cloud.board(S.range === 'week' ? 7 : 30); } catch (e) { S.board = 'error'; } if (S.screen === 'insights') render(true); }

function render(keepScroll) {
  const root = document.documentElement; root.lang = D.lang; root.dir = D.lang === 'fa' ? 'rtl' : 'ltr'; root.dataset.theme = D.settings.theme;
  app.classList.toggle('playful', playful());
  const sc = app.querySelector('.scr'), top = keepScroll && sc ? sc.scrollTop : 0;
  if (S.screen !== 'track' && S.screen !== 'summary') killMap();
  const V = { ob: vOb, home: vHome, track: vTrack, summary: vSummary, insights: vInsights, together: vTogether, me: vMe }[S.screen];
  let html = V() + (['home', 'insights', 'together', 'me'].includes(S.screen) ? vNav() : '');
  if (S.breathe) html += vBreathe(); if (S.report) html += vReport(); if (S.cheerFor) html += vCheer(); if (S.shareImg) html += vShareImg();
  app.innerHTML = html; paintToast();
  const s2 = app.querySelector('.scr'); if (s2 && top) s2.scrollTop = top;
  if (S.screen === 'track' && S.trk) { makeMap('tMap', S.trk.pts.map((p) => [p.la, p.lo, p.v]), true); updateTrack(); }
  if (S.screen === 'summary' && S.sum) makeMap('sMap', S.sum.a.pts || [], false);
}

// ---------- views ----------
const OB = ['hello', 'lang', 'name', 'sex', 'age', 'goal', 'offer', 'want', 'perms', 'done'];
function vOb() {
  const step = OB[S.ob], col = ['green', 'sky', 'pink', 'purple', 'sun', 'green', 'pink', 'purple', 'sky', 'green'][S.ob];
  const P = D.profile, opt = (field, val, label) => `<button class="chip${P[field] === val ? ' on' : ''}" data-a="ob-set" data-f="${field}" data-v="${val}">${label}</button>`;
  let body = '', mood = 'happy';
  if (step === 'hello') { mood = 'wave'; body = `<h1 style="font-size:40px;text-align:center">${t('appName')}</h1><p style="text-align:center;font-size:17px;margin:0">${t('obHello')}</p>`; }
  if (step === 'lang') body = `<h2>${t('chooseLang')}</h2><div class="col"><button class="chip${D.lang === 'en' ? ' on' : ''}" data-a="lang" data-v="en" style="min-height:58px;font-family:Nunito">English</button><button class="chip${D.lang === 'fa' ? ' on' : ''}" data-a="lang" data-v="fa" style="min-height:58px;font-family:Vazirmatn">فارسی</button></div>`;
  if (step === 'name') body = `<h2>${t('qName')}</h2><label class="mut" for="obName">${t('qNameHint')}</label><input id="obName" class="txt" maxlength="24" autocomplete="given-name" value="${esc(P.name)}" placeholder="${t('namePh')}">`;
  if (step === 'sex') body = `<h2>${t('qSex')}</h2><div class="col">${opt('sex', 'f', t('sexF'))}${opt('sex', 'm', t('sexM'))}${opt('sex', 'o', t('sexO'))}${opt('sex', 'x', t('sexX'))}</div><p class="mut">${t('qSexWhy')}</p>`;
  if (step === 'age') body = `<h2>${t('qAge')}</h2><div class="g2">${['u13', '13-17', '18-24', '25-34', '35-49', '50+'].map((v) => opt('age', v, t('age_' + v))).join('')}</div><p class="mut">${t('qAgeWhy')}</p>`;
  if (step === 'goal') { mood = 'cheer'; body = `<h2>${t('qGoal')}</h2><div class="g2">${[4000, 6000, 8000, 10000].map((v) => `<button class="chip${P.goalSteps === v ? ' on' : ''}" data-a="ob-set" data-f="goalSteps" data-v="${v}" data-n="1">${num(v)} ${t('steps')}</button>`).join('')}</div>
    <h3 style="margin-top:6px">${t('qFocus')}</h3><div class="row wrap" style="gap:8px">${['move', 'calm', 'planet', 'event'].map((v) => opt('focus', v, t('focus_' + v))).join('')}</div>`; }
  if (step === 'offer') { mood = 'cheer'; body = `<h2>${t('qOffer')}</h2><p style="margin:0">${t('qOfferHint')}</p><div class="col">${opt('offer', 'y', t('yesHappy'))}${opt('offer', 'n', t('maybeLater'))}</div>`; }
  if (step === 'want') { body = `<h2>${t('qWant')}</h2><p style="margin:0">${t('qWantHint')}</p><div class="col">${opt('want', 'y', t('yesPlease'))}${opt('want', 'n', t('notNow'))}</div>${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('youngGuardian')}</div>` : ''}`; }
  if (step === 'perms') { const r = (id, icon, c, title, hint, ok) => `<div class="card row c-${c}"><div class="icon">${ic(icon)}</div><div class="grow"><b>${title}</b><div class="mut">${hint}</div></div>${ok ? `<span class="pill">${ic('check', 16)}</span>` : `<button class="btn sm soft" data-a="${id}">${t('turnOn')}</button>`}</div>`;
    body = `<h2>${t('qPerms')}</h2><p class="mut" style="margin:0">${native ? t('qPermsHint') : t('webPerms')}</p>${r('perm-loc', 'pin', 'green', t('permLoc'), t('permLocHint'), S.permLoc)}${r('perm-steps', 'walk', 'purple', t('permSteps'), t('permStepsHint'), S.stepsState === 'on')}${r('perm-notif', 'bell', 'pink', t('permNotif'), t('permNotifHint'), S.permNotif)}`; }
  if (step === 'done') { mood = 'cheer'; body = `<h1 style="font-size:34px;text-align:center">${P.name ? tf('allSetName', { n: esc(P.name) }) : t('allSet')}</h1><p style="text-align:center;margin:0">${t('allSetHint')}</p>`; }
  const first = S.ob === 0, last = step === 'done';
  return `<div class="scr s-${col}" style="padding:26px 22px 22px">
    <div class="row between">${!first && !S.obEdit || S.ob > 2 ? `<button class="btn sm soft" data-a="ob-back">${t('back')}</button>` : '<span></span>'}<div class="dots">${OB.map((_, i) => `<i class="${i === S.ob ? 'on' : ''}"></i>`).join('')}</div>${!last ? `<button class="btn sm line" data-a="ob-skip">${first ? t('skipAll') : t('skip')}</button>` : '<span></span>'}</div>
    <div style="display:flex;justify-content:center;padding:6px 0" class="nafi-hero">${Nafi(mood, step === 'hello' || last ? 170 : 120, level())}</div>
    <div class="col" style="gap:14px">${body}</div><div class="grow"></div>
    <button class="btn" data-a="ob-next" style="width:100%">${first ? t('letsStart') : last ? t('go') : t('next')}</button>
    ${first ? `<p class="mut" style="text-align:center;margin:0">${t('allOptional')}</p>` : ''}</div>`;
}

function vHome() {
  const P = D.profile, st = stepsToday(), goal = P.goalSteps, pct = Math.min(1, st / goal), C = 2 * Math.PI * 54, E = earth(), lv = level(), sk = streak();
  const mood = pct >= 1 ? 'cheer' : pct >= 0.5 ? 'happy' : new Date().getHours() < 9 ? 'sleepy' : 'wave';
  const msg = pct >= 1 ? t('msgGoal') : pct >= 0.5 ? t('msgHalf') : sk >= 2 ? tf('msgStreak', { n: num(sk) }) : t('msgStart');
  const ms = missionsToday(), wk = [...Array(7)].map((_, i) => { const k = daysAgo(6 - i); return { k, km: dayKm(k), d: new Date(Date.now() - (6 - i) * 864e5) }; });
  const mx = Math.max(1, ...wk.map((w) => w.km)), recent = D.acts.slice(-3).reverse();
  const stepsBlock = native && S.stepsState !== 'on' && S.stepsState !== 'off' || (native && !D.settings.stepsOn)
    ? `<button class="btn sm soft" data-a="perm-steps">${t('turnOnSteps')}</button>` : '';
  return `<div class="scr s-green">
  <div class="row between"><div><div class="mut" style="font-weight:800">${t('hello' + (new Date().getHours() < 12 ? 'M' : new Date().getHours() < 18 ? 'A' : 'E'))}</div><h2>${P.name ? esc(P.name) : t('friendCap')}</h2></div>
   <div class="row" style="gap:6px"><span class="pill c-sun">${ic('flame', 16)}${num(sk)}</span><span class="pill c-purple">${ic('star', 16)}${num(D.points)}</span></div></div>
  <div class="card row" style="gap:10px;align-items:center">
   <div class="col" style="align-items:center;gap:6px;flex:none" class="nafi-hero">${Nafi(mood, playful() ? 112 : 92, lv)}<span class="pill c-green" style="font-size:12px">${t('lv' + lv)}</span></div>
   <div class="col grow" style="gap:8px"><div class="bubble">${msg}</div>
    <div class="row" style="gap:10px"><div style="position:relative;width:96px;height:96px;flex:none"><svg width="96" height="96" viewBox="0 0 124 124" role="img" aria-label="${num(st)} / ${num(goal)}"><circle cx="62" cy="62" r="54" fill="none" stroke="var(--green-t)" stroke-width="14"/><circle cx="62" cy="62" r="54" fill="none" stroke="var(--green)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 62 62)"/></svg>
     <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center"><b id="stepsNow" style="font-size:19px;font-weight:900">${num(st)}</b><span class="mut" style="font-size:11px">/ ${num(goal)}</span></div></div>
     <div class="col" style="gap:4px"><b>${t('stepsToday')}</b><span class="mut">${num(st * 0.00075, 1)} ${t('km')}${native ? '' : ' · ' + t('demoTag')}</span>${stepsBlock}</div></div></div></div>
  <div class="card c-sun col"><div class="row between"><h3>${t('missions')}</h3><span class="pill">${num(ms.filter((m) => m.done).length)}/${num(3)}</span></div>
   ${ms.map((m) => `<div class="row"><div class="icon" style="width:36px;height:36px;${m.done ? 'background:var(--green);color:#fff' : ''}">${m.done ? ic('check', 18) : ic('target', 18)}</div><div class="grow" style="font-weight:700;${m.done ? 'text-decoration:line-through;opacity:.6' : ''}">${t('m_' + m.id)}</div><span class="mut">+${num(5)}</span></div>`).join('')}</div>
  <div class="g3">${[['walk', 'green'], ['run', 'pink'], ['bike', 'purple']].map(([k, c]) => `<button class="card col c-${c}" data-a="start" data-v="${k}" style="align-items:center;gap:8px;padding:16px 8px;background:var(--ct)"><span class="icon" style="background:var(--cd);color:#fff">${ic(k, 24)}</span><b style="color:var(--cd)">${t(k)}</b></button>`).join('')}</div>
  <button class="card c-sky col" data-a="score" style="text-align:start;gap:10px"><div class="row between" style="width:100%"><div class="row"><div class="icon">${ic('globe')}</div><div><h3>${t('earthScore')}</h3><div class="mut">${t('earthHint')}</div></div></div><div class="big" style="color:var(--cd)">${num(E.score)}</div></div>
   <div class="bar" style="width:100%"><i style="width:${E.score}%"></i></div>
   ${S.scoreOpen ? `<div class="col" style="width:100%;gap:6px">${[['dist', 40], ['co2', 25], ['freq', 20], ['comm', 15]].map(([k, m]) => `<div class="row between mut" style="font-weight:700"><span>${t('ep_' + k)}</span><span>${num(E.parts[k])} / ${num(m)}</span></div>`).join('')}</div>` : ''}</button>
  <div class="card c-green col"><div class="row between"><h3>${t('thisWeek')}</h3><span class="pill">${num(E.km, 1)} ${t('km')} · ${num(E.co2, 1)} kg CO₂</span></div>
   <div class="week">${wk.map((w, i) => `<div><i style="height:${Math.max(6, w.km / mx * 100)}%;${i === 6 ? '' : 'opacity:.55'}"></i><span class="mut" style="font-size:11px">${w.d.toLocaleDateString(D.lang === 'fa' ? 'fa-IR' : 'en', { weekday: 'narrow' })}</span></div>`).join('')}</div></div>
  <div class="row g2" style="display:grid">
   <button class="card col c-sky" data-a="breathe" style="gap:8px;text-align:start"><div class="icon">${ic('wind')}</div><b>${t('breatheTitle')}</b><span class="mut">${t('breatheSub')}</span></button>
   <button class="card col c-sun" data-a="report" style="gap:8px;text-align:start"><div class="icon">${ic('wrench')}</div><b>${t('reportTitle')}</b><span class="mut">${t('reportSub')}</span></button></div>
  <h3>${t('recent')}</h3>
  ${recent.length ? `<div class="card col" style="padding:6px 16px;gap:0">${recent.map((a) => actRow(a)).join('')}</div>` : `<div class="card row c-green">${Nafi('happy', 64, lv)}<div class="grow"><b>${t('noActs')}</b><div class="mut">${t('noActsHint')}</div></div></div>`}
  </div>`;
}
function actRow(a) { const c = { walk: 'green', run: 'pink', bike: 'purple' }[a.kind];
  return `<div class="row c-${c}" style="padding:12px 0;border-bottom:1.5px solid var(--line)"><div class="icon" style="width:42px;height:42px">${ic(a.kind, 20)}</div><div class="grow"><b>${t(a.kind)} · ${num(a.km, 2)} ${t('km')}</b><div class="mut">${new Date(a.ts).toLocaleString(D.lang === 'fa' ? 'fa-IR' : 'en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.secs)}${a.sim ? ' · ' + t('demoTag') : ''}</div></div><b style="color:var(--cd)">+${num(Math.round(a.km * PTS_PER_KM[a.kind]))}</b></div>`; }

function vTrack() {
  const T = S.trk || newTrack('walk'), c = { walk: 'green', run: 'pink', bike: 'purple' }[T.kind];
  return `<div class="scr s-${c}" style="padding-bottom:20px">
  <div class="row between"><button class="icon" data-a="trk-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><span class="pill" id="tGps">${t('gps_wait')}</span><span style="width:48px"></span></div>
  <div class="row" id="tKinds" style="gap:8px">${['walk', 'run', 'bike'].map((k) => `<button class="chip grow${T.kind === k ? ' on' : ''}" data-a="trk-kind" data-v="${k}">${t(k)}</button>`).join('')}</div>
  <div class="map" id="tMap"></div>
  <div class="card g2"><div><div class="big" id="tDist">0.00</div><div class="mut">${t('distanceKm')}</div></div><div><div class="big" id="tTime">0:00</div><div class="mut">${t('time')}</div></div>
   <div><div class="big" id="tPace">–</div><div class="mut">${t('pace')}</div></div><div><div class="big" id="tCo2">0.00</div><div class="mut">${t('co2Saved')}</div></div></div>
  <div class="mut" id="tSkip" style="font-weight:700;color:var(--pink-d)"></div>
  <p class="mut" style="margin:0;text-align:center">${t('keepOpen')}</p>
  <div class="grow"></div>
  <div class="row"><button class="btn grow" id="tBtn" data-a="trk-go" style="min-height:62px;font-size:19px">${t('start')}</button><button class="btn line" id="tFin" data-a="trk-fin" style="min-height:62px" disabled>${t('finish')}</button></div></div>`;
}
function vSummary() {
  const s = S.sum, a = s.a;
  return `<div class="scr s-green" style="padding-top:26px">
  <div class="col" style="align-items:center;text-align:center;gap:8px">${Nafi('cheer', playful() ? 150 : 120, level())}<h2>${t(playful() ? 'sumTitleKid' : 'sumTitle')}</h2><p style="margin:0">${t('sumSub')}</p></div>
  <div class="map" id="sMap" style="height:200px"></div>
  <div class="card g2"><div><div class="big">${num(a.km, 2)}</div><div class="mut">${t('distanceKm')}</div></div><div><div class="big">${clock(a.secs)}</div><div class="mut">${t('time')}</div></div>
   <div><div class="big">${num(a.co2, 2)}</div><div class="mut">${t('co2Saved')}</div></div><div><div class="big" style="color:var(--purple-d)">+${num(s.pts)}</div><div class="mut">${t('greenPoints')}</div></div></div>
  ${a.skippedKm > 0.03 ? `<div class="tint c-pink" style="font-weight:700">${tf('skipped', { km: num(a.skippedKm, 2) })}</div>` : ''}
  ${s.levelUp ? `<div class="tint c-purple row">${Nafi('cheer', 56, s.levelUp)}<b>${tf('levelUp', { l: t('lv' + s.levelUp) })}</b></div>` : ''}
  ${s.fresh.length ? `<div class="tint c-sun col"><b>${t('newBadges')}</b><div class="row wrap" style="gap:8px">${s.fresh.map((b) => `<span class="pill" style="background:var(--card)">${ic('star', 16)}${t('b_' + b)}</span>`).join('')}</div></div>` : ''}
  <div class="grow"></div>
  <div class="row"><button class="btn line grow c-purple" data-a="share-act">${ic('share', 20)}${t('shareCard')}</button><button class="btn grow" data-a="nav" data-v="home">${t('done')}</button></div></div>`;
}

function vInsights() {
  return `<div class="scr s-purple"><h2>${t('insights')}</h2>
  <div class="seg"><button class="${S.insTab === 'ranks' ? 'on' : ''}" data-a="ins" data-v="ranks">${t('ranks')}</button><button class="${S.insTab === 'patterns' ? 'on' : ''}" data-a="ins" data-v="patterns">${t('patterns')}</button></div>
  ${S.insTab === 'ranks' ? vRanks() : vPatterns()}</div>`;
}
function vRanks() {
  const seg = `<div class="row" style="gap:8px"><button class="chip${S.range === 'week' ? ' on' : ''}" data-a="range" data-v="week">${t('week')}</button><button class="chip${S.range === 'month' ? ' on' : ''}" data-a="range" data-v="month">${t('month')}</button></div>`;
  let rows, note = '';
  if (Cloud.enabled && Array.isArray(S.board)) rows = S.board.map((r) => ({ name: r.is_me ? t('you') : r.name, km: +r.km, me: r.is_me }));
  else if (Cloud.enabled && S.board === 'loading') return seg + `<div class="card mut">${t('loading')}</div>`;
  else { const mine = sum(actsSince(S.range === 'week' ? 7 : 30), (a) => a.km), f = S.range === 'week' ? 1 : 4;
    rows = [['Neda', 'ندا', 21.4], ['Luca', 'لوکا', 17.9], ['Amir', 'امیر', 12.2], ['Giulia', 'جولیا', 8.6]].map((r) => ({ name: D.lang === 'fa' ? r[1] : r[0], km: r[2] * f }));
    rows.push({ name: t('you'), km: mine, me: true }); rows.sort((a, b) => b.km - a.km); note = `<p class="mut" style="margin:0">${Cloud.enabled && S.board === 'error' ? t('cloudErr') : t('sampleBoard')}</p>`; }
  const mx = Math.max(1, ...rows.map((r) => r.km)), medal = ['#FDE68A', '#E5E7EB', '#FBCFE8'];
  return seg + `<div class="card col" style="padding:8px 14px;gap:0">${rows.length ? rows.map((r, i) => `<div class="row" style="padding:10px 4px;${r.me ? 'background:var(--purple-t);border-radius:20px;padding-inline:10px' : ''}"><div class="icon" style="width:34px;height:34px;font-weight:900;background:${medal[i] || 'var(--purple-t)'};color:#1F2937">${num(i + 1)}</div><div class="grow"><b>${esc(r.name)}</b><div class="bar" style="margin-top:6px;height:8px"><i style="width:${r.km / mx * 100}%"></i></div></div><b>${num(r.km, 1)} ${t('km')}</b></div>`).join('') : `<p class="mut">${t('boardEmpty')}</p>`}</div>${note}`;
}
function vPatterns() {
  const cells = [], start = 83; let mx = 0; const val = (k) => dayKm(k) + (D.stepHist[k] || 0) * 0.00075;
  for (let i = start; i >= 0; i--) { const k = daysAgo(i); const v = val(k); mx = Math.max(mx, v); cells.push(v); }
  const lvl = (v) => (v <= 0 ? 0 : v < mx * 0.25 ? 1 : v < mx * 0.5 ? 2 : v < mx * 0.75 ? 3 : 4), shade = ['var(--line)', '#C4B5FD', '#A78BFA', '#8B5CF6', '#6D28D9'];
  const cols = []; for (let c = 0; c < 12; c++) cols.push(cells.slice(c * 7, c * 7 + 7));
  const hours = Array(24).fill(0); D.acts.forEach((a) => { hours[new Date(a.ts).getHours()] += a.secs / 60; }); const hm = Math.max(1, ...hours);
  const modes = ['walk', 'run', 'bike'].map((k) => [k, sum(D.acts.filter((a) => a.kind === k), (a) => a.km)]), tot = Math.max(0.001, sum(modes, (m) => m[1]));
  const best = hours.indexOf(Math.max(...hours));
  return `<div class="card col"><h3>${t('heatTitle')}</h3><div class="mut">${t('heatHint')}</div>
   <div class="heat" style="grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-flow:row">${[0, 1, 2, 3, 4, 5, 6].map((r) => cols.map((c) => `<i style="background:${shade[lvl(c[r] || 0)]}"></i>`).join('')).join('')}</div>
   <div class="row mut" style="gap:6px;font-size:12px">${t('less')}${shade.map((s) => `<i style="width:14px;height:14px;border-radius:4px;background:${s};display:inline-block"></i>`).join('')}${t('more')}</div></div>
  <div class="card col c-pink"><h3>${t('histTitle')}</h3><div class="mut">${D.acts.length ? tf('histBest', { h: num(best) + ':00' }) : t('histEmpty')}</div>
   <div class="hist">${hours.map((h) => `<i style="height:${Math.max(3, h / hm * 100)}%"></i>`).join('')}</div><div class="row between mut" style="font-size:11px"><span>${num(0)}</span><span>${num(6)}</span><span>${num(12)}</span><span>${num(18)}</span><span>${num(23)}</span></div></div>
  <div class="card col"><h3>${t('modesTitle')}</h3><div class="row" style="height:16px;border-radius:999px;overflow:hidden;gap:3px">${modes.map(([k, v], i) => `<i style="display:block;height:100%;flex:${Math.max(0.001, v / tot)};background:${['var(--green)', 'var(--pink)', 'var(--purple)'][i]};border-radius:999px"></i>`).join('')}</div>
   <div class="row wrap" style="gap:10px">${modes.map(([k, v], i) => `<span class="pill c-${['green', 'pink', 'purple'][i]}">${t(k)} ${num(v, 1)} ${t('km')}</span>`).join('')}</div></div>
  <div class="card row c-sky"><div class="icon">${ic('globe')}</div><div><b>${tf('totalImpact', { co2: num(sum(D.acts, (a) => a.co2), 1) })}</b><div class="mut">${t('co2Note')}</div></div></div>`;
}

function vTogether() {
  const P = D.profile, monthKm = sum(D.acts.filter((a) => new Date(a.ts).getMonth() === new Date().getMonth() && new Date(a.ts).getFullYear() === new Date().getFullYear()), (a) => a.km), goal = 50;
  let circle = '';
  if (!Cloud.enabled) circle = `<div class="card row">${Nafi('wow', 64, level())}<div class="grow"><b>${t('circleOffTitle')}</b><div class="mut">${t('circleOffHint')}</div></div></div>`;
  else {
    const people = S.circle;
    circle = `<div class="card col"><h3>${t('yourCode')}</h3>
     ${D.settings.shareGuardian ? `<div class="row between"><b style="font-size:28px;letter-spacing:4px;color:var(--pink-d)">${esc(D.cloud.code || '······')}</b><button class="btn sm" data-a="share-code">${ic('share', 18)}${t('share')}</button></div><p class="mut" style="margin:0">${t('codeHint')}</p>`
       : `<p style="margin:0">${t('consentText')}</p><button class="btn" data-a="consent">${t('consentBtn')}</button>`}
     ${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t(P.age === 'u13' ? 'youngU13' : 'youngTeen')}</div>` : ''}</div>
    <div class="card col"><h3>${t('addByCode')}</h3><div class="row"><input id="joinCode" class="txt grow" maxlength="8" autocapitalize="characters" placeholder="ABC123" aria-label="${t('addByCode')}"><button class="btn" data-a="join">${t('add')}</button></div>${S.joinMsg ? `<div class="mut" style="font-weight:700">${esc(S.joinMsg)}</div>` : ''}</div>
    <h3>${t('myPeople')}</h3>
    ${people === null ? `<div class="card mut">${t('loading')}</div>` : people.length ? `<div class="card col" style="padding:6px 16px;gap:0">${people.map((p) => `<div class="row" style="padding:12px 0;border-bottom:1.5px solid var(--line)"><div class="icon" style="font-weight:900">${esc((p.name || '?')[0])}</div><div class="grow"><b>${esc(p.name)}</b><div class="mut">${t(p.role === 'member' ? 'roleYouSupport' : 'roleGuardian')} · ${num(p.week_km, 1)} ${t('km')} · ${lastSeen(p.last_active)}</div></div><button class="btn sm soft" data-a="cheer-open" data-v="${esc(p.user_id)}" data-n="${esc(p.name)}">${ic('heart', 18)}</button></div>`).join('')}</div>` : `<div class="card row">${Nafi('happy', 56, level())}<div class="mut grow">${t('noPeople')}</div></div>`}
    ${S.cheersIn && S.cheersIn.length ? `<h3>${t('cheersIn')}</h3><div class="card col">${S.cheersIn.slice(0, 5).map((c) => `<div class="row"><span class="icon" style="width:36px;height:36px">${ic('heart', 18)}</span><div class="grow"><b>${esc(c.from_name)}</b><div class="mut">${t('cheer' + c.kind)}</div></div><span class="mut">${lastSeen(c.created_at)}</span></div>`).join('')}</div>` : ''}`;
  }
  return `<div class="scr s-pink"><h2>${t('together')}</h2>
  <div class="tint c-pink row"><div class="icon" style="background:var(--card)">${ic('users')}</div><div class="grow"><b>${t('circleTitle')}</b><div class="mut" style="color:var(--ink)">${t('circleHint')}</div></div></div>
  ${circle}
  <div class="card col c-pink"><div class="row between"><h3>${t('monthChallenge')}</h3><span class="pill">${num(Math.min(100, monthKm / goal * 100))}%</span></div><div class="bar"><i style="width:${Math.min(100, monthKm / goal * 100)}%"></i></div><div class="mut">${tf('monthProgress', { a: num(monthKm, 1), b: num(goal) })}</div></div>
  <button class="card row c-purple" data-a="invite" style="text-align:start"><div class="icon">${ic('gift')}</div><div class="grow"><b>${t('inviteTitle')}</b><div class="mut">${t('inviteHint')}</div></div></button></div>`;
}
function lastSeen(ts) { if (!ts) return t('never'); const d = Math.floor((Date.now() - new Date(ts).getTime()) / 864e5); return d <= 0 ? t('todayW') : d === 1 ? t('yesterday') : tf('daysAgo', { n: num(d) }); }

function vMe() {
  const P = D.profile, lv = level(), next = LEVELS[lv + 1], prog = next ? (D.points - LEVELS[lv]) / (next - LEVELS[lv]) : 1, SE = D.settings;
  const sw = (a, on, label, hint) => `<div class="set"><div class="grow"><b>${label}</b>${hint ? `<div class="mut">${hint}</div>` : ''}</div><button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-a="${a}"><i></i></button></div>`;
  const st = { received: 0, forwarded: 1, progress: 2, solved: 3 };
  return `<div class="scr s-sun">
  <div class="card row">${Nafi(lv >= 3 ? 'cheer' : 'happy', 88, lv)}<div class="grow col" style="gap:6px"><h2 style="font-size:22px">${P.name ? esc(P.name) : t('friendCap')}</h2><span class="pill c-green" style="align-self:flex-start">${t('lv' + lv)}</span>
   <div class="bar c-purple"><i style="width:${prog * 100}%"></i></div><div class="mut">${next ? tf('toNext', { n: num(next - D.points) }) : t('maxLevel')}</div></div></div>
  <button class="btn soft" data-a="edit-ob">${t('editAnswers')}</button>
  <div class="g3">${[[num(sum(D.acts, (a) => a.km), 1), t('totalKm'), 'green'], [num(sum(D.acts, (a) => a.co2), 1), t('kgCo2'), 'sky'], [num(D.points), t('greenPoints'), 'purple']].map(([v, l, c]) => `<div class="card c-${c}" style="padding:14px 12px"><div class="big" style="font-size:22px;color:var(--cd)">${v}</div><div class="mut" style="font-size:12px">${l}</div></div>`).join('')}</div>
  <h3>${t('badges')}</h3><div class="g3" style="grid-template-columns:repeat(4,minmax(0,1fr))">${BADGES.map(([id, c]) => { const on = !!D.badges[id]; return `<div class="col c-${c}" style="align-items:center;gap:4px;text-align:center"><div class="icon" style="width:54px;height:54px;${on ? '' : 'background:var(--line);color:var(--mut)'}">${ic(on ? 'star' : 'lock', 22)}</div><span style="font-size:11px;font-weight:700;${on ? '' : 'color:var(--mut)'}">${t('b_' + id)}</span></div>`; }).join('')}</div>
  ${D.reports.length ? `<h3>${t('myReports')}</h3><div class="card col">${D.reports.slice(-5).reverse().map((r) => `<div class="row">${r.thumb ? `<img src="${r.thumb}" alt="" style="width:56px;height:56px;border-radius:16px;object-fit:cover">` : `<div class="icon c-sun">${ic('wrench')}</div>`}<div class="grow col" style="gap:6px"><b>${t('cat_' + r.cat)}</b><div class="steps">${[0, 1, 2, 3].map((i) => `<i class="${i <= st[r.status || 'received'] ? 'on' : ''}"></i>`).join('')}</div><div class="mut">${t('rs_' + (r.status || 'received'))}${r.cloudId || !Cloud.enabled ? '' : ' · ' + t('waitingSync')}</div></div></div>`).join('')}${!Cloud.enabled ? `<p class="mut" style="margin:0">${t('reportsLocal')}</p>` : ''}</div>` : ''}
  <h3>${t('settings')}</h3>
  <div class="card" style="padding:4px 18px">
   <div class="set"><b>${t('language')}</b><div class="seg c-sun" style="flex:none"><button class="${D.lang === 'en' ? 'on' : ''}" data-a="lang" data-v="en" style="padding:0 12px;font-family:Nunito">English</button><button class="${D.lang === 'fa' ? 'on' : ''}" data-a="lang" data-v="fa" style="padding:0 12px;font-family:Vazirmatn">فارسی</button></div></div>
   <div class="set"><b>${t('theme')}</b><div class="seg c-sun" style="flex:none">${['happy', 'calm', 'dark'].map((th) => `<button class="${SE.theme === th ? 'on' : ''}" data-a="theme" data-v="${th}" style="padding:0 10px">${t('th_' + th)}</button>`).join('')}</div></div>
   ${sw('playful', playful(), t('playful'), t('playfulHint'))}
   ${sw('remind', SE.remind, t('remind'), t('remindHint'))}
   ${SE.remind ? `<div class="set"><b>${t('remindAt')}</b><select class="txt" data-a="remind-at" style="width:auto;min-height:44px">${['07:30', '12:30', '17:00', '18:00', '19:30', '21:00'].map((h) => `<option ${SE.remindAt === h ? 'selected' : ''}>${h}</option>`).join('')}</select></div>` : ''}
   ${sw('water', SE.water, t('water'), t('waterHint'))}
   ${sw('saver', SE.saver, t('saver'), t('saverHint'))}
   ${sw('showlb', showLb(), t('showLb'), isYoung() ? t('showLbYoung') : '')}
   ${sw('ghost', SE.ghost, t('ghost'), t('ghostHint'))}
   ${native ? `<div class="set"><div class="grow"><b>${t('permSteps')}</b><div class="mut">${t('steps_' + S.stepsState)}</div></div>${S.stepsState !== 'on' ? `<button class="btn sm soft" data-a="perm-steps">${t('turnOn')}</button>` : ''}</div>` : ''}
   <div class="set"><div class="grow"><b>${t('cloud')}</b><div class="mut">${Cloud.enabled ? t('cloudOn') : t('cloudOff')}</div></div><span class="pill ${Cloud.enabled ? 'c-green' : 'c-sun'}">${Cloud.enabled ? ic('check', 16) : ic('lock', 16)}</span></div>
  </div>
  <h3>${t('yourData')}</h3>
  <div class="card col"><p class="mut" style="margin:0">${t('dataHint')}</p><div class="row"><button class="btn soft grow c-sky" data-a="export">${t('export')}</button>
   ${S.confirmDel ? `<button class="btn grow c-pink" data-a="delete-yes">${t('deleteSure')}</button>` : `<button class="btn line grow c-pink" data-a="delete">${t('delete')}</button>`}</div></div>
  <p class="mut" style="text-align:center;margin:0">Breath ${VERSION} · ${t('byDecelio')}</p></div>`;
}

function vNav() {
  const b = (k, n, c) => `<button data-a="nav" data-v="${k}" class="c-${c}${S.screen === k ? ' on' : ''}">${ic(n, 24)}${t('nav_' + k)}</button>`;
  return `<nav>${b('home', 'home', 'green')}${b('insights', 'chart', 'purple')}<button class="go" data-a="start" data-v="walk" aria-label="${t('startActivity')}">${ic('play', 28)}</button>${b('together', 'heart', 'pink')}${b('me', 'user', 'sun')}</nav>`;
}
function vBreathe() { const ph = Math.floor(S.bt / 4) % 2;
  return `<div class="ov" style="background:linear-gradient(180deg,#0C4A6E,#155E75);color:#fff;align-items:center;justify-content:center;gap:30px;padding:30px">
  <b style="font-size:18px">${t('breatheTitle')}</b><div style="width:250px;height:250px;display:flex;align-items:center;justify-content:center"><div class="orb" id="orb" style="transform:scale(${ph ? 0.62 : 1})">${Nafi('calm', 110, level())}</div></div>
  <div style="font-size:30px;font-weight:900" id="bl">${ph ? t('breatheOut') : t('breatheIn')}</div><div id="bs" style="opacity:.85">${num(60 - S.bt)} ${t('secLeft')}</div>
  <button class="btn line" data-a="breathe-close" style="color:#fff;border-color:rgba(255,255,255,.6)">${t('close')}</button></div>`; }
function vReport() { const R = S.report;
  return `<div class="ov s-sun"><div class="scr" style="background:transparent">
  <div class="row between"><h2>${t('reportTitle')}</h2><button class="icon" data-a="report-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button></div>
  <p style="margin:0">${t('reportIntro')}</p>
  <button data-a="photo" class="photo c-sun" style="${R.photo ? `background:url(${R.thumb}) center/cover` : ''}">${R.photo ? '' : `<span class="col" style="align-items:center;color:var(--cd);font-weight:800">${ic('camera', 40)}${t('addPhoto')}</span>`}</button>
  <h3>${t('whatsWrong')}</h3><div class="row wrap" style="gap:8px">${['equipment', 'path', 'litter', 'crossing', 'light', 'other'].map((c) => `<button class="chip${R.cat === c ? ' on' : ''}" data-a="report-cat" data-v="${c}">${t('cat_' + c)}</button>`).join('')}</div>
  <label for="rNote"><h3>${t('noteOpt')}</h3></label><textarea id="rNote" class="txt" rows="3" maxlength="400" placeholder="${t('notePh')}">${esc(R.note)}</textarea>
  <div class="tint row"><div class="icon" style="background:var(--card)">${ic('pin')}</div><div class="mut" style="color:var(--ink);font-weight:700">${R.locState === 'ok' ? tf('locOk', { m: num(R.loc.acc) }) : R.locState === 'wait' ? t('locWait') : t('locNone')}</div></div>
  <button class="btn" data-a="report-send" ${R.cat ? '' : 'disabled'}>${t('sendReport')}</button><p class="mut" style="margin:0;text-align:center">${t('reportPrivacy')}</p></div></div>`; }
function vCheer() { return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col s-pink c-pink" style="border-radius:32px 32px 0 0;padding:24px">
  <h3>${tf('cheerTo', { n: esc(S.cheerFor.name) })}</h3>${[1, 2, 3, 4].map((k) => `<button class="chip" data-a="cheer-send" data-v="${k}" style="text-align:start">${t('cheer' + k)}</button>`).join('')}<button class="btn line" data-a="cheer-close">${t('close')}</button></div></div>`; }
function vShareImg() { return `<div class="ov" style="background:rgba(17,24,39,.85);align-items:center;justify-content:center;gap:14px;padding:20px"><img src="${S.shareImg}" alt="${t('shareCard')}" style="width:100%;max-width:360px;border-radius:24px"><p style="color:#fff;margin:0;text-align:center">${t('longPress')}</p><button class="btn" data-a="shareimg-close">${t('close')}</button></div>`; }

// ---------- actions ----------
const A = {
  'ob-next': () => { obStore(); if (S.ob < OB.length - 1) { S.ob++; render(); } else obFinish(); },
  'ob-back': () => { obStore(); S.ob = Math.max(0, S.ob - 1); render(); },
  'ob-skip': () => { obStore(); if (S.ob === 0) obFinish(); else if (S.ob < OB.length - 1) { S.ob++; render(); } },
  'ob-set': (el) => { D.profile[el.dataset.f] = el.dataset.n ? +el.dataset.v : el.dataset.v; if (el.dataset.f === 'offer' || el.dataset.f === 'want') D.profile[el.dataset.f] = el.dataset.v === 'y'; save(); render(); },
  lang: (el) => { D.lang = el.dataset.v; save(); render(true); scheduleReminders(false); },
  'perm-loc': async () => { if (!Geo) return; try { const p = await Geo.requestPermissions({ permissions: ['location'] }); S.permLoc = p.location === 'granted'; } catch (e) {} render(); },
  'perm-steps': async () => { const ok = await startSteps(); if (!ok && native) toast(t('steps_' + S.stepsState)); render(true); },
  'perm-notif': async () => { D.settings.remind = true; save(); S.permNotif = await scheduleReminders(true); render(); },
  nav: (el) => go(el.dataset.v),
  start: (el) => openTrack(el.dataset.v),
  'trk-kind': (el) => { if (S.trk && !S.trk.start) { S.trk.kind = el.dataset.v; render(); } },
  'trk-go': () => trkStart(), 'trk-fin': () => trkFinish(), 'trk-close': () => trkClose(),
  'share-act': () => shareCard(S.sum.a), 'shareimg-close': () => { S.shareImg = null; render(true); },
  score: () => { S.scoreOpen = !S.scoreOpen; render(true); },
  breathe: () => { S.breathe = true; S.bt = 0; render(true); },
  'breathe-close': () => { S.breathe = false; render(true); },
  report: () => openReport(), 'report-close': () => { S.report = null; render(true); },
  photo: () => { const n = document.getElementById('rNote'); if (n && S.report) S.report.note = n.value; photoIn.click(); },
  'report-cat': (el) => { const n = document.getElementById('rNote'); if (n) S.report.note = n.value; S.report.cat = el.dataset.v; render(true); },
  'report-send': () => sendReport(),
  ins: (el) => { S.insTab = el.dataset.v; render(); if (S.insTab === 'ranks' && Cloud.enabled) loadBoard(); },
  range: (el) => { S.range = el.dataset.v; render(true); if (Cloud.enabled) loadBoard(); },
  consent: async () => { D.settings.shareGuardian = true; save(); try { await cloudSync(); } catch (e) {} render(true); },
  'share-code': () => shareText(tf('codeShare', { code: D.cloud.code })),
  invite: () => shareText(D.cloud.code && D.settings.shareGuardian ? tf('codeShare', { code: D.cloud.code }) : t('inviteText')),
  join: async () => { const c = (document.getElementById('joinCode') || {}).value || ''; if (c.trim().length < 4) return;
    try { const name = await Cloud.join(c.trim()); S.joinMsg = tf('joined', { n: name }); haptic('success'); S.circle = await Cloud.circle(); }
    catch (e) { S.joinMsg = String(e.message).includes('own_code') ? t('ownCode') : String(e.message).includes('not_found') ? t('codeNotFound') : t('cloudErr'); } render(true); },
  'cheer-open': (el) => { S.cheerFor = { id: el.dataset.v, name: el.dataset.n }; render(true); },
  'cheer-close': () => { S.cheerFor = null; render(true); },
  'cheer-send': async (el) => { const f = S.cheerFor; S.cheerFor = null; try { await Cloud.cheer(f.id, +el.dataset.v); D.cheersSent.push(Date.now()); addPoints(2); save(); checkMissions(); checkBadges(); toast(tf('cheerSent', { n: f.name })); haptic('success'); } catch (e) { toast(t('cloudErr')); } render(true); },
  'edit-ob': () => { S.obEdit = true; S.ob = 2; go('ob'); },
  theme: (el) => { D.settings.theme = el.dataset.v; save(); render(true); },
  playful: () => { D.settings.playful = !playful(); save(); render(true); },
  remind: async () => { D.settings.remind = !D.settings.remind; save(); const ok = await scheduleReminders(true); if (D.settings.remind && !ok && native) toast(t('notifDenied')); render(true); },
  water: async () => { D.settings.water = !D.settings.water; save(); const ok = await scheduleReminders(true); if (D.settings.water && !ok && native) toast(t('notifDenied')); render(true); },
  saver: () => { D.settings.saver = !D.settings.saver; save(); render(true); },
  showlb: () => { D.settings.showLb = !showLb(); save(); cloudSync(); render(true); },
  ghost: () => { D.settings.ghost = !D.settings.ghost; save(); render(true); },
  export: () => { const copy = JSON.parse(JSON.stringify(D)); delete copy.cloud.token; delete copy.cloud.refresh; copy.reports.forEach((r) => { delete r.photo; delete r.thumb; }); copy.acts.forEach((a) => delete a.pts);
    shareText(JSON.stringify(copy, null, 1)); },
  delete: () => { S.confirmDel = true; render(true); },
  'delete-yes': async () => { if (Cloud.enabled && D.cloud.token) { try { await Cloud.deleteMe(); } catch (e) {} } try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }
};
function obStore() { const n = document.getElementById('obName'); if (n) { D.profile.name = n.value.trim().slice(0, 24); save(); } }
async function obFinish() { D.profile.onboarded = true; S.obEdit = false; save(); go('home'); confetti(); haptic('success'); scheduleReminders(false); cloudSync(); }
app.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (!el || el.tagName === 'SELECT') return; const f = A[el.dataset.a]; if (f) f(el); });
app.addEventListener('change', (e) => { const el = e.target; if (el.dataset.a === 'remind-at') { D.settings.remindAt = el.value; save(); scheduleReminders(true); } });

// ---------- timers & lifecycle ----------
setInterval(() => {
  if (S.trk && S.trk.state === 'run') { simStep(); updateTrack(); }
  if (S.breathe) { S.bt++; if (S.bt >= 60) { S.breathe = false; D.breaths.push(Date.now()); addPoints(2); save(); checkMissions(); checkBadges(); toast(t('breatheDone')); render(true); return; }
    const ph = Math.floor(S.bt / 4) % 2, o = document.getElementById('orb'); if (o) { o.style.transform = 'scale(' + (ph ? 0.62 : 1) + ')'; document.getElementById('bl').textContent = ph ? t('breatheOut') : t('breatheIn'); document.getElementById('bs').textContent = num(60 - S.bt) + ' ' + t('secLeft'); } }
}, 1000);
if (AppP) {
  AppP.addListener('backButton', () => {
    if (S.shareImg) { S.shareImg = null; render(true); } else if (S.cheerFor) { S.cheerFor = null; render(true); } else if (S.report) { S.report = null; render(true); }
    else if (S.breathe) { S.breathe = false; render(true); } else if (S.screen === 'track') trkClose();
    else if (S.screen === 'ob') { if (S.ob > 0) { S.ob--; render(); } } else if (S.screen !== 'home') go('home'); else AppP.minimizeApp();
  });
  AppP.addListener('resume', () => { if (S.screen === 'home') render(true); cloudSync(); });
}
render();
if (D.settings.stepsOn) startSteps();
if (D.profile.onboarded) { checkMissions(); checkBadges(); }
cloudSync();
}
