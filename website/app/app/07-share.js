// share pictures, the share studio, sending cards
// ---------- what can be shared: one activity, a part of one, or several together ----------
// Parts and sums live only in memory (S.virt) and look like an ordinary activity to the share studio and to posts.
S.virt = {}; let virtN = 0;
const findAct = (id) => S.virt[id] || D.acts.find((a) => a.id === id);
// the private (start, end and zones hidden) route of an activity; a part never shows more than the whole would
function actPriv(a, hm) {
  if (a.list) { const L = a.list.map((x) => privateRoute(x.pts || [], hm)); return { segs: L.flatMap((x) => x.segs), byAct: L.map((x, i) => ({ id: a.list[i].id, kind: a.list[i].kind, segs: x.segs })).filter((x) => x.segs.length), kinds: L.flatMap((x, i) => x.segs.map(() => a.list[i].kind)), hidden: L.some((x) => x.hidden) && !L.some((x) => x.segs.length), cut: L.some((x) => x.cut) }; }
  return privateRoute(a.pts || [], hm, null, a.range); }
function combineActs(list, title) { list = list.slice().sort((x, y) => x.ts - y.ts); if (!list.length) return null; if (list.length === 1 && !title) return list[0];
  const by = {}; list.forEach((a) => { by[a.kind] = (by[a.kind] || 0) + a.km; }); const kind = Object.keys(by).sort((x, y) => by[y] - by[x])[0], id = 'v' + (++virtN);
  return (S.virt[id] = { id, virt: true, list, kind, by, title: title || '', n: list.length, km: sum(list, (a) => a.km), secs: sum(list, (a) => a.secs || 0), co2: sum(list, (a) => a.co2 || 0), gain: Math.round(sum(list, (a) => a.gain || 0)), steps: sum(list, (a) => a.steps || 0),
    est: list.some((a) => a.est), ts: list[list.length - 1].ts, from: list[0].ts, to: list[list.length - 1].ts, pts: list.flatMap((a) => a.pts || []) }); }
function partAct(a, f0, f1) { const P = a.pts || [], cum = [0], tm = [0]; if (P.length < 8) return a;
  for (let i = 1; i < P.length; i++) { const d = hav({ la: P[i - 1][0], lo: P[i - 1][1] }, { la: P[i][0], lo: P[i][1] }); cum.push(cum[i - 1] + d); tm.push(tm[i - 1] + d / Math.max(0.3, P[i][2] || 1.4)); }
  const T = cum[cum.length - 1], at = (f) => { let i = cum.findIndex((c) => c >= f * T); return i < 0 ? P.length - 1 : i; }, i0 = at(f0), i1 = Math.max(i0 + 1, at(f1)), kf = (cum[i1] - cum[i0]) / Math.max(1, T), tf2 = (tm[i1] - tm[i0]) / Math.max(1, tm[tm.length - 1]), id = 'part';
  return (S.virt[id] = Object.assign({}, a, { id, pts: P, virt: true, part: true, base: a.id, range: [i0, i1], km: a.km * kf, secs: a.secs * tf2, co2: a.co2 * kf, steps: Math.round((a.steps || 0) * kf), gain: Math.round((a.gain || 0) * kf) })); }
const rangeActs = (k) => { const n = new Date(), from = k === 'today' ? dayStart(0) : k === 'week' ? dayStart(6) : monthStart(); return D.acts.filter((a) => a.ts >= from); };
const actName = (a) => (a.title && !a.part ? a.title : a.list && a.n > 1 ? tf('cardActsN', { n: num(a.n) }) : a.part ? tf('partOf', { k: t(a.kind) }) : t(a.kind));

// ---------- share studio (1.0.21) ----------
// One place for everything: swipe through finished pictures, change what you like, then choose where it goes.
// Pictures: map, 3D map, night, poster, your own photo, the sapling's meadow, and two see-through stickers.
const SHARE_ST = ['km', 'time', 'pace', 'gain', 'co2', 'steps', 'pts'];
const SHARE_COL = { multi: '', orange: '#FC6A2C', green: '#1FA35B', white: '#FFFFFF', dark: '#17231A', speed: '' };
const MAP_ST = { std: 1, light: 1, dark: 1, topo: 1 };
const CLEAR = { sticker: 1, route: 1 };
function shareTpls(a) { const seg = actPriv(a).segs.length > 0, mp = seg && mapsOn() && !isYoung();
  return [].concat(mp ? ['map', ...(canFilm(a) ? ['live', 'fly', ...(a.list ? [] : ['city'])] : []), 'map3', 'night'] : [], seg ? ['poster'] : ['meadow', 'poster'], ['photo'], seg ? ['meadow'] : [], ['sticker'], seg ? ['route'] : []); }
function shareOpts() { const o = D.settings.share || {};
  return { fmt: o.fmt === 'story' ? 'story' : 'post', st: Object.assign({ km: true, time: true, pace: true, gain: false, co2: false, pts: false, steps: false }, o.v === 21 ? o.st : null), map: MAP_ST[o.map] && o.map !== 'dark' ? o.map : 'std', col: o.col in SHARE_COL ? o.col : 'orange', gift: o.gift !== false, photo: null, img: {}, pv: {}, note: {}, title: null, tool: '', f0: 0, f1: 1 }; }
