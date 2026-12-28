// The way as a film for sharing (1.0.42, his wish of 2026-12-26): 'live' = the line grows on the map, 'fly' = the camera follows it over the 3D map. Made by film.js on this phone.
// Only the private route is ever shown (actPriv: start, end and zones are cut). S.share.vid = { live|fly: { url, size } }, S.share.mk = { k, p, stop } while one is made.
const FILM = { live: { base: 'map', fps: 30, s: 7, tail: 1.8 }, fly: { base: 'map3', fps: 24, s: 9, tail: 2.6 }, city: { base: 'city3', fps: 24, s: 9, max: 18, tail: 2.6 } };   // city (1.0.47): low over the streets, between the buildings
const PCT = () => (D.lang === 'fa' ? '٪' : '%');
const canFilm = (a) => typeof VideoEncoder !== 'undefined';
const ease = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), clamp1 = (x, a, b) => Math.max(a, Math.min(b, x));
// the route as one line with the metres walked so far; at(f) = the place after the share f of the way
function filmPath(segs) { let P = segs.flat().map((p) => ({ la: p[0], lo: p[1] })); const k = Math.ceil(P.length / 1600); if (k > 1) P = P.filter((p, i) => i % k === 0 || i === P.length - 1);
  const M = [0]; for (let i = 1; i < P.length; i++) M.push(M[i - 1] + hav(P[i - 1], P[i])); const L = M[M.length - 1] || 1;
  const at = (f) => { const m = clamp1(f, 0, 1) * L; let lo = 0, hi = M.length - 1; while (hi - lo > 1) { const q = (lo + hi) >> 1; if (M[q] <= m) lo = q; else hi = q; } const s = hi > lo ? (m - M[lo]) / Math.max(1e-9, M[hi] - M[lo]) : 0, a = P[lo], b = P[hi] || a; return { la: a.la + (b.la - a.la) * s, lo: a.lo + (b.lo - a.lo) * s, i: lo }; };
  return { P, M, L, at }; }
// where the camera stands in each picture: calm turns, a look ahead, and at the end the whole way
function flyCams(R, n, fps, run, zoom) { const C = [], win = Math.max(90, R.L * 0.05) / R.L; let last = null;
  for (let i = 0; i < n; i++) { const f = ease(i / run) * 0.35 + clamp1(i / run, 0, 1) * 0.65, h = R.at(f), a = R.at(f - win), b = R.at(f + win); let br = Math.atan2((b.lo - a.lo) * Math.cos(h.la * Math.PI / 180), b.la - a.la) * 180 / Math.PI; if (last != null) while (br - last > 180) br -= 360; if (last != null) while (br - last < -180) br += 360; last = br; C.push({ f, la: h.la, lo: h.lo, br }); }
  const w = Math.round(fps * 0.9), soft = (k) => C.map((c, i) => { let s = 0, q = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { const g = 1 - Math.abs(j - i) / (w + 1); s += C[j][k] * g; q += g; } return s / q; });
  const la = soft('la'), lo = soft('lo'), br = soft('br'); return C.map((c, i) => ({ f: c.f, la: la[i], lo: lo[i], br: br[i], zoom, out: ease((i - run) / (fps * 1.7)) })); }
async function filmMake(k) { const s = S.share, a = s && findAct(s.id), F = FILM[k]; if (!a || !F || s.mk) return; const segs = actPriv(a).segs; if (!segs.length) return;
  const mk = s.mk = { k, p: 0, stop: false }, gone = () => mk.stop || S.share !== s; filmState(); let film = null, done = false;
  try { const u = await filmDraw(a, s, k, segs, F, gone, (p) => { mk.p = p; filmState(); }, (m) => { film = m; }); if (gone()) return; s.vid = s.vid || {}; if (s.vid[k]) URL.revokeObjectURL(s.vid[k].url); s.vid[k] = { url: URL.createObjectURL(u), size: u.size }; done = true; haptic('success'); }
  catch (e) { const m = String(e && e.message); if (m !== 'stopped') { S.filmErr = m.slice(0, 160); toast(t(m === 'no_encoder' ? 'vidNo' : m === 'no_map' ? 'mapFallback' : 'vidErr')); } }
  finally { if (film) film.close(); if (s.mk === mk) s.mk = null; if (S.share === s) { const to = s.after; s.after = ''; render(true); shSnap(s.tpl); if (done && to) { if (native && !document.hidden && s.tpl === k) sendShare(to); else toast(t('vidReady')); } } } }
