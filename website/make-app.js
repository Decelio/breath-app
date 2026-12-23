// Builds website/app/: Breath for iPhone, installed from Safari with "Add to Home Screen" (no App Store, no cost).
// It is www/ as it is, plus: config.webApp, a manifest, a service worker, and a first page that shows how to install.
// Run: node website/make-app.js   (then publish website/ to the "site" branch)
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '..', 'www'), O = path.join(__dirname, 'app');
fs.rmSync(O, { recursive: true, force: true }); fs.cpSync(W, O, { recursive: true });
const V = require('../package.json').version;
fs.writeFileSync(path.join(O, 'config.js'), fs.readFileSync(path.join(W, 'config.js'), 'utf8').replace("window.BREATH_CONFIG = {", "window.BREATH_CONFIG = {\n  webApp: true,"));
fs.copyFileSync(path.join(__dirname, 'app-icon-180.png'), path.join(O, 'icon-180.png'));
// no start_url on purpose: the Home Screen icon then keeps the invite code that was in the address
fs.writeFileSync(path.join(O, 'manifest.json'), JSON.stringify({ name: 'Breath', short_name: 'Breath', display: 'standalone', background_color: '#1F5138', theme_color: '#1F5138', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] }));
// newest files when online, the saved copy without internet; only our own files, never the server's answers
fs.writeFileSync(path.join(O, 'sw.js'), `const C = 'breath-${V}';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/app/')) return; const key = u.origin + u.pathname;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(C).then((x) => x.put(key, c)); } return r; }).catch(() => caches.match(key).then((r) => r || Response.error()))); });
`);
const T = {
  en: ['Breath on your iPhone', 'Free, no App Store. Three taps in Safari:', 'Tap Share', 'at the bottom of Safari. If you don’t see it, tap ••• first.', 'Choose “Add to Home Screen”', 'It is further down the list.', 'Tap “Add”', 'Then open Breath from the Home Screen, not from here.', 'This page works in Safari. Copy the address and open it there.', 'Only try it here', 'On Android? Get the app'],
  fa: ['نفس روی آیفون تو', 'رایگان و بدون App Store. در سافاری سه قدم بردار:', 'دکمهٔ Share را بزن', 'پایین سافاری است. اگر نمی‌بینی‌اش، اول ••• را بزن.', '«Add to Home Screen» را انتخاب کن', 'کمی پایین‌تر در همان فهرست است.', '«Add» را بزن', 'بعد نفس را از صفحهٔ اصلی گوشی باز کن، نه از اینجا.', 'این صفحه در سافاری کار می‌کند. نشانی‌اش را کپی کن و آنجا بازش کن.', 'فعلاً همین‌جا امتحانش می‌کنم', 'گوشی‌ات اندروید است؟ اپ را بگیر'],
  it: ['Breath sul tuo iPhone', 'Gratis, senza App Store. Tre tocchi in Safari:', 'Tocca Condividi', 'in basso in Safari. Se non lo vedi, tocca prima •••.', 'Scegli “Aggiungi alla schermata Home”', 'È più in basso nell’elenco.', 'Tocca “Aggiungi”', 'Poi apri Breath dalla schermata Home, non da qui.', 'Questa pagina funziona in Safari. Copia l’indirizzo e aprilo lì.', 'Provalo solo qui', 'Hai Android? Scarica l’app'],
  de: ['Breath auf deinem iPhone', 'Kostenlos, ohne App Store. Dreimal tippen in Safari:', 'Tippe auf Teilen', 'unten in Safari. Nicht zu sehen? Tippe zuerst auf •••.', 'Wähle „Zum Home-Bildschirm“', 'Es steht weiter unten in der Liste.', 'Tippe auf „Hinzufügen“', 'Öffne Breath dann vom Home-Bildschirm, nicht von hier.', 'Diese Seite funktioniert in Safari. Kopiere die Adresse und öffne sie dort.', 'Nur hier ausprobieren', 'Du hast Android? Hol dir die App'],
  nl: ['Breath op je iPhone', 'Gratis, zonder App Store. Drie tikken in Safari:', 'Tik op Deel', 'onderin Safari. Zie je het niet? Tik eerst op •••.', 'Kies ‘Zet op beginscherm’', 'Het staat verder naar beneden in de lijst.', 'Tik op ‘Voeg toe’', 'Open Breath daarna vanaf je beginscherm, niet vanaf hier.', 'Deze pagina werkt in Safari. Kopieer het adres en open het daar.', 'Alleen hier proberen', 'Heb je Android? Download de app']
};
const gate = `<style>#inst{position:fixed;inset:0;z-index:999;overflow:auto;background:linear-gradient(170deg,#DCEBD0,#F6F1E6 60%);color:#16301F;font:17px/1.6 Nunito,Vazirmatn,-apple-system,sans-serif;padding:calc(28px + env(safe-area-inset-top)) 22px 40px}#inst>div{max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:14px;text-align:start}#inst img{width:84px;height:84px;border-radius:22px;align-self:center}#inst h1{font-size:26px;line-height:1.35;margin:0;text-align:center}#inst p{margin:0;text-align:center}#inst ol{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:10px}#inst li{background:#fff;border-radius:20px;padding:15px 16px;display:flex;gap:13px;align-items:center}#inst li i{flex:none;width:42px;height:42px;border-radius:13px;background:#1F5138;color:#fff;display:flex;align-items:center;justify-content:center}#inst li b{display:block}#inst li small{font-size:14px;color:#4B6353;display:block;line-height:1.5}#inst button,#inst a{min-height:48px;border:0;background:none;color:#1F5138;font:inherit;font-weight:700;text-align:center;text-decoration:underline;display:block;padding:10px}#inst .w{background:#FFF0CF;border-radius:16px;padding:12px 16px}</style>
<script>(function(){var T=${JSON.stringify(T)};
var solo=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,skip=false;try{skip=sessionStorage.getItem('br-here')==='1'}catch(e){}
if(solo||skip)return;var q=new URLSearchParams(location.search).get('l'),p=(navigator.language||'').slice(0,2),l=T[p]&&p!=='en'?p:T[q]?q:T[p]?p:'en',x=T[l],u=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1),other=ios&&/CriOS|FxiOS|EdgiOS|FBAN|FBAV|Instagram|Telegram|WhatsApp|Line\\//.test(u);
var s=function(d){return '<i><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg></i>'};
var d=document.createElement('div');d.id='inst';d.lang=l;d.dir=l==='fa'?'rtl':'ltr';
d.innerHTML='<div><img src="icon-180.png" alt="Breath"><h1>'+x[0]+'</h1><p>'+x[1]+'</p>'+(other?'<p class="w">'+x[8]+'</p>':'')+'<ol><li>'+s('<path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>')+'<span><b>'+x[2]+'</b><small>'+x[3]+'</small></span></li><li>'+s('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 9v6M9 12h6"/>')+'<span><b>'+x[4]+'</b><small>'+x[5]+'</small></span></li><li>'+s('<path d="M5 12l5 5L20 7"/>')+'<span><b>'+x[6]+'</b><small>'+x[7]+'</small></span></li></ol><button type="button" id="instHere">'+x[9]+'</button>'+(ios?'':'<a href="https://github.com/Decelio/breath-app/releases/latest/download/Breath.apk">'+x[10]+'</a>')+'</div>';
document.body.appendChild(d);document.getElementById('instHere').onclick=function(){try{sessionStorage.setItem('br-here','1')}catch(e){}d.remove()}})()</script>
`;
const ix = path.join(O, 'index.html'); let s = fs.readFileSync(ix, 'utf8');
s = s.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>\n/, '')
  .replace('<link rel="icon"', '<link rel="manifest" href="manifest.json">\n<link rel="apple-touch-icon" href="icon-180.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Breath">\n<meta name="robots" content="noindex">\n<link rel="icon"')
  .replace('<script src="config.js">', gate + '<script src="config.js">');
fs.writeFileSync(ix, s);
console.log('website/app written, version ' + V);
