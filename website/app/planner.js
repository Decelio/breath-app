// The way to a place, planned inside Breath. First what any map would say (tram, bus, metro, on foot, by bike), then the same way with a LITTLE more walking:
// get off one stop earlier (1.0.31, the owner's idea of Breath: never turn 80 minutes on foot into 90). And a loop of so many minutes.
// Timetables: Transitous (MOTIS); open source and non-commercial use only, at most about 720 questions a day for all people together.
// Roads and paths: OpenStreetMap, worked out by an OSRM server; places: Photon. The addresses are in config.js (routing, places), so another server needs no new code.
// The servers are shared and free: one question per second at most, answers are kept while Breath is open. Only the start, the destination and points in between are sent.
(() => {
  const cfg = () => (window.BREATH_CONFIG || {}), SRV = () => cfg().routing || 'https://routing.openstreetmap.de', PLC = () => cfg().places || 'https://photon.komoot.io', TRN = () => cfg().transit || 'https://api.transitous.org';
  const RIDE = { bike: 1, mtb: 1 }, R = Math.PI / 180, M = 111320;
  const dist = (a, b) => { const x = (b[1] - a[1]) * Math.cos((a[0] + b[0]) / 2 * R), y = b[0] - a[0]; return Math.sqrt(x * x + y * y) * M; };
  const len = (P) => { let s = 0; for (let i = 1; i < P.length; i++) s += dist(P[i - 1], P[i]); return s; };
  const move = (p, m, deg) => [p[0] + m * Math.cos(deg * R) / M, p[1] + m * Math.sin(deg * R) / (M * Math.cos(p[0] * R))];
  const bear = (a, b) => (Math.atan2((b[1] - a[1]) * Math.cos((a[0] + b[0]) / 2 * R), b[0] - a[0]) / R + 360) % 360;
  // a point every 25 m: roads have few points on a straight line
  function even(P, step) { step = step || 25; const o = [P[0]]; for (let i = 1; i < P.length; i++) { const d = dist(P[i - 1], P[i]), n = Math.floor(d / step); for (let k = 1; k <= n; k++) { const f = k / (n + 1); o.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]); } o.push(P[i]); } return o; }
  // ---------- where you have been: cells of about 35 m; a way counts as known when it or a neighbour cell was visited ----------
  const CELL = 35, ck = (p, da, db) => (Math.round(p[0] * M / CELL) + (da || 0)) + ',' + (Math.round(p[1] * M * Math.cos(Math.round(p[0]) * R) / CELL) + (db || 0));
  function known(routes) { const S = new Set(); for (const r of routes) if (r && r.length > 1) for (const p of even(r, 30)) S.add(ck(p)); return S; }
  function fresh(P, S) { if (!S.size) return 1; const E = even(P, 30); let n = 0; for (const p of E) { let hit = false; for (let a = -1; a < 2 && !hit; a++) for (let b = -1; b < 2 && !hit; b++) hit = S.has(ck(p, a, b)); if (!hit) n++; } return n / E.length; }
  // the part of a route that is walked twice (there and back on the same street)
  function twice(P) { const E = even(P, 25), S = new Map(); let n = 0; E.forEach((p, i) => { const k = ck(p); if (S.has(k) && i - S.get(k) > 6) n++; else if (!S.has(k)) S.set(k, i); }); return n / E.length; }
  function shared(P, Q) { const S = known([Q]); return 1 - fresh(P, S); }
  // a point in between may lie in a dead end: cut the way in and out again
  function peel(P) { const o = []; for (const p of P) { o.push(p); while (o.length > 2 && dist(o[o.length - 1], o[o.length - 3]) < 1) { o.pop(); o.pop(); } } return o; }

  // ---------- one question at a time, one per second ----------
  const lines = {}, mem = new Map(), GAP = () => (Planner.gap == null ? 1050 : Planner.gap);
  function ask(url, stop) { if (mem.has(url)) return Promise.resolve(mem.get(url));
    const H = url.split('/')[2], Q = lines[H] || (lines[H] = { line: Promise.resolve(), last: 0 });   // every server has its own queue
    const job = Q.line.then(async () => { if (stop && stop()) throw new Error('stop'); const w = Q.last + GAP() - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); if (stop && stop()) throw new Error('stop'); Q.last = Date.now();
      const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); let r; try { r = await fetch(url, { signal: c.signal }); } catch (e) { throw new Error('net'); } finally { clearTimeout(t); }
      if (r.status === 429) throw new Error('busy'); const j = await r.json().catch(() => null); if (!j) throw new Error('net'); if (mem.size > 120) mem.clear(); mem.set(url, j); return j; });
    Q.line = job.catch(() => {}); return job; }
  async function way(kind, pts, alt, stop) {
    const j = await ask(`${SRV()}/routed-${RIDE[kind] ? 'bike' : 'foot'}/route/v1/${RIDE[kind] ? 'bike' : 'foot'}/${pts.map((p) => p[1].toFixed(5) + ',' + p[0].toFixed(5)).join(';')}?overview=full&geometries=geojson&continue_straight=true${alt ? '&alternatives=2' : ''}`, stop);
    if (j.code !== 'Ok' || !j.routes || !j.routes.length) throw new Error('noway');
    const W = j.waypoints || []; if (W.length && Math.max(W[0].distance || 0, W[W.length - 1].distance || 0) > 600) throw new Error('far');   // no path near the start or the destination
    return j.routes.map((r) => { const P = pts.length > 2 ? peel(r.geometry.coordinates.map((c) => [c[1], c[0]])) : r.geometry.coordinates.map((c) => [c[1], c[0]]); return { pts: P, m: len(P) }; });
  }
  // ---------- to a place ----------
  /** o: { from, to, kind, addM (metres more than the shortest), history: [routes], stop(), step(list) } -> [{ id: 'short'|'more'|'new', pts, m, fresh }] */
  async function plan(o) {
    const d = dist(o.from, o.to); if (d < 40) throw new Error('near'); if (d > (RIDE[o.kind] ? 60000 : 20000)) throw new Error('long');
    const S = known(o.history || []), all = await way(o.kind, [o.from, o.to], true, o.stop); all.sort((a, b) => a.m - b.m);
    const short = Object.assign({ id: 'short' }, all[0]), pool = all.slice(1); short.fresh = fresh(short.pts, S); o.step && o.step([short]); if (o.only) return [short];
    const add = typeof o.addM === 'function' ? o.addM(short.m) : o.addM, want = short.m + add, mid = [(o.from[0] + o.to[0]) / 2, (o.from[1] + o.to[1]) / 2], b = bear(o.from, o.to), f = Math.max(1.05, Math.min(1.6, short.m / Math.max(1, d)));
    const score = (r) => Math.abs(r.m - want) / Math.max(150, add) + twice(r.pts) * 2.5 + Math.max(0, shared(r.pts, short.pts) - 0.35) * 1.2 - fresh(r.pts, S) * 0.35 * (S.size ? 1 : 0);
    const good = (r) => r.m > short.m + Math.min(120, add * 0.35) && r.m < want + Math.max(250, add * 0.6) && twice(r.pts) < 0.16;
    let h = Math.max(80, Math.sqrt(Math.max(0, (want / f) ** 2 - d * d)) / 2);
    if (add > 0) for (const [side, k] of [[90, 1], [-90, 1], [90, 0], [-90, 0]]) {
      const best = pool.filter(good).sort((x, y) => score(x) - score(y))[0]; if (best && score(best) < 0.45 && pool.length > 2) break;
      try { const at = k ? mid : move(o.from, d * 0.3, b), r = (await way(o.kind, [o.from, move(at, k ? h : h * 0.8, b + side), o.to], false, o.stop))[0]; pool.push(r); if (k && r.m > want * 1.35) h *= 0.6; else if (k && r.m < short.m + add * 0.4) h *= 1.5; }
      catch (e) { if (/stop|net|busy/.test(e.message)) { if (e.message === 'stop') throw e; break; } }
    }
    const out = [short], more = add <= 0 ? null : pool.filter(good).sort((x, y) => score(x) - score(y))[0];
    if (more) out.push(Object.assign({ id: 'more', fresh: fresh(more.pts, S) }, more));
    if (S.size) { const nw = pool.filter((r) => r !== more && r.m < short.m * 1.5 + 300 && twice(r.pts) < 0.16 && shared(r.pts, short.pts) < 0.8).map((r) => Object.assign({ id: 'new' }, r, { fresh: fresh(r.pts, S) })).sort((x, y) => y.fresh - x.fresh)[0];
      if (nw && nw.fresh > Math.max(short.fresh, more ? out[1].fresh : 0) + 0.12) out.push(nw); }
    return out;
  }
  // ---------- tram, bus, metro, train ----------
  function poly(str, prec) { const f = 10 ** (prec || 6), P = []; let i = 0, la = 0, lo = 0; const next = () => { let r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r += (b & 31) * 2 ** sh; sh += 5; } while (b >= 32); return r % 2 ? -(r + 1) / 2 : r / 2; }; while (i < str.length) { la += next(); lo += next(); P.push([la / f, lo / f]); } return P; }
  const nice = (n) => { n = String(n || '').replace(/^Fermata\s+\d+\s*-\s*/i, '').trim(); return n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s.'(\/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : n; };
  const spot = (p, arr) => ({ n: nice(p.name), la: p.lat, lo: p.lon, t: Date.parse((arr ? p.arrival : p.departure) || p.arrival || p.departure) });
  function trip(it) {
    const legs = it.legs.map((g) => { const P = g.legGeometry && g.legGeometry.points ? poly(g.legGeometry.points, g.legGeometry.precision) : [[g.from.lat, g.from.lon], [g.to.lat, g.to.lon]], b = { mode: g.mode, from: spot(g.from), to: spot(g.to, true), pts: P, dep: Date.parse(g.startTime), arr: Date.parse(g.endTime) };
      return g.mode === 'WALK' ? Object.assign(b, { m: g.distance || len(P) }) : Object.assign(b, { line: g.displayName || g.routeShortName || g.mode, head: nice(g.headsign), color: /^[0-9a-f]{6}$/i.test(g.routeColor || '') ? '#' + g.routeColor : '', ink: /^[0-9a-f]{6}$/i.test(g.routeTextColor || '') ? '#' + g.routeTextColor : '', live: !!g.realTime, stops: (g.intermediateStops || []).filter((x) => !x.cancelled).map((x) => spot(x, true)) }); })
      .filter((g) => g.mode !== 'WALK' || g.m > 15);
    return sums({ id: 'tram', legs });
  }
  function sums(r) { const W = r.legs.filter((g) => g.mode === 'WALK'); r.dep = r.legs[0].dep; r.arr = r.legs[r.legs.length - 1].arr; r.m = W.reduce((s, g) => s + g.m, 0); r.wmin = W.reduce((s, g) => s + (g.arr - g.dep), 0) / 6e4; r.mins = Math.round((r.arr - r.dep) / 6e4); r.pts = r.legs.flatMap((g) => g.pts); return r; }
  /** o: { from, to, at (ms), lang, stop() } -> the usual trips, the one that arrives first at the top */
  async function transit(o) {
    const c = (p) => p[0].toFixed(5) + ',' + p[1].toFixed(5), at = Math.floor((o.at || Date.now()) / 6e4) * 6e4;
    const j = await ask(`${TRN()}/api/v5/plan?fromPlace=${c(o.from)}&toPlace=${c(o.to)}&time=${new Date(at).toISOString().replace('.000', '')}&numItineraries=4&maxItineraries=5&maxPreTransitTime=900&maxPostTransitTime=900&language=${o.lang || 'en'}`, o.stop), seen = {};
    return (j.itineraries || []).filter((it) => it.legs && it.legs.some((g) => g.mode !== 'WALK') && !it.legs.some((g) => g.cancelled)).map(trip).sort((a, b) => a.arr - b.arr || a.m - b.m)
      .filter((r) => { const k = r.legs.filter((g) => g.line).map((g) => g.line).join('>'); return !seen[k] && (seen[k] = 1); }).slice(0, 3);
  }
  /** The same trip with a little more walking. o: { pace (min per km), want, max (extra minutes), stop() }. First idea: get off earlier. Second: get on one stop later. null when nothing sensible is there. */
  async function bitMore(r, to, from, o) {
    const T = r.legs.map((g, i) => (g.mode === 'WALK' ? -1 : i)).filter((i) => i >= 0), z = T[T.length - 1], g = r.legs[z], tail = r.legs.slice(z + 1).reduce((s, x) => s + x.m, 0), min = (m) => m / 1000 * o.pace, pick = (L) => L.filter((x) => x.add >= 3 && x.add <= o.max + 1).sort((a, b) => Math.abs(a.add - o.want) - Math.abs(b.add - o.want))[0];
    const off = pick(g.stops.map((s, k) => ({ s, k, n: g.stops.length - k, add: min(dist([s.la, s.lo], to) * 1.28 - tail) })).filter((x) => x.n <= (o.stops || 4) && dist([x.s.la, x.s.lo], [g.from.la, g.from.lo]) > 250));
    if (off) { const w = (await way('walk', [[off.s.la, off.s.lo], to], false, o.stop))[0], add = min(w.m - tail);
      if (add >= 2.5 && add <= o.max + 2) { const cut = near(g.pts, off.s), legs = r.legs.slice(0, z).concat(Object.assign({}, g, { to: off.s, arr: off.s.t, stops: g.stops.slice(0, off.k), pts: g.pts.slice(0, cut + 1).concat([[off.s.la, off.s.lo]]) }), { mode: 'WALK', from: off.s, to: { n: '', la: to[0], lo: to[1] }, pts: w.pts, m: w.m, dep: off.s.t, arr: off.s.t + min(w.m) * 6e4 });
        return Object.assign(sums({ id: 'stop', legs }), { how: 'off', stopN: off.n, stop: off.s.n, line: g.line, add: Math.max(1, Math.round(add)), later: Math.round((legs[legs.length - 1].arr - r.arr) / 6e4) }); } }
    const f = T[0], h = r.legs[f], head = r.legs.slice(0, f).reduce((s, x) => s + x.m, 0), on = pick(h.stops.map((s, k) => ({ s, k, n: k + 1, add: min(dist(from, [s.la, s.lo]) * 1.28 - head) })).filter((x) => x.n <= 3 && dist([x.s.la, x.s.lo], [h.to.la, h.to.lo]) > 250));
    if (!on) return null; const w = (await way('walk', [from, [on.s.la, on.s.lo]], false, o.stop))[0], add = min(w.m - head), dep = on.s.t - (min(w.m) + 1) * 6e4;
    if (add < 2.5 || add > o.max + 2 || dep < (o.at || Date.now()) - 6e4) return null;
    const legs = [{ mode: 'WALK', from: { n: '', la: from[0], lo: from[1] }, to: on.s, pts: w.pts, m: w.m, dep, arr: on.s.t - 6e4 }, Object.assign({}, h, { from: on.s, dep: on.s.t, stops: h.stops.slice(on.k + 1), pts: [[on.s.la, on.s.lo]].concat(h.pts.slice(near(h.pts, on.s))) })].concat(r.legs.slice(f + 1));
    return Object.assign(sums({ id: 'stop', legs }), { how: 'on', stopN: on.n, stop: on.s.n, line: h.line, add: Math.max(1, Math.round(add)), later: 0, sooner: Math.max(0, Math.round((r.dep - dep) / 6e4)) });
  }
  function near(P, s) { let b = 1e9, k = 0; P.forEach((p, i) => { const d = dist(p, [s.la, s.lo]); if (d < b) { b = d; k = i; } }); return k; }
  // ---------- a loop: back where you started, after about so many metres ----------
  /** o: { from, kind, m, history, stop(), step(list), turn } -> up to 2 loops, the least known first */
  async function loop(o) {
    const S = known(o.history || []), L = [], r0 = o.m / 1.28 / (2 * Math.PI); let n = 0;
    // one direction after the other; each gets a second try with the right size (streets are longer than a circle, or a river cuts them short)
    for (const d of [0, 180, 90, 270]) { if (n >= 7 || L.filter((x) => x.ok).length > 1) break; let r = r0;
      for (let k = 0; k < 3 && n < 7; k++) {
        const dir = (o.turn || 0) + d, c = move(o.from, r, dir), P = [-120, 120].map((a) => move(c, r, dir + 180 + a)); n++;
        try { const q = (await way(o.kind, [o.from, ...P, o.from], false, o.stop))[0], tw = twice(q.pts), off = Math.abs(q.m - o.m) / o.m, ok = tw < 0.22 && off < 0.2; if (q.m > 200) L.push({ id: 'loop', pts: q.pts, m: q.m, tw, off, ok, fresh: fresh(q.pts, S) });
          if (ok || tw > 0.45) break; r *= Math.max(0.5, Math.min(2, o.m / Math.max(100, q.m))); }
        catch (e) { if (/stop|net|busy/.test(e.message)) { if (e.message === 'stop' || !L.length) throw e; n = 99; } break; }
      } }
    L.sort((a, b) => (b.ok - a.ok) || (a.off + a.tw * 2 - a.fresh * 0.4) - (b.off + b.tw * 2 - b.fresh * 0.4)); if (!L.length) throw new Error('noway');
    return L.filter((x, i) => i === 0 || (x.ok && shared(x.pts, L[0].pts) < 0.7)).slice(0, 2);
  }
  // ---------- places by name ----------
  async function search(q, near, lang) {
    const j = await ask(`${PLC()}/api/?q=${encodeURIComponent(q)}&limit=6${near ? `&lat=${near[0].toFixed(3)}&lon=${near[1].toFixed(3)}` : ''}${/^(en|de|fr|it)$/.test(lang) && lang !== 'it' ? '&lang=' + lang : ''}`);
    const seen = {}; return (j.features || []).map((f) => { const p = f.properties || {}, st = [p.street, p.housenumber].filter(Boolean).join(' '), n = p.name || st || p.city || ''; return { n, sub: [p.name ? st : '', p.district && p.district !== n ? p.district : '', p.city !== n ? p.city : '', p.country].filter(Boolean).join(', '), la: f.geometry.coordinates[1], lo: f.geometry.coordinates[0] }; })
      .filter((x) => x.n && !seen[x.n + x.sub] && (seen[x.n + x.sub] = 1)).map((x) => Object.assign(x, near ? { m: dist(near, [x.la, x.lo]) } : {})).filter((x, i, L) => !near || x.m < 60000 || !L.some((y) => y.m < 60000));   // the station of another city is no help
  }
  /** Cities only, in their own language and with their country, for the ranking of places */
  async function cities(q) { const j = await ask(`${PLC()}/api/?q=${encodeURIComponent(q)}&limit=8&layer=city`), seen = {};
    return (j.features || []).map((f) => f.properties || {}).filter((p) => p.name && /^[A-Za-z]{2}$/.test(p.countrycode || '')).map((p) => ({ city: String(p.name).slice(0, 60), state: p.state || '', country: p.countrycode.toUpperCase() })).filter((c) => { const k = c.city + c.state + c.country; return !seen[k] && (seen[k] = 1); }).slice(0, 6); }
  // ---------- on the way: how far along, how far off ----------
  function along(P, at) { let best = 1e9, i0 = 0; for (let i = 0; i < P.length; i++) { const d = dist(P[i], at); if (d < best) { best = d; i0 = i; } }
    let seg = best; for (const i of [i0 - 1, i0]) if (i >= 0 && i + 1 < P.length) { const a = P[i], b = P[i + 1], L = dist(a, b); if (L < 1) continue; const k = Math.cos(a[0] * R), ax = (b[1] - a[1]) * k, ay = b[0] - a[0], t = Math.max(0, Math.min(1, ((at[1] - a[1]) * k * ax + (at[0] - a[0]) * ay) / (ax * ax + ay * ay))); seg = Math.min(seg, dist([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], at)); }
    return { off: seg, left: len(P.slice(i0)), i: i0 }; }
  const Planner = { transit, bitMore, poly, trip, plan, loop, search, cities, along, dist, len, peel, twice, fresh, known, shared, move, bear, gap: null, clear: () => mem.clear() };
  window.Planner = Planner;
})();