// the number of this moment under the title: kilometres, time and climb grow, the pace stays
function filmNums(a, keys, f) { return keys.map((k) => k === 'pace' ? shareParts(a, { pace: true })[0] : shareParts(Object.assign({}, a, { km: k === 'km' ? Math.max(0.001, a.km * f) : a.km, secs: Math.max(1, a.secs * f), gain: Math.max(1, Math.round((a.gain || 0) * f)), co2: Math.max(1e-6, (a.co2 || 0) * f), steps: Math.max(1, Math.round((a.steps || 0) * f)) }), { [k]: true })[0]).filter(Boolean); }
// what one film and a film of many ways share: the canvas, the letters, the shadow with title and name, the moving point
async function filmStage(a, s, k) {
  const W = 1080, H = s.fmt === 'story' ? 1920 : 1344, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), story = s.fmt === 'story';
  try { await Promise.all(['900 60px Nunito', '700 30px Nunito', '900 60px Vazirmatn', '700 30px Vazirmatn'].map((f) => document.fonts.load(f, 'aب۱'))); } catch (e) { /* the phone's letters */ }
  logoIm = logoIm || await loadImg('logo.png', 3000, true); 
  let keys = SHARE_ST.filter((q) => s.st[q] && shareParts(a, { [q]: true }).length).slice(0, 3); if (!keys.length) keys = ['km'];
  const px = story ? 88 : 78, foot = story ? 250 : 74, y0 = H - foot - 44 - statH(keys.length, px), T = y0 - 170;
  // everything that stands still, drawn once
  const still = document.createElement('canvas'); still.width = W; still.height = H; { const q = still.getContext('2d'), rtl = D.lang === 'fa'; const g = q.createLinearGradient(0, T - 110, 0, H); g.addColorStop(0, 'rgba(9,32,22,0)'); g.addColorStop(0.4, 'rgba(9,32,22,.74)'); g.addColorStop(1, 'rgba(9,32,22,.95)'); q.fillStyle = g; q.fillRect(0, T - 110, W, H - T + 110);
    if (k !== 'live') { const g2 = q.createLinearGradient(0, 0, 0, H * 0.26); g2.addColorStop(0, 'rgba(214,232,224,.95)'); g2.addColorStop(1, 'rgba(214,232,224,0)'); q.fillStyle = g2; q.fillRect(0, 0, W, H * 0.26); }
    cText(q, actWhen(a), 72, y0 - 112, 700, 32, 'rgba(255,255,255,.8)', 'start', W - 144); cText(q, (s.title == null ? actTitle(a) : s.title).trim(), 72, y0 - 34, 900, story ? 68 : 60, '#fff', 'start', W - 144);
    q.font = cFont(900, 42); q.direction = 'ltr'; const bw = q.measureText('Breath').width, l = rtl ? 72 : W - 72 - bw - 66, by = H - foot - 6; if (logoIm) { q.save(); rr(q, l, by - 41, 52, 52, 15); q.clip(); q.drawImage(logoIm, l, by - 41, 52, 52); q.restore(); } q.textAlign = 'left'; q.fillStyle = '#fff'; q.fillText('Breath', l + 66, by);
    q.font = '600 18px sans-serif'; q.textAlign = 'center'; q.fillStyle = 'rgba(255,255,255,.62)'; q.fillText('OpenFreeMap · © OpenStreetMap', W / 2, H - (story ? 200 : 20)); }
  const dot = (p, i, cl) => { const b = 1 + 0.12 * Math.sin(i / FILM[k].fps * 5); x.beginPath(); x.arc(p[0], p[1], 34 * b, 0, 7); x.globalAlpha = 0.25; x.fillStyle = cl || '#1F9D5B'; x.fill(); x.globalAlpha = 1; x.beginPath(); x.arc(p[0], p[1], 21, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(p[0], p[1], 14, 0, 7); x.fillStyle = cl || '#1F9D5B'; x.fill(); };
  return { W, H, c, x, story, keys, px, y0, T, still, dot }; }
