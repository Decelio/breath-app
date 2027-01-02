// steps, streaks, points, missions, badges, the phone's step sensor, reminders
// ---------- derived numbers ----------
const actPts = (a) => a.km * (PTS_PER_KM[a.kind] || 0);
const approx = (a) => (a.est || (a.auto && !a.gps) ? '≈\u00a0' : '');   // found by itself without a measured route: the distance comes from steps or time
function actsSince(days) { const from = Date.now() - days * 864e5; return D.acts.filter((a) => a.ts >= from); }
const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
const webSteps = () => { const T = S.trk; return Math.round(sum(onDay(today()).filter((a) => FOOT[a.kind]), (a) => a.steps || 0) + (T && T.start && FOOT[T.kind] ? T.m / stride() : 0)); };   // steps of recorded walks
function stepsToday() { return native ? (D.steps.date === today() ? D.steps.today : 0) : WEBAPP ? webSteps() : (3240 + (S.demoSteps || 0)); }
// One place computes the numbers that several screens show, so they can never disagree.
// Asked every five seconds, so each number is worked out only when it is on the screen.
const LIVE = {
  stepsToday: () => num(stepsToday()), stepsLeft: () => stepsLeft(), stepsGoal: () => num(D.profile.goalSteps || 6000), stepsKm: () => num(dayWay(today()).km, 1) + ' ' + t('km'), kcal: () => kcalTxt(dayKcal(today())),
  weekCo2: () => co2Txt(sum(weekActs(), (a) => a.co2 || 0)),
  actSteps: () => num(S.trk ? trkSteps() : 0), streak: () => num(streak()), points: () => num(D.points),
  score: () => num(earth().score), weekKm: () => num(earth().km, 1), totalKm: () => num(sum(D.acts, (a) => a.km), 1),
  totalCo2: () => num(sum(D.acts, (a) => a.co2), 1), acts: () => num(D.acts.length)
};
function refreshLive() {
  const v = {};
  document.querySelectorAll('[data-live]').forEach((el) => { const k = el.dataset.live, x = k in v ? v[k] : v[k] = LIVE[k] && LIVE[k](); if (x !== undefined && el.textContent !== x) el.textContent = x; });
  document.querySelectorAll('[data-ring]').forEach((el) => {
    const pct = el.dataset.ring === 'steps' ? Math.min(1, stepsToday() / (D.profile.goalSteps || 6000)) : 0;
    const dn = document.querySelector('.rdone'); if (dn) dn.hidden = pct < 1;
    const C = 2 * Math.PI * (+el.getAttribute('r') || 54); el.setAttribute('stroke-dasharray', (pct * C).toFixed(1) + ' ' + C.toFixed(1));
  });
}
function dayKm(key) { return sum(onDay(key), (a) => a.km); }
// 1.0.60: ONE number of kilometres for a day, on Home, in History, in the calendar and on the page of the day (his report of 2026-12-31: 6.7 here, 2.2 there).
// Rides as recorded; on foot the larger of the recorded ways and all steps of the day. est = the steps decide, or a way was only estimated.
const STEP_KM = 0.00075;
function dayWay(k, list) { const L = list || onDay(k), steps = daySteps(k), st = steps * STEP_KM; let foot = 0, ride = 0, est = false; for (const a of L) { if (a.kind === 'bike') ride += a.km; else foot += a.km; if (a.est) est = true; }
  return { km: ride + Math.max(foot, st), est: est || st > foot, rest: Math.max(0, st - foot), steps }; }
