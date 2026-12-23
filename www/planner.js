// The way to a place, planned inside Breath (1.0.30): the shortest, a little more (to reach today's minutes) and one you rarely took; and a loop of so many minutes.
// Roads and paths: OpenStreetMap, worked out by an OSRM server; places: Photon. The addresses are in config.js (routing, places), so another server needs no new code.
// The servers are shared and free: one question per second at most, answers are kept while Breath is open. Only the start, the destination and points in between are sent.
(() => {
  const cfg = () => (window.BREATH_CONFIG || {}), SRV = () => cfg().routing || 'https://routing.openstreetmap.de', PLC = () => cfg().places || 'https://photon.komoot.io';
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
  let line = Promise.resolve(), last = 0; const mem = new Map(), GAP = () => (Planner.gap == null ? 1050 : Planner.gap);
  function ask(url, stop) { if (mem.has(url)) return Promise.resolve(mem.get(url));
    const job = line.then(async () => { if (stop && stop()) throw new Error('stop'); const w = last + GAP() - Date.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); if (stop && stop()) throw new Error('stop'); last = Date.now();
      const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); let r; try { r = await fetch(url, { signal: c.signal }); } catch (e) { throw new Error('net'); } finally { clearTimeout(t); }
      if (r.status === 429) throw new Error('busy'); const j = await r.json().catch(() => null); if (!j) throw new Error('net'); if (mem.size > 120) mem.clear(); mem.set(url, j); return j; });
    line = job.catch(() => {}); return job; }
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
    const short = Object.assign({ id: 'short' }, all[0]), pool = all.slice(1); short.fresh = fresh(short.pts, S); o.step && o.step([short]);
    const add = typeof o.addM === 'function' ? o.addM(short.m) : o.addM, want = short.m + add, mid = [(o.from[0] + o.to[0]) / 2, (o.from[1] + o.to[1]) / 2], b = bear(o.from, o.to), f = Math.max(1.05, Math.min(1.6, short.m / Math.max(1, d)));
    const score = (r) => Math.abs(r.m - want) / Math.max(150, add) + twice(r.pts) * 2.5 + Math.max(0, shared(r.pts, short.pts) - 0.35) * 1.2 - fresh(r.pts, S) * 0.35 * (S.size ? 1 : 0);
    const good = (r) => r.m > short.m + Math.min(120, add * 0.35) && r.m < want + Math.max(250, add * 0.6) && twice(r.pts) < 0.16;
    let h = Math.max(120, Math.sqrt(Math.max(0, (want / f) ** 2 - d * d)) / 2);
    for (const [side, k] of [[90, 1], [-90, 1], [90, 0], [-90, 0]]) {
      const best = pool.filter(good).sort((x, y) => score(x) - score(y))[0]; if (best && score(best) < 0.45 && pool.length > 2) break;
      try { const at = k ? mid : move(o.from, d * 0.3, b), r = (await way(o.kind, [o.from, move(at, k ? h : h * 0.8, b + side), o.to], false, o.stop))[0]; pool.push(r); if (k && r.m > want * 1.35) h *= 0.6; else if (k && r.m < short.m + add * 0.4) h *= 1.5; }
      catch (e) { if (/stop|net|busy/.test(e.message)) { if (e.message === 'stop') throw e; break; } }
    }
    const out = [short], more = pool.filter(good).sort((x, y) => score(x) - score(y))[0];
    if (more) out.push(Object.assign({ id: 'more', fresh: fresh(more.pts, S) }, more));
    if (S.size) { const nw = pool.filter((r) => r !== more && r.m < short.m * 1.5 + 300 && twice(r.pts) < 0.16 && shared(r.pts, short.pts) < 0.8).map((r) => Object.assign({ id: 'new' }, r, { fresh: fresh(r.pts, S) })).sort((x, y) => y.fresh - x.fresh)[0];
      if (nw && nw.fresh > Math.max(short.fresh, more ? out[1].fresh : 0) + 0.12) out.push(nw); }
    return out;
  }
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
  // ---------- on the way: how far along, how far off ----------
  function along(P, at) { let best = 1e9, i0 = 0; for (let i = 0; i < P.length; i++) { const d = dist(P[i], at); if (d < best) { best = d; i0 = i; } }
    let seg = best; for (const i of [i0 - 1, i0]) if (i >= 0 && i + 1 < P.length) { const a = P[i], b = P[i + 1], L = dist(a, b); if (L < 1) continue; const k = Math.cos(a[0] * R), ax = (b[1] - a[1]) * k, ay = b[0] - a[0], t = Math.max(0, Math.min(1, ((at[1] - a[1]) * k * ax + (at[0] - a[0]) * ay) / (ax * ax + ay * ay))); seg = Math.min(seg, dist([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], at)); }
    return { off: seg, left: len(P.slice(i0)), i: i0 }; }
  const Planner = { plan, loop, search, along, dist, len, peel, twice, fresh, known, shared, move, bear, gap: null, clear: () => mem.clear() };
  window.Planner = Planner;
})();
