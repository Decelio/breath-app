// Nothing may disappear when something new is added (his rule of 2026-12-29). docs/kept.json holds every button, window, server call and phone function of the released versions.
// One of them gone = this test fails and nothing is published. Either it is brought back, or the owner said yes: then it goes into docs/removed.json with the version and his words.
// New ones are added with: node tests/keep.test.js add    Run: node tests/keep.test.js
const fs = require('fs'), P = require('path'), R = P.join(__dirname, '..'), rd = (f) => fs.readFileSync(P.join(R, f), 'utf8'), J = 'android/app/src/main/java/com/decelio/breath/';
const web = fs.readdirSync(P.join(R, 'www/app')).filter((f) => f.endsWith('.js')).map((f) => 'www/app/' + f).concat(['www/chat.js', 'www/tree.js', 'www/mention.js', 'www/index.html']).map(rd).join('\n'), all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
const now = {
  buttons: all(web, /data-a="([a-z0-9-]+)"/g).concat(all(web, /\bb\('([a-z0-9-]+)', '/g), all(web, /\btile\('([a-z0-9-]+)', '/g)), pages: all(web, /data-a="(?:me-sub|ins|tog-tab|nav|info)" data-v="([A-Za-z-]+)"/g).concat(all(web, /\b(?:row|subRow)\('([a-z]+)', '/g), all(web, /\btile\('me-sub', '([a-z]+)'/g), all(web, /\bib\('([a-z]+)'\)/g).map((x) => 'i:' + x)),
  windows: all(rd('www/app/11-render.js').match(/const BACK = \[[\s\S]*?\]\];/)[0], /\['([A-Za-z0-9]+)'/g), server: all(rd('www/cloud.js'), /^    ([a-zA-Z0-9]+): (?:async )?\(/gm),
  phone: fs.readdirSync(P.join(R, J)).filter((f) => f.endsWith('Plugin.java')).flatMap((f) => all(rd(J + f), /@PluginMethod[^\n]*\n(?:\s*@[^\n]*\n)*\s*public void (\w+)/g).map((m) => f.replace('.java', '.') + m)),
  receivers: all(rd('android/app/src/main/AndroidManifest.xml'), /<(?:receiver|service)[^>]*android:name="([^"]+)"/g), tests: fs.readdirSync(__dirname).filter((f) => /^e2e.*\.py$|\.test\.js$/.test(f)) };
for (const k in now) now[k] = [...new Set(now[k])].sort();
const F = P.join(R, 'docs/kept.json'), old = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : {}, gone = JSON.parse(rd('docs/removed.json')); let bad = 0;
for (const k in old) for (const x of old[k]) if (!now[k].includes(x) && !(gone[k] || {})[x]) { bad++; console.log(`GONE: ${k} "${x}" was there in a released version. Bring it back, or ask the owner and write it into docs/removed.json.`); }
if (process.argv[2] === 'add' && !bad) { const m = {}; for (const k in now) m[k] = [...new Set((old[k] || []).filter((x) => !(gone[k] || {})[x]).concat(now[k]))].sort(); fs.writeFileSync(F, JSON.stringify(m, null, 1) + '\n'); console.log('written'); }
else for (const k in now) { const n = now[k].filter((x) => !(old[k] || []).includes(x)); if (n.length) { bad++; console.log(`NEW, not kept yet: ${k} ${n.join(', ')}. Run: node tests/keep.test.js add`); } }
// every test must also run before a release
const ci = rd('.github/workflows/build-apk.yml'); if (!/for t in tests\/\*\.test\.js/.test(ci)) { bad++; console.log('the workflow no longer runs every tests/*.test.js'); }
for (const f of now.tests.filter((x) => x.endsWith('.py') && x !== 'e2e_iphone.py')) if (!ci.includes(f)) { bad++; console.log(f + ' never runs before a release'); }
if (!/needs: \[[^\]]*test[^\]]*\]/.test(ci)) { bad++; console.log('publishing no longer waits for the tests'); }
console.log(bad ? bad + ' failed' : `nothing got lost (${Object.values(now).reduce((s, x) => s + x.length, 0)} things kept)`); process.exit(bad ? 1 : 0);
