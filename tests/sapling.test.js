// The sapling that walks on Home (www/nafi-live.js), without a screen: the same movement as before, and what it does while nobody can see it.
// Run: node tests/sapling.test.js      new pictures of the movement, only when it is MEANT to change: node tests/sapling.test.js write
const fs = require('fs'), path = require('path'), W = path.join(__dirname, '..', 'www'), SNAP = path.join(__dirname, 'sapling.walk.json');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAILED: ' + m); } };
// a small page: a clock turned by hand, a canvas whose WebGL only remembers what it was told to draw
function world() {
  const w = { now: 0, q: [], id: 0, covered: false, bottom: 400, layouts: 0, frames: 0, pts: null };
  const gl = new Proxy({}, { get: (o, k) => k === 'bufferSubData' ? (a, b, d) => { w.pts = d; w.frames++; } : k === 'getAttribLocation' ? () => 0 : /^[A-Z_]+$/.test(k) ? k : () => ({}) });
  const cls = { add() {}, remove() {} }, x2d = { drawImage() {} };
  w.tufts = { n: 0, last: '', setAttribute(k, v) { this.n++; this.last = v; }, style: {}, getAttribute() { return this.last; } };
  const host = { isConnected: true, classList: cls, appendChild(c) { c.isConnected = true; c.parentNode = host; }, querySelector: (s) => (s === '.nf-tufts' ? w.tufts : null) };
  const canvas = () => ({ style: {}, setAttribute() {}, addEventListener(k, f) { this['on' + k] = f; }, isConnected: false, remove() { this.isConnected = false; }, getContext: (k) => (k === 'webgl' ? gl : x2d), getBoundingClientRect: () => { w.layouts++; return { top: w.bottom - 200, bottom: w.bottom }; } });
  const later = (f, d) => { w.q.push({ id: ++w.id, at: w.now + d, f }); return w.id; }, drop = (i) => { w.q = w.q.filter((x) => x.id !== i); };
  const doc = { hidden: false, createElement: () => { const c = canvas(); w.cv = w.cv || c; return c; }, querySelector: (s) => (s === '.ov' && w.covered ? {} : null) };
  const win = { devicePixelRatio: 2, Nafi: Object.assign(() => '', { face: () => '', crown: () => '' }) };
  class Image { constructor() { this.width = 10; } async decode() {} }
  const run = (f, more) => new Function('window', 'document', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout', 'matchMedia', 'Image', fs.readFileSync(path.join(W, f), 'utf8') + ';if(window.NafiLive)NafiLive=window.NafiLive').call(win, win, doc, { now: () => w.now }, (f) => later(f, w.step), drop, later, drop, () => ({ matches: false }), Image);
  global.NafiLive = null; w.step = 1000 / 60; run('sapling-parts.js'); win.SAPLING = { face: [0, 0, 1, 1], blank: '' }; run('nafi-live.js'); w.L = win.NafiLive; w.doc = doc; w.host = host;
  w.go = (ms) => { const end = w.now + ms; for (;;) { const n = w.q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!n) break; drop(n.id); w.now = Math.max(w.now, n.at); n.f(w.now); } w.now = end; };
  return w; }
(async () => {
  // 1. the movement: some points of every part, at moments spread over three strides, in every growth level and speed
  const w = world(), got = {};
  for (const [mood, lv] of [['happy', 0], ['walk', 3], ['sleepy', 5]]) { await w.L.mount(w.host, mood, lv); for (const t of [0, 0.13, 0.4, 0.71, 0.98, 1.6, 3.3, 47.77]) { w.L.at(t); const L = []; for (let i = 0; i < w.pts.length; i += 4 * 23) L.push(+w.pts[i].toFixed(2), +w.pts[i + 1].toFixed(2)); got[mood + lv + '@' + t] = [w.pts.length, ...L, +/translate\((\S+)/.exec(w.tufts.last || w.tufts.style.transform)[1].replace('px', '')]; } }
  if (process.argv[2] === 'write') { fs.writeFileSync(SNAP, JSON.stringify(got).replace(/\],/g, '],\n')); return console.log('written'); }
  const was = JSON.parse(fs.readFileSync(SNAP, 'utf8')); let far = 0;
  for (const k of Object.keys(was)) { ok(got[k] && got[k].length === was[k].length, `${k}: another number of points`); (got[k] || []).forEach((v, i) => { far = Math.max(far, Math.abs(v - was[k][i])); }); }
  ok(far < 0.03, `the sapling moves in another way: a point lies ${far.toFixed(2)} of 120 beside its old place`);
  // 2. nobody can see it (a window in front, or Home scrolled down): it rests, and afterwards walks as smoothly as before
  for (const [why, on, off] of [['a window in front', (w) => { w.covered = true; }, (w) => { w.covered = false; }], ['Home scrolled down', (w) => { w.bottom = -10; }, (w) => { w.bottom = 400; }]]) {
    const v = world(); await v.L.mount(v.host, 'happy', 2); v.go(5000); ok(v.frames > 280, `${why}: it does not walk at first (${v.frames} drawings in 5 s)`);
    on(v); v.go(1000); v.frames = 0; v.go(120000); ok(v.frames === 0, `${why}: ${v.frames} drawings that nobody sees`); ok(!v.L.info().half && !v.L.info().bad, `${why}: the pause counts as a slow phone ${JSON.stringify(v.L.info())}`);
    off(v); v.go(1000); v.frames = 0; v.go(2000); ok(v.frames > 110, `${why}: afterwards only ${v.frames / 2} pictures a second`); }
  // 3. a phone that really cannot keep up still gets fewer pictures and then the still drawing
  const s = world(); s.step = 48; await s.L.mount(s.host, 'happy', 2); s.go(30000); ok(s.L.info().bad, 'a phone with 20 pictures a second keeps the moving sapling'); ok(!s.q.length, 'work goes on after it stopped');
  // 4. another page: everything ends
  const o = world(); await o.L.mount(o.host, 'happy', 2); o.go(1000); o.cv.isConnected = false; o.go(1000); ok(!o.q.length, 'it goes on when Home is closed'); await o.L.mount(o.host, 'happy', 2); o.frames = 0; o.go(1000); ok(o.frames > 50, 'it does not start again when Home opens');
  console.log(bad ? bad + ' problems' : `sapling: walks as before (largest difference ${far.toFixed(3)} of 120), rests when it is not seen`); process.exit(bad ? 1 : 0);
})();
