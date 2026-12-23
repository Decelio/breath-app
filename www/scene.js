// The drawn landscape behind the home screen (1.0.23): Turin-like city, Alps, tram, river, in daylight or evening colours. No image files, works offline.
// Also the week garden (every day is a tree) and the small pictures of today's idea.
(() => {
  const P = {
    day: { sky: ['#8FD3EE', '#CFEDE6', '#F8F2D0'], sun: ['#FFE28A', 66, 158], far: '#A9CFC4', city: '#8DBDB5', win: '#E9FBF4', h1: '#8CCB8B', h2: '#5FB06F', h3: '#3E9459', h4: '#2C7748', path: '#F3E2B6', river: '#7CC8DE', t1: '#3FA565', t2: '#2F8A52' },
    eve: { sky: ['#2B3A78', '#A6618F', '#FFC08A'], sun: ['#FFD9A0', 96, 300], far: '#7C5F93', city: '#5B4A80', win: '#FFE08A', h1: '#5E7F86', h2: '#3F6B68', h3: '#2B5650', h4: '#1D423C', path: '#D9B48C', river: '#D98FA0', t1: '#2F7A66', t2: '#24634F' },
    night: { sky: ['#0E1836', '#26386A', '#4B5C8C'], sun: ['#F3EFD6', 306, 96], far: '#34477A', city: '#263763', win: '#FFE08A', h1: '#2D5560', h2: '#214850', h3: '#173B40', h4: '#0F2C31', path: '#8C8168', river: '#48689A', t1: '#205B50', t2: '#194B43' }
  };
  const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tree = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2.5" y="-14" width="5" height="16" rx="2" fill="#7A5230"/><circle cy="-26" r="15" fill="${a}"/><circle cx="-9" cy="-19" r="10" fill="${a}"/><circle cx="9" cy="-19" r="10" fill="${b}"/><ellipse cx="-5" cy="-32" rx="5" ry="3" fill="#fff" opacity=".25"/></g>`;
  const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><circle r="15"/><circle cx="18" cy="-8" r="19"/><circle cx="40" cy="-1" r="15"/><rect x="-15" y="0" width="70" height="15" rx="7.5"/></g>`;
  const when = (h, dark) => (h >= 21 || h < 5 ? 'night' : h >= 17 ? 'eve' : dark ? 'night' : 'day'), memo = {};
  function scene(k) {
    if (memo[k]) return memo[k];
    const c = P[k], r = rnd(41), day = k === 'day', [sc, x, y] = c.sun, pick = (a) => a[Math.floor(r() * a.length)];
    let s = `<svg class="sc" viewBox="0 0 390 560" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="scS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset=".45" stop-color="${c.sky[1]}"/><stop offset=".78" stop-color="${c.sky[2]}"/></linearGradient><radialGradient id="scG"><stop offset="0" stop-color="${sc}"/><stop offset="1" stop-color="${sc}" stop-opacity="0"/></radialGradient><linearGradient id="scH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.h3}"/><stop offset="1" stop-color="${c.h4}"/></linearGradient></defs><rect width="390" height="560" fill="url(#scS)"/>`;
    if (!day) for (let i = 0; i < 34; i++) s += `<circle cx="${(8 + r() * 374).toFixed(0)}" cy="${(10 + r() * 190).toFixed(0)}" r="${pick([0.9, 1.2, 1.7])}" fill="#fff" opacity="${pick([0.5, 0.8, 1])}"/>`;
    s += `<circle cx="${x}" cy="${y}" r="${k === 'night' ? 60 : 95}" fill="url(#scG)" opacity="${k === 'night' ? 0.4 : 1}"/><circle cx="${x}" cy="${y}" r="${k === 'night' ? 17 : 27}" fill="${sc}"/>` + cloud(48, 178, 0.8, day ? 0.85 : 0.2) + cloud(285, 236, 0.6, day ? 0.75 : 0.16);
    s += `<path d="M0 330L38 268L66 296L112 236L150 288L186 256L228 304L272 242L316 296L350 262L390 308V400H0Z" fill="${c.far}"/><path d="M112 236L99 253L110 250L117 258L125 253ZM272 242L259 258L270 255L279 263L286 258ZM38 268L30 281L39 278L47 282Z" fill="#fff" opacity="${day ? 0.8 : 0.45}"/>`;
    for (const [bx, bh, bw] of [[6, 62, 26], [34, 44, 22], [58, 74, 24], [258, 50, 22], [282, 82, 26], [310, 58, 24], [336, 96, 20], [358, 66, 30]]) {
      s += `<rect x="${bx}" y="${366 - bh}" width="${bw}" height="${bh + 20}" rx="3" fill="${c.city}"/>`;
      for (let i = 0; i < Math.floor((bw - 6) / 8); i++) for (let j = 0; j < Math.floor((bh - 6) / 12); j++) s += `<rect x="${bx + 5 + i * 8}" y="${374 - bh + j * 12}" width="4" height="6" rx="1" fill="${c.win}" opacity="${pick([0.35, 0.9, 0.9])}"/>`;
    }
    s += `<path d="M86 372V318h20V372ZM84 318q12-26 24 0ZM96 296V256" fill="${c.city}" stroke="${c.city}" stroke-width="2.5"/><path d="M0 372Q90 336 190 360T390 350V560H0Z" fill="${c.h1}"/><path d="M0 379H390" stroke="${c.city}" stroke-width="2"/><g class="tram"><g transform="translate(262 352)"><rect width="84" height="25" rx="8" fill="#E8613C"/><rect y="14" width="84" height="5" fill="#FFF3DC"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${7 + i * 15}" y="4" width="11" height="8" rx="2" fill="${day ? '#D8F3FB' : '#FFE9A8'}"/>`).join('')}<circle cx="18" cy="26" r="4" fill="#33413B"/><circle cx="66" cy="26" r="4" fill="#33413B"/><path d="M40 0l6-9" stroke="#33413B" stroke-width="2"/></g></g>`;
    s += `<path d="M0 410Q110 366 230 396T390 388V560H0Z" fill="${c.h2}"/><path d="M390 402Q300 398 262 420T120 470L60 560H190Q220 492 300 458T390 436Z" fill="${c.river}" opacity=".9"/><path d="M300 418h26M250 440h20M205 470h26" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`;
    s += [[30, 404, 1], [62, 398, 0.75], [348, 398, 0.7], [372, 402, 0.95], [18, 440, 1.25]].map((q) => tree(...q, c.t1, c.t2)).join('');
    s += `<path d="M0 470Q120 418 250 462T390 462V560H0Z" fill="url(#scH)"/><path d="M150 560Q176 500 262 474Q300 462 330 460L342 466Q296 476 268 494Q232 520 236 560Z" fill="${c.path}"/>`;
    for (const [fx, fy, col] of [[28, 496, '#FFC7DA'], [52, 516, '#FFE27A'], [76, 494, '#fff'], [338, 506, '#FFC7DA'], [360, 488, '#FFE27A'], [306, 522, '#fff']]) s += `<path d="M${fx} ${fy}v11" stroke="#BFE6B0" stroke-width="2"/>${[0, 1, 2, 3, 4].map((i) => `<circle cx="${(fx + 3.6 * Math.cos(i * 1.257)).toFixed(1)}" cy="${(fy + 3.6 * Math.sin(i * 1.257)).toFixed(1)}" r="2.7" fill="${col}"/>`).join('')}<circle cx="${fx}" cy="${fy}" r="2" fill="#F2A33A"/>`;
    return (memo[k] = s + '</svg>');
  }
  // v: 0..1 of the day's goal, null = still to come (a seed)
  function dayTree(v, on) {
    if (v == null) return '<svg viewBox="0 0 40 86" aria-hidden="true"><ellipse cx="20" cy="79" rx="9" ry="4" fill="#C9A878"/><circle cx="20" cy="76" r="3.5" fill="#A8703C"/></svg>';
    const y = 78 - (20 + v * 46), k = 0.35 + v * 0.65, w = v < 0.03, col = w ? '#B9C6A5' : on ? '#2F9A5A' : '#74BE86';
    return `<svg viewBox="0 0 40 86" aria-hidden="true"><ellipse cx="20" cy="80" rx="12" ry="4" fill="#C9A878"/><path d="M20 80V${(y + 8).toFixed(1)}" stroke="#7A5230" stroke-width="${(2 + v * 2).toFixed(1)}" stroke-linecap="round"/><g fill="${col}"><circle cx="20" cy="${(y + 8).toFixed(1)}" r="${(w ? 6 : 7 + 9 * k).toFixed(1)}"/>${w ? '' : `<circle cx="${(20 - 8 * k).toFixed(1)}" cy="${(y + 15).toFixed(1)}" r="${(5 + 5 * k).toFixed(1)}"/><circle cx="${(20 + 8 * k).toFixed(1)}" cy="${(y + 15).toFixed(1)}" r="${(5 + 5 * k).toFixed(1)}"/>`}</g>${v >= 1 ? [[-6, -3], [6, 2], [1, 8]].map(([a, b]) => `<circle cx="${20 + a}" cy="${(y + 8 + b).toFixed(1)}" r="2.6" fill="#FFB7CF"/>`).join('') : ''}</svg>`;
  }
  const ground = '<rect width="120" height="92" fill="#D7EFD9"/><circle cx="92" cy="20" r="11" fill="#FFDB7D"/><path d="M0 66Q40 48 120 62V92H0Z" fill="#7CC289"/><path d="M0 78Q60 68 120 76V92H0Z" fill="#F3E2B6"/>';
  const ART = {
    stop: '<rect x="16" y="26" width="46" height="5" rx="2.5" fill="#1F5C40"/><path d="M20 30V72M58 30V72" stroke="#1F5C40" stroke-width="3.5"/><rect x="24" y="34" width="30" height="24" rx="2" fill="#fff" opacity=".6"/><rect x="24" y="60" width="30" height="4" rx="2" fill="#A8703C"/><path d="M76 72V34" stroke="#51635A" stroke-width="3"/><circle cx="76" cy="30" r="8" fill="#E8613C"/><path d="M73 33v-5a3 3 0 0 1 6 0v5M73 30h6" stroke="#fff" stroke-width="1.6" fill="none"/>',
    bike: '<g fill="none" stroke="#1F5C40" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="36" cy="66" r="13"/><circle cx="80" cy="66" r="13"/><path d="M36 66L48 46H70L80 66M48 46L58 66H36M58 66L70 46L67 38H75M44 42H53"/></g>',
    heart: '<path d="M58 74C34 58 32 44 42 38c7-4 13 0 16 6 3-6 9-10 16-6 10 6 8 20-16 36Z" fill="#E8613C"/><path d="M42 48q2-5 7-5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>',
    air: '<g fill="none" stroke="#2F8A9E" stroke-width="4" stroke-linecap="round"><path d="M20 40H66a9 9 0 1 0-8-13"/><path d="M14 52H88a9 9 0 1 1-8 13"/><path d="M26 64H56"/></g>',
    fix: '<path d="M30 78L58 30L86 78Z" fill="#F2A33A"/><path d="M58 46V60" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="58" cy="69" r="3" fill="#fff"/>',
    done: '<path d="M58 78V50" stroke="#7A5230" stroke-width="5" stroke-linecap="round"/><g fill="#2F9A5A"><circle cx="58" cy="36" r="19"/><circle cx="44" cy="46" r="12"/><circle cx="72" cy="46" r="12"/></g><g fill="#FFB7CF"><circle cx="52" cy="32" r="3.5"/><circle cx="66" cy="38" r="3.5"/><circle cx="56" cy="46" r="3.5"/></g>'
  };
  window.Scene = { when, scene, dayTree, art: (k) => `<svg viewBox="0 0 120 92" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ground}${ART[k] || ART.stop}</svg>` };
})();
