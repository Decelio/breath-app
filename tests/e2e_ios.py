# The installed iPhone app (ios-src/) without a Mac: Breath gets a made-up iPhone whose plugins offer exactly the methods that ios-src/BreathPlugins.swift has, and a screen with a notch and a home bar.
# No dead button, no word about Android, nothing under the notch. The real thing is tried in the simulator by tests/phone/ios.sh. Run: python3 tests/e2e_ios.py [folder for pictures]
import json, pathlib, re, sys
HERE = pathlib.Path(__file__); PICS = sys.argv[1] if len(sys.argv) > 1 else ''; sys.argv = sys.argv[:1]
exec(HERE.with_name('e2e_guard.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
SWIFT = (HERE.parent.parent / 'ios-src' / 'BreathPlugins.swift').read_text(encoding='utf8'); CONF = json.loads((HERE.parent.parent / 'capacitor.config.json').read_text(encoding='utf8'))
OWN = {m[0]: re.findall(r'M\("(\w+)"\)', m[1]) for m in re.findall(r'jsName = "(\w+)"\s+let pluginMethods: \[CAPPluginMethod\] = \[(.*?)\]\n', SWIFT, re.S)}
MORE = {'App': ['addListener', 'getLaunchUrl', 'getInfo', 'minimizeApp'], 'LocalNotifications': ['addListener', 'cancel', 'schedule', 'checkPermissions', 'requestPermissions'], 'Filesystem': ['writeFile', 'readFile', 'getUri'], 'Share': ['share'], 'Haptics': ['impact', 'notification', 'vibrate', 'selectionStart', 'selectionChanged', 'selectionEnd'], 'Geolocation': ['checkPermissions', 'requestPermissions', 'getCurrentPosition', 'watchPosition', 'clearWatch'], 'TextToSpeech': ['speak', 'stop'], 'AppLauncher': ['openUrl', 'canOpenUrl']}
ANS = {'StepCounter.isAvailable': {'available': True}, 'StepCounter.start': {'started': True}, 'BreathRoute.ask': {'fine': True, 'coarse': True, 'on': True}, 'BreathRoute.state': {'fine': True, 'coarse': True, 'on': True, 'active': False, 'running': False, 'bg': True, 'battery': True, 'ios': '26.0'}, 'BreathRoute.warm': {'ok': True}, 'BreathRoute.lines': {'lines': []},
       'LocalNotifications.checkPermissions': {'display': 'granted'}, 'LocalNotifications.requestPermissions': {'display': 'granted'}, 'BreathSystem.micState': {'mic': 'granted'}, 'BreathSystem.requestMic': {'mic': 'granted'}, 'Filesystem.writeFile': {'uri': 'file:///x/breath-share.mp4'}, 'Geolocation.checkPermissions': {'location': 'granted'}, 'Geolocation.requestPermissions': {'location': 'granted'}, 'BreathSystem.shareTo': 'no_app', 'Motion.start': {'started': True}, 'Motion.read': {'ready': False}}
PHONE = """(() => { const OWN = %s, ANS = %s, P = {}; window.__calls = []; window.__steps = null;
  for (const n in OWN) { P[n] = { addListener: async (e, f) => { if (e === 'step') window.__steps = f; return { remove() {} }; } }; for (const m of OWN[n]) if (m !== 'addListener') P[n][m] = async (o) => { window.__calls.push(n + '.' + m + ' ' + JSON.stringify(o || {}).slice(0, 300)); const a = ANS[n + '.' + m];
    if (n === 'StepCounter' && m === 'getDaily') { const days = {}, k = (i) => { const d = new Date(); d.setDate(d.getDate() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }; for (let i = 0; i < 7; i++) days[k(i)] = 4200 + i * 300; return { today: 4200, key: k(0), days, available: true, seen: {}, rejected: 0, last: Date.now(), raw: 4200, boot: 0, free: true }; }
    if (typeof a === 'string') throw new Error(a); return a || {}; }; }
  window.Capacitor = { DEBUG: true, isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: (n) => n in P, Plugins: P, registerPlugin: () => { throw new Error('not on this phone'); }, convertFileSrc: (x) => x }; })()""" % (json.dumps({**OWN, **MORE}), json.dumps(ANS))
W, H, TOP, END = 393, 852, 59, 34
EDGE = """([top, end]) => { const out = [], O = [...document.querySelectorAll('#app .ov')].pop(), R = O || document.getElementById('app'); for (const e of R.querySelectorAll('button,a,input,h1,h2,h3,b')) { const r = e.getBoundingClientRect(), s = e.closest('.scr,.tg-body,.ppan,.sh-car,.hrow'); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || e.closest('.bmap')) continue;
   const at = document.elementFromPoint(r.x + r.width / 2, Math.max(1, r.y + 2)); if (!at || !(e.contains(at) || at.contains(e))) continue; if (r.top < top - 2 && !(s && s.scrollTop > 0)) out.push('under the notch: ' + (e.dataset.a || e.tagName) + ' ' + (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 30) + ' at ' + Math.round(r.top)); } return [...new Set(out)]; }"""
for n in ('BreathSystem', 'BreathRoute', 'StepCounter', 'Motion', 'BreathCalendar'): ok(len(OWN.get(n, [])) > 0, f'{n} was not found in the Swift file')
SRCS = '\n'.join(f.read_text(encoding='utf8') for f in [*sorted((HERE.parent.parent / 'www' / 'app').glob('*.js')), HERE.parent.parent / 'www' / 'chat.js'])
ANDROID_ONLY = {'watchApps', 'openWatchApp', 'setHandIn', 'clearSeen'}   # each is asked for first ("Sys.x &&") or behind a page the iPhone does not have
for m in sorted(set(re.findall(r'\bSys?\.([a-zA-Z]+)\(', SRCS))): ok(m in OWN['BreathSystem'] or m in ANDROID_ONLY, f'BreathSystem.{m} is called and neither in the Swift file nor known as Android only')
for m in sorted(set(re.findall(r'\bRouteP\.([a-zA-Z]+)\(', SRCS)) - {'addListener'}): ok(m in OWN['BreathRoute'], f'BreathRoute.{m} is not in the Swift file')
for m in ANDROID_ONLY: ok(re.search(r'!?Sys\.' + m + r'\b(?!\()', SRCS), f'{m} is called without asking whether the phone has it')
def iphone(p, errs, lang):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, device_scale_factor=float(__import__('os').environ.get('DPR', 1)), locale=lang); pg = c.new_page()
    pg.on('pageerror', lambda e: errs.append('JS error: ' + str(e))); pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    c.new_cdp_session(pg).send('Emulation.setSafeAreaInsetsOverride', {'insets': {'top': TOP, 'bottom': END, 'left': 0, 'right': 0}})
    pg.route('https://**', lambda r: r.abort()); pg.route('https://mock.test/**', gcloud); pg.add_init_script(PHONE)
    pg.add_init_script("window.WebSocket = class { send() {} close() {} }; Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'https://mock.test',supabaseAnonKey:'k'}),writable:true})},get(){return undefined}});")
    pg.goto(ROOT.as_uri()); pg.wait_for_timeout(500); return b, pg
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang}]'; reset(guardian=True, theirs=['Mina']); b, pg = iphone(p, errs, lang); J = pg.evaluate; w = lambda n=250: pg.wait_for_timeout(n); seen = {}
        def look(n, extra=None):
            w(); J("document.querySelectorAll('.toast').forEach((x) => x.remove())"); check(pg, f'{tag} {n}'); [fail(f'{tag} {n}: {x}') for x in J(EDGE, [TOP, END])]; txt = J("(document.querySelector('#app .ov:last-of-type') || document.getElementById('app')).innerText"); seen[n] = txt
            for bad in re.findall(r'[^\n]*(?:Android|اندروید|Health Connect|Samsung|Google Play|Galaxy)[^\n]*', txt): fail(f'{tag} {n}: speaks of Android: {bad[:90]}')
            if PICS: pg.screenshot(path=f'{PICS}/ios-{lang}-{n}.png')
            if extra: ok(extra(), f'{tag} {n}')
        look('01-hello'); pg.click('[data-a=ob-next]'); pg.click(f'[data-a=lang][data-v={lang}]'); look('02-lang'); pg.click('[data-a=ob-next]'); pg.fill('#obName', 'هادی' if lang == 'fa' else 'Hadi'); pg.click('[data-a=ob-set][data-v="25-34"]'); look('03-you'); pg.click('[data-a=ob-next]'); look('04-guardian'); pg.click('[data-a=ob-next]'); look('05-allow'); ok(pg.locator('[data-a=ob-autosave]').count() == 0, f'{tag} the iPhone cannot notice walks by itself, but the question is there')
        for x in ('perm-loc', 'perm-steps', 'perm-notif'): pg.click(f'[data-a={x}]'); w()
        ok(pg.locator('[data-a=perm-loc],[data-a=perm-steps],[data-a=perm-notif]').count() == 0, f'{tag} a permission stays open after the yes'); pg.click('[data-a=ob-next]'); look('06-done'); pg.click('[data-a=ob-next]'); w()
        for i in range(4): look(f'07-impact{i}'); pg.click('[data-a=impact-next]')
        w(2700); J("""() => { const { D, S } = BreathDebug; D.accNo = true; D.cloud.uid = 'me'; D.cloud.handle = 'hadi'; for (let i = 0; i < 30; i++) D.acts.push({ id: 's' + i, kind: i % 3 ? 'walk' : 'bike', km: 2.4, secs: 1700, co2: .2, car: 'car', ts: Date.now() - (i + 1) * 864e5, end: Date.now() - (i + 1) * 864e5 + 17e5, steps: 3000, pts: [] }); BreathDebug.save(); BreathDebug.go('home'); }"""); look('10-home')
        ok('4,200' in seen['10-home'] or '۴٬۲۰۰' in seen['10-home'] or '۴,۲۰۰' in seen['10-home'], f'{tag} the steps of the iPhone are not on Home'); ok(pg.locator('[data-a=hc],[data-a=voice]').count() == 0, f'{tag} Health Connect or voice on Home')
        J("() => { const R = Date; const d = new R(); const m = new R(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 1); window.__R = R; }")
        for n, taps in {'11-history': ['nav [data-v=insights]'], '12-social': ['nav [data-v=together]'], '13-chats': ['.stabs [data-v=chats]'], '14-people': ['.stabs [data-v=people]'], '15-guard': ['.stabs [data-v=guard]'], '16-me': ['nav [data-v=me]']}.items():
            for s in taps: pg.locator(s).first.click(); w()
            look(n)
        ok(pg.locator('[data-a=con-open]').count() == 0, f'{tag} contacts are offered')
        for sub in ['about', 'acct', 'badges', 'data', 'gps', 'guide', 'mutual', 'photos', 'reports', 'settings', 'steps', 'support', 'themes', 'tools']:
            J("(s) => { BreathDebug.go('me'); BreathDebug.S.meSub = s === 'steps' || s === 'gps' ? null : s; BreathDebug.render(); }", sub)
            if sub == 'steps': J("BreathDebug.A['steps-page']()")
            if sub == 'gps': J("BreathDebug.A['gps-page']()")
            look('20-' + sub)
            if sub == 'settings':
                for a in ('nlvl', 'auto', 'autogps', 'autosave', 'autonotify', 'move-on', 'hc', 'hc-help', 'push-check', 'voice'): ok(pg.locator(f'[data-a={a}]').count() == 0, f'{tag} Settings shows "{a}", which the iPhone cannot do')
            if sub == 'gps': ok(pg.locator('[data-a=autogps]').count() == 0, f'{tag} the map check asks for the automatic recording')
        J("(s) => { BreathDebug.go('me'); BreathDebug.S.meSub = 'guide'; BreathDebug.render(); }", 0)
        for k in J("[...document.querySelectorAll('[data-a=g-tog]')].map((x) => x.dataset.v)"): J("(k) => { BreathDebug.A['g-tog']({ dataset: { v: k } }); }", k); w(40); [fail(f'{tag} guide {k}: speaks of Android: {x[:90]}') for x in re.findall(r'[^\n]*(?:Android|اندروید|Health Connect)[^\n]*', pg.inner_text('#app'))]
        for k in J("Object.keys(window.BreathApp.INFO_T)"): x = J("(k) => { BreathDebug.S.info = k; BreathDebug.render(); const o = document.querySelector('.ov'); const t = o ? o.innerText : ''; BreathDebug.S.info = null; BreathDebug.render(); return t; }", k); [fail(f'{tag} info {k}: speaks of Android: {y[:90]}') for y in re.findall(r'[^\n]*(?:Android|اندروید|Health Connect)[^\n]*', x)]
        # recording: the bar, small and back again; then the end of the walk
        J("() => { BreathDebug.go('home'); BreathDebug.openTrack('walk'); }"); w(500); look('30-track'); J("BreathDebug.trkStart()"); w(700); look('31-recording'); ok(any(c.startswith('BreathRoute.start') for c in J('__calls')), f'{tag} the recorder of the iPhone was not started')
        pg.click('[data-a=trk-close]'); look('32-bar'); bar = pg.locator('.mini').bounding_box(); g = J("(() => { const s = document.querySelector('.scr'); return s.getBoundingClientRect().top + parseFloat(getComputedStyle(s).paddingTop); })()"); ok(bar['y'] >= TOP and g - bar['y'] - bar['height'] < 40, f"{tag} an empty strip of {g - bar['y'] - bar['height']:.0f} under the bar"); pg.click('[data-a=mini-small]'); look('33-bar-small'); pg.click('[data-a=mini-big]'); w(); J("BreathDebug.A['trk-open']()"); w()
        J("() => { const T = BreathDebug.S.trk; T.m = 1900; T.since -= 15e5; T.start -= 15e5; T.pts = [...Array(60)].map((_, i) => ({ la: 45.06 + i * .0003, lo: 7.68 + i * .0001, v: 1.4, t: T.start + i * 25e3 })); BreathDebug.trkFinish(); }"); w(700); look('34-end')
        J("() => { const D = BreathDebug.D, a = D.acts[D.acts.length - 1]; BreathDebug.go('insights'); BreathDebug.S.detail = a.id; BreathDebug.render(); }"); w(400); look('35-activity'); J("() => { const D = BreathDebug.D; BreathDebug.S.detail = null; BreathDebug.openShare(D.acts[D.acts.length - 1].id); }"); w(2500); look('36-share')
        J("() => { BreathDebug.S.share = null; BreathDebug.render(); Cloud.dmThread2 = async () => [{ id: 'm1', mine: false, body: 'سلام، امروز راه می‌ری؟', created_at: new Date(Date.now() - 6e4).toISOString(), read: false, kind: 'text' }]; Chat.open('dm', 'a', 'Sara'); }"); w(600); look('40-chat'); J("BreathDebug.S.cv = null; BreathDebug.go('home')")
        J("() => { BreathDebug.planOpen('walk'); }"); w(500); look('41-plan'); J("BreathDebug.S.plan = null; BreathDebug.render()"); J("BreathDebug.A['page-open'] ? 0 : 0"); J("BreathDebug.S.bell = true; BreathDebug.render()"); look('42-bell'); J("BreathDebug.S.bell = false; BreathDebug.render()")
        real = [e for e in errs if 'net::ERR' not in e and 'Failed to load' not in e]; ok(not real, f'{tag} errors {real[:4]}'); b.close()
print('\n'.join(PROBLEMS) or 'iPhone app checks passed'); sys.exit(1 if PROBLEMS else 0)