async function filmDraw(a, s, k, segs, F, gone, onp, keep) {
  if (a.list) return filmMany(a, s, k, F, gone, onp, keep);
  const { W, H, c, x, story, keys, px, y0, T, still, dot } = await filmStage(a, s, k), R = filmPath(segs), fps = F.fps, city = k === 'city', secs = city ? clamp1(R.L / 330, F.s, Math.max(F.s, F.max)) : F.s, run = Math.round(secs * fps), n = run + Math.round(F.tail * fps), col = SHARE_COL[s.col] || SHARE_COL.orange;
  const front = (f) => { x.drawImage(still, 0, 0); statRow(x, filmNums(a, keys, f), y0 + 8, px, '#fff', 'rgba(255,255,255,.8)'); };
  let draw;
  if (k === 'live') { const top = story ? 230 : 40, B = await BMap.snap({ w: W, h: H, look: s.map === 'topo' ? 'topo' : s.map, segs: [R.P.map((p) => [p.la, p.lo])], pts: R.P.map((p) => [p.la, p.lo]), box: { x: 0, y: top, w: W, h: T - top - 70 }, pad: 80 }); if (!B) throw new Error('no_map'); const Q = B.segs[0];
    const back = document.createElement('canvas'); back.width = W; back.height = H; const q = back.getContext('2d'); q.drawImage(B.canvas, 0, 0); paintLine(q, [Q], { w: 9, color: 'rgba(23,35,26,.26)' });
    draw = (i) => { const f = ease(i / run), h = R.at(f), m = Q.slice(0, h.i + 1), e = Q[h.i], z = Q[h.i + 1] || e, u = (f * R.L - R.M[h.i]) / Math.max(1e-9, (R.M[h.i + 1] || R.M[h.i] + 1) - R.M[h.i]), p = [e[0] + (z[0] - e[0]) * clamp1(u, 0, 1), e[1] + (z[1] - e[1]) * clamp1(u, 0, 1)]; m.push(p); x.drawImage(back, 0, 0); paintLine(x, [m], { w: 15, color: col, casing: s.col === 'white' ? 'rgba(23,35,26,.7)' : '#fff', cw: 11, ends: f >= 1 }); if (f < 1) dot(p, i); front(f); }; }
  else { const zoom = clamp1(Math.log2(78271 * Math.cos(R.P[0].la * Math.PI / 180) / (R.L / secs / (city ? 300 : 210))), city ? 14.9 : 13.2, city ? 16.7 : 16.4), C = flyCams(R, n, fps, run, zoom).map((c) => (city ? Object.assign(c, { pitch: 58 }) : c)), M = await BMap.film({ w: W, h: H, look: city ? 'city' : 'std', pts: R.P, color: col, casing: s.col === 'white' ? '#17231A' : '#fff', top: story ? 200 : 60, bottom: H - T }); if (!M) throw new Error('no_map'); keep(M);
    // a phone that needs too long for one picture of the flight gets the 3D map with a camera that stands still, made in the time of the flat film (1.0.43)
    let every = 1; await M.at(C[0], 4000); { const t0 = performance.now(), px = document.createElement('canvas').getContext('2d'); for (const j of [2, 4]) { await M.at(C[j], 700); px.drawImage(M.canvas(), 0, 0, 1, 1); px.getImageData(0, 0, 1, 1); } S.filmMs = Math.round((performance.now() - t0) / 2); if (city && S.filmMs > MANY.slow1 && S.filmMs < MANY.slow1 * 1.7) every = 2; else if (S.filmMs > MANY.slow1) { M.close(); return filmMany(Object.assign({}, a, { list: [a], by: { [a.kind]: a.km }, n: 1, from: a.ts, to: a.ts, title: actTitle(a) }), s, k, F, gone, onp, keep, true); } }
    for (let i = 0; i < n && !gone(); i += Math.round(fps * 0.75)) { await M.at(C[i], 2500); onp(i / n * 0.12); }   // the pieces of the map first, so that the film does not show empty ground
    draw = async (i) => { if (i % every && i < n - 1) return;   /* a slow phone: every second picture stands twice as long */ await M.at(C[i], 700); x.drawImage(M.canvas(), 0, 0, W, H); const h = R.at(C[i].f), p = M.project(h.la, h.lo); if (C[i].f < 1 || C[i].out < 1) dot(p, i); front(C[i].f); }; }
  return Film.make({ w: W, h: H, fps, q: city ? 0.26 : 0, n, canvas: c, draw, stop: gone, onp: (p) => onp(k !== 'live' ? 0.12 + p * 0.88 : p) }); }
// the part of the share page that belongs to a film: a play button, the progress, then the film itself
function vFilm(k) { const s = S.share; if (s.note[k] === 'mapFallback') return ''; const v = (s.vid || {})[k], m = s.mk && s.mk.k === k ? s.mk : null; if (v) return `<video src="${v.url}" autoplay muted loop playsinline aria-label="${t('tp_' + k)}"></video>`;
  return m ? `<span class="sh-make" role="status"><b id="shPct">${num(Math.round(m.p * 100))}${PCT()}</b><i><u id="shBar" style="width:${m.p * 100}%"></u></i><button class="btn sm soft" data-a="film-stop">${t('cancel')}</button></span>` : `<button class="sh-play" data-a="film-go" data-v="${k}" ${s.mk ? 'disabled' : ''}>${ic('play', 30)}<span>${t('vidMake')}</span></button>`; }
function filmState() { const s = S.share, m = s && s.mk; if (!m) return; const b = document.getElementById('shPct'), w = document.getElementById('shBar'); if (b) { b.textContent = num(Math.round(m.p * 100)) + PCT(); w.style.width = m.p * 100 + '%'; } else { render(true); shSnap(s.tpl); } }
// a tap on Instagram, WhatsApp, save … before the film is there: it is made first and then goes out by itself (1.0.47)
function filmThen(to) { const s = S.share; if (!FILM[s.tpl] || filmReady(s) || (s.mk && s.mk.k !== s.tpl)) return false; s.after = to; toast(t('vidThen')); if (!s.mk) filmMake(s.tpl); return true; }
const filmCan = (s) => !!FILM[s.tpl] && !!s.img[s.tpl] && s.note[s.tpl] !== 'mapFallback' && !(s.mk && s.mk.k !== s.tpl);
const filmReady = (s) => FILM[s.tpl] ? !!((s.vid || {})[s.tpl]) : !!s.img[s.tpl];