// A day on which the sapling was looked after: enough steps, ten minutes or a kilometre of activity, or the goal. Once noted in D.wet it stays, also if the daily minimum changes later.
const soilMin = () => D.settings.soilMin || 1000, enoughAct = (a) => (a.secs || 0) >= 600 || (a.km || 0) >= 1 || a.ts < (D.soilFrom || 0);
// after a rest of three days or more, half is enough for three days
const soilNeed = (k) => (D.rests || []).some(([a, b]) => { const g = Math.round((new Date(k + 'T12:00') - new Date(b + 'T12:00')) / 864e5), l = Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5) + 1; return l >= 3 && g >= 1 && g <= 3; }) ? soilMin() / 2 : soilMin();
const daySteps = (k) => k === today() ? stepsToday() : D.stepHist[k] || 0;
function activeDay(key) { return !!(D.wet || {})[key] || !!D.goalDays[key] || !!D.shielded[key] || daySteps(key) >= soilNeed(key) || onDay(key).some(enoughAct); }
// Rest: ill, travelling, exams. D.rests = [[first day, last day], …]; those days neither count nor break the run of days, and all reminders are silent.
const restDay = (k) => (D.rests || []).some(([a, b]) => k >= a && k <= b), resting = () => { const k = today(); return (D.rests || []).find(([a, b]) => k >= a && k <= b) || null; };
// back = that many days before today rest too ("I was ill yesterday"); n = 0 ends the rest
function setRest(n, back) { const k = today(); D.rests = (D.rests || []).map(([a, b]) => (b >= k ? [a, daysAgo(1)] : [a, b])).filter(([a, b]) => a <= b).slice(-30); if (back) D.rests.push([daysAgo(back), daysAgo(1)]); if (n) { const e = new Date(); e.setDate(e.getDate() + n - 1); D.rests.push([k, dk(e.getTime())]); } save(); scheduleReminders(false); }
// quiet days right before today (at most seven): the ones a person can still call "rest"
function dryRun() { let n = 0; while (n < 7 && !activeDay(daysAgo(n + 1)) && !restDay(daysAgo(n + 1))) n++; return n; }
function soil() {   // the days in a row and the water (soil.js)
  const ok = new Set([...Object.keys(D.wet || {}), ...Object.keys(D.goalDays), ...Object.keys(D.shielded || {})]); for (const a of D.acts) if (enoughAct(a)) ok.add(dk(a.ts)); for (const k of Object.keys(D.stepHist)) if (k !== today() && D.stepHist[k] >= soilNeed(k)) ok.add(k);
  const now = today(); if (activeDay(now)) ok.add(now); else ok.delete(now); let first = now; for (const k of ok) if (k < first) first = k;
  const L = [], day = new Date(); day.setHours(12, 0, 0, 0); for (let i = 0; i < 1500; i++, day.setDate(day.getDate() - 1)) { const k = dk(day); if (k < first) break; if (i || ok.has(k)) L.push(ok.has(k) ? 'ok' : restDay(k) ? 'rest' : 'dry'); }
  return Soil.run(L.reverse()); }
const streak = () => soil().n;
// the last week is noted, and a new drop is told once
function updateSoil() {
  if (!D.soilFrom) D.soilFrom = Date.now(); if (!D.wet) D.wet = {};
  for (let i = 0; i < 8; i++) { const k = daysAgo(i); if (!D.wet[k] && activeDay(k)) D.wet[k] = 1; }
  const w = soil().w; if (D.drops != null && w > D.drops) toast(t('soilDrop')); D.drops = w; save(); }
function level() { let l = 0; LEVELS.forEach((v, i) => { if (D.points >= v) l = i; }); return l; }
function earth() {
  const wk = actsSince(7), km = sum(wk, (a) => a.km), co2 = sum(wk, (a) => a.co2 || 0);
  let days = 0; for (let i = 0; i < 7; i++) if (activeDay(daysAgo(i))) days++;
  const circle = (S.circle || []).length, cheers = D.cheersSent.filter((x) => x > Date.now() - 7 * 864e5).length,
    reps = D.reports.filter((r) => r.ts > Date.now() - 7 * 864e5).length;
  const parts = { dist: Math.min(40, km / 15 * 40), co2: Math.min(25, co2 / 2.5 * 25), freq: Math.min(20, days / 5 * 20), comm: Math.min(15, circle * 5 + cheers * 2 + reps * 3) };
  return { score: Math.round(parts.dist + parts.co2 + parts.freq + parts.comm), parts, km, co2, days };
}
function addPoints(n) { const before = level(); D.points += n; save(); if (level() > before) { S.levelUp = level(); } }

