// The words of the water and "time to move" reminders for Android (CareText.java): node docs/make-care.js [check]
const fs = require('fs'), path = require('path'), vm = require('vm'), W = path.join(__dirname, '..', 'www');
const c = vm.createContext({ window: {}, navigator: { language: 'en' } }); for (const f of ['i18n.js', 'i18n-it.js', 'i18n-de.js', 'i18n-nl.js']) vm.runInContext(fs.readFileSync(path.join(W, f), 'utf8'), c);
const out = {}; for (const [l, t] of Object.entries(c.window.I18N)) out[l] = { m15: t.snz15, water: [t.nWaterTitle, t.nWaterBody], move: [t.nSitTitle, t.nSitBody] };
const s = JSON.stringify(out, null, 1) + '\n', p = path.join(W, 'care.json');
if (process.argv[2] === 'check') { if (fs.readFileSync(p, 'utf8') !== s) { console.log('www/care.json is old: run node docs/make-care.js'); process.exit(1); } } else fs.writeFileSync(p, s);
