// A film of a way, made on this phone (1.0.42): pictures -> the phone's own video encoder (WebCodecs) -> an mp4 file. Nothing is sent anywhere.
// Film.mp4(o) = the file from encoded pictures; Film.make({ w, h, fps, n, draw(i), canvas, onp(0..1), stop() }) = a Blob, or an error 'no_encoder' | 'stopped'.
(function (root) {
const cat = (L) => { let n = 0; for (const x of L) n += x.length; const o = new Uint8Array(n); n = 0; for (const x of L) { o.set(x, n); n += x.length; } return o; };
const u8 = (...a) => new Uint8Array(a), u16 = (v) => u8(v >> 8 & 255, v & 255), u32 = (v) => u8(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255), txt = (s) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));
const box = (name, ...parts) => { const b = cat(parts); return cat([u32(b.length + 8), txt(name), b]); }, full = (name, v, fl, ...p) => box(name, u32(v << 24 | fl), ...p);
const MATRIX = cat([u32(65536), u32(0), u32(0), u32(0), u32(65536), u32(0), u32(0), u32(0), u32(0x40000000)]);
/** o: { w, h, fps, codec: 'avc1' | 'vp09', desc: Uint8Array (avcC), samples: [{ data, key }] } */
function mp4(o) {
  const N = o.samples.length, SC = o.fps * 512, dur = o.samples.reduce((a, s) => a + 512 * (s.n || 1), 0), ms = Math.round(dur / SC * 1000);
  const entry = box(o.codec, u32(0), u16(0), u16(1), new Uint8Array(16), u16(o.w), u16(o.h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u16(0xffff),
    o.codec === 'avc1' ? box('avcC', o.desc) : full('vpcC', 1, 0, u8(0, 40, 0x82, 1, 1, 1), u16(0)));
  const keys = []; o.samples.forEach((s, i) => { if (s.key) keys.push(u32(i + 1)); });
  const moov = (at) => box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(ms), u32(65536), u16(256), new Uint8Array(10), MATRIX, new Uint8Array(24), u32(2)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(ms), new Uint8Array(16), MATRIX, u32(o.w * 65536), u32(o.h * 65536)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(SC), u32(dur), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), txt('vide'), new Uint8Array(12), txt('Breath\0')),
        box('minf', full('vmhd', 0, 1, new Uint8Array(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(N), ...o.samples.map((s) => cat([u32(1), u32(512 * (s.n || 1))]))), full('stss', 0, 0, u32(keys.length), ...keys), full('stsc', 0, 0, u32(1), u32(1), u32(N), u32(1)),
            full('stsz', 0, 0, u32(0), u32(N), ...o.samples.map((s) => u32(s.data.length))), full('stco', 0, 0, u32(1), u32(at)))))));
  const head = box('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), at = head.length + moov(0).length + 8;   // the index stands before the pictures, so that it plays while it loads
  let n = 8; for (const s of o.samples) n += s.data.length;
  return [head, moov(at), cat([u32(n), txt('mdat')]), ...o.samples.map((s) => s.data)];
}
// H.264 plays everywhere; VP9 only where the phone offers nothing else
const TRY = [['avc1', 'avc1.640028'], ['avc1', 'avc1.4d0028'], ['avc1', 'avc1.42e028'], ['avc1', 'avc1.42001f'], ['vp09', 'vp09.00.40.08']];
async function pick(w, h, fps, q, not) { if (typeof VideoEncoder === 'undefined') return null;
  const Z = [[w, h], [Math.round(w / 1.5 / 16) * 16, Math.round(h / 1.5 / 16) * 16]], L = []; for (const k of ['avc1', 'vp09']) for (const z of Z) for (const x of TRY) if (x[0] === k) L.push([z, x]);   // a smaller H.264 film is better than a big VP9 one: Instagram and older phones do not open VP9
  // Film.probe (iPhone): an encoder that says yes must also hand out a picture, or the next one is taken; `not` = the ones that failed in the middle of a film
  for (const [[W, H], [box4, codec]] of L) { const id = codec + W; if (not && not.has(id)) continue; const c = { codec, width: W, height: H, framerate: fps, bitrate: Math.round(W * H * fps * (q || 0.14)), ...(box4 === 'avc1' ? { avc: { format: 'avc' } } : {}) };
    try { const r = await VideoEncoder.isConfigSupported(c); if (r && r.supported && (!root.Film.probe || await works(c))) return { c, box4, id }; } catch (e) { /* the next one */ } }
  return null; }
