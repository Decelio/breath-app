// Breath 1.0.9 — app logic. Plain JS, no build step. Texts live in i18n.js.
{
const VERSION = (window.BREATH_CONFIG || {}).version || '1.0.9';
const app = document.getElementById('app');
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const plug = (n) => { if (!native) return null; try { return Cap.Plugins[n] || Cap.registerPlugin(n); } catch (e) { return null; } };
const Geo = plug('Geolocation'), Notif = plug('LocalNotifications'), Hap = plug('Haptics'),
  Share = plug('Share'), FS = plug('Filesystem'), AppP = plug('App'), Steps = plug('StepCounter'),
  AutoDet = plug('AutoDetect'), Voice = plug('BreathVoice'), TTS = plug('TextToSpeech'), Launcher = plug('AppLauncher'), MotionP = plug('Motion'), Health = plug('Health');
const CFG = window.BREATH_CONFIG || {};
const DOWNLOAD_URL = CFG.downloadUrl || 'https://github.com/Decelio/breath-app/releases/latest/download/Breath.apk';
const JOIN_URL = CFG.joinUrl || 'https://decelio.com/join.html';
const CO2_PER_KM = 0.17;                       // kg CO2 avoided vs an average car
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
    lang: (['fa', 'it', 'de', 'nl'].find((l) => (navigator.language || '').startsWith(l))) || 'en',
    profile: { name: '', sex: '', age: '', goalSteps: 6000, focus: '', offer: null, want: null, onboarded: false },
    settings: { health: false, notif: true, autoNotify: false, fusion: true, auto: true, autoSave: true, autopause: true, voiceUpdates: true, checkin: { on: false, day: 0, time: '19:00' }, moveOn: false, moveMins: 60, waterEvery: 3, wakeH: 8, sleepH: 22, quiet: 3, milestoneShare: true, sees: { km: true, streak: true, score: true, last: true }, theme: 'nature', theme19: true, playful: null, remind: true, remindAt: '18:00', water: false, saver: false, showLb: null, ghost: true, stepsOn: false, shareGuardian: false },
    acts: [], stepHist: {}, guardians: [], supported: [], photos: [], avatar: 0, inbox: [], autoSeen: 0, shields: 0, shielded: {}, goalHint: '', checkins: [], steps: { date: '', base: 0, last: 0, today: 0 },
    points: 0, breaths: [], missionsDone: {}, goalDays: {}, cheersSent: [], reports: [], badges: {},
    cloud: { token: '', refresh: '', exp: 0, uid: '', code: '', queue: [] }
  };
}
const D = (() => {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  const b = defaults(); if (!d) return b;
  for (const k of Object.keys(b)) if (d[k] === undefined) d[k] = b[k];
  if (d.settings) { if (d.settings.theme === 'happy') d.settings.theme = 'rainbow'; if (d.settings.theme === 'calm') d.settings.theme = 'ocean'; }
  d.profile = Object.assign(b.profile, d.profile); d.settings = Object.assign(b.settings, d.settings); d.cloud = Object.assign(b.cloud, d.cloud);
  // 1.0.19: the calm nature palette replaces the old default; other colours stay in Settings
  if (!d.settings.theme19) { d.settings.theme19 = true; if (d.settings.theme === 'rainbow') d.settings.theme = 'nature'; }
  // 1.0.16: walks and rides that Breath detects are saved by themselves (no question each time); can be turned off in Settings
  if (!d.settings.autoSave16) { d.settings.autoSave16 = true; d.settings.autoSave = true; }
  return d;
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { pruneRoutes(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e2) {} } };
function pruneRoutes() { D.acts.slice(0, -20).forEach((a) => { delete a.pts; }); D.reports.slice(0, -8).forEach((r) => { delete r.thumb; }); }
Cloud.init(D, save);

// ---------- ui state ----------
const S = { screen: D.profile.onboarded ? 'home' : 'ob', ob: 0, obEdit: false, insTab: 'history', togTab: Cloud.enabled ? 'feed' : 'people', gTab: 'members', range: 'week', rankKind: 'total', histKind: 'all', histDays: 30, scoreOpen: false,
  breathe: false, bt: 0, toast: '', trk: null, sum: null, report: null, cheerFor: null, board: null, circle: null, cheersIn: null,
  confirmDel: false, stepsState: native ? 'off' : 'demo', busy: false, joinMsg: '', share: null, mapKind: 'all', slide: 0, impactFirst: false, detail: null, confirmDelAct: false };
let map = null, mapLayer = null, toastTimer = null;

// ---------- helpers ----------
const t = (k) => (I18N[D.lang] && I18N[D.lang][k] !== undefined ? I18N[D.lang][k] : (I18N.en[k] !== undefined ? I18N.en[k] : k));
const tf = (k, o) => t(k).replace(/\{(\w+)\}/g, (m, x) => (o[x] !== undefined ? o[x] : m));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = { en: 'en-GB', fa: 'fa-IR', it: 'it-IT', de: 'de-DE', nl: 'nl-NL' };
const LANGS = [['en', 'English'], ['fa', 'فارسی'], ['it', 'Italiano'], ['de', 'Deutsch'], ['nl', 'Nederlands']];
const LOC = () => LOCALE[D.lang] || 'en-GB';
const WEB = (h) => 'https://decelio.com/breath.html?lang=' + (D.lang || 'en') + (h ? '#' + h : ''); // more about Breath on the website, in the app's language
const num = (n, d) => { d = d || 0; try { return new Intl.NumberFormat(LOC(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(n || 0)); }
  catch (e) { return Number(n || 0).toFixed(d); } };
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
function confetti() { const c = document.createElement('div'); c.className = 'conf'; const cs = getComputedStyle(document.documentElement), cols = ['--green', '--pink', '--purple', '--sun', '--sky', '--teal'].map((v) => cs.getPropertyValue(v).trim() || '#22C55E');
  for (let i = 0; i < 46; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length];
    p.style.animationDelay = (Math.random() * 0.6) + 's'; p.style.transform = 'rotate(' + (Math.random() * 180) + 'deg)'; c.appendChild(p); }
  app.appendChild(c); setTimeout(() => c.remove(), 3400); }

// One icon set for the whole app: Tabler Icons (MIT licence, tabler.io/icons), outline, 24 px grid.
const ICON = {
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
  grid: '<path d="M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M14 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/><path d="M14 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4"/>',
  dots: '<path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  eye: '<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6"/>',
  compass: '<path d="M8 16l2 -6l6 -2l-2 6l-6 2"/><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M12 3l0 2"/><path d="M12 19l0 2"/><path d="M3 12l2 0"/><path d="M19 12l2 0"/>',
  route: '<path d="M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4"/><path d="M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5"/>',
  sticker: '<path d="M20 12l-2 .5a6 6 0 0 1 -6.5 -6.5l.5 -2l8 8"/><path d="M20 12a8 8 0 1 1 -8 -8"/>',
  palette: '<path d="M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25"/><path d="M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  instagram: '<path d="M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4l0 -10"/><path d="M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 0 0 -7 0"/><path d="M17 7v.01"/>',
  whatsapp: '<path d="M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9"/><path d="M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1"/>',
  friends: '<path d="M5 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 22v-5l-1 -1v-4a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4l-1 1v5"/><path d="M15 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M15 22v-4h-2l2 -6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1l2 6h-2v4"/>',
  seedling: '<path d="M12 10a6 6 0 0 0 -6 -6h-3v2a6 6 0 0 0 6 6h3"/><path d="M12 14a6 6 0 0 1 6 -6h3v1a6 6 0 0 1 -6 6h-3"/><path d="M12 20l0 -10"/>',
  gavel: '<path d="M13 10l7.383 7.418c.823 .82 .823 2.148 0 2.967a2.11 2.11 0 0 1 -2.976 0l-7.407 -7.385"/><path d="M6 9l4 4"/><path d="M13 10l-4 -4"/><path d="M3 21h7"/><path d="M6.793 15.793l-3.586 -3.586a1 1 0 0 1 0 -1.414l2.293 -2.293l.5 .5l3 -3l-.5 -.5l2.293 -2.293a1 1 0 0 1 1.414 0l3.586 3.586a1 1 0 0 1 0 1.414l-2.293 2.293l-.5 -.5l-3 3l.5 .5l-2.293 2.293a1 1 0 0 1 -1.414 0"/>',
  stats: '<path d="M3 3v18h18"/><path d="M7 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M12 15a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M10.16 10.62l2.34 2.88"/><path d="M15.088 13.328l2.837 -4.586"/>'
};
// Small "i" button next to a section title; opens a gentle explanation (texts: info_<key>).
const INFO_T = { steps: 'stepsForEarthToday', earth: 'earthScore', missions: 'missions', moving: 'startMoving', tiers: 'impactBanner', week: 'thisWeek', breathe: 'breatheTitle', report: 'reportTitle', recent: 'recent',
  ranks: 'ranks', patterns: 'patterns', map: 'mapTab', race: 'weekRace', rewards: 'rewards', guardians: 'myGuardians', keep: 'keepOnTrack', support: 'iSupport', live: 'liveCircle', month: 'monthChallenge',
  badges: 'badges', friends: 'friends', groups: 'myGroups', challenges: 'chTitle', tracking: 'setTracking', privacy: 'setPrivacy', share: 'shareTitle' };
const ib = (k) => `<button class="ibtn" data-a="info" data-v="${k}" aria-label="${t('moreInfo')}: ${esc(t(INFO_T[k]))}">i</button>`;
const ic = (n, s) => `<svg aria-hidden="true"${n === 'back' && D.lang === 'fa' ? ' style="transform:scaleX(-1)"' : ''} width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

// ---------- derived numbers ----------
const actPts = (a) => a.km * (PTS_PER_KM[a.kind] || 0);
const approx = (a) => (a.est ? '≈ ' : '');
function actsSince(days) { const from = Date.now() - days * 864e5; return D.acts.filter((a) => a.ts >= from); }
const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
function stepsToday() { return native ? (D.steps.date === today() ? D.steps.today : 0) : (3240 + (S.demoSteps || 0)); }
// One place computes the numbers that several screens show, so they can never disagree.
function liveVals() {
  const st = stepsToday(), goal = D.profile.goalSteps || 6000, E = earth(), T = S.trk;
  return {
    stepsToday: num(st), stepsGoal: num(goal), stepsKm: num(st * 0.00075, 1) + ' ' + t('km'),
    stepsG: num(Math.round(stepsToday() * 0.00075 * CO2_PER_KM * 1000)) + ' g', stepsCo2: '\u2248 ' + num(st * 0.00075 * CO2_PER_KM * 1000) + ' g CO\u2082 ' + t('savedShort'),
    actSteps: num(T ? trkSteps() : 0), streak: num(streak()), points: num(D.points),
    score: num(E.score), weekKm: num(E.km, 1), totalKm: num(sum(D.acts, (a) => a.km), 1),
    totalCo2: num(sum(D.acts, (a) => a.co2), 1), acts: num(D.acts.length)
  };
}
function refreshLive() {
  const v = liveVals();
  document.querySelectorAll('[data-live]').forEach((el) => { const x = v[el.dataset.live]; if (x !== undefined && el.textContent !== x) el.textContent = x; });
  document.querySelectorAll('[data-ring]').forEach((el) => {
    const pct = el.dataset.ring === 'steps' ? Math.min(1, stepsToday() / (D.profile.goalSteps || 6000)) : 0;
    const C = 2 * Math.PI * (+el.getAttribute('r') || 54); el.setAttribute('stroke-dasharray', (pct * C).toFixed(1) + ' ' + C.toFixed(1));
  });
}
function dayKm(key) { return sum(D.acts.filter((a) => dk(a.ts) === key), (a) => a.km); }
function activeDay(key) { return D.acts.some((a) => dk(a.ts) === key) || !!D.goalDays[key] || !!D.shielded[key]; }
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
// Steps: the native log (updated every ~15 min in the background, and on every live reading)
// is the single source of truth, so steps taken while Breath is closed are counted too.
function applyDaily(today, key, days) {
  const st = D.steps; if (days) for (const k of Object.keys(days)) { const v = Math.round(+days[k] || 0); if (v > (D.stepHist[k] || 0) || k !== key) D.stepHist[k] = v; }
  if (key) { st.date = key; st.today = Math.max(0, Math.round(today || 0)); D.stepHist[key] = st.today; }
  const k = st.date;
  if (st.today >= D.profile.goalSteps && !D.goalDays[k] && D.profile.onboarded) { D.goalDays[k] = 1; addPoints(20); save(); confetti(); haptic('success'); toast(t('goalReached')); checkMissions(); }
  save(); refreshLive(); if (S.screen === 'track') updateTrack();
}
function onSteps(v, today, key) {
  D.steps.last = v;
  if (today != null) { applyDaily(Math.max(today, key === D.steps.date ? (S.hcToday || 0) : 0), key); return; }
  // fallback for an old native build without the log
  const st = D.steps, k = dk(Date.now());
  if (st.date !== k) { st.date = k; st.base = v; } else if (v < (st.lastRaw || 0)) { st.base = v - ((st.lastRaw || 0) - st.base); }
  st.lastRaw = v; applyDaily(Math.max(0, v - st.base), k);
}
// Health Connect: steps from every source (watch, phone, other apps). Several apps may record the same
// steps, so we take, for each hour, the largest count among sources instead of adding them up.
function dedupHourly(samples) {
  const byHour = {};   // "YYYY-MM-DD|H" -> { source: steps }
  for (const x of samples || []) {
    const a = new Date(x.startDate).getTime(), b = Math.max(a + 1, new Date(x.endDate).getTime()), v = +x.value || 0, src = x.sourceId || 'x';
    if (!v || !isFinite(a)) continue;
    for (let t = a; t < b;) { const h = new Date(t); h.setMinutes(0, 0, 0); const end = Math.min(b, h.getTime() + 3600e3);
      const key = dk(t) + '|' + h.getHours(), part = v * (end - t) / (b - a);
      byHour[key] = byHour[key] || {}; byHour[key][src] = (byHour[key][src] || 0) + part; t = end; }
  }
  const days = {}; for (const [key, srcs] of Object.entries(byHour)) { const d = key.split('|')[0]; days[d] = (days[d] || 0) + Math.max(...Object.values(srcs)); }
  return days;
}
async function healthAvailable() { if (!Health) return false; try { const a = await Health.isAvailable(); return !!(a && a.available); } catch (e) { return false; } }
async function connectHealth() {
  // Never send people to install another app on their own: explain first (the phone's step counter works without it).
  if (!(await healthAvailable())) { S.hcHelp = true; render(true); return false; }
  try { const r = await Health.requestAuthorization({ read: ['steps'] }); const ok = (r.readAuthorized || []).includes('steps');
    D.settings.health = ok; save(); if (ok) { toast(t('hcConnected')); await syncDaily(); } else toast(t('hcDenied')); return ok; }
  catch (e) { toast(t('hcDenied')); return false; }
}
async function healthDays() {
  if (!Health || !D.settings.health) return null;
  try { const from = new Date(Date.now() - 6 * 864e5); from.setHours(0, 0, 0, 0);
    const r = await Health.readSamples({ dataType: 'steps', startDate: from.toISOString(), endDate: new Date().toISOString(), limit: 10000, ascending: true });
    return dedupHourly(r.samples); } catch (e) { return null; }
}
function pushWidget() { if (!Steps || !Steps.setWidget) return; Steps.setWidget({ goal: D.profile.goalSteps || 6000, title: t('stepsForEarthToday'), sub: t('wSub'), hcToday: S.hcToday || 0 }).catch(() => {}); }
// Final daily steps = the larger of Breath's own sensor log and Health Connect (never both added).
async function syncDaily() {
  let own = null, hc = null;
  if (Steps && Steps.getDaily) { try { own = await Steps.getDaily(); } catch (e) {} }
  hc = await healthDays();
  const key = (own && own.key) || today(), days = Object.assign({}, (own && own.days) || {});
  if (hc) for (const [d, v] of Object.entries(hc)) days[d] = Math.max(days[d] || 0, v);
  if (hc) S.hcToday = Math.round(hc[key] || 0);
  pushWidget();
  if (own || hc) { S.stepSrc = hc && (hc[key] || 0) > ((own && own.today) || 0) ? 'hc' : 'phone'; applyDaily(Math.max((own && own.today) || 0, (hc && hc[key]) || 0), key, days); }
}
let stepsListening = false;
async function startSteps() {
  if (!Steps) return false;
  try {
    const a = await Steps.isAvailable(); if (!a.available) { S.stepsState = 'none'; return false; }
    if (!stepsListening) { Steps.addListener('step', (e) => onSteps(e.steps, e.today, e.key)); stepsListening = true; }
    await Steps.start(); S.stepsState = 'on'; D.settings.stepsOn = true; save(); syncDaily(); return true;
  } catch (e) { S.stepsState = 'denied'; return false; }
}

// ---------- reminders ----------
async function scheduleReminders(ask) {
  if (AutoDet) AutoDet.setNotify({ on: !!(D.settings.notif && D.settings.autoNotify), title: t('nAutoTitle'), body: t(D.settings.autoSave ? 'nAutoSavedBody' : 'nAutoBody'), walk: t('walk'), run: t('run'), bike: t('bike'), lang: D.lang, gpsTitle: t('gpsTitle'), gpsBody: t('gpsBody'), gpsChannel: t('gpsChannel') }).catch(() => {});
  if (!Notif) return false;
  try {
    await Notif.cancel({ notifications: [101, 201, 202, 203, 204, 205, 302, 303, 210, 211, 212, 213, 214, 215, 216, 217].map((id) => ({ id })) }).catch(() => {});
    // health: "time to move" is checked on the phone by the step worker (it knows when you sat still); water is a plain schedule
    const Sy = plug('BreathSystem'); if (Sy) Sy.setMoveReminder({ on: !!(D.settings.notif && D.settings.moveOn), minutes: D.settings.moveMins, from: D.settings.wakeH, to: D.settings.sleepH, title: t('nSitTitle'), body: t('nSitBody') }).catch(() => {});
    const list = [];
    if (!D.settings.notif) { return true; }
    if (D.settings.remind) { const [h, m] = D.settings.remindAt.split(':').map(Number); list.push({ id: 101, title: t('nMoveTitle'), body: t('nMoveBody'), schedule: { on: { hour: h, minute: m } } }); }
    if (D.settings.water) { const ev = D.settings.waterEvery || 3; for (let h = D.settings.wakeH + 1, i = 0; h < D.settings.sleepH && i < 8; h += ev, i++) list.push({ id: 210 + i, title: t('nWaterTitle'), body: t('nWaterBody'), schedule: { on: { hour: h, minute: 0 } } }); }
    const ck = D.settings.checkin; if (ck.on) { const [h, m] = ck.time.split(':').map(Number); list.push({ id: 302, title: t('nCheckTitle'), body: D.guardians[0] ? tf('nCheckBody', { n: D.guardians[0].name }) : t('nCheckBody0'), schedule: { on: { weekday: ck.day + 1, hour: h, minute: m } } }); }
    if (D.settings.quiet) { const last = D.acts.length ? D.acts[D.acts.length - 1].ts : Date.now(); const at = new Date(last + D.settings.quiet * 864e5); at.setHours(18, 0, 0, 0);
      if (at.getTime() > Date.now()) list.push({ id: 303, title: t('nQuietTitle'), body: D.guardians[0] ? tf('nQuietBody', { n: D.guardians[0].name }) : t('nQuietBody0'), schedule: { at } }); }
    if (!list.length) return true;
    let p = await Notif.checkPermissions();
    if (p.display !== 'granted') { if (!ask) return false; p = await Notif.requestPermissions(); if (p.display !== 'granted') return false; }
    await Notif.schedule({ notifications: list }); return true;
  } catch (e) { return false; }
}

// ---------- cloud ----------
function cloudName() { const n = (D.profile.name || '').trim(); if (!n) return isYoung() ? 'B.' : t('friend'); return isYoung() ? n[0].toUpperCase() + '.' : n.slice(0, 24); }
// ---------- profile: what friends may see (1.0.10) ----------
if (D.avatar > 0 && D.photos[D.avatar]) { D.photos.unshift(D.photos.splice(D.avatar, 1)[0]); }
D.avatar = 0; if (!Array.isArray(D.gal) || D.gal.length !== D.photos.length) D.gal = D.photos.map(() => '');   // the main photo is always the first one; D.gal = its copy on the server
const mainPhoto = () => D.photos[0] || '';
const photoKey = () => { const m = mainPhoto(); return m ? 'q256:' + m.length + ':' + m.slice(-24) : 'none'; };
function profVis() { const v = D.settings.vis || {};
  return { photo: v.photo === 'nobody' ? 'nobody' : 'friends', stats: v.stats === 'nobody' ? 'nobody' : 'friends', phone: !isYoung() && v.phone === 'friends' && D.profile.phone ? 'friends' : 'nobody' }; }
// a small square copy (256 px) of the main photo is all that ever leaves the phone
function smallAvatar(src) { return new Promise((res) => { if (!src) return res(''); const img = new Image();
  img.onload = () => { const z = 256, c = document.createElement('canvas'), m = Math.min(img.width, img.height); c.width = c.height = z;
    c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, z, z); let q = 0.85, u = c.toDataURL('image/jpeg', q); while (u.length > 88000 && q > 0.4) { q -= 0.12; u = c.toDataURL('image/jpeg', q); } res(u); };
  img.onerror = () => res(''); img.src = src; }); }
const okAv = (src) => typeof src === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src);
function avHtml(src, name, cls, bg) { return okAv(src) ? `<img class="av ${cls || ''}" src="${src}" alt="">` : `<div class="av ${cls || ''}" style="background:${bg || 'var(--pink)'}">${esc((name || '?')[0])}</div>`; }
async function cloudSync() {
  if (!Cloud.enabled || !D.profile.onboarded) return;
  const pk = photoKey();
  try {
    await Cloud.syncProfile({ display_name: cloudName(), age_band: D.profile.age || null, goal_steps: D.profile.goalSteps, show_on_board: showLb(), offers_support: !!D.profile.offer, wants_support: !!D.profile.want,
      shares_circle: !!D.settings.shareGuardian, share_km: D.settings.sees.km !== false, share_last: D.settings.sees.last !== false, searchable: D.settings.searchable !== false, lang: D.lang, vis: profVis(), phone: isYoung() ? '' : (D.profile.phone || ''),
      ...(D.cloud.photoSent !== pk ? { avatar: await smallAvatar(mainPhoto()) } : {}) });
    if (D.cloud.photoSent !== pk) { D.cloud.photoSent = pk; save(); }
    await Cloud.flush(); await syncReports(); syncGallery();
    const days = {}; for (let i = 0; i < 7; i++) { const k = daysAgo(i); if (D.stepHist[k] != null) days[k] = D.stepHist[k]; } if (native || Object.keys(days).length) await Cloud.pushSteps(days).catch(() => {});
  } catch (e) { /* stays queued, retried next time */ }
}
// My page's gallery: larger copies of my photos, seen by the people who may see my photo. Under-18s only share the small one.
let galBusy = false;
async function syncGallery() { if (!Cloud.enabled || !D.cloud.uid || galBusy || !D.profile.onboarded) return; galBusy = true;
  try { const show = !isYoung() && profVis().photo === 'friends'; if (show) for (let i = 0; i < D.photos.length; i++) if (!D.gal[i]) { const src = D.photos[i], path = await Cloud.uploadPost(await (await fetch(src)).blob()), k = D.photos.indexOf(src); if (k >= 0) { D.gal[k] = path; save(); } }
    const L = show ? D.gal.filter(Boolean) : [], sig = L.join(); if (D.galSent !== sig) { await Cloud.pagePhotos(L); D.galSent = sig; save(); if (S.myPage) S.myPage.photos = L; } } catch (e) { /* tried again at the next sync */ } galBusy = false; }
async function photosChanged() { save(); render(true); await cloudSync(); await syncGallery(); if (S.person === D.cloud.uid) openPerson(D.cloud.uid, D.profile.name); }
async function syncReports() {
  if (!Cloud.enabled) return;
  for (const r of D.reports) {
    if (!r.cloudId) { try { r.cloudId = await Cloud.report(r); save(); } catch (e) { return; } }
  }
  try { const st = await Cloud.reportStatus(); (st || []).forEach((x) => { const r = D.reports.find((q) => q.cloudId === x.id); if (r) r.status = x.status; }); save(); } catch (e) {}
}

// ---------- tracking ----------
// Distance comes from GPS fixes smoothed by a Kalman filter (variance grows with time by the
// process noise q and shrinks with each fix by its reported accuracy). On foot, the phone's
// step sensor keeps counting with the screen off and gives a fallback distance.
const BG = plug('BackgroundGeolocation');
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
function newTrack(kind) { return { kind: kind || 'walk', state: 'idle', acc: 0, since: 0, start: 0, m: 0, pts: [], skipped: 0, gps: native ? 'wait' : 'sim', accM: null,
  watch: null, bgWatch: null, brk: true, simA: 0, gain: 0, alt: null, kf: null, stepBase: null, steps: 0, lastGood: 0, gapMs: 0, lastTick: 0, hist: [] }; }
function trkSteps() { const T = S.trk; if (!T || !FOOT[T.kind]) return 0; if (!native) return Math.round(T.m / stride());
  if (!D.steps.last) return T.steps;
  if (T.stepBase == null) { T.stepBase = D.steps.last - (T.steps || 0); }   // sensor arrived late: start counting now
  return Math.max(T.steps, Math.round(D.steps.last - T.stepBase)); }
function trkMeters() { // GPS distance, or step distance when GPS was missing for a good part of the time
  const T = S.trk, gpsM = T.m, stepM = trkSteps() * stride(), secs = Math.max(1, trkSecs());
  if (FOOT[T.kind] && stepM > gpsM && (T.gapMs / 1000 / secs > 0.3 || T.gps === 'denied')) { T.src = 'steps'; return stepM; }
  T.src = 'gps'; return gpsM;
}
async function startMotion() { if (!MotionP || !D.settings.fusion) return; try { const r = await MotionP.start(); S.motionOn = !!r.started; } catch (e) { S.motionOn = false; } }
async function readMotion() {
  if (!S.motionOn || !MotionP) return; try { const m = await MotionP.read(); if (m && m.ready) S.motion = m; } catch (e) {}
}
async function openTrack(kind) {
  S.trk = newTrack(kind); go('track'); startMotion();
  if (FOOT[kind] && native && D.settings.stepsOn !== false) startSteps();
  if (!native || (!BG && !Geo)) { S.trk.gps = 'sim'; updateTrack(); return; }
  if (BG) {
    try {
      if (Notif) { try { const p = await Notif.checkPermissions(); if (p.display !== 'granted') await Notif.requestPermissions(); } catch (e) {} }
      S.trk.bgWatch = await BG.addWatcher({ backgroundTitle: t('bgTitle'), backgroundMessage: t('bgMsg'), requestPermissions: true, stale: false, distanceFilter: 0 },
        (loc, err) => { if (err) { if (S.trk) { S.trk.gps = err.code === 'NOT_AUTHORIZED' ? 'denied' : 'weak'; updateTrack(); } return; }
          onPos({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy, altitude: loc.altitude }, timestamp: loc.time || Date.now() }); });
      return;
    } catch (e) { /* fall back to foreground GPS */ }
  }
  try {
    let p = await Geo.checkPermissions();
    if (p.location !== 'granted') p = await Geo.requestPermissions({ permissions: ['location'] });
    if (p.location !== 'granted') { S.trk.gps = 'denied'; updateTrack(); return; }
    S.trk.watch = await Geo.watchPosition({ enableHighAccuracy: !D.settings.saver, timeout: 20000, maximumAge: 2000, interval: D.settings.saver ? 10000 : 2000, minimumUpdateInterval: D.settings.saver ? 8000 : 1000 }, onPos);
  } catch (e) { S.trk.gps = 'denied'; updateTrack(); }
}
function onPos(pos, err) {
  const T = S.trk; if (!T) return;
  if (err || !pos) { T.gps = 'weak'; updateTrack(); return; }
  const c = pos.coords, t0 = pos.timestamp || Date.now();
  T.accM = c.accuracy; T.gps = c.accuracy > 30 ? 'weak' : 'ok';
  if (c.accuracy > 50) { updateTrack(); return; }                       // too vague to use at all
  if (!T.kf) T.kf = new Kalman(Q[T.kind] || 3);
  // Sensor fusion: when the accelerometer says the phone is still, trust the old position and
  // ignore GPS wander; when it says we are moving or turning, let the filter follow more freely.
  const mo = S.motion;
  if (mo) { const base = Q[T.kind] || 3; T.kf.q = mo.still ? base * 0.15 : base * (0.55 + 0.9 * (mo.motion || 0) + Math.min(1.2, (mo.turning || 0) * 0.8)); }
  T.kf.step(c.latitude, c.longitude, c.accuracy, t0);
  const p = { la: T.kf.la, lo: T.kf.lo, t: t0 };
  if (T.state === 'auto') { const lp = T.pts[T.pts.length - 1]; if (lp && hav(lp, p) > 12) { T.state = 'run'; T.since = Date.now(); T.brk = true; T.lastMove = Date.now(); speak(t('autoResumed')); } }
  if (T.state !== 'run') { drawHere(p); updateTrack(); return; }
  if (c.accuracy <= 30) T.lastGood = Date.now();
  if (c.altitude != null) { if (T.alt == null) T.alt = c.altitude; else if (c.altitude - T.alt > 4) { T.gain += c.altitude - T.alt; T.alt = c.altitude; } else if (T.alt - c.altitude > 4) T.alt = c.altitude; }
  const prev = T.pts[T.pts.length - 1];
  if (!prev || T.brk) { T.pts.push(p); T.brk = false; drawHere(p); updateTrack(); return; }
  const d = hav(prev, p), dt = Math.max(1, (p.t - prev.t) / 1000);
  if (mo && mo.still && d < 25) { T.zupt = (T.zupt || 0) + 1; drawHere(p); updateTrack(); return; }   // zero-velocity update: phone isn't moving
  if (d < Math.max(8, 3 * Math.sqrt(T.kf.v))) { drawHere(p); updateTrack(); return; }   // still within the noise: don't add distance
  const v = d / dt;
  if (v > KMH_CAP[T.kind] / 3.6) { T.skipped += d; p.gap = 1; T.pts.push(p); drawHere(p); updateTrack(); return; }
  if (v > 0.6) T.lastMove = Date.now();
  T.m += d; p.v = v; T.pts.push(p); drawSeg(prev, p, v); drawHere(p); updateTrack();
}
function trkTick() { // once a second while running: GPS gap time, pace history, demo movement
  const T = S.trk; if (!T || T.state !== 'run') return;
  const now = Date.now(); if (T.lastTick && native && now - (T.lastGood || T.since) > 15000) T.gapMs += now - T.lastTick; T.lastTick = now;
  if (T.gps === 'sim' || (!native)) { const v = KINDS[T.kind].sim / 3.6; T.m += v; T.simA += 0.035; if (T.kind === 'hike' || T.kind === 'mtb') T.gain += 0.12;
    const base = { la: 45.0625, lo: 7.6625 }, p = { la: base.la + Math.sin(T.simA) * 0.004 + T.simA * 0.0004, lo: base.lo + Math.cos(T.simA * 1.3) * 0.005, t: now, v };
    const prev = T.pts[T.pts.length - 1]; T.pts.push(p); if (prev) drawSeg(prev, p, v); drawHere(p); }
  readMotion();
  T.hist.push([now, trkMeters()]); while (T.hist.length && now - T.hist[0][0] > 60000) T.hist.shift();
  if (!native || now - (T.lastMove || T.since) < 10000) T.moving = (T.moving || 0) + 1;
  if (native && D.settings.autopause && (T.kind === 'run' || isRide(T.kind)) && trkSecs() > 30 && now - (T.lastMove || T.since) > 12000 && (!S.motion || S.motion.still || S.motion.motion < 0.12)) {
    T.acc += now - T.since; T.state = 'auto'; speak(t('autoPaused')); updateTrack(); return; }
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
function trkStart() { const T = S.trk; if (T.state === 'auto') { T.state = 'pause'; } if (T.state === 'run') { T.acc += Date.now() - T.since; T.state = 'pause'; T.brk = true; }
  else { if (!T.start) { T.start = Date.now(); T.stepBase = D.steps.last || null; } else if (T.stepBase != null && D.steps.last) { T.steps = trkSteps(); T.stepBase = D.steps.last - T.steps; }
    T.since = Date.now(); T.lastTick = 0; T.lastGood = T.lastGood || Date.now(); T.state = 'run'; T.brk = true; haptic(); } updateTrack(); }
async function stopWatch(T) { if (MotionP && S.motionOn) { try { await MotionP.stop(); } catch (e) {} S.motionOn = false; S.motion = null; }
  if (!T) return; if (T.bgWatch && BG) { try { await BG.removeWatcher({ id: T.bgWatch }); } catch (e) {} } if (T.watch && Geo) { try { await Geo.clearWatch({ id: T.watch }); } catch (e) {} } }
async function trkFinish() {
  const T = S.trk; if (!T) return; if (T.state === 'run') { T.acc += Date.now() - T.since; T.state = 'pause'; }
  await stopWatch(T);
  const secs = T.acc / 1000, meters = trkMeters(), steps = trkSteps();
  if (secs < 10 && meters < 20) { S.trk = null; toast(t('tooShort')); go('home'); return; }
  const km = meters / 1000, before = level();
  const a = { id: Date.now().toString(36), kind: T.kind, km, secs, moving: T.moving || 0, co2: km * CO2_PER_KM, ts: T.start || Date.now(), end: Date.now(), skippedKm: T.skipped / 1000, sim: !native || T.gps === 'sim', gain: Math.round(T.gain), steps, src: T.src || 'gps',
    pts: T.pts.filter((p, i) => i % Math.max(1, Math.ceil(T.pts.length / 300)) === 0).map((p) => [+p.la.toFixed(5), +p.lo.toFixed(5), p.v ? +p.v.toFixed(1) : 0]) };
  const pts = Math.round(km * PTS_PER_KM[T.kind]);
  D.acts.push(a); addPoints(pts); save(); Cloud.enabled && Cloud.queue(a);
  checkMissions(); const fresh = checkBadges();
  S.sum = { a, pts, fresh, levelUp: level() > before ? level() : 0 }; S.trk = null;
  go('summary'); confetti(); haptic('success'); if (window.Tree) setTimeout(() => Tree.react('saved'), 1200); cloudSync(); updateShields(); scheduleReminders(false);
}
const recording = () => !!(S.trk && S.trk.start && S.trk.state !== 'idle');
// While recording, closing the tracker only minimises it: the walk goes on and a live bar stays on top of every screen (1.0.18)
function trkClose() { if (recording()) { go('home'); return; } stopWatch(S.trk); S.trk = null; go('home'); }
function vMini() { if (!recording() || S.screen === 'track' || S.screen === 'ob') return ''; const T = S.trk, K = KINDS[T.kind], run = T.state === 'run';
  return `<div class="mini c-${K.c}" role="region" aria-label="${t('trkBack')}"><button class="mini-open" data-a="trk-open"><span class="mini-dot${run ? ' on' : ''}"></span>${ic(K.ic, 18)}<b id="miniT">${clock(trkSecs())}</b><span id="miniK">${num(trkMeters() / 1000, 2)} ${t('km')}</span></button>
   <button class="mini-btn" data-a="trk-go" aria-label="${t(run ? 'pause' : 'resume')}">${ic(run ? 'pause' : 'play', 18)}</button></div>`; }
function updateMini() { const a = document.getElementById('miniT'), b = document.getElementById('miniK'); if (!a || !recording()) return; a.textContent = clock(trkSecs()); b.textContent = num(trkMeters() / 1000, 2) + ' ' + t('km'); }
function updateTrack() {
  const T = S.trk; if (!T || S.screen !== 'track') return;
  const secs = trkSecs(), m = trkMeters(), km = m / 1000, ride = isRide(T.kind);
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('tSteps', num(trkSteps())); set('tDist', num(km, 2)); set('tTime', clock(secs)); set('tCo2', num(km * CO2_PER_KM, 2)); set('tGain', num(T.gain) + ' m');
  const h = T.hist, w = h.length > 1 ? [h[0], h[h.length - 1]] : null, dm = w ? w[1][1] - w[0][1] : 0, ds = w ? (w[1][0] - w[0][0]) / 1000 : 0;
  if (ride) { set('tPace', secs > 5 ? num(km / (secs / 3600), 1) : '–'); set('tNow', ds > 10 ? num(dm / 1000 / (ds / 3600), 1) : '–'); }
  else { set('tPace', paceTxt(secs, m)); set('tNow', ds > 10 && dm > 10 ? paceTxt(ds, dm) : '–'); }
  set('tSrc', T.src === 'steps' ? t('srcSteps') : t('srcGps'));
  const g = T.gps === 'ok' ? tf('gpsOk', { m: num(T.accM || 0) }) : t('gps_' + T.gps);
  set('tGps', T.state === 'auto' ? t('autoPausedShort') : g); set('tBtn', T.state === 'run' ? t('pause') : T.state === 'pause' || T.state === 'auto' ? t('resume') : t('start'));
  const b = document.getElementById('tBtn'); if (b) b.className = 'btn grow ' + (T.state === 'run' ? 'soft' : '');
  const f = document.getElementById('tFin'); if (f) f.disabled = !T.start;
  const ch = document.getElementById('tKinds'); if (ch) ch.style.display = T.start ? 'none' : '';
  const sk = document.getElementById('tSkip'); if (sk) sk.textContent = T.skipped > 30 ? tf('skipped', { km: num(T.skipped / 1000, 2) }) : '';
}

// ---------- maps ----------
// Keyless tile sources only. (CARTO's basemaps now return an "API KEY REQUIRED" image.)
const TILES = [
  ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }],
  ['https://tile.openstreetmap.de/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 18 }],
  ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { subdomains: 'abc', attribution: '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)', maxZoom: 17 }]
];
// Try each tile source; if none loads (offline, blocked), fall back to drawing the route without a background map.
function addTiles(m, el, pts) {
  let i = 0, ok = false, errs = 0, layer = null;
  // Some providers answer 200 with a "key required" placeholder, so check a sample tile really is a map.
  const looksBlank = (img) => { try { const c = document.createElement('canvas'); c.width = c.height = 16;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data;
      let mn = 255, mx = 0; for (let p = 0; p < d.length; p += 4) { const g = (d[p] + d[p + 1] + d[p + 2]) / 3; if (g < mn) mn = g; if (g > mx) mx = g; }
      return mx - mn < 6; } catch (e) { return false; } };
  const M = MAP_ST[D.settings.mapLook] || MAP_ST.std, SRC = M.src.concat([0, 1, 2].filter((q) => !M.src.includes(q))).map((q) => TILES[q]);
  el.classList.add('mk-' + (D.settings.mapLook || 'std'));
  const fail = () => { killMap(); el.innerHTML = routeSvg(pts) + `<div class="pill" style="position:absolute;bottom:10px;inset-inline-start:10px;background:var(--card)">${t('mapOffline')}</div>`; el.style.position = 'relative'; };
  const use = () => {
    if (layer) { try { m.removeLayer(layer); } catch (e) {} }
    if (i >= SRC.length) { fail(); return; }
    layer = L.tileLayer(SRC[i][0], Object.assign({ crossOrigin: true }, SRC[i][1])); errs = 0;
    let checked = 0;
    layer.on('tileload', (e) => { ok = true;
      if (checked < 3) { checked++; if (looksBlank(e.tile) && checked >= 2 && i < SRC.length - 1) { ok = false; i++; use(); } } });
    layer.on('tileerror', () => { if (!ok && ++errs >= 4) { i++; use(); } });
    layer.addTo(m);
  };
  if (navigator.onLine === false) { setTimeout(fail, 0); return; }
  use();
  [60, 300, 900, 1800].forEach((ms) => setTimeout(() => { try { if (map === m) m.invalidateSize(); } catch (e) {} }, ms));
  setTimeout(() => { if (!ok && map === m) { i = Math.max(i, 1); if (i < SRC.length) use(); else fail(); } }, 7000);
}
function killMap() { if (map) { try { map.remove(); } catch (e) {} map = null; mapLayer = null; } }
function makeMap(id, pts, live) {
  killMap(); const el = document.getElementById(id); if (!el) return;
  if (!native || !window.L) { el.innerHTML = routeSvg(pts); return; } // the web demo can't load map tiles
  map = L.map(el, { zoomControl: false, attributionControl: true }).setView(pts.length ? [pts[pts.length - 1][0], pts[pts.length - 1][1]] : [45.0703, 7.6869], 16);
  mapLayer = L.layerGroup().addTo(map); addTiles(map, el, pts);
  for (let i = 1; i < pts.length; i++) L.polyline([[pts[i - 1][0], pts[i - 1][1]], [pts[i][0], pts[i][1]]], { color: speedColor(pts[i][2] || 1.4), weight: 7, lineCap: 'round' }).addTo(mapLayer);
  if (pts.length > 1) map.fitBounds(pts.map((p) => [p[0], p[1]]), { padding: [30, 30] });
  lookBtn(el); map.userMoved = false; map.on('dragstart', () => { map.userMoved = true; });
}
function lookBtn(el) { el.insertAdjacentHTML('beforeend', `<button class="lookbtn" data-a="map-look" aria-label="${t('mapLookBtn')}">${ic('map', 22)}</button>`); }
function makeMultiMap(id, acts) {
  killMap(); const el = document.getElementById(id); if (!el) return;
  if (!native || !window.L || !acts.length) { el.innerHTML = routesSvg(acts); return; }
  map = L.map(el, { zoomControl: true, attributionControl: true }).setView([45.0703, 7.6869], 13);
  mapLayer = L.layerGroup().addTo(map); const all = []; addTiles(map, el, acts.flatMap((a) => a.pts));
  acts.forEach((a) => { const ll = a.pts.map((p) => [p[0], p[1]]); all.push(...ll); L.polyline(ll, { color: KIND_HEX[a.kind] || '#10B981', weight: 6, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }).addTo(mapLayer); });
  if (all.length) map.fitBounds(all, { padding: [24, 24] }); lookBtn(el);
}
function routesSvg(acts) {
  if (!acts.length) return routeSvg([]);
  const pts = acts.flatMap((a) => a.pts), la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]), mnA = Math.min(...la), mxA = Math.max(...la), mnO = Math.min(...lo), mxO = Math.max(...lo);
  const w = 340, h = 340, pad = 24, s = Math.min((w - 2 * pad) / Math.max(1e-6, mxO - mnO), (h - 2 * pad) / Math.max(1e-6, mxA - mnA));
  const X = (o) => pad + (o - mnO) * s + ((w - 2 * pad) - (mxO - mnO) * s) / 2, Y = (a) => h - pad - (a - mnA) * s - ((h - 2 * pad) - (mxA - mnA) * s) / 2;
  const lines = acts.map((a) => `<polyline points="${a.pts.map((p) => X(p[1]).toFixed(1) + ',' + Y(p[0]).toFixed(1)).join(' ')}" fill="none" stroke="${KIND_HEX[a.kind]}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="${w}" height="${h}" fill="var(--green-t)"/><path d="M0 90H340M0 200H340M0 290H340M80 0V340M190 0V340M280 0V340" stroke="#fff" stroke-width="9" opacity=".7"/>${lines}</svg>`;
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

// ---------- route privacy ----------
// Shared images never show where a route starts or ends, nor anything inside a private zone
// (home, work, school). Under-18s always get at least 400 m hidden and no map background.
const ZONE_R = 250;   // metres
function hideM() { return Math.max(isYoung() ? 400 : 0, D.settings.ghost || isYoung() ? (D.settings.hideM || 200) : 0); }
function zones() { return D.settings.zones || (D.settings.zones = []); }
function privateRoute(pts, hm, zs, range) {
  hm = hm == null ? hideM() : hm; zs = zs || zones();
  if (!pts || pts.length < 2) return { segs: [], hidden: false };
  const P = pts.map((p) => ({ la: p[0], lo: p[1] })), cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + hav(P[i - 1], P[i]));
  const total = cum[cum.length - 1];
  if (hm > 0 && total < 2 * hm + 100) return { segs: [], hidden: true };          // too short to show safely
  const segs = []; let cur = [], cut = false;
  for (let i = 0; i < P.length; i++) {
    const out = (range && (i < range[0] || i > range[1])) || cum[i] < hm || cum[i] > total - hm || zs.some((z) => hav(z, P[i]) < (z.r || ZONE_R));
    if (out) { if (zs.length && cum[i] >= hm && cum[i] <= total - hm) cut = true; if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(pts[i]);
  }
  if (cur.length > 1) segs.push(cur);
  return { segs, hidden: !segs.length, cut };
}

// ---------- what can be shared: one activity, a part of one, or several together ----------
// Parts and sums live only in memory (S.virt) and look like an ordinary activity to the share studio and to posts.
S.virt = {}; let virtN = 0;
const findAct = (id) => S.virt[id] || D.acts.find((a) => a.id === id);
// the private (start, end and zones hidden) route of an activity; a part never shows more than the whole would
function actPriv(a, hm) {
  if (a.list) { const L = a.list.map((x) => privateRoute(x.pts || [], hm)); return { segs: L.flatMap((x) => x.segs), kinds: L.flatMap((x, i) => x.segs.map(() => a.list[i].kind)), hidden: L.some((x) => x.hidden) && !L.some((x) => x.segs.length), cut: L.some((x) => x.cut) }; }
  return privateRoute(a.pts || [], hm, null, a.range); }
function combineActs(list, title) { list = list.slice().sort((x, y) => x.ts - y.ts); if (!list.length) return null; if (list.length === 1 && !title) return list[0];
  const by = {}; list.forEach((a) => { by[a.kind] = (by[a.kind] || 0) + a.km; }); const kind = Object.keys(by).sort((x, y) => by[y] - by[x])[0], id = 'v' + (++virtN);
  return (S.virt[id] = { id, virt: true, list, kind, by, title: title || '', n: list.length, km: sum(list, (a) => a.km), secs: sum(list, (a) => a.secs || 0), co2: sum(list, (a) => a.co2 || 0), gain: Math.round(sum(list, (a) => a.gain || 0)), steps: sum(list, (a) => a.steps || 0),
    est: list.some((a) => a.est), ts: list[list.length - 1].ts, from: list[0].ts, to: list[list.length - 1].ts, pts: list.flatMap((a) => a.pts || []) }); }
function partAct(a, f0, f1) { const P = a.pts || [], cum = [0], tm = [0]; if (P.length < 8) return a;
  for (let i = 1; i < P.length; i++) { const d = hav({ la: P[i - 1][0], lo: P[i - 1][1] }, { la: P[i][0], lo: P[i][1] }); cum.push(cum[i - 1] + d); tm.push(tm[i - 1] + d / Math.max(0.3, P[i][2] || 1.4)); }
  const T = cum[cum.length - 1], at = (f) => { let i = cum.findIndex((c) => c >= f * T); return i < 0 ? P.length - 1 : i; }, i0 = at(f0), i1 = Math.max(i0 + 1, at(f1)), kf = (cum[i1] - cum[i0]) / Math.max(1, T), tf2 = (tm[i1] - tm[i0]) / Math.max(1, tm[tm.length - 1]), id = 'part';
  return (S.virt[id] = Object.assign({}, a, { id, virt: true, part: true, base: a.id, range: [i0, i1], km: a.km * kf, secs: a.secs * tf2, co2: a.co2 * kf, steps: Math.round((a.steps || 0) * kf), gain: Math.round((a.gain || 0) * kf) })); }
const rangeActs = (k) => { const n = new Date(); n.setHours(0, 0, 0, 0); const from = k === 'today' ? n.getTime() : k === 'week' ? n.getTime() - 6 * 864e5 : new Date(n.getFullYear(), n.getMonth(), 1).getTime(); return D.acts.filter((a) => a.ts >= from); };
const actName = (a) => a.title || (a.part ? tf('partOf', { k: t(a.kind) }) : t(a.kind));

// ---------- share studio ----------
// Five looks (map, own photo, colour, transparent sticker, route line) in two shapes (post 4:5, story 9:16).
const SHARE_ST = ['km', 'time', 'pace', 'gain', 'co2', 'pts', 'steps'];
const SHARE_TPL = ['map', 'photo', 'color', 'sticker', 'route'];
const SHARE_COL = { orange: '#FC6A2C', green: '#2FA35B', white: '#FFFFFF', dark: '#17231A', speed: '' };
// Map looks: all from free, keyless map servers; light and dark are the standard map recoloured on the phone.
const MAP_ST = { std: { src: [0, 1] }, light: { src: [0, 1], f: 'grayscale(1) brightness(1.1) contrast(.8)' }, dark: { src: [0, 1], f: 'grayscale(1) invert(1) brightness(.8) contrast(.95)' }, topo: { src: [2, 0, 1] } };
function shareOpts() { const o = D.settings.share || {}, st = Object.assign({ km: true, time: true, pace: true, gain: false, co2: true, pts: false, steps: false }, o.st);
  let tpl = o.tpl || 'map', fmt = o.fmt || 'post';
  if (tpl === 'clean') tpl = 'color'; if (tpl === 'story') { tpl = o.clear ? 'sticker' : 'color'; fmt = 'story'; }   // choices saved before 1.0.19
  if (!SHARE_TPL.includes(tpl) || tpl === 'photo' || (tpl === 'map' && (isYoung() || !native))) tpl = 'color';
  return { tpl, fmt, st, map: MAP_ST[o.map] ? o.map : 'std', col: o.col in SHARE_COL ? o.col : 'orange', gift: o.gift !== false, photo: null }; }
function shareStats(a, st) {
  const ride = isRide(a.kind), out = [];
  const e = approx(a);
  if (st.km) out.push([e + num(a.km, 2), t('distanceKm')]);
  if (st.time) out.push([clock(a.secs), t('time')]);
  if (st.pace && a.km > 0.05) out.push(ride ? [e + num(a.km / Math.max(1, a.secs) * 3600, 1), t('avgSpeed')] : [e + paceTxt(a.secs, a.km * 1000), t('avgPace')]);
  if (st.gain && a.gain) out.push([num(a.gain) + ' m', t('elevation')]);
  if (st.co2) out.push([e + num(a.co2, 2), t('co2Saved')]);
  if (st.pts) out.push(['+' + num(Math.round(a.km * PTS_PER_KM[a.kind])), t('greenPoints')]);
  if (st.steps && a.steps) out.push([num(a.steps), t('shareSteps')]);
  return out;
}
const merc = (la, lo) => { const s = Math.sin(la * Math.PI / 180); return [(lo + 180) / 360 * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256]; };
// Fit route segments into a box; k = canvas pixels per zoom-0 world pixel.
function fitBox(segs, box, pad) {
  const all = segs.flat().map((p) => merc(p[0], p[1])), xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
  const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys);
  const k = Math.min(2 ** 17.4, (box.w - 2 * pad) / Math.max(1e-9, mxx - mnx), (box.h - 2 * pad) / Math.max(1e-9, mxy - mny));
  const cx = (mnx + mxx) / 2, cy = (mny + mxy) / 2;
  const ox = box.x + box.w / 2, oy = box.y + box.h / 2;
  return { k, cx, cy, ox, oy, P: (la, lo) => { const q = merc(la, lo); return [ox + (q[0] - cx) * k, oy + (q[1] - cy) * k]; } };
}
// An image that would block saving the canvas (e.g. local files in the web demo) is skipped.
function canRead(im) { try { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); return true; } catch (e) { return false; } }
function loadImg(src, ms, local) { return new Promise((res) => { const im = new Image(); if (!local) im.crossOrigin = 'anonymous'; let done = false;
  const end = (ok) => { if (!done) { done = true; res(ok && canRead(im) ? im : null); } }; im.onload = () => end(true); im.onerror = () => end(false); setTimeout(() => end(false), ms || 6000); im.src = src; }); }
// Draw map tiles under the route. Returns the credit line, or false when the map can't be drawn (offline, blocked).
async function drawTiles(x, box, f, style) {
  if (navigator.onLine === false) return false;
  const z = Math.max(3, Math.min(17, Math.floor(Math.log2(f.k / 1.3)))), ts = 256 * f.k / 2 ** z, n = 2 ** z, M = MAP_ST[style] || MAP_ST.std;
  const wx0 = f.cx + (box.x - f.ox) / f.k, wy0 = f.cy + (box.y - f.oy) / f.k, wx1 = f.cx + (box.x + box.w - f.ox) / f.k, wy1 = f.cy + (box.y + box.h - f.oy) / f.k;
  const tx0 = Math.floor(wx0 * n / 256), ty0 = Math.floor(wy0 * n / 256), tx1 = Math.floor(wx1 * n / 256), ty1 = Math.floor(wy1 * n / 256);
  if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 60) return false;
  for (const si of M.src) {
    const url = TILES[si][0], jobs = [];
    for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) {
      if (ty < 0 || ty >= n) continue; const wrap = ((tx % n) + n) % n;
      jobs.push(loadImg(url.replace('{s}', 'abc'[(tx + ty) % 3]).replace('{z}', z).replace('{x}', wrap).replace('{y}', ty)).then((im) => ({ im, tx, ty })));
    }
    const got = await Promise.all(jobs), bad = got.filter((g) => !g.im).length;
    if (bad > got.length * 0.25) continue;
    const m = document.createElement('canvas'); m.width = box.w; m.height = box.h; const y = m.getContext('2d'); y.fillStyle = '#E5E7EB'; y.fillRect(0, 0, box.w, box.h);
    for (const g of got) if (g.im) y.drawImage(g.im, f.ox - box.x + (g.tx * 256 / n - f.cx) * f.k, f.oy - box.y + (g.ty * 256 / n - f.cy) * f.k, ts + 0.7, ts + 0.7);
    try { y.getImageData(0, 0, 1, 1); } catch (e) { continue; }   // tiles without CORS would block saving the image
    x.save(); if (M.f) x.filter = M.f; x.drawImage(m, box.x, box.y); x.restore();
    return TILES[si][1].attribution;
  }
  return false;
}
function drawRoute(x, segs, f, o) {
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  for (const s of segs) {
    const pp = s.map((p) => f.P(p[0], p[1]));
    if (o.casing) { x.strokeStyle = o.casing; x.lineWidth = o.w + 12; x.beginPath(); pp.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); }
    if (o.glow) { x.shadowColor = o.glow; x.shadowBlur = 28; }
    x.lineWidth = o.w;
    if (o.color) { x.strokeStyle = o.color; x.beginPath(); pp.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); }
    else for (let i = 1; i < pp.length; i++) { x.strokeStyle = speedColor(s[i][2] || 1.4); x.beginPath(); x.moveTo(pp[i - 1][0], pp[i - 1][1]); x.lineTo(pp[i][0], pp[i][1]); x.stroke(); }
    x.shadowBlur = 0;
  }
  x.restore();
}
const cFont = (w, px) => `${w} ${px}px ${D.lang === 'fa' ? 'Vazirmatn, Nunito' : 'Nunito, Vazirmatn'}, sans-serif`;
// Text that mirrors for Persian: X is measured from the reading start edge.
function cText(x, s, X, Y, w, px, color, align, maxW) {
  const rtl = D.lang === 'fa'; x.font = cFont(w, px); x.fillStyle = color; x.direction = rtl ? 'rtl' : 'ltr';
  x.textAlign = align || 'start'; const W = x.canvas.width;
  let txt = String(s); if (maxW) while (txt.length > 3 && x.measureText(txt).width > maxW) txt = txt.slice(0, -2) + '…';
  x.fillText(txt, rtl ? W - X : X, Y);
}
function statGrid(x, stats, y, W, valPx, color, sub) {
  if (!stats.length) return; const cols = stats.length === 4 ? 2 : Math.min(3, stats.length), rows = Math.ceil(stats.length / cols), cw = (W - 160) / cols;
  stats.forEach(([v, l], i) => { const c = i % cols, r = Math.floor(i / cols), X = 80 + c * cw, Y = y + r * (valPx + 78);
    cText(x, v, X, Y + valPx, 900, valPx, color, 'start', cw - 16); cText(x, l, X, Y + valPx + 44, 700, 30, sub, 'start', cw - 16); });
  return rows * (valPx + 78);
}
function headerLine(a, commute) { const day = new Date(a.ts).toLocaleDateString(LOC(), { weekday: 'long' });
  if (a.list) return [a.title || tf('cardActsN', { n: num(a.n) }), spanTxt(a)];
  return [t(a.kind) + ' · ' + day, commute ? tf('shareCommute', { km: num(a.km, 1) }) : t('tagShort')]; }
const spanTxt = (a) => { const f = (x) => new Date(x).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }); return dk(a.from) === dk(a.to) ? new Date(a.to).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }) : f(a.from) + ' – ' + f(a.to); };
async function brandBar(x, y, W, dark) {
  const logo = await loadImg('logo.png', 3000, true);
  x.fillStyle = dark ? 'rgba(255,255,255,.12)' : '#F0FDF4'; rr(x, 60, y, W - 120, 104, 52); x.fill();
  const rtl = D.lang === 'fa', lx = rtl ? W - 76 - 72 : 76;
  if (logo) { x.save(); rr(x, lx, y + 16, 72, 72, 20); x.clip(); x.drawImage(logo, lx, y + 16, 72, 72); x.restore(); }
  cText(x, 'Breath', logo ? 170 : 100, y + 66, 900, 44, dark ? '#fff' : '#15803D', 'start');
  cText(x, 'decelio.com', W - 90, y + 64, 700, 30, dark ? 'rgba(255,255,255,.8)' : '#4B5563', 'end');
}
async function treeImg(mood, z) { return loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Nafi(mood, z, level()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')), 2000, true); }
async function drawShare(a, o) {
  const clear = o.tpl === 'sticker' || o.tpl === 'route', story = o.fmt === 'story' && !clear, W = 1080, H = story ? 1920 : 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  try { await Promise.all(['900 60px Nunito', '700 30px Nunito', '900 60px Vazirmatn', '700 30px Vazirmatn'].map((f) => document.fonts.load(f))); } catch (e) {}
  const pr = actPriv(a), segs = pr.segs, stats = shareStats(a, o.st), [h1, h2] = headerLine(a, o.commute); let note = o.note || '';
  const out = () => ({ url: c.toDataURL('image/png'), note, tpl: o.tpl, cut: pr.cut, hidden: pr.hidden });
  const gift = o.gift && a.co2 > 0 ? tf('shareGift', { g: a.co2 >= 1 ? num(a.co2, 1) + ' kg' : num(Math.round(a.co2 * 1000)) + ' g' }) : '';
  const col = SHARE_COL[o.col] === undefined ? '#FC6A2C' : SHARE_COL[o.col], logo = await loadImg('logo.png', 3000, true);
  const shadow = (v) => { x.shadowColor = v ? 'rgba(0,0,0,.45)' : 'transparent'; x.shadowBlur = v ? 16 : 0; };
  const mark = (cx, y, ink) => {   // small centred "Breath" with the logo
    x.font = cFont(900, 46); const w = x.measureText('Breath').width, tot = w + (logo ? 72 : 0), x0 = cx - tot / 2;
    if (logo) { x.save(); rr(x, x0, y - 44, 56, 56, 16); x.clip(); x.drawImage(logo, x0, y - 44, 56, 56); x.restore(); }
    x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = ink; x.fillText('Breath', x0 + (logo ? 72 : 0), y); };
  if (o.tpl === 'route') {
    if (!segs.length) { note = 'routeHidden'; const tr = await treeImg('walk', 560); if (tr) x.drawImage(tr, 260, 330, 560, 560); }
    else drawRoute(x, segs, fitBox(segs, { x: 60, y: 60, w: 960, h: 1110 }, 40), { w: 20, color: col || undefined });
    shadow(o.col !== 'dark'); mark(W / 2, H - 70, o.col === 'dark' ? '#17231A' : '#fff'); shadow(0); return out();
  }
  if (o.tpl === 'sticker') {
    const ink = o.col === 'dark' ? '#17231A' : '#fff', top = stats.slice(0, 4), rowH = 168, rh = segs.length ? 380 : 0, total = top.length * rowH + rh + (gift ? 60 : 0) + 90; let y = (H - total) / 2;
    shadow(ink === '#fff');
    for (const [v, l] of top) { cText(x, l, W / 2, y + 36, 700, 34, ink, 'center', 900); cText(x, v, W / 2, y + 122, 900, 88, ink, 'center', 960); y += rowH; }
    shadow(0);
    if (segs.length) { drawRoute(x, segs, fitBox(segs, { x: 240, y: y, w: 600, h: 350 }, 20), { w: 15, color: col || undefined }); y += rh; }
    shadow(ink === '#fff'); if (gift) { cText(x, gift, W / 2, y + 40, 700, 32, ink, 'center', 960); y += 60; } mark(W / 2, y + 76, ink); shadow(0); return out();
  }
  // full-bleed looks: map, photo, colour
  const rows = Math.ceil(stats.length / (stats.length === 4 ? 2 : 3)), valPx = story ? 76 : 66, foot = story ? 210 : 120, sy = H - foot - (gift ? 64 : 0) - rows * (valPx + 78);
  let credit = '';
  const area = { x: 0, y: story ? 330 : 220, w: W, h: sy - (story ? 390 : 270) };
  const bg = () => { const g = x.createLinearGradient(0, 0, W * 0.5, H); g.addColorStop(0, '#2F7D4F'); g.addColorStop(0.55, '#1C5A3C'); g.addColorStop(1, '#0F3325'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.arc(W * 0.86, H * 0.12, 330, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.10)'; x.beginPath(); x.ellipse(W * 0.25, H + 40, W * 0.9, H * 0.3, 0, 0, 7); x.fill(); };
  if (o.tpl === 'map') {
    const f = segs.length ? fitBox(segs, area, 90) : null; credit = f ? await drawTiles(x, { x: 0, y: 0, w: W, h: H }, f, o.map) : false;
    if (!credit) return drawShare(a, Object.assign({}, o, { tpl: 'color', note: segs.length ? 'mapFallback' : '' }));
    drawRoute(x, segs, f, { w: 15, casing: o.map === 'dark' ? 'rgba(0,0,0,.55)' : o.col === 'white' ? 'rgba(23,35,26,.65)' : '#fff', color: col || undefined });
  } else if (o.tpl === 'photo' && o.photo) {
    const im = await loadImg(o.photo, 5000, true);
    if (im) { const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); } else bg();
  } else bg();
  if (o.tpl !== 'color') { let g = x.createLinearGradient(0, 0, 0, area.y + 60); g.addColorStop(0, 'rgba(8,30,20,.74)'); g.addColorStop(1, 'rgba(8,30,20,0)'); x.fillStyle = g; x.fillRect(0, 0, W, area.y + 60);
    g = x.createLinearGradient(0, sy - 230, 0, H); g.addColorStop(0, 'rgba(8,30,20,0)'); g.addColorStop(0.42, 'rgba(8,30,20,.72)'); g.addColorStop(1, 'rgba(8,30,20,.92)'); x.fillStyle = g; x.fillRect(0, sy - 230, W, H - sy + 230); }
  const hy = story ? 190 : 100;
  cText(x, h1, 70, hy, 900, story ? 58 : 50, '#fff', 'start', W - 140); cText(x, h2, 70, hy + 56, 700, 32, 'rgba(255,255,255,.88)', 'start', W - 140);
  if (o.tpl === 'color') {
    if (segs.length) drawRoute(x, segs, fitBox(segs, area, 100), { w: 17, color: o.col === 'dark' ? '#DDEBD2' : col || undefined, glow: 'rgba(0,0,0,.25)' });
    else { const z = Math.min(area.h - 70, 520), tr = await treeImg(story ? 'cheer' : 'walk', z); if (tr) x.drawImage(tr, (W - z) / 2, area.y, z, z);
      const msg = pr.hidden && (a.pts || []).length > 1 ? t('routeHidden') : a.est ? t('estShort') : ''; if (msg) cText(x, msg, W / 2, area.y + area.h - 10, 700, 30, 'rgba(255,255,255,.85)', 'center', W - 160); }
  } else if (o.tpl === 'photo' && segs.length) { const rtl = D.lang === 'fa'; drawRoute(x, segs, fitBox(segs, { x: rtl ? 60 : W - 380, y: sy - 350, w: 320, h: 300 }, 10), { w: 12, color: col || undefined, glow: 'rgba(0,0,0,.5)' }); }
  statGrid(x, stats, sy, W, valPx, '#fff', 'rgba(255,255,255,.78)');
  const by = H - foot; if (gift) cText(x, gift, 80, by - 18, 700, 32, '#CFE8C4', 'start', W - 160);
  x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(80, by + 6, W - 160, 2);
  const lx = D.lang === 'fa' ? W - 80 - 56 : 80; if (logo) { x.save(); rr(x, lx, by + 26, 56, 56, 16); x.clip(); x.drawImage(logo, lx, by + 26, 56, 56); x.restore(); }
  cText(x, 'Breath', logo ? 152 : 80, by + 70, 900, 42, '#fff', 'start'); cText(x, 'decelio.com', W - 80, by + 68, 700, 28, 'rgba(255,255,255,.75)', 'end');
  if (credit) { x.font = '500 19px sans-serif'; x.fillStyle = 'rgba(255,255,255,.75)'; x.textAlign = 'center'; x.direction = 'ltr'; x.fillText(credit, W / 2, by + 108); }
  return out();
}
let shareSeq = 0;
function openShare(id) { const a = findAct(id); if (!a) return; const o = shareOpts();
  S.share = Object.assign(o, { id, commute: !!a.commute, url: null, note: '', busy: true }); render(true); paintShare(); }
async function paintShare() {
  const s = S.share; if (!s) return; const a = findAct(s.id); if (!a) return; const seq = ++shareSeq; s.busy = true;
  let r; try { r = await drawShare(a, s); } catch (e) { r = { url: null, note: 'shareErr' }; }
  if (seq !== shareSeq || !S.share) return; Object.assign(s, { url: r.url, note: r.note, busy: false, drawn: r.tpl });
  const im = document.getElementById('shImg'), nt = document.getElementById('shNote'), bt = document.getElementById('shGo');
  if (im && r.url) { im.src = r.url; im.style.opacity = 1; } if (nt) nt.textContent = r.note ? t(r.note) : s.tpl === 'sticker' || s.tpl === 'route' ? t('shClearHint') : ''; if (bt) bt.querySelectorAll('button').forEach((b) => { b.disabled = !r.url; });
}
function shRedo() { saveShareOpts(); S.share.url = null; render(true); paintShare(); }
// One photo from the phone for the share studio or a post: re-encoded, so camera details such as the place are gone.
let pickFor = '';
const onePic = document.createElement('input'); onePic.type = 'file'; onePic.accept = 'image/*'; onePic.hidden = true; onePic.id = 'onePic'; document.body.appendChild(onePic);
function pickPhoto(k) { pickFor = k; onePic.click(); }
onePic.addEventListener('change', async () => { const f = onePic.files && onePic.files[0]; onePic.value = ''; if (!f) return;
  const u = await compress(f, pickFor === 'share' ? 1920 : 1280, 0.82); if (!u) { toast(t('mediaErr')); return; }
  if (pickFor === 'share' && S.share) { S.share.photo = u; S.share.tpl = 'photo'; shRedo(); } else if (pickFor === 'post' && S.posting) { keepBody(); S.posting.photos = S.posting.photos.concat(u).slice(0, 6); render(true); } });
function keepBody() { const b = document.getElementById('postBody'); if (b && S.posting) S.posting.body = b.value; }
function saveShareOpts() { const s = S.share; D.settings.share = { tpl: s.tpl, fmt: s.fmt, st: s.st, map: s.map, col: s.col, gift: s.gift }; save(); }
async function sendShare(to) {
  const s = S.share; if (!s || !s.url) return; const a = findAct(s.id); if (!a) return;
  const text = (s.commute ? tf('shareTextCommute', { km: num(a.km, 1) }) : tf('shareText', { km: num(a.km, 2) })) + ' decelio.com';
  const done = () => { const k = today(); D.shareDays = D.shareDays || {}; if (!D.shareDays[k]) { D.shareDays[k] = 1; addPoints(3); toast(tf('sharedPts', { n: num(3) })); } save(); };
  if (native && FS && Sys && to && to !== 'more') {   // straight to one app, the gallery or the clipboard
    try { const w = await FS.writeFile({ path: 'breath-share.png', data: s.url.split(',')[1], directory: 'CACHE' });
      if (to === 'save') { await Sys.saveImage({ uri: w.uri, name: 'Breath-' + today() + '-' + Date.now() % 1e5 + '.png' }); toast(t('shSaved')); }
      else if (to === 'copy') { await Sys.copyImage({ uri: w.uri }); toast(t('shCopied')); }
      else await Sys.shareTo({ uri: w.uri, text, pkg: to === 'wa' ? 'com.whatsapp' : 'com.instagram.android' });
      done(); return; } catch (e) { if (to !== 'save') toast(t('shNoApp')); }   // not installed or not possible: the phone's own share sheet
  }
  if (!native && to === 'copy') { try { const blob = await (await fetch(s.url)).blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast(t('shCopied')); done(); } catch (e) { toast(t('shareErr')); } return; }
  if (native && FS && Share) {
    try { const w = await FS.writeFile({ path: 'breath-share.png', data: s.url.split(',')[1], directory: 'CACHE' });
      await Share.share({ title: 'Breath', text, files: [w.uri], dialogTitle: t('shareTitle') }); done(); } catch (e) { /* cancelled */ }
    return;
  }
  if (to !== 'save') try { const blob = await (await fetch(s.url)).blob(), f = new File([blob], 'breath.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); done(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const l = document.createElement('a'); l.href = s.url; l.download = 'breath-' + a.kind + '.png'; document.body.appendChild(l); l.click(); l.remove(); toast(t('imgSaved')); done();
}
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
async function shareText(text) { if (native && Share) { try { await Share.share({ text }); return; } catch (e) { return; } }
  try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (e) { toast(text); } }


// ---------- sharing (1.0.17): one sheet for everything — send a card to a friend or group inside Breath, post to the feed, or share an image outside ----------
// A card travels inside a normal chat message as ⟦breath:{json}⟧, so the server needs nothing new; Breath draws it as a card.
const cardTag = (c) => '\u27E6breath:' + JSON.stringify(c) + '\u27E7';
function cardText(c) {
  if (c.t === 'act') return tf('cardActText', { kind: t(c.k), km: num(c.km, 1), min: num(Math.max(1, Math.round(c.s / 60))) });
  if (c.t === 'day') return tf('cardDayText', { steps: num(c.st), km: num(c.km, 1) });
  if (c.t === 'sum') return tf('cardSumText', { n: c.n, km: num(c.km, 1), co2: num(c.c, 1) });
  if (c.t === 'week') return tf('cardWeekText', { km: num(c.km, 1), co2: num(c.c, 1) });
  if (c.t === 'ch') return tf('cardChText', { n: c.n });
  return '';
}
function shareCard(c, out) { S.shareOut = out || null; window.Chat.share(cardText(c) + '\n' + cardTag(c), c); }
function weekCard() { const from = Date.now() - 7 * 864e5, A = D.acts.filter((a) => a.ts >= from && !a.est);
  return { t: 'week', km: +sum(A, (a) => a.km).toFixed(2), c: +sum(A, (a) => a.co2 || 0).toFixed(2), n: A.length, d: Date.now() }; }
function dayCard(k) { const x = dayData(k); return { t: 'day', st: x.steps, km: +x.km.toFixed(2), c: +x.co2.toFixed(2), n: x.acts.length, d: new Date(k + 'T12:00:00').getTime() }; }
function actCard(a) { if (a.list) return { t: 'sum', n: a.title || tf('cardActsN', { n: num(a.n) }), km: +a.km.toFixed(2), c: +a.co2.toFixed(2), m: a.n, d: a.ts };
  return { t: 'act', k: a.kind, km: +(+a.km).toFixed(2), s: Math.round(a.secs || 0), c: +(+(a.co2 || 0)).toFixed(2), d: a.ts }; }
// a simple, beautiful picture for days and weeks (activities keep their map card)
async function drawSummary(c) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), rtl = D.lang === 'fa';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0E3B2E'); g.addColorStop(1, '#1F6B4E'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(155,231,196,.14)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(140 + i * 110, 1050 + (i % 3) * 40, 60, 26, (i % 2 ? .6 : -.6), 0, Math.PI * 2); x.fill(); }
  x.textAlign = 'center'; x.fillStyle = '#9BE7C4'; x.font = '800 40px Nunito, Vazirmatn, sans-serif';
  x.fillText(c.t === 'week' ? t('cardWeekTitle') : new Date(c.d).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 170);
  x.fillStyle = '#fff'; x.font = '900 150px Nunito, Vazirmatn, sans-serif';
  const big = c.t === 'day' && c.st ? num(c.st) : num(c.km, 1) + ' ' + t('km'); x.fillText(big, W / 2, 420);
  x.font = '700 44px Nunito, Vazirmatn, sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText(c.t === 'day' && c.st ? t('steps') + ' · ' + num(c.km, 1) + ' ' + t('km') : tf('cardActsN', { n: num(c.n || 0) }), W / 2, 500);
  x.font = '800 64px Nunito, Vazirmatn, sans-serif'; x.fillStyle = '#9BE7C4'; x.fillText('🌿 ' + num(c.c || 0, 2) + ' kg CO₂', W / 2, 680);
  x.font = '600 40px Nunito, Vazirmatn, sans-serif'; x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(t('co2Saved'), W / 2, 740);
  x.font = 'italic 600 42px Georgia, Vazirmatn, serif'; x.fillStyle = '#fff'; x.direction = rtl ? 'rtl' : 'ltr'; x.fillText(t('cardPoem'), W / 2, 900);
  await brandBar(x, H - 150, W, true);
  return cv.toDataURL('image/png');
}
async function shareImage(url, text, name) {
  if (native && FS && Share) { try { const w = await FS.writeFile({ path: name || 'breath-share.png', data: url.split(',')[1], directory: 'CACHE' }); await Share.share({ title: 'Breath', text, files: [w.uri], dialogTitle: t('shareTitle') }); } catch (e) { /* cancelled */ } return; }
  try { const blob = await (await fetch(url)).blob(), f = new File([blob], name || 'breath.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const l = document.createElement('a'); l.href = url; l.download = name || 'breath.png'; document.body.appendChild(l); l.click(); l.remove(); toast(t('imgSaved')); }
async function shareOutSummary(c) { try { const url = await drawSummary(c); await shareImage(url, cardText(c) + ' 🌿 decelio.com/breath.html', 'breath-' + c.t + '.png'); } catch (e) { shareText(cardText(c) + ' 🌿 decelio.com/breath.html'); } }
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


// ---------- automatic detection ----------
const AUTO_SPEED = { walk: 4.8, run: 9.5, bike: 15 };   // km/h used to estimate distance when no step data exists
const AUTO_GAP = 3 * 60e3, AUTO_NEAR = 6 * 60e3;       // merge pieces split by a short stop; "near" a bus/tram/car ride
// Turn Android's start/stop events into activities. Pure function so it can be tested.
// - pieces of the same activity split by a short stop (traffic light, shop) are merged
// - a walk or ride right before/after a vehicle trip is marked as part of a commute
// - "seen" never moves past an activity that is still going, so its end isn't lost
function autoSegments(events, seen, acts) {
  const ev = (events || []).filter((e) => e.t > seen).sort((a, b) => a.t - b.t), open = {}, segs = [];
  for (const e of ev) {
    if (!AUTO_SPEED[e.k] && e.k !== 'vehicle') continue;
    if (e.e === 1) { if (!open[e.k]) open[e.k] = e.t; }
    else if (open[e.k]) { segs.push({ k: e.k, st: open[e.k], en: e.t }); delete open[e.k]; }
  }
  const merged = [];
  for (const g of segs) { const p = merged.filter((m) => m.k === g.k).pop();
    if (p && g.st - p.en < AUTO_GAP && g.st >= p.st) p.en = Math.max(p.en, g.en); else merged.push(Object.assign({}, g)); }
  const veh = merged.filter((g) => g.k === 'vehicle');
  let last = seen; merged.forEach((g) => { last = Math.max(last, g.en); });
  const openAt = Object.values(open); if (openAt.length) last = Math.min(last, Math.min(...openAt) - 1);
  const found = [];
  for (const g of merged) {
    if (g.k === 'vehicle') continue;
    const mins = (g.en - g.st) / 60000; if (mins < 5 || mins > 600) continue;
    if ((acts || []).some((a) => a.ts < g.en && (a.end || a.ts + a.secs * 1000) > g.st)) continue;   // you already recorded it
    const commute = veh.some((v) => (v.st >= g.en - 60e3 && v.st - g.en < AUTO_NEAR) || (g.st >= v.en - 60e3 && g.st - v.en < AUTO_NEAR));
    found.push({ id: 'a' + g.st, kind: g.k, ts: g.st, secs: (g.en - g.st) / 1000, commute });
  }
  return { found, seen: Math.max(seen, last) };
}
// A route recorded in the background ([lat, lon, speed, accuracy, time] points) -> measured km and a clean route.
// Drops inaccurate fixes, GPS jitter while standing, and jumps faster than the kind allows.
function trackToAct(tr) {
  const cap = (KMH_CAP[tr.kind] || 45) * 1.3 / 3.6, out = []; let km = 0, prev = null;
  for (const q of tr.pts || []) {
    const la = q[0], lo = q[1], acc = q[3], tm = q[4]; if (!(acc <= 35)) continue;
    const p = { la, lo, t: tm };
    if (prev) { const d = hav(prev, p), dt = Math.max(1, (tm - prev.t) / 1000); if (d < Math.max(5, acc * 0.5)) continue; if (d / dt > cap) continue; km += d / 1000; out.push([la, lo, +(d / dt).toFixed(2)]); }
    else out.push([la, lo, 0]);
    prev = p;
  }
  const step = Math.max(1, Math.ceil(out.length / 400));
  return { km, pts: out.filter((q, i) => i % step === 0 || i === out.length - 1), secs: Math.max(60, ((tr.end || 0) - (tr.start || 0)) / 1000) };
}
function autoKm(f) { if (f.gps) return f.km; return f.hcSteps > 0 && STRIDE[f.kind] ? f.hcSteps * (STRIDE[f.kind] * (D.profile.sex === 'f' ? 0.93 : 1)) / 1000 : AUTO_SPEED[f.kind] * f.secs / 3600; }
// Steps in a time window from Health Connect (watch or phone), to estimate distance better than a fixed speed.
async function autoSteps(st, en) {
  if (!Health || !D.settings.health) return 0;
  try { const r = await Health.readSamples({ dataType: 'steps', startDate: new Date(st).toISOString(), endDate: new Date(en).toISOString(), limit: 2000, ascending: true });
    const d = dedupHourly(r.samples); return Math.round(sum(Object.values(d), (v) => v)); } catch (e) { return 0; }
}
async function startAuto(ask) { if (!AutoDet || !D.settings.auto) return false; try { await AutoDet.start({ ask: !!ask }); S.autoOn = true; return true; } catch (e) { S.autoOn = false; return false; } }
async function pullAuto() {
  if (!AutoDet) return; let ev = []; try { ev = (await AutoDet.getEvents()).events || []; } catch (e) { return; }
  const r = autoSegments(ev, D.autoSeen, D.acts);
  let tracks = []; if (D.settings.autoGps) { try { tracks = (await AutoDet.getTracks()).tracks || []; } catch (e) { tracks = []; } }
  const used = new Set(), near = (tr, st, en) => tr.start <= en + 180e3 && tr.end >= st - 180e3;
  for (const f of r.found) { const tr = tracks.find((x) => !used.has(x.name) && near(x, f.ts, f.ts + f.secs * 1000));
    if (tr) { const g = trackToAct(tr); used.add(tr.name); if (g.km >= 0.1 && g.pts.length > 3) Object.assign(f, { gps: true, km: g.km, pts: g.pts }); } }
  // a recording without a matching detection (Android missed the end) still becomes a suggestion
  for (const tr of tracks) { if (used.has(tr.name) || Date.now() - tr.end < 120e3) continue; used.add(tr.name);
    const g = trackToAct(tr), busy = D.acts.concat(D.inbox).some((a) => a.ts < tr.end && (a.end || a.ts + a.secs * 1000) > tr.start);
    if (!busy && g.km >= 0.3 && g.secs >= 300) r.found.push({ id: 't' + tr.start, kind: tr.kind, ts: tr.start, secs: g.secs, gps: true, km: g.km, pts: g.pts, commute: false }); }
  for (const n of used) AutoDet.deleteTrack({ name: n }).catch(() => {});
  if (tracks.length) AutoDet.clearTracksBefore({ t: Date.now() - 2 * 864e5 }).catch(() => {});
  for (const f of r.found) {
    if (f.kind !== 'bike' && !f.gps) { const n = await autoSteps(f.ts, f.ts + f.secs * 1000); if (n > 0 && n / (f.secs / 60) < 220) f.hcSteps = n; }
    const prev = D.inbox.find((x) => x.kind === f.kind && f.ts - (x.ts + x.secs * 1000) < AUTO_GAP && f.ts >= x.ts);   // continues one already waiting
    if (prev) { prev.secs = (f.ts + f.secs * 1000 - prev.ts) / 1000; prev.commute = prev.commute || f.commute; if (f.gps && prev.gps) { prev.km += f.km; prev.pts = prev.pts.concat(f.pts); } else if (f.gps || prev.gps) { prev.gps = false; prev.pts = []; }   /* a measured piece joined to an estimated one stays an estimate */ if (f.hcSteps) prev.hcSteps = (prev.hcSteps || 0) + f.hcSteps; }
    else if (!D.inbox.some((x) => x.id === f.id)) D.inbox.push(f);
  }
  D.autoSeen = r.seen;
  if (D.settings.autoSave && D.inbox.length) { const n = D.inbox.length; D.inbox.splice(0).forEach(saveDetected); checkMissions(); checkBadges(); S.autoSavedN = (S.autoSavedN || 0) + n; if (window.Tree) setTimeout(() => Tree.react('saved'), 800); }
  save(); if (r.seen) AutoDet.clearBefore({ t: r.seen - 864e5 }).catch(() => {});
  if (r.found.length && S.screen === 'home') render(true);
}
function saveDetected(f) {
  const km = autoKm(f);
  const a = { id: f.id, kind: f.kind, km, secs: f.secs, co2: km * CO2_PER_KM, ts: f.ts, end: f.ts + f.secs * 1000, auto: true, est: !f.hcSteps && !f.gps, gps: !!f.gps, commute: !!f.commute, gain: 0,
    steps: f.kind === 'bike' ? 0 : (f.hcSteps || Math.round(km * 1000 / (STRIDE[f.kind] || 0.76))), pts: f.gps ? f.pts : [] };
  D.acts.push(a); addPoints(Math.round(km * PTS_PER_KM[f.kind])); if (Cloud.enabled) Cloud.queue(a); save();
}

// ---------- voice ----------
const VW = {
  kinds: [['mtb', ['mountain bike', 'mtb', 'دوچرخه کوهستان', 'mountainbike']], ['wheel', ['wheelchair', 'ویلچر', 'sedia a rotelle', 'carrozzina', 'rollstuhl', 'rolstoel']],
    ['hike', ['hike', 'hiking', 'کوهپیمایی', 'کوه', 'escursione', 'trekking', 'wandern', 'wanderung', 'hiken', 'bergwandeling']],
    ['run', ['run', 'running', 'jog', 'دویدن', 'بدو', 'corsa', 'correre', 'corri', 'laufen', 'joggen', 'rennen', 'hardlopen']],
    ['bike', ['bike', 'cycling', 'cycle', 'ride', 'دوچرخه', 'bici', 'bicicletta', 'pedalare', 'rad', 'fahrrad', 'radfahren', 'fiets', 'fietsen']],
    ['walk', ['walk', 'walking', 'پیاده', 'camminata', 'camminare', 'cammina', 'passeggiata', 'spaziergang', 'gehen', 'spazieren', 'wandelen', 'wandeling', 'lopen']]],
  finish: ['finish', 'stop', 'end', 'done', 'پایان', 'تمام', 'fine', 'termina', 'ferma', 'beenden', 'stopp', 'ende', 'fertig', 'stoppen', 'klaar', 'beëindig'],
  pause: ['pause', 'توقف', 'pausa', 'pausiere', 'pauze'], resume: ['resume', 'continue', 'ادامه', 'riprendi', 'continua', 'weiter', 'fortsetzen', 'hervat', 'verder'],
  steps: ['step', 'قدم', 'passi', 'schritte', 'stappen'], week: ['week', 'هفته', 'settimana', 'woche'], score: ['score', 'earth', 'امتیاز', 'punteggio', 'punktzahl', 'punten'],
  breathe: ['breath', 'breathe', 'breathing', 'تنفس', 'respira', 'respiro', 'atme', 'atmen', 'atem', 'adem'], update: ['guardian', 'update', 'نگهبان', 'گزارش', 'aggiornamento', 'guardiano', 'betreuer', 'begleiter', 'bericht', 'bewaker'],
  map: ['map', 'نقشه', 'mappa', 'karte', 'kaart'], help: ['help', 'what can', 'کمک', 'aiuto', 'hilfe', 'hulp']
};
const hasAny = (txt, words) => words.some((w) => txt.includes(w));
async function speak(text) { if (!text) return; if (TTS && D.settings.voiceUpdates !== false) { try { await TTS.speak({ text, lang: LOC(), rate: 1.0 }); } catch (e) {} } }
function answer(text, stay) { if (S.voice) { S.voice.st = 'answer'; S.voice.reply = text; render(true); const me = S.voice; speak(text).then(() => { if (!stay && S.voice === me) setTimeout(() => { if (S.voice === me) voiceClose(); }, 1200); }); } else { toast(text); speak(text); } }
// Breath listens like other assistants: it shows the words as they come, notices by itself when you stop, answers in the same sheet,
// and listens again when it didn't understand. BreathVoice (VoicePlugin.java) picks a speech service that really works on this phone.
let voiceOn = null, vQuiet = null, vMax = null, vAsk = 0;
const vStopTimers = () => { clearTimeout(vQuiet); clearTimeout(vMax); };
function voiceSet(o) { S.voice = o ? Object.assign({}, S.voice || {}, o) : null; render(true); }
async function listen(again) {
  if (!Voice) { S.voiceText = true; render(true); return; }
  if (!again) vAsk = 0;
  try { const r = Sys ? await Sys.requestMic() : { mic: 'granted' }; if (r.mic !== 'granted') { voiceSet({ st: 'error', code: 'perm', text: '' }); return; } } catch (e) { /* older shell: the service asks */ }
  if (TTS) TTS.stop().catch(() => {});
  if (!voiceOn) voiceOn = Voice.addListener('voice', onVoice);
  S.voice = null; voiceSet({ st: 'listen', text: '', reply: '' }); vStopTimers(); vMax = setTimeout(() => Voice.stop().catch(() => {}), 15000);
  try { await Voice.start({ lang: LOC() }); } catch (e) { voiceSet({ st: 'error', code: 'service', text: '' }); }
}
function onVoice(e) {
  const v = S.voice; if (!v || v.st !== 'listen') return;
  if (e.type === 'level') { const el = document.getElementById('vLvl'); if (el) el.style.transform = 'scale(' + (1 + Math.max(0, Math.min(10, e.level)) / 22).toFixed(2) + ')'; return; }
  if (e.type === 'partial') { v.text = e.text; const el = document.getElementById('lsT'); if (el) el.textContent = e.text;
    clearTimeout(vQuiet); vQuiet = setTimeout(() => Voice.stop().catch(() => {}), 1700); return; }   // no new words for a moment: that was the end
  if (e.type === 'final') { vStopTimers(); haptic('light'); voiceHeard(e.text, e.all); return; }
  if (e.type === 'error') { vStopTimers(); if (v.text) voiceHeard(v.text); else voiceSet({ st: 'error', code: e.text || 'quiet' }); } }
function voiceHeard(text, all) { const L = [text].concat(all || []); voiceSet({ st: 'answer', text, reply: '' });
  const best = L.find((x) => understands(x)) || text; if (S.voice) S.voice.text = best; handleVoice(best); }
function voiceClose() { vStopTimers(); if (Voice) Voice.cancel().catch(() => {}); if (TTS) TTS.stop().catch(() => {}); voiceSet(null); }
function vListening() { const v = S.voice; if (!v) return '';
  const mic = `<button class="vmic${v.st === 'listen' ? ' on' : ''}" data-a="${v.st === 'listen' ? 'ls-stop' : 'vf-retry'}" aria-label="${t(v.st === 'listen' ? 'vcDone' : 'vcAgain')}"><i id="vLvl"></i>${ic('mic', 36)}</button>`;
  const body = v.st === 'listen' ? `<b style="font-size:18px">${t('listening')}</b><div id="lsT" class="vtx" dir="auto">${esc(v.text)}</div>${mic}<div class="mut">${t('vcAuto')}</div>`
    : v.st === 'answer' ? `<div class="vtx" dir="auto">“${esc(v.text)}”</div><div class="row" style="gap:12px;text-align:start;width:100%">${Nafi('happy', 60, level())}<b class="grow" style="font-size:17px;line-height:1.5;white-space:pre-wrap" dir="auto">${esc(v.reply || '…')}</b></div>${mic}<div class="mut">${t('vcAgain')}</div>`
    : `<b style="font-size:17px">${t(v.code === 'perm' ? 'vcPerm' : v.code === 'net' ? 'vcNet' : v.code === 'quiet' ? 'vcQuiet' : 'vcService')}</b>${v.code === 'perm' ? `<button class="btn" data-a="open-app-settings">${t('openSettings')}</button>` : mic}${v.code === 'service' || v.code === 'none' || v.code === 'quiet' ? `<button class="btn soft" data-a="vf-window">${t('vcWindow')}</button>` : ''}`;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="vf-close"><div class="card col c-teal" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:14px;align-items:center;text-align:center">${body}
    <div class="row wrap" style="gap:8px;justify-content:center">${v.st === 'listen' ? '' : ['vEx1', 'vEx2', 'vEx3'].map((k) => `<button class="chip" data-a="vf-ex" data-v="${k}">${t(k)}</button>`).join('')}</div>
    <div class="row" style="width:100%;gap:8px"><button class="btn line grow" data-a="vf-type">${ic('keyboard', 18)}${t('voiceType')}</button><button class="btn line grow" data-a="vf-close">${t('close')}</button></div></div></div>`; }
const vNorm = (x) => String(x || '').toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/[.,!?؟،]/g, ' ').replace(/\s+/g, ' ').trim();
// places and small jobs, in all five languages
const V_GO = [
  [['setting', 'تنظیم', 'impostazioni', 'einstellung', 'instelling'], () => { S.meSub = 'settings'; go('me'); S.meSub = 'settings'; render(); }],
  [['chat', 'message', 'چت', 'پیام', 'گفتگو', 'messagg', 'nachricht', 'bericht'], () => { go('together'); S.togTab = 'chats'; render(true); }],
  [['my page', 'my profile', 'صفحه من', 'صفحهٔ من', 'پروفایل', 'mia pagina', 'profilo', 'meine seite', 'profil', 'mijn pagina', 'profiel'], () => Cloud.enabled && A['my-page']()],
  [['friend', 'دوست', 'amici', 'freund', 'vriend'], () => { go('together'); S.togTab = 'people'; render(true); }],
  [['feed', ' post', 'فید', 'پست', 'beitr'], () => { go('together'); S.togTab = 'feed'; render(true); }],
  [['histor', 'activit', 'تاریخچه', 'سابقه', 'سوابق', 'فعالیت', 'cronologia', 'attività', 'verlauf', 'aktivität', 'geschiedenis', 'activiteit'], () => { S.insTab = 'history'; go('insights'); }],
  [['reward', 'جایزه', 'پاداش', 'جوایز', 'premi', 'belohnung', 'beloning'], () => { S.slide = 3; go('impact'); }],
  [['home', 'خانه', 'casa', 'startseite', 'thuis'], () => go('home')]
];
const V_WATER = ['water', 'آب خوردم', 'آب نوشیدم', 'لیوان آب', 'acqua', 'wasser', 'gedronken'];
const understands = (raw) => { const x = vNorm(raw); return !!x && (VW.kinds.some(([, w]) => hasAny(x, w)) || Object.keys(VW).some((k) => k !== 'kinds' && hasAny(x, VW[k])) || V_GO.some(([w]) => hasAny(x, w)) || hasAny(x, V_WATER) || !!(window.Tree && Tree.answerLocal(raw))); };
function handleVoice(raw) {
  const txt = vNorm(raw); if (!txt) return;
  const T = S.trk, kind = (VW.kinds.find(([, w]) => hasAny(txt, w)) || [])[0];
  if (T && hasAny(txt, VW.finish)) { answer(t('vFinish')); trkFinish(); return; }
  if (T && T.state === 'run' && hasAny(txt, VW.pause)) { trkStart(); answer(t('vPause')); return; }
  if (T && T.state !== 'run' && T.start && (hasAny(txt, VW.resume) || hasAny(txt, ['start', 'شروع', 'inizia', 'starte', 'start']))) { trkStart(); answer(t('vResume')); return; }
  if (kind && !T) { answer(tf('vStart', { k: t(kind) })); openTrack(kind).then(() => setTimeout(() => { if (S.trk && S.trk.state === 'idle') trkStart(); }, 1500)); return; }
  if (T && !T.start && hasAny(txt, ['start', 'go', 'شروع', 'inizia', 'avvia', 'starte', 'los', 'begin'])) { trkStart(); answer(t('vResume')); return; }
  if (hasAny(txt, VW.steps)) { const n = stepsToday(); answer(tf('vSteps', { n: num(n), g: num(n * 0.00075 * CO2_PER_KM * 1000) }), true); return; }
  if (hasAny(txt, VW.score)) { answer(tf('vScore', { n: num(earth().score) }), true); return; }
  if (hasAny(txt, VW.week)) { const E = earth(); answer(tf('vWeek', { km: num(E.km, 1), days: num(E.days) }), true); return; }
  if (hasAny(txt, VW.breathe)) { S.breathe = true; S.bt = 0; render(true); answer(t('vBreathe')); return; }
  if (hasAny(txt, VW.update)) { const g = D.guardians[0]; if (g) { sendTo(g, weekSummary()); answer(tf('vUpdate', { n: g.name })); } else answer(t('vNoGuardian')); return; }
  if (hasAny(txt, VW.map)) { S.insTab = 'mapTab'; go('insights'); answer(t('vMap')); return; }
  if (hasAny(txt, VW.help)) { S.meSub = 'voice'; go('me'); answer(t('vHelp')); return; }
  if (hasAny(txt, V_WATER)) { A['water-add'](); answer(tf('vWater', { n: num(careWater()) })); return; }
  const g = V_GO.find(([w]) => hasAny(txt, w)); if (g) { g[1](); answer(t('vOpen')); return; }
  const local = window.Tree && Tree.answerLocal(raw); if (local) { answer(local, true); return; }
  answer(tf('vUnknown', { q: raw.split(' | ')[0] }), true);
  if (S.voice && Voice && vAsk++ < 1) { const me = S.voice; setTimeout(() => { if (S.voice === me) listen(true); }, 2600); }
}

// ---------- invite links ----------
// t = 's': "support me" (whoever taps joins my circle as a supporter); t = 'g': "I'll be your Guardian".
function joinLink(kind) { return JOIN_URL + '?c=' + encodeURIComponent(D.cloud.code || '') + '&t=' + kind + '&l=' + D.lang; }
function onLink(url) {
  // a tapped chat notification: breath://open?chat=dm:<id>|g:<id>&name=…
  if (/^breath:\/\/open/.test(String(url))) { let q; try { q = new URL(String(url).replace(/^breath:\/\//, 'https://breath/')).searchParams; } catch (e) { return; }
    const chat = q.get('chat') || '', id = chat.slice(chat.indexOf(':') + 1), name = q.get('name') || '';
    if (!D.profile.onboarded || !/^[0-9a-f-]{36}$/.test(id)) return;
    S.bell = false; go('together'); S.togTab = 'chats';
    if (chat.startsWith('g:')) Chat.open('g', id, name); else openDm(id, name);
    return; }
  let u; try { u = new URL(String(url).replace(/^breath:\/\//, 'https://breath/')); } catch (e) { return; }
  if (u.searchParams.get('t') === 'p') { const h = (u.searchParams.get('h') || '').toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 40); if (h.length < 2 || !D.profile.onboarded || !Cloud.enabled) return;
    go('together'); cloudSync().then(() => h === D.cloud.handle ? [{ user_id: D.cloud.uid, name: D.profile.name, handle: h }] : Cloud.search(h)).then((L) => { const x = (L || []).find((y) => y.handle === h); if (x) openPerson(x.user_id, x.name); else toast(t('searchNone')); }).catch(() => toast(t('cloudErr'))); return; }
  const c = (u.searchParams.get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), k = u.searchParams.get('t') === 'g' ? 'g' : u.searchParams.get('t') === 'gr' ? 'gr' : 's';
  if (c.length < 4) return;
  S.joinAsk = { c, k, msg: '' }; if (D.profile.onboarded) render(true);
  if (k === 'gr' && Cloud.enabled && D.profile.onboarded) cloudSync().then(() => Cloud.groupByCode(c)).then((g) => { if (S.joinAsk && S.joinAsk.c === c) { S.joinAsk.g = g; if (!g) S.joinAsk.msg = t('linkInvalid'); render(true); } }).catch(() => {});
}
async function acceptJoin() {
  const J = S.joinAsk; if (!J) return;
  if (!Cloud.enabled) { J.msg = t('liveSoon'); render(true); return; }
  J.busy = true; render(true);
  if (J.k === 'gr') return joinGroupCode(J.c);
  try { await cloudSync(); const name = J.k === 'g' ? await Cloud.acceptInviter(J.c) : await Cloud.join(J.c);
    S.joinAsk = null; toast(tf(J.k === 'g' ? 'acceptedGuardian' : 'joined', { n: name })); haptic('success'); confetti(); go('together'); }
  catch (e) { const m = String(e.message); J.busy = false; J.msg = m.includes('own_code') ? t('ownCode') : m.includes('not_found') ? t('linkInvalid') : m.includes('too_many') ? t('tooManyTries') : m.includes('circle_full') ? t('circleFull') : t('cloudErr'); render(true); }
}
function vJoinAsk() { const J = S.joinAsk;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-pink" style="border-radius:32px 32px 0 0;padding:24px">
  <div style="align-self:center">${Nafi('wave', 96, level(), true)}</div>
  <h3>${J.k === 'gr' ? esc(J.g ? tf('joinAskGr', { n: J.g.name }) : t('joinAskGr0')) : t(J.k === 'g' ? 'joinAskG' : 'joinAskS')}</h3><p style="margin:0">${J.k === 'gr' ? (J.g ? esc(tf('nMembers', { n: num(+J.g.members) })) + (J.g.about ? ' · ' + esc(J.g.about) : '') : '') : t(J.k === 'g' ? 'joinAskGHint' : 'joinAskSHint')}</p>
  ${J.msg ? `<div class="tint c-sun" style="font-weight:700">${esc(J.msg)}</div>` : ''}
  <button class="btn" data-a="join-yes" ${J.busy || (J.k === 'gr' && J.msg) ? 'disabled' : ''}>${t(J.k === 'g' ? 'acceptBtn' : 'joinBtn')}</button><button class="btn line" data-a="join-no">${t('notNow')}</button></div></div>`; }

// ---------- group invite links (1.0.13): decelio.com/join.html?c=CODE&t=gr — the code alone works too ----------
const groupLinkUrl = (code) => JOIN_URL + '?c=' + encodeURIComponent(code) + '&t=gr&l=' + D.lang;
const codeFrom = (v) => { const m = String(v || '').match(/[?&]c=([A-Za-z0-9]+)/); return (m ? m[1] : String(v || '')).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
const looksLikeCode = (v) => /[?&]c=/.test(v || '') || /^[A-Za-z0-9]{8}$/.test(String(v || '').trim());
async function lookGroupCode(raw) {
  const c = codeFrom(raw); if (c.length < 6) { toast(t('linkInvalid')); return; }
  try { await cloudSync(); const g = await Cloud.groupByCode(c); if (!g) { toast(t('linkInvalid')); return; }
    if (g.joined) { S.cvNew = false; Chat.open('g', g.id, g.name, { sub: tf('nMembers', { n: num(+g.members) }) }); return; }
    S.cvNew = false; S.joinAsk = { c, k: 'gr', g, msg: '' }; render(true); }
  catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); }
}
async function joinGroupCode(c) {
  const J = S.joinAsk; if (J) { J.busy = true; render(true); }
  try { await cloudSync(); const id = await Cloud.groupJoinCode(c); S.joinAsk = null; haptic('success'); confetti(); await loadGroups();
    go('together'); S.togTab = 'chats'; const g = (S.groups || []).find((x) => x.id === id); Chat.open('g', id, g ? g.name : (J && J.g ? J.g.name : ''), { sub: g ? tf('nMembers', { n: num(+g.members) }) : '' }); }
  catch (e) { const m = String(e.message); if (J) { J.busy = false; J.msg = t(m.includes('young_link') ? 'gYoungLink' : m.includes('not_found') ? 'linkInvalid' : m.includes('too_many') ? 'tooManyTries' : 'cloudErr'); render(true); } else toast(t('cloudErr')); }
}

// ---------- guardians ----------
async function openLink(url) { try { if (Sys && /^https:\/\/(www\.)?decelio\.com\//.test(url)) { await Sys.openWeb({ url }); return true; } if (Launcher) { await Launcher.openUrl({ url }); return true; } window.open(url, '_blank'); return true; } catch (e) { return false; } }
async function sendTo(g, text) {
  const ph = (g.phone || '').replace(/[^\d+]/g, ''); let url = null;
  if (g.via === 'whatsapp' && ph) url = 'https://wa.me/' + ph.replace(/^\+/, '').replace(/^00/, '') + '?text=' + encodeURIComponent(text);
  else if (g.via === 'sms' && ph) url = 'sms:' + ph + '?body=' + encodeURIComponent(text);
  else if (g.via === 'email' && g.email) url = 'mailto:' + g.email + '?subject=' + encodeURIComponent('Breath') + '&body=' + encodeURIComponent(text);
  if (!url || !(await openLink(url))) await shareText(text);
  D.checkins.push(Date.now()); save();
}
function avatarOf(p, cls) { return p && p.photo ? `<img class="av ${cls || ''}" src="${p.photo}" alt="">` : `<div class="av ${cls || ''}" style="background:${['var(--green)', 'var(--pink)', 'var(--purple)', 'var(--sun)', 'var(--sky)'][((p && p.name) || 'x').length % 5]}">${esc(((p && p.name) || '?')[0].toUpperCase())}</div>`; }
function myAvatar(cls) { const ph = D.photos[D.avatar] || D.photos[0]; return ph ? `<img class="av ${cls || ''}" src="${ph}" alt="">` : `<div class="av ${cls || ''}">${esc((D.profile.name || 'B')[0].toUpperCase())}</div>`; }
function compress(file, max, q) { return new Promise((res) => { const img = new Image(); img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas');
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); res(c.toDataURL('image/jpeg', q)); };
  img.onerror = () => res(null); img.src = URL.createObjectURL(file); }); }
const multiIn = document.createElement('input'); multiIn.type = 'file'; multiIn.accept = 'image/*'; multiIn.multiple = true; multiIn.hidden = true; document.body.appendChild(multiIn);
const oneIn = document.createElement('input'); oneIn.type = 'file'; oneIn.accept = 'image/*'; oneIn.hidden = true; document.body.appendChild(oneIn);
multiIn.addEventListener('change', async () => { const files = [...(multiIn.files || [])].slice(0, 9 - D.photos.length); multiIn.value = '';
  for (const f of files) { const d = await compress(f, 560, 0.8); if (!d) continue; D.photos.push(d); D.gal.push(''); save(); render(true);
    if (Cloud.enabled && !isYoung() && profVis().photo === 'friends') { try { const big = await compress(f, 1280, 0.84), path = await Cloud.uploadPost(await (await fetch(big)).blob()), k = D.photos.indexOf(d); if (k >= 0) D.gal[k] = path; } catch (e) { /* the smaller copy is sent later */ } } }
  photosChanged(); if (files.length) toast(tf('photosAdded', { n: num(files.length) })); });
oneIn.addEventListener('change', async () => { const f = oneIn.files && oneIn.files[0]; oneIn.value = ''; if (!f || !S.gForm) return; S.gForm.photo = await compress(f, 240, 0.78); render(true); });

// ---------- streak shields & adaptive goal ----------
function updateShields() {
  const y = daysAgo(1), y2 = daysAgo(2);
  if (!activeDay(y) && activeDay(y2) && D.shields > 0 && !D.shielded[y]) { D.shielded[y] = 1; D.shields--; S.shieldMsg = true; }
  const sk = streak(); if (sk > 0 && sk % 7 === 0 && D.shieldAt !== today() && activeDay(today())) { D.shieldAt = today(); if (D.shields < 2) { D.shields++; toast(t('shieldEarned')); } }
  save();
}
function goalAdvice() {
  if (!native) return null; const days = [1, 2, 3, 4, 5, 6, 7].map((i) => D.stepHist[daysAgo(i)]).filter((v) => v != null); if (days.length < 5) return null;
  const avg = sum(days, (v) => v) / days.length, wk = daysAgo(0).slice(0, 8) + Math.floor(new Date().getDate() / 7);
  if (D.goalHint === wk) return null; const g = D.profile.goalSteps;
  if (avg < g * 0.5) return { down: true, n: Math.max(2000, Math.round(avg * 1.1 / 500) * 500), wk };
  if (avg > g * 1.25) return { down: false, n: Math.round(avg / 500) * 500, wk };
  return null;
}

// ---------- navigation & render ----------
// Everything that can lie on top, topmost first (the reverse of render()): back closes exactly one of them.
const BACK = [['info'], ['why'], ['bell', () => closeBell()], ['tt'], ['shareTxt', () => A['shr-close']()],
  ['cv', () => { const c = S.cv, k = ['view', 'menu', 'info', 'muteAsk', 'micAsk', 'att', 'poll'].find((x) => c[x]); if (k) { c[k] = null; render(true); } else if (c.search != null) { c.search = null; render(true); } else Chat.close(); }],
  ['voice', () => voiceClose()], ['modNote'], ['rep'], ['likers'], ['fList'], ['pageEdit'], ['postEdit'], ['posting'], ['post', () => A['post-close']()], ['avZoom'], ['personMore'], ['person', () => A['ppl-close']()], ['group', () => { S.group = null; chatPoll(false); render(true); }],
  ['remFor'], ['chBoard'], ['chNew'], ['joinAsk'], ['hcHelp'], ['pick'], ['share', () => A['sh-close']()], ['sa'], ['cheerFor'], ['report'], ['breathe', () => A['breathe-close']()], ['detail', () => A['detail-close']()], ['day'], ['voiceText'], ['cheerPick'], ['gForm'], ['cvNew'], ['gNew'], ['hSel']];
function goBack() {
  const b = BACK.find(([k]) => S[k]); if (b) { if (b[1]) b[1](); else { S[b[0]] = null; render(true); } return 'closed'; }
  if (S.screen === 'track') { trkClose(); return 'track'; }
  if (S.screen === 'ob') { if (S.ob > 0) { S.ob--; render(); } return 'ob'; }
  if (S.screen === 'me' && S.meSub) { S.meSub = null; render(); return 'sub'; }
  const p = NAV.pop(); if (p) { S.togTab = p.tg; S.insTab = p.it; go(p.s, true); if (p.m) { S.meSub = p.m; render(); } return 'prev'; }
  if (S.screen !== 'home') { go('home', true); return 'home'; }
  if (AppP) AppP.minimizeApp(); return 'out';
}
const NAV = [];   // where the person came from: the phone's back button returns there
function go(screen, back) { if (!back && D.profile.onboarded && screen !== S.screen && ['home', 'insights', 'together', 'me'].includes(S.screen)) { NAV.push({ s: S.screen, m: S.meSub, tg: S.togTab, it: S.insTab }); if (NAV.length > 20) NAV.shift(); } if (screen === 'home') NAV.length = 0; if (window.Tree && D.profile.onboarded) setTimeout(() => Tree.greet(screen), 900); if (S.screen === 'track' && screen !== 'track') killMap(); if (screen !== 'me') S.meSub = null; S.screen = screen; S.confirmDel = false; render(); const s = app.querySelector('.scr'); if (s) s.scrollTop = 0; onEnter(screen); }
async function onEnter(screen) {
  if (screen === 'together' && Cloud.enabled) { checkServer(); Chat.loadChats(); loadPeople(); loadFeed(); loadGroups(); loadChallenges(); try { S.circle = await Cloud.circle(); S.cheersIn = await Cloud.cheers(); S.week = await Cloud.week().catch(() => S.week); S.offers = await Cloud.offers().catch(() => S.offers); } catch (e) { S.circle = S.circle || []; } if (S.screen === 'together') render(true); }
  if (screen === 'insights' && Cloud.enabled && S.insTab === 'ranks') loadBoard();
}
// ---------- phone pushes (Firebase Cloud Messaging) ----------
// The phone's token goes to Supabase (push_register); the server's "push" function sends to it when the bell gets something new.
const Push = plug('PushNotifications'), Sys = plug('BreathSystem');
const openSettings = (what) => Sys ? Sys.openSettings({ what }).catch(() => toast(t('pd_permHint'))) : toast(t('pd_permHint'));
// shown in the bell and in Settings when Android blocks Breath's notifications
const notifOffCard = () => S.pushPerm === 'denied' ? `<div class="tint c-sun col" style="gap:8px" role="status"><b>${ic('bell', 18)} ${t('notifOffT')}</b><div class="mut">${t('notifOffHint')}</div><button class="btn sm" data-a="open-notif-settings">${t('openSettings')}</button></div>` : '';
// "Check phone notifications": every link of the chain, with a plain verdict for each, plus a report to copy
function vPushDiag() { const P = S.pushDiag; if (!P || P === 'busy') return P === 'busy' ? `<div class="mut">${t('loading')}</div>` : '';
  const row = (ok, label, hint) => `<div class="row" style="gap:10px;align-items:flex-start;padding:4px 0"><b style="color:${ok ? '#15803D' : '#D93025'};width:20px">${ok ? '✓' : '✗'}</b><div class="grow"><b>${label}</b>${!ok && hint ? `<div class="mut">${hint}</div>` : ''}</div></div>`;
  const s = P.server || {}, last = (s.function_answers || [])[0], lg = (s.my_log || [])[0];
  return `<div class="tint col" style="gap:2px;margin-top:8px">
   ${row(P.native, t('pd_native'), t('pd_nativeHint'))}${row(P.perm === 'granted', t('pd_perm'), t('pd_permHint'))}${row(!!P.token, t('pd_token'), t('pd_tokenHint'))}
   ${row(+s.my_phones > 0, t('pd_phone'), t('pd_phoneHint'))}${row(!!s.pg_net, 'pg_net', t('pd_pgnetHint'))}${row(!!s.configured && !!s.url_ok && !!s.secret_set, t('pd_config'), t('pd_configHint'))}
   ${row(!!last && last.status_code === 200 && !/"sent":0/.test(last.answer || ''), t('pd_fn'), last ? esc((last.status_code || '') + ' ' + (last.answer || '') + (last.timed_out ? ' (timeout)' : '')) : t('pd_fnHint'))}
   ${row(!!P.arrived, t('pd_arrivedRow'), t('pd_arrivedHint'))}
   ${lg ? `<div class="mut" style="font-size:12px">${esc(lg.info)}</div>` : ''}
   <button class="btn sm soft" data-a="push-copy" style="margin-top:6px">${ic('copy', 16)}${t('pd_copy')}</button></div>`; }
async function pushCheck() {
  S.pushDiag = 'busy'; render(true);
  const P = { native: !!Push, perm: 'n/a', token: !!D.cloud.pushTok, at: new Date().toISOString(), app: (window.BREATH_CONFIG || {}).version };
  if (Push) { try { P.perm = (await Push.checkPermissions()).receive; } catch (e) { P.perm = 'error'; }
    if (P.perm !== 'denied') { await setupPush(true); await new Promise((r) => setTimeout(r, 2500)); P.perm = (await Push.checkPermissions().catch(() => ({}))).receive || P.perm; P.token = !!D.cloud.pushTok; } }
  const t0 = Date.now();
  try { P.server = await Cloud.pushTest(); await new Promise((r) => setTimeout(r, 5000)); P.server = await Cloud.pushStatus(); } catch (e) { P.server = { error: String(e.message) }; }
  P.arrived = !!(S.pushArrived && S.pushArrived >= t0);
  S.pushDiag = P; render(true);
}
async function setupPush(ask) {
  if (!Push || !Cloud.enabled || !D.profile.onboarded || !D.settings.notif || Cloud.needsNew()) return false;
  try {
    let p = await Push.checkPermissions();
    if (p.receive !== 'granted' && p.receive !== 'denied') { if (!ask) return false; p = await Push.requestPermissions(); }
    S.pushPerm = p.receive; S.pushOk = p.receive === 'granted'; if (!S.pushOk) return false;
    await Push.createChannel({ id: 'social', name: t('pushChannel'), description: t('pushChannelHint'), importance: 4, visibility: 0, vibration: true, lights: true }).catch(() => {});
    await Push.register(); return true;
  } catch (e) { return false; }
}
if (Push) {
  Push.addListener('registration', (tk) => { if (tk && tk.value) { D.cloud.pushTok = tk.value; save(); Cloud.pushRegister(tk.value).catch(() => {}); } });
  Push.addListener('registrationError', () => { S.pushOk = false; });
  // a push while Breath is open: no system banner, the bell and a toast show it
  Push.addListener('pushNotificationReceived', (n) => { const d = (n && n.data) || {};
    if (d.type === 'test') { S.pushArrived = Date.now(); if (S.pushDiag && typeof S.pushDiag === 'object') S.pushDiag.arrived = true; toast(t('pd_arrived')); haptic('success'); render(true); return; }
    if (d.type === 'group_msg' || d.type === 'dm') { if (S.cv) Chat.pull(); else toast(n.title ? n.title + ': ' + (n.body || '') : t('n_dm').replace('{name}', d.actor || '')); if (S.screen === 'together') Chat.loadChats(); }
    const u = unreadN(); loadNotifs().then(() => { if (unreadN() !== u) render(true); }); });
  // tapping a push opens the right place (chat, request, post, group, challenge)
  Push.addListener('pushNotificationActionPerformed', (a) => { const d = (a && a.notification && a.notification.data) || {};
    if (!d.type || !D.profile.onboarded) return; loadNotifs().then(() => render(true));
    notifGo({ type: d.type, actor: d.actor_id || null, actor_name: d.actor || '', ref: d.ref || null }); });
}

// ---------- notifications (bell), direct messages, profiles ----------
const NOTIF_T = { friend: 'n_friend', guard_you: 'n_guard_you', guard_me: 'n_guard_me', accepted: 'n_accepted', comment: 'n_comment', post_cheer: 'n_post_cheer', cheer: 'n_cheer', nudge: 'n_nudge', dm: 'n_dm', challenge: 'n_challenge', group: 'n_group', follow: 'n_follow', reshare: 'n_reshare', mod_removed: 'n_mod_removed', mod_done: 'n_mod_done', comment_reply: 'n_comment_reply', nudge_water: 'n_nudge_water', nudge_sit: 'n_nudge_sit' };
// Is the server's schema.sql as new as this app? ('' = function missing, i.e. older than 1.0.11; null = could not ask)
const vNum = (v) => String(v || '').split('.').map((x) => parseInt(x, 10) || 0).reduce((a, x) => a * 1000 + x, 0);
async function checkServer() { if (!Cloud.enabled || !D.profile.onboarded) return;   // never contact the server before onboarding
  let v = await Cloud.serverVersion(); if (v !== '' && typeof v !== 'string') v = null;
  const old = Cloud.serverOld() || v === '' || (v && vNum(v) < vNum((window.BREATH_CONFIG || {}).version));
  if (v !== null || Cloud.serverOld()) { if (!!S.serverOld !== !!old) { S.serverOld = !!old; render(true); } } }
const serverCard = () => S.serverOld || Cloud.serverOld() ? `<div class="card col c-sun" role="status"><h3>${ic('info', 20)} ${t('serverOldT')}</h3><p class="mut" style="margin:0">${t('serverOldHint')}</p></div>` : '';
const unreadN = () => (Array.isArray(S.notifs) ? S.notifs.filter((n) => !n.read).length : 0);
async function loadNotifs() {
  if (!Cloud.enabled || !D.profile.onboarded || Cloud.needsNew()) return;
  try { const before = unreadN(), first = !Array.isArray(S.notifs), N = await Cloud.notifs(); S.notifs = N || [];
    const fresh = S.notifs.filter((n) => !n.read);
    if (!first && fresh.length > before && fresh[0] && !S.bell) { toast(tf(NOTIF_T[fresh[0].type] || 'n_dm', { name: fresh[0].actor_name })); haptic('light'); }
    if (S.cv && fresh.some((n) => n.type === 'dm')) Chat.pull();
    if (fresh.length > before && S.screen === 'together') Chat.loadChats();
    // a new request or an accepted one: refresh the People lists so the buttons match what the bell says
    if (!first && fresh.length > before && S.screen === 'together' && fresh.some((n) => ['friend', 'guard_you', 'guard_me', 'accepted'].includes(n.type))) loadPeople();
  } catch (e) { /* the bell just keeps what it had */ }
}
function bellBtn() { if (!Cloud.enabled || !D.profile.onboarded) return ''; const n = unreadN();
  return `<button class="mic" data-a="bell" aria-label="${t('notifsTitle')}${n ? ' (' + num(n) + ')' : ''}" style="position:relative">${ic('bell', 22)}${n ? `<span class="badge" aria-hidden="true">${n > 9 ? '9+' : num(n)}</span>` : ''}</button>`; }
function vBell() {
  const N = Array.isArray(S.notifs) ? S.notifs : null;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="bell-close"><div class="card col c-pink" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:8px;max-height:80vh;overflow-y:auto">
   <div class="row between"><h3>${ic('bell', 20)} ${t('notifsTitle')}</h3><button class="icon" data-a="bell-close" aria-label="${t('close')}">${ic('x', 20)}</button></div>
   ${serverCard()}${notifOffCard()}${N == null ? `<div class="col" style="gap:8px"><div class="skel" style="width:60%"></div><div class="skel"></div></div>` : N.length ? N.map((n, i) => `<div class="row" data-a="notif-go" data-v="${i}" role="button" tabindex="0" style="padding:10px 0;border-bottom:1.5px solid var(--line);cursor:pointer;gap:10px">
     <div class="icon" style="width:40px;height:40px;flex:none">${ic({ nudge: 'nudge', dm: 'chat', comment: 'chat', cheer: 'heart', post_cheer: 'heart', challenge: 'flag', group: 'users', reshare: 'repost', mod_removed: 'gavel', mod_done: 'check', comment_reply: 'chat', nudge_water: 'glass', nudge_sit: 'chair' }[n.type] || 'user', 18)}</div>
     <div class="grow" style="min-width:0"><div style="${n.read ? '' : 'font-weight:800'}">${esc(tf(NOTIF_T[n.type] || 'n_dm', { name: n.actor_name }))}</div><div class="mut" style="font-size:12px">${lastSeen(n.created_at)}</div></div>
     ${n.read ? '' : `<span class="dot" style="background:var(--pink-d)" aria-label="${t('unread')}"></span>`}</div>`).join('') : `<div class="mut">${t('notifsNone')}</div>`}
  </div></div>`;
}
async function openBell() { S.bell = true; render(true); await loadNotifs(); render(true); if (unreadN()) Cloud.notifsRead().catch(() => {}); }
function closeBell() { S.bell = false; (Array.isArray(S.notifs) ? S.notifs : []).forEach((n) => { n.read = true; }); render(true); }
function notifGo(n) {
  closeBell(); const who = n.actor;
  if (n.type === 'dm') return openDm(who, n.actor_name);
  if (n.type === 'group_msg' && n.ref) { go('together'); S.togTab = 'chats'; return Chat.open('g', n.ref, ''); }
  if (['comment', 'post_cheer', 'reshare', 'comment_reply'].includes(n.type) && n.ref) { go('together'); S.togTab = 'feed'; return openPost(n.ref); }
  if (n.type === 'mod_removed') { S.modNote = 'loading'; render(true); return Cloud.modNotice(n.ref).then((x) => { S.modNote = x; render(true); }).catch(() => { S.modNote = null; toast(t('cloudErr')); render(true); }); }
  if (n.type === 'mod_done') return;
  if (n.type === 'nudge_water' || n.type === 'nudge_sit' || n.type === 'nudge') { go('home'); return; }
  if (n.type === 'challenge') { go('together'); S.togTab = 'challenges'; render(true); return loadChallenges(); }
  if (n.type === 'group') { go('together'); S.togTab = 'groups'; render(true); return loadGroups(); }
  go('together'); S.togTab = 'people'; render(true); openPerson(who, n.actor_name);
}
// A person's page (my own too): the public side from page_view(), and for friends and Guardians the private side from profile_view()
async function openPerson(id, name) { if (Cloud.enabled && !Array.isArray(S.reqs)) loadPeople(); const again = S.person === id, mine = id === D.cloud.uid;
  Object.assign(S, { person: id, personName: name || '', post: null, likers: null, fList: null, unfriendAsk: null, blockAsk: null }); if (!again) Object.assign(S, { page: null, prof: null, profPosts: null, profActs: null, pDay: null, pTab: 'grid' }); render(true);
  try { const [pg, pv, ps, pa] = await Promise.all([Cloud.page(id).catch((e) => { if (e.network) throw e; return null; }), mine ? null : Cloud.profile(id), Cloud.postsOf(id).catch(() => []), mine ? [] : Cloud.friendActs(id, 60).catch(() => [])]); if (S.person !== id) return;
    S.page = pg; if (mine) S.myPage = pg; S.prof = pv || { user_id: id, none: true }; S.profPosts = ps || []; S.profActs = pa || []; }
  catch (e) { if (S.person === id) S.prof = { user_id: id, err: true }; }
  if (S.person === id) render(true); }
async function openPost(id) { S.post = id; S.comments = 'loading'; render(true);
  try { if (!findPost(id)) { S.onePost = await Cloud.postGet(id); if (!S.onePost) { S.post = null; toast(t('postGone')); render(true); return; } } S.comments = await Cloud.comments(id); loadFaces(S.comments.map((c) => c.author)); } catch (e) { S.comments = []; toast(t('cloudErr')); } render(true); }
async function loadMyPage() { if (!Cloud.enabled || !D.cloud.uid) return; try { S.myPage = await Cloud.page(D.cloud.uid); } catch (e) {} }

// Direct messages open the messenger-style chat (chat.js)
function openDm(who, name) { const f = (Array.isArray(S.friends) ? S.friends : []).find((x) => x.user_id === who); return Chat.open('dm', who, name, { avatar: f && f.avatar, sub: f && f.handle ? '@' + f.handle : '' }); }
function closeDm() { Chat.close(); }

// ---------- pull to refresh (every screen and open sheet) ----------
async function refreshNow() {
  const jobs = [];
  if (Cloud.enabled) jobs.push(cloudSync().catch(() => {}), Cloud.flush().catch(() => {}));
  if (S.group) jobs.push(loadGroupTab());
  else if (S.post) jobs.push(Cloud.comments(S.post).then((c) => { S.comments = c; }).catch(() => {}));
  else if (S.screen === 'together') jobs.push(onEnter('together'), Chat.loadChats());
  else if (S.screen === 'insights') { if (Cloud.enabled && S.insTab === 'ranks') jobs.push(loadBoard()); }
  else if (S.screen === 'home') { if (AutoDet && D.settings.auto) jobs.push(pullAuto()); jobs.push(syncDaily().catch(() => {})); }
  if (S.cv) jobs.push(Chat.pull());
  if (S.person) jobs.push(openPerson(S.person, S.personName));
  if (Cloud.enabled) jobs.push(loadNotifs(), checkServer());
  await Promise.all(jobs); render(true);
}
(function pullToRefresh() {
  let y0 = null, el = null, dy = 0; const ind = document.createElement('div');
  ind.className = 'ptr'; ind.setAttribute('aria-hidden', 'true'); document.body.appendChild(ind);
  const scroller = (t) => t && t.closest && t.closest('.ov, .scr');
  app.addEventListener('touchstart', (e) => { el = scroller(e.target); y0 = el && el.scrollTop <= 0 && !S.trk ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  app.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (el && el.scrollTop > 0) { y0 = null; dy = 0; }
    ind.style.transform = `translate(-50%, ${Math.min(dy, 90) - 50}px) rotate(${dy * 3}deg)`; ind.style.opacity = Math.min(1, dy / 70); }, { passive: true });
  app.addEventListener('touchend', async () => { const go = y0 != null && dy > 75; y0 = null; dy = 0;
    if (!go) { ind.style.transform = 'translate(-50%,-50px)'; ind.style.opacity = 0; return; }
    ind.classList.add('spin'); ind.style.transform = 'translate(-50%, 24px)'; ind.style.opacity = 1; haptic('light');
    try { await refreshNow(); } finally { ind.classList.remove('spin'); ind.style.transform = 'translate(-50%,-50px)'; ind.style.opacity = 0; } });
})();
async function peopleReq(id, kind) { if (S.gForm) S.gForm = null;
  try { const r = await Cloud.request(id, kind); toast(t(r === 'accepted' ? 'reqAccepted' : r === 'already' ? (kind === 'friend' ? 'isFriend' : 'alreadyGuard') : r === 'waiting' ? 'reqWaiting' : 'reqSentToast')); haptic('success'); }
  catch (e) { const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('not_found') ? 'reqNotFound' : e.network ? 'netErr' : 'cloudErr')); }
  if (S.found) S.found = await Cloud.search(S.pplQ).catch(() => S.found); refreshPeople();
}
async function refreshPeople() { render(true); await loadPeople(); try { S.circle = await Cloud.circle(); } catch (e) {} render(true); }
async function loadFeed() { if (!Cloud.enabled) return; if (S.feedList == null) S.feedList = 'loading'; try { S.feedList = await Cloud.feed(null); S.ends = {}; loadFaces((S.feedList || []).flatMap((x) => [x.author, x.orig && x.orig.author])); } catch (e) { S.feedList = 'error'; } if (S.screen === 'together') render(true); }
async function loadGroups() { if (!Cloud.enabled) return; try { const [g, i] = await Promise.all([Cloud.myGroups(), Cloud.groupInvites()]); S.groups = g || []; S.gInvites = i || []; } catch (e) {} if (S.screen === 'together') render(true); }
async function loadGroupTab() { const id = S.group; if (!id) return;
  try { if (S.gTab === 'feed') { S.gFeed = 'loading'; render(true); S.gFeed = await Cloud.feed(id); loadFaces((S.gFeed || []).map((x) => x.author)); }
    else if (S.gTab === 'chat') { S.chat = await Cloud.chat(id); }
    else { S.gMembers = await Cloud.groupMembers(id); if (!Array.isArray(S.friends)) await loadPeople(); Cloud.groupLink(id).then((c) => { S.gLink = Object.assign({}, S.gLink, { [id]: c }); if (S.group === id) render(true); }).catch(() => {}); } } catch (e) { if (S.gTab === 'feed') S.gFeed = 'error'; }
  if (S.group === id) { render(true); const b = document.getElementById('chatBox'); if (b) b.scrollTop = b.scrollHeight; } }
let chatTimer = null;
function chatPoll(on) { clearInterval(chatTimer); chatTimer = null; if (on) chatTimer = setInterval(async () => { if (!S.group || S.gTab !== 'chat' || document.hidden) return;
  try { const C = await Cloud.chat(S.group); if (JSON.stringify(C.map((m) => m.id)) !== JSON.stringify((S.chat || []).map((m) => m.id))) { const typing = (document.getElementById('chatIn') || {}).value || ''; S.chat = C; render(true); const i = document.getElementById('chatIn'); if (i) { i.value = typing; } const b = document.getElementById('chatBox'); if (b) b.scrollTop = b.scrollHeight; } } catch (e) {} }, 8000); }
async function morePosts(where) { const L = where === 'page' ? S.profPosts : where === 'group' ? S.gFeed : S.feedList; if (!Array.isArray(L) || !L.length || S.moreBusy) return; S.moreBusy = true; render(true); const last = L[L.length - 1].created_at;
  try { const N = (where === 'page' ? await Cloud.postsOf(S.person, last) : await Cloud.feed(where === 'group' ? S.group : null, last)) || [], add = N.filter((x) => !L.some((y) => y.id === x.id)); if (N.length < 30) (S.ends = S.ends || {})[where] = true; L.push(...add); loadFaces(add.map((x) => x.author)); } catch (e) { toast(t('cloudErr')); } S.moreBusy = false; render(true); }
const moreBtn = (L, where) => Array.isArray(L) && L.length >= 30 && !(S.ends || {})[where] ? `<button class="btn soft" data-a="more-posts" data-v="${where}" ${S.moreBusy ? 'disabled' : ''}>${t('olderPosts')}</button>` : '';
// small round photos for posts and comments: asked once per person, only where they show it to me
S.faces = {};
async function loadFaces(ids) { const L = [...new Set(ids)].filter((x) => x && S.faces[x] === undefined); if (!L.length || !Cloud.enabled) return; L.forEach((x) => { S.faces[x] = ''; });
  try { (await Cloud.faces(L) || []).forEach((x) => { if (okAv(x.avatar)) S.faces[x.user_id] = x.avatar; }); if (L.some((x) => S.faces[x])) render(true); } catch (e) { /* initials stay */ } }
const face = (id, name, cls) => Chat.avatar(id === D.cloud.uid && okAv(mainPhoto()) ? mainPhoto() : S.faces[id], name, id, cls);
const rtf = () => { try { return new Intl.RelativeTimeFormat(LOC(), { numeric: 'auto', style: 'short' }); } catch (e) { return null; } };
function ago(ts) { const s2 = (Date.now() - new Date(ts).getTime()) / 1000, f = rtf(); if (!f || s2 > 6 * 864e2) return new Date(ts).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' }); if (s2 < 60) return t('justNow'); return s2 < 3600 ? f.format(-Math.floor(s2 / 60), 'minute') : s2 < 86400 ? f.format(-Math.floor(s2 / 3600), 'hour') : f.format(-Math.floor(s2 / 86400), 'day'); }
function eachPost(id, fn) { new Set([].concat(Array.isArray(S.feedList) ? S.feedList : [], Array.isArray(S.gFeed) ? S.gFeed : [], Array.isArray(S.profPosts) ? S.profPosts : [], S.onePost || [])).forEach((x) => { if (x.id === id) fn(x); }); }
function findPost(id) { return [].concat(Array.isArray(S.feedList) ? S.feedList : [], Array.isArray(S.gFeed) ? S.gFeed : [], Array.isArray(S.profPosts) ? S.profPosts : [], S.onePost || []).find((x) => x.id === id); }
async function loadChallenges() { if (!Cloud.enabled) return; if (S.chs == null) S.chs = 'loading'; try { S.chs = await Cloud.myChallenges(); } catch (e) { S.chs = []; } if (S.screen === 'together') render(true); }
async function loadPeople() {
  try { await cloudSync(); const [f, r, m] = await Promise.all([Cloud.friends(), Cloud.requests(), Cloud.dmList().catch(() => S.dms)]); S.friends = f || []; S.reqs = r || []; S.dms = m || []; } catch (e) { S.friends = S.friends || 'error'; }
  if (S.screen === 'together') render(true);
}
async function loadBoard() { S.board = 'loading'; render(true); try { S.board = await Cloud.board(S.range === 'week' ? 7 : 30, S.rankKind === 'total' ? null : S.rankKind); } catch (e) { S.board = 'error'; } if (S.screen === 'insights') render(true); }

function render(keepScroll) {
  const root = document.documentElement; root.lang = D.lang; root.dir = D.lang === 'fa' ? 'rtl' : 'ltr'; root.dataset.theme = D.settings.theme;
  app.classList.toggle('playful', playful());
  const sc = app.querySelector('.scr'), top = keepScroll && sc ? sc.scrollTop : 0;
  killMap();
  const V = { ob: vOb, home: vHome, track: vTrack, summary: vSummary, insights: vInsights, together: vTogether, me: vMe, impact: vImpact }[S.screen];
  let html = vMini() + V() + (['home', 'insights', 'together', 'me'].includes(S.screen) ? vNav() + (window.Tree ? Tree.fab() : '') : '');
  if (S.gForm) html += vGForm(); if (S.cheerPick) html += vCheerPick(); if (S.voiceText) html += vVoiceText();
  if (S.day) html += vDay(); if (S.detail) html += vDetail(); if (S.breathe) html += vBreathe(); if (S.report) html += vReport(); if (S.cheerFor) html += vCheer(); if (S.sa) html += vSa(); if (S.share) html += vShare(); if (S.pick) html += vPick(); if (S.hcHelp) html += vHcHelp(); if (S.joinAsk && D.profile.onboarded && S.screen !== 'ob' && S.screen !== 'impact') html += vJoinAsk(); if (S.chNew) html += vChNew(); if (S.chBoard) html += vChBoard(); if (S.remFor) html += vRemind(); if (S.group) html += vGroup(); if (S.person) html += vPerson(); if (S.post) html += vPostSheet(); if (S.posting) html += vPosting(); if (S.pageEdit) html += vPageEdit(); if (S.fList) html += vFollowList(); if (S.likers) html += vLikers(); if (S.rep) html += vRep(); if (S.modNote) html += vModNote(); html += vListening(); if (S.cv) html += Chat.vChat(); if (S.shareTxt) html += Chat.vShare(); if (S.tt) html += Tree.vSheet(); if (S.bell) html += vBell(); if (S.why) html += vWhy(); if (S.info) html += vInfo();
  // a refresh in the background (new chat message, bell) must not wipe what the person is typing
  const ae = document.activeElement, keep = ae && ae.id && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && app.contains(ae) ? { id: ae.id, v: ae.value, a: ae.selectionStart, b: ae.selectionEnd } : null;
  app.innerHTML = html; paintToast(); refreshLive(); fillMedia();
  if (keep) { const n = document.getElementById(keep.id); if (n) { n.value = keep.v; n.focus(); try { n.setSelectionRange(keep.a, keep.b); } catch (e) {} } }
  const s2 = app.querySelector('.scr'); if (s2 && top) s2.scrollTop = top;
  if (S.cv) Chat.after();
  if (S.screen === 'track' && S.trk) { makeMap('tMap', S.trk.pts.map((p) => [p.la, p.lo, p.v]), true); updateTrack(); }
  if (S.screen === 'summary' && S.sum) makeMap('sMap', S.sum.a.pts || [], false);
  if (S.detail) { const a = D.acts.find((x) => x.id === S.detail); if (a && a.pts && a.pts.length > 1) makeMap('dMap', a.pts, false); }
  else if (S.screen === 'insights' && S.insTab === 'mapTab') makeMultiMap('allMap', D.acts.filter((a) => a.pts && a.pts.length > 1 && (S.mapKind === 'all' || a.kind === S.mapKind)));
  if (S.screen === 'impact') { const el = document.getElementById('slides'); let x0 = null;
    if (el) { el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      el.addEventListener('touchend', (e) => { if (x0 == null) return; let dx = e.changedTouches[0].clientX - x0; x0 = null; if (D.lang === 'fa') dx = -dx;
        if (dx < -50 && S.slide < 3) { S.slide++; render(); } else if (dx > 50 && S.slide > 0) { S.slide--; render(); } }, { passive: true }); } }
}

// ---------- views ----------
// 1.0.14: "want a Guardian?" left the start (nothing to act on yet); instead: who invited you? (they become your first Guardian)
const OB = ['hello', 'lang', 'name', 'sex', 'age', 'goal', 'offer', 'invited', 'perms', 'done'];
function vOb() {
  const step = OB[S.ob], col = ['green', 'sky', 'pink', 'purple', 'sun', 'green', 'pink', 'purple', 'sky', 'green'][S.ob];
  const P = D.profile, opt = (field, val, label) => `<button class="chip${P[field] === val ? ' on' : ''}" data-a="ob-set" data-f="${field}" data-v="${val}">${label}</button>`;
  let body = '', mood = 'happy', hero = '';
  if (step === 'hello') { hero = `<div class="col" style="align-items:center;gap:14px;padding:18px 0 6px"><img src="logo.png" alt="" width="132" height="132" style="border-radius:34px;box-shadow:0 16px 34px rgba(4,38,29,.35)"><h1 style="font-size:46px;letter-spacing:-.5px">${t('appName')}</h1><p class="mut" style="margin:0;font-weight:800;font-size:15px">${t('tagShort')}</p></div>`; body = `<p style="text-align:center;font-size:17px;margin:0;font-weight:700">${t('obHello')}</p>`; }
  if (step === 'lang') body = `<h2>${t('chooseLang')}</h2><div class="col">${LANGS.map(([c, n]) => `<button class="chip${D.lang === c ? ' on' : ''}" data-a="lang" data-v="${c}" style="min-height:54px;font-family:${c === 'fa' ? 'Vazirmatn' : 'Nunito'}">${n}</button>`).join('')}</div>`;
  if (step === 'name') body = `<h2>${t('qName')}</h2><label class="mut" for="obName">${t('qNameHint')}</label><input id="obName" class="txt" maxlength="24" autocomplete="given-name" value="${esc(P.name)}" placeholder="${t('namePh')}">`;
  if (step === 'sex') body = `<h2>${t('qSex')}</h2><div class="col">${opt('sex', 'f', t('sexF'))}${opt('sex', 'm', t('sexM'))}${opt('sex', 'o', t('sexO'))}${opt('sex', 'x', t('sexX'))}</div><p class="mut">${t('qSexWhy')}</p>`;
  if (step === 'age') body = `<h2>${t('qAge')}</h2><div class="g2">${['u13', '13-17', '18-24', '25-34', '35-49', '50+'].map((v) => opt('age', v, t('age_' + v))).join('')}</div><p class="mut">${t('qAgeWhy')}</p>`;
  if (step === 'goal') { mood = 'cheer'; body = `<h2>${t('qGoal')}</h2><div class="g2">${[4000, 6000, 8000, 10000].map((v) => `<button class="chip${P.goalSteps === v ? ' on' : ''}" data-a="ob-set" data-f="goalSteps" data-v="${v}" data-n="1">${num(v)} ${t('steps')}</button>`).join('')}</div>
    <h3 style="margin-top:6px">${t('qFocus')}</h3><div class="row wrap" style="gap:8px">${['move', 'calm', 'planet', 'event'].map((v) => opt('focus', v, t('focus_' + v))).join('')}</div>`; }
  if (step === 'offer') { mood = 'cheer'; body = `<h2>${t('qOffer')}</h2><p style="margin:0">${t('qOfferHint')}</p><div class="col">${opt('offer', true, t('yesHappy'))}${opt('offer', false, t('maybeLater'))}</div>`; }
  if (step === 'invited') { const pre = D.profile.inviter || (S.joinAsk && S.joinAsk.k === 'g' ? S.joinAsk.c : '');
    body = `<h2>${t('qInvited')}</h2><p style="margin:0">${t('qInvitedHint')}</p><label class="mut" for="obInv">${t('qInvitedLabel')}</label><input id="obInv" class="txt" dir="ltr" maxlength="40" autocapitalize="none" value="${esc(pre)}" placeholder="@sara.k / ABCD2345">${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('youngGuardian')}</div>` : ''}<div class="mut">${t('qInvitedLater')}</div>`; }
  if (step === 'want') { body = `<h2>${t('qWant')}</h2><p style="margin:0">${t('qWantHint')}</p><div class="col">${opt('want', true, t('yesPlease'))}${opt('want', false, t('notNow'))}</div>${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('youngGuardian')}</div>` : ''}`; }
  if (step === 'perms') { const r = (id, icon, c, title, hint, ok) => `<div class="card row c-${c}"><div class="icon">${ic(icon)}</div><div class="grow"><b>${title}</b><div class="mut">${hint}</div></div>${ok ? `<span class="pill">${ic('check', 16)}</span>` : `<button class="btn sm soft" data-a="${id}">${t('turnOn')}</button>`}</div>`;
    body = `<h2>${t('qPerms')}</h2><p class="mut" style="margin:0">${native ? t('qPermsHint') : t('webPerms')}</p><div class="card row c-teal"><div class="icon">${ic('check')}</div><div class="grow"><b>${t('permAuto')}</b><div class="mut">${t('permAutoHint')}</div></div>${sw2('ob-autosave', D.settings.autoSave, t('permAuto'))}</div>${r('perm-loc', 'pin', 'green', t('permLoc'), t('permLocHint'), S.permLoc)}${r('perm-steps', 'walk', 'purple', t('permSteps'), t('permStepsHint'), S.stepsState === 'on')}${r('perm-notif', 'bell', 'pink', t('permNotif'), t('permNotifHint'), S.permNotif)}`; }
  if (step === 'done') { mood = 'cheer'; body = `<h1 style="font-size:34px;text-align:center">${P.name ? tf('allSetName', { n: esc(P.name) }) : t('allSet')}</h1><p style="text-align:center;margin:0">${t('allSetHint')}</p>`; }
  const first = S.ob === 0, last = step === 'done';
  return `<div class="scr s-${col}" style="padding:22px 22px 22px">
    <div class="row between">${S.ob > 0 ? `<button class="btn sm soft" data-a="ob-back">${t('back')}</button>` : '<span></span>'}<div class="dots">${OB.map((_, i) => `<i class="${i === S.ob ? 'on' : ''}"></i>`).join('')}</div>${!last ? `<button class="btn sm line" data-a="ob-skip">${first ? t('skipAll') : t('skip')}</button>` : '<span></span>'}</div>
    ${hero || `<div style="display:flex;justify-content:center;padding:4px 0">${Nafi(mood, last ? 170 : 116, level(), last)}</div>`}
    <div class="col" style="gap:14px">${body}</div><div class="grow"></div>
    <button class="btn" data-a="ob-next" style="width:100%">${first ? t('letsStart') : last ? t('go') : t('next')}</button>
    ${first ? `<p class="mut" style="text-align:center;margin:0">${t('allOptional')}</p>` : ''}</div>`;
}

function nextTier() { for (const [id, v] of TIERS) if (D.points < v) return { id, v }; return null; }
const sw2 = (a, on, label) => `<button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label || '')}" data-a="${a}"><i></i></button>`;
// drinking and standing up: a small counter that stays on this phone, and the two reminders one tap away
const careWater = () => (D.care && D.care.d === today() ? D.care.w : 0);
function vCare() { const w = careWater(), SE = D.settings; return `<div class="card col" style="gap:12px"><div class="row between"><h3>${t('careT')}</h3><button class="btn sm soft" data-a="care-set">${ic('settings', 16)}${t('careSet')}</button></div>
  <div class="g2" style="gap:10px"><div class="ctile"><button class="row" data-a="water-add" aria-label="${t('waterAdd')}" style="width:100%;gap:10px;text-align:start">${ic('glass', 28)}<span class="grow"><b>${num(w)}/${num(8)}</b><span class="mut">${t('waterAdd')}</span></span>${ic('plus', 20)}</button><div class="glasses" aria-hidden="true">${[...Array(8)].map((_, i) => `<i class="${i < w ? 'on' : ''}"></i>`).join('')}</div><button class="chip${SE.water ? ' on' : ''}" data-a="water" aria-pressed="${!!SE.water}">${ic('bell', 15)} ${t(SE.water ? 'careOn' : 'careOff')}</button></div>
   <div class="ctile"><button class="row" data-a="why" data-v="sit" style="width:100%;gap:10px;text-align:start">${ic('chair', 28)}<span class="grow"><b>${num(SE.moveMins)} min</b><span class="mut">${t('sitT')}</span></span></button><div class="grow"></div><button class="chip${SE.moveOn ? ' on' : ''}" data-a="move-on" aria-pressed="${!!SE.moveOn}">${ic('bell', 15)} ${t(SE.moveOn ? 'careOn' : 'careOff')}</button></div></div></div>`; }
// ---------- mutualism: what each side gives and gets ----------
function vMutual() { const m = rangeActs('month'), km = sum(m, (a) => a.km), co2 = sum(m, (a) => a.co2 || 0), ap = m.some((a) => a.est) ? '≈ ' : '', k = S.mut || 'you';
  const N = [['you', 'user'], ['city', 'city'], ['shop', 'shop'], ['earth', 'globe']];
  return `${subHead(t('mutT'))}<div class="card col" style="align-items:center;text-align:center;gap:10px">${Nafi('cheer', 110, level())}<h2 style="font-size:22px">${t('mutH')}</h2><p style="margin:0;line-height:1.7">${t('mutP')}</p></div>
  <div class="mring" role="tablist">${N.map(([x, i]) => `<button role="tab" aria-selected="${k === x}" class="${k === x ? 'on' : ''}" data-a="mut" data-v="${x}">${ic(i, 26)}<b>${t('mu_' + x)}</b></button>`).join('')}</div>
  <div class="card col"><div class="row" style="align-items:flex-start"><div class="icon">${ic('hand', 20)}</div><div class="grow"><b>${t('mutGives')}</b><div>${t('mu_' + k + '_g')}</div></div></div><div class="row" style="align-items:flex-start"><div class="icon">${ic('gift', 20)}</div><div class="grow"><b>${t('mutGets')}</b><div>${t('mu_' + k + '_r')}</div></div></div></div>
  <div class="card col"><h3>${t('mutMine')}</h3><div class="g2">${stBtn(ap + num(km, 1) + ' ' + t('km'), t('mutKm'), 'km')}${stBtn(ap + num(co2, 1) + ' kg', t('mutCo2'), 'co2')}</div><button class="btn" data-a="start" data-v="walk">${ic('walk', 18)}${t('mutGo')}</button></div>
  ${isYoung() || !Cloud.enabled ? '' : `<div class="card" style="padding:4px 18px"><div class="set"><div class="grow"><b>${t('insOpt')}</b><div class="mut">${t('insOptH')}</div></div>${sw2('ins-opt', !!D.settings.insights, t('insOpt'))}</div></div>`}`; }
const stBtn = (v, l, k, id) => `<button class="st" data-a="why" data-v="${k}"><b class="big"${id ? ` id="${id}"` : ''}>${v}</b><span class="mut">${l}</span></button>`;
// tap a number: what it means and where it comes from
const WHY = { km: ['distance', 'map', 'insights'], time: ['time', 'clock'], pace: ['avgPace', 'run'], co2: ['co2Saved', 'leaf', 'mutual'], gain: ['elevation', 'mountain'], steps: ['shareSteps', 'walk'], points: ['greenPoints', 'trophy', 'impact'], streak: ['streakT', 'flame'], days: ['pDays', 'cal'], acts: ['pActs', 'list', 'insights'], sit: ['sitT', 'chair', 'care'] };
function vWhy() { const k = S.why, W = WHY[k] || WHY.km; return sheet('why-x', `<div class="row" style="gap:12px"><div class="icon">${ic(W[1], 22)}</div><h3 class="grow">${t(W[0])}</h3></div><p style="margin:0;font-size:16px;line-height:1.7">${t('why_' + k)}</p>${W[2] ? `<button class="btn" data-a="why-go" data-v="${W[2]}">${t('why_go_' + W[2])}</button>` : ''}`); }
function vStarter() {
  if (D.starterHidden) return '';
  const steps = [[!!(D.acts && D.acts.length), 'st1', 'start'], [!!D.invitedOnce, 'st2', 'invite'], [!!D.chJoinedOnce, 'st3', 'st-ch'], [!!D.guideSeen, 'st4', 'st-guide']];
  const done = steps.filter((x) => x[0]).length;
  if (done === steps.length) { return D.starterCelebrated ? '' : `<div class="card row c-green" style="gap:10px">${Nafi('cheer', 56, level())}<b class="grow">${t('st_done')}</b><button class="btn sm soft" data-a="st-hide">${t('close')}</button></div>`; }
  return `<div class="card col c-green" style="gap:8px"><div class="row between"><h3>${ic('sparkle', 20)} ${t('st_T')}</h3><span class="pill">${num(done)}/${num(steps.length)}</span></div>
   <div class="bar"><i style="width:${done / steps.length * 100}%"></i></div>
   ${steps.map(([ok, k, a]) => `<button class="lrow" data-a="${ok ? 'noop' : a}" data-v="walk" style=""><span style="width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none;${ok ? 'background:var(--green);color:#fff' : 'border:2px solid var(--line)'}">${ok ? ic('check', 14) : ''}</span><span class="grow" style="text-align:start;${ok ? 'color:var(--green-d,#047857);font-weight:800' : ''}">${t(k)}</span>${ok ? '' : ic('chev', 18)}</button>`).join('')}
   <button class="mut" data-a="st-hide" style="background:none;border:0;align-self:flex-end;min-height:44px;min-width:64px;font-size:13px">${t('st_hide')}</button></div>`;
}
function vHome() {
  const P = D.profile, st = stepsToday(), goal = P.goalSteps, pct = Math.min(1, st / goal), C = 2 * Math.PI * 54, E = earth(), lv = level(), sk = streak();
  const mood = pct >= 1 ? 'cheer' : pct >= 0.5 ? 'walk' : new Date().getHours() < 9 ? 'sleepy' : 'wave';
  const lastAct = D.acts.length ? D.acts[D.acts.length - 1].ts : 0, away = lastAct && Date.now() - lastAct > 3 * 864e5;
  const msg = pct >= 1 ? t('msgGoal') : pct >= 0.5 ? t('msgHalf') : sk >= 2 ? tf('msgStreak', { n: num(sk) }) : away ? t('msgComeback') : t('msgStart');
  const ms = missionsToday(), wk = [...Array(7)].map((_, i) => { const k = daysAgo(6 - i); return { k, km: dayKm(k), d: new Date(Date.now() - (6 - i) * 864e5) }; });
  const mx = Math.max(1, ...wk.map((w) => w.km)), recent = D.acts.slice(-3).reverse(), h = new Date().getHours(), nt = nextTier();
  const stepsBtn = native && S.stepsState !== 'on' ? `<button class="wpill" data-a="perm-steps" style="border:0">${ic('walk', 16)}${t('turnOnSteps')}</button>` : '';
  return `<div class="scr">
  <div class="hero">
   <svg class="hills" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70C70 20 130 40 200 66S330 20 400 56V150H0Z" fill="var(--green)" opacity=".16"/><path d="M0 104C90 60 160 84 230 100S350 74 400 96V150H0Z" fill="var(--green)" opacity=".2"/></svg>
   <div class="row between hd"><div><div class="mut">${t(h < 12 ? 'helloM' : h < 18 ? 'helloA' : 'helloE')}</div><h2 dir="auto">${P.name ? esc(P.name) : t('friendCap')}</h2></div>
    <div class="row" style="gap:8px"><button class="mic" data-a="voice" aria-label="${t('voiceBtn')}">${ic('mic', 21)}</button>${bellBtn()}</div></div>
   <div class="hring"><svg width="246" height="246" viewBox="0 0 124 124" role="img" aria-label="${num(st)} / ${num(goal)}"><circle cx="62" cy="62" r="54" fill="none" stroke="var(--card)" stroke-width="6"/><circle data-ring="steps" cx="62" cy="62" r="54" fill="none" stroke="var(--green-d)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 62 62)"/></svg><div class="tree">${Nafi(mood, 176, lv, playful())}</div></div>
   <div class="hnum" data-live="stepsToday">${num(st)}</div>
   <div class="row" style="gap:4px;justify-content:center"><span class="mut" style="font-size:14.5px">${t('stepsForEarthToday')} / <span data-live="stepsGoal">${num(goal)}</span></span>${ib('steps')}</div>
   <b style="font-weight:700">${msg}</b>${stepsBtn}
  </div>
  <div class="card tri"><button data-a="why" data-v="km"><b data-live="stepsKm">${num(st * 0.00075, 1)} ${t('km')}</b><span>${t('today')}${native ? '' : ' · ' + t('demoTag')}</span></button><button data-a="why" data-v="co2"><b data-live="stepsG">${num(Math.round(st * 0.00075 * CO2_PER_KM * 1000))} g</b><span>CO₂ ${t('savedShort')}</span></button><button data-a="why" data-v="streak" title="${t('streakTip')}"><b><span data-live="streak" style="font-size:inherit;color:inherit">${num(sk)}</span>${D.shields ? ` <small>${ic('shield', 14)}${num(D.shields)}</small>` : ''}</b><span>${t('streakDays')}</span></button></div>
  <button class="card col" data-a="score" style="width:100%;text-align:start;gap:10px" aria-expanded="${!!S.scoreOpen}">
    <div class="row between" style="width:100%"><div class="row" style="gap:10px;color:var(--green-d)">${ic('seedling', 24)}<b style="color:var(--ink)">${t('earthScore')}</b></div><b style="font-size:22px">${num(E.score)}<span class="mut">/${num(100)}</span></b></div>
    <div class="bar" style="width:100%"><i style="width:${E.score}%;background:var(--green-d)"></i></div>
    ${S.scoreOpen ? `<div class="col" style="width:100%;gap:4px"><div class="mut" style="white-space:normal;margin-bottom:4px">${t('info_earth')}</div>${[['dist', 40], ['co2', 25], ['freq', 20], ['comm', 15]].map(([k, m]) => `<div class="row between" style="font-size:14px"><span>${t('ep_' + k)}</span><b>${num(E.parts[k])} / ${num(m)}</b></div>`).join('')}</div>` : ''}</button>
  ${native && S.hcAvail && !D.settings.health && !D.hcDismissed ? `<div class="card row c-sky"><div class="icon">${ic('heart')}</div><div class="grow"><b>${t('hcPromptT')}</b><div class="mut">${t('hcHint')}</div></div><div class="col" style="gap:6px"><button class="btn sm" data-a="hc">${t('connect')}</button><button class="btn sm soft" data-a="hc-no">${t('notNow')}</button></div></div>` : ''}
  ${S.shieldMsg ? `<div class="tint c-sky row" style="font-weight:700">${ic('shield', 22)}<span class="grow">${t('shieldUsed')}</span><button class="btn sm soft" data-a="shield-ok">${t('ok')}</button></div>` : ''}
  ${vStarter()}${vCare()}
  ${S.autoSavedN ? `<div class="card row c-green" style="gap:10px;align-items:center" role="status">${ic('check', 20)}<div class="grow"><b>${tf('autoSavedN', { n: num(S.autoSavedN) })}</b><div class="mut" style="font-size:13px">${t('autoSavedHint')}</div></div><button class="btn sm soft" data-a="auto-seen">${t('autoSavedSee')}</button></div>` : ''}
  ${D.inbox.length ? `<div class="card col inbox c-green"><div class="row between"><h3>${ic('inbox', 20)} ${t('detected')} (${num(D.inbox.length)})</h3>${D.inbox.length > 1 ? `<button class="btn sm" data-a="in-all">${t('saveAll')}</button>` : ''}</div>
   <div class="col" style="gap:10px;max-height:340px;overflow-y:auto">${D.inbox.slice().reverse().map((f) => `<div class="row"><div class="icon k-${f.kind}" style="width:40px;height:40px;color:#fff">${ic(KINDS[f.kind].ic, 20)}</div><div class="grow"><b>${t(f.kind)} · ${num(Math.round(f.secs / 60))} min</b><div class="mut">${new Date(f.ts).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${f.gps ? ic('pin', 12) + ' ' : '≈ '}${num(autoKm(f), 1)} ${t('km')}${f.commute ? ` · <span class="pill c-sky" style="padding:2px 8px">${t('commuteTag')}</span>` : ''}</div></div><button class="btn sm" data-a="in-save" data-v="${f.id}">${t('save')}</button><button class="icon" data-a="in-drop" data-v="${f.id}" aria-label="${t('dismiss')}" style="width:40px;height:40px;background:var(--line);color:var(--mut)">${ic('x', 16)}</button></div>`).join('')}</div>
   <div class="mut">${t('detectedHint')}</div></div>` : ''}
  ${!D.acts.length ? `<button class="banner b-green" data-a="start" data-v="walk"><div class="icon" style="width:56px;height:56px;background:rgba(255,255,255,.22);color:#fff">${ic('play', 26)}</div><div class="grow"><b style="font-size:18px">${t('firstWalk')}</b><div style="font-size:14px;opacity:.95">${t('firstWalkHint')}</div></div></button>` : ''}
  ${(() => { const g = goalAdvice(); return g ? `<div class="card col c-purple"><b>${g.down ? tf('goalDown', { n: num(g.n) }) : tf('goalUp', { n: num(g.n) })}</b><div class="row"><button class="btn sm" data-a="goal-set" data-v="${g.n}" data-w="${g.wk}">${tf('useGoal', { n: num(g.n) })}</button><button class="btn sm soft" data-a="goal-keep" data-w="${g.wk}">${t('keepGoal')}</button></div></div>` : ''; })()}
  <div class="card c-sun col"><div class="row between"><div class="row" style="gap:6px"><h3>${t('missions')}</h3>${ib('missions')}</div><span class="pill">${num(ms.filter((m) => m.done).length)}/${num(3)}</span></div>
   ${ms.map((m) => `<button class="row" data-a="m-go" data-v="${m.id}" style="width:100%;text-align:start;min-height:44px"><div class="icon" style="width:36px;height:36px;${m.done ? 'background:var(--green);color:#fff' : ''}">${m.done ? ic('check', 18) : ic('target', 18)}</div><div class="grow" style="font-weight:700;${m.done ? 'color:var(--green-d,#047857)' : ''}">${t('m_' + m.id)}</div>${m.done ? `<span class="pill c-green" style="font-size:12px">${ic('check', 12)}${t('doneTag')}</span>` : `<span class="mut">+${num(5)}</span>`}</button>`).join('')}</div>
  <div class="row" style="gap:6px"><h3>${t('startMoving')}</h3>${ib('moving')}</div>
  <div class="g3">${KIND_IDS.map((k) => `<button class="kind" data-a="start" data-v="${k}"><span class="ki k-${k}">${ic(KINDS[k].ic, 26)}</span>${t(k)}</button>`).join('')}</div>
  <button class="banner b-purple" data-a="impact"><div class="icon" style="background:rgba(255,255,255,.2);color:#fff">${ic('trophy')}</div><div class="grow col" style="gap:6px"><b style="font-size:16px">${t('impactBanner')}</b>
   <span style="font-size:13px;opacity:.92">${nt ? tf('toTier', { n: num(nt.v - D.points), tier: t('tier_' + nt.id) }) : t('allTiers')}</span>
   <div class="bar" style="background:rgba(255,255,255,.25)"><i style="width:${nt ? Math.min(100, D.points / nt.v * 100) : 100}%;background:#fff"></i></div></div></button>
  <button class="saopt" data-a="mut-open"><span>${ic('hand', 22)}</span><div class="grow"><b>${t('mutT')}</b><div class="mut">${t('mutTease')}</div></div>${ic('chev', 18)}</button>
  <div class="card c-green col"><div class="row between" style="flex-wrap:wrap;gap:6px"><div class="row" style="gap:6px"><h3>${t('thisWeek')}</h3>${ib('week')}<button class="icon" data-a="share-week" aria-label="${t('shareWeek')}" style="width:40px;height:40px;background:rgba(255,255,255,.5)">${ic('share', 18)}</button></div><span class="pill" style="white-space:nowrap;flex-shrink:0">${num(E.km, 1)} ${t('km')} · ${num(E.co2, 1)} kg CO₂</span></div>
   <div class="week">${wk.map((w, i) => `<button data-a="day-open" data-v="${w.k}" aria-label="${esc(w.d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}" style="background:none;border:0;padding:0;font:inherit;color:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:32px"><i style="height:${Math.max(6, w.km / mx * 100)}%;background:linear-gradient(180deg,var(--green),var(--green-d));${i === 6 ? '' : 'opacity:.6'}"></i><span class="mut" style="font-size:11px">${w.d.toLocaleDateString(LOC(), { weekday: 'narrow' })}</span></button>`).join('')}</div></div>
  <div class="g2">
   <button class="card col c-sky" data-a="breathe" style="gap:8px;text-align:start"><div class="icon" style="background:var(--b4);color:#fff">${ic('wind')}</div><b>${t('breatheTitle')}</b><span class="mut">${t('breatheSub')}</span></button>
   <button class="card col c-sun" data-a="report" style="gap:8px;text-align:start"><div class="icon" style="background:linear-gradient(140deg,var(--sun),var(--sun-d));color:#fff">${ic('wrench')}</div><b>${t('reportTitle')}</b><span class="mut">${t('reportSub')}</span></button></div>
  <div class="row" style="gap:6px"><h3>${t('recent')}</h3>${ib('recent')}</div>
  ${recent.length ? `<div class="card col" style="padding:6px 16px;gap:0">${recent.map((a) => actRow(a)).join('')}</div>` : `<div class="card row c-green">${Nafi('wave', 64, lv)}<div class="grow"><b>${t('noActs')}</b><div class="mut">${t('noActsHint')}</div></div></div>`}
  </div>`;
}
function actRow(a) { const K = KINDS[a.kind] || KINDS.walk;
  return `<div class="row c-${K.c}" data-a="detail" data-v="${a.id}" role="button" tabindex="0" style="padding:12px 0;border-bottom:1.5px solid var(--line);cursor:pointer"><div class="icon k-${a.kind}" style="width:42px;height:42px;color:#fff">${ic(K.ic, 20)}</div><div class="grow"><b>${t(a.kind)} · ${approx(a)}${num(a.km, 2)} ${t('km')}</b><div class="mut">${new Date(a.ts).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.secs)}${a.gain ? ' · ↑' + num(a.gain) + ' m' : ''}${a.sim ? ' · ' + t('demoTag') : ''}${a.est ? ' · ' + t('estTag') : ''}${a.commute ? ' · ' + t('commuteTag') : ''}</div></div><b style="color:var(--cd)">+${num(Math.round(a.km * PTS_PER_KM[a.kind]))}</b></div>`; }

function vTrack() {
  const T = S.trk || newTrack('walk'), K = KINDS[T.kind], climb = T.kind === 'hike' || T.kind === 'mtb';
  const ride = isRide(T.kind), cell = (id, l, v, x) => `<div><b id="${id}"${x || ''}>${v}</b><span>${l}</span></div>`;
  return `<div class="scr trk s-${K.c}">
  <div class="tmap"><div class="map" id="tMap"></div>
   <div class="ttop"><button class="icon" data-a="trk-close" aria-label="${t(recording() ? 'trkMin' : 'close')}" style="background:var(--card)">${ic(recording() ? 'down' : 'x', 22)}</button><span class="pill" id="tGps" style="background:var(--card);white-space:normal;text-align:center">${t('gps_wait')}</span><button class="icon" data-a="voice" aria-label="${t('voiceBtn')}" style="background:var(--card);color:var(--cd)">${ic('mic', 20)}</button></div></div>
  <div class="tpan">
   <div class="hrow" id="tKinds">${KIND_IDS.map((k) => `<button class="chip${T.kind === k ? ' on' : ''}" data-a="trk-kind" data-v="${k}" style="flex:none;min-height:44px;display:inline-flex;align-items:center;gap:6px">${ic(KINDS[k].ic, 18)}${t(k)}</button>`).join('')}</div>
   <div><div class="tbig" id="tDist">0.00</div><div class="mut" style="text-align:center">${t('distanceKm')} · <span id="tSrc">${t('srcGps')}</span></div></div>
   <div class="tgrid">${cell('tTime', t('time'), '0:00')}${cell('tPace', t(ride ? 'avgSpeed' : 'avgPace'), '–')}${cell('tNow', t(ride ? 'nowSpeed' : 'nowPace'), '–')}${cell('tCo2', t('co2Saved'), '0.00')}${FOOT[T.kind] ? cell('tSteps', t('shareSteps'), '0', ' data-live="actSteps"') : ''}${climb ? cell('tGain', t('elevation'), '0 m') : ''}${FOOT[T.kind] && !climb ? `<div><b data-live="stepsToday">0</b><span>${t('todayTotal')}</span></div>` : ''}</div>
   <div class="card row c-sun" id="tSug" style="display:none;gap:10px"><div class="icon">${ic('sparkle')}</div><b class="grow"></b><button class="btn sm" data-a="sug-yes">${t('switch')}</button><button class="btn sm soft" data-a="sug-no">${t('no')}</button></div>
   <div class="mut" id="tSkip" style="font-weight:700;color:var(--pink-d)"></div>
   <div class="row"><button class="btn grow" id="tBtn" data-a="trk-go" style="min-height:62px;font-size:19px">${t('start')}</button><button class="btn line" id="tFin" data-a="trk-fin" style="min-height:62px" disabled>${t('finish')}</button></div>
   <div class="mut" style="text-align:center">${t('keepOpen')}</div></div></div>`;
}
function vSummary() {
  const s = S.sum, a = s.a;
  return `<div class="scr">
  <div class="band b-green" style="text-align:center"><div class="col" style="align-items:center;gap:6px">${Nafi('cheer', playful() ? 140 : 104, level(), true)}<h2>${t(playful() ? 'sumTitleKid' : 'sumTitle')}</h2><p style="margin:0;opacity:.95">${t('sumSub')}</p></div></div>
  <div class="map" id="sMap" style="height:210px"></div>
  <div class="card g2"><button class="st" data-a="why" data-v="km"><b class="big">${num(a.km, 2)}</b><span class="mut">${t('distanceKm')}</span></button><button class="st" data-a="why" data-v="time"><b class="big">${clock(a.secs)}</b><span class="mut">${t('time')}</span></button>
   <button class="st" data-a="why" data-v="co2"><b class="big">${num(a.co2, 2)}</b><span class="mut">${t('co2Saved')}</span></button><button class="st" data-a="why" data-v="points"><b class="big" style="color:var(--purple-d)">+${num(s.pts)}</b><span class="mut">${t('greenPoints')}</span></button>
   ${a.steps ? `<button class="st" data-a="why" data-v="steps"><b class="big">${num(a.steps)}</b><span class="mut">${t('shareSteps')}</span></button>` : ''}<button class="st" data-a="why" data-v="pace"><b class="big">${isRide(a.kind) ? num(a.km / Math.max(1, a.secs) * 3600, 1) : paceTxt(a.secs, a.km * 1000)}</b><span class="mut">${isRide(a.kind) ? t('avgSpeed') : t('avgPace')}</span></button>
   ${a.gain ? `<button class="st" data-a="why" data-v="gain"><b class="big">${num(a.gain)} m</b><span class="mut">${t('elevation')}</span></button>` : ''}</div>
  ${a.src === 'steps' ? `<div class="tint c-sky" style="font-weight:700">${t('usedSteps')}</div>` : ''}
  ${a.skippedKm > 0.03 ? `<div class="tint c-pink" style="font-weight:700">${tf('skipped', { km: num(a.skippedKm, 2) })}</div>` : ''}
  ${s.levelUp ? `<div class="tint c-purple row">${Nafi('cheer', 56, s.levelUp)}<b>${tf('levelUp', { l: t('lv' + s.levelUp) })}</b></div>` : ''}
  ${a.moving && a.moving < a.secs - 30 ? `<div class="mut" style="font-weight:700">${tf('movingTime', { t: clock(a.moving) })}</div>` : ''}
  ${(s.fresh.length || s.levelUp) && D.guardians.length && D.settings.milestoneShare ? `<div class="card row c-pink">${avatarOf(D.guardians[0], 'sm')}<b class="grow">${tf('shareMilestone', { n: esc(D.guardians[0].name) })}</b><button class="btn sm" data-a="milestone">${ic('send', 16)}</button></div>` : ''}
  ${s.fresh.length ? `<div class="tint c-sun col"><b>${t('newBadges')}</b><div class="row wrap" style="gap:8px">${s.fresh.map((b) => `<span class="pill" style="background:var(--card)">${ic('star', 16)}${t('b_' + b)}</span>`).join('')}</div></div>` : ''}
  <div class="grow"></div>
  <div class="row"><button class="btn grow c-green" data-a="share-act">${ic('share', 20)}${t('share')}</button><button class="btn line grow c-green" data-a="nav" data-v="home">${t('done')}</button></div></div>`;
}

function vInsights() {
  const tab = (k) => `<button class="${S.insTab === k ? 'on' : ''}" data-a="ins" data-v="${k}" style="color:${S.insTab === k ? 'var(--cd)' : '#fff'}">${t(k)}</button>`;
  return `<div class="scr s-purple c-purple"><div class="band b-purple"><div class="row" style="gap:8px"><h2>${t('scrHistory')}</h2>${ib(S.insTab === 'mapTab' ? 'map' : S.insTab)}</div><p class="mut" style="margin:4px 0 14px">${t('insightsSub')}</p>
  <div class="seg" style="background:rgba(255,255,255,.18)">${tab('history')}${tab('ranks')}${tab('patterns')}${tab('mapTab')}</div></div>
  ${S.insTab === 'history' ? vHistory() : S.insTab === 'ranks' ? vRanks() : S.insTab === 'patterns' ? vPatterns() : vMapTab()}</div>`;
}
function vMapTab() {
  const acts = D.acts.filter((a) => a.pts && a.pts.length > 1 && (S.mapKind === 'all' || a.kind === S.mapKind));
  return `<div class="row wrap" style="gap:8px">${['all'].concat(KIND_IDS).map((k) => `<button class="chip${S.mapKind === k ? ' on' : ''}" data-a="map-kind" data-v="${k}" style="min-height:40px">${k === 'all' ? t('allKinds') : t(k)}</button>`).join('')}</div>
  <div class="map" id="allMap" style="height:380px"></div>
  <div class="row wrap" style="gap:10px">${KIND_IDS.map((k) => `<span class="row mut" style="gap:6px;font-weight:700"><i style="width:14px;height:6px;border-radius:9px;background:${KIND_HEX[k]};display:block"></i>${t(k)}</span>`).join('')}</div>
  ${acts.length ? `<div class="card col" style="padding:6px 16px;gap:0">${acts.slice(-8).reverse().map(actRow).join('')}</div>` : `<div class="card row">${Nafi('wave', 64, level())}<div class="mut grow">${t('mapEmpty')}</div></div>`}`;
}
// Every activity, day by day, with a kind filter; tap one for its route, sharing or deleting.
// History by day (1.0.17): a month calendar — steps and km on every day — and a page for any day you tap.
function dayData(k) { const acts = D.acts.filter((a) => dk(a.ts) === k).sort((x, y) => x.ts - y.ts), real = acts.filter((a) => !a.est);
  const steps = k === today() ? stepsToday() : (D.stepHist && D.stepHist[k]) || 0;
  return { k, acts, steps, km: sum(real, (a) => a.km), co2: sum(real, (a) => a.co2 || 0), pts: Math.round(sum(real, (a) => a.km * (PTS_PER_KM[a.kind] || 1))), secs: sum(acts, (a) => a.secs || 0) }; }
function vCalendar() {
  const base = new Date(); base.setDate(1); base.setHours(12, 0, 0, 0); base.setMonth(base.getMonth() + (S.calM || 0));
  const y = base.getFullYear(), m = base.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), goal = D.profile.goalSteps || 6000, tk = today();
  const wd = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), { weekday: 'narrow' }));
  const cells = []; for (let i = 0; i < first; i++) cells.push('<span></span>');
  for (let d = 1; d <= n; d++) { const k = dk(new Date(y, m, d, 12).getTime()), x = dayData(k), fut = k > tk, f = Math.min(1, x.steps / goal);
    const ring = x.steps || x.acts.length ? `background:conic-gradient(var(--green) ${Math.round(f * 360)}deg, var(--line) 0)` : '';
    cells.push(fut ? `<span class="cal-d" style="opacity:.35"><b>${num(d)}</b></span>`
      : `<button class="cal-d${k === tk ? ' now' : ''}" data-a="day-open" data-v="${k}" aria-label="${esc(new Date(y, m, d).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}: ${num(x.steps)} ${t('steps')}"><i style="${ring}"><b>${num(d)}</b></i>${x.acts.length ? `<em>${num(x.km || sum(x.acts, (a) => a.km), 1)}</em>` : '<em></em>'}</button>`); }
  return `<div class="card col" style="gap:10px"><div class="row between"><button class="icon" data-a="cal-m" data-v="-1" aria-label="${t('prevMonth')}">${ic('back', 18)}</button>
    <b>${base.toLocaleDateString(LOC(), { month: 'long', year: 'numeric', calendar: 'gregory' })}</b>
    <button class="icon" data-a="cal-m" data-v="1" aria-label="${t('nextMonth')}" ${(S.calM || 0) >= 0 ? 'disabled style="opacity:.3"' : ''}><span style="display:inline-block;transform:scaleX(-1)">${ic('back', 18)}</span></button></div>
    <div class="cal">${wd.map((w) => `<span class="cal-w">${w}</span>`).join('')}${cells.join('')}</div><div class="mut" style="font-size:13px">${t('calHint')}</div></div>`;
}
function vDay() { const k = S.day, x = dayData(k), d = new Date(k + 'T12:00:00'), goal = D.profile.goalSteps || 6000, tk = today();
  const prev = dk(d.getTime() - 864e5), next = dk(d.getTime() + 864e5);
  const tile = (v, l) => `<div class="tint col" style="gap:2px;align-items:center;padding:12px 6px"><b style="font-size:20px">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></div>`;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-purple" style="background:transparent">
   <div class="row between"><button class="icon" data-a="day-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button>
    <div style="text-align:center"><h2 style="font-size:20px">${d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${k === tk ? `<span class="pill c-green">${t('today')}</span>` : ''}</div><span style="width:48px"></span></div>
   <div class="row" style="gap:8px"><button class="btn soft grow" data-a="day-open" data-v="${prev}">${ic('back', 16)} ${t('prevDay')}</button>${next <= tk ? `<button class="btn soft grow" data-a="day-open" data-v="${next}">${t('nextDay')} <span style="display:inline-block;transform:scaleX(-1)">${ic('back', 16)}</span></button>` : ''}</div>
   <div class="card col" style="align-items:center;gap:6px">${Nafi(x.steps >= goal ? 'cheer' : x.steps || x.acts.length ? 'happy' : 'calm', 84, level())}
    <div style="font-size:34px;font-weight:900">${num(x.steps)}</div><div class="mut">${t('steps')} · ${num(Math.min(100, Math.round(x.steps / goal * 100)))}% ${t('ofGoal')}</div>
    <div class="bar" style="width:100%"><i style="width:${Math.min(100, x.steps / goal * 100)}%"></i></div></div>
   <div class="g3" style="gap:8px">${tile(num(x.km, 1), t('km'))}${tile(num(x.co2, 2), t('co2Kg'))}${tile(num(x.pts), t('greenPoints'))}</div>
   ${x.acts.length ? `<div class="card col" style="padding:6px 16px;gap:0">${x.acts.map(actRow).join('')}</div>` : `<div class="card row">${Nafi('wave', 56, level())}<div class="mut grow">${t('dayNone')}</div></div>`}
   ${x.acts.length || x.steps ? `<button class="btn" data-a="share-day" data-v="${k}">${ic('share', 18)}${t('shareDay')}</button>` : ''}</div></div>`;
}
function vHistory() {
  const chips = ['all'].concat(KIND_IDS.filter((k) => D.acts.some((a) => a.kind === k))).map((k) => `<button class="chip${S.histKind === k ? ' on' : ''}" data-a="hist-kind" data-v="${k}" style="min-height:40px">${k === 'all' ? t('allKinds') : t(k)}</button>`).join('');
  const from = Date.now() - S.histDays * 864e5, list = D.acts.filter((a) => a.ts >= from && (S.histKind === 'all' || a.kind === S.histKind)).sort((x, y) => y.ts - x.ts);
  const days = []; list.forEach((a) => { const k = dk(a.ts); let d = days.find((x) => x.k === k); if (!d) days.push(d = { k, ts: a.ts, acts: [] }); d.acts.push(a); });
  const older = D.acts.some((a) => a.ts < from);
  const real = D.acts.filter((a) => !a.est), mFrom = new Date(); mFrom.setDate(1); mFrom.setHours(0, 0, 0, 0);
  const mon = real.filter((a) => a.ts >= mFrom.getTime()), co2All = sum(real, (a) => a.co2 || 0), co2M = sum(mon, (a) => a.co2 || 0);
  const earth = `<div class="card col c-green" style="gap:12px;background:linear-gradient(135deg,var(--green-t),var(--card))"><div class="row" style="gap:10px">${Nafi('cheer', 56, level())}<div class="grow"><b style="font-size:17px">${t('earthGift')}</b><div class="mut">${t('earthGiftHint')}</div></div></div>
    <div class="g3" style="gap:8px">${[[num(co2M, 1), t('co2Month')], [num(co2All, 1), t('co2All')], [num(sum(real, (a) => a.km), 0), t('kmAll')]].map(([v, l]) => `<div class="tint col" style="gap:2px;align-items:center;padding:12px 6px;background:var(--card)"><b style="font-size:20px;color:var(--green-d)">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></div>`).join('')}</div>
    <div class="mut" style="font-size:13px">${tf('treesEq', { n: num(Math.max(0, co2All / 0.06), 0) })}</div></div>`;
  return `${earth}${vCalendar()}<div class="row wrap" style="gap:8px">${chips}</div>
  ${D.acts.length ? `<button class="btn sm ${S.hSel ? '' : 'soft'}" data-a="h-sel" aria-pressed="${!!S.hSel}">${ic('list', 18)}${t(S.hSel ? 'cancel' : 'hSelect')}</button>` : ''}
  ${days.length ? days.map((d) => { const km = sum(d.acts.filter((a) => !a.est), (a) => a.km), est = d.acts.some((a) => a.est);
    return `<div class="col" style="gap:6px"><div class="row between" style="padding:0 6px"><b>${new Date(d.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</b><span class="mut">${num(d.acts.length)} · ${est && !km ? '≈ ' : ''}${num(km || sum(d.acts, (a) => a.km), 1)} ${t('km')} · 🌿 ${num(sum(d.acts.filter((a) => !a.est), (a) => a.co2 || 0), 2)} kg CO₂</span></div>
     <div class="card col" style="padding:6px 16px;gap:0">${d.acts.map((a) => S.hSel ? selRow(a, S.hSel, 'h-tog') : actRow(a)).join('')}</div></div>`; }).join('')
   : `<div class="card row">${Nafi('wave', 64, level())}<div class="mut grow">${t('histNone')}</div></div>`}
  ${older ? `<button class="btn soft" data-a="hist-more">${t('histMore')}</button>` : ''}${S.hSel ? `<button class="btn" data-a="h-share" style="position:sticky;bottom:10px;z-index:3" ${Object.keys(S.hSel).length ? '' : 'disabled'}>${ic('share', 18)}${tf('hShareN', { n: num(Object.keys(S.hSel).length) })}</button>` : ''}`;
}
// Rankings: each kind by km, plus a total score (Green Points: km x points per km of that kind). Estimated activities never count.
function vRanks() {
  const seg = `<div class="row" style="gap:8px"><button class="chip${S.range === 'week' ? ' on' : ''}" data-a="range" data-v="week">${t('week')}</button><button class="chip${S.range === 'month' ? ' on' : ''}" data-a="range" data-v="month">${t('month')}</button></div>
   <div class="row wrap" style="gap:8px">${['total'].concat(KIND_IDS).map((k) => `<button class="chip${S.rankKind === k ? ' on' : ''}" data-a="rank-kind" data-v="${k}" style="min-height:40px">${k === 'total' ? t('rankTotal') : t(k)}</button>`).join('')}</div>`;
  const tot = S.rankKind === 'total', mineActs = actsSince(S.range === 'week' ? 7 : 30).filter((a) => !a.est && (tot || a.kind === S.rankKind));
  const mine = tot ? sum(mineActs, actPts) : sum(mineActs, (a) => a.km);
  let rows, note = `<p class="mut" style="margin:0">${t('rankEstNote')}</p>`;
  if (Cloud.enabled && Array.isArray(S.board)) rows = S.board.map((r) => ({ name: r.is_me ? t('you') : r.name, v: tot ? +r.pts : +r.km, me: r.is_me }));
  else if (Cloud.enabled && S.board === 'loading') return seg + `<div class="card mut">${t('loading')}</div>`;
  else { rows = [{ name: t('you'), v: mine, me: true }]; note = `<p class="mut" style="margin:0">${Cloud.enabled && S.board === 'error' ? t('cloudErr') : t('rankSolo')}</p>` + note; }
  if (!rows.some((r) => r.me) && mine > 0) rows.push({ name: t('you'), v: mine, me: true });
  rows.sort((a, b) => b.v - a.v);
  const mx = Math.max(1, ...rows.map((r) => r.v)), medal = ['linear-gradient(140deg,#FDE68A,#D97706)', 'linear-gradient(140deg,#E5E7EB,#6B7280)', 'linear-gradient(140deg,#FDBA74,#B45309)'];
  const val = (v) => tot ? num(Math.round(v)) + ' ' + t('ptsShort') : num(v, 1) + ' ' + t('km');
  return seg + `<div class="card col" style="padding:8px 14px;gap:0">${rows.map((r, i) => `<div class="row" style="padding:10px 4px;${r.me ? 'background:var(--purple-t);border-radius:20px;padding-inline:10px' : ''}"><div class="icon" style="width:36px;height:36px;font-weight:900;background:${medal[i] || 'var(--purple-t)'};color:${i < 3 ? '#fff' : 'var(--purple-d)'}">${num(i + 1)}</div><div class="grow"><b>${esc(r.name)}</b><div class="bar" style="margin-top:6px;height:8px"><i style="width:${r.v / mx * 100}%;background:linear-gradient(90deg,var(--purple),var(--purple-d))"></i></div></div><b>${val(r.v)}</b></div>`).join('')}</div>${note}`;
}
function vPatterns() {
  const cells = []; let mx = 0;
  const val = (k) => { const da = D.acts.filter((a) => dk(a.ts) === k), inActs = sum(da, (a) => a.steps || 0); return sum(da, actPts) + Math.max(0, (D.stepHist[k] || 0) - inActs) * 0.00075 * PTS_PER_KM.walk; };
  for (let i = 83; i >= 0; i--) { const v = val(daysAgo(i)); mx = Math.max(mx, v); cells.push(v); }
  const lvl = (v) => (v <= 0 ? 0 : v < mx * 0.25 ? 1 : v < mx * 0.5 ? 2 : v < mx * 0.75 ? 3 : 4), shade = ['var(--line)', 'var(--purple-t)', 'var(--purple)', 'var(--purple)', 'var(--purple-d)'];
  const cols = []; for (let c = 0; c < 12; c++) cols.push(cells.slice(c * 7, c * 7 + 7));
  const hours = Array(24).fill(0); D.acts.forEach((a) => { hours[new Date(a.ts).getHours()] += a.secs / 60; }); const hm = Math.max(1, ...hours);
  const modes = KIND_IDS.map((k) => [k, sum(D.acts.filter((a) => a.kind === k), (a) => a.km)]), tot = Math.max(0.001, sum(modes, (m) => m[1]));
  const best = hours.indexOf(Math.max(...hours));
  return `<div class="card col"><h3>${t('heatTitle')}</h3><div class="mut">${t('heatHint')}</div>
   <div class="heat">${[0, 1, 2, 3, 4, 5, 6].map((r) => cols.map((c) => `<i style="background:${shade[lvl(c[r] || 0)]}"></i>`).join('')).join('')}</div>
   <div class="row mut" style="gap:6px;font-size:12px">${t('less')}${shade.map((x) => `<i style="width:14px;height:14px;border-radius:4px;background:${x};display:inline-block"></i>`).join('')}${t('more')}</div></div>
  <div class="card col c-pink"><h3>${t('histTitle')}</h3><div class="mut">${D.acts.length ? tf('histBest', { h: num(best) + ':00' }) : t('histEmpty')}</div>
   <div class="hist">${hours.map((x) => `<i style="height:${Math.max(3, x / hm * 100)}%;background:linear-gradient(180deg,var(--pink),var(--pink-d))"></i>`).join('')}</div><div class="row between mut" style="font-size:11px"><span>${num(0)}</span><span>${num(6)}</span><span>${num(12)}</span><span>${num(18)}</span><span>${num(23)}</span></div></div>
  <div class="card col"><h3>${t('modesTitle')}</h3><div class="row" style="height:16px;border-radius:999px;overflow:hidden;gap:3px">${modes.filter((m) => m[1] > 0).map(([k, v]) => `<i style="display:block;height:100%;flex:${v / tot};background:${KIND_HEX[k]};border-radius:999px"></i>`).join('') || '<i style="display:block;height:100%;flex:1;background:var(--line);border-radius:999px"></i>'}</div>
   <div class="row wrap" style="gap:8px">${modes.map(([k, v]) => `<span class="pill c-${KINDS[k].c}">${t(k)} ${num(v, 1)} ${t('km')}</span>`).join('')}</div></div>
  <div class="card row c-sky"><div class="icon">${ic('globe')}</div><div><b>${tf('totalImpact', { co2: num(sum(D.acts, (a) => a.co2), 1) })}</b><div class="mut">${t('co2Note')}</div></div></div>`;
}

// Cheering is rewarded, but only the first 5 cheers a day earn points (no farming).
function cheered() { D.cheersSent.push(Date.now()); if (D.cheersSent.filter((x) => dk(x) === today()).length <= 5) addPoints(2); save(); checkMissions(); checkBadges(); }
function weekSummary() { const E = earth(); return tf('updateText', { km: num(E.km, 1), days: num(E.days), streak: num(streak()), score: num(E.score), name: D.profile.name ? ' (' + D.profile.name + ')' : '' }); }
function personRow(p, kind) {
  const rm = S.rmAsk === p.id;
  return `<div class="row" style="padding:10px 0;border-bottom:1.5px solid var(--line)">${avatarOf(p, 'sm')}<div class="grow"><b>${esc(p.name)}</b><div class="mut">${t('rel_' + (p.rel || 'other'))} · ${t('via_' + (p.via || 'share'))}</div></div>
   ${rm ? `<button class="btn sm c-pink" data-a="g-rm-yes" data-k="${kind}" data-v="${p.id}">${t('removeSure')}</button><button class="btn sm soft" data-a="g-rm-no">${t('no')}</button>`
   : `<button class="btn sm" data-a="${kind === 'g' ? 'g-send' : 's-cheer'}" data-v="${p.id}" aria-label="${kind === 'g' ? t('sendUpdate') : t('sendCheer')}">${ic(kind === 'g' ? 'send' : 'heart', 18)}</button>
   <button class="icon" data-a="g-edit" data-k="${kind}" data-v="${p.id}" aria-label="${t('edit')}" style="width:40px;height:40px;background:var(--line);color:var(--ink)">${ic('edit', 16)}</button>
   <button class="icon" data-a="g-rm" data-v="${p.id}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('trash', 16)}</button>`}</div>`;
}
function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
function myWeekSteps() { if (!native) return stepsToday() + 18400; let n = 0; const s = weekStart(); for (let d = new Date(s); d <= new Date(); d.setDate(d.getDate() + 1)) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); n += k === D.steps.date ? D.steps.today : (D.stepHist[k] || 0); } return n; }
function km30() { return sum(D.acts.filter((a) => a.ts > Date.now() - 30 * 864e5), (a) => a.km); }
function vWeekRace() {
  const me = myWeekSteps(), left = 7 - ((new Date().getDay() + 6) % 7);
  let rows = Cloud.enabled && S.week && S.week.length ? S.week.map((x) => ({ name: x.is_me ? t('you') : x.name, steps: x.is_me ? Math.max(me, +x.steps) : +x.steps, me: x.is_me })) : [{ name: t('you'), steps: me, me: true }];
  rows.sort((a, b) => b.steps - a.steps); const mx = Math.max(1, ...rows.map((r) => r.steps));
  const medal = ['var(--sun)', 'var(--sky)', 'var(--pink)'];
  return `<div class="card col c-green"><div class="row between" style="flex-wrap:wrap;gap:6px"><div class="row" style="gap:6px"><h3>${t('weekRace')}</h3>${ib('race')}</div><span class="pill" style="white-space:nowrap;flex-shrink:0">${tf('daysLeft', { n: num(left) })}</span></div>
   <div class="col" style="gap:10px">${rows.slice(0, 8).map((r, i) => `<div class="row" style="gap:10px"><div class="av sm" style="background:${medal[i] || 'var(--green)'}">${num(i + 1)}</div><div class="grow"><div class="row between"><b>${esc(r.name)}</b><span class="mut" style="font-weight:700">${num(r.steps)}</span></div><div class="bar" style="margin-top:4px"><i style="width:${Math.max(3, r.steps / mx * 100)}%;background:${r.me ? 'linear-gradient(90deg,var(--green),var(--green-d))' : 'linear-gradient(90deg,var(--sky),var(--sky-d))'}"></i></div></div></div>`).join('')}</div>
   ${rows.length < 2 ? `<p class="mut" style="margin:0">${t(Cloud.enabled ? 'weekRaceAdd' : 'weekRaceSoon')}</p><button class="btn" data-a="${Cloud.enabled ? 'chx-new' : 'invite'}">${ic(Cloud.enabled ? 'flag' : 'share', 18)}${t('challengeFriend')}</button>` : `<button class="btn soft" data-a="race-share">${ic('share', 18)}${t('shareRace')}</button>`}</div>`;
}
function vRewards() {
  const k = km30(), L = D.lang;
  const list = (S.offers || []).filter((o) => !o.lang || o.lang === L);
  if (!Cloud.enabled || !list.length) return `<div class="card col c-purple"><div class="row"><div class="icon" style="background:var(--purple);color:#fff">${ic('gift')}</div><div class="grow"><div class="row" style="gap:6px"><h3>${t('rewards')}</h3>${ib('rewards')}</div><div class="mut">${t('rewardsSoon')}</div></div></div><a class="btn soft" href="mailto:contact@decelio.com?subject=Breath%20partner">${t('becomePartner')}</a></div>`;
  return `<div class="card col c-purple"><div class="row" style="gap:6px"><h3>${t('rewards')}</h3>${ib('rewards')}</div><div class="mut">${tf('rewardsKm', { k: num(k, 1) })}</div>
   ${list.map((o) => { const need = +o.min_km_30d, ok = k >= need, code = (D.codes || {})[o.id];
     return `<div class="tint col" style="gap:6px"><div class="row between" style="flex-wrap:wrap;gap:6px"><b>${esc(o.title)}</b><span class="pill" style="white-space:nowrap">${esc(o.partner)}</span></div>${o.details ? `<div class="mut">${esc(o.details)}</div>` : ''}${o.city ? `<div class="mut">${ic('pin', 14)} ${esc(o.city)}</div>` : ''}
      ${code ? `<div class="row between"><b style="font-size:22px;letter-spacing:3px;color:var(--purple-d)">${esc(code)}</b>${o.url ? `<a class="btn sm soft" href="${esc(o.url)}" target="_blank" rel="noopener">${t('open')}</a>` : ''}</div>`
        : ok ? `<button class="btn" data-a="redeem" data-v="${esc(String(o.id))}">${t('getCode')}</button>`
        : `<div class="bar"><i style="width:${Math.min(100, k / Math.max(need, 0.1) * 100)}%;background:var(--purple)"></i></div><div class="mut">${tf('rewardNeed', { a: num(Math.max(0, need - k), 1) })}</div>`}</div>`; }).join('')}</div>`;
}
// ---------- Breath feed ----------
// A posted route is only the privacy-trimmed line (start/end and private zones removed), at most 300 points.
function postRoute(a) { const segs = actPriv(a, Math.max(200, hideM())).segs; const n = sum(segs, (x) => x.length), step = Math.max(1, Math.ceil(n / 300));
  return segs.length ? segs.map((sg) => sg.filter((q, i) => i % step === 0 || i === sg.length - 1).map((q) => [+q[0].toFixed(5), +q[1].toFixed(5)])) : null; }
function postSvg(route, kind, w, h) {
  if (!Array.isArray(route) || !route.length) return ''; w = w || 320; h = h || 240;
  const all = route.flat(), xs = all.map((q) => merc(q[0], q[1])[0]), ys = all.map((q) => merc(q[0], q[1])[1]), hex = KIND_HEX[kind] || '#2F7D4F';
  const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys), k = Math.min((w - 64) / Math.max(1e-9, mxx - mnx), (h - 72) / Math.max(1e-9, mxy - mny));
  const P = (q) => { const m = merc(q[0], q[1]); return (w / 2 + (m[0] - (mnx + mxx) / 2) * k).toFixed(1) + ',' + (h / 2 + (m[1] - (mny + mxy) / 2) * k).toFixed(1); };
  const ln = (c, sw) => route.map((sg) => `<polyline points="${sg.map(P).join(' ')}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `<svg class="rmap" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${t('routeLbl')}"><rect width="${w}" height="${h}" fill="var(--rm)"/><g fill="none" stroke="var(--rm2)" stroke-width="1.5"><path d="M-10 ${h * .2}C${w * .3} ${h * .05} ${w * .5} ${h * .42} ${w + 10} ${h * .18}M-10 ${h * .42}C${w * .3} ${h * .28} ${w * .55} ${h * .66} ${w + 10} ${h * .4}M-10 ${h * .64}C${w * .3} ${h * .5} ${w * .6} ${h * .9} ${w + 10} ${h * .62}M-10 ${h * .88}C${w * .35} ${h * .72} ${w * .6} ${h * 1.1} ${w + 10} ${h * .84}"/></g>${ln('var(--card)', 10)}${ln(hex, 5.5)}</svg>`;
}
// Photos of posts are private files: fetched with my sign-in after drawing, then kept
const pmUrls = new Map();
const pmImg = (path, alt) => `<img class="pm" data-pm="${esc(path)}" alt="${esc(alt || '')}"${pmUrls.has(path) ? ` src="${pmUrls.get(path)}"` : ''}>`;
function fillMedia() { app.querySelectorAll('img[data-pm]:not([src])').forEach((im) => { const k = im.dataset.pm; Cloud.postMedia(k).then((u) => { pmUrls.set(k, u); im.src = u; }).catch(() => { im.alt = t('mediaErr'); }); }); }
const VIS_IC = { me: 'lock', friends: 'users', public: 'globe' };
const okRoute = (r) => Array.isArray(r) && r.length;
function pStats(p) { const X = p.extra || {}, it = (i, v) => `<span>${ic(i, 15)}${v}</span>`; return `<div class="pst">${X.n > 1 ? it('list', tf('cardActsN', { n: num(X.n) })) : ''}${it(KINDS[p.kind].ic, (p.estimated ? '≈ ' : '') + num(+p.km, 2) + ' ' + t('km'))}${it('clock', clock(p.seconds || 0))}${it('leaf', num(+p.co2_kg || 0, 2) + ' kg CO₂')}${+X.gain > 0 ? it('mountain', num(X.gain) + ' m') : ''}</div>`; }
function pMedia(p) { const K = KINDS[p.kind], rt = okRoute(p.route), ph = Array.isArray(p.photos) && p.photos.length ? p.photos : p.photo ? [p.photo] : [], id = esc(p.id);
  const sl = ph.map((x) => pmImg(x, tf('photoOf', { n: p.name }))).concat(rt ? [postSvg(p.route, p.kind)] : []);
  if (!sl.length) return K ? `<div class="pmw flat k-${p.kind}" data-dt="${id}">${ic(K.ic, 74)}${pStats(p)}</div>` : '';
  return `<div class="pmw" data-dt="${id}">${sl.length > 1 ? `<div class="car">${sl.map((x) => `<div class="csl">${x}</div>`).join('')}</div><div class="cdots">${sl.map((x, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : sl[0]}</div>${K ? pStats(p).replace('class="pst"', 'class="pst in"') : ''}`; }
// Post card: who on top, a full-width picture or route, then like / comment / reshare and the words
function postCard(p, full) {
  const K = KINDS[p.kind] || null, o = p.orig, id = esc(p.id), X = p.extra || {};
  const act = (a, icon, on, label) => `<button class="pa${on ? ' on' : ''}" data-a="${a}" data-v="${id}" aria-label="${esc(label)}"${a === 'post-cheer' ? ` aria-pressed="${!!on}"` : ''}>${ic(icon, 26)}</button>`;
  const others = +p.cheers - (p.liker ? 1 : 0), liked = !+p.cheers ? '' : `<button class="plk" data-a="post-likers" data-v="${id}">${p.liker ? (others > 0 ? tf('likedBy', { n: esc(p.liker), m: num(others) }) : tf('likedOne', { n: esc(p.liker) })) : tf('likesN', { n: num(+p.cheers) })}</button>`;
  const kindT = X.n > 1 ? esc(X.title || tf('cardActsN', { n: num(X.n) })) : K ? (X.part ? tf('partOf', { k: t(p.kind) }) : t(p.kind)) : '';
  return `<article class="pcard" data-pid="${id}">
   <div class="ph"><button class="row grow" data-a="ppl-open" data-v="${esc(p.author)}" data-n="${esc(p.name)}" aria-label="${esc(tf('openProfileOf', { n: p.name }))}"><span class="fr">${face(p.author, p.name)}</span>
    <div class="grow"><b dir="auto">${esc(p.name)}</b><div class="mut">${o ? ic('repost', 13) + ' ' + t('resharedLbl') + ' · ' : kindT ? kindT + ' · ' : ''}${ago(p.created_at)}${p.edited_at ? ' · ' + t('edited') : ''}${p.commute ? ' · ' + t('commuteTag') : ''}${p.mine && !p.group_id && p.visibility ? ` · ${ic(VIS_IC[p.visibility], 13)}<span class="sr">${t('vis_' + p.visibility)}</span>` : ''}</div></div></button>
    <button class="icon" data-a="post-menu" data-v="${id}" aria-label="${t('moreOpts')}" style="background:none;color:var(--mut)">${ic('dots', 22)}</button></div>
   ${S.postMenu === p.id ? `<div class="row wrap" style="gap:8px;padding:0 16px 12px">${p.mine ? `${p.group_id || !p.visibility ? '' : ['me', 'friends'].concat(S.myPage && S.myPage.public ? 'public' : []).map((v) => `<button class="chip${p.visibility === v ? ' on' : ''}" data-a="post-vis" data-v="${id}" data-w="${v}">${ic(VIS_IC[v], 15)} ${t('vis_' + v)}</button>`).join('')}<button class="btn sm soft" data-a="post-edit" data-v="${id}">${ic('edit', 16)}${t('edit')}</button><button class="btn sm c-pink" data-a="post-del" data-v="${id}">${ic('trash', 16)}${t('del1')}</button>` : `<button class="btn sm soft" data-a="post-report" data-v="${id}">${ic('flag', 16)}${t('reportBtn')}</button>`}</div>` : ''}
   ${S.postEdit === p.id ? `<div class="col" style="padding:0 16px 14px;gap:8px"><textarea id="peBody" class="txt" rows="3" maxlength="500" aria-label="${t('postPlaceholder')}">${esc(p.body || '')}</textarea><div class="row"><button class="btn sm grow" data-a="pe-save" data-v="${id}">${t('save')}</button><button class="btn sm line grow" data-a="pe-x">${t('cancel')}</button></div></div>` : ''}
   ${o ? `${p.body && S.postEdit !== p.id ? `<div class="pb" dir="auto">${esc(p.body)}</div>` : ''}<div class="porig">${o.gone ? `<div class="mut" style="padding:16px">${t('postGone')}</div>` : `<button class="po-h" data-a="ppl-open" data-v="${esc(o.author)}" data-n="${esc(o.name)}"><b dir="auto">${esc(o.name)}</b> <span class="mut" dir="ltr">${o.handle ? '@' + esc(o.handle) : ''}</span></button>${pMedia(o)}${o.body ? `<div class="pb" dir="auto">${esc(o.body)}</div>` : ''}`}</div>` : pMedia(p)}
   <div class="pas">${p.can_react === false ? `<span class="mut">${t('reactAdults')}</span>` : `${act('post-cheer', 'heart', p.cheered, t('likeBtn') + ' ' + num(+p.cheers))}${full ? '' : act('post-open', 'chat', false, t('commentsTitle') + ' ' + num(+p.comments))}${p.can_reshare ? act('post-re', 'repost', false, t('reshareBtn')) : ''}${K ? act('post-send-to', 'send', false, t('sendToFriends')) : ''}`}</div>
   ${liked}${p.body && !o && S.postEdit !== p.id ? `<div class="pb" dir="auto"><b>${esc(p.name)}</b> ${esc(p.body)}</div>` : ''}
   ${!full && +p.comments > 0 ? `<button class="pcm" data-a="post-open" data-v="${id}">${p.last_comment ? `<span dir="auto"><b>${esc(p.last_comment.name)}</b> ${esc(p.last_comment.body)}</span>` : ''}<span class="mut">${tf('seeComments', { n: num(+p.comments) })}</span></button>` : ''}</article>`;
}
// double tap = like, with a heart that opens over the picture; a single tap opens the post
let dtLast = 0, dtId = '', dtTimer = null;
app.addEventListener('click', (e) => { const el = e.target.closest('[data-dt]'); if (!el || e.target.closest('[data-a]') || el.closest('.csheet')) return; const id = el.dataset.dt, now = Date.now(), p = findPost(id); if (!p) return;
  if (dtId === id && now - dtLast < 320) { clearTimeout(dtTimer); dtLast = 0; if (p.can_react === false) return; if (!p.cheered) A['post-cheer']({ dataset: { v: id } }); const box = document.querySelector(`[data-dt="${CSS.escape(id)}"]`); if (box) { const h = document.createElement('div'); h.className = 'hburst'; h.innerHTML = ic('heart', 110); box.appendChild(h); setTimeout(() => h.remove(), 900); } haptic('light'); return; }
  dtLast = now; dtId = id; clearTimeout(dtTimer); dtTimer = setTimeout(() => { if (S.post !== id && !S.postEdit) openPost(id); }, 330); });
document.addEventListener('scroll', (e) => { const c = e.target; if (!c.classList || !c.classList.contains('car')) return; const i = Math.round(Math.abs(c.scrollLeft) / Math.max(1, c.clientWidth)), d = c.parentElement.querySelector('.cdots'); if (d) [...d.children].forEach((x, k) => x.classList.toggle('on', k === i)); }, true);
function vLikers() { const L = S.likers.list; return sheet('likers-x', `<h3>${ic('heart', 20)} ${t('likersT')}</h3>${L == null ? '<div class="skel"></div>' : L.length ? L.map((x) => `<button class="row" data-a="ppl-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" style="min-height:52px;text-align:start">${face(x.user_id, x.name)}<div class="grow"><b dir="auto">${esc(x.name)}</b><div class="mut" dir="ltr">${x.handle ? '@' + esc(x.handle) : ''}</div></div></button>`).join('') : `<div class="mut">${t('flEmpty')}</div>`}`); }
function vFeed(gid) {
  const L = gid ? S.gFeed : S.feedList;
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  if (L === 'loading' || L == null) return `<div class="card mut">${t('loading')}</div>`;
  if (L === 'error') return `<div class="card mut">${t('cloudErr')}</div>`;
  return `${Cloud.enabled ? `<button class="newp" data-a="new-post" data-v="${esc(gid || '')}">${face(D.cloud.uid, D.profile.name)}<span class="grow">${t('newPostH')}</span><i>${ic('plus', 22)}</i></button>` : ''}${gid || (L && L.length) ? '' : `<div class="card row c-green">${Nafi('wave', 56, level())}<div class="grow mut">${t('feedHint')}</div></div>`}
   ${L.length ? L.map((p) => postCard(p)).join('') + moreBtn(L, gid ? 'group' : 'feed') : `<div class="card mut">${t(gid ? 'groupFeedEmpty' : 'feedEmpty')}</div>`}`;
}
function cmt(c, p, sub) { const id = esc(c.id); return `<div class="cmt${sub ? ' sub' : ''}"><button data-a="ppl-open" data-v="${esc(c.author)}" data-n="${esc(c.name)}" aria-label="${esc(tf('openProfileOf', { n: c.name }))}" style="min-width:44px;min-height:44px">${face(c.author, c.name)}</button><div class="grow"><div dir="auto" style="overflow-wrap:anywhere;white-space:pre-wrap"><b>${esc(c.name)}</b> ${esc(c.body)}</div>
   <div class="cmta"><span>${ago(c.created_at)}</span>${+c.likes ? `<span>${tf('likesN', { n: num(+c.likes) })}</span>` : ''}${p.can_react === false ? '' : `<button data-a="cmt-reply" data-v="${id}" data-n="${esc(c.name)}">${t('reply')}</button>`}${c.can_delete ? `<button data-a="cmt-del" data-v="${id}">${t('del1')}</button>` : ''}${c.mine ? '' : `<button data-a="cmt-report" data-v="${id}">${t('reportBtn')}</button>`}</div></div>
   ${c.likes == null || p.can_react === false ? '' : `<button class="pa${c.liked ? ' on' : ''}" data-a="cmt-like" data-v="${id}" aria-label="${t('likeBtn')}" aria-pressed="${!!c.liked}">${ic('heart', 18)}</button>`}</div>`; }
function vPostSheet() {
  const p = findPost(S.post); if (!p) return S.comments === 'loading' ? `<div class="ov" style="background:var(--bg)"><div class="scr"><div class="skel" style="height:260px"></div><div class="skel"></div></div></div>` : '';
  const C = S.comments;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-pink" style="background:transparent">
   <div class="row between"><button class="icon" data-a="post-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><h2 style="font-size:20px">${t('commentsTitle')}</h2><span style="width:48px"></span></div>
   ${postCard(p, true)}
   ${C === 'loading' || !C ? '<div class="skel" style="width:70%"></div><div class="skel"></div>' : C.length ? C.filter((c) => !c.parent).map((c) => cmt(c, p) + C.filter((x) => x.parent === c.id).map((x) => cmt(x, p, true)).join('')).join('') : `<div class="mut" style="text-align:center;padding:14px">${t('noComments')}</div>`}
   ${p.can_react === false ? '' : `<div class="cbar">${S.cmtTo ? `<div class="row mut" style="gap:8px"><span class="grow">${tf('replyTo', { n: esc(S.cmtTo.n) })}</span><button class="icon" data-a="cmt-unreply" aria-label="${t('cancel')}" style="width:40px;height:40px">${ic('x', 16)}</button></div>` : ''}<div class="hrow" style="justify-content:space-between">${['❤️', '🌿', '👏', '🔥', '😍', '💪'].map((e) => `<button class="emo" data-a="cmt-emo" data-v="${e}" aria-label="${e}">${e}</button>`).join('')}</div><div class="row"><input id="cmtIn" class="txt grow" maxlength="500" placeholder="${t('writeComment')}" aria-label="${t('writeComment')}"><button class="btn" data-a="cmt-send" aria-label="${t('send')}">${ic('send', 18)}</button></div></div>`}</div></div>`;
}
function vPosting() {
  const P = S.posting, a = P.ro ? null : findAct(P.id), o = P.ro ? findPost(P.ro) : null; if (P.ro && !o) return '';
  const groups = Array.isArray(S.groups) ? S.groups : [], r = a && postRoute(a), pub = !!(S.myPage && S.myPage.public);
  const vis = (v) => `<button class="vchip${!P.grp && P.vis === v ? ' on' : ''}" data-a="post-pick" data-v="${v}" aria-pressed="${!P.grp && P.vis === v}"${v === 'public' && !pub ? ' data-off="1"' : ''}>${ic(VIS_IC[v], 20)}<b>${t('vis_' + v)}</b><span>${t('visH_' + v)}</span></button>`;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:12px;max-height:92%;overflow-y:auto">
   <h3>${t(o ? 'reshareT' : 'postTitle')}</h3>
   ${o ? `<div class="porig" style="margin:0">${pMedia(o)}<div class="pb"><b>${esc(o.name)}</b> ${esc(o.body || '')}</div></div>` : `
   ${P.photos.length || r ? `<div class="car">${P.photos.map((u, i) => `<div class="csl"><img class="pm" src="${u}" alt=""><button class="icon cx" data-a="post-photo-x" data-v="${i}" aria-label="${t('remove')}">${ic('x', 16)}</button></div>`).join('')}${r ? `<div class="csl">${postSvg(r, a.kind)}</div>` : ''}</div>` : ''}
   ${a ? `<div class="row" style="gap:8px;flex-wrap:wrap"><b>${actName(a)} · ${approx(a)}${num(a.km, 2)} ${t('km')}</b><span class="mut">${clock(a.secs)}${a.list ? ' · ' + tf('cardActsN', { n: num(a.n) }) : ''}</span></div>` : ''}
   ${isYoung() ? '' : `<div class="row" style="gap:8px"><button class="btn sm soft" data-a="post-photo" ${P.photos.length > 5 ? 'disabled' : ''}>${ic('photo', 18)}${t('postAddPhoto')}${P.photos.length ? ' (' + num(P.photos.length) + '/' + num(6) + ')' : ''}</button></div>`}
   <div class="mut">${!a ? '' : r ? tf('sharePrivacy', { m: num(Math.max(200, hideM())) }) : t('postNoRoute')}</div>`}
   <textarea id="postBody" class="txt" rows="2" maxlength="500" placeholder="${t('postPlaceholder')}" aria-label="${t('postPlaceholder')}">${esc(P.body || '')}</textarea>
   <b>${t('visWho')}</b><div class="vchips">${['me', 'friends', 'public'].filter((v) => !(isYoung() && v === 'public')).map(vis).join('')}</div>
   ${groups.length ? `<label class="mut" for="postTo">${t('postToGroup')}</label><select id="postTo" class="txt"><option value="">–</option>${groups.map((g) => `<option value="${esc(g.id)}" ${P.grp === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}
   <button class="btn" data-a="post-send" ${P.busy ? 'disabled' : ''}>${ic('send', 18)}${t(o ? 'reshareBtn' : 'postBtn')}</button><button class="btn line" data-a="posting-close">${t('cancel')}</button></div></div>`;
}
const sheet = (close, body) => `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:12px;max-height:90%;overflow-y:auto">${body}<button class="btn line" data-a="${close}">${t('close')}</button></div></div>`;
// ---------- my page ----------
function vPageEdit() { const E = S.pageEdit, adult = ['18-24', '25-34', '35-49', '50+'].includes(D.profile.age);
  return sheet('page-edit-x', `<h3>${t('pageEdit')}</h3>
   <label class="mut" for="pgBio">${t('pageBio')}</label><textarea id="pgBio" class="txt" rows="3" maxlength="160" placeholder="${t('pageBioPh')}">${esc(E.bio || '')}</textarea>
   <div class="set"><div class="grow"><b>${t('pagePublic')}</b><div class="mut">${t(adult ? 'pagePublicH' : isYoung() ? 'pageYoung' : 'pageNoAge')}</div></div>${adult ? sw2('page-pub', E.pub, t('pagePublic')) : ''}</div>
   ${E.pub && adult ? `<div class="tint c-sky mut" style="color:var(--ink)">${t('pageWhat')}</div>` : ''}
   <button class="btn soft" data-a="page-photos">${ic('camera', 18)}${t('profilePhotos')}</button>
   <button class="btn" data-a="page-save" ${E.busy ? 'disabled' : ''}>${t('save')}</button>`); }
function vFollowList() { const F = S.fList, L = F.list;
  return sheet('fl-x', `<h3>${t(F.which)}</h3>${L == null ? '<div class="skel"></div><div class="skel"></div>' : L.length ? L.map((x) => `<div class="row"><button class="row grow" data-a="ppl-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" style="min-height:48px;text-align:start"><div class="tg-av" style="background:${Chat.colorOf(x.user_id)}" aria-hidden="true">${esc((x.name || '?')[0].toUpperCase())}</div><div class="grow"><b>${esc(x.name)}</b><div class="mut" dir="ltr">${x.handle ? '@' + esc(x.handle) : ''}</div></div></button>${F.which === 'followers' ? `<button class="btn sm soft" data-a="fl-rm" data-v="${esc(x.user_id)}">${t('remove')}</button>` : ''}</div>`).join('') : `<div class="mut">${t('flEmpty')}</div>`}`); }
// ---------- reports and moderation ----------
const REP_WHY = ['spam', 'rude', 'sexual', 'violence', 'private', 'fake', 'other'];
function vRep() { return sheet('rep-x', `<h3>${t('repT')}</h3><p class="mut" style="margin:0">${t('repH')}</p>${REP_WHY.map((k) => `<button class="lrow" data-a="rep-go" data-v="${k}">${t('why_' + k)}<span class="chev">${ic('chev', 18)}</span></button>`).join('')}`); }
const whyT = (r) => String(r || '').split(' · ').map((x) => REP_WHY.includes(x) ? t('why_' + x) : x).join(' · ');
function vModNote() { const N = S.modNote; return sheet('mod-note-x', N === 'loading' ? '<div class="skel"></div>' : `<h3>${ic('gavel', 20)} ${t(N.action === 'suspend' ? 'mnSuspend' : 'mnRemoved')}</h3><div><b>${t('mnWhy')}</b><div>${esc(whyT(N.reason))}</div></div>${N.snippet ? `<div class="tint mut" dir="auto">${esc(N.snippet)}</div>` : ''}<div class="mut">${t('mnAppeal')}</div><a class="btn soft" href="mailto:contact@decelio.com?subject=Breath%20moderation">contact@decelio.com</a>`); }
async function modDo(i, act, why) { const q = S.modQ[i]; try { await Cloud.modDecide(q.target, q.target_id, act, why); toast(t('modDone')); } catch (e) { toast(t('cloudErr')); } S.modAsk = null; loadMod(); }
async function postingReady() { const jobs = []; if (!Array.isArray(S.groups)) jobs.push(loadGroups()); if (!S.myPage) jobs.push(loadMyPage()); if (!jobs.length) return; await Promise.all(jobs);
  if (S.posting) { keepBody(); if (S.posting.vis === 'public' && !(S.myPage && S.myPage.public)) S.posting.vis = 'friends'; render(true); } }
async function loadMod() { try { S.modQ = await Cloud.modQueue(); } catch (e) { S.modQ = 'error'; } render(true); }
function vMod() { const Q = S.modQ;
  return `${subHead(t('modT'))}<p class="mut" style="margin:0">${t('modH')}</p>
  ${Q == null ? '<div class="skel" style="height:120px"></div>' : Q === 'error' ? `<div class="card mut">${t('cloudErr')}</div>` : !Q.length ? `<div class="card row c-green">${Nafi('happy', 60, level())}<b class="grow">${t('modNone')}</b></div>` : Q.map((q, i) => `<div class="card col" style="gap:10px">
    <div class="row between"><b>${t('mt_' + q.target)}</b><span class="pill c-pink">${ic('flag', 14)}${num(q.reports)}</span></div>
    <button data-a="ppl-open" data-v="${esc(q.author)}" data-n="${esc(q.name)}" style="text-align:start;min-height:44px"><b>${esc(q.name)}</b> <span class="mut" dir="ltr">${q.handle ? '@' + esc(q.handle) : ''}</span>${q.before ? `<div class="mut">${tf('modBefore', { n: num(q.before) })}</div>` : ''}</button>
    ${q.photo ? `<div class="pmw">${pmImg(q.photo)}</div>` : ''}${okAv(q.avatar) ? `<img class="av" src="${q.avatar}" alt="">` : ''}${q.body ? `<div class="tint" dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(q.body)}</div>` : ''}
    <div class="mut">${(q.reasons || []).map((r) => esc(whyT(r))).join(' · ')}${q.hidden ? ' · ' + t('modHidden') : ''}</div>
    ${S.modAsk && S.modAsk.i === i ? `<label class="mut" for="modWhy">${t('modWhy')}</label><textarea id="modWhy" class="txt" rows="2" maxlength="400">${esc((q.reasons || []).map(whyT).join(' · '))}</textarea><div class="row"><button class="btn grow c-pink" data-a="mod-yes">${t(S.modAsk.act === 'suspend' ? 'modSuspend' : 'modRemove')}</button><button class="btn grow line" data-a="mod-no">${t('cancel')}</button></div>`
    : `<div class="row wrap" style="gap:8px"><button class="btn sm soft" data-a="mod-keep" data-v="${i}">${t('modKeep')}</button><button class="btn sm c-pink" data-a="mod-ask" data-v="${i}" data-w="remove">${t('modRemove')}</button><button class="btn sm line c-pink" data-a="mod-ask" data-v="${i}" data-w="suspend">${t('modSuspend')}</button></div>`}</div>`).join('')}`; }
// ---------- one share sheet for everything ----------
function openSa(id) { const a = findAct(id); if (!a) return; S.sa = { id, base: id, cut: false, f0: 0, f1: 1 }; render(true); }
function vSa() { const s = S.sa, a = findAct(s.id), b = findAct(s.base); if (!a) return ''; const rt = postRoute(a), can = !b.list && (b.pts || []).length > 30;
  const opt = (act, icon, title, hint) => `<button class="saopt" data-a="${act}"><span>${ic(icon, 22)}</span><div class="grow"><b>${title}</b><div class="mut">${hint}</div></div>${ic('chev', 18)}</button>`;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="sa-close"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:12px;max-height:92%;overflow-y:auto">
   <h3>${t('saT')}</h3>
   <div class="pmw" id="saPrev">${saPrev(a, rt)}</div>
   ${can ? `<button class="btn sm ${s.cut ? '' : 'soft'}" data-a="sa-cut" aria-pressed="${s.cut}">${ic('cut', 18)}${t(s.cut ? 'saWhole' : 'saCut')}</button>${s.cut ? `<label class="mut" for="saF0">${t('saFrom')}</label><input type="range" id="saF0" min="0" max="95" value="${Math.round(s.f0 * 100)}"><label class="mut" for="saF1">${t('saTo')}</label><input type="range" id="saF1" min="5" max="100" value="${Math.round(s.f1 * 100)}">` : ''}` : ''}
   ${Cloud.enabled ? opt('sa-post', 'user', t('saPost'), t('saPostH')) + opt('sa-send', 'chat', t('saSend'), t('saSendH')) : ''}${opt('sa-pic', 'photo', t('saPic'), t('saPicH'))}
   <button class="btn line" data-a="sa-close">${t('close')}</button></div></div>`; }
const saPrev = (a, rt) => (rt ? postSvg(rt, a.kind) : `<div class="pmw flat k-${a.kind}">${ic(KINDS[a.kind].ic, 64)}</div>`) + pStats({ kind: a.kind, km: a.km, seconds: a.secs, co2_kg: a.co2, estimated: a.est, extra: { n: a.n } });
document.addEventListener('input', (e) => { const s = S.sa, id = e.target && e.target.id; if (!s || !s.cut || !/^saF[01]$/.test(id)) return; const v = +e.target.value / 100;
  if (id === 'saF0') { s.f0 = Math.min(v, s.f1 - 0.05); e.target.value = s.f0 * 100; } else { s.f1 = Math.max(v, s.f0 + 0.05); e.target.value = s.f1 * 100; }
  const a = partAct(findAct(s.base), s.f0, s.f1); s.id = a.id; const el = document.getElementById('saPrev'); if (el) el.innerHTML = saPrev(a, postRoute(a)); });
// "+": what is the post about?
function vPick() { const P = S.pick, n = Object.keys(P.sel).length, L = D.acts.slice().sort((x, y) => y.ts - x.ts).slice(0, 40);
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-green" style="background:transparent">
   <div class="row between"><button class="icon" data-a="pk-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><h2 style="font-size:20px">${t('newPost')}</h2><button class="btn sm" data-a="pk-next" ${n ? '' : 'disabled'}>${t('next')}</button></div>
   <button class="saopt" data-a="pk-free"><span>${ic('photo', 22)}</span><div class="grow"><b>${t(isYoung() ? 'pkWords' : 'pkFree')}</b><div class="mut">${t('pkFreeH')}</div></div>${ic('chev', 18)}</button>
   ${L.length ? `<b>${t('pkActs')}</b><div class="hrow">${[['today', 'today'], ['week', 'last7'], ['month', 'monthTitle']].map(([k, l]) => `<button class="chip" data-a="pk-range" data-v="${k}" style="flex:none;min-height:44px">${t(l)}</button>`).join('')}</div>
   <div class="card col" style="padding:6px 14px;gap:0">${L.map((a) => selRow(a, P.sel, 'pk-tog')).join('')}</div><button class="btn" data-a="pk-next" style="position:sticky;bottom:10px" ${n ? '' : 'disabled'}>${n > 1 ? tf('pkNextN', { n: num(n) }) : t('next')}</button>` : `<div class="mut">${t('noActs')}</div>`}</div></div>`; }
function selRow(a, sel, act) { const on = !!sel[a.id]; return `<button class="row" data-a="${act}" data-v="${esc(a.id)}" role="checkbox" aria-checked="${on}" style="width:100%;text-align:start;padding:10px 0;border-bottom:1px solid var(--line)"><span class="tick${on ? ' on' : ''}">${on ? ic('check', 16) : ''}</span><div class="icon k-${a.kind}" style="width:38px;height:38px;color:#fff">${ic(KINDS[a.kind].ic, 18)}</div><div class="grow"><b>${t(a.kind)} · ${approx(a)}${num(a.km, 2)} ${t('km')}</b><div class="mut">${new Date(a.ts).toLocaleString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.secs)}</div></div></button>`; }
// ---------- challenges ----------
// 'together': a shared walk/ride at a time and place (a written meeting place, never a live location);
// 'distance': reach X car-free km together by a date. Only measured activities count.
// ---------- challenge calendar + reminders (1.0.13) ----------
// "Add to calendar" opens the phone's calendar with the event filled in; reminders are Breath's own notifications
// (suggested: 1 day and 2 hours before), kept on this phone in D.chRem.
const Cal = plug('BreathCalendar');
const REM_OPTS = [1440, 120, 60, 30, 0];   // minutes before
const chWhen = (c) => new Date(c.type === 'together' ? c.meet_at : c.ends_at).getTime();
function remIds(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const b = 700000 + (h % 90000) * 8; return REM_OPTS.map((_, i) => b + i); }
async function setReminders(c, offs) {
  D.chRem = D.chRem || {}; const at = chWhen(c), ids = remIds(c.id);
  if (Notif) await Notif.cancel({ notifications: ids.map((id) => ({ id })) }).catch(() => {});
  const list = REM_OPTS.map((m, i) => ({ m, id: ids[i] })).filter((x) => offs.includes(x.m) && at - x.m * 6e4 > Date.now() + 3e4)
    .map((x) => ({ id: x.id, title: c.title, body: x.m ? tf('remBody', { when: remLabel(x.m) }) + (c.meet_place ? ' · ' + c.meet_place : '') : t('remNow'), schedule: { at: new Date(at - x.m * 6e4), allowWhileIdle: true } }));
  if (offs.length) D.chRem[c.id] = { offs, at }; else delete D.chRem[c.id]; save();
  if (!list.length) return offs.length ? 'past' : 'off';
  if (!Notif) return 'web';
  try { let p = await Notif.checkPermissions(); if (p.display !== 'granted') p = await Notif.requestPermissions(); if (p.display !== 'granted') return 'denied';
    await Notif.schedule({ notifications: list }); return 'ok'; } catch (e) { return 'err'; }
}
const remLabel = (m) => m >= 1440 ? t('rem1d') : m >= 60 ? tf('remHours', { n: num(m / 60) }) : m ? tf('remMins', { n: num(m) }) : t('remAtStart');
async function addToCalendar(c) {
  const at = chWhen(c), tog = c.type === 'together', title = c.title, desc = tf('calDesc', { by: c.creator_name || '' }) + (c.goal_km ? ' · ' + num(+c.goal_km) + ' ' + t('km') : '');
  if (Cal) { try { await Cal.add({ title, begin: tog ? at : at - 60 * 6e4, end: tog ? at + 90 * 6e4 : at, location: c.meet_place || '', description: desc }); return; } catch (e) { /* no calendar app: fall through */ } }
  const f = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  openLink('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + f(tog ? at : at - 36e5) + '/' + f(tog ? at + 54e5 : at) + '&details=' + encodeURIComponent(desc) + '&location=' + encodeURIComponent(c.meet_place || ''));
}
function vRemind() { const R = S.remFor, c = R.c, on = R.offs, past = chWhen(c) < Date.now();
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="rem-close"><div class="card col c-sky" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:10px">
   <h3>${ic('alarm', 20)} ${t('remTitle')}</h3><p class="mut" style="margin:0">${esc(c.title)} · ${new Date(chWhen(c)).toLocaleString(LOC(), { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
   ${R.suggest ? `<div class="tint">${t('remSuggest')}</div>` : ''}
   <div class="row" style="gap:8px;flex-wrap:wrap">${REM_OPTS.map((m) => `<button class="chip ${on.includes(m) ? 'on' : ''}" data-a="rem-t" data-v="${m}" aria-pressed="${on.includes(m)}" style="${on.includes(m) ? 'background:var(--sky);color:#fff;border-color:var(--sky)' : ''}">${on.includes(m) ? ic('check', 14) + ' ' : ''}${remLabel(m)}</button>`).join('')}</div>
   ${past ? `<div class="mut">${t('remPast')}</div>` : ''}
   <button class="btn" data-a="rem-save" ${past ? 'disabled' : ''}>${t('save')}</button>
   <button class="btn soft" data-a="cal-add" data-v="${esc(c.id)}">${ic('cal', 18)}${t('calAdd')}</button>
   <button class="btn line" data-a="rem-close">${t('close')}</button></div></div>`; }
const openRemind = (c, suggest) => { const have = D.chRem && D.chRem[c.id]; S.remFor = { c, offs: have ? have.offs.slice() : [1440, 120], suggest: !!suggest && !have }; render(true); };
const findCh = (id) => (Array.isArray(S.chs) ? S.chs : []).find((x) => x.id === id);

// Challenge card, Meetup-style: a calendar tile with the day, title, when and where, who's going, and clear RSVP buttons
function chCard(c) {
  const K = c.kind ? KINDS[c.kind] : null, left = Math.max(0, Math.ceil((new Date(c.ends_at) - Date.now()) / 864e5)), pct = c.goal_km ? Math.min(100, +c.total_km / +c.goal_km * 100) : 0;
  const tog = c.type === 'together', d = new Date(tog ? c.meet_at : c.ends_at), future = chWhen(c) > Date.now();
  const tile = `<div class="col" style="flex:none;width:58px;border-radius:14px;overflow:hidden;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.15);background:var(--card)">
     <span style="background:${tog ? '#E8453C' : 'var(--sun-d,#B45309)'};color:#fff;font-size:12px;font-weight:800;padding:3px 0;text-transform:uppercase">${esc(d.toLocaleDateString(LOC(), { month: 'short' }))}</span>
     <b style="font-size:24px;line-height:1.2;padding:2px 0 0">${num(d.getDate())}</b><span class="mut" style="font-size:11px;padding-bottom:4px">${esc(d.toLocaleDateString(LOC(), { weekday: 'short' }))}</span></div>`;
  const going = +c.joined || 0, dots = Array.from({ length: Math.min(4, going) }, (_, i) => `<span class="tg-av" style="width:26px;height:26px;font-size:11px;margin-inline-start:${i ? -8 : 0}px;border:2px solid var(--card);background:${['#E17076', '#7BC862', '#65AADD', '#A695E7'][i]}">${ic('user', 12)}</span>`).join('');
  return `<div class="card col" style="gap:10px;padding:16px">
   <div class="row" style="gap:12px;align-items:flex-start">${tile}
    <div class="grow" style="min-width:0"><b dir="auto" style="font-size:17px">${esc(c.title)}</b>
     <div class="mut" style="font-size:13.5px">${tog ? ic('clock', 13) + ' ' + d.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }) : tf('chLeft', { n: num(left) })}${c.meet_place ? ' · ' + ic('pin', 13) + ' ' + esc(c.meet_place) : ''}</div>
     <div class="mut" style="font-size:13px">${K ? ic(K.ic, 13) + ' ' + t(c.kind) + ' · ' : ''}${c.group_name ? esc(c.group_name) + ' · ' : ''}${tf('chBy', { n: esc(c.creator_name) })}</div></div></div>
   ${tog ? '' : `<div class="row between"><b>${num(+c.total_km, 1)} / ${num(+c.goal_km)} ${t('km')}</b><span class="mut">${tf('chMine', { km: num(+c.my_km, 1) })}</span></div><div class="bar"><i style="width:${pct}%;background:linear-gradient(90deg,var(--sun),var(--sun-d))"></i></div>`}
   <div class="row" style="gap:8px;align-items:center"><span class="row" style="gap:0">${dots}</span><span class="mut grow" style="font-size:13px">${tf('chJoined', { n: num(going) })}</span>
    <button class="btn sm soft" data-a="chx-open" data-v="${esc(c.id)}">${t('chBoard')}</button><button class="icon" data-a="ch-share" data-v="${esc(c.id)}" aria-label="${t('shareTitle')}" style="width:44px;height:44px;background:var(--line)">${ic('share', 18)}</button></div>
   <div class="row" style="gap:8px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:8px">
    ${c.my_status === 'invited' ? `<button class="btn sm" data-a="chx-yes" data-v="${esc(c.id)}">${ic('check', 16)}${t(tog ? 'rsvpGoing' : 'joinBtn')}</button><button class="btn sm soft" data-a="chx-no" data-v="${esc(c.id)}">${t(tog ? 'rsvpNo' : 'decline')}</button>`
      : `<span class="pill c-green">${ic('check', 14)}${t(tog ? 'rsvpYouGo' : 'chYouIn')}</span>`}
    ${c.my_status !== 'invited' && future ? `<button class="btn sm soft" data-a="rem-open" data-v="${esc(c.id)}" aria-label="${t('remTitle')}">${ic('alarm', 16)}${D.chRem && D.chRem[c.id] ? num(D.chRem[c.id].offs.length) : ''}</button><button class="btn sm soft" data-a="cal-add" data-v="${esc(c.id)}" aria-label="${t('calAdd')}">${ic('cal', 16)}</button>` : ''}
    ${c.mine ? `<button class="btn sm soft" data-a="chx-del" data-v="${esc(c.id)}">${t('del1')}</button>` : ''}</div></div>`;
}
function vChallenges() {
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  const L = S.chs; if (L == null || L === 'loading') return `<div class="card mut">${t('loading')}</div>`;
  const list = Array.isArray(L) ? L : [];
  return `<div class="card row c-sun">${Nafi('cheer', 60, level())}<div class="grow"><div class="row" style="gap:6px"><b>${t('chTitle')}</b>${ib('challenges')}</div><div class="mut">${t('chHint')}</div></div></div>
   <button class="btn" data-a="chx-new">${ic('plus', 18)}${t('chNew')}</button>
   ${list.length ? list.map(chCard).join('') : `<div class="card mut">${t('chNone')}</div>`}`;
}
function vChNew() {
  const N = S.chNew, F = Array.isArray(S.friends) ? S.friends : [], G = Array.isArray(S.groups) ? S.groups : [], tog = N.type === 'together';
  const soon = new Date(Date.now() + 2 * 864e5); soon.setHours(9, 0, 0, 0);
  const dt = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-sun" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:10px;max-height:92%;overflow-y:auto">
   <h3>${t('chNew')}</h3>
   <div class="seg">${['together', 'distance'].map((k) => `<button class="${N.type === k ? 'on' : ''}" data-a="chn-type" data-v="${k}">${t('chType_' + k)}</button>`).join('')}</div>
   <div class="mut">${t('chTypeHint_' + N.type)}</div>
   <input id="chTitle" class="txt" maxlength="60" placeholder="${t(tog ? 'chTitleEgT' : 'chTitleEgD')}" aria-label="${t('chName')}" value="${esc(N.title || '')}">
   <select id="chKind" class="txt" aria-label="${t('chKind')}"><option value="">${t('chAnyKind')}</option>${KIND_IDS.map((k) => `<option value="${k}" ${N.kind === k ? 'selected' : ''}>${t(k)}</option>`).join('')}</select>
   ${tog ? `<label class="mut" for="chWhen">${t('chWhen')}</label><input id="chWhen" class="txt" type="datetime-local" min="${dt(new Date())}" value="${dt(soon)}"><input id="chPlace" class="txt" maxlength="80" placeholder="${t('chPlaceHint')}" aria-label="${t('chPlace')}"><div class="mut">${t('chPlaceSafety')}</div>`
     : `<label class="mut" for="chGoal">${t('chGoal')}</label><input id="chGoal" class="txt" type="number" min="1" max="10000" value="50" inputmode="numeric"><label class="mut" for="chEnd">${t('chEnd')}</label><input id="chEnd" class="txt" type="date" min="${dt(new Date()).slice(0, 10)}" value="${dt(new Date(Date.now() + 7 * 864e5)).slice(0, 10)}">`}
   <label class="mut" for="chGroup">${t('chWho')}</label><select id="chGroup" class="txt"><option value="">${t('chFriendsPick')}</option>${G.map((g) => `<option value="${esc(g.id)}" ${N.grp === g.id ? 'selected' : ''}>${t('chWholeGroup')}: ${esc(g.name)}</option>`).join('')}</select>
   ${F.length ? `<div class="col" style="gap:0">${F.map((f) => `<label class="row" style="padding:8px 0;gap:10px;min-height:44px"><input type="checkbox" class="chF" value="${esc(f.user_id)}" ${N.inv && N.inv.includes(f.user_id) ? 'checked' : ''} style="width:22px;height:22px"><b class="grow">${esc(f.name)}</b></label>`).join('')}</div>` : `<div class="mut">${t('noFriends')}</div>`}
   <button class="btn" data-a="chn-go" ${N.busy ? 'disabled' : ''}>${t('chCreate')}</button><button class="btn line" data-a="chn-close">${t('cancel')}</button></div></div>`;
}
function vChBoard() { const B = S.chBoard;
  return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="chb-close"><div class="card col c-sun" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px;gap:8px;max-height:80%;overflow-y:auto">
   <h3>${t('chBoard')}</h3>${Array.isArray(B) ? B.map((r, i) => `<div class="row" style="padding:8px 0;border-bottom:1.5px solid var(--line)"><b style="width:28px">${num(i + 1)}</b><b class="grow">${esc(r.name)}</b><span class="mut">${r.status === 'joined' ? num(+r.km, 1) + ' ' + t('km') : t('chInvited')}</span></div>`).join('') : `<div class="mut">${t('loading')}</div>`}
   <button class="btn line" data-a="chb-close">${t('close')}</button></div></div>`; }
// ---------- groups ----------
function vGroups() {
  if (!Cloud.enabled) return `<div class="card mut">${t('liveSoon')}</div>`;
  const G = Array.isArray(S.groups) ? S.groups : [], I = Array.isArray(S.gInvites) ? S.gInvites : [];
  return `${I.length ? `<div class="card col c-sun"><h3>${t('groupInvites')}</h3>${I.map((i) => `<div class="col" style="gap:6px"><b>${esc(i.name)}</b><div class="mut">${tf('invitedBy', { n: esc(i.invited_by) })}</div>
     <div class="row" style="gap:8px"><button class="btn sm" data-a="ginv-yes" data-v="${esc(i.id)}">${t('joinBtn')}</button><button class="btn sm soft" data-a="ginv-no" data-v="${esc(i.id)}">${t('decline')}</button></div></div>`).join('')}</div>` : ''}
   <div class="card col"><div class="row" style="gap:6px"><h3>${t('myGroups')}</h3>${ib('groups')}</div>
    ${G.length ? G.map((g) => `<div class="row" data-a="g-open" data-v="${esc(g.id)}" role="button" tabindex="0" style="padding:10px 0;border-bottom:1.5px solid var(--line);cursor:pointer"><div class="icon" style="background:var(--purple);color:#fff">${ic('users', 20)}</div><div class="grow"><b>${esc(g.name)}</b><div class="mut">${tf('nMembers', { n: num(+g.members) })} · ${t(g.visibility === 'public' ? 'gPublic' : 'gInvite')}${g.role !== 'member' ? ' · ' + t('role_' + g.role) : ''}</div></div></div>`).join('') : `<p class="mut" style="margin:0">${t('noGroups')}</p>`}
    <button class="btn soft" data-a="g-new">${ic('plus', 18)}${t('groupNew')}</button></div>
   ${S.gNew ? `<div class="card col c-purple"><h3>${t('groupNew')}</h3><input id="gName" class="txt" maxlength="40" placeholder="${t('groupName')}" aria-label="${t('groupName')}"><textarea id="gAbout" class="txt" rows="2" maxlength="300" placeholder="${t('groupAbout')}" aria-label="${t('groupAbout')}"></textarea>
     <select id="gVis" class="txt" aria-label="${t('groupVis')}"><option value="invite">${t('gInvite')}</option>${isYoung() ? '' : `<option value="public">${t('gPublic')}</option>`}</select><div class="mut">${t('groupVisHint')}</div>
     <button class="btn" data-a="g-create">${t('groupCreate')}</button></div>` : ''}
   <div class="card col"><h3>${ic('link', 20)} ${t('gJoinCodeT')}</h3><div class="row"><input id="gCode" class="txt grow" dir="ltr" maxlength="200" autocapitalize="characters" placeholder="${t('gCodeHint')}" aria-label="${t('gCodeHint')}"><button class="btn" data-a="g-code-look">${t('joinBtn')}</button></div></div>
   ${isYoung() ? '' : `<div class="card col"><h3>${t('findGroups')}</h3><div class="row"><input id="gQ" class="txt grow" placeholder="${t('groupSearchHint')}" aria-label="${t('findGroups')}"><button class="btn" data-a="g-search" aria-label="${t('findGroups')}">${ic('search', 18)}</button></div>
     ${S.gFound ? (S.gFound.length ? S.gFound.map((g) => `<div class="row" style="padding:8px 0"><div class="grow"><b>${esc(g.name)}</b><div class="mut">${tf('nMembers', { n: num(+g.members) })}${g.about ? ' · ' + esc(g.about) : ''}</div></div>${g.joined ? `<span class="pill c-green">${t('joinedCh')}</span>` : `<button class="btn sm" data-a="g-join" data-v="${esc(g.id)}">${t('joinBtn')}</button>`}</div>`).join('') : `<div class="mut">${t('searchNone')}</div>`) : ''}</div>`}`;
}
function vGroupLink(g) { const c = S.gLink && S.gLink[g.id];
  return `<div class="card col c-sky" style="gap:8px"><h3>${ic('link', 20)} ${t('gLinkT')}</h3><p class="mut" style="margin:0">${t(isYoung() ? 'gLinkHintYoung' : 'gLinkHint')}</p>
   ${c ? `<div class="tint" dir="ltr" style="font-weight:800;overflow-wrap:anywhere;text-align:start">${esc(groupLinkUrl(c))}</div><div class="mut">${t('gCodeIs')} <b dir="ltr">${esc(c)}</b></div>
   <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-a="g-link-share">${ic('share', 16)}${t('share')}</button><button class="btn sm soft" data-a="g-link-copy">${ic('copy', 16)}${t('copy')}</button>${g.role !== 'member' ? `<button class="btn sm soft" data-a="g-link-new">${t('gLinkRenew')}</button>` : ''}</div>` : `<div class="col" style="gap:8px"><div class="skel" style="width:60%"></div><div class="skel"></div></div>`}</div>`; }
function vGroup() {
  const g = (Array.isArray(S.groups) ? S.groups : []).find((x) => x.id === S.group); if (!g) return '';
  const tab = (k) => `<button class="${S.gTab === k ? 'on' : ''}" data-a="g-tab" data-v="${k}">${t('gTab_' + k)}</button>`, admin = g.role !== 'member';
  const M = Array.isArray(S.gMembers) ? S.gMembers : [], F = (Array.isArray(S.friends) ? S.friends : []).filter((f) => !M.some((m) => m.user_id === f.user_id));
  let body = '';
  if (S.gTab === 'feed') body = vFeed(g.id);
  else body = `${vGroupLink(g)}<div class="card col">${M.map((m) => `<div class="row" style="padding:8px 0;border-bottom:1.5px solid var(--line)"><button class="row grow" data-a="${m.user_id === D.cloud.uid ? 'noop' : 'ppl-open'}" data-v="${esc(m.user_id)}" data-n="${esc(m.name)}" style="gap:10px;background:none;border:0;padding:0;text-align:start;color:inherit;font:inherit;min-width:0"><div class="av sm" style="background:var(--purple)">${esc((m.name || '?')[0])}</div><div class="grow"><b>${esc(m.name)}</b><div class="mut">${m.handle ? '<span dir="ltr">@' + esc(m.handle) + '</span> · ' : ''}${t('role_' + m.role)}</div></div></button>
     ${admin && m.role !== 'owner' && m.user_id !== D.cloud.uid ? `${g.role === 'owner' ? `<button class="btn sm soft" data-a="g-admin" data-v="${esc(m.user_id)}" data-k="${m.role === 'admin' ? '0' : '1'}">${t(m.role === 'admin' ? 'gUnadmin' : 'gMakeAdmin')}</button>` : ''}<button class="icon" data-a="g-kick" data-v="${esc(m.user_id)}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('x', 16)}</button>` : ''}</div>`).join('')}</div>
    <div class="card col"><h3>${t('gInviteFriends')}</h3>${F.length ? F.map((f) => `<div class="row" style="padding:6px 0"><b class="grow">${esc(f.name)}</b><button class="btn sm" data-a="g-invite" data-v="${esc(f.user_id)}">${t('inviteBtn')}</button></div>`).join('') : `<div class="mut">${t('gNoFriendsToInvite')}</div>`}</div>
    ${S.gLeaveAsk ? `<button class="btn c-pink" data-a="g-leave">${t('removeSure')}</button>` : `<button class="btn line" data-a="g-leave-ask">${t('gLeave')}</button>`}`;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-purple" style="background:transparent">
   <div class="row between"><button class="icon" data-a="g-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><div class="grow" style="text-align:center"><h2 style="font-size:20px">${esc(g.name)}</h2><div class="mut">${tf('nMembers', { n: num(+g.members) })}</div></div><span style="width:48px"></span></div>
   ${g.about ? `<div class="mut" style="text-align:center">${esc(g.about)}</div>` : ''}
   <button class="btn" data-a="g-chat">${ic('chat', 18)}${t('openChat')}</button><div class="seg">${tab('members')}${tab('feed')}</div>${body}
   <button class="btn soft" data-a="chx-new" data-v="${esc(g.id)}">${ic('flag', 18)}${t('chGroup')}</button></div></div>`;
}
// Friends and Guardians: find people by Breath ID (or name, adults only), send requests, answer them.
const REQ_T = { friend: 'reqFriend', guard_you: 'reqGuardYou', guard_me: 'reqGuardMe' };
function vPeople() {
  if (!Cloud.enabled) return `<div class="card col c-pink"><h3>${t('friends')}</h3><p class="mut" style="margin:0">${t('liveSoon')}</p></div>`;
  if (Cloud.needsNew()) return `<div class="card col c-sun"><h3>${t('signedOutT')}</h3><p class="mut" style="margin:0">${t('signedOutHint')}</p><button class="btn" data-a="cloud-new">${t('signedOutBtn')}</button></div>`;
  const F = Array.isArray(S.friends) ? S.friends : [], R = Array.isArray(S.reqs) ? S.reqs : [], inc = R.filter((r) => r.incoming), out = R.filter((r) => !r.incoming);
  const rel = (x) => x.relation === 'friend' ? `<span class="pill c-green">${ic('check', 14)}${t('isFriend')}</span>` : x.relation === 'sent' ? `<span class="pill">${t('reqSent')}</span>`
    : x.relation === 'received' ? `<button class="btn sm" data-a="ppl-open" data-v="${esc(x.user_id)}">${t('reqAnswer')}</button>` : `<button class="btn sm" data-a="ppl-open" data-v="${esc(x.user_id)}">${ic('plus', 16)}${t('add')}</button>`;
  // Telegram-style contact rows: round photo or coloured initial, name, @ID
  const who = (x) => `${Chat.avatar(x.avatar, x.name, x.user_id || x.other)}<div class="grow" style="min-width:0"><b dir="auto">${esc(x.name)}</b><div class="mut" dir="ltr" style="text-align:start;font-size:13.5px">${x.handle ? '@' + esc(x.handle) : ''}</div></div>`;
  return `<div class="card col c-pink"><div class="row" style="gap:6px"><h3>${t('friends')}</h3>${ib('friends')}</div>
   <div class="row between" style="gap:8px;flex-wrap:wrap"><div><div class="mut">${t('myBreathId')}</div><b dir="ltr" style="font-size:18px">@${esc(D.cloud.handle || '…')}</b></div>
    <div class="row" style="gap:6px"><button class="btn sm soft" data-a="id-edit">${ic('edit', 16)}${t('edit')}</button><button class="btn sm" data-a="id-share">${ic('share', 16)}${t('share')}</button></div></div>
   ${S.idEdit ? `<div class="row"><input id="idInput" class="txt grow" dir="ltr" maxlength="20" value="${esc(D.cloud.handle || '')}" autocapitalize="none" aria-label="${t('myBreathId')}"><button class="btn" data-a="id-save">${t('save')}</button></div><div class="mut">${S.idMsg ? esc(S.idMsg) : t('idRules')}</div>` : ''}
   <div class="row"><input id="pplQ" class="txt grow" placeholder="${t(isYoung() ? 'searchHintYoung' : 'searchHint')}" value="${esc(S.pplQ || '')}" autocapitalize="none" aria-label="${t('searchPeople')}"><button class="btn" data-a="ppl-search" aria-label="${t('searchPeople')}" ${S.pplBusy ? 'disabled' : ''}>${S.pplBusy ? '…' : ic('search', 18)}</button></div>
   ${S.found ? (S.found.length ? `<div class="col" style="gap:0">${S.found.map((x) => `<div class="row" style="padding:8px 0;border-bottom:1.5px solid var(--line)">${who(x)}${rel(x)}</div>`).join('')}</div>` : `<div class="mut">${t('searchNone')}</div>`) : ''}
   ${inc.length ? `<b style="margin-top:6px">${t('reqIncoming')} (${num(inc.length)})</b>${inc.map((r) => `<div class="tint col" style="gap:8px"><div class="row">${who(r)}</div><div>${t(REQ_T[r.kind] + 'In')}</div>
     <div class="row" style="gap:8px"><button class="btn sm" data-a="req-yes" data-v="${esc(r.id)}">${t('acceptBtn')}</button><button class="btn sm soft" data-a="req-no" data-v="${esc(r.id)}">${t('decline')}</button></div></div>`).join('')}` : ''}
   ${out.length ? `<b style="margin-top:6px">${t('reqOutgoing')}</b>${out.map((r) => `<div class="row" style="padding:6px 0">${who(r)}<span class="mut">${t(REQ_T[r.kind])}</span><button class="icon" data-a="req-cancel" data-v="${esc(r.id)}" aria-label="${t('cancel')}" style="width:40px;height:40px;background:var(--line);color:var(--mut)">${ic('x', 16)}</button></div>`).join('')}` : ''}
   <b style="margin-top:6px">${t('myFriends')} (${num(F.length)})</b>
   ${F.length ? `<div class="col tg-list" style="gap:0">${F.map((x) => `<div class="r" data-a="ppl-open" data-v="${esc(x.user_id)}" role="button" tabindex="0">${who(x)}${x.guards_me ? `<span class="pill c-purple" style="font-size:12px">${t('tagGuardsMe')}</span>` : ''}${x.i_guard ? `<span class="pill c-sky" style="font-size:12px">${t('tagIGuard')}</span>` : ''}<button class="icon" data-a="dm-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" aria-label="${t('sendMsg')}" style="width:40px;height:40px;background:none;color:#34A853">${ic('chat', 20)}</button></div>`).join('')}</div>` : `<p class="mut" style="margin:0">${t('noFriends')}</p>`}</div>`;
}
// Actions for one person (from search results or the friends list)
function vPerson() {
  const mine = S.person === D.cloud.uid, G = S.page, id = S.person, F = (Array.isArray(S.friends) ? S.friends : []).find((x) => x.user_id === id), Fd = (S.found || []).find((x) => x.user_id === id);
  const Pv = S.prof && S.prof.user_id === id && !S.prof.err && !S.prof.none ? S.prof : null;
  const p = Object.assign({ name: S.personName || '?' }, Pv || {}, Fd || {}, F || {}, G || {}, Pv && Pv.avatar ? { avatar: Pv.avatar } : {}, mine && okAv(mainPhoto()) ? { avatar: mainPhoto() } : {});
  const R = (Array.isArray(S.reqs) ? S.reqs : []).filter((r) => r.other === id), inc = R.find((r) => r.incoming);
  const b = (a, label, cls) => `<button class="btn ${cls || 'soft'}" data-a="${a}" data-v="${esc(id)}">${label}</button>`;
  const iGuard = !!((F && F.i_guard) || (Pv && Pv.i_guard)), guardsMe = !!((F && F.guards_me) || (Pv && Pv.guards_me)), isF = !!(F || (Pv && Pv.friend)), linked = isF || iGuard || guardsMe;
  const phone = Pv && Pv.phone ? String(Pv.phone) : '', digits = phone.replace(/[^0-9]/g, '');
  const tags = [isF ? `<span class="pill c-green">${ic('check', 14)}${t('isFriend')}</span>` : '', guardsMe ? `<span class="pill c-purple">${t('tagGuardsMe')}</span>` : '', iGuard ? `<span class="pill c-sky">${t('tagIGuard')}</span>` : ''].join('');
  const tile = (v, l, k) => v == null ? '' : `<button data-a="why" data-v="${k}" class="tint col" style="gap:2px;align-items:center;padding:10px 6px"><b style="font-size:18px">${v}</b><span class="mut" style="font-size:12px;text-align:center">${l}</span></button>`;
  const A = Array.isArray(S.profActs) ? S.profActs : null;
  const apx = (A || []).some((x) => x.estimated) ? '≈ ' : '', hasStats = Pv && (Pv.total_pts != null || Pv.activities != null);
  const profErr = S.prof && S.prof.err ? `<div class="tint c-sun row" style="gap:8px"><span class="grow">${t('profErr')}</span><button class="btn sm" data-a="ppl-open" data-v="${esc(id)}" data-n="${esc(p.name)}">${t('tryAgain')}</button></div>` : '';
  const stats = !linked ? profErr : !S.prof ? '<div class="col" style="gap:8px"><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:80%"></div></div>' : hasStats ? `<b>${t('pStats')}</b><div class="g3" style="gap:8px">${[
      tile(Pv.week_km != null ? apx + num(+Pv.week_km, 1) : null, t('pWeek'), 'km'), tile(Pv.total_km != null ? apx + num(+Pv.total_km, 1) : null, t('pTotal'), 'km'), tile(num(+Pv.total_pts || 0), t('pPts'), 'points'),
      tile(apx + num(+Pv.total_co2 || 0, 1), t('pCo2'), 'co2'), tile(num(+Pv.active_days_30 || 0), t('pDays'), 'days'), tile(num(+Pv.activities || 0), t('pActs'), 'acts')].join('')}</div>`
    : Pv ? `<div class="mut">${tf('statsHidden', { name: esc(p.name) })}</div>` : profErr;
  const flw = !mine && G && G.can_follow ? `<button class="btn grow ${G.i_follow ? 'soft' : ''}" data-a="pg-follow" data-v="${esc(id)}">${ic(G.i_follow ? 'check' : 'plus', 18)}${t(G.i_follow ? 'following1' : 'followBtn')}</button>` : '';
  const contact = mine ? `<div class="row" style="gap:8px"><button class="btn soft grow" data-a="page-edit">${ic('edit', 18)}${t('pageEdit')}</button><button class="btn soft grow" data-a="page-share">${ic('share', 18)}${t('pageShare')}</button></div>` : linked ? `<div class="row" style="gap:8px;flex-wrap:wrap">${flw}
      <button class="btn grow" data-a="dm-open" data-v="${esc(id)}" data-n="${esc(p.name)}">${ic('chat', 18)}${t('sendMsg')}</button>
      ${phone ? `<a class="btn soft" href="tel:${esc(phone.replace(/[^0-9+]/g, ''))}">${ic('call', 18)}${t('callBtn')}</a>${digits.length >= 8 ? `<a class="btn soft" href="https://wa.me/${digits}" target="_blank" rel="noopener">${ic('chat', 18)}WhatsApp</a>` : ''}` : ''}
      ${b('cheer-open', ic('heart', 18) + t('sendCheer')).replace('data-v=', `data-n="${esc(p.name)}" data-v=`)}</div>` : flw ? `<div class="row">${flw}</div>` : '';
  const guard = iGuard ? `<div class="tint col" style="gap:8px"><b>${tf('guardTools', { name: esc(p.name) })}</b><div class="mut">${t('guardToolsHint')}</div>
      ${Pv && Pv.week_km != null ? `<div>${tf('guardWeek', { km: num(+Pv.week_km, 1) })}</div>` : ''}
      <div class="row" style="gap:8px;flex-wrap:wrap">${S.nudged === id ? `<span class="pill c-green">${ic('check', 14)}${t('nudgeSent')}</span>` : `<button class="btn sm" data-a="nudge" data-v="${esc(id)}">${ic('nudge', 16)}${t('nudgeBtn')}</button>`}${[['water', 'glass'], ['sit', 'chair']].map(([w, i2]) => S.nudged2 === id + w ? `<span class="pill c-green">${ic('check', 14)}${t('nudgeSent')}</span>` : `<button class="btn sm soft" data-a="nudge-care" data-v="${esc(id)}" data-w="${w}">${ic(i2, 16)}${t('nudge_' + w)}</button>`).join('')}
       <button class="btn sm soft" data-a="chx-with" data-v="${esc(id)}">${ic('walk', 16)}${t('walkTogether')}</button></div></div>`
    : linked ? `<button class="btn soft" data-a="chx-with" data-v="${esc(id)}">${ic('walk', 18)}${t('walkTogether')}</button>` : '';
  const asks = `${inc ? `<div class="tint">${t(REQ_T[inc.kind] + 'In')}</div>${b('req-yes', t('acceptBtn'), '').replace(`data-v="${esc(id)}"`, `data-v="${esc(inc.id)}"`)}` : ''}
   ${!isF && !R.some((r) => !r.incoming && r.kind === 'friend') ? b('ppl-req-friend', ic('plus', 18) + t('reqFriend'), flw ? 'soft' : '') : ''}<div class="row wrap" style="gap:8px">
   ${R.filter((r) => !r.incoming).map((r) => `<div class="tint row" style="gap:10px;width:100%">${ic('clock', 18)}<span class="grow">${t(REQ_T[r.kind])}: ${t('reqSent')}</span><button class="btn sm line" data-a="req-cancel" data-v="${esc(r.id)}">${t('cancel')}</button></div>`).join('')}
   ${!guardsMe && !R.some((r) => !r.incoming && r.kind === 'guard_me') ? b('ppl-req-guardme', t('reqGuardMe'), 'sm soft grow') : ''}
   ${!iGuard && !R.some((r) => !r.incoming && r.kind === 'guard_you') ? b('ppl-req-guardyou', t('reqGuardYou'), 'sm soft grow') : ''}</div>`;
  const more = `<button class="btn line" data-a="prof-report" data-v="${esc(id)}">${ic('flag', 18)}${t('repPage')}</button>${guardsMe || iGuard ? b('live-rm-yes', t('endGuardian')) : ''}
   ${isF ? (S.unfriendAsk === id ? b('ppl-unfriend', t('removeSure'), 'c-pink') : b('ppl-unfriend-ask', t('unfriend'))) : ''}
   ${S.blockAsk === id ? `<div class="mut">${t('blockHint')}</div>` + b('ppl-block', t('blockSure'), 'c-pink') : b('ppl-block-ask', t('block'), 'line')}`;
  const GP = G && Array.isArray(G.photos) ? G.photos : [];
  const big = GP.length ? `<button data-a="av-zoom" data-v="0" aria-label="${esc(tf('photoOf', { n: p.name }))}" class="bigav">${pmImg(GP[0])}${GP.length > 1 ? `<em>${num(GP.length)}</em>` : ''}</button>` : okAv(p.avatar) ? `<button data-a="av-zoom" aria-label="${esc(tf('photoOf', { n: p.name }))}" style="border:0;padding:0;background:none;border-radius:50%;cursor:zoom-in"><img class="av" src="${p.avatar}" alt="" style="width:88px;height:88px;border-radius:50%;object-fit:cover;box-shadow:0 10px 24px rgba(0,0,0,.18);border:4px solid #fff"></button>`
    : `<div aria-hidden="true" style="width:88px;height:88px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900;color:#fff;background:var(--green-d);border:4px solid #fff;box-shadow:0 10px 24px rgba(0,0,0,.12)">${esc((p.name || '?').slice(0, 1).toUpperCase())}</div>`;
  const days = []; for (let i = 0; i < 14; i++) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); const k = dk(d.getTime()), L = (A || []).filter((x) => dk(new Date(x.started_at).getTime()) === k); days.push({ k, ts: d.getTime(), km: sum(L, (x) => +x.km), n: L.length, L }); }
  const mxD = Math.max(1, ...days.map((d) => d.km));
  const sel = days.find((d) => d.k === S.pDay);
  if (A) setTimeout(() => { const b = document.getElementById('pdays'); if (b && !b.dataset.s) { b.dataset.s = 1; b.scrollLeft = document.documentElement.dir === 'rtl' ? -b.scrollWidth : b.scrollWidth; } }, 0);
  const fRow = (x) => { const K = KINDS[x.kind] || KINDS.walk; return `<div class="row c-${K.c}" style="padding:10px 0;border-bottom:1.5px solid var(--line)"><div class="icon k-${x.kind}" style="width:40px;height:40px;color:#fff">${ic(K.ic, 18)}</div><div class="grow"><b>${t(x.kind)}</b><div class="mut">${new Date(x.started_at).toLocaleString(LOC(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${num(Math.max(1, Math.round(x.seconds / 60)))} min</div></div><b style="white-space:nowrap">${x.estimated ? '≈ ' : ''}${num(+x.km, 1)} ${t('km')}</b></div>`; };
  const daysHtml = !linked || !hasStats || !A ? '' : `<div class="card col" style="gap:10px"><b>${t('pDays14')}</b>
     <div class="hrow" id="pdays">${days.slice().reverse().map((d) => `<button class="dchip${S.pDay === d.k ? ' on' : ''}${d.n ? '' : ' no'}" data-a="p-day" data-v="${d.k}" aria-label="${esc(new Date(d.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }))}: ${num(d.km, 1)} ${t('km')}"><span>${new Date(d.ts).toLocaleDateString(LOC(), { weekday: 'short' })}</span><b>${num(new Date(d.ts).getDate())}</b><i style="height:${d.n ? Math.max(4, Math.round(d.km / mxD * 26)) : 2}px"></i><span>${d.n ? num(d.km, 1) : '–'}</span></button>`).join('')}</div>
     ${sel ? (sel.L.length ? sel.L.map(fRow).join('') : `<div class="mut">${t('pDayNone')}</div>`) : ''}</div>
    <div class="card col" style="gap:0"><b style="margin-bottom:6px">${t('pRecent')}</b>${A.length ? A.slice(0, 8).map(fRow).join('') : `<div class="mut">${t('pNoActs')}</div>`}</div>`;
  const PP = S.profPosts, cnt = (v, l, a) => `<${a ? `button data-a="fl-open" data-v="${a}"` : 'div'} class="cnt"><b>${v == null ? '–' : num(v)}</b><span>${l}</span></${a ? 'button' : 'div'}>`, tab = linked && !mine ? (S.pTab || 'grid') : 'grid';
  const tile2 = (x) => { const o = x.orig && !x.orig.gone ? x.orig : x, K = KINDS[o.kind]; return `<button class="gt${o.photo || okRoute(o.route) ? '' : ' flat k-' + (o.kind || 'walk')}" data-a="post-open" data-v="${esc(x.id)}" aria-label="${K ? t(o.kind) + ' ' + num(+o.km || 0, 1) + ' ' + t('km') : t('postTitle')}, ${lastSeen(x.created_at)}">${o.photo ? pmImg(o.photo) : okRoute(o.route) ? postSvg(o.route, o.kind, 200, 200) : ic(K ? K.ic : 'leaf', 40)}${x.orig ? `<i class="tr">${ic('repost', 16)}</i>` : mine && x.visibility && x.visibility !== 'friends' ? `<i class="tr">${ic(VIS_IC[x.visibility], 16)}</i>` : ''}${K ? `<em>${num(+o.km || 0, 1)} ${t('km')}</em>` : ''}</button>`; };
  const grid = PP == null ? `<div class="pgr">${'<div class="skel" style="aspect-ratio:1;border-radius:0"></div>'.repeat(6)}</div>` : PP.length ? `<div class="pgr">${(mine ? `<button class="gt add" data-a="new-post" aria-label="${t('newPost')}">${ic('plus', 40)}</button>` : '') + PP.map(tile2).join('')}</div>${moreBtn(PP, 'page')}` : `<div class="col" style="align-items:center;text-align:center;padding:26px 20px;gap:8px;color:var(--mut)">${ic(!linked && !mine && !(G && G.public) ? 'lock' : 'camera', 40)}${mine ? `<button class="btn" data-a="new-post">${ic('plus', 18)}${t('newPost')}</button>` : ''}<div>${mine ? t('pageEmptyMe') : !linked && !(G && G.public) ? tf('pagePrivate', { name: esc(p.name) }) : t('noPostsYet')}</div></div>`;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-green" style="background:transparent">
   <div class="row between"><button class="icon" data-a="ppl-close" aria-label="${t('back')}" style="background:var(--card)">${ic('back', 20)}</button><b dir="ltr">${p.handle ? '@' + esc(p.handle) : t('profileT')}</b>${mine ? '<span style="width:44px"></span>' : `<button class="icon" data-a="prof-more" aria-label="${t('moreOpts')}" aria-expanded="${!!S.personMore}" style="background:var(--card)">${ic('dots', 20)}</button>`}</div>
   ${S.personMore && !mine ? `<div class="card col" style="gap:10px">${more}</div>` : ''}
   <div class="row" style="gap:18px">${big}<div class="row grow" style="justify-content:space-around;gap:4px">${cnt(G ? +G.posts : PP && PP.length, t('cPosts'))}${cnt(G && G.followers, t('followers'), mine ? 'followers' : '')}${cnt(G && G.following, t('followingN'), mine ? 'following' : '')}</div></div>
   <div class="col" style="gap:6px"><h2 style="font-size:20px" dir="auto">${esc(p.name)}</h2>${p.bio ? `<div dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.bio)}</div>` : ''}
    ${G && +G.km ? `<div class="mut">${ic('leaf', 14)} ${tf('pageEarth', { km: num(+G.km, 1), co2: num(+G.co2, 1) })}</div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap">${mine && G ? `<span class="pill">${ic(G.public ? 'globe' : 'lock', 14)}${t(G.public ? 'pageIsPub' : 'pageIsPriv')}</span>` : tags}</div></div>
   ${mine && G && G.suspended_until ? `<div class="tint c-pink">${tf('suspendedMe', { d: new Date(G.suspended_until).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }) })}</div>` : ''}
   ${contact}${mine ? '' : guard + asks}${!linked && !mine ? profErr : ''}
   ${linked && !mine ? `<div class="ptabs" role="tablist">${[['grid', 'grid', 'cPosts'], ['act', 'stats', 'pActs']].map(([k, i2, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-a="p-tab" data-v="${k}">${ic(i2, 22)}<span>${t(l)}</span></button>`).join('')}</div>` : ''}
   ${tab === 'grid' ? grid : `<div class="card col" style="gap:10px">${stats}</div>${daysHtml}`}</div>
   ${S.avZoom ? `<div class="ov" data-a="av-zoom-close" style="background:rgba(0,0,0,.92);justify-content:center;z-index:90">${GP.length ? `<div class="car" id="avCar">${GP.map((x) => `<div class="csl full">${pmImg(x, p.name)}</div>`).join('')}</div>${GP.length > 1 ? `<div class="mut" style="text-align:center;color:#fff;padding:12px">${tf('photosN', { n: num(GP.length) })}</div>` : ''}` : `<img src="${p.avatar}" alt="${esc(p.name)}" style="align-self:center;width:min(80vw,320px);border-radius:24px">`}<button class="icon" data-a="av-zoom-close" aria-label="${t('close')}" style="position:absolute;top:18px;inset-inline-end:18px;background:rgba(255,255,255,.15);color:#fff">${ic('x', 22)}</button></div>` : ''}</div>`;
}
function vTogether() {
  const P = D.profile, SE = D.settings, now = new Date(), ym = now.getFullYear() + '-' + now.getMonth(), monthKm = sum(D.acts.filter((a) => { const d = new Date(a.ts); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }), (a) => a.km), goal = 50, joined = !!(D.chJoined || {})[ym];
  const lastCheck = D.checkins.length ? lastSeen(D.checkins[D.checkins.length - 1]) : t('never');
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => new Date(2024, 0, 7 + d).toLocaleDateString(LOC(), { weekday: 'long' }));
  const sw = (a, on, label) => `<button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-a="${a}"><i></i></button>`;
  let live = '';
  if (Cloud.enabled) {
    const people = S.circle;
    live = `<div class="card col c-pink"><div class="row" style="gap:6px"><h3>${t('liveCircle')}</h3>${ib('live')}</div>
     ${SE.shareGuardian ? `<div class="row between" style="flex-wrap:wrap;gap:8px"><b style="font-size:24px;letter-spacing:3px;color:var(--pink-d)" dir="ltr">${esc(D.cloud.code || '········')}</b><div class="row" style="gap:6px"><button class="btn sm" data-a="share-code">${ic('share', 18)}${t('share')}</button><button class="btn sm soft" data-a="new-code">${t('newCode')}</button></div></div><p class="mut" style="margin:0">${t('codeHint')} ${t('newCodeHint')}</p>`
       : `<p style="margin:0">${t('consentText')}</p><button class="btn" data-a="consent">${t('consentBtn')}</button>`}
     <div class="row"><input id="joinCode" class="txt grow" maxlength="8" autocapitalize="characters" placeholder="ABCD2345" dir="ltr" aria-label="${t('addByCode')}"><button class="btn" data-a="join">${t('add')}</button></div>${S.joinMsg ? `<div class="mut" style="font-weight:700">${esc(S.joinMsg)}</div>` : ''}
     ${people && people.length ? people.map((x) => { const info = [t(x.role === 'member' ? 'roleYouSupport' : 'roleGuardian')].concat(x.week_km != null ? [num(x.week_km, 1) + ' ' + t('km')] : [], x.last_active ? [lastSeen(x.last_active)] : []).join(' · ');
       return `<div class="row" style="padding:8px 0"><div class="av sm" style="background:var(--pink)">${esc((x.name || '?')[0])}</div><div class="grow"><b>${esc(x.name)}</b><div class="mut">${info}</div></div>
       ${S.rmLive === x.user_id ? `<button class="btn sm c-pink" data-a="live-rm-yes" data-v="${esc(x.user_id)}">${t('removeSure')}</button><button class="btn sm soft" data-a="live-rm-no">${t('no')}</button>`
       : `<button class="btn sm soft" data-a="cheer-open" data-v="${esc(x.user_id)}" data-n="${esc(x.name)}" aria-label="${t('sendCheer')}">${ic('heart', 18)}</button><button class="icon" data-a="live-rm" data-v="${esc(x.user_id)}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('trash', 16)}</button>`}</div>`; }).join('') : ''}
     ${S.cheersIn && S.cheersIn.length ? `<b>${t('cheersIn')}</b>${S.cheersIn.slice(0, 3).map((c) => `<div class="mut">${esc(c.from_name)}: ${t('cheer' + c.kind)} · ${lastSeen(c.created_at)}</div>`).join('')}` : ''}
     <div class="col" style="gap:0"><b style="margin-top:6px">${t('guardSees')}</b>${['km', 'last'].map((k) => `<div class="set"><span>${t('sees_' + k)}</span>${sw('sees-' + k, SE.sees[k], t('sees_' + k))}</div>`).join('')}</div></div>`;
  }
  return `<div class="scr s-pink c-pink">
  <div class="row between"><h2>${t('scrSocial')}</h2>${bellBtn()}</div>
  <div class="seg stabs" role="tablist">${['feed', 'chats', 'people', 'groups', 'challenges'].map((k) => { const n = k === 'chats' ? Chat.unreadTotal() : 0; return `<button class="${S.togTab === k ? 'on' : ''}" data-a="tog-tab" data-v="${k}">${t('tog_' + k)}${n ? ` <b class="badge" style="position:static;display:inline-flex">${n > 99 ? '99+' : num(n)}</b>` : ''}</button>`; }).join('')}</div>
  ${S.togTab === 'feed' ? vFeed() : S.togTab === 'chats' ? Chat.vChats() : S.togTab === 'groups' ? vGroups() : S.togTab === 'challenges' ? vChallenges() : `${serverCard()}${vPeople()}
  ${vWeekRace()}
  ${vRewards()}

  <div class="card col"><div class="row between"><div class="row" style="gap:6px"><h3>${t('myGuardians')}</h3>${ib('guardians')}</div><!-- people who follow my progress --><button class="btn sm soft" data-a="g-add" data-k="g">${ic('plus', 16)}${t('add')}</button></div>
   ${D.guardians.length ? `<div class="col" style="gap:0">${D.guardians.map((g) => personRow(g, 'g')).join('')}</div><button class="btn" data-a="send-all">${ic('send', 18)}${t('sendUpdateAll')}</button>`
     : `<div class="row">${Nafi('wave', 60, level())}<div class="grow mut" style="color:var(--ink)">${t('noGuardians')}</div></div><button class="btn" data-a="g-add" data-k="g">${ic('plus', 18)}${t('addFirstGuardian')}</button>`}
   ${isYoung() ? `<div class="tint c-sun" style="font-weight:700">${t('youngGuardian')}</div>` : ''}</div>

  <div class="card col c-purple"><div class="row" style="gap:6px"><h3>${t('keepOnTrack')}</h3>${ib('keep')}</div>
   <div class="set"><div class="grow"><b>${t('checkin')}</b><div class="mut">${tf('lastUpdate', { t: lastCheck })}</div></div>${sw('ck-on', SE.checkin.on, t('checkin'))}</div>
   ${SE.checkin.on ? `<div class="row"><select class="txt grow" data-a="ck-day" aria-label="${t('day')}">${days.map((d, i) => `<option value="${i}" ${SE.checkin.day === i ? 'selected' : ''}>${d}</option>`).join('')}</select><select class="txt" style="width:auto" data-a="ck-time" aria-label="${t('time')}">${['08:00', '12:30', '18:00', '19:00', '20:30'].map((x) => `<option ${SE.checkin.time === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}
   <div class="set"><div class="grow"><b>${t('quietTitle')}</b><div class="mut">${t('quietHint')}</div></div><select class="txt" style="width:auto;min-height:44px" data-a="quiet" aria-label="${t('quietTitle')}">${[0, 2, 3, 5].map((n) => `<option value="${n}" ${SE.quiet === n ? 'selected' : ''}>${n ? tf('nDays', { n: num(n) }) : t('off')}</option>`).join('')}</select></div>
   <div class="set"><div class="grow"><b>${t('milestones')}</b><div class="mut">${t('milestonesHint')}</div></div>${sw('ms-on', SE.milestoneShare, t('milestones'))}</div></div>

  <div class="card col"><div class="row between"><div class="row" style="gap:6px"><h3>${t('iSupport')}</h3>${ib('support')}</div><button class="btn sm soft" data-a="g-add" data-k="s">${ic('plus', 16)}${t('add')}</button></div>
   ${D.supported.length ? `<div class="col" style="gap:0">${D.supported.map((x) => personRow(x, 's')).join('')}</div>` : `<p class="mut" style="margin:0">${t('noSupported')}</p>`}
   <button class="btn soft" data-a="be-guardian">${t('beGuardianBtn')}</button></div>

  ${live || `<div class="tint c-sky row"><div class="icon" style="background:var(--card)">${ic('sparkle')}</div><div class="mut grow" style="color:var(--ink);font-weight:700">${t('liveSoon')}</div></div>`}
  <div class="card col c-sun"><div class="row between"><div class="row" style="gap:6px"><h3>${t('monthChallenge')}</h3>${ib('month')}</div><span class="pill">${num(Math.min(100, monthKm / goal * 100))}%</span></div><div class="bar"><i style="width:${Math.min(100, monthKm / goal * 100)}%;background:linear-gradient(90deg,var(--sun),var(--sun-d))"></i></div><div class="mut">${tf('monthProgress', { a: num(monthKm, 1), b: num(goal) })}</div>
   <button class="btn ${joined ? 'soft' : ''}" data-a="ch-join">${joined ? ic('check', 18) + t('joinedCh') : t('joinCh')}</button></div>
  <button class="banner b-green" data-a="invite"><div class="icon" style="background:rgba(255,255,255,.2);color:#fff">${ic('gift')}</div><div class="grow"><b style="font-size:16px">${t('inviteTitle')}</b><div style="font-size:13px;opacity:.92">${t('inviteHint')}</div></div>${ic('share', 22)}</button>`}</div>`;
}
function vGForm() { const F = S.gForm;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-pink" style="background:transparent">
  <div class="row between"><h2>${F.id ? t('edit') : F.k === 'g' ? t('addGuardian') : t('addSupported')}</h2><button class="icon" data-a="gf-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button></div>
  ${Cloud.enabled && D.cloud && D.cloud.uid && !F.id && !F.contact ? `<div class="card col" style="gap:10px"><b>${t(F.k === 'g' ? 'gFindT' : 'sFindT')}</b><div class="mut">${t('gFindHint')}</div>
    <div class="row"><input id="gfQ" class="txt grow" dir="auto" autocapitalize="none" placeholder="${t(isYoung() ? 'searchHintYoung' : 'searchHint')}" value="${esc(S.gfQ || '')}" aria-label="${t('searchPeople')}"><button class="btn" data-a="gf-search" aria-label="${t('searchPeople')}">${ic('search', 18)}</button></div>
    ${S.gFound ? (S.gFound.length ? S.gFound.map((x) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)">${avHtml(x.avatar, x.name, 'sm')}<div class="grow" style="min-width:0"><b dir="auto">${esc(x.name)}</b><div class="mut" dir="ltr" style="text-align:start">@${esc(x.handle || '')}</div></div><button class="btn sm" data-a="${F.k === 'g' ? 'ppl-req-guardme' : 'ppl-req-guardyou'}" data-v="${esc(x.user_id || x.id)}">${t(F.k === 'g' ? 'reqGuardMe' : 'reqGuardYou')}</button></div>`).join('') : `<div class="mut">${t('gNoMatch')}</div>`) : ''}
    <button class="btn soft" data-a="invite">${ic('share', 18)}${t('gInviteNew')}</button>
    <button class="btn line" data-a="gf-contact">${t('gContactOnly')}</button></div>` : ''}
  ${Cloud.enabled && D.cloud && D.cloud.uid && !F.id && !F.contact ? '' : `<div class="row"><button data-a="gf-photo" style="flex:none" aria-label="${t('addPhoto')}">${F.photo ? `<img class="av" src="${F.photo}" alt="">` : `<div class="av" style="background:var(--pink-t);color:var(--pink-d)">${ic('camera', 28)}</div>`}</button><p class="mut grow" style="margin:0">${t('gPhotoHint')}</p></div>
  <label for="gfName"><b>${t('gName')}</b></label><input id="gfName" class="txt" maxlength="30" value="${esc(F.name || '')}" placeholder="${t('gNamePh')}">
  <b>${t('gRel')}</b><div class="row wrap" style="gap:8px">${['parent', 'partner', 'friend', 'sibling', 'child', 'coach', 'other'].map((r) => `<button class="chip${F.rel === r ? ' on' : ''}" data-a="gf-rel" data-v="${r}">${t('rel_' + r)}</button>`).join('')}</div>
  <b>${t('gVia')}</b><div class="row wrap" style="gap:8px">${['whatsapp', 'sms', 'email', 'share'].map((r) => `<button class="chip${F.via === r ? ' on' : ''}" data-a="gf-via" data-v="${r}">${t('via_' + r)}</button>`).join('')}</div>
  ${F.via === 'whatsapp' || F.via === 'sms' ? `<label for="gfPhone"><b>${t('gPhone')}</b></label><input id="gfPhone" class="txt" type="tel" dir="ltr" value="${esc(F.phone || '')}" placeholder="+39 351 000 0000">` : ''}
  ${F.via === 'email' ? `<label for="gfEmail"><b>${t('gEmail')}</b></label><input id="gfEmail" class="txt" type="email" dir="ltr" value="${esc(F.email || '')}" placeholder="name@example.com">` : ''}
  <p class="mut" style="margin:0">${t('gPrivacy')}</p>
  ${F.contact ? `<p class="mut" style="margin:0">${t('gContactNote')}</p>` : ''}<button class="btn" data-a="gf-save">${t('save')}</button>${F.id ? `<button class="btn line c-pink" data-a="gf-del">${t('remove')}</button>` : ''}`}</div></div>`; }
function vCheerPick() { const x = S.cheerPick; return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-pink" style="border-radius:32px 32px 0 0;padding:24px">
  <h3>${tf('cheerTo', { n: esc(x.name) })}</h3>${[1, 2, 3, 4].map((k) => `<button class="chip" data-a="cheer-pick" data-v="${k}" style="text-align:start">${t('cheer' + k)}</button>`).join('')}<button class="btn line" data-a="cheerpick-close">${t('close')}</button></div></div>`; }
function vVoiceText() { return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-sky" style="border-radius:32px 32px 0 0;padding:24px">
  <h3>${ic('mic', 20)} ${t('voiceTitle')}</h3><p class="mut" style="margin:0">${t('voiceDemo')}</p>
  <div class="row"><input id="vtIn" class="txt grow" placeholder="${t('voiceEx1')}" aria-label="${t('voiceTitle')}"><button class="btn" data-a="vt-go" aria-label="${t('voiceTitle')}">${ic('send', 18)}</button></div>
  <div class="row wrap" style="gap:8px">${['voiceEx1', 'voiceEx2', 'voiceEx3', 'voiceEx4'].map((k) => `<button class="chip" data-a="vt-ex" data-v="${esc(t(k))}">${t(k)}</button>`).join('')}</div>
  <button class="btn line" data-a="vt-close">${t('close')}</button></div></div>`; }

function lastSeen(ts) { if (!ts) return t('never'); const d = Math.floor((Date.now() - new Date(ts).getTime()) / 864e5); return d <= 0 ? t('todayW') : d === 1 ? t('yesterday') : tf('daysAgo', { n: num(d) }); }

const THEMES = [['nature', 'linear-gradient(135deg,#7FA65A,#2F6B47 55%,#B8793A)'], ['rainbow', 'linear-gradient(135deg,#10B981,#8B5CF6,#EC4899,#3B82F6)'], ['fresh', 'linear-gradient(135deg,#22C55E,#047857)'], ['ocean', 'linear-gradient(135deg,#0EA5E9,#1E40AF)'],
  ['blossom', 'linear-gradient(135deg,#F472B6,#BE185D)'], ['lavender', 'linear-gradient(135deg,#A78BFA,#5B21B6)'], ['dark', 'linear-gradient(135deg,#1F2937,#0B1220)']];
function subHead(title, info) { return `<div class="row" style="gap:10px"><button class="icon" data-a="me-back" aria-label="${t('back')}" style="background:var(--card);color:var(--ink)">${ic('back', 20)}</button><h2 style="font-size:24px">${title}</h2>${info ? ib(info) : ''}</div>`; }
function vMe() {
  const sub = S.meSub; if (sub) return `<div class="scr c-sky">${({ photos: vMePhotos, badges: vMeBadges, reports: vMeReports, settings: vSettings, data: vMeData, voice: vMeVoice, support: vSupport, about: vAbout, guide: vGuide, mod: vMod, mutual: vMutual })[sub]()}</div>`;
  const P = D.profile, lv = level(), next = LEVELS[lv + 1], prog = next ? (D.points - LEVELS[lv]) / (next - LEVELS[lv]) : 1, nb = Object.keys(D.badges).length;
  const row = (sub2, dot, label, right) => `<button class="lrow" data-a="me-sub" data-v="${sub2}"><i class="dot" style="background:${dot}"></i>${label}<span class="chev">${right || ''}${ic('chev', 18)}</span></button>`;
  return `<div class="scr c-sky">
  <div class="band b-blue"><div class="row">${playful() && !D.photos.length ? Nafi(lv >= 3 ? 'cheer' : 'happy', 84, lv, true) : `<button data-a="${Cloud.enabled ? 'my-page' : 'me-sub'}" data-v="photos" aria-label="${t(Cloud.enabled ? 'myPage' : 'profilePhotos')}">${myAvatar()}</button>`}
   <div class="grow col" style="gap:6px"><h2 style="font-size:24px">${P.name ? esc(P.name) : t('friendCap')}</h2><span class="wpill" style="align-self:flex-start">${ic('sparkle', 14)}${t('lv' + lv)}</span>
   <div class="bar" style="background:rgba(255,255,255,.25)"><i style="width:${prog * 100}%;background:#fff"></i></div><div class="mut" style="font-size:13px">${next ? tf('toNext', { n: num(next - D.points) }) : t('maxLevel')}</div></div></div>
   <div class="g3" style="margin-top:14px;gap:8px">${[[num(sum(D.acts, (a) => a.km), 1), t('totalKm')], [num(sum(D.acts, (a) => a.co2), 1), t('kgCo2')], [num(D.points), t('greenPoints')]].map(([v, l]) => `<div class="glass" style="text-align:center"><b style="font-size:20px">${v}</b><div style="font-size:12px;opacity:.92">${l}</div></div>`).join('')}</div></div>
  <div class="card" style="padding:4px 18px">
   ${Cloud.enabled ? `<button class="lrow" data-a="my-page"><i class="dot" style="background:var(--green-d)"></i>${t('myPage')}<span class="chev">${S.myPage ? t(S.myPage.public ? 'pageIsPub' : 'pageIsPriv') : ''}${ic('chev', 18)}</span></button>` : ''}
   ${row('photos', 'var(--green)', t('profilePhotos'), D.photos.length ? num(D.photos.length) : '')}
   ${row('badges', 'var(--purple)', t('badges'), num(nb) + '/' + num(BADGES.length))}
   <button class="lrow" data-a="impact"><i class="dot" style="background:var(--pink)"></i>${t('rewards')}<span class="chev">${ic('chev', 18)}</span></button>
   ${row('reports', 'var(--sun)', t('myReports'), D.reports.length ? num(D.reports.length) : '')}
  </div>
  <div class="card" style="padding:4px 18px">
   ${row('settings', 'var(--sky)', t('settings'))}
   ${row('voice', 'var(--teal)', t('voiceCommands'))}
   ${row('data', 'var(--mut)', t('yourData'))}
  </div>
  ${S.myPage && S.myPage.moderator ? `<div class="card" style="padding:4px 18px">${row('mod', 'var(--pink-d)', t('modT'))}</div>` : ''}
  <div class="card" style="padding:4px 18px">
   ${row('support', 'var(--pink)', t('support'))}
   ${row('mutual', 'var(--green-d)', t('mutT'))}
   ${row('guide', 'var(--green)', t('guide'))}
   ${row('about', 'var(--purple)', t('about'))}
  </div>
  <p class="mut" style="text-align:center;margin:0">Breath ${VERSION} · ${t('byDecelio')}</p></div>`;
}
function vMePhotos() { const P = D.profile;
  return `${subHead(t('profilePhotos'))}
  <div class="card col"><div class="row">${myAvatar()}<div class="grow"><b style="font-size:18px">${P.name ? esc(P.name) : t('friendCap')}</b><div class="mut">${t('photoHint')}</div></div></div>
   ${D.photos.length ? `<div class="pgrid">${D.photos.map((ph, i) => `<div class="ph"><img src="${ph}" alt="">${i === D.avatar ? `<span class="pill main c-green" style="background:var(--card)">${ic('check', 14)}${t('main')}</span>` : ''}
     <div class="row" style="position:absolute;bottom:6px;inset-inline-end:6px;gap:6px">${i !== D.avatar ? `<button class="icon" data-a="ph-main" data-v="${i}" aria-label="${t('setMain')}" style="width:34px;height:34px;background:var(--card);color:var(--green-d)">${ic('star', 16)}</button>` : ''}<button class="icon" data-a="ph-del" data-v="${i}" aria-label="${t('remove')}" style="width:34px;height:34px;background:#fff;color:#BE185D">${ic('x', 16)}</button></div></div>`).join('')}</div>` : ''}
   ${D.photos.length < 9 ? `<button class="btn" data-a="ph-add">${ic('camera', 18)}${t('addPhotos')}</button>` : ''}<p class="mut" style="margin:0">${t('photoPrivacy')}</p></div>
  <button class="btn soft" data-a="edit-ob">${t('editAnswers')}</button>`; }
function vMeBadges() {
  return `${subHead(t('badges'), 'badges')}<div class="card"><div class="g3">${BADGES.map(([id, c]) => { const on = !!D.badges[id]; return `<div class="col c-${c}" style="align-items:center;gap:6px;text-align:center;padding:6px 0"><div class="icon" style="width:58px;height:58px;${on ? `background:var(--cd);color:#fff` : 'background:var(--line);color:var(--mut)'}">${ic(on ? 'star' : 'lock', 24)}</div><b style="font-size:13px;${on ? '' : 'color:var(--mut)'}">${t('b_' + id)}</b></div>`; }).join('')}</div></div>`; }
function vMeReports() { const st = { received: 0, forwarded: 1, progress: 2, solved: 3 };
  return `${subHead(t('myReports'), 'report')}${D.reports.length ? `<div class="card col c-sun">${D.reports.slice().reverse().map((r) => `<div class="row">${r.thumb ? `<img src="${r.thumb}" alt="" style="width:60px;height:60px;border-radius:16px;object-fit:cover">` : `<div class="icon">${ic('wrench')}</div>`}<div class="grow col" style="gap:6px"><b>${t('cat_' + r.cat)}</b><div class="steps">${[0, 1, 2, 3].map((i) => `<i class="${i <= st[r.status || 'received'] ? 'on' : ''}"></i>`).join('')}</div><div class="mut">${t('rs_' + (r.status || 'received'))}</div></div></div>`).join('')}${!Cloud.enabled ? `<p class="mut" style="margin:0">${t('reportsLocal')}</p>` : ''}</div>` : `<div class="card mut">${t('noReports')}</div>`}
  <button class="btn" data-a="report">${ic('camera', 18)}${t('reportTitle')}</button>`; }
function vMeData() { return `${subHead(t('yourData'))}<div class="card col"><p style="margin:0">${t('dataHint')}</p><button class="btn soft" data-a="export">${t('export')}</button>
  ${S.confirmDel ? `<button class="btn c-pink" data-a="delete-yes">${t('deleteSure')}</button>` : `<button class="btn line c-pink" data-a="delete">${t('delete')}</button>`}</div>
  <div class="card col"><b>${t('cloud')}</b><div class="mut">${Cloud.enabled ? t('cloudOn') : t('cloudOff')}</div></div>`; }
function vMeVoice() { return `${subHead(t('voiceCommands'))}<div class="card col"><p style="margin:0">${t('voiceIntro')}</p>
  ${['voiceEx1', 'voiceEx2', 'voiceEx3', 'voiceEx4', 'voiceEx5', 'voiceEx6', 'voiceEx7'].map((k) => `<div class="row"><span class="icon" style="width:36px;height:36px">${ic('mic', 16)}</span><b>“${t(k)}”</b></div>`).join('')}
  <button class="btn" data-a="voice">${ic('mic', 18)}${t('voiceTry')}</button></div>`; }
function deviceInfo() {
  const ua = navigator.userAgent || '', and = (ua.match(/Android\s+([\d.]+)/) || [])[1] || '?', mdl = (ua.match(/;\s*([^;)]+)\s+Build\//) || [])[1] || '?';
  return `Breath ${VERSION} · ${native ? 'Android ' + and + ' · ' + mdl : 'web demo'} · ${D.lang} · ${D.settings.theme}`;
}
function vSupport() {
  return `${subHead(t('support'))}
  <div class="card col c-pink"><div class="row"><div class="icon" style="background:var(--b3);color:#fff">${ic('mail')}</div><div class="grow"><h3>${t('sayOpinion')}</h3><div class="mut">${t('sayOpinionHint')}</div></div></div>
   <label for="spMsg"><b>${t('yourMessage')}</b></label><textarea id="spMsg" class="txt" rows="5" maxlength="1500" placeholder="${t('msgPh')}">${esc(S.spMsg || '')}</textarea>
   <b>${t('aboutWhat')}</b><div class="row wrap" style="gap:8px">${['idea', 'bug', 'thanks', 'other'].map((k) => `<button class="chip${(S.spKind || 'idea') === k ? ' on' : ''}" data-a="sp-kind" data-v="${k}">${t('sp_' + k)}</button>`).join('')}</div>
   <div class="set"><div class="grow"><b>${t('attachInfo')}</b><div class="mut">${esc(deviceInfo())}</div></div><button class="sw${S.spInfo !== false ? ' on' : ''}" role="switch" aria-checked="${S.spInfo !== false}" aria-label="${t('attachInfo')}" data-a="sp-info"><i></i></button></div>
   <button class="btn" data-a="sp-send">${ic('send', 18)}${t('sendToTeam')}</button>
   <p class="mut" style="margin:0">${t('supportPrivacy')}</p></div>
  <div class="card col c-sun"><div class="row"><div class="icon">${ic('bug')}</div><div class="grow"><b>${t('foundBug')}</b><div class="mut">${t('foundBugHint')}</div></div></div>
   <button class="btn soft" data-a="sp-logs">${t('copyDiag')}</button></div>
  <div class="card col"><b>${t('contactUs')}</b><a class="btn soft" href="mailto:contact@decelio.com">contact@decelio.com</a></div>`;
}
// "How Breath works": the philosophy and the person's role, in eight short parts with Tiny Tree's moods
function vGuide() { D.guideSeen = true; save();
  const moods = ['calm', 'wave', 'walk', 'happy', 'cheer', 'wow', 'calm', 'cheer'];
  return `${subHead(t('guide'))}
  <div class="card col c-green" style="align-items:center;text-align:center;gap:8px">${Nafi('wave', 120, level(), true)}<h2 style="font-size:24px">${t('imp2T')}</h2><p style="margin:0">${t('g_intro')}</p></div>
  ${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<div class="card col ${['c-green', 'c-teal', 'c-sky', 'c-purple', 'c-pink', 'c-sun', 'c-green', 'c-pink'][i - 1]}" style="gap:8px">
    <div class="row" style="gap:12px;align-items:center">${Nafi(moods[i - 1], 56, level())}<h3 class="grow">${t('g' + i + 'T')}</h3></div><p style="margin:0;line-height:1.55">${t('g' + i + 'P')}</p>
    ${i === 8 ? `<button class="btn" data-a="invite">${ic('share', 18)}${t('inviteTitle')}</button>` : ''}</div>`).join('')}
  <a class="btn soft" href="${WEB()}">🌿 ${t('moreOnWeb')}</a>`;
}
function vAbout() {
  const yr = new Date().getFullYear();
  return `${subHead(t('about'))}
  <div class="card col" style="align-items:center;text-align:center"><img src="logo.png" alt="" width="96" height="96" style="border-radius:26px">
   <h2 style="font-size:26px">${t('appName')}</h2><div class="mut">${t('tagShort')}</div><span class="pill c-green">${t('version')} ${VERSION}</span></div>
  <div class="card col"><b>${t('madeBy')}</b><p class="mut" style="margin:0">${t('aboutText')}</p>
   <a class="btn" href="${WEB()}">🌿 ${t('moreOnWeb')}</a><a class="btn soft" href="https://decelio.com/?lang=${D.lang || 'en'}">decelio.com</a></div>
  <div class="card col"><b>${t('copyright')}</b><p class="mut" style="margin:0">© ${yr} Decelio Group. ${t('rightsReserved')}</p>
   <p class="mut" style="margin:0">${t('trademarkNote')}</p></div>
  <div class="card col"><b>${t('openSource')}</b><p class="mut" style="margin:0">${t('osText')}</p>
   <div class="mut">• Leaflet (BSD-2-Clause)<br>• OpenStreetMap ${t('mapData')} (ODbL)<br>• Capacitor (MIT)<br>• Nunito, Vazirmatn (SIL OFL 1.1)</div></div>
  <div class="card col"><b>${t('privacyTitle')}</b><p class="mut" style="margin:0">${t('privacyShort')}</p>
   <a class="btn soft" href="https://decelio.com/privacy.html">${t('readPrivacy')}</a></div>`;
}
function vSettings() {
  const SE = D.settings, sw = (a, on, label, hint) => `<div class="set"><div class="grow"><b>${label}</b>${hint ? `<div class="mut">${hint}</div>` : ''}</div><button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-a="${a}"><i></i></button></div>`;
  return `${subHead(t('settings'))}
  <h3>${t('setGeneral')}</h3><div class="card" style="padding:4px 18px">
   <div class="set"><b class="grow">${t('language')}</b><select class="txt" data-a="lang-sel" style="width:auto;min-height:46px" aria-label="${t('language')}">${LANGS.map(([c, n]) => `<option value="${c}" ${D.lang === c ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
   <div class="col" style="padding:12px 0;gap:10px;border-bottom:1.5px solid var(--line)"><b>${t('theme')}</b><div class="g3" style="gap:10px">${THEMES.map(([th, g]) => `<button class="col" data-a="theme" data-v="${th}" aria-pressed="${SE.theme === th}" style="align-items:center;gap:6px;font-weight:700;font-size:13px"><span style="width:48px;height:48px;border-radius:50%;background:${g};display:block;${SE.theme === th ? 'box-shadow:0 0 0 3px var(--card),0 0 0 6px var(--cd)' : ''}"></span>${t('th_' + th)}</button>`).join('')}</div></div>
   <div class="set"><div class="grow"><b>${t('playful')}</b><div class="mut">${t('playfulHint')}</div></div>${playful() ? Nafi('cheer', 46, level(), true) : ''}<button class="sw${playful() ? ' on' : ''}" role="switch" aria-checked="${playful()}" aria-label="${t('playful')}" data-a="playful"><i></i></button></div></div>
  <div class="row" style="gap:6px"><h3>${t('setTracking')}</h3>${ib('tracking')}</div><div class="card" style="padding:4px 18px">
   ${sw('auto', SE.auto, t('autoDetect'), native ? (S.autoOn ? t('autoOnHint') : t('autoHint')) : t('webPerms'))}
   ${SE.auto ? sw('autosave', SE.autoSave, t('autoSave'), t('autoSaveHint')) : ''}
   ${SE.auto && native ? sw('autogps', !!SE.autoGps, t('autoGps'), SE.autoGps && S.gpsOk === false ? t('autoGpsNeed') : t('autoGpsHint')) : ''}
   ${sw('autopause', SE.autopause, t('autopause'), t('autopauseHint'))}
   ${sw('voiceupd', SE.voiceUpdates, t('voiceUpdates'), t('voiceUpdatesHint'))}
   ${sw('fusion', SE.fusion, t('fusion'), t('fusionHint'))}
   ${sw('saver', SE.saver, t('saver'), t('saverHint'))}
   ${native ? `<div class="set"><div class="grow"><b>${t('permSteps')}</b><div class="mut">${t('steps_' + S.stepsState)}</div></div>${S.stepsState !== 'on' ? `<button class="btn sm soft" data-a="perm-steps">${t('turnOn')}</button>` : ''}</div>` : ''}
   <div class="set"><div class="grow"><b>Health Connect</b><div class="mut">${D.settings.health ? t('hcOn') : t('hcOptional')}</div><button class="btn sm soft" data-a="hc-help" style="margin-top:6px">${t('hcHow')}</button></div>${D.settings.health ? `<span class="pill c-green">${ic('check', 16)}</span>` : `<button class="btn sm soft" data-a="hc">${t('connect')}</button>`}</div></div>
  <h3>${t('setReminders')}</h3><div class="card" style="padding:4px 18px">
   ${sw('notif', SE.notif, t('allNotif'), t('allNotifHint'))}
   ${sw('tree', !SE.ttOff, t('ttSetting'), t('ttSettingHint'))}
   ${Cloud.enabled ? sw('rr', SE.readReceipts !== false, t('readReceipts'), t('readReceiptsHint')) : ''}
   ${SE.notif ? `${sw('autonotify', SE.autoNotify, t('autoNotify'), t('autoNotifyHint'))}` : ''}
   ${SE.notif ? sw('remind', SE.remind, t('remind'), t('remindHint')) : ''}
   ${SE.notif && SE.remind ? `<div class="set"><b class="grow">${t('remindAt')}</b><select class="txt" data-a="remind-at" style="width:auto;min-height:44px">${['07:30', '12:30', '17:00', '18:00', '19:30', '21:00'].map((x) => `<option ${SE.remindAt === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>` : ''}
   ${SE.notif ? `<div class="tint col" id="hlCard" style="gap:6px;margin:8px 0"><b>${ic('heart', 18)} ${t('hlTitle')}</b><div class="mut" style="font-size:13px">${t('hlHint')}</div>
     <div class="set"><b class="grow">${t('hlAwake')}</b><select class="txt" data-a="hl-wake" aria-label="${t('hlWake')}" style="width:auto;min-height:44px">${[6, 7, 8, 9, 10].map((h) => `<option value="${h}" ${SE.wakeH === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select>–<select class="txt" data-a="hl-sleep" aria-label="${t('hlSleep')}" style="width:auto;min-height:44px">${[20, 21, 22, 23].map((h) => `<option value="${h}" ${SE.sleepH === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></div>
     ${sw('move-on', SE.moveOn, t('hlMove'), t('hlMoveHint'))}
     ${SE.moveOn ? `<div class="set"><b class="grow">${t('hlMoveAfter')}</b><select class="txt" data-a="hl-move" style="width:auto;min-height:44px">${[45, 60, 90, 120].map((m) => `<option value="${m}" ${SE.moveMins === m ? 'selected' : ''}>${tf('hlMin', { n: num(m) })}</option>`).join('')}</select></div>` : ''}
     ${sw('water', SE.water, t('water'), t('hlWaterHint'))}
     ${SE.water ? `<div class="set"><b class="grow">${t('hlWaterEvery')}</b><select class="txt" data-a="hl-water" style="width:auto;min-height:44px">${[2, 3, 4].map((h) => `<option value="${h}" ${SE.waterEvery === h ? 'selected' : ''}>${tf('hlHours', { n: num(h) })}</option>`).join('')}</select></div>` : ''}</div>` : ''}
   <p class="mut" style="padding:8px 0">${t('notifNote')}</p>${notifOffCard()}${Cloud.enabled ? `<button class="btn soft" data-a="push-check" ${S.pushDiag === 'busy' ? 'disabled' : ''}>${ic('bell', 18)}${t('pushCheck')}</button>${vPushDiag()}` : ''}</div>
  <div class="row" style="gap:6px"><h3>${t('setPrivacy')}</h3>${ib('privacy')}</div><div class="card" style="padding:4px 18px">
   ${sw('showlb', showLb(), t('showLb'), isYoung() ? t('showLbYoung') : '')}
   ${Cloud.enabled ? sw('searchable', SE.searchable !== false, t('searchable'), t('searchableHint')) : ''}
   ${Cloud.enabled ? sw('vis-photo', profVis().photo === 'friends', t('visPhoto'), t('visPhotoHint')) + sw('vis-stats', profVis().stats === 'friends', t('visStats'), t('visStatsHint')) : ''}
   ${Cloud.enabled && !isYoung() ? `<div class="set" style="flex-direction:column;align-items:stretch;gap:6px"><div><b>${t('phoneT')}</b><div class="mut">${t('phoneHint')}</div></div>
     <div class="row"><input id="phoneIn" class="txt grow" type="tel" dir="ltr" maxlength="24" value="${esc(D.profile.phone || '')}" placeholder="+39 333 123 4567" aria-label="${t('phoneT')}"><button class="btn sm" data-a="phone-save">${t('save')}</button></div></div>
     ${D.profile.phone ? sw('vis-phone', (SE.vis || {}).phone === 'friends', t('visPhone'), '') : ''}` : ''}
   ${sw('ghost', SE.ghost || isYoung(), t('ghost'), isYoung() ? t('ghostYoung') : t('ghostHint'))}
   ${SE.ghost || isYoung() ? `<div class="set"><b class="grow">${t('hideDist')}</b><select class="txt" data-a="hide-m" style="width:auto;min-height:44px" aria-label="${t('hideDist')}">${[200, 400, 800].filter((m) => !isYoung() || m >= 400).map((m) => `<option value="${m}" ${hideM() === m ? 'selected' : ''}>${num(m)} m</option>`).join('')}</select></div>` : ''}
   <div class="col" style="padding:12px 0;gap:8px"><b>${t('zonesTitle')}</b><div class="mut">${t('zonesHint')}</div>
    ${zones().map((z, i) => `<div class="row"><span class="icon" style="width:36px;height:36px">${ic('pin', 16)}</span><b class="grow">${tf('zoneN', { n: num(i + 1) })} · ${num(z.r || ZONE_R)} m</b><button class="icon" data-a="zone-rm" data-v="${i}" aria-label="${t('remove')}" style="width:40px;height:40px;background:var(--pink-t);color:var(--pink-d)">${ic('trash', 16)}</button></div>`).join('')}
    ${native ? `<button class="btn sm soft" data-a="zone-here">${ic('pin', 16)}${t('zoneHere')}</button>` : ''}</div></div>`;
}
function vImpact() {
  const E = earth(), co2 = sum(D.acts, (a) => a.co2), treeDays = co2 / (21 / 365), km = sum(D.acts, (a) => a.km), i = S.slide || 0, last = 3;
  const tierRow = ([id, v]) => `<div class="tier"><div class="icon" style="background:rgba(255,255,255,.22);color:#fff">${ic(D.points >= v ? 'check' : 'trophy', 20)}</div><div class="grow col" style="gap:6px"><div class="row between"><b>${t('tier_' + id)}</b><span style="font-weight:800">${num(Math.min(D.points, v))}/${num(v)}</span></div><div class="bar"><i style="width:${Math.min(100, D.points / v * 100)}%"></i></div></div></div>`;
  const slides = [
    ['var(--b1)', `<div style="align-self:center" class="glass"><img src="logo.png" alt="" width="110" height="110" style="border-radius:28px;display:block"></div><h1>${t('imp1T')}</h1><div class="bignum">${num(co2, 1)} <span style="font-size:24px">kg CO₂</span></div><p>${co2 > 0 ? tf('imp1Trees', { n: num(Math.max(1, Math.round(treeDays))) }) : t('imp1Start')}</p>`],
    ['var(--b4)', `<div style="align-self:center">${Nafi('calm', 150, level(), true)}</div><h1>${t('imp2T')}</h1><p>${t('imp2P')}</p><div class="g2"><div class="glass"><div class="bignum" style="font-size:40px">${num(km, 1)}</div><div>${t('km')}</div></div><div class="glass"><div class="bignum" style="font-size:40px">${num(E.days)}</div><div>${t('activeDaysWeek')}</div></div></div>`],
    ['var(--b3)', `<div style="align-self:center">${Nafi('cheer', 150, level(), true)}</div><h1>${t('imp3T')}</h1><p>${t('imp3P')}</p><button class="btn" data-a="invite" style="background:var(--card);color:var(--pink-d)">${ic('share', 18)}${t('inviteTitle')}</button>`],
    ['var(--b2)', `<h1>${t('imp4T')}</h1><p>${t('imp4P')}</p>${TIERS.map(tierRow).join('')}<p style="font-size:13px;opacity:.85">${t('imp4Note')}</p>`]
  ];
  return `<div class="scr" style="padding:0;gap:0;background:${slides[i][0]};transition:background .4s">
   <div class="row between" style="padding:16px 18px 0;color:#fff"><div class="dots">${slides.map((_, j) => `<i class="${j === i ? 'on' : ''}" style="${j === i ? 'background:#fff' : 'background:rgba(255,255,255,.4)'}"></i>`).join('')}</div><button class="wpill" data-a="impact-close" style="border:0">${t(S.impactFirst ? 'skip' : 'close')}</button></div>
   <div class="slides" id="slides"><section class="slide" aria-live="polite">${slides[i][1]}</section></div>
   <div style="padding:12px 22px 22px"><button class="btn" data-a="impact-next" style="width:100%;background:#fff;color:#111827">${i < last ? t('next') : S.impactFirst ? t('go') : t('done')}</button></div></div>`;
}
function vDetail() { const a = D.acts.find((x) => x.id === S.detail); if (!a) return ''; const K = KINDS[a.kind] || KINDS.walk;
  return `<div class="ov" style="background:var(--bg)"><div class="scr" style="background:transparent">
  <div class="row between"><button class="icon" data-a="detail-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><span class="pill c-${K.c}">${ic(K.ic, 16)}${t(a.kind)}</span><span style="width:48px"></span></div>
  <h2>${new Date(a.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
  ${a.pts && a.pts.length > 1 ? '<div class="map" id="dMap" style="height:300px"></div>' : `<div class="card row c-${K.c}">${Nafi('calm', 72, level())}<div class="mut grow">${t(a.est ? 'estNote' : 'noRouteImg')}</div></div>`}
  <div class="card g2"><button class="st" data-a="why" data-v="km"><b class="big">${approx(a)}${num(a.km, 2)}</b><span class="mut">${t('distanceKm')}</span></button><button class="st" data-a="why" data-v="time"><b class="big">${clock(a.secs)}</b><span class="mut">${t('time')}</span></button>
   <button class="st" data-a="why" data-v="co2"><b class="big">${num(a.co2, 2)}</b><span class="mut">${t('co2Saved')}</span></button><button class="st" data-a="why" data-v="pace"><b class="big">${isRide(a.kind) ? num(a.km / Math.max(1, a.secs) * 3600, 1) : paceTxt(a.secs, a.km * 1000)}</b><span class="mut">${isRide(a.kind) ? t('avgSpeed') : t('avgPace')}</span></button>
   ${a.steps ? `<button class="st" data-a="why" data-v="steps"><b class="big">${num(a.steps)}</b><span class="mut">${t('shareSteps')}</span></button>` : ''}${a.gain ? `<button class="st" data-a="why" data-v="gain"><b class="big">${num(a.gain)} m</b><span class="mut">${t('elevation')}</span></button>` : ''}</div>
  <div class="row"><button class="btn grow" data-a="detail-share">${ic('share', 18)}${t('share')}</button>${S.confirmDelAct ? `<button class="btn grow c-pink" data-a="detail-del">${t('deleteSure')}</button>` : `<button class="btn line grow c-pink" data-a="detail-del">${t('deleteAct')}</button>`}</div></div></div>`; }

function vNav() {
  const b = (k, n, c) => `<button data-a="nav" data-v="${k}" class="c-${c}${S.screen === k ? ' on' : ''}">${ic(n, 24)}${t('nav_' + k)}</button>`;
  const rec = S.trk && S.trk.state !== 'idle';
  return `<nav>${b('home', 'home', 'green')}${b('insights', 'chart', 'purple')}<button class="go${rec ? ' rec' : ''}" data-a="${rec ? 'trk-open' : 'start'}" data-v="walk" aria-label="${t(rec ? 'trkBack' : 'startActivity')}">${ic(rec ? 'pulse' : 'play', 28)}</button>${b('together', 'users', 'pink')}${b('me', 'settings', 'sky')}</nav>`;
}
function vBreathe() { const ph = Math.floor(S.bt / 4) % 2;
  return `<div class="ov" style="background:var(--b4);color:#fff;align-items:center;justify-content:center;gap:30px;padding:30px">
  <div class="row" style="gap:8px"><b style="font-size:18px">${t('breatheTitle')}</b>${ib('breathe')}</div><div style="width:250px;height:250px;display:flex;align-items:center;justify-content:center"><div class="orb" id="orb" style="transform:scale(${ph ? 0.62 : 1})">${Nafi('calm', 120, level())}</div></div>
  <div style="font-size:30px;font-weight:900" id="bl">${ph ? t('breatheOut') : t('breatheIn')}</div><div id="bs" style="opacity:.85">${num(60 - S.bt)} ${t('secLeft')}</div>
  <button class="btn line" data-a="breathe-close" style="color:#fff;border-color:rgba(255,255,255,.6)">${t('close')}</button></div>`; }
function vReport() { const R = S.report;
  return `<div class="ov s-sun c-sun"><div class="scr" style="background:transparent">
  <div class="row between"><div class="row" style="gap:8px"><h2>${t('reportTitle')}</h2>${ib('report')}</div><button class="icon" data-a="report-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button></div>
  <p style="margin:0">${t('reportIntro')}</p>
  <button data-a="photo" class="photo" style="${R.photo ? `background:url(${R.thumb}) center/cover` : 'background:var(--sun-t)'}">${R.photo ? '' : `<span class="col" style="align-items:center;color:#9A3412;font-weight:800">${ic('camera', 40)}${t('addPhoto')}</span>`}</button>
  <h3>${t('whatsWrong')}</h3><div class="row wrap" style="gap:8px">${['equipment', 'path', 'litter', 'crossing', 'light', 'other'].map((c) => `<button class="chip${R.cat === c ? ' on' : ''}" data-a="report-cat" data-v="${c}">${t('cat_' + c)}</button>`).join('')}</div>
  <label for="rNote"><h3>${t('noteOpt')}</h3></label><textarea id="rNote" class="txt" rows="3" maxlength="400" placeholder="${t('notePh')}">${esc(R.note)}</textarea>
  <div class="tint row"><div class="icon" style="background:var(--card)">${ic('pin')}</div><div class="mut" style="color:var(--ink);font-weight:700">${R.locState === 'ok' ? tf('locOk', { m: num(R.loc.acc) }) : R.locState === 'wait' ? t('locWait') : t('locNone')}</div></div>
  <button class="btn" data-a="report-send" ${R.cat ? '' : 'disabled'}>${t('sendReport')}</button><p class="mut" style="margin:0;text-align:center">${t('reportPrivacy')}</p></div></div>`; }
function vCheer() { return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-pink" style="border-radius:32px 32px 0 0;padding:24px">
  <h3>${tf('cheerTo', { n: esc(S.cheerFor.name) })}</h3>${[1, 2, 3, 4].map((k) => `<button class="chip" data-a="cheer-send" data-v="${k}" style="text-align:start">${t('cheer' + k)}</button>`).join('')}<button class="btn line" data-a="cheer-close">${t('close')}</button></div></div>`; }
function vInfo() { const k = S.info; return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end" data-a="info-close"><div class="card col c-green" data-a="noop" style="border-radius:32px 32px 0 0;padding:24px 22px 26px;gap:12px">
  <div class="row" style="gap:12px">${Nafi('calm', 64, level())}<h3 class="grow">${t(INFO_T[k])}</h3></div>
  <p style="margin:0;font-size:16px;line-height:1.7">${t('info_' + k)}</p><a class="mut" style="font-weight:700;text-decoration:none;display:flex;align-items:center;justify-content:center;min-height:44px" href="${WEB()}">🌿 ${t('moreOnWeb')}</a><button class="btn soft" data-a="info-close">${t('ok')}</button></div></div>`; }
function vHcHelp() { return `<div class="ov" style="background:rgba(17,24,39,.5);justify-content:flex-end"><div class="card col c-sky" style="border-radius:32px 32px 0 0;padding:24px;max-height:88%;overflow-y:auto">
  <h3>${ic('heart', 20)} ${t('hcHelpTitle')}</h3><p style="margin:0">${t('hcHelpPhone')}</p>
  <div class="tint col" style="gap:6px"><b>${t('hcHelpWatchT')}</b><div>${t('hcHelpWatch')}</div></div>
  ${S.hcAvail ? `<button class="btn" data-a="hc">${t('connect')}</button>` : `<p class="mut" style="margin:0">${t('hcHelpMissing')}</p><button class="btn soft" data-a="hc-get">${t('hcGet')}</button>`}
  <button class="btn line" data-a="hc-close">${t('close')}</button></div></div>`; }
function vShare() { const s = S.share, a = findAct(s.id); if (!a) return '';
  const chip = (act, v, on, label, dis) => `<button class="chip${on ? ' on' : ''}" data-a="${act}" data-v="${v}" aria-pressed="${!!on}"${dis ? ' disabled aria-disabled="true"' : ''} style="min-height:44px;flex:none">${label}</button>`;
  const stl = { km: t('distanceKm'), time: t('time'), pace: isRide(a.kind) ? t('avgSpeed') : t('avgPace'), gain: t('elevation'), co2: t('co2Saved'), pts: t('greenPoints'), steps: t('shareSteps') };
  const sw = (act, on, label, hint) => `<div class="set"><div class="grow"><b>${label}</b>${hint ? `<div class="mut">${hint}</div>` : ''}</div><button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" data-a="${act}"><i></i></button></div>`;
  const start = a.list ? null : (a.pts || [])[0], inZone = start && zones().some((z) => hav(z, { la: start[0], lo: start[1] }) < (z.r || ZONE_R)), mapOff = isYoung() || !native, clear = s.tpl === 'sticker' || s.tpl === 'route';
  const TI = { map: 'map', photo: 'photo', color: 'palette', sticker: 'sticker', route: 'route' };
  const dest = (v, icon, label) => `<button class="dest" data-a="sh-to" data-v="${v}" ${s.url ? '' : 'disabled'}><span>${ic(icon, 24)}</span>${label}</button>`;
  return `<div class="ov" style="background:var(--bg)"><div class="scr c-green" style="background:transparent">
  <div class="row between"><button class="icon" data-a="sh-close" aria-label="${t('close')}" style="background:var(--card)">${ic('x', 20)}</button><div class="row" style="gap:6px"><h2 style="font-size:20px">${t('shareTitle')}</h2>${ib('share')}</div><span style="width:44px"></span></div>
  <div class="shprev${s.fmt === 'story' && !clear ? ' tall' : ''}${clear ? ' clear' : ''}"><img id="shImg" alt="${t('shareTitle')}" src="${s.url || 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" style="opacity:${s.url ? 1 : 0.3}"></div>
  <div class="mut" id="shNote" style="font-weight:700;text-align:center;min-height:20px">${s.note ? t(s.note) : clear ? t('shClearHint') : ''}</div>
  <div class="tpls" role="group" aria-label="${t('shareStyle')}">${SHARE_TPL.map((k) => `<button class="tpl${s.tpl === k ? ' on' : ''}" data-a="sh-tpl" data-v="${k}" aria-pressed="${s.tpl === k}"${k === 'map' && mapOff ? ' disabled aria-disabled="true"' : ''}>${ic(TI[k], 24)}<span>${t('tp_' + k)}</span></button>`).join('')}</div>
  ${isYoung() ? `<div class="mut">${t('mapYoung')}</div>` : !native ? `<div class="mut">${t('mapAppOnly')}</div>` : ''}
  ${s.tpl === 'photo' ? `<button class="btn sm soft" data-a="sh-photo">${ic('photo', 18)}${t('shPhotoChange')}</button>` : ''}
  ${s.tpl === 'map' ? `<b>${t('shMapLook')}</b><div class="hrow">${Object.keys(MAP_ST).map((k) => chip('sh-map', k, s.map === k, t('ms_' + k))).join('')}</div>` : ''}
  ${clear ? '' : `<b>${t('shShape')}</b><div class="hrow">${['post', 'story'].map((k) => chip('sh-fmt', k, s.fmt === k, t('fm_' + k))).join('')}</div>`}
  <b>${t('shLine')}</b><div class="hrow">${Object.keys(SHARE_COL).map((k) => `<button class="swt${s.col === k ? ' on' : ''}" data-a="sh-col" data-v="${k}" aria-pressed="${s.col === k}" aria-label="${t('cl_' + k)}"><i style="background:${SHARE_COL[k] || 'linear-gradient(90deg,#22C55E,#FACC15,#F43F5E)'}"></i></button>`).join('')}</div>
  ${s.tpl === 'route' ? '' : `<b>${t('shareShow')}</b><div class="row wrap" style="gap:8px">${SHARE_ST.filter((k) => (k !== 'steps' || a.steps) && (k !== 'gain' || a.gain)).map((k) => chip('sh-st', k, s.st[k], stl[k])).join('')}</div>
  <div class="card" style="padding:4px 18px">${sw('sh-gift', s.gift, t('shGift'), t('shGiftHint'))}${clear || a.list ? '' : sw('sh-commute', s.commute, t('shareCommuteSw'), t('shareCommuteHint'))}</div>`}
  <div class="tint c-green col" style="gap:8px"><div class="row" style="gap:8px">${ic('shield', 20)}<b class="grow">${tf('sharePrivacy', { m: num(hideM()) })}${zones().length ? ' ' + tf('shareZones', { n: num(zones().length) }) : ''}</b></div>
   ${start && !inZone ? `<button class="btn sm soft" data-a="sh-zone">${ic('pin', 16)}${t('zoneAddStart')}</button>` : ''}</div>
  ${Cloud.enabled ? `<button class="btn soft" data-a="post-new" data-v="${esc(a.id)}">${ic('users', 18)}${t('postBtnDetail')}</button>` : ''}
  <div class="dests" id="shGo">${native ? dest('ig', 'instagram', 'Instagram') + dest('wa', 'whatsapp', 'WhatsApp') : ''}${dest('save', 'download', t('shSave'))}${dest('copy', 'copy', t('shCopy'))}${dest('more', 'share', t('shMore'))}</div></div></div>`; }

// ---------- actions ----------
const A = {
  'ob-next': () => { obStore(); if (S.ob < OB.length - 1) { S.ob++; render(); } else obFinish(); },
  'ob-back': () => { obStore(); S.ob = Math.max(0, S.ob - 1); render(); },
  'ob-skip': () => { obStore(); if (S.ob === 0) obFinish(); else if (S.ob < OB.length - 1) { S.ob++; render(); } },
  'ob-set': (el) => { D.profile[el.dataset.f] = el.dataset.n ? +el.dataset.v : el.dataset.v; if (el.dataset.f === 'offer' || el.dataset.f === 'want') D.profile[el.dataset.f] = el.dataset.v === 'y' || el.dataset.v === 'true'; save(); render(); },
  lang: (el) => { D.lang = el.dataset.v; save(); render(true); scheduleReminders(false); },
  'perm-loc': async () => { if (!Geo) return; try { const p = await Geo.requestPermissions({ permissions: ['location'] }); S.permLoc = p.location === 'granted'; } catch (e) {} render(); },
  'perm-steps': async () => { const ok = await startSteps(); if (!ok && native) toast(t('steps_' + S.stepsState)); render(true); },
  'perm-notif': async () => { D.settings.remind = true; save(); S.permNotif = await scheduleReminders(true); render(); },
  nav: (el) => go(el.dataset.v),
  start: (el) => openTrack(el.dataset.v),
  'trk-kind': (el) => { if (S.trk && !S.trk.start) { S.trk.kind = el.dataset.v; render(); } },
  'trk-go': () => { trkStart(); if (S.screen !== 'track') render(true); }, 'trk-fin': () => trkFinish(), 'trk-close': () => trkClose(), 'trk-open': () => go('track'),
  'share-act': () => openSa(S.sum.a.id),
  'sh-close': () => { S.share = null; shareSeq++; render(true); },
  'sh-tpl': (el) => { const s = S.share, v = el.dataset.v; if (v === 'map' && (isYoung() || !native)) return; if (v === 'photo' && !s.photo) return pickPhoto('share'); s.tpl = v; shRedo(); },
  'map-look': () => { const k = Object.keys(MAP_ST), n = k[(k.indexOf(D.settings.mapLook || 'std') + 1) % k.length]; D.settings.mapLook = n; save(); toast(t('ms_' + n)); render(true); },
  'sh-photo': () => pickPhoto('share'),
  'sh-map': (el) => { S.share.map = el.dataset.v; shRedo(); },
  'sh-fmt': (el) => { S.share.fmt = el.dataset.v; shRedo(); },
  'sh-col': (el) => { S.share.col = el.dataset.v; shRedo(); },
  'sh-gift': () => { S.share.gift = !S.share.gift; shRedo(); },
  'sh-st': (el) => { const s = S.share; s.st[el.dataset.v] = !s.st[el.dataset.v]; shRedo(); },
  'sh-commute': () => { const s = S.share; s.commute = !s.commute; const a = D.acts.find((q) => q.id === s.id); if (a) { a.commute = s.commute; save(); } shRedo(); },
  'sh-zone': () => { const a = findAct(S.share.id); if (!a || !a.pts || !a.pts.length) return; zones().push({ la: a.pts[0][0], lo: a.pts[0][1], r: ZONE_R }); save(); toast(t('zoneAdded')); render(true); paintShare(); },
  'sh-to': (el) => sendShare(el.dataset.v),
  score: () => { S.scoreOpen = !S.scoreOpen; render(true); },
  breathe: () => { S.breathe = true; S.bt = 0; render(true); },
  'breathe-close': () => { S.breathe = false; render(true); },
  report: () => openReport(), 'report-close': () => { S.report = null; render(true); },
  photo: () => { const n = document.getElementById('rNote'); if (n && S.report) S.report.note = n.value; photoIn.click(); },
  'report-cat': (el) => { const n = document.getElementById('rNote'); if (n) S.report.note = n.value; S.report.cat = el.dataset.v; render(true); },
  'report-send': () => sendReport(),
  ins: (el) => { S.insTab = el.dataset.v; render(); if (S.insTab === 'ranks' && Cloud.enabled) loadBoard(); },
  range: (el) => { S.range = el.dataset.v; render(true); if (Cloud.enabled) loadBoard(); },
  'rank-kind': (el) => { S.rankKind = el.dataset.v; render(true); if (Cloud.enabled) loadBoard(); },
  'hist-kind': (el) => { S.histKind = el.dataset.v; render(true); },
  'hist-more': () => { S.histDays += 60; render(true); },
  'day-open': (el) => { S.day = el.dataset.v; render(true); },
  'day-close': () => { S.day = null; render(true); },
  'cal-m': (el) => { S.calM = Math.min(0, (S.calM || 0) + (+el.dataset.v)); render(true); },
  consent: async () => { D.settings.shareGuardian = true; save(); try { await cloudSync(); } catch (e) {} render(true); },
  'share-code': () => shareText(tf('codeShare', { code: D.cloud.code, link: joinLink('s') })),
  info: (el) => { S.info = el.dataset.v; render(true); }, 'info-close': () => { S.info = null; render(true); }, noop: () => {},
  'id-edit': () => { S.idEdit = !S.idEdit; S.idMsg = ''; render(true); },
  'id-save': async () => { const v = (document.getElementById('idInput') || {}).value || ''; try { await Cloud.setHandle(v); S.idEdit = false; toast(t('idSaved')); }
    catch (e) { const m = String(e.message); S.idMsg = m.includes('taken') ? t('idTaken') : m.includes('format') ? t('idRules') : t('cloudErr'); } render(true); },
  'id-share': () => shareText(tf('idShareText', { id: '@' + (D.cloud.handle || ''), url: DOWNLOAD_URL })),
  'ppl-search': async () => { S.pplQ = ((document.getElementById('pplQ') || {}).value || '').trim(); if (S.pplQ.length < 2) { S.found = null; render(true); return; }
    S.pplBusy = true; render(true);
    try { S.found = await Cloud.search(S.pplQ); } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } S.pplBusy = false; render(true); const q = document.getElementById('pplQ'); if (q) q.value = S.pplQ; },
  'cloud-new': async () => { Cloud.startOver(); S.friends = S.reqs = S.feedList = S.groups = S.chs = null; await cloudSync(); loadPeople(); checkServer(); setupPush(true); toast(t('done')); },
  'ppl-open': (el) => { openPerson(el.dataset.v, el.dataset.n); },
  'av-zoom': (el) => { S.avZoom = { i: +(el.dataset.v || 0) }; render(true); const b = document.getElementById('avCar'); if (b) { const x = b.children[S.avZoom.i]; if (x) x.scrollIntoView({ inline: 'start', block: 'nearest' }); } },
  'av-zoom-close': () => { S.avZoom = null; render(true); },
  'p-day': (el) => { S.pDay = S.pDay === el.dataset.v ? null : el.dataset.v; render(true); },
  'prof-more': () => { S.personMore = !S.personMore; render(true); },
  'p-tab': (el) => { S.pTab = el.dataset.v; render(true); },
  'bell': () => openBell(),
  'bell-close': () => closeBell(),
  'push-check': () => pushCheck(),
  'open-notif-settings': () => openSettings('notifications'),
  'open-app-settings': () => openSettings('app'),
  'push-copy': async () => { try { await navigator.clipboard.writeText(JSON.stringify(S.pushDiag, null, 1)); toast(t('copied')); } catch (e) { toast(t('cloudErr')); } },
  'notif-go': (el) => { const n = (S.notifs || [])[+el.dataset.v]; if (n) notifGo(n); },
  'dm-open': (el) => openDm(el.dataset.v, el.dataset.n),
  'dm-close': () => closeDm(),
  'nudge-care': async (el) => { const id = el.dataset.v, w = el.dataset.w; try { await Cloud.nudgeCare(id, w); S.nudged2 = id + w; toast(t('nudgeSent')); haptic('success'); } catch (e) { toast(t(String(e.message).includes('too_many') ? 'nudgeWait' : 'cloudErr')); } render(true); },
  'nudge': async (el) => { const id = el.dataset.v; try { await Cloud.nudge(id); S.nudged = id; toast(t('nudgeSent')); haptic('success'); }
    catch (e) { toast(t(String(e.message).includes('too_many') ? 'nudgeWait' : String(e.message).includes('not_guardian') ? 'cloudErr' : e.network ? 'netErr' : 'cloudErr')); } render(true); },
  'chx-with': async (el) => { const id = el.dataset.v; S.person = null; S.chNew = { type: 'together', grp: '', inv: [id] }; render(true); if (!Array.isArray(S.friends)) await loadPeople(); render(true); },
  'vis-photo': () => { D.settings.vis = Object.assign({}, D.settings.vis, { photo: profVis().photo === 'friends' ? 'nobody' : 'friends' }); save(); render(true); cloudSync(); },
  'vis-stats': () => { D.settings.vis = Object.assign({}, D.settings.vis, { stats: profVis().stats === 'friends' ? 'nobody' : 'friends' }); save(); render(true); cloudSync(); },
  'vis-phone': () => { const on = (D.settings.vis || {}).phone === 'friends'; D.settings.vis = Object.assign({}, D.settings.vis, { phone: on ? 'nobody' : 'friends' }); save(); render(true); cloudSync(); },
  'phone-save': () => { const v = ((document.getElementById('phoneIn') || {}).value || '').trim();
    if (v && !/^\+?[0-9 ()-]{6,24}$/.test(v)) { toast(t('phoneBad')); return; } D.profile.phone = v; save(); toast(t('phoneSaved')); render(true); cloudSync(); },
  'ppl-close': () => { S.person = null; S.prof = null; S.profPosts = null; S.profActs = null; S.avZoom = false; render(true); },
  'ppl-req-friend': (el) => peopleReq(el.dataset.v, 'friend'),
  'ppl-req-guardme': (el) => peopleReq(el.dataset.v, 'guard_me'),
  'ppl-req-guardyou': (el) => peopleReq(el.dataset.v, 'guard_you'),
  'req-yes': async (el) => { try { await Cloud.answer(el.dataset.v, true); toast(t('reqAccepted')); haptic('success'); } catch (e) { toast(t(String(e.message).includes('circle_full') ? 'circleFull' : 'cloudErr')); } S.person = null; refreshPeople(); },
  'req-no': async (el) => { try { await Cloud.answer(el.dataset.v, false); } catch (e) {} refreshPeople(); },
  'req-cancel': async (el) => { try { await Cloud.cancelReq(el.dataset.v); } catch (e) {} refreshPeople(); },
  'ppl-unfriend-ask': (el) => { S.unfriendAsk = el.dataset.v; render(true); },
  'ppl-unfriend': async (el) => { try { await Cloud.unfriend(el.dataset.v); } catch (e) { toast(t('cloudErr')); } S.person = null; refreshPeople(); },
  'ppl-block-ask': (el) => { S.blockAsk = el.dataset.v; render(true); },
  'ppl-block': async (el) => { try { await Cloud.block(el.dataset.v); toast(t('blocked')); } catch (e) { toast(t('cloudErr')); } S.person = null; S.found = (S.found || []).filter((x) => x.user_id !== el.dataset.v); refreshPeople(); },
  'tog-tab': (el) => { S.togTab = el.dataset.v; render(true); if (S.togTab === 'feed') loadFeed(); if (S.togTab === 'chats') { Chat.loadChats(); if (!Array.isArray(S.friends)) loadPeople(); } if (S.togTab === 'groups') loadGroups(); if (S.togTab === 'challenges') loadChallenges(); },
  'post-menu': (el) => { S.postMenu = S.postMenu === el.dataset.v ? null : el.dataset.v; render(true); },
  'post-del': async (el) => { const p = findPost(el.dataset.v), ph = p && p.photo; try { await Cloud.postDelete(el.dataset.v); if (ph) Cloud.postMediaDelete(ph).catch(() => {}); toast(t('postDeleted')); } catch (e) { toast(t('cloudErr')); } S.postMenu = null; S.post = null; if (Array.isArray(S.profPosts)) S.profPosts = S.profPosts.filter((x) => x.id !== el.dataset.v); render(true); loadFeed(); if (S.group) loadGroupTab(); },
  'post-vis': async (el) => { const v = el.dataset.w; try { await Cloud.postVisibility(el.dataset.v, v); eachPost(el.dataset.v, (x) => { x.visibility = v; }); toast(t('vis_' + v)); } catch (e) { toast(t('cloudErr')); } S.postMenu = null; render(true); },
  'post-report': (el) => { S.postMenu = null; S.rep = { target: 'post', id: el.dataset.v }; render(true); },
  'prof-report': (el) => { S.rep = { target: 'profile', id: el.dataset.v }; render(true); },
  'rep-x': () => { S.rep = null; render(true); },
  'rep-go': async (el) => { const r = S.rep; S.rep = null; render(true); try { await Cloud.reportContent(r.target, r.id, el.dataset.v); toast(t('reportThanks')); } catch (e) { toast(t('cloudErr')); } },
  'post-re': async (el) => { S.posting = { ro: el.dataset.v, grp: '', body: '', vis: 'friends', photos: [] }; render(true); await postingReady(); },
  'post-pick': (el) => { keepBody(); if (el.dataset.off) { toast(t('visNeedPage')); return; } S.posting.vis = el.dataset.v; S.posting.grp = ''; render(true); },
  'post-photo': () => { keepBody(); pickPhoto('post'); },
  'post-photo-x': (el) => { keepBody(); S.posting.photos.splice(+el.dataset.v, 1); render(true); },
  'my-page': () => openPerson(D.cloud.uid, D.profile.name),
  'page-edit': () => { const g = S.myPage || {}; S.pageEdit = { pub: !!g.public, bio: g.bio || '' }; render(true); },
  'page-edit-x': () => { S.pageEdit = null; render(true); },
  'page-pub': () => { const b = document.getElementById('pgBio'); if (b) S.pageEdit.bio = b.value; S.pageEdit.pub = !S.pageEdit.pub; render(true); },
  'page-photos': () => { S.pageEdit = null; S.person = null; go('me'); S.meSub = 'photos'; render(); },
  'page-save': async () => { const E = S.pageEdit, b = document.getElementById('pgBio'); if (b) E.bio = b.value; E.busy = true; render(true);
    try { await cloudSync(); await Cloud.pageSave(E.pub, E.bio); S.pageEdit = null; toast(t('pageSaved')); await openPerson(D.cloud.uid, D.profile.name); }
    catch (e) { E.busy = false; toast(t(String(e.message).includes('suspended') ? 'suspendedT' : String(e.message).includes('adults') ? 'pageNoAge' : 'cloudErr')); render(true); } },
  'page-share': () => shareText(tf('pageShareText', { id: '@' + (D.cloud.handle || ''), link: JOIN_URL + '?t=p&h=' + encodeURIComponent(D.cloud.handle || '') + '&l=' + D.lang })),
  'pg-follow': async (el) => { const g = S.page; if (!g) return; const on = !g.i_follow; g.i_follow = on; g.followers = Math.max(0, +g.followers + (on ? 1 : -1)); render(true); haptic('light');
    try { await Cloud.follow(el.dataset.v, on); loadFeed(); } catch (e) { g.i_follow = !on; g.followers = Math.max(0, +g.followers + (on ? -1 : 1)); toast(t('cloudErr')); render(true); } },
  'fl-open': async (el) => { const w = el.dataset.v; S.fList = { which: w, list: null }; render(true); let L = []; try { L = await Cloud.followList(w); } catch (e) { toast(t('cloudErr')); } if (S.fList && S.fList.which === w) { S.fList.list = L || []; render(true); } },
  'fl-x': () => { S.fList = null; render(true); },
  'fl-rm': async (el) => { try { await Cloud.followerRemove(el.dataset.v); S.fList.list = S.fList.list.filter((x) => x.user_id !== el.dataset.v); if (S.page) S.page.followers = Math.max(0, S.page.followers - 1); } catch (e) { toast(t('cloudErr')); } render(true); },
  'mod-note-x': () => { S.modNote = null; render(true); },
  'mod-keep': (el) => modDo(+el.dataset.v, 'keep', null),
  'mod-ask': (el) => { S.modAsk = { i: +el.dataset.v, act: el.dataset.w }; render(true); },
  'mod-no': () => { S.modAsk = null; render(true); },
  'mod-yes': () => { const w = ((document.getElementById('modWhy') || {}).value || '').trim(); if (!w) { toast(t('modWhy')); return; } modDo(S.modAsk.i, S.modAsk.act, w); },
  'post-cheer': async (el) => { const p = findPost(el.dataset.v); if (!p) return; const on = !p.cheered, set = (v) => eachPost(p.id, (x) => { if (!!x.cheered !== v) { x.cheered = v; x.cheers = Math.max(0, +x.cheers + (v ? 1 : -1)); } }); set(on); render(true); haptic('light');
    try { await Cloud.cheerPost(p.id); } catch (e) { set(!on); toast(t('cloudErr')); render(true); } },
  'post-open': (el) => openPost(el.dataset.v),
  'post-close': () => { S.post = null; S.onePost = null; S.comments = null; S.cmtTo = null; render(true); },
  'cmt-send': async () => { const i = document.getElementById('cmtIn'), v = (i && i.value || '').trim(), to = S.cmtTo; if (!v || !S.post) return; i.value = ''; S.cmtTo = null;
    if (Array.isArray(S.comments)) { S.comments = S.comments.concat({ id: 'tmp', author: D.cloud.uid, name: D.profile.name || t('you'), body: v, created_at: new Date().toISOString(), mine: true, parent: to && (to.p || to.id) }); render(true); }
    try { await Cloud.comment(S.post, v, to && to.id); S.comments = await Cloud.comments(S.post); eachPost(S.post, (p) => { p.comments = S.comments.length; p.last_comment = { name: D.profile.name || t('you'), body: v }; }); haptic('light'); }
    catch (e) { if (Array.isArray(S.comments)) S.comments = S.comments.filter((c) => c.id !== 'tmp'); toast(t(String(e.message).includes('too_many') ? 'tooManyTries' : 'cloudErr')); } render(true); },
  'cmt-emo': (el) => { const i = document.getElementById('cmtIn'); if (i) { i.value += el.dataset.v; i.focus(); } },
  'cmt-reply': (el) => { const c = (S.comments || []).find((x) => x.id === el.dataset.v); S.cmtTo = { id: el.dataset.v, n: el.dataset.n, p: c && c.parent }; render(true); const i = document.getElementById('cmtIn'); if (i) i.focus(); },
  'cmt-unreply': () => { S.cmtTo = null; render(true); },
  'cmt-like': async (el) => { const c = (S.comments || []).find((x) => x.id === el.dataset.v); if (!c) return; const fl = () => { c.liked = !c.liked; c.likes = Math.max(0, +c.likes + (c.liked ? 1 : -1)); render(true); }; fl(); haptic('light'); try { await Cloud.commentLike(c.id); } catch (e) { fl(); toast(t('cloudErr')); } },
  'post-likers': async (el) => { S.likers = { id: el.dataset.v, list: null }; render(true); let L = []; try { L = await Cloud.postLikers(el.dataset.v) || []; } catch (e) { toast(t('cloudErr')); } if (S.likers) { S.likers.list = L; render(true); loadFaces(L.map((x) => x.user_id)); } },
  'likers-x': () => { S.likers = null; render(true); },
  'post-edit': (el) => { S.postMenu = null; S.postEdit = el.dataset.v; render(true); const i = document.getElementById('peBody'); if (i) i.focus(); },
  'pe-x': () => { S.postEdit = null; render(true); },
  'pe-save': async (el) => { const id = el.dataset.v, v = ((document.getElementById('peBody') || {}).value || '').trim(); try { await Cloud.postEdit(id, v); eachPost(id, (p) => { p.body = v; p.edited_at = new Date().toISOString(); }); S.postEdit = null; } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } render(true); },
  'post-send-to': (el) => { const p = findPost(el.dataset.v), o = p && p.orig && !p.orig.gone ? p.orig : p; if (!o) return; const X = o.extra || {}; shareCard(X.n > 1 ? { t: 'sum', n: X.title || tf('cardActsN', { n: num(X.n) }), km: +o.km, c: +o.co2_kg || 0, m: X.n, d: Date.parse(o.created_at) } : { t: 'act', k: o.kind, km: +o.km, s: o.seconds || 0, c: +o.co2_kg || 0, d: Date.parse(o.created_at) }); },
  'more-posts': (el) => morePosts(el.dataset.v),
  'cmt-del': async (el) => { try { await Cloud.commentDelete(el.dataset.v); S.comments = await Cloud.comments(S.post); } catch (e) { toast(t('cloudErr')); } render(true); },
  'cmt-report': (el) => { S.rep = { target: 'comment', id: el.dataset.v }; render(true); },
  'post-new': async (el) => { const ph = S.share && S.share.tpl === 'photo' && !isYoung() ? S.share.photo : null; if (S.share) { S.share = null; shareSeq++; } S.posting = { id: el.dataset.v, grp: el.grp || S.group || '', body: '', vis: D.settings.postVis || 'friends', photos: ph ? [ph] : [] }; render(true); await postingReady(); },
  'posting-close': () => { S.posting = null; render(true); },
  'post-send': async () => { const P = S.posting, a = P.ro ? null : findAct(P.id); keepBody(); if (!a && !P.ro && !P.photos.length && !P.body.trim()) { toast(t('postEmpty')); return; } const sel = document.getElementById('postTo'); P.grp = (sel && sel.value) || ''; P.busy = true; render(true);
    try { const photos = []; for (const u of P.photos) photos.push(await Cloud.uploadPost(await (await fetch(u)).blob()));
      const base = { group_id: P.grp || null, visibility: P.grp ? 'friends' : P.vis, body: P.body.trim() };
      await Cloud.post(P.ro ? Object.assign(base, { reshare_of: P.ro }) : !a ? Object.assign(base, { photos }) : Object.assign(base, { photos, extra: { gain: a.gain || 0, steps: a.steps || 0, ...(a.list ? { n: a.n, title: a.title, from: a.from, to: a.to, items: Object.entries(a.by).map(([kind, km]) => ({ kind, km: +km.toFixed(2) })) } : {}), ...(a.part ? { part: true } : {}) }, kind: a.kind, km: +a.km.toFixed(3), seconds: Math.round(a.secs), co2_kg: +a.co2.toFixed(3), estimated: !!a.est, commute: !!a.commute, route: postRoute(a) }));
      if (!P.grp && !P.ro) { D.settings.postVis = P.vis; save(); }
      S.posting = null; S.detail = null; S.day = null; S.post = null; S.person = null; S.feedEnd = false; toast(t(P.ro ? 'resharedT' : 'posted')); haptic('success'); go('together'); S.togTab = P.grp ? 'groups' : 'feed'; if (P.grp) { S.group = P.grp; S.gTab = 'feed'; loadGroupTab(); } loadFeed(); }
    catch (e) { P.busy = false; const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('suspended') ? 'suspendedT' : m.includes('page_not_public') ? 'visNeedPage' : 'cloudErr')); render(true); } },
  'ginv-yes': async (el) => { try { await Cloud.groupAnswer(el.dataset.v, true); toast(t('reqAccepted')); } catch (e) { toast(t('cloudErr')); } loadGroups(); },
  'ginv-no': async (el) => { try { await Cloud.groupAnswer(el.dataset.v, false); } catch (e) {} loadGroups(); },
  'g-new': () => { S.gNew = !S.gNew; render(true); },
  'g-create': async () => { const name = ((document.getElementById('gName') || {}).value || '').trim(); if (name.length < 2) { toast(t('groupName')); return; }
    try { const id = await Cloud.groupCreate(name, (document.getElementById('gAbout') || {}).value || '', (document.getElementById('gVis') || {}).value || 'invite'); S.gNew = false; await loadGroups(); S.group = id; S.gTab = 'members'; loadGroupTab(); toast(t('groupMade')); }
    catch (e) { toast(t(String(e.message).includes('too_many') ? 'tooManyTries' : 'cloudErr')); } render(true); },
  'g-code-look': () => lookGroupCode((document.getElementById('gCode') || {}).value || ''),
  'g-link-share': () => { const c = S.gLink && S.gLink[S.group]; const g = (S.groups || []).find((x) => x.id === S.group); if (c) Chat.share(tf('gLinkShareText', { g: g ? g.name : '', url: groupLinkUrl(c) })); },
  'g-link-copy': async () => { const c = S.gLink && S.gLink[S.group]; try { await navigator.clipboard.writeText(groupLinkUrl(c)); toast(t('copied')); } catch (e) { toast(t('cloudErr')); } },
  'g-link-new': async () => { try { const c = await Cloud.groupLinkNew(S.group); S.gLink = Object.assign({}, S.gLink, { [S.group]: c }); toast(t('gLinkRenewed')); } catch (e) { toast(t('cloudErr')); } render(true); },
  'g-search': async () => { const q = ((document.getElementById('gQ') || {}).value || '').trim(); if (looksLikeCode(q)) return lookGroupCode(q); if (q.length < 2) return; try { S.gFound = await Cloud.groupSearch(q); } catch (e) { toast(t('cloudErr')); } render(true); },
  'g-join': async (el) => { try { await Cloud.groupJoin(el.dataset.v); toast(t('reqAccepted')); S.gFound = (S.gFound || []).map((g) => g.id === el.dataset.v ? Object.assign({}, g, { joined: true }) : g); } catch (e) { toast(t('cloudErr')); } loadGroups(); },
  'g-open': (el) => { const g = [].concat(S.gchats || [], S.groups || []).find((x) => x.id === el.dataset.v); Chat.open('g', el.dataset.v, g ? g.name : '', { sub: g ? tf('nMembers', { n: num(+g.members) }) : '' }); },
  'g-chat': () => { const g = (S.groups || []).find((x) => x.id === S.group); S.group = null; Chat.open('g', g.id, g.name, { sub: tf('nMembers', { n: num(+g.members) }) }); },
  'g-close': () => { S.group = null; chatPoll(false); render(true); loadGroups(); },
  'g-tab': (el) => { S.gTab = el.dataset.v; render(true); loadGroupTab(); },
  'chat-send': async () => { const i = document.getElementById('chatIn'), v = (i && i.value || '').trim(); if (!v || !S.group) return; i.value = '';
    try { await Cloud.send(S.group, v); } catch (e) { toast(t(String(e.message).includes('too_many') ? 'tooManyTries' : 'cloudErr')); } loadGroupTab(); },
  'msg-del': async (el) => { try { await Cloud.messageDelete(el.dataset.v); } catch (e) { toast(t('cloudErr')); } loadGroupTab(); },
  'msg-report': async (el) => { try { await Cloud.reportContent('message', el.dataset.v); toast(t('reportThanks')); } catch (e) { toast(t('cloudErr')); } },
  'g-invite': async (el) => { try { await Cloud.groupInvite(S.group, el.dataset.v); toast(t('invited')); } catch (e) { toast(t('cloudErr')); } },
  'g-kick': async (el) => { try { await Cloud.groupRemove(S.group, el.dataset.v); } catch (e) { toast(t('cloudErr')); } loadGroupTab(); },
  'g-admin': async (el) => { try { await Cloud.groupSetAdmin(S.group, el.dataset.v, el.dataset.k === '1'); } catch (e) { toast(t('cloudErr')); } loadGroupTab(); },
  'g-leave-ask': () => { S.gLeaveAsk = true; render(true); },
  'g-leave': async () => { try { await Cloud.groupLeave(S.group); toast(t('gLeft')); } catch (e) { toast(t('cloudErr')); } S.group = null; chatPoll(false); loadGroups(); },
  'chx-new': async (el) => { S.chNew = { type: 'together', grp: el.dataset.v || '', inv: [] }; S.group = null; chatPoll(false); render(true);
    if (!Array.isArray(S.friends)) await loadPeople(); if (!Array.isArray(S.groups)) await loadGroups(); render(true); },
  'chn-type': (el) => { const N = S.chNew; N.title = (document.getElementById('chTitle') || {}).value || ''; N.kind = (document.getElementById('chKind') || {}).value || ''; N.inv = [...document.querySelectorAll('.chF:checked')].map((x) => x.value); N.type = el.dataset.v; render(true); },
  'chn-close': () => { S.chNew = null; render(true); },
  'rem-open': (el) => { const c = findCh(el.dataset.v); if (c) openRemind(c, false); },
  'rem-t': (el) => { const m = +el.dataset.v, R = S.remFor; R.offs = R.offs.includes(m) ? R.offs.filter((x) => x !== m) : R.offs.concat(m); render(true); },
  'rem-close': () => { S.remFor = null; render(true); },
  'rem-save': async () => { const R = S.remFor; const r = await setReminders(R.c, R.offs); S.remFor = null;
    toast(t({ ok: 'remSaved', off: 'remOff', past: 'remPast', denied: 'notifDenied', web: 'remSaved', err: 'cloudErr' }[r])); render(true); },
  'cal-add': (el) => { const c = findCh(el.dataset.v) || (S.remFor && S.remFor.c); if (c) addToCalendar(c); },
  'chn-go': async () => { const N = S.chNew, v = (id) => (document.getElementById(id) || {}).value || '';
    const o = { type: N.type, title: v('chTitle').trim(), kind: v('chKind'), group_id: v('chGroup'), invitees: [...document.querySelectorAll('.chF:checked')].map((x) => x.value) };
    if (o.title.length < 2) { toast(t('chName')); return; }
    if (N.type === 'together') { const w = v('chWhen'); if (!w) { toast(t('chWhen')); return; } if (new Date(w).getTime() < Date.now() + 5 * 6e4) { toast(t('chPast')); return; } o.meet_at = new Date(w).toISOString(); o.meet_place = v('chPlace').trim(); o.ends_at = new Date(new Date(w).getTime() + 864e5).toISOString(); }
    else { o.goal_km = Math.max(1, Math.min(10000, +v('chGoal') || 0)); const e = v('chEnd'); if (!e || !o.goal_km) { toast(t('chGoal')); return; } if (new Date(e + 'T23:59:00').getTime() < Date.now()) { toast(t('chPast')); return; } o.ends_at = new Date(e + 'T23:59:00').toISOString(); }
    N.busy = true; render(true);
    try { const nid = await Cloud.challengeCreate(o); D.chJoinedOnce = true; save(); S.chNew = null; toast(t('chMade')); haptic('success'); confetti(); go('together'); S.togTab = 'challenges'; S.chs = null; await loadChallenges(); const c = findCh(nid); if (c && c.type === 'together') openRemind(c, true); }
    catch (e) { N.busy = false; const m = String(e.message); toast(t(m.includes('too_many') ? 'tooManyTries' : m.includes('challenges_check') ? 'chTooLong' : m.includes('past_date') ? 'chPast' : 'cloudErr')); render(true); } },
  'chx-yes': async (el) => { const id = el.dataset.v; try { await Cloud.challengeAnswer(id, true); D.chJoinedOnce = true; save(); toast(t('reqAccepted')); haptic('success'); } catch (e) { toast(t('cloudErr')); } await loadChallenges(); const c = findCh(id); if (c && c.my_status !== 'invited' && chWhen(c) > Date.now()) openRemind(c, true); },
  'chx-no': async (el) => { try { await Cloud.challengeAnswer(el.dataset.v, false); } catch (e) {} loadChallenges(); },
  'chx-del': async (el) => { const c = findCh(el.dataset.v); if (c) setReminders(c, []).catch(() => {}); try { await Cloud.challengeDelete(el.dataset.v); } catch (e) { toast(t('cloudErr')); } loadChallenges(); },
  'chx-open': async (el) => { S.chBoard = 'loading'; render(true); try { S.chBoard = await Cloud.challengeBoard(el.dataset.v); } catch (e) { S.chBoard = null; toast(t('cloudErr')); } render(true); },
  'chb-close': () => { S.chBoard = null; render(true); },
  'join-yes': () => acceptJoin(), 'join-no': () => { S.joinAsk = null; render(true); },
  'race-share': () => { const r = (S.week || []).slice().sort((a, b) => b.steps - a.steps), i = r.findIndex((x) => x.is_me); shareText(tf('raceShareText', { n: num(myWeekSteps()), p: num(i >= 0 ? i + 1 : 1) })); },
  redeem: async (el) => { const id = +el.dataset.v; try { const code = await Cloud.redeem(id); D.codes = D.codes || {}; D.codes[id] = code; save(); haptic('success'); confetti(); }
    catch (e) { toast(t(String(e.message).includes('not_enough_km') ? 'rewardNotYet' : String(e.message).includes('used_up') ? 'rewardGone' : 'netError')); } render(true); },
  invite: async () => { D.invitedOnce = true; save(); if (Cloud.enabled && !D.cloud.code) { try { await cloudSync(); } catch (e) {} } shareText(D.cloud.code ? tf('inviteFirst', { url: DOWNLOAD_URL, link: joinLink('g'), id: '@' + (D.cloud.handle || '') }) : tf('inviteText', { url: DOWNLOAD_URL })); },
  join: async () => { const c = (document.getElementById('joinCode') || {}).value || ''; if (c.trim().length < 4) return;
    try { const name = await Cloud.join(c.trim()); S.joinMsg = tf('joined', { n: name }); haptic('success'); S.circle = await Cloud.circle(); }
    catch (e) { const m = String(e.message); S.joinMsg = m.includes('own_code') ? t('ownCode') : m.includes('not_found') ? t('codeNotFound') : m.includes('too_many') ? t('tooManyTries') : m.includes('circle_full') ? t('circleFull') : t('cloudErr'); } render(true); },
  'live-rm': (el) => { S.rmLive = el.dataset.v; render(true); },
  'live-rm-no': () => { S.rmLive = null; render(true); },
  'live-rm-yes': async (el) => { const id = el.dataset.v; S.rmLive = null; S.person = null; S.friends = (Array.isArray(S.friends) ? S.friends : []).map((x) => x.user_id === id ? Object.assign({}, x, { guards_me: false, i_guard: false }) : x); try { await Cloud.leave(id); S.circle = (S.circle || []).filter((x) => x.user_id !== id); S.week = (S.week || []).filter((x) => x.user_id !== id); toast(t('followerRemoved')); } catch (e) { toast(t('cloudErr')); } render(true); },
  'new-code': async () => { try { await Cloud.newCode(); toast(t('codeRotated')); haptic('success'); } catch (e) { toast(t('cloudErr')); } render(true); },
  'cheer-open': (el) => { S.cheerFor = { id: el.dataset.v, name: el.dataset.n }; render(true); },
  'cheer-close': () => { S.cheerFor = null; render(true); },
  'cheer-send': async (el) => { const f = S.cheerFor; S.cheerFor = null; try { await Cloud.cheer(f.id, +el.dataset.v); cheered(); toast(tf('cheerSent', { n: f.name })); haptic('success'); } catch (e) { toast(t(String(e.message).includes('cheer_limit') ? 'cheerLimit' : 'cloudErr')); } render(true); },
  'edit-ob': () => { S.obEdit = true; S.ob = 2; go('ob'); },
  voice: () => listen(),
  'vt-go': () => { const v = (document.getElementById('vtIn') || {}).value || ''; S.voiceText = false; render(true); handleVoice(v); },
  'vt-ex': (el) => { S.voiceText = false; render(true); handleVoice(el.dataset.v); },
  'vt-close': () => { S.voiceText = false; render(true); },
  'shield-ok': () => { S.shieldMsg = false; render(true); },
  'in-save': (el) => { const f = D.inbox.find((x) => x.id === el.dataset.v); if (!f) return; D.inbox = D.inbox.filter((x) => x !== f); saveDetected(f); checkMissions(); checkBadges(); toast(t('detectedSaved')); haptic('success'); render(true); },
  'in-drop': (el) => { D.inbox = D.inbox.filter((x) => x.id !== el.dataset.v); save(); render(true); },
  'in-all': () => { D.inbox.splice(0).forEach(saveDetected); checkMissions(); checkBadges(); save(); toast(t('detectedSaved')); render(true); },
  'goal-set': (el) => { D.profile.goalSteps = +el.dataset.v; setTimeout(pushWidget, 0); D.goalHint = el.dataset.w; save(); toast(t('goalUpdated')); render(true); },
  'goal-keep': (el) => { D.goalHint = el.dataset.w; save(); render(true); },
  milestone: () => { const s2 = S.sum; sendTo(D.guardians[0], tf('milestoneText', { what: s2.levelUp ? t('lv' + s2.levelUp) : s2.fresh.map((b) => t('b_' + b)).join(', ') })); },
  'g-add': (el) => { S.gFound = null; S.gfQ = ''; S.gForm = { k: el.dataset.k || 'g', name: '', rel: 'friend', via: 'whatsapp', phone: '', email: '', photo: null }; render(true); },
  'g-edit': (el) => { const list = el.dataset.k === 's' ? D.supported : D.guardians, g = list.find((x) => x.id === el.dataset.v); if (g) { S.gForm = Object.assign({ k: el.dataset.k }, g); render(true); } },
  'g-send': (el) => { const g = D.guardians.find((x) => x.id === el.dataset.v); if (g) sendTo(g, weekSummary()); },
  'send-all': () => { const g = D.guardians[0]; if (D.guardians.length === 1) sendTo(g, weekSummary()); else shareText(weekSummary()); },
  's-cheer': (el) => { const x = D.supported.find((q) => q.id === el.dataset.v); if (x) { S.cheerPick = x; render(true); } },
  'cheer-pick': (el) => { const x = S.cheerPick; S.cheerPick = null; render(true); sendTo(x, tf('cheerMsg' + el.dataset.v, { n: x.name })); cheered(); },
  'cheerpick-close': () => { S.cheerPick = null; render(true); },
  'gf-close': () => { S.gForm = null; render(true); },
  'gf-photo': () => { gfStore(); oneIn.click(); },
  'gf-rel': (el) => { gfStore(); S.gForm.rel = el.dataset.v; render(true); },
  'gf-via': (el) => { gfStore(); S.gForm.via = el.dataset.v; render(true); },
  'gf-search': async () => { S.gfQ = ((document.getElementById('gfQ') || {}).value || '').trim(); if (S.gfQ.length < 2) { S.gFound = null; render(true); return; }
    try { S.gFound = await Cloud.search(S.gfQ); } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } render(true); const q = document.getElementById('gfQ'); if (q) q.value = S.gfQ; },
  'gf-contact': () => { S.gForm.contact = true; render(true); },
  'gf-save': () => { gfStore(); const F = S.gForm; if (!F.name.trim()) { toast(t('gNameNeeded')); return; } const list = F.k === 's' ? D.supported : D.guardians;
    const rec = { id: F.id || Date.now().toString(36), name: F.name.trim().slice(0, 30), rel: F.rel, via: F.via, phone: F.phone, email: F.email, photo: F.photo };
    const i = list.findIndex((x) => x.id === rec.id); if (i >= 0) list[i] = rec; else list.push(rec); if (F.k !== 's') D.profile.want = true; else D.profile.offer = true;
    S.gForm = null; save(); scheduleReminders(false); toast(t('saved')); haptic('success'); render(true); },
  'gf-del': () => { const F = S.gForm; if (F.k === 's') D.supported = D.supported.filter((x) => x.id !== F.id); else D.guardians = D.guardians.filter((x) => x.id !== F.id); S.gForm = null; save(); render(true); },
  'ck-on': async () => { D.settings.checkin.on = !D.settings.checkin.on; save(); const ok = await scheduleReminders(true); if (D.settings.checkin.on && !ok && native) toast(t('notifDenied')); render(true); },
  'ms-on': () => { D.settings.milestoneShare = !D.settings.milestoneShare; save(); render(true); },
  'g-rm': (el) => { S.rmAsk = el.dataset.v; render(true); },
  'g-rm-no': () => { S.rmAsk = null; render(true); },
  'g-rm-yes': (el) => { const id = el.dataset.v; if (el.dataset.k === 's') D.supported = D.supported.filter((x) => x.id !== id); else D.guardians = D.guardians.filter((x) => x.id !== id);
    S.rmAsk = null; save(); scheduleReminders(false); toast(t('removed')); render(true); },
  'sp-kind': (el) => { const m = document.getElementById('spMsg'); if (m) S.spMsg = m.value; S.spKind = el.dataset.v; render(true); },
  'sp-info': () => { const m = document.getElementById('spMsg'); if (m) S.spMsg = m.value; S.spInfo = S.spInfo === false; render(true); },
  'sp-send': () => { const m = document.getElementById('spMsg'); S.spMsg = m ? m.value : '';
    if (!S.spMsg.trim()) { toast(t('msgNeeded')); return; }
    const body = S.spMsg + (S.spInfo !== false ? '\n\n---\n' + deviceInfo() : '');
    openLink('mailto:contact@decelio.com?subject=' + encodeURIComponent('Breath ' + t('sp_' + (S.spKind || 'idea'))) + '&body=' + encodeURIComponent(body))
      .then((ok) => { if (!ok) shareText(body); toast(t('thanksFeedback')); S.spMsg = ''; render(true); }); },
  'sp-logs': () => { shareText(deviceInfo() + '\n' + JSON.stringify({ acts: D.acts.length, steps: stepsToday(), auto: S.autoOn, motion: !!S.motionOn, cloud: Cloud.enabled, gps: S.trk ? S.trk.gps : null, stepsState: S.stepsState }, null, 1)); },
  notif: async () => { D.settings.notif = !D.settings.notif; save(); if (D.settings.notif) setupPush(true); else if (Push && D.cloud.pushTok) { Cloud.pushUnregister(D.cloud.pushTok).catch(() => {}); Push.unregister().catch(() => {}); } const ok = await scheduleReminders(true); if (D.settings.notif && !ok && native) toast(t('notifDenied')); render(true); },
  tree: () => { D.settings.ttOff = !D.settings.ttOff; save(); render(true); },
  autonotify: () => { D.settings.autoNotify = !D.settings.autoNotify; save(); scheduleReminders(false); render(true); },
  fusion: () => { D.settings.fusion = !D.settings.fusion; save(); if (!D.settings.fusion && MotionP && S.motionOn) { MotionP.stop().catch(() => {}); S.motionOn = false; S.motion = null; } else if (D.settings.fusion && S.trk) startMotion(); render(true); },
  hc: async () => { S.hcHelp = false; await connectHealth(); render(true); },
  'hc-help': async () => { S.hcAvail = await healthAvailable(); S.hcHelp = true; render(true); },
  'hc-close': () => { S.hcHelp = false; render(true); },
  'hc-get': () => { S.hcHelp = false; render(true); openLink('https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata'); },
  'hc-no': () => { D.hcDismissed = true; save(); render(true); },
  'me-sub': (el) => { S.meSub = el.dataset.v; if (S.meSub === 'mod') { S.modQ = null; S.modAsk = null; loadMod(); } S.confirmDel = false; render(); const sc = app.querySelector('.scr'); if (sc) sc.scrollTop = 0; },
  'me-back': () => { S.meSub = null; render(); },
  'ph-add': () => multiIn.click(),
  'ph-main': (el) => { const i = +el.dataset.v; D.photos.unshift(D.photos.splice(i, 1)[0]); D.gal.unshift(D.gal.splice(i, 1)[0]); toast(t('mainSet')); photosChanged(); },
  'ph-del': (el) => { const i = +el.dataset.v; D.photos.splice(i, 1); const old = D.gal.splice(i, 1)[0]; photosChanged().then(() => { if (old) Cloud.postMediaDelete(old).catch(() => {}); }); },
  auto: async () => { D.settings.auto = !D.settings.auto; save(); if (D.settings.auto) { const ok = await startAuto(true); if (!ok && native) toast(t('autoDenied')); } else if (AutoDet) { AutoDet.stop().catch(() => {}); S.autoOn = false; } render(true); },
  'ob-autosave': () => { D.settings.autoSave = !D.settings.autoSave; save(); render(true); },
  'st-hide': () => { if (D.acts.length && D.invitedOnce && D.chJoinedOnce && D.guideSeen) D.starterCelebrated = true; else D.starterHidden = true; save(); render(true); },
  'st-ch': () => { go('together'); S.togTab = 'challenges'; render(true); },
  'st-guide': () => { go('me'); S.meSub = 'guide'; render(true); },
  'ls-stop': () => { if (Voice) Voice.stop().catch(() => {}); },
  'vf-close': () => voiceClose(),
  'vf-retry': () => listen(),
  'vf-window': async () => { vStopTimers(); voiceSet({ st: 'listen', text: '' }); try { await Voice.window({ lang: LOC() }); } catch (e) { voiceSet({ st: 'error', code: 'service' }); } },
  'vf-ex': (el) => { const x = t(el.dataset.v); voiceSet({ st: 'answer', text: x, reply: '' }); handleVoice(x); },
  'vf-type': () => { voiceClose(); S.voiceText = true; render(true); },
  'auto-seen': () => { S.autoSavedN = 0; S.insTab = 'history'; go('insights'); },
  autosave: () => { D.settings.autoSave = !D.settings.autoSave; save(); render(true); },
  autogps: async () => { if (!AutoDet) return; const on = !D.settings.autoGps;
    try { const r = await AutoDet.setGps({ on }); S.gpsOk = !!r.granted; D.settings.autoGps = on && !!r.granted; if (on && !r.granted) { toast(t('autoGpsDenied')); AutoDet.setGps({ on: false }).catch(() => {}); } else if (on) toast(t('autoGpsOn')); }
    catch (e) { D.settings.autoGps = false; toast(t('autoGpsDenied')); } save(); render(true); },
  autopause: () => { D.settings.autopause = !D.settings.autopause; save(); render(true); },
  voiceupd: () => { D.settings.voiceUpdates = !D.settings.voiceUpdates; save(); render(true); },
  'sug-yes': () => { const T = S.trk; if (T && T.sug) { T.kind = T.sug; T.sug = null; T.sugDone = true; if (T.kf) T.kf.q = Q[T.kind]; render(); toast(tf('switched', { k: t(T.kind) })); } },
  'sug-no': () => { const T = S.trk; if (T) { T.sug = null; T.sugDone = true; } const el = document.getElementById('tSug'); if (el) el.style.display = 'none'; },
  impact: () => { S.slide = 0; S.impactFirst = false; go('impact'); },
  'impact-next': () => { if (S.slide < 3) { S.slide++; render(); } else { S.impactFirst = false; go('home'); } },
  'impact-close': () => { S.impactFirst = false; go('home'); },
  detail: (el) => { S.detail = el.dataset.v; S.confirmDelAct = false; render(true); },
  'detail-close': () => { S.detail = null; render(true); },
  'detail-share': () => openSa(S.detail),
  'send-act': (el) => { const a = findAct(el.dataset.v); S.sa = null; if (!a) return; const id = a.id; shareCard(actCard(a), () => openShare(id)); },
  'share-day': (el) => { const k = el.dataset.v, L = D.acts.filter((a) => dk(a.ts) === k); if (!L.length) { const c = dayCard(k); if (Cloud.enabled && D.cloud.uid) shareCard(c, () => shareOutSummary(c)); else shareOutSummary(c); return; }
    openSa(combineActs(L, L.length > 1 ? new Date(k + 'T12:00:00').toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }) : '').id); },
  'share-week': () => { const L = rangeActs('week'); if (!L.length) { toast(t('histNone')); return; } openSa(combineActs(L, t('cardWeekTitle')).id); },
  'sa-close': () => { S.sa = null; render(true); },
  'sa-pic': () => { const id = S.sa.id; S.sa = null; openShare(id); },
  'sa-post': () => { const id = S.sa.id; S.sa = null; A['post-new']({ dataset: { v: id } }); },
  'sa-send': () => A['send-act']({ dataset: { v: S.sa.id } }),
  'sa-cut': () => { const s = S.sa; s.cut = !s.cut; s.id = s.cut ? partAct(findAct(s.base), s.f0, s.f1).id : s.base; render(true); },
  'h-sel': () => { S.hSel = S.hSel ? null : {}; render(true); },
  'h-tog': (el) => { const v = el.dataset.v; if (S.hSel[v]) delete S.hSel[v]; else S.hSel[v] = 1; render(true); },
  'h-share': () => { const L = D.acts.filter((a) => S.hSel[a.id]); if (!L.length) { toast(t('selHint')); return; } S.hSel = null; openSa(combineActs(L).id); },
  'new-post': (el) => { S.pick = { sel: {}, grp: el.dataset.v || '' }; S.person = null; render(true); },
  'pk-close': () => { S.pick = null; render(true); },
  'pk-tog': (el) => { const v = el.dataset.v; if (S.pick.sel[v]) delete S.pick.sel[v]; else S.pick.sel[v] = 1; render(true); },
  'pk-range': (el) => { const L = rangeActs(el.dataset.v); if (!L.length) { toast(t('histNone')); return; } S.pick.sel = {}; L.forEach((a) => { S.pick.sel[a.id] = 1; }); S.pick.title = el.dataset.v; render(true); },
  'pk-free': () => { const g = S.pick.grp; S.pick = null; A['post-new']({ dataset: { v: '' }, grp: g }); },
  'pk-next': () => { const P = S.pick, L = D.acts.filter((a) => P.sel[a.id]); if (!L.length) { toast(t('selHint')); return; } const T = P.title && L.length === rangeActs(P.title).length ? { today: t('today'), week: t('cardWeekTitle'), month: t('monthTitle') }[P.title] : ''; S.pick = null; A['post-new']({ dataset: { v: combineActs(L, L.length > 1 ? T : '').id }, grp: P.grp }); },
  'ch-share': (el) => { const c = (Array.isArray(S.chs) ? S.chs : []).concat(Array.isArray(S.gChs) ? S.gChs : []).find((x) => x.id === el.dataset.v) || {}; const card = { t: 'ch', id: el.dataset.v, n: c.title || '', d: Date.parse(c.meet_at || c.ends_at || '') || Date.now(), k: c.kind || '' };
    shareCard(card, () => shareText(cardText(card) + ' 🌿 decelio.com/breath.html')); },

  'detail-del': () => { if (!S.confirmDelAct) { S.confirmDelAct = true; render(true); return; } const id = S.detail; D.acts = D.acts.filter((x) => x.id !== id); S.detail = null; save(); toast(t('actDeleted')); render(true); if (Cloud.enabled) Cloud.removeAct(id).catch(() => {}); },
  'map-kind': (el) => { S.mapKind = el.dataset.v; render(true); },
  'ask-cheer': () => shareText(tf('askCheerText', { name: D.profile.name || '' })),
  'be-guardian': async () => { D.profile.offer = true; save();
    if (Cloud.enabled) { try { await cloudSync(); } catch (e) {} if (D.cloud.code) { shareText(tf('beGuardianLink', { link: joinLink('g') })); return; } }
    shareText(tf('beGuardianText', { url: DOWNLOAD_URL })); },
  'ch-join': () => { const n = new Date(), ym = n.getFullYear() + '-' + n.getMonth(); D.chJoined = D.chJoined || {}; D.chJoined[ym] = !D.chJoined[ym]; save(); if (D.chJoined[ym]) { toast(t('chJoinedToast')); haptic('success'); } render(true); },
  theme: (el) => { D.settings.theme = el.dataset.v; save(); render(true); },
  playful: () => { D.settings.playful = !playful(); save(); render(true); },
  remind: async () => { D.settings.remind = !D.settings.remind; save(); const ok = await scheduleReminders(true); if (D.settings.remind && !ok && native) toast(t('notifDenied')); render(true); },
  'rr': async () => { const on = D.settings.readReceipts === false; D.settings.readReceipts = on; save(); render(true); try { await Cloud.setReceipts(on); } catch (e) { D.settings.readReceipts = !on; save(); render(true); toast(t('cloudErr')); } },
  'water-add': () => { D.care = { d: today(), w: careWater() + 1 }; save(); haptic('light'); if (careWater() === 8) { toast(t('waterDone')); confetti(); } render(true); },
  'care-set': () => { go('me'); S.meSub = 'settings'; render(); setTimeout(() => { const e = document.getElementById('hlCard'); if (e) e.scrollIntoView({ block: 'start' }); }, 80); },
  why: (el) => { S.why = el.dataset.v; render(true); },
  'why-x': () => { S.why = null; render(true); },
  'why-go': (el) => { const v = el.dataset.v; S.why = null; S.detail = null; S.day = null; S.person = null; S.sum = S.screen === 'summary' ? S.sum : null; if (v === 'care') return A['care-set'](); if (v === 'impact') { S.slide = 3; return go('impact'); } if (v === 'mutual') { go('me'); S.meSub = 'mutual'; return render(); } S.insTab = 'history'; go('insights'); render(); },
  mut: (el) => { S.mut = el.dataset.v; render(true); },
  'mut-open': () => { go('me'); S.meSub = 'mutual'; render(); },
  'ins-opt': async () => { const on = !D.settings.insights; D.settings.insights = on; save(); render(true); try { await Cloud.setInsights(on); toast(t(on ? 'insOn' : 'insOff')); } catch (e) { D.settings.insights = !on; save(); toast(t('cloudErr')); render(true); } },
  'm-go': (el) => { const v = el.dataset.v; if (v === 'breathe' || v === 'report') return A[v](el); if (v === 'cheer') { S.togTab = 'people'; return A.nav({ dataset: { v: 'together' } }); } if (v === 'half' || v === 'goal') { S.why = 'steps'; return render(true); } A.start({ dataset: { v: v === 'bike' ? 'bike' : 'walk' } }); },
  'move-on': async () => { D.settings.moveOn = !D.settings.moveOn; save(); const ok = await scheduleReminders(true); if (D.settings.moveOn && !ok && native) toast(t('notifDenied')); render(true); },
  water: async () => { D.settings.water = !D.settings.water; save(); const ok = await scheduleReminders(true); if (D.settings.water && !ok && native) toast(t('notifDenied')); render(true); },
  saver: () => { D.settings.saver = !D.settings.saver; save(); render(true); },
  showlb: () => { D.settings.showLb = !showLb(); save(); cloudSync(); render(true); },
  searchable: () => { D.settings.searchable = D.settings.searchable === false; save(); render(true); cloudSync(); },
  ghost: () => { if (isYoung()) { toast(t('ghostYoung')); return; } D.settings.ghost = !D.settings.ghost; save(); render(true); },
  'zone-here': async () => { if (!Geo) { toast(t('zoneLocFail')); return; }
    try { let p = await Geo.checkPermissions(); if (p.location !== 'granted') p = await Geo.requestPermissions({ permissions: ['location'] }); if (p.location !== 'granted') throw new Error('perm');
      const pos = await Geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 }); zones().push({ la: +pos.coords.latitude.toFixed(5), lo: +pos.coords.longitude.toFixed(5), r: ZONE_R }); save(); toast(t('zoneAdded')); }
    catch (e) { toast(t('zoneLocFail')); } render(true); },
  'zone-rm': (el) => { zones().splice(+el.dataset.v, 1); save(); render(true); },
  export: () => { const copy = JSON.parse(JSON.stringify(D)); delete copy.cloud.token; delete copy.cloud.refresh; copy.reports.forEach((r) => { delete r.photo; delete r.thumb; }); copy.acts.forEach((a) => delete a.pts);
    shareText(JSON.stringify(copy, null, 1)); },
  delete: () => { S.confirmDel = true; render(true); },
  'delete-yes': async () => { if (Cloud.enabled && D.cloud.token) { try { for (const p of await Cloud.myMedia()) await Cloud.postMediaDelete(p).catch(() => {}); } catch (e) {} try { await Cloud.deleteMe(); } catch (e) {} } try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }
};
function obStore() { const n = document.getElementById('obName'); if (n) { D.profile.name = n.value.trim().slice(0, 24); save(); }
  const v = document.getElementById('obInv'); if (v) { D.profile.inviter = codeFrom(v.value).length === 8 && !/^[@a-z]/.test(v.value.trim()) ? codeFrom(v.value) : v.value.trim().slice(0, 40); save(); } }
// whoever invited me becomes my friend and first Guardian (after the first sync, once)
async function linkInviter() {
  const v = (D.profile.inviter || '').trim(); if (!v || D.profile.inviterDone || !Cloud.enabled) return;
  try { const n = await Cloud.acceptInviter(v); D.profile.inviterDone = true; save(); if (S.joinAsk && S.joinAsk.k === 'g') S.joinAsk = null; toast(tf('inviterOk', { n })); haptic('success'); }
  catch (e) { const m = String(e.message); if (m.includes('not_found') || m.includes('own_code')) { D.profile.inviterDone = true; save(); toast(t('inviterNotFound')); } }
}
async function obFinish() { const first = !D.profile.onboarded; D.profile.onboarded = true; S.obEdit = false; save(); if (first) { S.impactFirst = true; S.slide = 0; go('impact'); startAuto(true); } else go('home'); confetti(); haptic('success'); scheduleReminders(false); cloudSync().then(() => { linkInviter(); setupPush(true); }); }
app.addEventListener('click', (e) => { const a = e.target.closest('a[href^="https://"]'); if (a && native) { e.preventDefault(); openLink(a.href); return; }
  const h3 = e.target.closest('h3'), ib2 = h3 && !e.target.closest('[data-a]') && h3.parentElement && h3.parentElement.querySelector(':scope > .ibtn'); if (ib2) { A.info(ib2); return; }
  const el = e.target.closest('[data-a]'); if (!el || el.tagName === 'SELECT') return;
  if (el.dataset.a.startsWith('sees-')) { const k = el.dataset.a.slice(5); D.settings.sees[k] = !D.settings.sees[k]; save(); render(true); cloudSync(); return; }
  const f = A[el.dataset.a]; if (f) f(el); });
app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'vtIn') A['vt-go'](); if (e.key === 'Enter' && e.target.id === 'gfQ') A['gf-search'](); if (e.key === 'Enter' && e.target.id === 'pplQ') A['ppl-search'](); if (e.key === 'Enter' && e.target.id === 'chatIn') A['chat-send'](); if (e.key === 'Enter' && e.target.id === 'cmtIn') A['cmt-send'](); if (e.key === 'Enter' && e.target.id === 'gQ') A['g-search'](); if (e.key === 'Enter' && e.target.dataset && e.target.dataset.a === 'detail') A.detail(e.target); });
function gfStore() { const F = S.gForm; if (!F) return; const g = (id) => { const el = document.getElementById(id); return el ? el.value : undefined; };
  if (g('gfName') !== undefined) F.name = g('gfName'); if (g('gfPhone') !== undefined) F.phone = g('gfPhone'); if (g('gfEmail') !== undefined) F.email = g('gfEmail'); }
app.addEventListener('change', (e) => { const el = e.target, a = el.dataset.a;
  if (a === 'remind-at') { D.settings.remindAt = el.value; save(); scheduleReminders(true); }
  const hl = { 'hl-wake': 'wakeH', 'hl-sleep': 'sleepH', 'hl-move': 'moveMins', 'hl-water': 'waterEvery' }[a];
  if (hl) { D.settings[hl] = +el.value; save(); scheduleReminders(true); render(true); }
  if (a === 'lang-sel') { D.lang = el.value; save(); render(true); scheduleReminders(false); pushWidget(); }
  if (a === 'ck-day') { D.settings.checkin.day = +el.value; save(); scheduleReminders(true); }
  if (a === 'ck-time') { D.settings.checkin.time = el.value; save(); scheduleReminders(true); }
  if (a === 'quiet') { D.settings.quiet = +el.value; save(); scheduleReminders(true); }
  if (a === 'hide-m') { D.settings.hideM = +el.value; save(); } });

// ---------- timers & lifecycle ----------
let tickN = 0;
setInterval(() => {
  tickN++;
  if (S.trk && S.trk.state === 'run') { trkTick(); if (!native) S.demoSteps = (S.demoSteps || 0) + 2; }
  if (S.screen === 'track') updateTrack(); else updateMini();
  if (tickN % 5 === 0) refreshLive();
  if (tickN % 45 === 0 && !document.hidden && Cloud.enabled) { const u = unreadN(); loadNotifs().then(() => { if (unreadN() !== u) render(true); }); }
  if (tickN % 300 === 0 && D.settings.health) syncDaily();
  if (S.breathe) { S.bt++; if (S.bt >= 60) { S.breathe = false; D.breaths.push(Date.now()); addPoints(2); save(); checkMissions(); checkBadges(); toast(t('breatheDone')); render(true); return; }
    const ph = Math.floor(S.bt / 4) % 2, o = document.getElementById('orb'); if (o) { o.style.transform = 'scale(' + (ph ? 0.62 : 1) + ')'; document.getElementById('bl').textContent = ph ? t('breatheOut') : t('breatheIn'); document.getElementById('bs').textContent = num(60 - S.bt) + ' ' + t('secLeft'); } }
}, 1000);
if (AppP) {
  AppP.addListener('backButton', () => goBack());
  AppP.addListener('appUrlOpen', (e) => onLink(e && e.url));
  try { AppP.getLaunchUrl().then((r) => { if (r && r.url) onLink(r.url); }).catch(() => {}); } catch (e) {}
  AppP.addListener('resume', () => { syncDaily(); pullAuto(); updateShields(); refreshLive(); if (S.screen === 'home') render(true); cloudSync(); });
}
// Hooks for the automated tests (web demo only; never present in the Android app).
// what chat.js (loaded next) needs from inside this block
window.BreathApp = { S, D, t, tf, esc, ic, num, LOC, render, toast, haptic, ICON, A, openPerson, loadGroups, loadGroupTab, isYoung, go, plug, native, save, onLink, openLink, stepsToday, streak, level, INFO_T, shareText, KINDS, cardText, cardTag };
if (!native) window.BreathTest = { D, S, refreshNow, privateRoute, hav, drawShare, render, save, autoSegments, autoKm, onLink, trackToAct, goBack, BACK, combineActs, partAct, handleVoice, onVoice };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (S.pushPerm === 'denied') setupPush(false).then(() => render(true)); refreshLive(); loadNotifs().then(() => { if (unreadN()) render(true); }); if (S.screen === 'home' || S.screen === 'insights') render(true); } });
render();
healthAvailable().then((v) => { S.hcAvail = v; if (v && S.screen === 'home') render(true); });
if (D.settings.stepsOn) startSteps(); else syncDaily();
if (D.profile.onboarded) { checkMissions(); checkBadges(); updateShields(); if (D.settings.auto) startAuto(false).then(pullAuto);
if (AutoDet && D.settings.autoGps) AutoDet.gpsState().then((r) => { S.gpsOk = !!r.granted; }).catch(() => {}); scheduleReminders(false); }
// ask for notifications right at the first start (once), before onboarding — like other messengers
if (Push && !D.settings.askedNotif) { D.settings.askedNotif = true; save();
  Push.checkPermissions().then((p) => (p.receive === 'granted' || p.receive === 'denied') ? p : Push.requestPermissions()).then((p) => { S.pushPerm = p.receive; if (p.receive === 'granted' && D.profile.onboarded) setupPush(false); }).catch(() => {}); }
cloudSync().then(() => Promise.all([loadMyPage(), loadNotifs(), checkServer(), setupPush(true)])).then(() => { if (unreadN()) render(true); });
}
