// start-up, saved data (D), screen state (S), helpers, icons
const VERSION = (window.BREATH_CONFIG || {}).version || '1.0.9';
const app = document.getElementById('app');
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const IOS = native && Cap.getPlatform && Cap.getPlatform() === 'ios';   // the installed iPhone app (ios-src/): some of Android's parts do not exist there
const plug = (n) => { if (!native || (IOS && !Cap.isPluginAvailable(n))) return null; try { return Cap.Plugins[n] || Cap.registerPlugin(n); } catch (e) { return null; } };
// The iPhone version (decelio.com/app, config.webApp): the same app from the Home Screen, with the browser's own GPS. No background work, no step sensor.
const WEBAPP = !native && !!(window.BREATH_CONFIG || {}).webApp, real = native || WEBAPP;
const webErr = (e) => (e && e.code === 1 ? 'denied' : 'weak');
const webGeo = WEBAPP && navigator.geolocation ? {
  checkPermissions: async () => ({ location: 'prompt' }),   // iPhone asks by itself at the first position
  requestPermissions: () => new Promise((ok) => navigator.geolocation.getCurrentPosition(() => ok({ location: 'granted' }), (e) => ok({ location: e.code === 1 ? 'denied' : 'granted' }), { enableHighAccuracy: true, timeout: 15000 })),
  getCurrentPosition: (o) => new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, o)),
  watchPosition: async (o, cb) => navigator.geolocation.watchPosition((x) => cb(x), (e) => cb(null, e), { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 }),
  clearWatch: async ({ id }) => navigator.geolocation.clearWatch(id) } : null;
let wake = null;   // the screen stays on while recording: a locked iPhone stops every web app
async function keepAwake(on) { if (!WEBAPP || !navigator.wakeLock) return; try { if (on && !document.hidden && (!wake || wake.released)) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { const w = wake; wake = null; await w.release(); } } catch (e) {} }
const Geo = plug('Geolocation') || webGeo, Notif = plug('LocalNotifications'), Hap = plug('Haptics'),
  Share = plug('Share'), FS = plug('Filesystem'), AppP = plug('App'), Steps = plug('StepCounter'),
  AutoDet = plug('AutoDetect'), Voice = plug('BreathVoice'), TTS = plug('TextToSpeech'), Launcher = plug('AppLauncher'), MotionP = plug('Motion'), Health = plug('Health');
const CFG = window.BREATH_CONFIG || {};
const DOWNLOAD_URL = CFG.downloadUrl || 'https://github.com/Decelio/breath-app/releases/latest/download/Breath.apk';
// an app that came from Google Play invites to our page, never to an APK beside the store (1.0.54); D.play is set by checkSource() in 17-start
const getUrl = () => 'https://decelio.com/breath.html?lang=' + D.lang + '#get';   // his wish of 2026-12-31: first the group of testers, then the test version on Google Play
const JOIN_URL = CFG.joinUrl || 'https://decelio.com/join.html';
const CO2_PER_KM = 0.17;                       // kg CO2 of an average car
const carCo2 = (a) => (a.car === 'car' ? a.km * CO2_PER_KM : 0);   // only a way that replaced a car saves anything (1.0.35)
// Activity types: color, max plausible km/h (anti-cheat), Green Points per km, demo speed, icon
const KINDS = {
  walk: { c: 'green', cap: 12, pts: 10, sim: 5, ic: 'walk' }, run: { c: 'pink', cap: 25, pts: 10, sim: 10, ic: 'run' },
  hike: { c: 'sun', cap: 10, pts: 12, sim: 4, ic: 'hike' }, bike: { c: 'purple', cap: 45, pts: 4, sim: 16, ic: 'bike' },
  mtb: { c: 'sky', cap: 40, pts: 5, sim: 12, ic: 'mtb' }, wheel: { c: 'teal', cap: 20, pts: 10, sim: 6, ic: 'wheel' }
};
const KIND_IDS = Object.keys(KINDS);
const KMH_CAP = Object.fromEntries(KIND_IDS.map((k) => [k, KINDS[k].cap]));
const PTS_PER_KM = Object.fromEntries(KIND_IDS.map((k) => [k, KINDS[k].pts]));
let _hexCache = {}, _hexTheme = '';
// Activity colours come from the active theme's CSS variables, so maps and legends always match.
function kindHex(k) {
  const th = document.documentElement.dataset.theme || '';
  if (th !== _hexTheme) { _hexCache = {}; _hexTheme = th; }
  if (!_hexCache[k]) { const v = getComputedStyle(document.documentElement).getPropertyValue('--k-' + k).trim();
    _hexCache[k] = v || { walk: '#10B981', run: '#F43F5E', hike: '#F59E0B', bike: '#8B5CF6', mtb: '#0EA5E9', wheel: '#14B8A6' }[k] || '#10B981'; }
  return _hexCache[k];
}
const KIND_HEX = new Proxy({}, { get: (_, k) => kindHex(String(k)) });
const TIERS = [['bronze', 500], ['silver', 1500], ['gold', 3000]];
const LEVELS = [0, 100, 300, 700, 1500, 3000];
const KEY = 'breath.v1';