// ---------- missions ----------
const MISSIONS = {
  walk1: () => dayKm(today()) >= 1,
  breathe: () => D.breaths.some((b) => dk(b) === today()),
  half: () => stepsToday() >= D.profile.goalSteps / 2,
  goal: () => stepsToday() >= D.profile.goalSteps,
  bike: () => onDay(today()).some((a) => a.kind === 'bike'),
  cheer: () => D.cheersSent.some((x) => dk(x) === today()),
  report: () => D.reports.some((r) => dk(r.ts) === today())
};
function missionsToday() {
  const pool = ['walk1', 'breathe', 'half', 'goal', 'bike'].concat(Cloud.enabled ? ['cheer'] : []);
  let h = 0; for (const c of today()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pick = []; while (pick.length < 3) { const m = pool[h % pool.length]; if (!pick.includes(m)) pick.push(m); h = (h * 1103515245 + 12345) >>> 0; }
  return pick.map((id) => ({ id, done: MISSIONS[id]() }));
}
function checkMissions() {
  if (!D.profile.onboarded) return;
  const k = today(); D.missionsDone[k] = D.missionsDone[k] || [];
  checkUp();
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
// a day over 100,000 steps is never true (the native log already checks every reading: StepLog.java)
const okSteps = (v) => { v = Math.round(+v || 0); return v > 0 && v <= 1e5 ? v : 0; };
// 1.0.23: clear the impossible days an older version may have written (and the goal they 'reached')
for (const k of Object.keys(D.stepHist || {})) if (D.stepHist[k] > 1e5) { D.stepHist[k] = 0; if (D.goalDays && D.goalDays[k]) { delete D.goalDays[k]; D.points = Math.max(0, D.points - 20); } }
if (D.steps && D.steps.today > 1e5) D.steps.today = 0;
// 1.0.60: a new installation counts from zero. What the account already knew of this day (before the app was removed) is added, so the day is not cut in two.
const plusOf = (k) => (D.stepPlus && D.stepPlus.d === k ? D.stepPlus.n : 0);
function applyDaily(today, key, days) {
  const st = D.steps; if (days) for (const k of Object.keys(days)) { const v = okSteps(days[k]); if (v > (D.stepHist[k] || 0) || k !== key) D.stepHist[k] = v; }
  if (key) { st.date = key; st.today = okSteps(today); D.stepHist[key] = st.today; }
  const k = st.date;
  if (st.today >= D.profile.goalSteps && !D.goalDays[k] && D.profile.onboarded) { D.goalDays[k] = 1; addPoints(20); save(); confetti(); haptic('success'); toast(t('goalReached')); checkMissions(); }
  save(); refreshLive(); if (S.screen === 'track') updateTrack();
}
function onSteps(v, today, key) {
  D.steps.last = v;
  if (today != null) { applyDaily(Math.max(today + plusOf(key), key === D.steps.date ? (S.hcToday || 0) : 0), key); return; }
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
async function healthDays(n = 6) {
  if (!Health || !D.settings.health) return null;
  // Day by day (1.0.45): the answer is limited and begins with the oldest entry. A watch that writes every minute filled it before today was reached, so today's steps never came.
  const out = {}, src = {}, tk = today();
  try { for (let i = n; i >= 0; i--) { const k = daysAgo(i);
      // the thirty days of the full report: a day Health Connect refuses must not look like a broken watch
      let r; try { r = await Health.readSamples({ dataType: 'steps', startDate: new Date(dayStart(i)).toISOString(), endDate: new Date(i ? dayStart(i - 1) : Date.now()).toISOString(), limit: 10000, ascending: true }); } catch (e) { if (i > 6) continue; throw e; } const L = r.samples || [];
      const d = dedupHourly(L); if (d[k]) out[k] = d[k]; if (n > 6) { const q = {}; L.forEach((x) => { const id = x.sourceId || x.sourceName || '?'; q[id] = (q[id] || 0) + (+x.value || 0); }); (S.hcBy = S.hcBy || {})[k] = q; if (i > 6) continue; }
      for (const x of L) { const id = x.sourceId || x.sourceName || '?', o = src[id] = src[id] || { id, name: x.sourceName || id, day: 0, week: 0, at: 0 }; o.week += +x.value || 0; if (k === tk) o.day += +x.value || 0; o.at = Math.max(o.at, new Date(x.endDate).getTime() || 0); } }
    S.hcErr = ''; S.hcSrc = Object.values(src).sort((a, b) => b.at - a.at); return out;
  } catch (e) { S.hcErr = String((e && e.message) || e || 'error').slice(0, 160); S.hcSrc = null; return null; }
}
// who writes steps into Health Connect: the apps of the usual watches by their names
const HC_APPS = { 'com.sec.android.app.shealth': 'Samsung Health', 'com.garmin.android.apps.connectmobile': 'Garmin Connect', 'com.huami.watch.hmwatchmanager': 'Zepp', 'com.xiaomi.wearable': 'Mi Fitness', 'com.mi.health': 'Mi Fitness', 'com.xiaomi.hm.health': 'Zepp Life', 'com.google.android.apps.fitness': 'Google Fit', 'com.fitbit.FitbitMobile': 'Fitbit', 'com.withings.wiscale2': 'Withings', 'fi.polar.polarflow': 'Polar Flow', 'com.oneplus.health.international': 'OHealth', 'com.heytap.health.international': 'OHealth', 'com.strava': 'Strava' };
const hcName = (x) => HC_APPS[x.id] || HC_APPS[x.name] || (/^android$|healthdata|healthconnect/i.test(x.id) ? t('hcThisPhone') : x.name);
// the way of the steps, one line for each station (1.0.47): the app of the watch, its permission, Breath's permission, the last steps. The first station that fails says what to do.
const WATCHERS = ['com.sec.android.app.shealth', 'com.google.android.apps.fitness', 'com.fitbit.FitbitMobile', 'com.garmin.android.apps.connectmobile', 'com.huami.watch.hmwatchmanager', 'com.xiaomi.wearable', 'com.mi.health', 'com.withings.wiscale2', 'fi.polar.polarflow'];
async function watchLook() { if (!Sys || !Sys.watchApps) return; try { S.hcApps = await Sys.watchApps(); } catch (e) { S.hcApps = null; } }
// the phone has the app of a watch, but its steps do not reach Breath: said on Home (1.0.60), not only on a page nobody opens
function watchGap() { if (!native || !Health || !S.hcApps || D.hwNo > Date.now()) return null; const L = S.hcApps.apps || [], w = L.find((a) => WATCHERS.includes(a.id)); if (!w) return null; if (!D.settings.health) return { name: w.name, off: 1 }; if (!Array.isArray(S.hcSrc)) return null; const g = S.hcSrc.find((x) => x.id === w.id); return !watchLate(g, Date.now()) || stepsToday() < 1000 ? null : { name: w.name, at: g && g.at }; }
// a watch sends its steps in batches, often hours later (1.0.61: the card said "no steps today" on a morning when it was only waiting). Late = no news for twenty hours.
const watchLate = (g, now) => !g || !(g.day > 0) && now - g.at > 20 * 36e5;
function vHcChain() { const Q = S.hcApps; if (!Q) return ''; const L = Q.apps || [], w = WATCHERS.map((id) => L.find((a) => a.id === id)).filter(Boolean).sort((a, b) => (b.state === 'ok') - (a.state === 'ok') || (b.state !== 'no') - (a.state !== 'no'))[0], wear = L.find((a) => a.id === 'com.samsung.android.app.watchmanager'), n = w ? w.name : 'Samsung Health', got = (S.hcSrc || []).find((x) => w && x.id === w.id);
  const row = (ok, txt, bad, help, btn) => `<div class="row" style="gap:10px;align-items:flex-start"><span class="pill ${ok ? 'c-green' : 'c-sun'}" style="flex:none">${ok ? ic('check', 14) : '!'}</span><div class="grow"><b>${ok ? txt : bad}</b>${ok || !help ? '' : `<div style="line-height:1.7">${help}</div>${btn || ''}`}</div></div>`, open = (id, l) => `<button class="btn sm soft" data-a="hc-open" data-v="${id}" style="margin-top:6px">${l}</button>`, sam = !w || w.id === WATCHERS[0];
  const R = [row(!!w, tf('hwApp', { n }), tf('hwAppX', { n }), tf(wear ? 'hwAppNo' : 'hwAppNo2', { n }), `<button class="btn sm soft" data-a="hc-shop" style="margin-top:6px">${t('hwShop')}</button>`)];
  if (w) { const st = got ? 'ok' : w.state; R.push(row(st === 'ok', tf('hwMay', { n }), st === 'maybe' ? tf('hwMayQ', { n }) : tf('hwMayX', { n }), st === 'no' ? tf('hwOld', { n, v: esc(w.ver) }) : tf(sam ? 'hwMaySam' : 'hwMayNo', { n }), open(w.id, tf('hwOpen', { n })))); }
  R.push(row(!!D.settings.health && !S.hcErr, t('hwMe'), t('hwMeX'), t('hwMeNo'), `<button class="btn sm" data-a="hc" style="margin-top:6px">${t('connect')}</button>`));
  if (w && D.settings.health) R.push(row(!!(got && got.day > 0), got ? tf('hwGot', { s: num(Math.round(got.day)), t: ago(got.at) }) : '', got ? tf('hwGot', { s: num(Math.round(got.day)), t: ago(got.at) }) : t('hwGotNo'), t('hwGotH'), ''));
  return `<div class="card col c-sky" id="hcChain" style="gap:12px;padding:16px"><b>${t('hwT')}</b>${R.join('')}${open('', t('hwHc'))}</div>`; }
function vHcState() { if (!D.settings.health) return ''; const L = S.hcSrc;
  if (S.hcErr) return `<div class="tint c-sun col" style="gap:8px"><b>${t('hcStop')}</b><div>${t('hcStopH')}</div><button class="btn sm" data-a="hc">${t('hcAgain')}</button><small class="mut" dir="ltr" style="overflow-wrap:anywhere">${esc(S.hcErr)}</small></div>`;
  if (!L) return '<div class="skel"></div>';
  return `<div class="tint c-green col" style="gap:8px"><b>${t('hcFrom')}</b>${L.length ? L.map((x) => `<div class="row between" style="gap:10px"><span class="grow"><b dir="auto">${esc(hcName(x))}</b><br><small class="mut">${ago(x.at)}</small></span><b>${num(Math.round(x.day))} ${t('steps')}</b></div>`).join('') : `<div>${t('hcEmpty')}</div>`}<div class="mut" style="line-height:1.7">${t('hcNoWatch')}</div></div>${L.length ? `<div class="tint c-sky" style="line-height:1.7"><b>${t('hcSureT')}</b> ${t('hcSure')}</div>` : ''}`; }
function pushWidget() { if (!Steps || !Steps.setWidget) return; Steps.setWidget({ goal: D.profile.goalSteps || 6000, title: t('stepsForEarthToday'), sub: t('wSub'), hcToday: Math.max(S.hcToday || 0, plusOf(today()) ? stepsToday() : 0) }).catch(() => {}); }
// Final daily steps = the larger of Breath's own sensor log and Health Connect (never both added).
async function syncDaily() {
  let own = null, hc = null;
  if (Steps && Steps.getDaily) { try { own = await Steps.getDaily(); } catch (e) {} }
  hc = await healthDays();
  const key = (own && own.key) || today(), days = Object.assign({}, (own && own.days) || {});
  if (hc) for (const [d, v] of Object.entries(hc)) days[d] = Math.max(days[d] || 0, v);
  // days that came from the watch stay when the phone counted less, or when Health Connect does not answer once
  if (D.settings.health) for (const d of Object.keys(days)) if (d !== key) days[d] = Math.max(days[d] || 0, okSteps(D.stepHist[d]));
  if (own && days[D.stepPlus && D.stepPlus.d] != null) days[D.stepPlus.d] = Math.max(days[D.stepPlus.d], ((own.days || {})[D.stepPlus.d] || 0) + D.stepPlus.n);
  if (hc) S.hcToday = Math.round(hc[key] || 0);
  pushWidget();
  if (own || hc) { S.stepSrc = hc && (hc[key] || 0) > ((own && own.today) || 0) ? 'hc' : 'phone'; applyDaily(Math.max(((own && own.today) || 0) + plusOf(key), (hc && hc[key]) || 0), key, days); }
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
    await Notif.cancel({ notifications: [101, 201, 202, 203, 204, 205, 302, 303, 304, 305, 210, 211, 212, 213, 214, 215, 216, 217].map((id) => ({ id })) }).catch(() => {});
    // health: "time to move" is checked on the phone by the step worker (it knows when you sat still); water is a plain schedule
    const Sy = plug('BreathSystem'); if (Sy) Sy.setMoveReminder({ on: !!(D.settings.notif && D.settings.moveOn && !resting()), minutes: D.settings.moveMins, from: D.settings.wakeH, to: D.settings.sleepH, title: t('nSitTitle'), body: t('nSitBody') }).catch(() => {});
    const list = [], health = [], own = (items) => Sy ? Sy.setHealthAlarms({ items, m15: t('snz15'), h1: t('snz60'), no: t('snzNo'), lang: D.lang, goal: D.profile.goalSteps || 6000 }).catch(() => {}) : null;   // water and walk: with snooze buttons (HealthAlarm.java)
    if (!D.settings.notif) { await own([]); return true; }
    const rs = resting(); if (rs) { await own([]); const at = new Date(rs[1] + 'T10:00:00'); at.setDate(at.getDate() + 1); await Notif.schedule({ notifications: [{ id: 304, title: t('restBackT'), body: t('restBackB'), schedule: { at } }] }).catch(() => {}); return true; }
    if (D.settings.remind) { const [h, m] = D.settings.remindAt.split(':').map(Number); const n = new Date(), p = upPlan(n.getHours() * 60 + n.getMinutes() >= h * 60 + m ? 1 : 0), over = p.done >= p.goal; health.push({ id: 101, title: over || !D.acts.length ? t('nMoveTitle') : upTitle(p), body: over || !D.acts.length ? t('nMoveBody') : p.why === 'rest' ? t('nMoveBody') : upWay(p), hour: h, minute: m }); }
    // the morning after a quiet day: checked on the phone itself (HealthAlarm.java: yesterday under `min`, the day before not), so only on the first one, never every morning
    const so = soil(); if (native && S.stepsState === 'on' && D.settings.soilNote !== false && so.n && nLevel() !== 'calm') { const ok = [...Array(8)].map((_, i) => daysAgo(i)).filter((k) => activeDay(k) || restDay(k)); health.push({ id: 102, title: t('soilN0'), body: t(so.w > 0 || so.n > Soil.BACK ? 'soilNb' : 'soilNb0'), hour: Math.min(12, D.settings.wakeH + 2), minute: 10, min: soilMin(), ok }); }
    if (D.settings.water) { const ev = D.settings.waterEvery || 3; for (let h = D.settings.wakeH + 1, i = 0; h < D.settings.sleepH && i < 8; h += ev, i++) health.push({ id: 210 + i, title: t('nWaterTitle'), body: t('nWaterBody'), hour: h, minute: 0 }); }
    await own(health);
    const ck = D.settings.checkin; if (ck.on) { const [h, m] = ck.time.split(':').map(Number); list.push({ id: 302, title: t('nCheckTitle'), body: D.guardians[0] ? tf('nCheckBody', { n: D.guardians[0].name }) : t('nCheckBody0'), schedule: { on: { weekday: ck.day + 1, hour: h, minute: m } } }); }
    if (D.settings.quiet) { const last = D.acts.length ? D.acts[D.acts.length - 1].ts : Date.now(); const at = new Date(last + D.settings.quiet * 864e5); at.setHours(18, 0, 0, 0);
      if (at.getTime() > Date.now()) list.push({ id: 303, title: t('nQuietTitle'), body: D.guardians[0] ? tf('nQuietBody', { n: D.guardians[0].name }) : t('nQuietBody0'), schedule: { at } }); }
    // two days before the week of a promise ends, only while something is still open
    const pr = promOpen(); if (pr && promDone(pr) < pr.target && nLevel() !== 'calm') { const at = new Date(pr.to_day + 'T17:00:00'); at.setDate(at.getDate() - 2); if (at.getTime() > Date.now()) list.push({ id: 305, title: tf('nPrT', { n: pr.other_name }), body: tf('nPrB', { t: promNum(pr) }), schedule: { at } }); }
    if (!list.length && !health.length && !D.settings.moveOn) return true;
    let p = await Notif.checkPermissions();
    if (p.display !== 'granted') { if (!ask) return false; p = await Notif.requestPermissions(); if (p.display !== 'granted') return false; }
    if (list.length) await Notif.schedule({ notifications: list }); return true;
  } catch (e) { return false; }
}