// value, unit and a short name, so the picture stays airy
function shareParts(a, st) { const ride = isRide(a.kind), e = approx(a), o = [];
  if (st.km) o.push([e + num(a.km, a.km < 10 ? 2 : 1), t('km'), t('sDist')]);
  if (st.time && a.secs) o.push([clock(a.secs), '', t('time')]);
  if (st.pace && a.km > 0.05 && a.secs && !(a.list && Object.keys(a.by).length > 1)) o.push(ride ? [e + num(a.km / Math.max(1, a.secs) * 3600, 1), t('uKmh'), t('sSpeed')] : [e + paceTxt(a.secs, a.km * 1000), t('uPace'), t('sPace')]);
  if (st.gain && a.gain) o.push([num(a.gain), t('uM'), t('sClimb')]);
  if (st.co2 && a.co2 > 0) o.push([e + (a.co2 >= 1 ? num(a.co2, 1) : num(Math.round(a.co2 * 1000))), a.co2 >= 1 ? 'kg' : 'g', t('sCo2')]);
  if (st.steps && a.steps) o.push([num(a.steps), '', t('shareSteps')]);
  if (st.pts) o.push(['+' + num(Math.round(a.km * PTS_PER_KM[a.kind])), '', t('greenPoints')]);
  return o; }
// "Evening walk", or the name you gave it
function actTitle(a) { if (a.title) return a.title; if (a.list) return tf('cardActsN', { n: num(a.n) }); const h = new Date(a.ts).getHours(); return tf(h < 5 ? 'todNight' : h < 11 ? 'todMorning' : h < 15 ? 'todNoon' : h < 20 ? 'todEve' : 'todNight', { k: t(a.kind) }); }
const actWhen = (a) => a.list ? spanTxt(a) : new Date(a.ts).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' });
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
// Route lines on a picture; the points are already in picture pixels.
function paintLine(x, segs, o) {
  const go = (pp) => { x.beginPath(); pp.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); };
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  const mw = (i) => (o.meta && o.meta[i] ? 0.62 * o.w * o.meta[i].w : o.w);
  if (o.casing) { x.strokeStyle = o.casing; segs.forEach((s, i) => { x.lineWidth = mw(i) + (o.cw || 12); go(s); }); }
  if (o.glow) { x.shadowColor = o.glow; x.shadowBlur = o.blur || 30; }
  x.lineWidth = o.w;
  let si = -1; for (const s of segs) { si++; x.lineWidth = mw(si); const mc = o.meta && o.meta[si] && o.meta[si].c; if (mc || o.color) { x.strokeStyle = mc || o.color; go(s); } else for (let i = 1; i < s.length; i++) { x.strokeStyle = speedColor(s[i][2] || 1.4); go([s[i - 1], s[i]]); } }
  x.restore();
  if (o.ends && segs.length && !o.meta) { const dot = (q, c) => { x.beginPath(); x.arc(q[0], q[1], o.w * 0.95, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(q[0], q[1], o.w * 0.58, 0, 7); x.fillStyle = c; x.fill(); }; const l = segs[segs.length - 1]; dot(segs[0][0], '#1FA35B'); dot(l[l.length - 1], '#17231A'); }
}
const toPx = (segs, f) => segs.map((s) => s.map((p) => { const q = f.P(p[0], p[1]); return [q[0], q[1], p[2]]; }));
const cFont = (w, px) => `${w} ${px}px ${D.lang === 'fa' ? 'Vazirmatn, Nunito' : 'Nunito, Vazirmatn'}, sans-serif`;
// Text that mirrors for Persian: X is measured from the reading start edge.
function cText(x, s, X, Y, w, px, color, align, maxW) {
  const rtl = D.lang === 'fa'; x.font = cFont(w, px); x.fillStyle = color; x.direction = rtl ? 'rtl' : 'ltr';
  x.textAlign = align || 'start'; const W = x.canvas.width;
  let txt = String(s); if (maxW) while (txt.length > 3 && x.measureText(txt).width > maxW) txt = txt.slice(0, -2) + '…';
  x.fillText(txt, rtl ? W - X : X, Y);
}
// Big value, small unit, short name; columns share the width and long values shrink to fit.
function statRow(x, L, y, px, ink, sub, o) { o = o || {}; const W = x.canvas.width, pad = o.pad || 72, cols = L.length === 4 ? 2 : Math.min(3, L.length), cw = (W - 2 * pad) / Math.max(1, cols), rtl = D.lang === 'fa';
  L.forEach(([v, u, l], i) => { const X = pad + (i % cols) * cw, Y = y + Math.floor(i / cols) * (px + 74); let p = px, vw, uw; const us = () => p * 0.42;
    do { x.font = cFont(900, p); vw = x.measureText(v).width; x.font = cFont(700, us()); uw = u ? x.measureText(u).width + p * 0.14 : 0; p -= 2; } while (vw + uw > cw - 18 && p > 26); p += 2;
    if (o.center) { const x0 = X + (cw - vw - uw) / 2; cText(x, v, x0, Y + px, 900, p, ink, 'start'); if (u) cText(x, u, x0 + vw + p * 0.14, Y + px, 700, us(), ink, 'start'); cText(x, l, X + cw / 2, Y + px + 42, 700, 28, sub, 'center', cw - 10); }
    else { cText(x, v, X, Y + px, 900, p, ink, 'start'); if (u) cText(x, u, X + vw + p * 0.14, Y + px, 700, us(), ink, 'start'); cText(x, l, X, Y + px + 42, 700, 28, sub, 'start', cw - 10); } });
  return Math.ceil(L.length / Math.max(1, cols)) * (px + 74); }
