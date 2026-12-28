// maps inside the app and the privacy of routes
// ---------- maps ----------
// Drawn by map.js (BMap: free vector maps from OpenFreeMap / OpenStreetMap, no key). The web demo and the tests draw a plain route instead.
const mapsOn = () => (real || window.BreathMaps) && window.BMap && BMap.canGL();
const mapLook = () => (MAP_ST[D.settings.mapLook] ? D.settings.mapLook : 'std');
const look3 = () => (D.settings.map3d ? { look: 'city', d3: true } : { look: mapLook() });   // 1.0.47: the city in 3D, for a finished way and for all ways; not while recording (battery)
function killMap() { if (window.BMap) BMap.lift(); }
function mapFail(el, svg) { return (k) => { if (!el.isConnected) return; if (k !== 'tiles') el.innerHTML = svg(); if (!el.querySelector('.mapoff')) el.insertAdjacentHTML('beforeend', `<div class="pill mapoff">${t('mapOffline')}</div>`); }; }
function mapBtns(el, live) { el.insertAdjacentHTML('beforeend', `<div class="mbtns">${live ? `<button class="icon rec" data-a="map-me" aria-label="${t('mapMe')}">${ic('aim', 22)}</button>` : `<button class="icon" data-a="map-big" aria-label="${t('mapBig')}">${ic(S.mapBig ? 'x' : 'expand', 22)}</button><button class="icon" data-a="map-3d" aria-pressed="${!!D.settings.map3d}" aria-label="${t('map3dBtn')}"><b style="font-size:15px">3D</b></button>`}<button class="icon" data-a="map-look" aria-label="${t('mapLookBtn')}">${ic('map', 22)}</button></div>`); }
function makeTrackMap() { const el = document.getElementById('tMap'), T = S.trk; if (!el || !T) return; const svg = () => routeSvg(T.pts.map((p) => [p.la, p.lo, p.v]));
  if (!mapsOn()) { el.innerHTML = svg(); return; }
  BMap.show(el, { key: 'track', live: true, look: mapLook(), routes: planLine(T).concat({ segs: trkSegs(T) }), here: T.here, center: T.last, colorOf: speedColor, onfail: mapFail(el, svg) }); if (!el.querySelector('.mbtns')) mapBtns(el, true); }
function makeMap(id, a) {
  const el = document.getElementById(id), pts = (a && a.pts) || []; if (!el) return; el.classList.toggle('big', !!S.mapBig);
  if (!mapsOn() || pts.length < 2) { el.innerHTML = routeSvg(pts); return; }
  const km = []; let cum = 0, n = 1; for (let i = 1; i < pts.length; i++) { cum += hav({ la: pts[i - 1][0], lo: pts[i - 1][1] }, { la: pts[i][0], lo: pts[i][1] }) / 1000; if (cum >= n && a.km < 60) { if (a.km < 15 || n % 5 === 0) km.push([pts[i][0], pts[i][1], n]); n++; } }
  BMap.show(el, { key: id + a.id, ...look3(), routes: [{ segs: [pts] }], colorOf: speedColor, ends: true, km, onfail: mapFail(el, () => routeSvg(pts)) }); mapBtns(el);
}
function makeMultiMap(id) {
  const el = document.getElementById(id); if (!el) return; el.classList.toggle('big', !!S.mapBig); const M = multiData(), svg = () => linesSvg(M.lines);
  if (!mapsOn() || !M.lines.length) { el.innerHTML = svg(); return; }
  BMap.show(el, { key: id + M.key, ...look3(), routes: M.lines.map((l) => ({ segs: [l.seg], color: l.c, w: l.w })), onfail: mapFail(el, svg) }); mapBtns(el);
}
function linesSvg(L) {
  if (!L.length) return routeSvg([]);
  const w = 340, h = 380, f = fitBox(L.map((l) => l.seg), { x: 0, y: 0, w, h }, 34);
  const pl = (l, c, x) => `<polyline points="${l.seg.map((p) => f.P(p[0], p[1]).map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${(4.5 * l.w + x).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="${w}" height="${h}" fill="var(--green-t)"/><path d="M0 90H340M0 200H340M0 310H340M80 0V380M190 0V380M280 0V380" stroke="#fff" stroke-width="9" opacity=".7"/>${L.map((l) => pl(l, '#fff', 3)).join('')}${L.map((l) => pl(l, l.c, 0)).join('')}</svg>`;
}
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