// ---------- data ----------
function defaults() {
  return {
    lang: ['fa', 'it', 'de', 'nl'].find((l) => (navigator.language || '').startsWith(l)) || 'en',
    profile: { name: '', sex: '', age: '', goalSteps: 6000, focus: '', offer: null, want: null, onboarded: false },
    settings: { health: false, notif: true, autoNotify: false, fusion: true, auto: true, autoSave: true, autopause: true, voiceUpdates: true, checkin: { on: false, day: 0, time: '19:00' }, moveOn: false, moveMins: 60, waterEvery: 3, wakeH: 8, sleepH: 22, quiet: 3, milestoneShare: true, sees: { km: true, streak: true, score: true, last: true }, theme: 'nature', theme19: true, playful: null, remind: true, remindAt: '18:00', water: false, saver: false, showLb: null, ghost: true, stepsOn: false, shareGuardian: false },
    acts: [], stepHist: {}, guardians: [], supported: [], photos: [], avatar: 0, inbox: [], autoSeen: 0, shielded: {}, wet: {}, goalHint: '', checkins: [], steps: { date: '', base: 0, last: 0, today: 0 },
    points: 0, breaths: [], missionsDone: {}, goalDays: {}, cheersSent: [], reports: [], badges: {},
    cloud: { token: '', refresh: '', exp: 0, uid: '', code: '', queue: [] }
  };
}
const D = (() => {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const b = defaults(); if (!d) return b;
  for (const k of Object.keys(b)) if (d[k] === undefined) d[k] = b[k];
  d.profile = Object.assign(b.profile, d.profile); d.settings = Object.assign(b.settings, d.settings); d.cloud = Object.assign(b.cloud, d.cloud);
  // 1.0.51 (his word): the colour themes are gone, looks took their place. 'dark' lives on as the look "Breath at night"
  if (d.settings.theme !== 'dark') d.settings.theme = 'nature';
  // 1.0.16: walks and rides that Breath detects are saved by themselves (no question each time); can be turned off in Settings
  if (!d.settings.autoSave16) { d.settings.autoSave16 = true; d.settings.autoSave = true; }
  // 1.0.35: until 1.0.34 every kilometre counted as saved CO2; now only the ones that replaced a car
  if (!d.co2v) { d.co2v = 35; (d.acts || []).forEach((a) => { a.co2 = carCo2(a); }); }
  return d;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { pruneRoutes(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e2) {} } };
function pruneRoutes() { D.acts.filter((a) => !a.rt).slice(0, -20).forEach((a) => { delete a.pts; }); D.reports.slice(0, -8).forEach((r) => { delete r.thumb; }); }
Cloud.init(D, save);

// 1.0.40 (owner, 2026-12-26: "why is 0 km in the list?"): what is too short is no activity. Found by itself: from 200 m; recorded by hand: from 50 m (or with a photo).
// Old ones leave the list once and lie in D.tiny; their steps were always counted with the day.
const TINY_AUTO = 0.2, TINY_HAND = 0.05;
function tinyAct(a) { return !a.sim && !(a.photos || []).length && !a.title && a.km < (a.auto || /^[at]\d{12,}$/.test(String(a.id)) ? TINY_AUTO : TINY_HAND); }
if (!D.tiny) { D.tiny = D.acts.filter(tinyAct); D.acts = D.acts.filter((a) => !tinyAct(a)); save(); }

// ---------- ui state ----------
const S = { screen: D.profile.onboarded ? 'home' : 'ob', ob: 0, obEdit: false, insTab: 'history', togTab: 'guard', gTab: 'members', range: 'week', rankKind: 'total', histKind: 'all', histDays: 30, scoreOpen: false,
  breathe: false, bt: 0, toast: '', trk: null, sum: null, report: null, cheerFor: null, board: null, circle: null, cheersIn: null,
  confirmDel: false, stepsState: native ? 'off' : 'demo', busy: false, joinMsg: '', share: null, mapKind: 'all', slide: 0, impactFirst: false, detail: null, confirmDelAct: false };
let map = null, mapLayer = null, toastTimer = null;

// ---------- helpers ----------
if (!I18N[D.lang]) D.lang = 'en';
// a text play_<key> takes the place of <key> in an app from Google Play (there without timetables)
const t = (k) => D.play && I18N.en['play_' + k] !== undefined && !k.startsWith('play_') ? t('play_' + k) : (I18N[D.lang] && I18N[D.lang][k] !== undefined ? I18N[D.lang][k] : (I18N.en[k] !== undefined ? I18N.en[k] : k));
const tf = (k, o) => t(k).replace(/\{(\w+)\}/g, (m, x) => (o[x] !== undefined ? o[x] : m));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = { en: 'en-GB', fa: 'fa-IR', it: 'it-IT', de: 'de-DE', nl: 'nl-NL' };
const LANGS = [['en', 'English'], ['fa', 'فارسی'], ['it', 'Italiano'], ['de', 'Deutsch'], ['nl', 'Nederlands']];   // back since 1.0.57 (his wish, 2026-12-30)
const LOC = () => (D.lang === 'fa' && D.settings.cal === 'greg' ? 'fa-IR-u-ca-gregory' : LOCALE[D.lang] || 'en-GB');
const WEB = (h) => 'https://decelio.com/breath.html?lang=' + (D.lang || 'en') + (h ? '#' + h : ''); // more about Breath on the website, in the app's language
const NF = {};   // making a formatter is slow and a page shows hundreds of numbers: one for each language and number of digits
// What people type, in one way of writing (tests/e2e_typed.py). digits: numbers of a Persian or Arabic keyboard become 0-9, invisible direction signs of pasted text go. phoneTxt: a number as it is pasted from anywhere.
const digits = (v) => String(v == null ? '' : v).replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632).replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '');
const phoneTxt = (v) => digits(v).replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\s./]+/g, ' ').trim();
// seekIn(text, what): looking for something on the phone; ي = ی, ك = ک, é = e, a half space may be a space or nothing. bothWays(q, ask): the server knows only what is written there, so it is asked as typed, and once more in plain letters when nothing was found.
const seekTxt = (v) => digits(v).toLowerCase().normalize('NFKD').replace(/[\p{M}ـ]/gu, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةەۀ]/g, 'ه').replace(/ß/g, 'ss');
const seekIn = (text, what) => { const a = seekTxt(text), b = seekTxt(what).trim(); return !!b && [' ', ''].some((z) => a.replace(/\u200c/g, z).includes(b.replace(/\u200c/g, z))); };
const bothWays = async (q, ask) => { const L = await ask(q), p = digits(q).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ـ/g, ''); return p !== q && !(L && L.length) ? ask(p) : L; };
const num = (n, d) => { d = d || 0; try { const l = LOC(), k = l + d; return (NF[k] || (NF[k] = new Intl.NumberFormat(l, { minimumFractionDigits: d, maximumFractionDigits: d }))).format(Number(n || 0)); }
  catch (e) { return Number(n || 0).toFixed(d); } };