const statH = (n, px) => Math.ceil(n / (n === 4 ? 2 : 3)) * (px + 74);
const spanTxt = (a) => { const f = (x) => new Date(x).toLocaleDateString(LOC(), { day: 'numeric', month: 'long' }); return dk(a.from) === dk(a.to) ? new Date(a.to).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }) : f(a.from) + ' – ' + f(a.to); };
async function brandBar(x, y, W, dark) {
  const logo = await loadImg('logo.png', 3000, true);
  x.fillStyle = dark ? 'rgba(255,255,255,.12)' : '#F0FDF4'; rr(x, 60, y, W - 120, 104, 52); x.fill();
  const rtl = D.lang === 'fa', lx = rtl ? W - 76 - 72 : 76;
  if (logo) { x.save(); rr(x, lx, y + 16, 72, 72, 20); x.clip(); x.drawImage(logo, lx, y + 16, 72, 72); x.restore(); }
  cText(x, 'Breath', logo ? 170 : 100, y + 66, 900, 44, dark ? '#fff' : '#15803D', 'start');
  cText(x, 'decelio.com', W - 90, y + 64, 700, 30, dark ? 'rgba(255,255,255,.8)' : '#4B5563', 'end');
}
const treeImg = (mood, z) => Nafi.canvas(mood, z, level());
let logoIm = null;
const sharePal = { deep: '#12382A', paper: '#F4EFE0', ink: '#1C3A2B', leaf: '#CFE8C4' };
// which colour is which type, as a white label on a picture
function kindLegend(x, kinds, y) { let px = 27; const W = x.canvas.width, rtl = D.lang === 'fa', tx = kinds.map((r) => t(r.k) + ' ' + num(r.km, 1) + (kinds.length > 3 ? '' : ' ' + t('km'))), meas = (z) => { x.font = cFont(800, z); return tx.map((s) => x.measureText(s).width + 62); }; let w = meas(px); while (w.reduce((p, q) => p + q, 0) + 22 > W - 60 && px > 15) w = meas(--px); const tot = w.reduce((p, q) => p + q, 0) + 22; let X = (W - tot) / 2 + 24;
    x.fillStyle = 'rgba(255,255,255,.93)'; rr(x, (W - tot) / 2, y - 32, tot, 64, 32); x.fill(); (rtl ? kinds.map((r, i) => i).reverse() : kinds.map((r, i) => i)).forEach((i) => { const dx = rtl ? X + w[i] - 36 : X + 9; x.fillStyle = Routes.kindOf(kinds[i].k); x.beginPath(); x.arc(dx, y, 10, 0, 7); x.fill(); x.font = cFont(800, px); x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = rtl ? 'right' : 'left'; x.fillStyle = '#1C3A2B'; x.fillText(tx[i], rtl ? dx - 20 : dx + 20, y + 9); X += w[i]; }); }
