// The Sapling: the walking character of the logo (owner's picture, cut out by docs/make-mascot.py → sapling.js), so app and logo are one.
// mood: happy | cheer | wave | walk | wow | sleepy | calm (faces are drawn on the empty face) ; level 0..5: it grows, then a sprout, flowers
// on the ground, blossoms and fruit on its twigs, and at the top level a ladybug and a blue butterfly come to visit.
// (The function keeps its old name, Nafi, so the rest of the app doesn't change.)
window.Nafi = function (mood, size, level, _pack, bare) {   // bare: without the picture itself (Nafi.canvas draws it underneath)
  mood = mood || 'happy'; size = size || 96; level = Math.max(0, Math.min(5, level || 0));
  const K = 0.1565, big = size >= 90, CR = [0, 0, 0, 4, 8, 12];
  window.Nafi.ready(); const pic = (id) => bare ? '' : `<use href="#${id}"/>`;
  const face = window.Nafi.face(mood);
  let s = `<svg class="nafi${big ? ' nf-' + mood : ''}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Breath" width="${size}" height="${size}" viewBox="0 0 120 120"><defs><linearGradient id="nfG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A5CF45"/><stop offset="1" stop-color="#3F7F2C"/></linearGradient><radialGradient id="nfR" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FF9C86"/><stop offset=".5" stop-color="#E23B2E"/><stop offset="1" stop-color="#9C1717"/></radialGradient><radialGradient id="nfP" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#FFE3EE"/><stop offset="1" stop-color="#F48FB5"/></radialGradient></defs>`;
  const flower = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-10" rx="7.5" ry="10" fill="url(#nfP)" transform="rotate(${a})"/>`).join('')}<circle r="5.5" fill="#FFD54A"/></g>`;
  s += `<g transform="translate(60 109) scale(${(0.88 + level * 0.024).toFixed(3)}) translate(-60 -109)"><g class="nf-b nf-char"><g transform="translate(9.1 .6) scale(${K})">${bare ? '' : window.Nafi.crown(CR[level])}${pic('nf-img')}${face ? pic('nf-blank') + face : ''}${window.Nafi.crown(CR[level], 0, true)}`;
  s += '</g></g>';
  // the ground it walks on
  s += '<ellipse cx="62" cy="113.5" rx="46" ry="4.5" fill="#000" opacity=".12"/><path d="M14 112Q34 103.500 60 103.500T106 112Q84 117 60 117T14 112Z" fill="url(#nfG)"/><path class="nf-still" d="M27 107.500l-1.500-4M30 106.500l.5-4.500M88 106.500l1.500-4M91 107.500l2.500-3.500" stroke="#6BA32F" stroke-width="1.300" stroke-linecap="round"/>';
  if (big && !bare) s += `<clipPath id="nfC"><path d="M20 111Q36 104 60 104T100 111V100H20Z"/></clipPath><g class="nf-pass" clip-path="url(#nfC)"><g class="nf-tufts">${[...Array(9)].map((_, i) => { const x = 18 + i * 12, y = 104.6 + Math.pow((x - 60) / 40, 2) * 5; return `<path d="M${x} ${y.toFixed(1)}l-1.300-3.200M${x + 2} ${y.toFixed(1)}l.8-3.600" stroke="#6BA32F" stroke-width="1.200" stroke-linecap="round"/>`; }).join('')}</g></g>`;
  if (level >= 1) s += '<g transform="translate(-68 -1)"><path d="M97 109q1-6-1-10" stroke="#5E9A2E" stroke-width="1.500" fill="none" stroke-linecap="round"/><path d="M96 99q-7-3-9 2q5 3 9-2ZM96 99q6-5 10-1q-4 5-10 1Z" fill="#8CC63F"/></g>';
  if (level >= 2) s += [[22, 109], [35, 111.5], [82, 112]].map(([x, y]) => flower(x, y, 0.17)).join('');
  if (level >= 5) s += '<g transform="translate(93 105.500)"><ellipse rx="4.500" ry="3.800" fill="#D92A1C"/><path d="M0-3.800V3.800" stroke="#1B1B1B" stroke-width=".8"/><circle cx="-1.900" cy="-.8" r=".9" fill="#1B1B1B"/><circle cx="1.900" cy="1.100" r=".9" fill="#1B1B1B"/><circle cx="-4.500" cy="-.6" r="1.900" fill="#1B1B1B"/></g><g transform="translate(13 20) rotate(12)"><g class="nf-fly"><path d="M0 0C-8-10-13-2-8 4C-11 8-5 11 0 4Z" fill="#2F7DE1"/><path d="M0 0C8-10 13-2 8 4C11 8 5 11 0 4Z" fill="#6DB1FF"/><path d="M0-3V6" stroke="#17315F" stroke-width="1.400" stroke-linecap="round"/></g></g>';
  s += '</g>';
  if (mood === 'sleepy') s += '<g font-weight="800" fill="#7C6AD8" font-family="Nunito,sans-serif"><text x="98" y="34" font-size="13">z</text><text x="107" y="23" font-size="9" opacity=".75">z</text></g>';
  if (mood === 'cheer') s += '<g fill="#FFC93C"><path d="M14 34l1.600 3.600 3.600 1.600-3.600 1.600L14 44.400l-1.600-3.600L8.800 39.200l3.600-1.600Z"/><path d="M106 54l1.300 2.900 2.900 1.300-2.900 1.300-1.300 2.900-1.300-2.900-2.900-1.300 2.900-1.300Z"/></g>';
  return s + '</svg>';
};
// the drawn faces (and cheeks) on the empty face; '' = the face of the picture
window.Nafi.face = function (mood) {
  const ink = (d, w) => `<path d="${d}" stroke="#E9C48A" stroke-width="${w + 4}" stroke-linecap="round" fill="none" opacity=".55" transform="translate(0 2)"/><path d="${d}" stroke="#2A1608" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  const smileEyes = ink('M418 297C424 262 462 256 475 287', 9) + ink('M538 288C545 264 559 272 562 302', 7.5);
  const shut = ink('M417 278C427 300 463 301 476 279', 8) + ink('M536 280C543 298 556 298 562 284', 7);
  const mouth = (d) => `<path d="${d}" fill="#7A2412" stroke="#2A1608" stroke-width="5" stroke-linejoin="round"/>`;
  const face = { cheer: smileEyes + mouth('M488 299Q511 306 533 299Q530 330 511 330Q492 329 488 299Z') + '<ellipse cx="511" cy="323" rx="10" ry="5" fill="#E8735A"/>',
    wow: '<g fill="#2A1608"><ellipse cx="447" cy="281" rx="16" ry="20"/><ellipse cx="550" cy="284" rx="10" ry="18"/></g><g fill="#fff"><circle cx="453" cy="273" r="6"/><circle cx="553" cy="276" r="4"/></g>' + mouth('M499 312a12 13 0 1 0 24 0a12 13 0 1 0-24 0Z'),
    sleepy: shut + ink('M500 308Q511 314 522 308', 6), calm: shut + ink('M494 303Q511 322 529 303', 7) }[mood];
  return face ? '<g fill="#F08A6C" opacity=".38"><ellipse cx="430" cy="318" rx="20" ry="11"/><ellipse cx="548" cy="318" rx="11" ry="9"/></g>' + face : '';
};
// The picture is put into the page once; every drawing refers to it.
window.Nafi.ready = function () {
  if (document.getElementById('nf-img')) return; const A = window.SAPLING, [x, y, w, h] = A.face, d = document.createElement('div');
  d.innerHTML = `<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs><image id="nf-img" href="${A.img}" width="${A.w}" height="${A.h}"/><image id="nf-blank" href="${A.blank}" x="${x}" y="${y}" width="${w}" height="${h}"/><linearGradient id="nfM" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A5CF45"/><stop offset="1" stop-color="#3F7F2C"/></linearGradient></defs></svg>`; document.body.appendChild(d.firstChild);
};
// Twigs that grow out between the leaves, behind the picture: blossoms at their ends, fruit hanging from a stalk (owner, 2026-12-25: "it should bear them, not wear them").
// n = how many blossoms and fruits (0..12). Coordinates of the picture (660 x 700).
window.Nafi.TWIGS = { a: ['M405 185Q330 120 288 34', 288, 34], b: ['M492 205Q520 130 548 66', 548, 66], c: ['M262 262Q180 236 104 214', 104, 214], d: ['M520 232Q580 214 628 222', 628, 222], e: ['M285 330Q215 352 160 372', 160, 372], f: ['M455 170Q430 95 428 32', 428, 32] };
// [twig, what, x, y]: fl = blossom at x, y; fr = fruit whose stalk begins at x, y on the twig; lf = a small leaf
window.Nafi.BEAR = [['a', 'fl', 288, 34], ['b', 'fl', 548, 66], ['c', 'fr', 134, 223], ['d', 'fl', 628, 222], ['e', 'fr', 172, 368], ['f', 'fl', 428, 32], ['c', 'fl', 90, 209], ['d', 'fr', 598, 217], ['a', 'fl', 246, 62], ['e', 'fl', 146, 376], ['b', 'fl', 588, 92], ['f', 'fl', 382, 46]];
// front = the fruit: it hangs before the leaves; everything else stands behind the picture. z = size of blossoms and fruit (bigger in the small trees of the week)
window.Nafi.crown = function (n, z, front) { if (!n) return ''; z = z || 1.2; const L = window.Nafi.BEAR.slice(0, n), T = window.Nafi.TWIGS, on = [...new Set(L.map((x) => x[0]))];
  const petal = 'M0 0C-13-6-13-21-5-24Q-2-25 0-21Q2-25 5-24C13-21 13-6 0 0Z';
  const fl = (x, y, i) => `<g class="fl" transform="translate(${x} ${y}) rotate(${i * 31 % 72}) scale(${z})">${[0, 72, 144, 216, 288].map((a) => `<path d="${petal}" fill="${a % 144 ? '#FBC4D8' : '#FDD9E6'}" stroke="#F08DB2" stroke-width="1.500" transform="rotate(${a})"/>`).join('')}<circle r="7" fill="#F27CA6"/><g fill="#FFE27A"><circle r="3.500"/>${[36, 108, 180, 252, 324].map((a) => `<circle cy="-9.500" r="2" transform="rotate(${a})"/>`).join('')}</g></g>`;
  const fr = (x, y) => `<g class="fr" transform="translate(${x} ${y}) scale(${z})"><path d="M0 0Q-5 14 0 27" stroke="#6B4A22" stroke-width="4.500" fill="none" stroke-linecap="round"/><path d="M-1 12Q14 2 24 11Q12 20-1 12Z" fill="#6FAE2E"/><path d="M0 28C-8 21-23 25-22 43C-21 58-10 67 0 63C10 67 21 58 22 43C23 25 8 21 0 28Z" fill="#E2402F"/><path d="M12 28C21 31 22 40 20 48C17 60 8 66 0 63C12 58 17 44 12 28Z" fill="#B3221C" opacity=".55"/><ellipse cx="-11" cy="37" rx="4.500" ry="7" fill="#fff" opacity=".6" transform="rotate(24 -11 37)"/></g>`;
  if (front) return L.filter((x) => x[1] === 'fr').map((x) => fr(x[2], x[3])).join('');
  const side = { a: [262, 74, 268, 40, 246, 62], b: [566, 98, 584, 84, 588, 92], f: [400, 70, 380, 56, 382, 46] };   // short side shoots for the second blossom of a twig
  return `<g class="crown">${on.map((k) => `<path d="${T[k][0]}" stroke="#7A5427" stroke-width="8" fill="none" stroke-linecap="round"/><path d="${T[k][0]}" stroke="#A9793E" stroke-width="3" fill="none" stroke-linecap="round" transform="translate(-1.500 -1)"/>`).join('')}${L.slice(8).filter((x) => side[x[0]]).map((x) => `<path d="M${{ a: '308 70', b: '534 100', f: '430 78' }[x[0]]}Q${x[2] + 14} ${x[3] + 26} ${x[2]} ${x[3]}" stroke="#7A5427" stroke-width="6" fill="none" stroke-linecap="round"/>`).join('')}${on.map((k) => { const [, x, y] = T[k]; return `<g transform="translate(${x} ${y}) rotate(${{ a: -20, b: 25, c: -75, d: 80, e: -110, f: 0 }[k]})"><path d="M0 6Q-26-2-31-30Q-6-24 0 6Z" fill="#7DB733"/><path d="M0 6Q26-2 31-30Q6-24 0 6Z" fill="#94C93F"/></g>`; }).join('')}${L.map((x, i) => (x[1] === 'fl' ? fl(x[2], x[3], i) : '')).join('')}</g>`; };
// One day of the week garden, by the steps of that day (owner, 2026-12-25): under 2,000 a short tree, taller with every 2,000,
// from 6,000 the first blossom, then one more blossom or fruit for every 700 steps until it is full (about 14,000). steps = null: still to come.
// 1.0.44 ("the height and the fruit do not fit the steps"): the height follows the steps evenly, no more jumps of 2,000 that were nearly the same at the top: 0.30 at none, 0.95 at 14,000.
window.Nafi.dayOf = (st) => ({ h: +(0.3 + 0.65 * Math.min(1, st / 14000)).toFixed(3), n: st < 6000 ? 0 : Math.min(12, 1 + Math.floor((st - 6000) / 700)) });
window.Nafi.day = function (st) {
  window.Nafi.ready(); const soon = st == null, none = !soon && st < 200, o = window.Nafi.dayOf(st || 0), k = o.h;
  const sprout = '<path d="M30 58q.8-7-.4-13" stroke="#5E9A2E" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M29.600 46q-9-5-13 2q7 4.500 13-2ZM29.600 46q7-8 14-2.500q-6 6.500-14 2.500Z" fill="#8CC63F"/><path d="M29 46.200q-6-1.500-10 1.300M30.500 45.500q6-2.500 10-1.500" stroke="#5E9A2E" stroke-width=".9" fill="none"/>';
  const grass = '<path d="M17 58l-1.500-5M20 57l.6-5.500M40 57l1.600-5M43 58l2.600-4" stroke="#6BA32F" stroke-width="1.500" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 60 70" aria-hidden="true"${soon ? ' opacity=".42"' : ''}>${soon ? grass : none ? sprout : `<g transform="translate(30 60) scale(${(k * 0.0885).toFixed(4)}) translate(-325 -678)">${window.Nafi.crown(o.n, 1.6)}<use href="#nf-img"/>${window.Nafi.crown(o.n, 1.6, true)}</g>`}<path d="M3 64Q16 56.500 30 56.500T57 64Q44 68 30 68T3 64Z" fill="url(#nfM)"/></svg>`;
};
// The same character as a canvas, for share pictures. Drawn directly, when fully decoded, on a canvas in normal memory (willReadFrequently): the graphics memory of Android lost the top of the picture after several maps.
window.Nafi.canvas = async function (mood, z, level) {
  const load = async (u) => { const i = new Image(); i.src = u; try { await i.decode(); } catch (e) { if (!i.width) return null; } return i; };
  const A = window.SAPLING, lv = Math.max(0, Math.min(5, level || 0)), c = document.createElement('canvas'), n = Math.round(z), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = n;
  const v = window.Nafi(mood, n, lv, 0, true), im = await load(A.img), bl = await load(A.blank), nb = [0, 0, 0, 4, 8, 12][lv], cr = nb ? await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 120 120"><g transform="translate(60 109) scale(${(0.88 + lv * 0.024).toFixed(3)}) translate(-60 -109) translate(9.1 .6) scale(.1565)">${window.Nafi.crown(nb)}</g></svg>`)) : null, sv = (await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(v))) || (await load(URL.createObjectURL(new Blob([v], { type: 'image/svg+xml' }))));
  if (!im || !sv) return null;
  const s = 0.88 + lv * 0.024; if (cr) x.drawImage(cr, 0, 0, n, n); x.save(); x.scale(n / 120, n / 120); x.translate(60, 109); x.scale(s, s); x.translate(-60 + 9.1, -109 + 0.6); x.scale(0.1565, 0.1565); x.drawImage(im, 0, 0, A.w, A.h);
  if (bl && ['cheer', 'wow', 'sleepy', 'calm'].includes(mood)) x.drawImage(bl, ...A.face); x.restore(); x.drawImage(sv, 0, 0, n, n); return c;
};