const dk = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const today = () => dk(Date.now());
// Days are counted on the calendar, never as n times 24 hours: when the clocks change a day has 23 or 25.
// dayStart(n) = the first moment of the day n days ago (negative = to come); daysAgo(n) = its name; onDay = the activities of one day
const dayStart = (n) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n).getTime(); };
const daysAgo = (n) => { const d = new Date(); return dk(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12)); };
const onDay = (k) => { const [y, m, d] = k.split('-').map(Number), a = new Date(y, m - 1, d).getTime(), b = new Date(y, m - 1, d + 1).getTime(); return D.acts.filter((x) => x.ts >= a && x.ts < b); };
const clock = (secs) => { secs = Math.max(0, Math.round(secs)); const h = Math.floor(secs / 3600), m = Math.floor(secs % 3600 / 60), s = secs % 60;
  return (h ? num(h) + ':' + (m < 10 ? num(0) : '') : '') + num(m) + ':' + (s < 10 ? num(0) : '') + num(s); };
const isYoung = () => D.profile.age === 'u13' || D.profile.age === '13-17';
const playful = () => (D.settings.playful === null ? isYoung() : D.settings.playful);
const showLb = () => (D.settings.showLb === null ? !isYoung() : D.settings.showLb);
const haptic = (type) => { try { if (Hap) type === 'success' ? Hap.notification({ type: 'SUCCESS' }) : Hap.impact({ style: 'MEDIUM' }); } catch (e) {} };
function toast(msg) { S.toast = msg; clearTimeout(toastTimer); paintToast(); toastTimer = setTimeout(() => { S.toast = ''; paintToast(); }, 2600); }
function paintToast() { let el = document.getElementById('toast'); if (!S.toast) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); app.appendChild(el); } el.textContent = S.toast; }
function confetti() { const c = document.createElement('div'); c.className = 'conf'; const cs = getComputedStyle(document.documentElement), cols = ['--green', '--pink', '--purple', '--sun', '--sky', '--teal'].map((v) => cs.getPropertyValue(v).trim() || '#22C55E');
  for (let i = 0; i < 46; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length];
    p.style.animationDelay = (Math.random() * 0.6) + 's'; p.style.transform = 'rotate(' + (Math.random() * 180) + 'deg)'; c.appendChild(p); }
  app.appendChild(c); setTimeout(() => c.remove(), 3400); }