// the middle of the way, m metres to each side: near enough to see the houses
function midWay(segs, m) { const R = filmPath(segs), a = R.L / 2 - m, P = R.P.filter((p, i) => R.M[i] >= a && R.M[i] <= R.L / 2 + m).map((p) => [p.la, p.lo]); return P.length > 1 ? P : segs.flat(); }
async function drawShare(a, o) {
  if (FILM[o.tpl]) return Object.assign(await drawShare(a, Object.assign({}, o, { tpl: FILM[o.tpl].base })), { tpl: o.tpl });   // the still picture behind a film
  const tpl = o.tpl, clear = !!CLEAR[tpl], story = o.fmt === 'story' && !clear, W = 1080, H = story ? 1920 : 1350, rtl = D.lang === 'fa';
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.textBaseline = 'alphabetic';
  try { await Promise.all(['900 60px Nunito', '700 30px Nunito', '900 60px Vazirmatn', '700 30px Vazirmatn'].map((f) => document.fonts.load(f, 'aب۱'))); } catch (e) {}
  logoIm = logoIm || await loadImg('logo.png', 3000, true);
  const pr = actPriv(a), many0 = a.list && pr.segs.length > 1 ? Routes.passes(pr.byAct, Object.keys(a.by).length > 1 ? 'kind' : 'act') : null, many = many0 && many0.lines, segs = many ? many.map((l) => l.seg) : pr.segs, meta = many && many.map((l) => ({ c: o.col === 'multi' ? l.c : '', w: l.w })), L = shareParts(a, o.st), title = (o.title == null ? actTitle(a) : o.title).trim(), when = actWhen(a), n0 = !segs.length && (a.pts || []).length > 1 ? 'routeHidden' : '';
  const col = SHARE_COL[o.col] === undefined ? SHARE_COL.orange : SHARE_COL[o.col], gift = o.gift && a.co2 > 0 ? tf('shareGift', { g: a.co2 >= 1 ? num(a.co2, 1) + ' ' + t('uKg') : num(Math.round(a.co2 * 1000)) + ' ' + t('uG') }) : '';
  // which colour is which type, on the picture itself
  const kinds = a.list && Object.keys(a.by).length > 1 && o.col === 'multi' && many ? kindRow(a.list) : null;
  const legend = () => { if (clear || !many) return; const y = story ? (tpl === 'poster' ? 262 : 214) : tpl === 'poster' ? 112 : 70; if (kinds) kindLegend(x, kinds, y); if (tpl === 'map' || tpl === 'map3' || tpl === 'city3' || tpl === 'night') thickLegend(x, y + (kinds ? 80 : 0), many0.max, o.col === 'multi' ? '' : col); };
  const out = (note, used) => (legend(), { canvas: c, note: note || (CLEAR[tpl] ? n0 : ''), tpl: used || tpl, png: clear, cut: pr.cut, hidden: pr.hidden });
  const shade = (v, b) => { x.shadowColor = v ? 'rgba(0,0,0,.5)' : 'transparent'; x.shadowBlur = v ? b || 18 : 0; };
  const brand = (X, y, ink, px, al) => { px = px || 44; x.font = cFont(900, px); const w = x.measureText('Breath').width, lz = px * 1.25, tot = w + (logoIm ? lz + px * 0.32 : 0); let l = al === 'center' ? (W - tot) / 2 : al === 'end' ? (rtl ? X : W - X - tot) : rtl ? W - X - tot : X;
    if (logoIm) { x.save(); rr(x, l, y - px * 0.98, lz, lz, lz * 0.28); x.clip(); x.drawImage(logoIm, l, y - px * 0.98, lz, lz); x.restore(); l += lz + px * 0.32; } x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = ink; x.fillText('Breath', l, y); };
  if (tpl === 'route') { const ink = o.col === 'dark' ? '#17231A' : '#fff'; if (segs.length) paintLine(x, toPx(segs, fitBox(segs, { x: 60, y: 60, w: 960, h: 1110 }, 40)), { meta, w: 22, color: col || undefined, glow: 'rgba(0,0,0,.28)', blur: 18 }); shade(ink === '#fff'); brand(0, H - 70, ink, 50, 'center'); shade(0); return out(); }
  if (tpl === 'sticker') { const ink = o.col === 'dark' ? '#17231A' : '#fff', top = L.slice(0, 3), rh = segs.length ? 420 : 0, tot = top.length * 186 + rh + (gift ? 66 : 0) + 100; let y = (H - tot) / 2; shade(ink === '#fff');
    for (const [v, u, l] of top) { cText(x, l, W / 2, y + 36, 700, 34, ink, 'center', 900); statRow1(x, v, u, y + 138, 104, ink); y += 186; } shade(0);
    if (segs.length) { paintLine(x, toPx(segs, fitBox(segs, { x: 210, y: y + 6, w: 660, h: 390 }, 20)), { meta, w: 16, color: col || undefined, glow: 'rgba(0,0,0,.28)', blur: 14 }); y += rh; }
    shade(ink === '#fff'); if (gift) { cText(x, gift, W / 2, y + 42, 700, 34, ink, 'center', 980); y += 66; } brand(0, y + 76, ink, 48, 'center'); shade(0); return out(); }
  const px = story ? 92 : 80, sh = statH(L.length, px), foot = story ? 250 : 74;   // Instagram covers the lowest part of a story
  // title, numbers and brand over a picture
  const overlay = (ink, sb) => { const y0 = H - foot - (gift ? 62 : 0) - 44 - sh, ty = y0 - 34; cText(x, when, 72, ty - 78, 700, 32, sb, 'start', W - 144); cText(x, title, 72, ty, 900, story ? 70 : 62, ink, 'start', W - 144); if (L.length) statRow(x, L, y0 + 8, px, ink, sb);
    if (gift) cText(x, gift, 72, H - foot - 14, 700, 31, sharePal.leaf, 'start', W - 330); brand(72, H - foot - 10, ink, 42, 'end'); return ty - 130; };
  const topOf = () => H - foot - (gift ? 62 : 0) - 44 - sh - 164;
  const fade = (from, a1) => { const g = x.createLinearGradient(0, from - 260, 0, H); g.addColorStop(0, 'rgba(9,32,22,0)'); g.addColorStop(0.36, `rgba(9,32,22,${a1 * 0.78})`); g.addColorStop(1, `rgba(9,32,22,${a1})`); x.fillStyle = g; x.fillRect(0, from - 260, W, H - from + 260); };
  if (tpl === 'map' || tpl === 'map3' || tpl === 'city3' || tpl === 'night') {
    const city = tpl === 'city3', d3 = tpl === 'map3' || city, look = tpl === 'night' ? 'dark' : city ? 'city' : o.map, T = topOf(), top = story ? 230 : 40;
    let br = 0; if (d3 && segs.length) { const f = segs.flat(), p0 = merc(f[0][0], f[0][1]); let far = p0, dm = 0; for (const p of f) { const q = merc(p[0], p[1]), d = Math.hypot(q[0] - p0[0], q[1] - p0[1]); if (d > dm) { dm = d; far = q; } } br = Math.atan2(far[0] - p0[0], -(far[1] - p0[1])) * 180 / Math.PI + 35; }
    const S1 = segs.length ? await BMap.snap({ w: W, h: H, look, d3, segs: many0 && many0.top ? segs.concat([[many0.top.at, many0.top.at]]) : segs, pts: city ? midWay(segs, 350) : segs.flat(), box: { x: 0, y: top, w: W, h: T - top }, pad: city ? 20 : d3 ? 120 : 84, pitch: city ? 60 : d3 ? 56 : 0, bearing: br }) : null;
    if (!S1) return Object.assign(await drawShare(a, Object.assign({}, o, { tpl: segs.length ? 'poster' : 'meadow' })), { note: segs.length ? 'mapFallback' : n0 });
    const mk = many0 && many0.top ? S1.segs.pop()[0] : null; x.drawImage(S1.canvas, 0, 0); if (look === 'dark') { const v = x.createRadialGradient(W / 2, H * 0.36, 200, W / 2, H * 0.4, H * 0.75); v.addColorStop(0, 'rgba(6,20,14,0)'); v.addColorStop(1, 'rgba(6,20,14,.7)'); x.fillStyle = v; x.fillRect(0, 0, W, H); }
    if (d3) { const g = x.createLinearGradient(0, 0, 0, H * 0.3); g.addColorStop(0, 'rgba(214,232,224,.95)'); g.addColorStop(1, 'rgba(214,232,224,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H * 0.3); }
    const lc = tpl === 'night' && o.col === 'dark' ? '#8BE0A8' : col; paintLine(x, S1.segs, tpl === 'night' ? { meta, w: 13, color: lc || undefined, glow: lc || '#8BE0A8', blur: 44 } : { meta, w: 15, color: col || undefined, casing: o.col === 'white' ? 'rgba(23,35,26,.7)' : '#fff', cw: 11, ends: true });
    if (tpl === 'night') paintLine(x, S1.segs, { meta, w: 4, color: 'rgba(255,255,255,.85)' });
    if (mk) topMark(x, mk, many0.top.n); fade(T, 0.94); overlay('#fff', 'rgba(255,255,255,.8)'); x.font = '600 18px sans-serif'; x.direction = 'ltr'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.62)'; x.fillText(S1.credit, W / 2, H - (story ? 200 : 20)); return out(); }
  if (tpl === 'photo' && o.photo) { const im = await loadImg(o.photo, 6000, true); if (im) { const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); }
    else { x.fillStyle = sharePal.deep; x.fillRect(0, 0, W, H); }
    const T = topOf(); fade(T, 0.9); overlay('#fff', 'rgba(255,255,255,.82)');
    if (segs.length) { const y = story ? 240 : 64, bx = { x: rtl ? 64 : W - 334, y, w: 270, h: 270 }; paintLine(x, toPx(segs, fitBox(segs, bx, 16)), { meta, w: 12, color: col || undefined, glow: 'rgba(0,0,0,.55)', blur: 20 }); } return out(); }
  if (tpl === 'poster') {   // quiet paper, one strong line
    const ink = sharePal.ink, sb = '#6D7F70', m = 54, line = o.col === 'white' ? '#1C3A2B' : col; x.fillStyle = sharePal.paper; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(28,58,43,.22)'; x.lineWidth = 2; rr(x, m, story ? 200 : m, W - 2 * m, H - (story ? 420 : 2 * m), 34); x.stroke();
    const b0 = story ? 220 : m, b1 = H - (story ? 220 : m), y0 = b1 - 110 - sh; cText(x, title, W / 2, y0 - 66, 900, story ? 72 : 60, ink, 'center', W - 240); cText(x, when, W / 2, y0 - 18, 700, 31, sb, 'center', W - 240);
    const kd = kinds ? 66 : 0, area = { x: m + 20, y: b0 + 20 + kd, w: W - 2 * m - 40, h: y0 - 150 - b0 - 20 - kd };
    if (segs.length) paintLine(x, toPx(segs, fitBox(segs, area, 70)), { meta, w: 20, color: line || undefined }); else { const z = Math.min(area.h - 30, 620), tr = await treeImg('cheer', z); if (tr) x.drawImage(tr, (W - z) / 2, area.y + (area.h - z) / 2, z, z); }
    if (L.length) statRow(x, L, y0 + 22, px * 0.9, ink, sb, { center: true, pad: 100 }); brand(0, b1 - 40, ink, 38, 'center'); return out(n0); }
  // the sapling's meadow: also right when there is no route
  const g = x.createLinearGradient(0, 0, 0, H * 0.7); g.addColorStop(0, '#BFE3E6'); g.addColorStop(0.6, '#E9F3DB'); g.addColorStop(1, '#FBF1D2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const T = topOf(), hz = T - (story ? 110 : 60), sun = x.createRadialGradient(W * (rtl ? 0.2 : 0.8), hz - 420, 20, W * (rtl ? 0.2 : 0.8), hz - 420, 330); sun.addColorStop(0, 'rgba(255,236,170,.95)'); sun.addColorStop(0.28, 'rgba(255,236,170,.75)'); sun.addColorStop(1, 'rgba(255,236,170,0)'); x.fillStyle = sun; x.fillRect(0, 0, W, hz + 100);
  const hill = (y, amp, ph, color) => { x.fillStyle = color; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 20) x.lineTo(i, y - Math.sin(i / W * Math.PI * 1.6 + ph) * amp); x.lineTo(W, H); x.closePath(); x.fill(); };
  hill(hz - 60, 70, 0.4, '#B9D7A0'); hill(hz, 52, 2.2, '#8FC081'); hill(hz + 74, 38, 4.4, '#5E9E63'); hill(hz + 170, 26, 1.1, '#2C6B49'); hill(hz + 262, 18, 3, sharePal.deep);
  const z = Math.min(hz - (story ? 260 : 10), story ? 820 : 700), tr = await treeImg('cheer', z); x.fillStyle = 'rgba(20,60,40,.2)'; x.beginPath(); x.ellipse(W / 2, hz + 92, z * 0.27, 20, 0, 0, 7); x.fill(); if (tr) x.drawImage(tr, (W - z) / 2, hz + 104 - z * 0.97, z, z);
  x.fillStyle = sharePal.deep; x.fillRect(0, hz + 285, W, H); overlay('#fff', 'rgba(255,255,255,.8)'); return out(n0 || (a.est && !segs.length ? 'estShort' : ''));
}
function statRow1(x, v, u, y, px, ink) { x.font = cFont(900, px); const vw = x.measureText(v).width; x.font = cFont(700, px * 0.42); const uw = u ? x.measureText(u).width + px * 0.14 : 0, x0 = (x.canvas.width - vw - uw) / 2; cText(x, v, x0, y, 900, px, ink, 'start'); if (u) cText(x, u, x0 + vw + px * 0.14, y, 700, px * 0.42, ink, 'start'); }
const canvasUrl = (c, png) => new Promise((ok) => c.toBlob((b) => ok(b ? URL.createObjectURL(b) : null), png ? 'image/png' : 'image/jpeg', 0.93));
// the screen shows a half-size copy, so eight pictures don't fill the phone's memory
const smallUrl = (c, png) => { const q = document.createElement('canvas'); q.width = c.width / 2; q.height = c.height / 2; const x = q.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, q.width, q.height); return canvasUrl(q, png); };
const freeShare = (s, k) => { for (const m of [s.img, s.pv || {}]) { if (m[k]) URL.revokeObjectURL(m[k]); delete m[k]; } if (s.vid && s.vid[k]) { URL.revokeObjectURL(s.vid[k].url); delete s.vid[k]; } if (s.mk) s.mk.stop = true; };
const urlData = async (u) => new Promise(async (ok, no) => { try { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(await (await fetch(u)).blob()); } catch (e) { no(e); } });
let shareSeq = 0;
async function openShare(id) { const a = findAct(id); if (!a) return; const o = shareOpts();
  if (a.list) o.col = 'multi'; else if (o.col === 'multi') o.col = 'orange';
  S.share = Object.assign(o, { id, base: id, tpl: '' }); await routeNow(a); const ph = await actPhotos(a); if (S.share !== o) return; if (ph.length) o.photo = ph[0].big;
  const L = shareTpls(a), last = (D.settings.share || {}).tpl; o.tpl = ph.length && !L.includes('map') ? 'photo' : L.includes(last) && (last !== 'photo' || o.photo) ? last : L[0]; render(true); shSnap(o.tpl); paintShare(); }
