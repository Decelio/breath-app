// damage reports and automatic detection of walks and rides
// ---------- reports ----------
const photoIn = document.getElementById('photoIn');
photoIn.addEventListener('change', async () => {
  const f = photoIn.files && photoIn.files[0]; photoIn.value = ''; if (!f || !S.report) return;
  const img = new Image(); img.src = URL.createObjectURL(f); await new Promise((r) => { img.onload = r; img.onerror = r; });
  const make = (max, q) => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  S.report.photo = make(1280, 0.72); S.report.thumb = make(420, 0.6); URL.revokeObjectURL(img.src); render();
});
async function openReport() {
  S.report = { cat: '', note: '', photo: null, thumb: null, loc: null, locState: real ? 'wait' : 'none' }; render();
  if (!real || !Geo) return;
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
// Turn Android's start/stop events into activities. Pure functions so they can be tested.
// - one kind at a time: another kind that starts ends the one before it, when Android never told us its end (1.0.46: a lost end swallowed the ride after it)
// - pieces of the same activity split by a short stop (traffic light, shop) are merged; a ride inside a "walk" is a ride
// - a walk or ride right before/after a vehicle trip is marked as part of a commute
// - a start at the very moment "seen" is a new one: Android gives the end of one kind and the start of the next the same time
// - "seen" never moves past an activity that is still going, so its end isn't lost
// WayFinder.java follows the same rules.
function autoPieces(events, seen) {
  const ev = (events || []).filter((e) => e.t >= seen && (AUTO_SPEED[e.k] || e.k === 'vehicle')).sort((a, b) => a.t - b.t), open = {}, segs = [], lost = [], put = (k, st, en) => { if (en > st) segs.push({ k, st, en }); };
  for (const e of ev) { const o = open[e.k];
    if (e.e === 1) { for (const k in open) if (k !== e.k && !open[k].cut) open[k].cut = e.t;
      if (!o) open[e.k] = { t: e.t }; else if (o.cut || e.t - o.t > 3 * 36e5) { if (o.cut) put(e.k, o.t, o.cut); open[e.k] = { t: e.t }; } }   // the end before it is lost; asked again in the middle of a walk, it only says "still walking"
    else if (o) { put(e.k, o.t, o.cut && e.t - o.t > 6 * 36e5 ? o.cut : e.t); delete open[e.k]; } else lost.push({ k: e.k, t: e.t }); }
  const end = ev.length ? ev[ev.length - 1].t : 0; for (const k in open) if (open[k].cut && end - open[k].cut > 10 * 60e3) { put(k, open[k].t, open[k].cut); delete open[k]; }
  segs.sort((a, b) => a.st - b.st); const L = [];
  for (const g of segs) { const p = L.filter((m) => m.k === g.k).pop();
    if (p && g.st - p.en < AUTO_GAP) p.en = Math.max(p.en, g.en); else L.push(Object.assign({}, g)); }
  const RANK = { bike: 3, run: 2, walk: 1 }, out = [];
  for (const g of L) { let part = [g]; if (RANK[g.k]) for (const h of L) if (RANK[h.k] > RANK[g.k] && h.en - h.st >= 5 * 60e3) part = part.flatMap((q) => autoCut(q, h.st, h.en)); out.push(...part); }
  return { L: out.sort((a, b) => a.st - b.st), open, lost };
}
const autoCut = (g, a, b) => b <= g.st || a >= g.en ? [g] : [{ k: g.k, st: g.st, en: a }, { k: g.k, st: b, en: g.en }].filter((q) => q.en - q.st > 0);
function autoSegments(events, seen, acts) {
  const P = autoPieces(events, seen), merged = P.L, veh = merged.filter((g) => g.k === 'vehicle');
  let last = seen; merged.forEach((g) => { last = Math.max(last, g.en); });
  const newest = Math.max(0, ...(events || []).map((e) => e.t)), openAt = Object.values(P.open).map((o) => o.t).filter((x) => newest - x < 12 * 36e5); if (openAt.length) last = Math.min(last, Math.min(...openAt) - 1);
  const found = [];
  for (const g0 of merged) {
    if (g0.k === 'vehicle') continue;
    let part = [g0], gone = false;
    for (const a of acts || []) { const b = a.end || a.ts + a.secs * 1000, ov = Math.min(b, g0.en) - Math.max(a.ts, g0.st); if (ov <= 0) continue;
      if (g0.k === 'bike' && a.auto && !a.gps && a.kind === 'walk') continue;   // a walk that was only guessed must not swallow a ride
      if (ov >= 0.5 * (g0.en - g0.st) || a.id === 'a' + g0.st) { gone = true; break; } part = part.flatMap((q) => autoCut(q, a.ts, b)); }   // you already recorded it
    if (gone) continue;
    for (const g of part) {
      const mins = (g.en - g.st) / 60000; if (mins < 5 || mins > 600) continue;
      const commute = veh.some((v) => (v.st >= g.en - 60e3 && v.st - g.en < AUTO_NEAR) || (g.st >= v.en - 60e3 && g.st - v.en < AUTO_NEAR));
      found.push({ id: 'a' + g.st, kind: g.k, ts: g.st, secs: (g.en - g.st) / 1000, commute });
    } }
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
  return { km, n: out.length, pts: simplify(out), secs: Math.max(60, ((tr.end || 0) - (tr.start || 0)) / 1000) };
}
function autoKm(f) { if (f.gps) return f.km; if (f.kmMix) return f.kmMix; return f.hcSteps > 0 && STRIDE[f.kind] ? f.hcSteps * (STRIDE[f.kind] * (D.profile.sex === 'f' ? 0.93 : 1)) / 1000 : AUTO_SPEED[f.kind] * f.secs / 3600; }
// Steps in a time window from Health Connect (watch or phone), to estimate distance better than a fixed speed.
async function autoSteps(st, en) {
  if (!Health || !D.settings.health) return 0;
  try { const r = await Health.readSamples({ dataType: 'steps', startDate: new Date(st).toISOString(), endDate: new Date(en).toISOString(), limit: 2000, ascending: true });
    const d = dedupHourly(r.samples); return Math.round(sum(Object.values(d), (v) => v)); } catch (e) { return 0; }
}
// ---------- walks out of the steps themselves (1.0.52) ----------
// On 29 December two walks of more than a kilometre were in the steps but not in History: Android had not told Breath that a walk began, and nothing else was asked.
// parts = [[from, to, steps], ...] of ONE source. Minutes (or shorter) give the walk exactly; pieces up to 40 minutes only how long it must have been.
const STEP_MIN = 105;   // steps a minute of an ordinary walk
function stepWalks(parts) {
  const P = (parts || []).map(([a, b, n]) => ({ a: +a, b: +b, n: +n, m: (b - a) / 6e4 })).filter((p) => p.n > 0 && p.m > 0 && p.m <= 40 && p.n / Math.max(1, p.m) <= 240).sort((x, y) => x.a - y.a), G = [];
  for (const p of P) { const fine = p.m <= 2.5; if (fine ? p.n / Math.max(1, p.m) < 55 : p.n < 300 || p.n / p.m < 20) continue;
    const g = G[G.length - 1]; if (g && g.fine === fine && p.a - g.L[g.L.length - 1].b <= (fine ? 3 : 1) * 6e4) g.L.push(p); else G.push({ fine, L: [p] }); }
  return G.map(({ fine, L }) => { const n = sum(L, (p) => p.n), f = L[0], l = L[L.length - 1], len = (p) => Math.min(p.b - p.a, p.n / STEP_MIN * 6e4); let st, en;
    if (fine) { st = f.a; en = l.b; if (n < 900 || en - st < 7 * 6e4) return null; }
    else { if (n < 1000 || !L.some((p) => p.n / p.m >= 40 || p.n >= 1000)) return null; if (L.length > 1) { st = f.b - len(f); en = l.a + len(l); } else { const c = (f.a + f.b) / 2; st = c - len(f) / 2; en = c + len(f) / 2; } }
    return { st: Math.round(st), en: Math.round(en), n: Math.round(n), end: l.b, fine }; }).filter(Boolean);
}
async function stepSources(from) {
  const out = []; if (typeof Steps !== 'undefined' && Steps && Steps.getPieces) { try { const r = await Steps.getPieces({ from }); S.stepSrc = { mins: (r.mins || []).length, marks: (r.marks || []).length, state: r.state }; out.push(r.mins || []); out.marks = r.marks || []; } catch (e) {} }
  if (Health && D.settings.health) { try { const r = await Health.readSamples({ dataType: 'steps', startDate: new Date(from).toISOString(), endDate: new Date().toISOString(), limit: 2000, ascending: true }), by = {};
    (r.samples || []).forEach((x) => { const a = +new Date(x.startDate), b = +new Date(x.endDate); (by[x.sourceId || 'x'] = by[x.sourceId || 'x'] || []).push([a, Math.max(b, a + 1000), +x.value || 0]); }); Object.values(by).forEach((L) => out.push(L)); } catch (e) {} }
  if (out.marks) out.push(out.marks); return out;
}
// A recording that began or ended in the middle of a walk: what the steps know more is added to its distance and time. The line on the map stays as it was measured.
function stepsBefore(found, w) {
  const f = found.find((x) => String(x.id)[0] === 't' && x.kind !== 'bike' && Math.min(w.en, x.ts + x.secs * 1000) > Math.max(w.st, x.ts)); if (!f) return false;
  const m = STRIDE[f.kind] * (D.profile.sex === 'f' ? 0.93 : 1), more = w.n - f.km * 1000 / m; if (f.half || more < 250) return true;
  const en = f.ts + f.secs * 1000, st2 = w.fine ? Math.min(f.ts, w.st) : f.ts - more / STEP_MIN * 6e4, en2 = w.fine ? Math.max(en, w.en) : en;
  Object.assign(f, { gps: false, half: true, kmMix: f.km + more * m / 1000, hcSteps: w.n, ts: Math.round(st2), secs: (en2 - st2) / 1000 }); return true;
}
// Only what nobody else knows: no recorded or found way, no bus, car or ride at that time, ended at least 20 minutes ago (Android's own signal may still come). Looked at once: a deleted walk does not come back.
async function walksOfSteps(ev, found) {
  if (!D.stepSeen) { const d = new Date(); d.setHours(0, 0, 0, 0); D.stepSeen = d.getTime(); }
  const now = Date.now(), seen = Math.max(D.stepSeen, now - 36 * 36e5), srcs = await stepSources(seen), out = [], over = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c)), other = autoPieces(ev, now - 40 * 36e5).L.filter((g) => g.k === 'vehicle' || g.k === 'bike');
  const busy = D.acts.concat(D.inbox, found).map((a) => [a.ts, a.end || a.ts + a.secs * 1000]); let to = D.stepSeen;
  for (const src of srcs) for (const w of stepWalks(src)) { if (w.st < seen || w.end > now - 20 * 6e4) continue; to = Math.max(to, w.end); if (stepsBefore(found, w)) continue; const len = w.en - w.st, m = w.fine ? 0 : 10 * 6e4;
    if (busy.some(([a, b]) => over(w.st, w.en, a - m, b + m) > 0.3 * len) || other.some((g) => over(w.st, w.en, g.st, g.en) > 0.4 * len)) continue;
    busy.push([w.st - 5 * 6e4, w.end + 5 * 6e4]); out.push({ id: 'a' + w.st, kind: w.fine && w.n / (len / 6e4) > 150 ? 'run' : 'walk', ts: w.st, secs: len / 1000, hcSteps: w.n, sw: true, commute: false }); }
  D.stepSeen = to; return out;
}
// Android sometimes never tells that a walk has ended (1.0.61: 1.9 km in 243 minutes). Far too few steps for the time = the walk was only a part of it: its time comes from the steps.
// The signal can hold several walks (the way there, hours at work, the way back): each stays a walk of its own (1.0.63: only the longest was kept). Answer = the ones after the first. ride = [[from, to], ...] on wheels: shaken, not walked.
async function trimWalk(f, ride) {
  if (f.kind === 'bike' || f.gps || f.sw || f.kmMix || f.secs < 1200) return []; const en = f.ts + f.secs * 1000, srcs = await stepSources(f.ts); let best = null, n = 0;
  const inside = (L, a, b) => sum(L, (p) => +p[2] * Math.max(0, Math.min(b, p[1]) - Math.max(a, p[0])) / Math.max(1, p[1] - p[0]));
  for (const src of srcs) { const L = (src || []).filter((p) => p[1] > f.ts && p[0] < en), m = inside(L, f.ts, en); if (m > n) { n = m; best = L; } }
  if (!n) return [];
  const W = stepWalks(best).map((w) => ({ st: Math.max(f.ts, w.st), en: Math.min(en, w.en), n: w.n })).filter((w) => w.en > w.st && !(ride || []).some(([a, b]) => Math.min(b, w.en) - Math.max(a, w.st) > 0.4 * (w.en - w.st))).sort((x, y) => x.st - y.st);
  // quick enough on the whole: still not one walk when twenty minutes or more in it had hardly a step. Otherwise it stays whole, and its steps give the distance.
  const edge = [f.ts, ...W.flatMap((w) => [w.st, w.en]), en], idle = W.length && edge.some((a, i) => i % 2 === 0 && edge[i + 1] - a >= 20 * 6e4 && inside(best, a, edge[i + 1]) / ((edge[i + 1] - a) / 6e4) < 15);
  if (n / (f.secs / 60) >= 40 && !idle) { if (n / (f.secs / 60) < 220) Object.assign(f, { hcSteps: Math.round(n), guess: true }); return []; }   // guess: still marked as an estimate, as before
  const as = (w) => ({ ts: w.st, secs: Math.max(60, (w.en - w.st) / 1000), hcSteps: w.n, cut: true });
  if (W.length) { const way = f.commute, bus = (ride || []).some(([, b]) => Math.abs(f.ts - b) < AUTO_NEAR), last = W.length - 1;   // the part beside the bus is the part of the commute
    Object.assign(f, as(W[0]), { commute: way && (bus || !last) }); return W.slice(1).map((w, i) => ({ id: 'a' + w.st, kind: f.kind, commute: way && !bus && i + 1 === last, ...as(w) })); }
  Object.assign(f, { secs: Math.min(f.secs, Math.max(300, n / STEP_MIN * 78)), hcSteps: Math.round(n), cut: true }); return [];
}
// Walks saved too long before 1.0.61 (his decision of 2026-12-28: correct them, but ask first and show the old and the new length). Only ones Android noticed, without a route, that took more than twice what their distance needs.
const tooLong = (a) => !!a.auto && !a.gps && !a.virt && !a.tmOk && !!FOOT[a.kind] && a.km > 0 && a.secs >= 1800 && Fit.active(a) < 0.5 * a.secs;
const longOnes = () => D.acts.filter(tooLong).sort((x, y) => y.ts - x.ts);
function vLong() { const L = longOnes(), a = L[0]; if (!a) return ''; const m = (s) => num(Math.round(s / 60)) + ' ' + t('uMin');
  return `<div class="card col c-sun" id="longCard" style="gap:10px"><b>${t('longT')}</b><div style="line-height:1.7">${tf('longP', { d: new Date(a.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }), h: hhmm(new Date(a.ts)), k: num(a.km, 1), a: m(a.secs), b: m(Fit.active(a)) })}</div>
   <div class="row wrap" style="gap:8px"><button class="btn sm" data-a="long-fix" data-v="${esc(a.id)}" ${S.longBusy ? 'disabled' : ''}>${tf('longYes', { b: m(Fit.active(a)) })}</button><button class="btn sm soft" data-a="long-keep" data-v="${esc(a.id)}">${t('longNo')}</button>${L.length > 1 ? `<span class="mut">${tf('longMore', { n: num(L.length - 1) })}</span>` : ''}</div></div>`; }
