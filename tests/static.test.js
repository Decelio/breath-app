// Static checks: syntax, translations, button handlers, filter accuracy. Run: node tests/static.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const W = path.join(__dirname, '..', 'www');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
global.window = {}; global.navigator = { language: 'en' };
for (const f of ['i18n.js', 'i18n-it.js', 'i18n-de.js', 'i18n-nl.js']) vm.runInThisContext(fs.readFileSync(path.join(W, f), 'utf8'), { filename: f });
const PARTS = fs.readdirSync(path.join(W, 'app')).filter((f) => f.endsWith('.js')).sort(), app = PARTS.map((f) => fs.readFileSync(path.join(W, 'app', f), 'utf8')).join('\n');   // www/app/01-… in the order of index.html
const I = window.I18N;
{ const m = {}; for (const f of PARTS) for (const l of fs.readFileSync(path.join(W, 'app', f), 'utf8').split('\n')) { const x = /^(?:(?:async )?function|const|let) (\w+)/.exec(l); if (x) (m[x[1]] = m[x[1]] || []).push(f); } for (const k in m) ok(m[k].length === 1, 'the name ' + k + ' is used twice: ' + m[k].join(', ')); }   // all parts share one scope
{ const ix = fs.readFileSync(path.join(W, 'index.html'), 'utf8'), L = [...ix.matchAll(/<script src="app\/([^"]+)"/g)].map((m) => m[1]); ok(L.join() === PARTS.join(), 'index.html must load every file of www/app in order'); }
for (const f of [...PARTS.map((x) => 'app/' + x), 'cloud.js', 'sapling.js', 'mascot.js', 'config.js', 'map.js', 'voice.js', 'scene.js', 'chat.js', 'tree.js', 'mention.js']) { try { new vm.Script(fs.readFileSync(path.join(W, f), 'utf8')); } catch (e) { ok(false, 'syntax ' + f + ': ' + e.message); } }
// 1. every language has every key, with the same {placeholders}
const ph = (v) => (String(v).match(/\{\w+\}/g) || []).sort().join();
for (const L of ['fa', 'it', 'de', 'nl']) for (const k of Object.keys(I.en)) {
  if (L !== 'fa' && /^(adm|sr)[A-Z]/.test(k)) continue;   // pages of moderators: English there
  if (k === 'wlL' || k === 'gNew') ok(!!I[L][k] && I[L][k].split('|').length === I.en[k].split('|').length, `${L}.${k} has another number of lines`);
  if (/^th_(happy|calm|dark)$/.test(k) && !(k in I[L])) continue;
  ok(k in I[L], `missing ${L}.${k}`); if (k in I[L]) ok(ph(I.en[k]) === ph(I[L][k]), `placeholders ${L}.${k}`);
}
// 2. every literal key used in t()/tf() exists
for (const m of app.matchAll(/\bt[f]?\('([A-Za-z0-9_\-]+)'[,)]/g)) ok(m[1] in I.en, 'unknown text key ' + m[1]);
// 2b. what tf() is given and what the text asks for are the same (1.0.37 to 1.0.60: 'hlMin' had been given another meaning, and four choices of minutes all read "Active minutes this week")
for (const m of app.matchAll(/\btf\('([A-Za-z0-9_\-]+)', \{/g)) { let i = m.index + m[0].length, d = 1, top = ''; for (; d && i < app.length; i++) { const c = app[i]; if (c === "'" || c === '"') { const e = app.indexOf(c, i + 1); i = e; continue; } if ('{(['.includes(c)) d++; else if ('})]'.includes(c)) d--; else if (d === 1) top += c; }
  const given = [...top.matchAll(/(?:^|,)\s*(\w+)\s*(?=:|,|$)/g)].map((x) => x[1]).sort(), asks = [...new Set((String(I.en[m[1]]).match(/\{\w+\}/g) || []).map((x) => x.slice(1, -1)))].sort(); ok(given.join() === asks.join(), `the text ${m[1]} asks for {${asks}} and is given {${given}}`); }
// 3. every literal data-a has a handler
const handlers = new Set([...app.slice(app.indexOf('const A = {')).matchAll(/(?:^|[,{])\s*'?([a-z][\w-]*)'?\s*:\s*(?:async\s*)?\(/gm)].map((m) => m[1]));
const dynamic = /^(sees-|lang$)/;
for (const m of app.matchAll(/data-a="([a-z][\w-]*)"/g)) ok(handlers.has(m[1]) || new RegExp("'" + m[1] + "': ").test(fs.readFileSync(path.join(W, 'tree.js'), 'utf8') + fs.readFileSync(path.join(W, 'chat.js'), 'utf8')) || dynamic.test(m[1]) || ['lang-sel', 'remind-at', 'ck-day', 'ck-time', 'quiet', 'hide-m', 'hl-wake', 'hl-sleep', 'hl-move', 'hl-water', 'rest-set', 'soil-min', 'duel-mine'].includes(m[1]), 'no handler for data-a=' + m[1]);
// 4. GPS filter accuracy on simulated noisy tracks (must stay within 5%)
function hav(a, b) { const R = 6371000, r = Math.PI / 180, dLa = (b.la - a.la) * r, dLo = (b.lo - a.lo) * r; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
const kfSrc = app.slice(app.indexOf('function Kalman(q)'), app.indexOf('function stride()')); const Kalman = new Function(kfSrc + '; return Kalman;')();
const Q = new Function(app.match(/const Q = \{[^}]+\};/)[0] + ' return Q;')();
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function sim(kind, meters, speed, acc) { const mLa = 111320, la0 = 45.07, lo0 = 7.68, mLo = mLa * Math.cos(la0 * Math.PI / 180), N = Math.round(meters / speed / 2);
  const kf = new Kalman(Q[kind]); let prev = null, m = 0, tl = 0, pv = null;
  for (let i = 0; i <= N; i++) { const al = i * 2 * speed, tu = Math.sin(al / 150) * 40, q = { la: la0 + al * 0.7 / mLa, lo: lo0 + (al * 0.7 + tu) / mLo }; if (pv) tl += hav(pv, q); pv = q;
    kf.step(q.la + gauss() * acc / 1.4 / mLa, q.lo + gauss() * acc / 1.4 / mLo, acc, i * 2000); const p = { la: kf.la, lo: kf.lo };
    if (!prev) { prev = p; continue; } const d = hav(prev, p); if (d < Math.max(8, 3 * Math.sqrt(kf.v))) continue; m += d; prev = p; }
  return (m - tl) / tl * 100; }
for (const [k, d, v, a] of [['walk', 1000, 1.4, 8], ['walk', 1500, 1.3, 15], ['run', 3000, 3, 8], ['bike', 5000, 5.5, 10]]) { const e = sim(k, d, v, a); ok(Math.abs(e) < 5, `distance error ${k} ±${a}m = ${e.toFixed(1)}%`); }
// two functions with the same name: the later one silently replaces the earlier one (happened with routeSvg in 1.0.9)
{ const seen = {}; for (const m of app.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) { ok(!seen[m[1]], 'function declared twice: ' + m[1]); seen[m[1]] = 1; } }
// the push function's texts must match the bell's n_* texts in every language
{ const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'supabase/functions/push/index.ts'), 'utf8');
  const T = JSON.parse(src.slice(src.indexOf('= {', src.indexOf('const TEXTS')) + 2, src.indexOf('};', src.indexOf('const TEXTS')) + 1));
  for (const L of ['en', 'fa', 'it', 'de', 'nl']) for (const k of Object.keys(I.en).filter((x) => x.startsWith('n_'))) ok(T[L] && T[L][k.slice(2)] === I[L][k], `push text ${L}.${k} differs from the app`); }
// the Cloudflare worker must carry the current join page and App Links file
{ const fs = require('fs'), P = require('path'), R = (f) => fs.readFileSync(P.join(__dirname, '..', f), 'utf8'), w = R('website/cloudflare-worker.js');
  ok(w.includes(JSON.stringify(R('website/join.html'))) && w.includes(JSON.stringify(R('website/.well-known/assetlinks.json'))), 'website/cloudflare-worker.js is out of date: run node website/make-worker.js'); }
// chat.js and tree.js add actions to the table in www/app/15-actions.js: a name used twice would silently replace the other
{ const fs = require('fs'), P = require('path'), R = (f) => fs.readFileSync(P.join(__dirname, '..', 'www', f), 'utf8');
  const keys = (s) => new Set([...s.matchAll(/^\s+'([a-z0-9-]+)':\s*(async\s*)?\(/gm)].map((m) => m[1])), A = keys(app);
  for (const f of ['chat.js', 'tree.js', 'mention.js']) for (const k of keys(R(f))) ok(!A.has(k), `action "${k}" in ${f} replaces the one in www/app`); }
// the reminders of the phone carry the words of this version
{ const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '..', 'docs/make-care.js'), 'check']); ok(r.status === 0, 'www/care.json is old: run node docs/make-care.js'); }
// one version everywhere: the release tag comes from package.json, the phone shows config.js, Android uses build.gradle, the server reports schema.sql
{ const fs = require('fs'), P = require('path'), R = (f) => fs.readFileSync(P.join(__dirname, '..', f), 'utf8');
  const v = JSON.parse(R('package.json')).version, cv = R('www/config.js').match(/version:\s*'([^']+)'/)[1], cs = R('www/config.js').match(/schema:\s*'([^']+)'/)[1],
    gv = R('android/app/build.gradle').match(/versionName\s+"([^"]+)"/)[1], sv = (R('supabase/schema.sql').match(/breath_schema\(\)[^$]*\$\$\s*select\s*'([^']+)'/) || [])[1];
  // the owner, 2026-12-24: whenever something changes, its guide changes too
  const gu = (R('www/config.js').match(/guide:\s*'([^']+)'/) || [])[1]; ok(gu === v, `the guide is for ${gu}, the app is ${v}: update gNew and the guide sections (i18n), the "i" texts, then config.guide`);
  ok(R('capacitor.config.json').includes('BreathApp/' + v + ' ') && JSON.parse(R('package-lock.json')).version === v, 'the name sent to the map servers or package-lock.json has an old version');
  ok(!/(→|in|to) Together\b(?! we)/.test(R('www/i18n.js') + R('website/join.html')), 'the tab is called Social, a text still says Together');
  ok(v === cv && v === gv && cs === sv, `versions differ: package.json ${v}, config.js ${cv}, build.gradle ${gv}, schema.sql ${sv} (config schema ${cs})`); }
// the owner, 2026-12-26: nowhere "free (for now)" or "no ads"; the legal page and a Google app that is free are not meant
{ const W2 = path.join(W, '..', 'website'), bad = /free for now|free at the moment|is (it|Breath) free|it is free|no ads|رایگان|تبلیغی/i;
  for (const [n, s] of [['i18n.js', fs.readFileSync(path.join(W, 'i18n.js'), 'utf8')], ...['index.html', 'breath.html', 'join.html', 'make-app.js'].map((f) => [f, fs.readFileSync(path.join(W2, f), 'utf8')])]) { const m = s.match(bad); ok(!m, `${n} speaks of free or ads: ${m && s.slice(Math.max(0, m.index - 40), m.index + 40)}`); } }
console.log(fails ? `${fails} static check(s) failed` : 'static checks passed'); process.exit(fails ? 1 : 0);