const openSa = openShare;
// no route = no map, no film and no line on the share page. Until 1.0.55 they were simply missing and nobody was told why (his question of 2026-12-29).
function routeWhy(a) { if (!a || isYoung()) return ''; const P = actPriv(a); if (P.segs.length) return ''; if (P.hidden) return 'hid'; if ((a.list || [a]).some((x) => x.rt)) return 'gone'; return a.auto || (a.list && a.list.every((x) => x.auto)) ? 'auto' : 'none'; }
function vNoRoute(a) { const w = routeWhy(a); if (!w) return ''; const need = w === 'auto' && native && (!D.settings.autoGps || S.gpsOk === false), b = (v, k) => `<button class="btn sm" data-a="nr-go" data-v="${v}">${t(k)}</button>`;
  return `<div class="sh-why" id="noRoute" role="status"><b>${t(w === 'hid' ? 'nrT_hid' : w === 'gone' ? 'nrT_gone' : 'nrT')}</b><span>${t(need ? 'nr_off' : 'nr_' + w)}${w === 'auto' && /xiaomi|redmi|poco/i.test(D.maker || '') ? ' ' + t('nrMi') : ''}</span>${w === 'hid' ? b('hid', 'nrB_hid') : need ? b('on', 'detGpsOn') : w === 'auto' ? b('check', 'nrB_check') : ''}</div>`; }
