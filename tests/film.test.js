// The film writer with invented encoders (www/film.js). The iPhone's encoder keeps its pictures until flush(): before 1.0.50's iPhone build every picture then waited 20 seconds. Run: node tests/film.test.js
const path = require('path'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
global.VideoFrame = class { constructor(c, o) { Object.assign(this, o); } close() {} };
let mode = 'keep', flushes = 0;
global.VideoEncoder = class { constructor(o) { this.o = o; this.q = []; this.first = true; } static async isConfigSupported(c) { return { supported: /^avc1/.test(c.codec) }; } configure() {} get encodeQueueSize() { return this.q.length; }
  out() { const [f, key] = this.q.shift(); this.o.output({ byteLength: 10, type: key ? 'key' : 'delta', timestamp: f.timestamp, copyTo: (d) => d.fill(7) }, this.first ? { decoderConfig: { description: new Uint8Array([1, 2, 3]) } } : {}); this.first = false; }
  encode(f, o) { this.q.push([f, o.keyFrame]); if (mode === 'quick') setTimeout(() => this.q.length && this.out(), 1); if (mode === 'slow') setTimeout(() => this.q.length && this.out(), 120); } async flush() { flushes++; while (this.q.length) this.out(); } close() {} };
const Film = require(path.join(__dirname, '..', 'www/film.js'));
const run = async (m, n) => { mode = m; flushes = 0; let drawn = 0; const t0 = Date.now(), late = new Promise((r) => setTimeout(() => r(null), 9000)), b = await Promise.race([Film.make({ w: 320, h: 400, fps: 30, n, canvas: {}, draw: async () => { drawn++; } }), late]); return { b, drawn, ms: Date.now() - t0, flushes }; };
(async () => {
  const q = await run('quick', 60); ok(q.b && q.drawn === 60 && q.flushes === 1, 'an encoder that answers at once: ' + JSON.stringify([q.drawn, q.flushes, q.ms]));
  const k = await run('keep', 60); ok(k.b, 'an encoder that keeps its pictures until flush() needs ' + (k.b ? k.ms + ' ms' : 'for ever (stopped after 9 s at picture ' + k.drawn + ')')); ok(!k.b || (k.drawn === 60 && k.ms < 4000), 'it lost pictures: ' + k.drawn + ' of 60 in ' + k.ms + ' ms'); 
  const s = await run('slow', 30); ok(s.b && s.flushes === 1, 'a slow encoder is only waited for: ' + JSON.stringify([s.drawn, s.flushes, s.ms]));
  if (q.b && k.b) ok(q.b.size === k.b.size, `the same film either way: ${q.b.size} and ${k.b.size}`);
  console.log(bad ? bad + ' film check(s) failed' : 'film checks passed'); process.exit(bad ? 1 : 0);
})();