async function longFix(id) { const a = D.acts.find((x) => String(x.id) === id); if (!a || S.longBusy) return; const s = Math.round(Fit.active(a)), q = (D.cloud.queue || []).find((x) => x.client_id === String(a.id));
  S.longBusy = 1; render(true); try { if (q) q.seconds = s; else if (Cloud.enabled && D.cloud.uid) await Cloud.patchAct(a.id, { seconds: s }); a.secsWas = a.secs; a.secs = s; a.end = a.ts + s * 1000; a.tmOk = 1; save(); toast(t('longOk')); } catch (e) { toast(t(e.network ? 'netErr' : 'cloudErr')); } S.longBusy = 0; render(true); }   // the server first: what a Guardian sees and what I see stay the same
// how much of a way its recordings cover, 0 to 1
const covered = (f, L) => { const en = f.ts + f.secs * 1000; return sum(L || [], (x) => Math.max(0, Math.min(x.end, en) - Math.max(x.start, f.ts))) / Math.max(1, en - f.ts); };
async function startAuto(ask) { if (!AutoDet || !D.settings.auto) return false; try { await AutoDet.start({ ask: !!ask }); S.autoOn = true; return true; } catch (e) { S.autoOn = false; return false; } }
// Which way does each recording belong to? The phone starts a new recording after every stop, so one ride can have several (1.0.47: the second one was counted as a ride of its own).
// Of the same kind: the way it lies over most, or the nearest one within three minutes. Of another kind: only when at least half of it lies inside.
function tracksOf(found, tracks) {
  const by = new Map();
  for (const tr of tracks) { let best = null, most = -Infinity;
    for (const f of found) { const en = f.ts + f.secs * 1000, ov = Math.min(en, tr.end) - Math.max(f.ts, tr.start), v = ov + (f.kind === tr.kind ? 1e9 : 0);
      if ((f.kind === tr.kind ? ov >= -AUTO_GAP : ov > 0 && ov >= (tr.end - tr.start) / 2) && v > most) { most = v; best = f; } }
    if (best) by.set(best, (by.get(best) || []).concat(tr)); }
  by.forEach((L) => L.sort((a, b) => a.start - b.start)); return by;
}
// The app starts and comes back at nearly the same moment: the second question waits for the first one, or everything would be saved twice.
let pulling = null;
function pullAuto() { return pulling || (pulling = pullOnce().finally(() => { pulling = null; })); }
async function pullOnce() {
  if (!AutoDet) return; let ev = []; try { ev = (await AutoDet.getEvents()).events || []; } catch (e) { return; }
  const r = autoSegments(ev, D.autoSeen, D.acts), del = new Set(D.autoDel || []); r.found = r.found.filter((f) => !del.has(f.id));
  let tracks = []; if (D.settings.autoGps) { try { tracks = (await AutoDet.getTracks()).tracks || []; } catch (e) { tracks = []; } }
  // begun by the steps, and then Android spoke after all: its beginning is the late one, so the recording is kept and waits for the steps
  const lateT = tracks.filter((x) => x.late); if (lateT.length) r.found = r.found.filter((f) => !lateT.some((x) => x.kind === f.kind && x.start < f.ts + f.secs * 1000 && x.end > f.ts));
  // first the time out of the steps, then the recordings: so each part gets its own. What was measured for most of its time stays as it is.
  const ride = autoPieces(ev, 0).L.filter((g) => g.k === 'vehicle' || g.k === 'bike').map((g) => [g.st, g.en]), trim = async (L) => { for (const f of L) if (!f.cut) r.found.push(...(await trimWalk(f, ride)).filter((x) => !del.has(x.id))); r.found.sort((x, y) => x.ts - y.ts); };
  { const was = tracksOf(r.found, tracks); await trim(r.found.filter((f) => covered(f, was.get(f)) < 0.6)); }
  const used = new Set(), mine = tracksOf(r.found, tracks), within = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
  mine.forEach((L, f) => { L.forEach((tr) => used.add(tr.name));
    const en = f.ts + f.secs * 1000, first = L[0], end = Math.max(...L.map((x) => x.end)), g = trackToAct({ kind: f.kind, start: first.start, end, pts: [].concat(...L.map((x) => x.pts || [])) });   // over a stop the straight line counts
    if (g.km < 0.1 || g.n <= 3) return;   /* n = before simplifying: a straight road leaves only two points */
    const st = Math.max(f.ts, first.start), en2 = Math.min(en, end), cover = covered(f, L);
    if (cover >= 0.6) Object.assign(f, { gps: true, km: g.km, pts: g.pts, ts: st, secs: Math.max(60, (en2 - st) / 1000) });   // time and distance of the same, measured part
    else Object.assign(f, { pts: g.pts, half: true }); });
  // a recording without a matching detection (Android missed the end) still becomes a suggestion
  for (const tr of tracks) { if (used.has(tr.name) || Date.now() - tr.end < 120e3) continue; used.add(tr.name);
    if (tr.late && Date.now() - tr.end < 21 * 6e4) { used.delete(tr.name); continue; }   // begun by the steps (1.0.56): its first minutes are read out of the steps, and those are only looked at 20 minutes after the end
    const g = trackToAct(tr), busy = D.acts.concat(D.inbox).some((a) => a.ts < tr.end && (a.end || a.ts + a.secs * 1000) > tr.start);
    if (!busy && g.km >= 0.3 && g.secs >= 300) r.found.push({ id: 't' + tr.start, kind: tr.kind, ts: tr.start, secs: g.secs, gps: true, km: g.km, pts: g.pts, commute: false }); }
  for (const n of used) AutoDet.deleteTrack({ name: n }).catch(() => {});
  if (tracks.length) AutoDet.clearTracksBefore({ t: Date.now() - 2 * 864e5 }).catch(() => {});
  try { const L = await walksOfSteps(ev, r.found); r.found.push(...L.filter((f) => !del.has(f.id))); } catch (e) {}
  await trim(r.found.slice());   // a recording that was there but of no use
  for (const f of r.found) {
    if (f.kind !== 'bike' && !f.gps && !f.sw && !f.kmMix && !f.cut) { const n = await autoSteps(f.ts, f.ts + f.secs * 1000); if (n > 0 && n / (f.secs / 60) < 220) { f.hcSteps = n; delete f.guess; } }
    const fe = f.ts + f.secs * 1000, same = D.inbox.find((x) => x.kind === f.kind && within(f.ts, fe, x.ts, x.ts + x.secs * 1000) > 1000);   // told again, while something before it has no end yet: only what came after is new
    if (same) { const more = fe - same.ts - same.secs * 1000; if (more > AUTO_GAP) { const k0 = autoKm(same); if (same.gps || same.half || same.hcSteps) Object.assign(same, { gps: false, half: true, kmMix: k0 + AUTO_SPEED[f.kind] * more / 36e5 }); same.secs += more / 1000; } continue; }
    const prev = D.inbox.find((x) => x.kind === f.kind && f.ts - (x.ts + x.secs * 1000) < AUTO_GAP && f.ts >= x.ts);   // continues one already waiting
    if (prev) { const k0 = autoKm(prev), k1 = autoKm(f), by = (x, k) => x.hcSteps || Math.round(k * 1000 / (STRIDE[f.kind] * (D.profile.sex === 'f' ? 0.93 : 1)));
      if (STRIDE[f.kind] && !prev.hcSteps !== !f.hcSteps) { const guess = !!(prev.guess || f.guess || !(prev.hcSteps ? f : prev).gps), n0 = by(prev, k0), n1 = by(f, k1); Object.assign(prev, { hcSteps: n0, guess }); f.hcSteps = n1; }   // steps known of only one of the two: the other keeps its distance
      prev.secs = (fe - prev.ts) / 1000; prev.commute = prev.commute || f.commute; const all = prev.gps && f.gps; prev.pts = (prev.pts || []).concat(f.pts || []); if (all) prev.km = k0 + k1; else if (prev.gps || f.gps || prev.half || f.half) { prev.gps = false; prev.half = true; prev.kmMix = k0 + k1; }   /* partly measured: the distance is an estimate, the map stays */ if (f.hcSteps) prev.hcSteps = (prev.hcSteps || 0) + f.hcSteps; }
    else if (autoKm(f) >= TINY_AUTO && !D.inbox.some((x) => x.id === f.id)) D.inbox.push(f);   // a few steps around the house are steps, not a walk
  }
  D.autoSeen = r.seen;
  if (D.settings.autoSave && D.inbox.length) { D.inbox = D.inbox.filter((f) => autoKm(f) >= TINY_AUTO); const n = D.inbox.length; D.inbox.splice(0).forEach(saveDetected); checkMissions(); checkBadges(); S.autoSavedN = (S.autoSavedN || 0) + n; if (n && window.Tree) setTimeout(() => Tree.react('saved'), 800); }
  save(); seenBar('detected'); if (r.seen) AutoDet.clearBefore({ t: r.seen - 864e5 }).catch(() => {});
  if (r.found.length && S.screen === 'home') render(true);
}
function saveDetected(f) {
  const km = autoKm(f);
  const a = { id: f.id, kind: f.kind, km, secs: f.secs, co2: 0, ts: f.ts, end: f.ts + f.secs * 1000, auto: true, est: (!f.hcSteps || !!f.guess) && !f.gps, gps: !!f.gps, commute: !!f.commute, ...(f.sw ? { sw: true } : {}), gain: 0,
    steps: f.kind === 'bike' ? 0 : (f.hcSteps || Math.round(km * 1000 / (STRIDE[f.kind] || 0.76))), pts: simplify(f.pts || []) };
  D.acts.push(a); keepRoutes([a]); addPoints(Math.round(km * PTS_PER_KM[f.kind])); if (Cloud.enabled) Cloud.queue(a); save();
}
