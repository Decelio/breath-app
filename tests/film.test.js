// The film writer with invented encoders (www/film.js): one that answers at once, a slow one, one that keeps its pictures until flush() (each picture then waited 20 seconds), and one that says yes and never answers (the iPhone simulator). Run: node tests/film.test.js
const path = require('path'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
global.VideoFrame = class { constructor(c, o) { Object.assign(this, o); } close() {} };
let vp9 = false, mode = 'keep', flushes = 0;
global.VideoEncoder = class { constructor(o) { this.o = o; this.q = []; this.first = true; } static async isConfigSupported(c) { return { supported: /^avc1/.test(c.codec) || (mode === 'dead' && vp9) }; } configure(c) { this.c = c; } get encodeQueueSize() { return this.q.length; }
  out() { const [f, key] = this.q.shift(); this.o.output({ byteLength: 10, type: key ? 'key' : 'delta', timestamp: f.timestamp, copyTo: (d) => d.fill(7) }, this.first ? { decoderConfig: { description: new Uint8Array([1, 2, 3]) } } : {}); this.first = false; }
  encode(f, o) { this.q.push([f, o.keyFrame]); if (mode === 'quick') setTimeout(() => this.q.length && this.out(), 1); if (mode === 'slow') setTimeout(() => this.q.length && this.out(), 120); } async flush() { flushes++; if ((mode === 'dead' && this.c.codec.startsWith('avc1')) || (mode === 'small' && this.c.width > 800)) return new Promise(() => {}); while (this.q.length) this.out(); } close() {} };
global.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) }; global.window = undefined; delete global.window;
const Film = require(path.join(__dirname, '..', 'www/film.js'));
const run = async (m, n) => { mode = m; flushes = 0; let drawn = 0; const t0 = Date.now(), late = new Promise((r) => setTimeout(() => r(null), 16000)), b = await Promise.race([Film.make({ w: 320, h: 400, fps: 30, n, canvas: {}, draw: async () => { drawn++; } }), late]); return { b, drawn, ms: Date.now() - t0, flushes }; };
(async () => {
  const q = await run('quick', 60); ok(q.b && q.drawn === 60 && q.flushes === 1, 'an encoder that answers at once: ' + JSON.stringify([q.drawn, q.flushes, q.ms]));
  const k = await run('keep', 60); ok(k.b, 'an encoder that keeps its pictures until flush() needs ' + (k.b ? k.ms + ' ms' : 'for ever (stopped after 9 s at picture ' + k.drawn + ')')); ok(!k.b || (k.drawn === 60 && k.ms < 4000), 'it lost pictures: ' + k.drawn + ' of 60 in ' + k.ms + ' ms'); 
  const s = await run('slow', 30); ok(s.b && s.flushes === 1, 'a slow encoder is only waited for: ' + JSON.stringify([s.drawn, s.flushes, s.ms]));
  Film.probe = true; const p = await run('quick', 30); ok(p.b && p.drawn === 30, 'with the trial first: ' + p.drawn);
  const d = await run('dead', 30).catch((e) => ({ e: e.message })); ok(d.e === 'no_encoder', 'an encoder that never answers must end with a plain message: ' + JSON.stringify(d)); mode = 'dead'; vp9 = true; const t9 = Date.now(), P = await Film.pick(320, 400, 30); ok(P && P.box4 === 'vp09' && Date.now() - t9 < 14000, 'then the other kind is taken: ' + JSON.stringify(P));
  mode = 'small'; vp9 = false; const S1 = await Film.pick(1080, 1350, 30); ok(S1 && S1.c.width === 720 && S1.box4 === 'avc1', 'only small films work: ' + JSON.stringify(S1));
  if (q.b && k.b) ok(q.b.size === k.b.size, `the same film either way: ${q.b.size} and ${k.b.size}`);
  console.log(bad ? bad + ' film check(s) failed' : 'film checks passed'); process.exit(bad ? 1 : 0);
})();
