// The sapling on Home walks (owner, 2026-12-25: take the pattern from real animation, no belly dance). The picture of the logo is cut into parts (sapling-parts.js)
// and every joint follows one stride of a recorded human walk; leaves and cape come a little later, as loose things do. The lower foot always stands on the ground.
// Without WebGL, on a phone that cannot keep up, or with "reduce motion", the still drawing of mascot.js stays.
window.NafiLive = (() => {
  const VS = 'attribute vec2 p;attribute vec2 u;varying vec2 v;void main(){v=u;gl_Position=vec4((p.x+7.)/67.-1.,1.-(p.y+7.)/67.,0.,1.);}', FS = 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform float c;void main(){vec4 q=texture2D(t,v);gl_FragColor=vec4(q.rgb*c,q.a);}';
  const K = 0.1565, D2 = Math.PI / 180, CR = [0, 0, 0, 4, 8, 12], GY = 682;   // GY = the ground in the picture
  // order of drawing; crown = twigs and blossoms behind the leaves, fruit in front
  const ORDER = [['crown', 1], ['fist', 0.9], ['legL', 0.74], ['cape', 1], ['head', 1], ['body', 1], ['leg', 1], ['arm', 1], ['strap', 1], ['fruit', 1]];
  const CB = [30, -20, 630, 480];   // the box of twigs and fruit in the picture
  let cv = null, gl = null, U = {}, M = null, buf = null, key = '', want = '', raf = 0, bad = false, t0 = 0, last = 0, host = null, shown = false, n = 0, slow = 0, half = false, skip = false, lv = 0, speed = 1, tex = [], asked = 0, grass = null;
  const still = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };
  const ss = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
  const wave = (k, f) => { const c = window.SAPLING_PARTS.walk[k], a = 2 * Math.PI * f; return c[0] + c[1] * Math.cos(a) + c[2] * Math.sin(a) + c[3] * Math.cos(2 * a) + c[4] * Math.sin(2 * a) + c[5] * Math.cos(3 * a) + c[6] * Math.sin(3 * a); };
  // rot = an angle with its sine and cosine; turn p about o by k (0..1) of it; + = forward for what hangs down. Most points turn by all of it or not at all: only the few in a bend need a sine of their own
  const rot = (a) => ({ a, s: Math.sin(a * D2), c: Math.cos(a * D2) });
  const turn = (p, o, r, k) => { if (k === 0) return p; let s = r.s, c = r.c; if (k !== 1) { s = Math.sin(r.a * k * D2); c = Math.cos(r.a * k * D2); } const x = p[0] - o[0], y = p[1] - o[1]; p[0] = o[0] + x * c + y * s; p[1] = o[1] - x * s + y * c; return p; };
  const HIP = [455, 532], KNEE = [497, 581], ANK = [530, 620], AX = [0.656, 0.755], SHO = [441, 436], ELB = [394, 486], SHF = [492, 442], NECK = [452, 408], LEAF = [480, 215];
  // what never changes for a point: how much it follows each joint. Worked out once, not sixty times a second
  function follow(part, x, y) {
    if (part === 'leg' || part === 'legL') { const s = (x - HIP[0]) * AX[0] + (y - HIP[1]) * AX[1]; return [ss(100, 128, s), ss(38, 90, s)]; }
    if (part === 'arm') return [ss(40, 92, (SHO[0] - x) * 0.68 + (y - SHO[1]) * 0.733)];
    if (part === 'cape') { const u = Math.max(0, (405 - x) / 380); return [u, Math.pow(u, 1.35)]; }
    if (part === 'head' || part === 'crown' || part === 'fruit') { const dx = x - 455, dy = y - 262; return [ss(105, 330, Math.hypot(dx, dy)) * (part !== 'head' || y < 420 ? 1 : 0) * (dx < 90 || dy < -60 ? 1 : 0), dx * 0.02]; }
    return []; }
  const SOLE = [[511, 670], [556, 676], [612, 640]].map((q) => [q, follow('leg', q[0], q[1])]);
  // the joints at a moment (f = part of the stride, t = seconds)
  function pose(f, t) { const side = (s) => { const th = wave('th' + s, f) * 0.72 - 3, sh = wave('sh' + s, f) * 0.68 + 13, ft = (wave('ft' + s, f) - 66) * 0.6; return { th, sh, ft, ank: rot(ft - 36 - (sh - 41)), kne: rot(sh - th), hip: rot(th - 41) }; };
    const P = { R: side('R'), L: side('L'), ar: wave('arR', f) * 0.85 - 8, fo: (wave('foR', f) - wave('arR', f)) * 0.55, fi: (wave('arL', f) - 14) * 0.55, tor: wave('tor', f) + 0.8 * Math.sin(2 * Math.PI * f), f, t };
    P.hed = 1.6 * Math.sin(4 * Math.PI * f - 1.1) + 1.3 * Math.sin(2 * Math.PI * f - 0.6) + 1.2 * Math.sin(t * 0.7); P.lf = Math.sin(4 * Math.PI * f - 2.3) * 3.4 + Math.sin(t * 1.3) * 1.1;
    P.elb = rot(P.fo); P.sho = rot(P.ar + 43); P.fis = rot(P.fi); P.nec = rot(-P.hed); P.bod = rot(-P.tor);
    let y = -1e9; for (const s of ['R', 'L']) for (const [q, w] of SOLE) { const g = leg(q.slice(), P[s], w, s === 'L'); y = y < -1e8 ? g[1] : Math.log(Math.exp((y - 600) / 6) + Math.exp((g[1] - 600) / 6)) * 6 + 600; } P.dy = GY - y; return P; }
  function leg(p, L, w, far) { turn(p, ANK, L.ank, w[0]); turn(p, KNEE, L.kne, w[1]); turn(p, HIP, L.hip, 1); if (far) { p[0] += 14; p[1] -= 5; } return p; }
  function bend(part, p, P, w) {
    if (part === 'leg') leg(p, P.R, w); else if (part === 'legL') leg(p, P.L, w, true);
    else { if (part === 'arm') { turn(p, ELB, P.elb, w[0]); turn(p, SHO, P.sho, 1); }
      else if (part === 'fist') turn(p, SHF, P.fis, 1);
      else if (part === 'cape') { const u = w[0]; if (u) { const a = 2 * Math.PI * (2 * P.f) - 3.4 * u; p[1] += w[1] * (11 * Math.sin(a - 0.9) + 5 * Math.sin(P.t * 1.7 - 2.6 * u)); p[0] += u * 4 * Math.cos(a); } }
      else if (part === 'head' || part === 'crown' || part === 'fruit') { if (w[0]) turn(p, LEAF, rot(-P.lf * w[0] * 1.6 * (0.8 + 0.2 * Math.sin(w[1] + P.t))), 1); turn(p, NECK, P.nec, 1); }
      turn(p, HIP, P.bod, 1); }
    p[1] += P.dy; return p; }
  // a part as a net of small squares that can bend
  function net(box, uv, W, H, st) { const [bx, by, w, h] = box, nx = Math.max(1, Math.round(w / st)), ny = Math.max(1, Math.round(h / st)), pt = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pt.push([bx + w * i / nx, by + h * j / ny, (uv[0] + w * i / nx) / W, (uv[1] + h * j / ny) / H]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } return { pt, ix }; }
  function make() {
    cv = document.createElement('canvas'); cv.className = 'nf-live'; cv.setAttribute('aria-hidden', 'true'); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return false; const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); return x; }, P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false; gl.useProgram(P);
    const A = window.SAPLING_PARTS, at = A.at; let off = 0, idx = []; M = ORDER.map(([k, c]) => { const cr = k === 'crown' || k === 'fruit', a = at[k === 'legL' ? 'leg' : k], N = cr ? net(CB, [0, k === 'crown' ? 0 : CB[3]], CB[2], CB[3] * 2, 40) : net([a[2], a[3], a[4], a[5]], [a[0], a[1]], A.w, A.h, k === 'head' ? 26 : 14); const m = { k, c, t: cr ? 1 : 0, pt: N.pt, w: N.pt.map((q) => follow(k, q[0], q[1])), o: off, i0: idx.length, n: N.ix.length }; for (const i of N.ix) idx.push(i + off); off += N.pt.length; return m; });
    buf = new Float32Array(off * 4); for (const m of M) m.pt.forEach((q, i) => { buf[(m.o + i) * 4 + 2] = q[2]; buf[(m.o + i) * 4 + 3] = q[3]; });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    [['p', 0], ['u', 8]].forEach(([a, o]) => { const l = gl.getAttribLocation(P, a); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 16, o); }); U.c = gl.getUniformLocation(P, 'c'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    tex = [0, 1].map(() => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; });
    cv.addEventListener('webglcontextlost', () => { bad = true; stop(); }); return true; }
  const load = async (u) => { const i = new Image(); i.src = u; try { await i.decode(); } catch (e) { if (!i.width) return null; } return i; };
  const board = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const put = (i, c) => { gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); };
  const svg = (w, h, vb, body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>`);
  // the face of the mood goes on the head, twigs and fruit of the level on their own sheet
  async function dress(mood, level) { const A = window.SAPLING_PARTS, im = await load(A.img); if (!im) return null; const [c, x] = board(A.w, A.h); x.drawImage(im, 0, 0); const f = window.Nafi.face(mood);
    if (f) { const [ax, ay, bx, by] = A.at.head, F = window.SAPLING.face, bl = await load(window.SAPLING.blank), fc = await load(svg(F[2], F[3] + 20, `${F[0]} ${F[1]} ${F[2]} ${F[3] + 20}`, f)); if (bl) x.drawImage(bl, F[0] - bx + ax, F[1] - by + ay, F[2], F[3]); if (fc) x.drawImage(fc, F[0] - bx + ax, F[1] - by + ay); }
    const n2 = CR[level], [d, y] = board(CB[2], CB[3] * 2); if (n2) for (const i of [0, 1]) { const g = await load(svg(CB[2], CB[3], CB.join(' '), window.Nafi.crown(n2, 0, !!i))); if (g) y.drawImage(g, 0, i * CB[3]); } return [c, d]; }
  function stop() { cancelAnimationFrame(raf); clearTimeout(raf); raf = 0; if (cv) cv.remove(); if (host) host.classList.remove('live'); shown = false; }
  function draw(t) { const per = 1.18 / speed, P = pose((t / per) % 1, t), s = 0.88 + lv * 0.024, q = [0, 0];
    for (const m of M) for (let i = 0; i < m.pt.length; i++) { q[0] = m.pt[i][0]; q[1] = m.pt[i][1]; bend(m.k, q, P, m.w[i]); const o = (m.o + i) * 4; buf[o] = (9.1 + q[0] * K - 60) * s + 60; buf[o + 1] = (0.6 + q[1] * K - 109) * s + 109; }
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); let tx = -1; for (const m of M) { if (m.t && !CR[lv]) continue; if (m.t !== tx) gl.bindTexture(gl.TEXTURE_2D, tex[tx = m.t]); gl.uniform1f(U.c, m.c); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, m.i0 * 2); }
    if (grass) { const w = ((t / per) % 1) * 12; grass.setAttribute('transform', `translate(${(-w).toFixed(2)} 0)`); } }
  function loop(now) { raf = 0; if (!cv || !cv.isConnected) return; if (now - last < 15) { raf = requestAnimationFrame(loop); return; } const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // a phone that cannot keep up: first every second frame, then the still drawing (the landscape behind must never wait for the sapling)
    if (n++ > 20) slow = slow * 0.95 + dt * 50; if (n > 90 && slow > 42) { if (half) { bad = true; stop(); return; } half = true; n = 0; slow = 0; }
    if (half && (skip = !skip)) { t0 += dt; raf = requestAnimationFrame(loop); return; }
    // is it seen at all? Asking makes the page work out its layout, so ten times a second is enough. While it is hidden it rests, and that time says nothing about how fast the phone is
    if (now - asked > 100) { asked = now; if (document.hidden || cv.getBoundingClientRect().bottom <= 0 || document.querySelector('.ov')) { slow = 0; n = 0; asked = 0; raf = setTimeout(() => { last = performance.now(); raf = requestAnimationFrame(loop); }, 400); return; } }
    t0 += dt; draw(t0); raf = requestAnimationFrame(loop); }
  // el = the button that holds the drawing; called after every rendering of Home
  async function mount(el, mood, level) { if (bad || !el || still() || !window.Nafi || !window.SAPLING_PARTS) return; if (!cv && !make()) { bad = true; return; } host = el; const k = want = mood + '|' + level;
    if (key !== k) { const z = Math.round(219 * Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1))), c = await dress(mood, level); if (!c || want !== k || bad) return; if (cv.width !== z) cv.width = cv.height = z; put(0, c[0]); put(1, c[1]); lv = level; speed = mood === 'sleepy' ? 0.72 : mood === 'cheer' || mood === 'walk' ? 1.08 : 0.94; key = k; }
    if (!host || !host.isConnected) return; grass = host.querySelector('.nf-tufts'); draw(t0); host.appendChild(cv); host.classList.add('live'); shown = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  return { mount, stop, pose, info: () => ({ shown, bad, half, ms: Math.round(slow * 10) / 10 }), at: (t) => { cancelAnimationFrame(raf); clearTimeout(raf); raf = 1; t0 = t; if (gl && key) draw(t); return shown; } };
})();