// One icon set for the whole app: Tabler Icons (MIT licence, tabler.io/icons), outline, 24 px grid.
const ICON = {
  help: '<circle cx="12" cy="12" r="9"/><path d="M12 16v.01"/><path d="M12 13a2 2 0 0 0 .9 -3.8a2 2 0 0 0 -2.9 1.1"/>',
  phones: '<path d="M5 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2z"/><path d="M16 6h3a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-3"/><path d="M8 17v.01"/>',
  car: '<path d="M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 17h-2v-6l2 -5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-6 -6h15m-6 0v-5"/>',
  zoomin: '<path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M7 10h6"/><path d="M10 7v6"/><path d="M21 21l-6 -6"/>',
  zoomout: '<path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M7 10h6"/><path d="M21 21l-6 -6"/>',
  tram: '<path d="M7 6h10a2 2 0 0 1 2 2v7a3 3 0 0 1 -3 3h-8a3 3 0 0 1 -3 -3v-7a2 2 0 0 1 2 -2z"/><path d="M5 12h14"/><path d="M12 6v-3"/><path d="M9 3h6"/><path d="M9 18l-2 3"/><path d="M15 18l2 3"/><path d="M9 15h.01"/><path d="M15 15h.01"/>',
  bus: '<path d="M6 4h12a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2z"/><path d="M4 12h16"/><path d="M7 18v2"/><path d="M17 18v2"/><path d="M8 15h.01"/><path d="M16 15h.01"/>',
  metro: '<circle cx="12" cy="12" r="9"/><path d="M8 16v-8l4 5l4 -5v8"/>',
  train: '<path d="M8 4h8a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-8a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3z"/><path d="M5 11h14"/><path d="M12 4v7"/><path d="M8 18l-2 3"/><path d="M16 18l2 3"/><path d="M9 15h.01"/><path d="M15 15h.01"/>',
  mail: '<path d="M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2z"/><path d="M3 7l9 6l9 -6"/>',
  aim: '<path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/>',
  expand: '<path d="M4 8v-2a2 2 0 0 1 2 -2h2"/><path d="M4 16v2a2 2 0 0 0 2 2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M16 20h2a2 2 0 0 0 2 -2v-2"/>',
  crop: '<path d="M8 5v10a1 1 0 0 0 1 1h10"/><path d="M5 8h10a1 1 0 0 1 1 1v10"/>',
  settings: '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>',
  pulse: '<path d="M3 12h4l3 8l4 -16l3 8h4"/>',
  pause: '<path d="M6 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12"/><path d="M14 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12"/>',
  down: '<path d="M6 9l6 6l6 -6"/>',
  home: '<path d="M5 12l-2 0l9 -9l9 9l-2 0"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7"/><path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6"/>',
  chart: '<path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6"/><path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10"/><path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14"/><path d="M4 20h14"/>',
  heart: '<path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/>',
  user: '<path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0"/><path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/>',
  walk: '<path d="M11 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M7 21l3 -4"/><path d="M16 21l-2 -4l-3 -3l1 -6"/><path d="M6 12l2 -3l4 -1l3 3l3 1"/>',
  run: '<path d="M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 17l5 1l.75 -1.5"/><path d="M15 21v-4l-4 -3l1 -6"/><path d="M7 12v-3l5 -1l3 3l3 1"/>',
  bike: '<path d="M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/><path d="M16 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/><path d="M12 19v-4l-3 -3l5 -4l2 3h3"/><path d="M13.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/>',
  leaf: '<path d="M5 21c.5 -4.5 2.5 -8 7 -10"/><path d="M9 18c6.218 0 10.5 -3.288 11 -12v-2h-4.014c-9 0 -11.986 4 -12 9c0 1 0 3 2 5h3l.014 0"/>',
  flame: '<path d="M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235"/>',
  wind: '<path d="M5 8h8.5a2.5 2.5 0 1 0 -2.34 -3.24"/><path d="M3 12h15.5a2.5 2.5 0 1 1 -2.34 3.24"/><path d="M4 16h5.5a2.5 2.5 0 1 1 -2.34 3.24"/>',
  check: '<path d="M5 12l5 5l10 -10"/>',
  x: '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>',
  lock: '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6"/><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/>',
  star: '<path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245"/>',
  camera: '<path d="M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2"/><path d="M9 13a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>',
  share: '<path d="M8 9h-1a2 2 0 0 0 -2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-8a2 2 0 0 0 -2 -2h-1"/><path d="M12 14v-11"/><path d="M9 6l3 -3l3 3"/>',
  pin: '<path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/><path d="M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0"/>',
  target: '<path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M12 7a5 5 0 1 0 5 5"/><path d="M13 3.055a9 9 0 1 0 7.941 7.945"/><path d="M15 6v3h3l3 -3h-3v-3l-3 3"/><path d="M15 9l-3 3"/>',
  call: '<path d="M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"/>',
  nudge: '<path d="M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5"/><path d="M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5"/><path d="M14 10.5a1.5 1.5 0 0 1 3 0v1.5"/><path d="M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"/>',
  bell: '<path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/>',
  drop: '<path d="M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546"/>',
  wrench: '<path d="M7 10h3v-3l-3.5 -3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1 -3 3l-6 -6a6 6 0 0 1 -8 -8l3.5 3.5"/>',
  users: '<path d="M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/>',
  gift: '<path d="M3 9a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1l0 -2"/><path d="M12 8l0 13"/><path d="M19 12v7a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0 -5a4.8 8 0 0 1 4.5 5a4.8 8 0 0 1 4.5 -5a2.5 2.5 0 0 1 0 5"/>',
  play: '<path d="M7 4v16l13 -8l-13 -8"/>',
  globe: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18"/><path d="M12.5 3a17 17 0 0 1 0 18"/>',
  glass: '<path d="M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546"/><path d="M5 14h14"/>',
  chair: '<path d="M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2"/><path d="M5 11v-5a3 3 0 0 1 3 -3h8a3 3 0 0 1 3 3v5"/><path d="M6 19v2"/><path d="M18 19v2"/>',
  cut: '<path d="M3 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M3 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M8.6 8.6l10.4 10.4"/><path d="M8.6 15.4l10.4 -10.4"/>',
  hand: '<path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/><path d="M12 6l-3.293 3.293a1 1 0 0 0 0 1.414l.543 .543c.69 .69 1.81 .69 2.5 0l1 -1a3.182 3.182 0 0 1 4.5 0l2.25 2.25"/><path d="M12.5 15.5l2 2"/><path d="M15 13l2 2"/>',
  city: '<path d="M8 9l5 5v7h-5v-4m0 4h-5v-7l5 -5m1 1v-6a1 1 0 0 1 1 -1h10a1 1 0 0 1 1 1v17h-8"/><path d="M13 7l0 .01"/><path d="M17 7l0 .01"/><path d="M17 11l0 .01"/><path d="M17 15l0 .01"/>',
  shop: '<path d="M3 21l18 0"/><path d="M3 7v1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1h-18l2 -4h14l2 4"/><path d="M5 21l0 -10.15"/><path d="M19 21l0 -10.15"/><path d="M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4"/>',
  bulb: '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7"/><path d="M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3"/><path d="M9.7 17l4.6 0"/>',
  keyboard: '<path d="M2 8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2l0 -8"/><path d="M6 10l0 .01"/><path d="M10 10l0 .01"/><path d="M14 10l0 .01"/><path d="M18 10l0 .01"/><path d="M6 14l0 .01"/><path d="M18 14l0 .01"/><path d="M10 14l4 .01"/>',
  words: '<path d="M3 7v-2h13v2"/><path d="M10 5v14"/><path d="M12 19h-4"/><path d="M15 13v-1h6v1"/><path d="M18 12v7"/><path d="M17 19h2"/>',
  cal: '<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M4 11h16"/>',
  list: '<path d="M9 11l3 3l8 -8"/><path d="M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"/>',
  mountain: '<path d="M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612"/><path d="M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2"/>',
  mtb: '<path d="M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612"/><path d="M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2"/>',
  hike: '<path d="M10 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M7 21l2 -4"/><path d="M13 21v-4l-3 -3l1 -6l3 4l3 2"/><path d="M10 14l-1.827 -1.218a2 2 0 0 1 -.831 -2.15l.28 -1.117a2 2 0 0 1 1.939 -1.515h1.439l4 1l3 -2"/><path d="M17 12v9"/><path d="M16 20h2"/>',
  wheel: '<path d="M3 16a5 5 0 1 0 10 0a5 5 0 1 0 -10 0"/><path d="M17 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M19 17a3 3 0 0 0 -3 -3h-3.4"/><path d="M3 3h1a2 2 0 0 1 2 2v6"/><path d="M6 8h11"/><path d="M15 8v6"/>',
  map: '<path d="M12 18.5l-3 -1.5l-6 3v-13l6 -3l6 3l6 -3v7.5"/><path d="M9 4v13"/><path d="M15 7v5.5"/><path d="M21.121 20.121a3 3 0 1 0 -4.242 0c.418 .419 1.125 1.045 2.121 1.879c1.051 -.89 1.759 -1.516 2.121 -1.879"/><path d="M19 18v.01"/>',
  trophy: '<path d="M8 21l8 0"/><path d="M12 17l0 4"/><path d="M7 4l10 0"/><path d="M17 4v8a5 5 0 0 1 -10 0v-8"/><path d="M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/>',
  sparkle: '<path d="M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6"/>',
  mic: '<path d="M9 5a3 3 0 0 1 3 -3a3 3 0 0 1 3 3v5a3 3 0 0 1 -3 3a3 3 0 0 1 -3 -3l0 -5"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M8 21l8 0"/><path d="M12 17l0 4"/>',
  at: '<path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0v-1.5a9 9 0 1 0 -5.5 8.28"/>',
  chev: '<path d="M9 6l6 6l-6 6"/>',
  back: '<path d="M15 6l-6 6l6 6"/>',
  shield: '<path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3"/>',
  edit: '<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/>',
  plus: '<path d="M12 5l0 14"/><path d="M5 12l14 0"/>',
  trash: '<path d="M4 7l16 0"/><path d="M10 11l0 6"/><path d="M14 11l0 6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"/>',
  mail: '<path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10"/><path d="M3 7l9 6l9 -6"/>',
  info: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 9h.01"/><path d="M11 12h1v4h1"/>',
  bug: '<path d="M9 9v-1a3 3 0 0 1 6 0v1"/><path d="M8 9h8a6 6 0 0 1 1 3v3a5 5 0 0 1 -10 0v-3a6 6 0 0 1 1 -3"/><path d="M3 13l4 0"/><path d="M17 13l4 0"/><path d="M12 20l0 -6"/><path d="M4 19l3.35 -2"/><path d="M20 19l-3.35 -2"/><path d="M4 7l3.75 2.4"/><path d="M20 7l-3.75 2.4"/>',
  inbox: '<path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12"/><path d="M4 13h3l3 3h4l3 -3h3"/>',
  send: '<path d="M10 14l11 -11"/><path d="M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5"/>',
  search: '<path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M21 21l-6 -6"/>',
  chat: '<path d="M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1"/>',
  flag: '<path d="M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1 -7 0a5 5 0 0 0 -7 0v-9"/><path d="M5 21v-7"/>',
  clock: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 7v5l3 3"/>',
  repost: '<path d="M4 12v-3a3 3 0 0 1 3 -3h13m-3 -3l3 3l-3 3"/><path d="M20 12v3a3 3 0 0 1 -3 3h-13m3 3l-3 -3l3 -3"/>',
  download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"/><path d="M7 11l5 5l5 -5"/><path d="M12 4l0 12"/>',
  copy: '<path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666"/><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1"/>',
  photo: '<path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12"/><path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5"/><path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"/>',
  watch: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 18v3h6v-3M9 6V3h6v3M12 10v2l1 1"/>',
  rows: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="14" width="16" height="6" rx="2"/>',
  grid: '<path d="M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M14 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M14 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/>',
  dots: '<path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  eyeOff: '<path d="M10.585 10.587a2 2 0 0 0 2.829 2.828"/><path d="M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87"/><path d="M3 3l18 18"/>',
  eye: '<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6"/>',
  compass: '<path d="M8 16l2 -6l6 -2l-2 6l-6 2"/><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M12 3l0 2"/><path d="M12 19l0 2"/><path d="M3 12l2 0"/><path d="M19 12l2 0"/>',
  route: '<path d="M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4"/><path d="M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5"/>',
  sticker: '<path d="M20 12l-2 .5a6 6 0 0 1 -6.5 -6.5l.5 -2l8 8"/><path d="M20 12a8 8 0 1 1 -8 -8"/>',
  palette: '<path d="M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25"/><path d="M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  instagram: '<path d="M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4l0 -10"/><path d="M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 0 0 -7 0"/><path d="M17 7v.01"/>',
  whatsapp: '<path d="M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9"/><path d="M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1"/>',
  friends: '<path d="M5 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 22v-5l-1 -1v-4a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4l-1 1v5"/><path d="M15 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M15 22v-4h-2l2 -6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1l2 6h-2v4"/>',
  cup: '<path d="M4 9h13v6a4 4 0 0 1 -4 4h-5a4 4 0 0 1 -4 -4z"/><path d="M17 10h1a2.5 2.5 0 0 1 0 5h-1"/><path d="M8 6v-2"/><path d="M12 6v-3"/>',
  seedling: '<path d="M12 10a6 6 0 0 0 -6 -6h-3v2a6 6 0 0 0 6 6h3"/><path d="M12 14a6 6 0 0 1 6 -6h3v1a6 6 0 0 1 -6 6h-3"/><path d="M12 20l0 -10"/>',
  gavel: '<path d="M13 10l7.383 7.418c.823 .82 .823 2.148 0 2.967a2.11 2.11 0 0 1 -2.976 0l-7.407 -7.385"/><path d="M6 9l4 4"/><path d="M13 10l-4 -4"/><path d="M3 21h7"/><path d="M6.793 15.793l-3.586 -3.586a1 1 0 0 1 0 -1.414l2.293 -2.293l.5 .5l3 -3l-.5 -.5l2.293 -2.293a1 1 0 0 1 1.414 0l3.586 3.586a1 1 0 0 1 0 1.414l-2.293 2.293l-.5 -.5l-3 3l.5 .5l-2.293 2.293a1 1 0 0 1 -1.414 0"/>',
  stats: '<path d="M3 3v18h18"/><path d="M7 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M12 15a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M10.16 10.62l2.34 2.88"/><path d="M15.088 13.328l2.837 -4.586"/>'
};
// Small "i" button next to a section title; opens a gentle explanation (texts: info_<key>).
const INFO_T = { hide: 'hdT', daily: 'dlHead', trips: 'trInfoT', garden: 'ggT', look: 'glGuide', later: 'ltT', pages: 'tog_pages', soil: 'soilT', steps: 'stepsForEarthToday', earth: 'earthScore', missions: 'missions', moving: 'startMoving', tiers: 'impactBanner', week: 'thisWeek', breathe: 'breatheTitle', report: 'reportTitle', recent: 'recent',
  ranks: 'ranks', patterns: 'patterns', health: 'health', themes: 'skT', map: 'mapTab', race: 'weekRace', rewards: 'cofT', guardians: 'myGuardians', keep: 'keepOnTrack', support: 'iSupport', live: 'liveCircle', month: 'monthChallenge',
  gpage: 'gpT', duel: 'duT', ranking: 'rkT', stepcheck: 'stT', sapling: 'inSapT', history: 'scrHistory', planner: 'planTo', feed: 'scrSocial', chats: 'tog_chats', reminders: 'setReminders', account: 'accT', general: 'setGeneral',
  badges: 'badges', friends: 'friends', groups: 'myGroups', challenges: 'chTitle', tracking: 'setTracking', privacy: 'setPrivacy', share: 'shareTitle' };
