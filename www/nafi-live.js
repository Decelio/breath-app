// The sapling on Home moves softly (owner, 2026-12-25): hips and shoulders sway against each other, the head tilts, cape and leaves follow; every few seconds a playful shake of the shoulders.
// One picture, bent by a small shader (no cut parts, no seams); the feet stay on the ground. Without WebGL, or with "reduce motion", the drawing of mascot.js stays as it is.
window.NafiLive = (() => {
  const VS = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,1.-a.y)*120.;gl_Position=vec4(a*2.-1.,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform float k;uniform vec4 m;uniform vec4 n;uniform float c;
  // m: hip shift, shoulder shift, shoulder roll, head tilt; n: cape phase, leaf phase, strength, breath
  vec2 rot(vec2 p,vec2 o,float a,float l){vec2 d=p-o;float x=d.x/sqrt(1.+d.x*d.x/(l*l));return vec2(-d.y,x)*a-vec2(x,d.y)*a*a*.5;}
  void main(){vec2 p=(v-vec2(60.,109.))/k+vec2(60.,109.);vec2 q=p;
    for(int i=0;i<2;i++){
      float up=1.-smoothstep(84.,104.5,q.y),sh=1.-smoothstep(68.,85.,q.y),hd=1.-smoothstep(59.,69.,q.y);
      vec2 d=vec2(mix(m.x*up,m.y,sh),0.);
      d+=rot(q,vec2(84.,72.),m.z,17.)*sh*(1.-hd)+vec2(m.z*7.,0.)*hd;
      d+=rot(q,vec2(80.,65.),m.w,60.)*hd;
      d.y+=n.w*(1.-smoothstep(70.,100.,q.y));
      float cp=(1.-smoothstep(28.,64.,q.x))*smoothstep(60.,76.,q.y)*(1.-smoothstep(90.,101.,q.y));
      d+=vec2(.45*cos(n.x-q.x*.1),1.9*sin(n.x-q.x*.1))*cp*n.z;
      float lf=smoothstep(16.,46.,distance(q,vec2(84.,52.)))*(1.-smoothstep(56.,66.,q.y));
      d+=vec2(.5*cos(n.y+q.y*.08),1.15*sin(n.y+q.x*.07))*lf*n.z;
      q=p-d;}
    vec2 u=((q-vec2(60.,109.))*k+vec2(60.,109.))/120.;
    gl_FragColor=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0.):texture2D(t,u)*c;}`;
  let cv = null, gl = null, U = {}, key = '', want = '', raf = 0, bad = false, t0 = 0, last = 0, host = null, shown = false, n = 0, slow = 0, half = false, skip = false;
  const still = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };
  function make() {
    cv = document.createElement('canvas'); cv.className = 'nf-live'; cv.setAttribute('aria-hidden', 'true'); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false; const sh = (ty, s) => { const x = gl.createShader(ty); gl.shaderSource(x, s); gl.compileShader(x); return x; }, P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false;
    gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['k', 'm', 'n', 'c']) U[n] = gl.getUniformLocation(P, n); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const [x, y] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, x, y);
    cv.addEventListener('webglcontextlost', () => { bad = true; stop(); }); return true; }
  function stop() { cancelAnimationFrame(raf); raf = 0; if (cv) cv.remove(); if (host) host.classList.remove('live'); shown = false; }
  // the pose at a moment (seconds); mood 0..1 = how lively
  function pose(t, mood, lv) { const S = Math.sin, w = 2 * Math.PI / 3, a = mood, k = 0.88 + lv * 0.024;
    const wave = S(w * t + 0.35 * S(2 * w * t)), late = S(w * t - 0.75);   // the head follows the shoulders a little later
    const r = t % 7.5, f = r > 5.2 && r < 7 ? Math.pow(S(Math.PI * (r - 5.2) / 1.8), 2) : 0, shake = f * S(2 * Math.PI * 2.3 * (r - 5.2));   // every 7.5 s: the shoulders, left and right
    return { k, m: [a * (2.7 * wave - 1.2 * shake), a * (-1.9 * wave + 1.5 * shake), a * (0.16 * S(w * t + 0.5) * (1 - 0.6 * f) + 0.23 * shake), a * (-0.07 * late * (1 - f) + 0.085 * f - 0.03 * shake)], n: [2.6 * t, 2 * t, 0.6 + 0.4 * a, a * (-0.7 * Math.abs(wave) * 0.6) - 0.5 * S(1.9 * t) * 0.4] }; }
  function draw(t) { const M = /^sleepy|^calm/.test(key) ? 0.35 : /^cheer/.test(key) ? 1.2 : 1, p = pose(t, M, +key.split('|')[1]); gl.viewport(0, 0, cv.width, cv.height); gl.uniform1f(U.k, p.k); gl.uniform4fv(U.m, p.m); gl.uniform4fv(U.n, p.n); gl.uniform1f(U.c, 1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function loop(now) { raf = 0; if (!cv || !cv.isConnected) return; if (now - last < 15) { raf = requestAnimationFrame(loop); return; } const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // a phone that cannot keep up: first every second frame, then the still drawing (the landscape behind must never wait for the sapling)
    const ms = dt * 1000; if (n++ > 20) slow = slow * 0.95 + ms * 0.05; if (n > 90 && slow > 42) { if (half) { bad = true; stop(); return; } half = true; n = 0; slow = 0; }
    if (half && (skip = !skip)) { t0 += dt; raf = requestAnimationFrame(loop); return; }
    const r = cv.getBoundingClientRect(); if (!document.hidden && r.bottom > 0 && !document.querySelector('.ov')) { t0 += dt; draw(t0); raf = requestAnimationFrame(loop); } else raf = setTimeout(() => { raf = requestAnimationFrame(loop); }, 400); }
  // el = the button that holds the drawing; called after every rendering of Home
  async function mount(el, mood, level) { if (bad || !el || still() || !window.Nafi) return; if (!cv && !make()) { bad = true; return; } host = el; const k = want = mood + '|' + level;
    if (key !== k) { const z = Math.round(196 * Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1))), c = await window.Nafi.canvas(mood, z, level); if (!c || want !== k || bad) return; cv.width = cv.height = z; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); key = k; }
    if (!host || !host.isConnected) return; draw(t0); host.appendChild(cv); host.classList.add('live'); shown = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  return { mount, stop, pose, info: () => ({ shown, bad, half, ms: Math.round(slow * 10) / 10 }), at: (t) => { cancelAnimationFrame(raf); clearTimeout(raf); raf = 1; t0 = t; if (gl && key) draw(t); return shown; } };
})();
