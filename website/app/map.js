// Breath maps (1.0.21). Vector maps from OpenFreeMap (free, no key, OpenStreetMap data) drawn by MapLibre in Breath's own colours.
// BMap.show()  = an interactive map that survives re-drawing the screen; BMap.snap() = a sharp picture of a place for cards and sharing.
{
const PAL = {
  std:   { bg: '#F4F1E6', res: '#EFEBDD', wood: '#BFD8A6', grass: '#D5E5BD', park: '#CBE0B0', sand: '#F3E9C9', water: '#A5D0DB', way: '#A5D0DB', b: '#E3DCCB', b3: '#E9E2D2', cas: '#DDD5C2', road: '#FFFFFF', main: '#FFF3D3', mainC: '#E6D3A0', path: '#D9C3A0', rail: '#C9C2B4', txt: '#5B5A4C', halo: '#FBF9F1', wtxt: '#3E7C8C' },
  light: { bg: '#F6F6F3', res: '#F1F1ED', wood: '#E1E9DA', grass: '#E9EEE2', park: '#E2EBDA', sand: '#F3F1E8', water: '#D3E1E5', way: '#D3E1E5', b: '#EAEAE5', b3: '#EDEDE8', cas: '#E4E4DE', road: '#FFFFFF', main: '#FFFFFF', mainC: '#DCDCD5', path: '#D9D9D1', rail: '#DDDDD6', txt: '#8A8B82', halo: '#FFFFFF', wtxt: '#8FA9B0' },
  dark:  { bg: '#13201A', res: '#16251E', wood: '#1B3326', grass: '#1A2E23', park: '#1D3829', sand: '#26301F', water: '#0D2B36', way: '#123743', b: '#1C2C24', b3: '#22342B', cas: '#101B16', road: '#2B3F35', main: '#3A5246', mainC: '#101B16', path: '#4C5B45', rail: '#32443A', txt: '#9DB3A5', halo: '#13201A', wtxt: '#5E94A3' }
};
const NAME = ['coalesce', ['get', 'name:latin'], ['get', 'name_en'], ['get', 'name']];
const W = (a) => ['interpolate', ['exponential', 1.45], ['zoom'], ...a];
// Places as on a city map (1.0.32): stops, shops, cafés, pharmacies, schools, sights and house numbers. Only on the map on the screen, not on pictures for sharing.
const POIS = [['tr', ['bus', 'railway', 'ferry_terminal', 'aerialway'], '#3E78B2', 14.6], ['he', ['hospital', 'pharmacy', 'doctors', 'dentist'], '#C4493D', 15.4], ['ed', ['school', 'college', 'library', 'town_hall', 'post', 'kindergarten'], '#8A6A3B', 15.4],
  ['si', ['attraction', 'museum', 'monument', 'castle', 'theatre', 'art_gallery', 'place_of_worship', 'stadium', 'zoo', 'cinema'], '#7D5BA6', 15], ['fo', ['restaurant', 'cafe', 'fast_food', 'bar', 'beer', 'ice_cream', 'bakery'], '#C77A2B', 16.2], ['sh', ['grocery', 'shop', 'supermarket', 'clothing_store', 'bicycle', 'bank', 'fuel', 'lodging'], '#4C7F8F', 16.2]];
// the city (1.0.47; his words of 2026-12-28: "like Google Maps, the buildings clear and graphic"): walls with windows, coloured roofs, shadows, trees, and signs with the names of the places everybody knows.
// Everything is drawn here from open map data; pictures of Google may neither be stored nor sent as a film.
PAL.city = Object.assign({}, PAL.std, { bg: '#ECEEE6', res: '#E8EAE2', park: '#BFDDA0', grass: '#CFE5B4', wood: '#A9CF8C', b: '#D8CDB8', cas: '#CBC9BF', b3: '#EFE3CD', path: '#CDBB97' });
const WALL = { cw0: ['#F6EAD3', '#8FA6B3', '#E3D2B2'], cw1: ['#F1D3AF', '#7F98A8', '#DDB98F'], cw2: ['#E9BC9E', '#8399A5', '#D2A083'], cw3: ['#EFEEE8', '#8DA5B4', '#D9D7CD'], cw4: ['#C3D6DD', '#6F95A8', '#AEC4CC'] };
const SIGN = { attraction: ['⭐', '#B8862B'], monument: ['🗽', '#8A6A3B'], museum: ['🏛️', '#7D5BA6'], art_gallery: ['🎨', '#7D5BA6'], castle: ['🏰', '#7D5BA6'], theatre: ['🎭', '#B1457C'], cinema: ['🎬', '#B1457C'], place_of_worship: ['⛪', '#8A6A3B'], stadium: ['🏟️', '#2F8F5B'], railway: ['🚉', '#3E78B2'], hospital: ['🏥', '#C4493D'], college: ['🎓', '#8A6A3B'], library: ['📚', '#8A6A3B'], town_hall: ['🏛️', '#5B6B7A'], park: ['🌳', '#2F8F5B'], garden: ['🌳', '#2F8F5B'], zoo: ['🦒', '#2F8F5B'] };
function cityImage(m, id) { if (m.hasImage(id)) return; const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), out = (o) => { if (!m.hasImage(id)) m.addImage(id, x.getImageData(0, 0, c.width, c.height), o || { pixelRatio: 2 }); };
  if (WALL[id]) { const [w, g, l] = WALL[id], tall = id === 'cw4'; c.width = c.height = 64; x.fillStyle = w; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const X = i * 16, Y = j * 16; x.fillStyle = l; x.fillRect(X, Y + 14, 16, 2); x.fillStyle = g; if (tall) x.fillRect(X + 1, Y + 2, 14, 11); else { x.fillRect(X + 4, Y + 3, 8, 10); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(X + 7.5, Y + 3, 1, 10); x.fillStyle = l; x.fillRect(X + 3, Y + 13, 10, 1.5); } } return out(); }
  if (id === 'trees' || id === 'trees2') { c.width = c.height = 96; const T = id === 'trees' ? [[18, 20, 15], [52, 14, 12], [80, 30, 14], [32, 52, 14], [66, 58, 16], [14, 80, 12], [44, 84, 13], [84, 84, 11]] : [[24, 26, 12], [70, 40, 13], [38, 74, 11]]; for (const [X, Y, r] of T) { x.fillStyle = 'rgba(40,60,30,.22)'; x.beginPath(); x.arc(X + 4, Y + 4, r, 0, 7); x.fill(); x.fillStyle = '#7FB25F'; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.fillStyle = '#98C777'; x.beginPath(); x.arc(X - r * 0.25, Y - r * 0.3, r * 0.6, 0, 7); x.fill(); } return out(); }
  if (/^sg-/.test(id) && SIGN[id.slice(3)]) { const [e, k] = SIGN[id.slice(3)]; c.width = 72; c.height = 86; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 6; x.shadowOffsetY = 2; x.fillStyle = k; x.beginPath(); x.arc(36, 34, 29, 0, 7); x.fill(); x.beginPath(); x.moveTo(24, 58); x.lineTo(36, 78); x.lineTo(48, 58); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = '#fff'; x.beginPath(); x.arc(36, 34, 24, 0, 7); x.fill(); x.font = '30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = k; x.fillText(e, 36, 36); return out(); } }
const cityOn = (m) => m.on('styleimagemissing', (e) => { try { cityImage(m, e.id); } catch (x) { /* the map works without it */ } });
function cityLayers() { const H = ['coalesce', ['get', 'render_height'], 6], B = ['coalesce', ['get', 'render_min_height'], 0], N = ['%', ['to-number', ['id'], 0], 4], whole = ['!=', ['get', 'hide_3d'], true], S = { source: 'o', 'source-layer': 'building' }, any = (L) => ['match', ['get', 'class'], L, true, false];
  return { ground: [{ id: 'ct1', type: 'fill', source: 'o', 'source-layer': 'landcover', minzoom: 14, filter: any(['wood']), paint: { 'fill-pattern': 'trees' } }, { id: 'ct2', type: 'fill', source: 'o', 'source-layer': 'park', minzoom: 14, paint: { 'fill-pattern': 'trees2' } }],
    houses: [{ id: 'cs', type: 'fill', ...S, minzoom: 14.4, paint: { 'fill-color': '#3B3324', 'fill-opacity': 0.2, 'fill-translate': [7, 5], 'fill-translate-anchor': 'viewport' } },
      { id: 'cw', type: 'fill-extrusion', ...S, minzoom: 14.4, filter: whole, paint: { 'fill-extrusion-pattern': ['case', ['>', H, 45], 'cw4', ['match', N, 0, 'cw0', 1, 'cw1', 2, 'cw2', 'cw3']], 'fill-extrusion-height': H, 'fill-extrusion-base': B, 'fill-extrusion-opacity': 1 } },
      { id: 'cr', type: 'fill-extrusion', ...S, minzoom: 14.4, filter: whole, paint: { 'fill-extrusion-color': ['case', ['>', H, 45], '#9FB2B9', ['match', N, 0, '#D07F5B', 1, '#C97452', 2, '#DB9A74', '#C9B79C']], 'fill-extrusion-height': ['+', H, 0.7], 'fill-extrusion-base': H, 'fill-extrusion-opacity': 1 } }],
    signs: [{ id: 'cp', type: 'symbol', source: 'o', 'source-layer': 'poi', minzoom: 14, filter: ['all', any(Object.keys(SIGN)), ['has', 'name'], ['<', ['coalesce', ['get', 'rank'], 99], 40], ['!', ['in', ['get', 'subclass'], ['literal', ['tram_stop', 'subway_entrance', 'books', 'sports', 'clinic', 'sports_centre', 'pitch', 'doctors', 'halt']]]]], layout: { 'icon-image': ['concat', 'sg-', ['get', 'class']], 'icon-anchor': 'bottom', 'icon-size': 0.82, 'icon-padding': 8, 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-max-width': 8, 'text-anchor': 'top', 'text-offset': [0, 0.1], 'text-optional': true, 'symbol-sort-key': ['+', ['coalesce', ['get', 'rank'], 99], ['match', ['get', 'class'], ['attraction', 'museum', 'castle', 'stadium', 'railway', 'monument'], 0, 12]] }, paint: { 'text-color': '#33302A', 'text-halo-color': '#fff', 'text-halo-width': 2 } }] }; }
function placeLayers(c, dark) { const cls = (L) => ['match', ['get', 'class'], L, true, false];
  return POIS.flatMap(([id, L, col, z]) => [{ id: 'q' + id, type: 'circle', source: 'o', 'source-layer': 'poi', minzoom: z, filter: ['all', cls(L), ['<', ['coalesce', ['get', 'rank'], 99], id === 'tr' ? 400 : 60]], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], z, 2.6, 18, 5.5], 'circle-color': col, 'circle-stroke-color': dark ? '#13201A' : '#fff', 'circle-stroke-width': 1.4 } },
    { id: 'l' + id, type: 'symbol', source: 'o', 'source-layer': 'poi', minzoom: z + 0.5, filter: ['all', cls(L), ['<', ['coalesce', ['get', 'rank'], 99], id === 'tr' ? 400 : 60]], layout: { 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.75, 'text-justify': 'auto', 'text-padding': 4, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] }, paint: { 'text-color': dark ? c.txt : col, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } }])
    .concat({ id: 'hn', type: 'symbol', source: 'o', 'source-layer': 'housenumber', minzoom: 17, layout: { 'text-field': ['to-string', ['get', 'housenumber']], 'text-font': ['Noto Sans Regular'], 'text-size': 10, 'text-padding': 3 }, paint: { 'text-color': c.txt, 'text-opacity': 0.75, 'text-halo-color': c.halo, 'text-halo-width': 1 } }); }
function vecStyle(look, d3, places) {
  const c = PAL[look] || PAL.std, tr = (id, cls, color, width, o) => Object.assign({ id, type: 'line', source: 'o', 'source-layer': 'transportation', filter: ['all', ['match', ['get', 'class'], cls, true, false], ['!=', ['get', 'brunnel'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': W(width) } }, o || {});
  const MAIN = ['motorway', 'trunk', 'primary'], MID = ['secondary', 'tertiary'], SMALL = ['minor', 'service', 'track', 'busway'], PATH = ['path', 'pedestrian'];
  const fill = (id, layer, cls, color, op) => ({ id, type: 'fill', source: 'o', 'source-layer': layer, ...(cls ? { filter: ['match', ['get', 'class'], cls, true, false] } : {}), paint: { 'fill-color': color, 'fill-opacity': op == null ? 1 : op, 'fill-antialias': true } });
  const lbl = (id, layer, filter, size, o, font) => ({ id, type: 'symbol', source: 'o', 'source-layer': layer, ...(filter ? { filter } : {}), minzoom: (o && o.minzoom) || 0, layout: Object.assign({ 'text-field': NAME, 'text-font': [font || 'Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, 'text-padding': 6 }, (o && o.layout) || {}), paint: Object.assign({ 'text-color': c.txt, 'text-halo-color': c.halo, 'text-halo-width': 1.6 }, (o && o.paint) || {}) });
  const CT = look === 'city' && d3 ? cityLayers() : null;
  return { version: 8, ...(look === 'city' ? { light: { anchor: 'viewport', position: [1.3, 215, 38], color: '#FFF9EC', intensity: 0.36 } } : {}), glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { o: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: 'OpenFreeMap © OpenMapTiles © OpenStreetMap' } },
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': c.bg } },
      fill('res', 'landuse', ['residential', 'suburb', 'neighbourhood'], c.res), fill('sand', 'landcover', ['sand'], c.sand), fill('grass', 'landcover', ['grass', 'farmland', 'wetland'], c.grass), fill('wood', 'landcover', ['wood'], c.wood),
      fill('park', 'park', null, c.park, 0.75), fill('pitch', 'landuse', ['pitch', 'track', 'playground', 'cemetery', 'stadium'], c.park), ...(CT ? CT.ground : []),
      { id: 'way', type: 'line', source: 'o', 'source-layer': 'waterway', layout: { 'line-cap': 'round' }, paint: { 'line-color': c.way, 'line-width': W([10, 0.8, 14, 2.4, 18, 10]) } }, fill('water', 'water', null, c.water),
      { id: 'tun', type: 'line', source: 'o', 'source-layer': 'transportation', minzoom: 13, filter: ['==', ['get', 'brunnel'], 'tunnel'], paint: { 'line-color': c.cas, 'line-width': W([13, 1, 18, 8]), 'line-dasharray': [2, 2] } },
      { ...fill('b', 'building', null, c.b), minzoom: 13.5, ...(d3 ? { maxzoom: 14 } : {}) },
      tr('path', PATH, c.path, [13, 0.6, 16, 1.8, 19, 5], { minzoom: 13.5, paint: { 'line-color': c.path, 'line-width': W([13, 0.5, 16, 1.4, 19, 4]), 'line-opacity': 0.8, 'line-dasharray': [1.8, 1.4] } }),
      tr('smallC', SMALL, c.cas, [12.5, 0.6, 15, 5, 19, 22], { minzoom: 12.5 }), tr('midC', MID, c.mainC, [9, 0.8, 14, 6.2, 19, 28]), tr('mainC', MAIN, c.mainC, [6, 0.8, 13, 6.2, 19, 34]),
      tr('small', SMALL, c.road, [12.5, 0.4, 15, 3.6, 19, 19], { minzoom: 12.5 }), tr('mid', MID, c.road, [9, 0.5, 14, 4.6, 19, 25]), tr('main', MAIN, c.main, [6, 0.5, 13, 4.6, 19, 31]),
      tr('rail', ['rail', 'transit'], c.rail, [12, 0.6, 16, 2], { minzoom: 12, paint: { 'line-color': c.rail, 'line-width': W([12, 0.6, 16, 2]), 'line-dasharray': [3, 2] } }),
      ...(d3 ? [{ id: 'b3', type: 'fill-extrusion', source: 'o', 'source-layer': 'building', minzoom: 13.5, ...(CT ? { maxzoom: 14.4 } : {}), paint: { 'fill-extrusion-color': c.b3, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': look === 'city' ? 1 : 0.88 } }] : []), ...(CT ? CT.houses : []),
      lbl('rn', 'transportation_name', ['match', ['get', 'class'], MAIN.concat(MID, SMALL, PATH), true, false], W([13, 10, 18, 14]), { minzoom: 14.2, layout: { 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-rotation-alignment': 'map' } }),
      lbl('wn', 'water_name', null, 12, { paint: { 'text-color': c.wtxt } }, 'Noto Sans Italic'), lbl('wl', 'waterway', null, 12, { minzoom: 13, layout: { 'symbol-placement': 'line', 'symbol-spacing': 400 }, paint: { 'text-color': c.wtxt } }, 'Noto Sans Italic'),
      lbl('pn', 'poi', ['all', ['match', ['get', 'class'], ['park', 'garden'], true, false], ['<', ['get', 'rank'], 12]], 11.5, { minzoom: 14, paint: { 'text-color': look === 'dark' ? '#7FB08E' : '#4F8A4C' } }, 'Noto Sans Italic'),
      lbl('p1', 'place', ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet'], true, false], 12.5, { minzoom: 11, layout: { 'text-transform': 'uppercase', 'text-letter-spacing': 0.06 } }), lbl('p2', 'place', ['match', ['get', 'class'], ['city', 'town'], true, false], W([6, 12, 14, 20]), null, 'Noto Sans Bold')].concat(CT ? CT.signs : places ? placeLayers(c, look === 'dark') : []) };
}
const rasStyle = (url, max, att) => ({ version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { r: { type: 'raster', tiles: url, tileSize: 256, maxzoom: max, attribution: att } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#EFEDE4' } }, { id: 'r', type: 'raster', source: 'r' }] });
const TOPO = () => rasStyle(['a', 'b', 'c'].map((s) => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`), 17, '© OpenStreetMap, SRTM | © OpenTopoMap (CC-BY-SA)');
const OSM = () => rasStyle(['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], 19, '© OpenStreetMap contributors');
const styleOf = (look, d3, places) => { if (look === 'topo') return TOPO(); const s = vecStyle(look, d3, places), no = window.BMap && BMap.skip; if (no) s.layers = s.layers.filter((l) => !no.includes(l.id)); return s; };   // BMap.skip: only for measuring (tests/phone/city.mjs)
const CREDIT = { topo: '© OpenStreetMap, SRTM · OpenTopoMap', std: 'OpenFreeMap · © OpenStreetMap' };
const LOOKS = ['std', 'light', 'dark', 'topo'];

let lib = null;
function load() { return lib || (lib = new Promise((ok, no) => { if (window.maplibregl) return ok(window.maplibregl);
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/maplibre-gl.css'; document.head.appendChild(l);
  const s = document.createElement('script'); s.src = 'vendor/maplibre-gl.js'; s.onload = () => (window.maplibregl ? ok(window.maplibregl) : no(new Error('lib'))); s.onerror = () => { lib = null; no(new Error('lib')); }; document.head.appendChild(s); })); }
let gl = null;
const canGL = () => { if (gl == null) { try { const c = document.createElement('canvas'); gl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { gl = false; } } return gl; };

const FC = (f) => ({ type: 'FeatureCollection', features: f });
const LN = (co, p) => ({ type: 'Feature', properties: p || {}, geometry: { type: 'LineString', coordinates: co } });
const PT = (la, lo, p) => ({ type: 'Feature', properties: p || {}, geometry: { type: 'Point', coordinates: [lo, la] } });
function ring(la, lo, m) { const o = []; for (let i = 0; i <= 48; i++) { const a = i / 24 * Math.PI; o.push([lo + Math.cos(a) * m / (111320 * Math.cos(la * Math.PI / 180)), la + Math.sin(a) * m / 110540]); } return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [o] } }; }
const ptsOf = (routes) => routes.flatMap((r) => r.segs.flat());
function bounds(pts) { let a = 90, b = -90, c = 180, d = -180; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return [[c, a], [d, b]]; }
// one coloured line per run of the same colour, so a long route stays light
function lines(routes, colorOf) { const f = []; for (const r of routes) for (const s of r.segs) { if (s.length < 2) continue;
  if (r.color) { f.push(LN(s.map((p) => [p[1], p[0]]), { c: r.color, w: r.w || 1, o: f.length, ...(r.d ? { d: 1 } : {}) })); continue; }
  let cur = [[s[0][1], s[0][0]]], col = null; for (let i = 1; i < s.length; i++) { const c = colorOf(s[i][2] || 1.4); if (col && c !== col) { f.push(LN(cur, { c: col })); cur = [cur[cur.length - 1]]; } col = c; cur.push([s[i][1], s[i][0]]); } f.push(LN(cur, { c: col })); }
  return f; }
function overlay(m, look) {
  const E = FC([]), dark = look === 'dark';
  for (const id of ['acc', 'rt', 'here', 'dots']) if (!m.getSource(id)) m.addSource(id, { type: 'geojson', data: E });
  const add = (l) => { if (!m.getLayer(l.id)) m.addLayer(l); }, by = (v) => ['*', v, ['coalesce', ['get', 'w'], 1]], lw = W([8, by(2.5), 13, by(5), 17, by(9)]), J = { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['coalesce', ['get', 'o'], 0] };
  add({ id: 'x-acc', type: 'fill', source: 'acc', paint: { 'fill-color': '#2F8F5B', 'fill-opacity': 0.13 } });
  add({ id: 'x-cas', type: 'line', source: 'rt', layout: J, paint: { 'line-color': dark ? 'rgba(0,0,0,.6)' : '#fff', 'line-width': W([8, ['+', 2.5, by(2.5)], 13, ['+', 4.5, by(5)], 17, ['+', 6, by(9)]]) } });
  add({ id: 'x-rt', type: 'line', source: 'rt', layout: J, paint: { 'line-color': ['get', 'c'], 'line-width': lw } });
  add({ id: 'x-walk', type: 'line', source: 'rt', filter: ['has', 'd'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': W([8, 1.4, 13, 2.2, 17, 4]), 'line-dasharray': [0.1, 2.4] } });
  add({ id: 'x-dots', type: 'circle', source: 'dots', paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
  add({ id: 'x-km', type: 'symbol', source: 'dots', filter: ['has', 'n'], layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 10.5, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
  add({ id: 'x-lab', type: 'symbol', source: 'dots', filter: ['has', 'l'], layout: { 'text-field': ['get', 'l'], 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-max-width': 9, 'text-variable-anchor': ['left', 'right', 'bottom', 'top'], 'text-radial-offset': 0.9, 'text-justify': 'auto' }, paint: { 'text-color': dark ? '#fff' : '#1F2E26', 'text-halo-color': dark ? '#13201A' : '#fff', 'text-halo-width': 2 } });
  add({ id: 'x-here0', type: 'circle', source: 'here', paint: { 'circle-radius': 17, 'circle-color': '#2F8F5B', 'circle-opacity': 0.22 } });
  add({ id: 'x-here', type: 'circle', source: 'here', paint: { 'circle-radius': 8.5, 'circle-color': '#1F9D5B', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3.5 } });
}

// ---------- the map on the screen ----------
let cur = null;   // { key, box, m, ... }
function drop() { if (!cur) return; const c = cur; cur = null; clearTimeout(c.t); try { c.m && c.m.remove(); } catch (e) {} c.box.remove(); }
// Before the screen is drawn again the living map is lifted out; show() puts it back when the same map is wanted.
function lift() { if (cur) { cur.box.remove(); cur.idle = true; } }
function settle() { if (cur && cur.idle) drop(); }
/** o: { key, routes, look, here, center, colorOf, live, d3, pad, onfail(kind), ends, km } */
async function show(el, o) {
  if (!el) return null;
  if (cur && cur.key === o.key && cur.look === o.look) { el.appendChild(cur.box); cur.idle = false; cur.o = Object.assign(cur.o, o); if (cur.m) { cur.m.resize(); } data(cur); if (o.live && o.here && !cur.placed) update({ here: o.here }); return cur; }
  drop(); if (!canGL()) { o.onfail && o.onfail('gl'); return null; }
  const box = document.createElement('div'); box.className = 'bmap'; el.appendChild(box);
  const c = cur = { key: o.key, look: o.look, box, o, follow: true, placed: !!o.here, idle: false, m: null, ok: false, bad: 0, raster: o.look === 'topo' };
  let G; try { G = await load(); } catch (e) { if (cur === c) { drop(); o.onfail && o.onfail('lib'); } return null; }
  if (cur !== c) return null;
  const P = ptsOf(o.routes || []), st = o.here ? [o.here.lo, o.here.la] : o.center ? [o.center[1], o.center[0]] : P.length ? [P[P.length - 1][1], P[P.length - 1][0]] : [7.6869, 45.0703];
  try { c.m = new G.Map({ container: box, style: styleOf(o.look, o.d3, true), center: st, zoom: o.here || P.length ? 16 : o.center ? 15 : 11, attributionControl: { compact: true }, pitchWithRotate: !!o.d3, dragRotate: !!o.d3, maxZoom: 19, fadeDuration: 150, ...(o.d3 ? { pitch: 52, bearing: -20, maxPitch: 68 } : {}) }); }
  catch (e) { drop(); o.onfail && o.onfail('gl'); return null; }
  const m = c.m; cityOn(m); if (!o.d3) try { m.touchZoomRotate.disableRotation(); } catch (e) {}
  m.on('style.load', () => { if (cur !== c) return; overlay(m, o.look); data(c); });
  m.on('click', (e) => { if (cur === c && c.o.ontap) c.o.ontap(e.lngLat.lat, e.lngLat.lng); });
  m.on('dragstart', () => { c.follow = false; box.parentElement && box.parentElement.classList.add('moved'); });
  m.on('sourcedata', (e) => { if ((e.sourceId === 'o' || e.sourceId === 'r') && e.tile) { c.ok = true; } });
  m.on('error', (e) => { c.last = String((e && e.error && e.error.message) || 'error').slice(0, 120); BMap.lastError = c.last; if (c.ok || (e && /glyph|font|sprite/i.test(c.last))) return; if (++c.bad >= 3) other(c); });
  c.t = setTimeout(() => { if (cur === c && !c.ok) other(c); }, 9000);
  if (P.length > 1 && !o.live) fit(c);
  setTimeout(() => { const q = box.querySelector('.maplibregl-ctrl-attrib'); if (q) { q.classList.remove('maplibregl-compact-show'); q.removeAttribute('open'); } }, 6000);   // the credit stays one tap away
  return c;
}
// the vector map can't be reached: try the plain OpenStreetMap picture tiles, then keep the route on a quiet background
function other(c) { if (cur !== c || !c.m) return; if (!c.raster) { c.raster = true; c.bad = 0; c.m.setStyle(OSM()); clearTimeout(c.t); c.t = setTimeout(() => { if (cur === c && !c.ok) other(c); }, 8000); return; }
  if (!c.off) { c.off = true; c.o.onfail && c.o.onfail('tiles'); } }
function data(c) { const m = c.m, o = c.o; if (!m || !m.getSource || !m.getSource('rt')) return;
  m.getSource('rt').setData(FC(lines(o.routes || [], o.colorOf)));
  const h = o.here; m.getSource('here').setData(FC(h ? [PT(h.la, h.lo)] : [])); m.getSource('acc').setData(FC(h && h.acc > 12 ? [ring(h.la, h.lo, Math.min(h.acc, 400))] : []));
  const d = []; if (o.ends) for (const r of o.routes || []) if (r.segs.length) { const s = r.segs[0], e = r.segs[r.segs.length - 1]; d.push(PT(s[0][0], s[0][1], { r: 7, c: '#2FA35B' })); if (e.length > 1) d.push(PT(e[e.length - 1][0], e[e.length - 1][1], { r: 7, c: '#23352B' })); }
  for (const k of o.marks || []) d.push(PT(k[0], k[1], Object.assign({ r: 10, c: '#B5532F' }, k[2] || {})));
  for (const k of o.km || []) d.push(PT(k[0], k[1], { r: 9, c: '#23352B', n: String(k[2]) }));
  m.getSource('dots').setData(FC(d)); }
function update(o) { if (!cur) return; Object.assign(cur.o, o); data(cur); if (o.here && cur.follow && cur.o.live && cur.m && !cur.idle) cur.m.easeTo({ center: [o.here.lo, o.here.la], duration: cur.placed ? 900 : 0, ...(cur.placed ? {} : { zoom: 16.5 }) }), cur.placed = true; }
function recenter() { if (!cur || !cur.m) return; cur.follow = true; cur.box.parentElement && cur.box.parentElement.classList.remove('moved'); const h = cur.o.here; if (h) cur.m.easeTo({ center: [h.lo, h.la], zoom: Math.max(15.5, cur.m.getZoom()), duration: 500 }); else fit(cur); }
function fit(c) { const P = ptsOf(c.o.routes || []); if (P.length > 1) c.m.fitBounds(bounds(P), { padding: c.o.pad || 34, maxZoom: 17, duration: 0 }); }

// ---------- pictures of maps ----------
let shot = null, line = Promise.resolve();
const idle = (m, ms) => new Promise((res) => { let done = false; const end = (v) => { if (!done) { done = true; res(v); } }; m.once('idle', () => end(true)); setTimeout(() => end(false), ms); });
/** A map picture of w x h (canvas pixels) with the route inside "box"; gives { canvas, P(la,lo) -> [x,y], credit } or null when no map can be drawn. */
function snap(o) { const job = line.then(() => snap1(o)).catch(() => { dropShot(); return null; }); line = job; return job; }
// a map that did not get its streets stays empty for ever, also when the internet is back: throw it away, the next picture begins with a new one (his fault of 2026-12-29: the moving routes were gone)
function dropShot() { if (!shot) return; clearTimeout(shot.t); try { shot.m && shot.m.remove(); } catch (e) { /* already gone */ } shot.box.remove(); shot = null; }
async function snap1(o) {
  if (!canGL() || navigator.onLine === false) return null; const G = await load(), ratio = o.ratio || 2, w = Math.round(o.w / ratio), h = Math.round(o.h / ratio), key = o.look + (o.d3 ? '3' : '');
  if (!shot) { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-6000px;top:0;visibility:hidden;pointer-events:none'; document.body.appendChild(box); shot = { box, m: null, key: '' }; }
  clearTimeout(shot.t); shot.t = setTimeout(dropShot, 300000);   // making a new one again and again is hard on a phone's graphics chip
  shot.box.style.width = w + 'px'; shot.box.style.height = h + 'px'; let m = shot.m, ok = false;
  if (!m) { m = shot.m = new G.Map({ container: shot.box, style: styleOf(o.look, o.d3), center: [0, 0], zoom: 2, attributionControl: false, interactive: false, fadeDuration: 0, pixelRatio: ratio, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } }); cityOn(m); shot.key = key; }
  else { m.setPixelRatio(ratio); m.resize(); if (shot.key !== key) { m.setStyle(styleOf(o.look, o.d3), { diff: false }); shot.key = key; } }
  const seen = (e) => { if ((e.sourceId === 'o' || e.sourceId === 'r') && e.tile) ok = true; }; m.on('sourcedata', seen);
  const b = o.box || { x: 0, y: 0, w: o.w, h: o.h }, pd = (o.pad == null ? 60 : o.pad), pad = { left: (b.x + pd) / ratio, top: (b.y + pd) / ratio, right: (o.w - b.x - b.w + pd) / ratio, bottom: (o.h - b.y - b.h + pd) / ratio };
  const bearing = o.bearing || 0, cam = m.cameraForBounds(bounds(o.pts), { padding: pad, maxZoom: 16.6, bearing, pitch: 0 });
  if (!cam) { m.off('sourcedata', seen); return null; }
  m.jumpTo({ center: cam.center, zoom: cam.zoom, bearing, pitch: o.pitch || 0 });
  if (o.pitch) {   // tilted: place the route in its box and come as close as it allows
    const bx = () => { let a = 1e9, b2 = -1e9, c = 1e9, d = -1e9; for (const p of o.pts) { const q = m.project([p[1], p[0]]); a = Math.min(a, q.x); b2 = Math.max(b2, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); } return [a, b2, c, d]; };
    for (let i = 0; i < 14; i++) { const [a, b2, c, d] = bx(), W0 = w - pad.left - pad.right, H0 = h - pad.top - pad.bottom, k = Math.min(W0 / Math.max(1, b2 - a), H0 / Math.max(1, d - c)), dz = Math.max(-1, Math.min(1, Math.log2(k) * 0.8)), z = Math.min(16.9, m.getZoom() + dz);
      m.jumpTo({ zoom: z }); const e = bx(); m.jumpTo({ center: m.unproject([w / 2 + (e[0] + e[1]) / 2 - (pad.left + W0 / 2), h / 2 + (e[2] + e[3]) / 2 - (pad.top + H0 / 2)]) }); if (Math.abs(dz) < 0.03) break; }
  }
  let full = await idle(m, o.ms || 12000);
  if (!full) full = m.areTilesLoaded && m.areTilesLoaded();
  if (!ok) ok = (() => { try { return m.querySourceFeatures(o.look === 'topo' ? 'r' : 'o', { sourceLayer: 'transportation' }).length > 0; } catch (e) { return o.look === 'topo' && full; } })();
  m.off('sourcedata', seen); if (!ok) { dropShot(); return null; }
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const x = c.getContext('2d'); m.redraw && m.redraw(); x.drawImage(m.getCanvas(), 0, 0, o.w, o.h);
  // where every point of the route lies in the picture (also right for the tilted 3D view)
  const T = m.transform && m.transform.clone ? m.transform.clone() : null, prj = (la, lo) => { const q = m.project([lo, la]); return [q.x * ratio, q.y * ratio]; };
  const segs = (o.segs || []).map((s) => s.map((p) => { const q = prj(p[0], p[1]); return [q[0], q[1], p[2]]; }));
  return { canvas: c, segs, credit: CREDIT[o.look] || CREDIT.std };
}

// ---------- a camera that follows a route over the 3D map (film.js, 1.0.42) ----------
/** o: { w, h (canvas pixels), look, pts: [{la, lo}], color, casing, top, bottom } gives { at({la, lo, br, zoom, f, out}, ms), canvas(), project(la, lo), close() } or null */
async function film(o) {
  if (!canGL() || navigator.onLine === false) return null; const G = await load(), w = o.w / 2, h = o.h / 2, box = document.createElement('div'); box.style.cssText = `position:fixed;left:-6000px;top:0;width:${w}px;height:${h}px;visibility:hidden;pointer-events:none`; document.body.appendChild(box);
  const bb = bounds(o.pts.map((p) => [p.la, p.lo])), m = new G.Map({ container: box, style: styleOf(o.look, true), center: [o.pts[0].lo, o.pts[0].la], zoom: 15, attributionControl: false, interactive: false, fadeDuration: 0, pixelRatio: 2, maxPitch: 70, canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true } });
  cityOn(m); let ok = false; m.on('sourcedata', (e) => { if (e.sourceId === 'o' && e.tile) ok = true; }); const close = () => { try { m.remove(); } catch (e) { /* already gone */ } box.remove(); };
  if (!await new Promise((r) => { m.once('style.load', () => r(true)); setTimeout(() => r(false), 12000); })) { close(); return null; }
  if (!o.free) { m.addSource('way', { type: 'geojson', lineMetrics: true, data: LN(o.pts.map((p) => [p.lo, p.la])) }); const J = { 'line-cap': 'round', 'line-join': 'round' }, G0 = (c) => ['step', ['line-progress'], c, 0.0001, 'rgba(0,0,0,0)'];
  m.addLayer({ id: 'w0', type: 'line', source: 'way', layout: J, paint: { 'line-color': '#17231A', 'line-opacity': 0.22, 'line-width': 6 } }); m.addLayer({ id: 'w1', type: 'line', source: 'way', layout: J, paint: { 'line-gradient': G0(o.casing), 'line-width': 13 } }); m.addLayer({ id: 'w2', type: 'line', source: 'way', layout: J, paint: { 'line-gradient': G0(o.color), 'line-width': 8 } }); }
  const pad = { left: 30, right: 30, top: o.top / 2 + 24, bottom: o.bottom / 2 + 10 }; let all = null;
  const wait = (ms) => new Promise((r) => { let d = false; const e = () => { if (!d) { d = true; r(); } }; m.once('idle', e); setTimeout(e, ms); });
  // for a film of many ways (07c-films.js): fit() = a camera from which the whole place is seen at each of these bearings, look() = stand there
  const settled = async (ms) => { m.redraw(); if (!m.areTilesLoaded()) { await wait(ms); m.redraw(); } if (!ok) { for (let k = 0; k < 40 && !ok; k++) await wait(500); if (!ok) throw new Error('no_map'); m.redraw(); } };
  const fit = (P, brs) => { const q = brs.map((b) => m.cameraForBounds(bounds(P), { padding: { left: 50, right: 50, top: 40, bottom: 40 }, maxZoom: 16.2, bearing: b, pitch: 0 })).filter(Boolean); if (!q.length) return { lo: P[0][1], la: P[0][0], z: 14 }; return { lo: q[0].center.lng, la: q[0].center.lat, z: Math.min(...q.map((c) => c.zoom)) - 0.2 }; };
  const look = async (c, b, ms) => { m.jumpTo({ center: [c.lo, c.la], zoom: c.z, bearing: b, pitch: 50, padding: pad }); await settled(ms); };
  return { fit, look, canvas: () => m.getCanvas(), project: (la, lo) => { const q = m.project([lo, la]); return [q.x * 2, q.y * 2]; }, close,
    at: async (c, ms) => { if (c.out > 0 && !all) { const q = m.cameraForBounds(bb, { padding: { left: 60, right: 60, top: 50, bottom: 40 }, maxZoom: 16, bearing: c.br, pitch: 0 }); all = q ? { lo: q.center.lng, la: q.center.lat, z: q.zoom - 0.75, br: c.br } : { lo: c.lo, la: c.la, z: c.zoom, br: c.br }; }
      const u = c.out || 0, mix = (a, b) => a + (b - a) * u; m.jumpTo({ center: all ? [mix(c.lo, all.lo), mix(c.la, all.la)] : [c.lo, c.la], zoom: all ? mix(c.zoom, all.z) : c.zoom, bearing: all ? mix(c.br, all.br) : c.br, pitch: (c.pitch || 58) - 20 * u, padding: pad });
      const f = Math.min(0.9999, Math.max(0.0002, c.f)), on = (id, col) => m.setPaintProperty(id, 'line-gradient', c.f >= 1 ? ['step', ['line-progress'], col, 0.99995, col] : ['step', ['line-progress'], col, f, 'rgba(0,0,0,0)']); on('w1', o.casing); on('w2', o.color);
      await settled(ms); } };
}

// ---------- small map pictures for cards, kept on the phone ----------
const mem = new Map(); let db = null;
const open = () => db || (db = new Promise((ok) => { try { const r = indexedDB.open('breath-maps', 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } }));
const get = async (k) => { const d = await open(); if (!d) return null; return new Promise((ok) => { const r = d.transaction('m').objectStore('m').get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); }); };
const put = async (k, v) => { const d = await open(); if (!d) return; try { const s = d.transaction('m', 'readwrite').objectStore('m'); s.put(v, k); const n = s.count(); n.onsuccess = () => { if (n.result > 300) { let left = 80; s.openKeyCursor().onsuccess = (e) => { const c = e.target.result; if (c && left-- > 0) { s.delete(c.key); c.continue(); } }; } }; } catch (e) {} };
const hash = (s) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/** The picture (object URL) of a card map with its route drawn on it, or null. draw(ctx, segs, w, h) paints the route. */
async function card(route, o, draw) {
  const k = hash(JSON.stringify(route) + o.w + 'x' + o.h + o.look + (o.color || '')) + 'b'; if (mem.has(k)) return mem.get(k);
  const old = await get(k); if (old) { const u = URL.createObjectURL(old); mem.set(k, u); return u; }
  const s = await snap({ w: o.w, h: o.h, look: o.look, pts: route.flat(), segs: o.segs || route, pad: o.pad || 90, ms: 9000 }); if (!s) return null;
  const x = s.canvas.getContext('2d'); draw(x, s.segs, o.w, o.h);
  const b = await new Promise((ok) => s.canvas.toBlob(ok, 'image/jpeg', 0.86)); if (!b) return null; put(k, b); const u = URL.createObjectURL(b); mem.set(k, u); return u;
}
// a map without its line, and where the line lies on it: for a moving map inside Breath (07d-moving.js)
const scenes = new Map(), sceneKey = (route, o) => hash(JSON.stringify(route) + o.w + 'x' + o.h + o.look + (o.d3 ? '3' : '')) + 'v', sceneNow = (route, o) => scenes.get(sceneKey(route, o)) || null;
async function scene(route, o) { const k = sceneKey(route, o); if (scenes.has(k)) return scenes.get(k); const keep = (x) => { const z = { u: URL.createObjectURL(x.b), segs: x.segs }; scenes.set(k, z); return z; }; const old = await get(k); if (old && old.b) return keep(old);
  let br = 0; if (o.d3) { const f = route.flat(), a = f[0]; let q = a, m = 0; for (const p of f) { const d = Math.hypot(p[0] - a[0], (p[1] - a[1]) * Math.cos(a[0] * Math.PI / 180)); if (d > m) { m = d; q = p; } } br = Math.atan2((q[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), q[0] - a[0]) * 180 / Math.PI + 35; }
  const s = await snap({ w: o.w, h: o.h, look: o.look, d3: o.d3, pitch: o.pitch, bearing: br, pts: route.flat(), segs: route, pad: o.pad, ms: 9000 }); if (!s) return null; const b = await new Promise((ok) => s.canvas.toBlob(ok, 'image/jpeg', 0.86)); if (!b) return null; const x = { b, segs: s.segs.map((l) => l.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])) }; put(k, x); return keep(x); }
const cardKey = (route, o) => mem.get(hash(JSON.stringify(route) + o.w + 'x' + o.h + o.look + (o.color || '')) + 'b') || '';
window.BMap = { center: (la, lo, z) => { if (cur && cur.m) cur.m.jumpTo({ center: [lo, la], zoom: z }); }, fit: () => { if (cur && cur.m) fit(cur); }, show, update, recenter, lift, settle, drop, snap, film, card, cardKey, scene, sceneNow, LOOKS, canGL, get cur() { return cur; }, lastError: '' };
}