// Draw the picture on screen first, then its neighbours, one after the other.
async function paintShare() { const s = S.share; if (!s) return; const a = findAct(s.id), seq = ++shareSeq; if (!a) return; const L = shareTpls(a), i = Math.max(0, L.indexOf(s.tpl)), order = [L[i], L[i + 1], L[i - 1], ...L].filter((k, j, q) => k && q.indexOf(k) === j);
  for (const k of order) { if (seq !== shareSeq || S.share !== s) return; if (s.img[k] || (k === 'photo' && !s.photo)) continue; let r, u = null, pv = null; const tw = k in FILM ? FILM[k].base : Object.keys(FILM).find((q) => FILM[q].base === k); if (tw && s.img[tw]) { try { [u, pv] = await Promise.all([s.img[tw], s.pv[tw]].map(async (q) => URL.createObjectURL(await (await fetch(q)).blob()))); r = { note: s.note[tw] }; } catch (e) { u = null; } } if (!u) try { r = await drawShare(a, Object.assign({}, s, { tpl: k })); u = await canvasUrl(r.canvas, r.png); pv = await smallUrl(r.canvas, r.png); r.canvas.width = r.canvas.height = 1; } catch (e) { r = { note: 'shareErr' }; }
    if (seq !== shareSeq || S.share !== s) return; if (u) { s.img[k] = u; s.pv[k] = pv || u; } s.note[k] = r.note || ''; const im = document.querySelector(`#shCar [data-k="${k}"] img`); if (im && u) { im.src = s.pv[k]; im.parentElement.classList.remove('wait'); } if (k === s.tpl) shState(); } }
function shState() { const s = S.share; if (!s) return; const ok = filmReady(s) || filmCan(s), n = document.getElementById('shNote'); if (n) n.textContent = s.note[s.tpl] ? t(s.note[s.tpl]) : CLEAR[s.tpl] ? t('shClearHint') : t('tp_' + s.tpl);
  document.querySelectorAll('#shGo [data-pic]').forEach((b) => { b.disabled = !ok; }); const cp = document.querySelector('#shGo [data-v=copy]'); if (cp) cp.style.display = FILM[s.tpl] ? 'none' : ''; document.querySelectorAll('#shDots i').forEach((d) => d.classList.toggle('on', d.dataset.k === s.tpl)); }