const within = (p, ms) => Promise.race([p.then(() => true), new Promise((r) => setTimeout(() => r(false), ms))]);
async function works(c) { let n = 0, bad = false, e = null; try { e = new VideoEncoder({ output: () => { n++; }, error: () => { bad = true; } }); e.configure(c); const v = document.createElement('canvas'); v.width = c.width; v.height = c.height; const x = v.getContext('2d');
    for (let i = 0; i < 3; i++) { x.fillStyle = ['#1F6B4E', '#9BE7C4', '#0E3B2E'][i]; x.fillRect(0, 0, c.width, c.height); const f = new VideoFrame(v, { timestamp: i * 40000 }); e.encode(f, { keyFrame: !i }); f.close(); }
    await within(e.flush(), 1500); } catch (x) { bad = true; } try { e.close(); } catch (x) { /* closed by its own error */ } return n > 0 && !bad; }
async function make(o) { const not = new Set(); for (;;) { const P = await pick(o.w, o.h, o.fps, o.q, not); try { return await write(o, P); } catch (e) { if (!root.Film.probe || !P || e.message === 'stopped' || not.size > 2) throw e; not.add(P.id); } } }   // iPhone: the next encoder when one gives up
async function write(o, P) {
  if (!P) throw new Error('no_encoder'); const W = P.c.width, H = P.c.height, samples = [], steps = []; let step = 1, t1 = 0, made = 0, desc = null, bad = null, keeps = false;
  const enc = new VideoEncoder({ output: (ch, meta) => { const d = new Uint8Array(ch.byteLength); ch.copyTo(d); samples.push({ data: d, key: ch.type === 'key', n: steps[samples.length] }); const q = meta && meta.decoderConfig && meta.decoderConfig.description; if (q && !desc) desc = q instanceof ArrayBuffer ? new Uint8Array(q.slice(0)) : new Uint8Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength)); }, error: (e) => { bad = e; } });
  let small = null; if (W !== o.w) { small = document.createElement('canvas'); small.width = W; small.height = H; }
  try { enc.configure(P.c);
    for (let i = 0; i < o.n; i += step) { if (made === 2) t1 = Date.now(); if (made === 10 && Date.now() - t1 > 8 * 110) step = 2;   // a slow phone: half the pictures, the same length
      steps.push(Math.min(step, o.n - i)); made++; if (o.stop && o.stop()) throw new Error('stopped'); if (bad) throw bad; await o.draw(i); if (o.stop && o.stop()) throw new Error('stopped'); let c = o.canvas; if (small) { small.getContext('2d').drawImage(c, 0, 0, W, H); c = small; }
      const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / o.fps), duration: Math.round(step * 1e6 / o.fps) }); enc.encode(f, { keyFrame: made % (o.fps * 2) === 1 }); f.close(); if (o.onp) o.onp(Math.min(1, (i + step) / o.n));
      // Some encoders hand nothing out before flush(): when nothing at all has come for 1.5 s, it is asked after every sixth picture instead of being waited for (20 s each before)
      const t0 = Date.now(), had = samples.length; while (!keeps && enc.encodeQueueSize > 5 && !bad && Date.now() - t0 < 20000) { await new Promise((r) => setTimeout(r, 8)); if (samples.length === had && Date.now() - t0 > 1500) { keeps = true; t1 += Date.now() - t0; } }
      if (keeps && made % 6 === 0 && !(await within(enc.flush(), 20000))) throw new Error('no_encoder'); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0)); }
    if (keeps) { if (!(await within(enc.flush(), 20000))) throw new Error('no_encoder'); } else await enc.flush(); } finally { try { enc.close(); } catch (e) { /* closed by its own error */ } }
  if (bad) throw bad; if (!samples.length || (P.box4 === 'avc1' && !desc)) throw new Error('no_encoder');
  return new Blob(mp4({ w: W, h: H, fps: o.fps, codec: P.box4, desc, samples }), { type: 'video/mp4' });
}
root.Film = { mp4, make, pick };
if (typeof module !== 'undefined') module.exports = root.Film;
})(typeof window !== 'undefined' ? window : globalThis);