// where each thing is changed, and a small picture
const INFO_C = { hide: 'chgHide', daily: 'chgDaily', trips: 'chgTrips', rewards: 'chgCof', garden: 'chgGarden', look: 'chgGarden', later: 'chgRem', pages: 'chgPage', soil: 'chgRem', gpage: 'chgGPage', duel: 'chgRem', ranking: 'chgPriv', stepcheck: 'chgTrack', sapling: 'chgGen', week: 'chgGen', history: 'chgTrack', moving: 'chgTrack', planner: 'chgPlan', patterns: 'chgTrack', health: 'chgHere', themes: 'chgHere', map: 'chgPriv', ranks: 'chgPriv', feed: 'chgPost', chats: 'chgRem', friends: 'chgPriv', groups: 'chgRem', challenges: 'chgRem', guardians: 'chgPeople', support: 'chgPeople', live: 'chgPeople', keep: 'chgHere', race: 'chgPriv', report: 'chgHere', breathe: 'chgRem', tracking: 'chgHere', privacy: 'chgHere', reminders: 'chgHere', account: 'chgHere', general: 'chgHere' };
const INFO_A = { hide: 'heart', daily: 'stop', trips: 'bike', rewards: 'done', garden: 'heart', look: 'heart', later: 'air', pages: 'heart', soil: 'done', gpage: 'heart', duel: 'bike', ranking: 'bike', stepcheck: 'stop', week: 'done', history: 'done', moving: 'stop', planner: 'stop', map: 'stop', race: 'bike', month: 'bike', health: 'done', challenges: 'bike', friends: 'heart', guardians: 'heart', support: 'heart', live: 'heart', groups: 'heart', feed: 'heart', breathe: 'air', report: 'fix' };
const ib = (k) => `<button class="ibtn" data-a="info" data-v="${k}" aria-label="${t('moreInfo')}: ${esc(t(INFO_T[k]))}">i</button>`;
const ic = (n, s) => `<svg aria-hidden="true"${n === 'back' && D.lang === 'fa' ? ' style="transform:scaleX(-1)"' : ''} width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