function shRedo(only) { const s = S.share; saveShareOpts(); (only || Object.keys(s.img)).forEach((k) => { freeShare(s, k); }); render(true); shSnap(s.tpl); paintShare(); }
function shSnap(k) { const c = document.getElementById('shCar'), el = c && c.querySelector(`[data-k="${k}"]`); if (el) { c.dataset.lock = '1'; el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }); setTimeout(() => { delete c.dataset.lock; }, 120); } }
document.addEventListener('scroll', (e) => { const c = e.target; if (!c || c.id !== 'shCar' || c.dataset.lock || !S.share) return; clearTimeout(c._t); c._t = setTimeout(() => { const s = S.share; if (!s || !c.isConnected) return; const m = c.getBoundingClientRect(), mid = m.left + m.width / 2; let best = null, bd = 1e9; [...c.children].forEach((el) => { const r = el.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = el; } });
  if (best && best.dataset.k !== s.tpl) { s.tpl = best.dataset.k; if (['look', 'photo'].includes(s.tool)) { s.tool = ''; render(true); shSnap(s.tpl); } shState(); if (!s.img[s.tpl]) paintShare(); } }, 90); }, true);
// One photo from the phone for the share studio or a post: re-encoded, so camera details such as the place are gone.
let pickFor = '';
const onePic = document.createElement('input'); onePic.type = 'file'; onePic.accept = 'image/*'; onePic.hidden = true; onePic.id = 'onePic'; document.body.appendChild(onePic);
function pickPhoto(k) { pickFor = k; onePic.multiple = k === 'post' || k === 'act'; onePic.click(); }
// the camera while recording: the pictures wait on this phone and join the activity when it is finished (D.trkPh, so they survive a closed app)
const camIn = document.createElement('input'); camIn.type = 'file'; camIn.accept = 'image/*'; camIn.setAttribute('capture', 'environment'); camIn.hidden = true; camIn.id = 'camIn'; document.body.appendChild(camIn);
camIn.addEventListener('change', async () => { const f = camIn.files && camIn.files[0]; camIn.value = ''; if (!f) return; const u = await compress(f, 1600, 0.86), k = 'r' + Date.now().toString(36); if (!u || await Pics.put(k, u) == null) { toast(t('mediaErr')); return; } picMem[k] = u; D.trkPh = (D.trkPh || []).concat(k); save(); haptic('success'); toast(tf('camOk', { n: num(D.trkPh.length) })); const b = document.getElementById('tCamN'); if (b) b.textContent = num(D.trkPh.length); });
function trkPics(a) { const L = D.trkPh || []; delete D.trkPh; if (a && L.length) a.photos = L.slice(0, 10); (a ? L.slice(10) : L).forEach((k) => Pics.del(k)); }
onePic.addEventListener('change', async () => { const fs = [...(onePic.files || [])]; onePic.value = ''; const f = fs[0]; if (!f) return;
  if (fs.length > 1 && ['post', 'act'].includes(pickFor)) { const P = S.posting, id = S.actPh, k = pickFor, room = k === 'post' ? 6 - (P ? P.photos.length : 6) : 10 - (((D.acts.find((q) => q.id === id) || {}).photos) || []).length, L = fs.slice(0, Math.max(0, room)); let bad = 0; if (fs.length > L.length) toast(tf(k === 'post' && (orderNow('post') || {}).route ? 'picMaxR' : 'picMax', { n: num(k === 'post' ? 6 : 10) }));
    for (const x of L) { const u = await compress(x, 1600, 0.86); if (!u) { bad++; continue; } if (k === 'act') await addActPhoto(id, u, true); else if (S.posting === P) { keepBody(); P.photos = P.photos.concat(u).slice(0, 6); P.touch = true; render(true); } } if (bad) toast(t('mediaErr')); return; }
  const u = await compress(f, pickFor === 'share' ? 2000 : 1600, 0.86); if (!u) { toast(t('mediaErr')); return; }
  if (pickFor === 'share' && S.share) { S.share.photo = u; S.share.tpl = 'photo'; shRedo(['photo']); } else if (pickFor === 'act' && S.actPh) { await addActPhoto(S.actPh, u); } else if (pickFor === 'gp' && S.gpEdit) { const c = await cropAsk(u, 1, null, true); if (c && S.gpEdit) S.gpEdit.avatar = await smallAvatar(c); render(true); } else if (pickFor === 'post' && S.posting) { keepBody(); S.posting.photos = S.posting.photos.concat(u).slice(0, 6); S.posting.touch = true; render(true); } });
