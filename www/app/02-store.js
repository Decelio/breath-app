// what is too big for the small storage of a web page: photos and routes (IndexedDB), the backup file, GPX files
// Until 1.0.28 routes lived inside D in localStorage (5 MB for everything): when it was full, all routes but the last 20 were thrown away.
// Now D keeps only the short facts of an activity (a.rt = "its route is in the store"); a.pts is there in memory, but save() never writes it again.
const Pics = (() => { let db = null; const open = () => db || (db = new Promise((ok) => { try { const r = indexedDB.open('breath-pics', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } }));
  const run = async (mode, f) => { const d = await open(); if (!d) return null; return new Promise((ok) => { try { const r = f(d.transaction('p', mode).objectStore('p')); r.onsuccess = () => ok(r.result === undefined ? null : r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } }); };
  return { put: (k, v) => run('readwrite', (q) => q.put(v, k)), get: (k) => run('readonly', (q) => q.get(k)), del: (k) => run('readwrite', (q) => q.delete(k)), clear: () => run('readwrite', (q) => q.clear()),
    putAll: async (L) => { const d = await open(); if (!d) return false; return new Promise((ok) => { try { const x = d.transaction('p', 'readwrite'), q = x.objectStore('p'); L.forEach(([k, v]) => q.put(v, k)); x.oncomplete = () => ok(true); x.onerror = x.onabort = () => ok(false); } catch (e) { ok(false); } }); },
    getAll: async (K) => { const d = await open(), o = new Array(K.length).fill(null); if (!d) return o; return new Promise((ok) => { try { const x = d.transaction('p', 'readonly'), q = x.objectStore('p'); K.forEach((k, i) => { const r = q.get(k); r.onsuccess = () => { o[i] = r.result || null; }; }); x.oncomplete = () => ok(o); x.onerror = x.onabort = () => ok(o); } catch (e) { ok(o); } }); } }; })();
const unsaved = (a, p) => Object.defineProperty(a, 'pts', { value: p, writable: true, configurable: true, enumerable: false });
// all or nothing: marked as stored only after the phone has really written them
async function keepRoutes(L) { L = L.filter((a) => a.pts && a.pts.length && !a.rt); if (!L.length || !await Pics.putAll(L.map((a) => ['r' + a.id, a.pts]))) return false; L.forEach((a) => { a.rt = 1; unsaved(a, a.pts); }); save(); return true; }
// one route, now: somebody opens the share page before all routes are read, or reading failed the first time
async function routeNow(a) { for (const x of a && a.list ? a.list : a ? [a] : []) if (x.rt && !(x.pts || []).length) { const p = await Pics.get('r' + x.id).catch(() => null); if (p && p.length) unsaved(x, p); } }
async function loadRoutes() {
  const L = D.acts.filter((a) => a.rt && !a.pts); L.forEach((a) => unsaved(a, []));
  if (L.length) { const R = await Pics.getAll(L.map((a) => 'r' + a.id)); L.forEach((a, i) => { if (R[i]) unsaved(a, R[i]); }); }
  await keepRoutes(D.acts); if (L.length && D.profile.onboarded && S.screen !== 'track') render(true);
}

// ---------- backup: one file with everything, made and read only on this phone ----------
const fileDay = () => new Date().toISOString().slice(0, 10);
async function shareFile(name, text, type) {
  if (native && FS && Share) { const w = await FS.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' }); try { await Share.share({ title: name, files: [w.uri], dialogTitle: name }); } catch (e) { /* closed */ } return; }
  const f = new File([text], name, { type }); if (WEBAPP && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { /* closed */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function backupText() { const c = JSON.parse(JSON.stringify(D)); delete c.cloud; delete c.daily; delete c.stat; delete c.stDel; c.reports.forEach((r) => { delete r.photo; delete r.thumb; }); c.acts.forEach((a, i) => { const p = D.acts[i].pts; if (p && p.length) a.pts = p; delete a.rt; delete a.photos; }); return JSON.stringify({ breath: 1, version: VERSION, saved: new Date().toISOString(), data: c }); }
// Adds what is missing and never takes anything away: safe to use on a phone that already has walks.
async function restoreBackup(text) {
  const j = JSON.parse(text), b = j && j.breath === 1 ? j.data : j; if (!b || !Array.isArray(b.acts)) throw new Error('not_breath');
  const has = new Set(D.acts.map((a) => String(a.id))), okNum = (v) => typeof v === 'number' && isFinite(v) && v >= 0;
  const add = b.acts.filter((a) => a && a.id != null && !has.has(String(a.id)) && KIND_IDS.includes(a.kind) && okNum(a.km) && okNum(a.secs) && okNum(a.ts) && !tinyAct(a)).map((a) => { const o = {}; for (const k of ['id', 'kind', 'km', 'secs', 'ts', 'end', 'steps', 'gain']) if (okNum(a[k]) || (k === 'id' && /^[\w-]{1,60}$/.test(a.id)) || k === 'kind') o[k] = a[k];
    for (const k of ['est', 'gps', 'auto', 'commute', 'sim', 'half', 'sw']) if (a[k]) o[k] = true; if (a.title) o.title = String(a.title).slice(0, 40); if (['car', 'pt', 'none', 'no'].includes(a.car)) o.car = a.car; o.co2 = carCo2(o);
    if (Array.isArray(a.pts)) o.pts = a.pts.filter((p) => Array.isArray(p) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180).map((p) => [+p[0], +p[1], okNum(p[2]) ? p[2] : 0]); return o; }).filter((a) => a.id != null);
  D.acts = D.acts.concat(add).sort((x, y) => x.ts - y.ts);
  const day = /^\d{4}-\d{2}-\d{2}$/; for (const [k, v] of Object.entries(b.stepHist || {})) if (day.test(k) && okNum(v) && v < 200000 && k !== today()) D.stepHist[k] = Math.max(D.stepHist[k] || 0, Math.round(v));
  for (const m of ['goalDays', 'shielded', 'wet']) for (const k of Object.keys(b[m] || {})) if (day.test(k)) D[m][k] = D[m][k] || 1;
  for (const [k, v] of Object.entries(b.badges || {})) if (/^\w{1,20}$/.test(k) && !D.badges[k]) D.badges[k] = okNum(v) ? v : 1;
  if (okNum(b.points)) D.points = Math.max(D.points, Math.round(b.points)); if (!D.profile.name && b.profile && b.profile.name) D.profile.name = String(b.profile.name).slice(0, 24);
  save(); await keepRoutes(D.acts); return add.length;
}
const xml = (s) => String(s).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
// the open format every map and sport app reads; times between the points are worked out from the speed
function gpxText(a) { const P = a.pts || []; let tm = 0; const tt = [0]; for (let i = 1; i < P.length; i++) { tm += hav({ la: P[i - 1][0], lo: P[i - 1][1] }, { la: P[i][0], lo: P[i][1] }) / Math.max(0.3, P[i][2] || 1.4); tt.push(tm); } const f = a.secs / Math.max(1, tm);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Breath" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${xml(a.title || t(a.kind))}</name><type>${xml(a.kind)}</type><trkseg>\n${P.map((p, i) => `<trkpt lat="${p[0]}" lon="${p[1]}"><time>${new Date(a.ts + tt[i] * f * 1000).toISOString()}</time></trkpt>`).join('\n')}\n</trkseg></trk>\n</gpx>\n`; }
const backIn = document.createElement('input'); backIn.type = 'file'; backIn.accept = '.json,application/json,text/plain,*/*'; backIn.style.display = 'none'; document.body.appendChild(backIn);
backIn.addEventListener('change', async () => { const f = backIn.files && backIn.files[0]; backIn.value = ''; if (!f) return; try { const n = await restoreBackup(await f.text()); toast(n ? tf('bkDone', { n: num(n) }) : t('bkNone')); haptic('success'); render(true); } catch (e) { toast(t('bkBad')); } });