function keepBody() { const b = document.getElementById('postBody'); if (b && S.posting) S.posting.body = b.value; }
function saveShareOpts() { const s = S.share; D.settings.share = { v: 21, tpl: s.tpl, fmt: s.fmt, st: s.st, map: s.map, col: s.col === 'multi' ? (D.settings.share || {}).col || 'orange' : s.col, gift: s.gift }; save(); }
async function sendShare(to) {
  const s = S.share; if (!s || !filmReady(s)) return; const a = findAct(s.id); if (!a) return; saveShareOpts(); const vid = !!FILM[s.tpl]; let src = vid ? s.vid[s.tpl].url : s.img[s.tpl]; const png = !!CLEAR[s.tpl], ext = vid ? 'mp4' : png ? 'png' : 'jpg', mime = vid ? 'video/mp4' : png ? 'image/png' : 'image/jpeg';
  if (to === 'ig' && !png && !vid && s.fmt !== 'story') { toast(t('shMaking')); try { const r = await drawShare(a, Object.assign({}, s, { fmt: 'story' })); src = await canvasUrl(r.canvas, false) || src; } catch (e) {} }   // a story fills the whole screen
  const data = native ? await urlData(src) : null, file = 'breath-share.' + ext;
  const text = (a.commute ? tf('shareTextCommute', { km: num(a.km, 1) }) : tf('shareText', { km: num(a.km, 2) })) + ' decelio.com';
  const done = () => { const k = today(); D.shareDays = D.shareDays || {}; if (!D.shareDays[k]) { D.shareDays[k] = 1; addPoints(3); toast(tf('sharedPts', { n: num(3) })); } save(); };
  if (native && FS && Sys && to && to !== 'more' && !(IOS && (to === 'ig' || to === 'wa'))) {   // straight to one app, the gallery or the clipboard
    try { const w = await FS.writeFile({ path: file, data: data.split(',')[1], directory: 'CACHE' });
      if (to === 'save') { await Sys.saveImage({ uri: w.uri, mime, name: 'Breath-' + today() + '-' + Date.now() % 1e5 + '.' + ext }); toast(t(vid ? 'vidSaved' : 'shSaved')); }
      else if (to === 'copy') { await Sys.copyImage({ uri: w.uri }); toast(t('shCopied')); }
      else await Sys.shareTo({ uri: w.uri, mime, text, pkg: to === 'wa' ? 'com.whatsapp' : 'com.instagram.android' });
      done(); return; } catch (e) { if (to !== 'save') toast(t('shNoApp')); }   // not installed or not possible: the phone's own share sheet
  }
  if (!native && to === 'copy') { try { const blob = await (await fetch(src)).blob(); await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]); toast(t('shCopied')); done(); } catch (e) { toast(t('shareErr')); } return; }
  if (native && FS && Share) {
    try { const w = await FS.writeFile({ path: file, data: data.split(',')[1], directory: 'CACHE' });
      await Share.share({ title: 'Breath', text, files: [w.uri], dialogTitle: t('shareTitle') }); done(); } catch (e) { /* cancelled */ }
    return;
  }
  if (to !== 'save') try { const blob = await (await fetch(src)).blob(), f = new File([blob], 'breath.' + ext, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); done(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const l = document.createElement('a'); l.href = src; l.download = 'breath-' + a.kind + '.' + ext; document.body.appendChild(l); l.click(); l.remove(); toast(t('imgSaved')); done();
}
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
async function shareText(text) { if (native && Share) { try { await Share.share({ text }); return; } catch (e) { return; } }
  if (WEBAPP && navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (e) { toast(text); } }


// ---------- sharing (1.0.17): one sheet for everything — send a card to a friend or group inside Breath, post to the feed, or share an image outside ----------
// A card travels inside a normal chat message as ⟦breath:{json}⟧, so the server needs nothing new; Breath draws it as a card.
const cardTag = (c) => '\u27E6breath:' + JSON.stringify(c) + '\u27E7';
function cardText(c) {
  if (c.t === 'act') return tf('cardActText', { kind: t(c.k), km: num(c.km, 1), min: num(Math.max(1, Math.round(c.s / 60))) });
  if (c.t === 'day') return tf('cardDayText', { steps: num(c.st), km: num(c.km, 1) });
  if (c.t === 'sum') return tf(c.c > 0 ? 'cardSumText' : 'cardSumText0', { n: c.n, km: num(c.km, 1), co2: num(c.c, 1) });
  if (c.t === 'week') return tf(c.c > 0 ? 'cardWeekText' : 'cardWeekText0', { km: num(c.km, 1), co2: num(c.c, 1) });
  if (c.t === 'ch') return tf('cardChText', { n: c.n });
  return '';
}
function shareCard(c, out) { S.shareOut = out || null; window.Chat.share(cardText(c) + '\n' + cardTag(c), c); }
function dayCard(k) { const x = dayData(k); return { t: 'day', st: x.steps, km: +dayWay(k).km.toFixed(2), c: +x.co2.toFixed(2), n: x.acts.length, d: new Date(k + 'T12:00:00').getTime() }; }
function actCard(a) { if (a.list) return { t: 'sum', n: a.title || tf('cardActsN', { n: num(a.n) }), km: +a.km.toFixed(2), c: +a.co2.toFixed(2), m: a.n, d: a.ts };
  return { t: 'act', k: a.kind, km: +(+a.km).toFixed(2), s: Math.round(a.secs || 0), c: +(+(a.co2 || 0)).toFixed(2), d: a.ts }; }
// a simple, beautiful picture for days and weeks (activities keep their map card)
async function drawSummary(c) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true }), rtl = D.lang === 'fa';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0E3B2E'); g.addColorStop(1, '#1F6B4E'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(155,231,196,.14)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(140 + i * 110, 1050 + (i % 3) * 40, 60, 26, (i % 2 ? .6 : -.6), 0, Math.PI * 2); x.fill(); }
  x.textAlign = 'center'; x.fillStyle = '#9BE7C4'; x.font = '800 40px Nunito, Vazirmatn, sans-serif';
  x.fillText(c.t === 'week' ? t('cardWeekTitle') : new Date(c.d).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 170);
  x.fillStyle = '#fff'; x.font = '900 150px Nunito, Vazirmatn, sans-serif';
  const big = c.t === 'day' && c.st ? num(c.st) : num(c.km, 1) + ' ' + t('km'); x.fillText(big, W / 2, 420);
  x.font = '700 44px Nunito, Vazirmatn, sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText(c.t === 'day' && c.st ? t('steps') + ' · ' + num(c.km, 1) + ' ' + t('km') : tf('cardActsN', { n: num(c.n || 0) }), W / 2, 500);
  x.font = '800 64px Nunito, Vazirmatn, sans-serif'; x.fillStyle = '#9BE7C4'; if (c.c > 0) x.fillText('🌿 ' + num(c.c, 2) + ' kg CO₂', W / 2, 680);
  x.font = '600 40px Nunito, Vazirmatn, sans-serif'; x.fillStyle = 'rgba(255,255,255,.8)'; if (c.c > 0) x.fillText(t('co2Saved'), W / 2, 740);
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
