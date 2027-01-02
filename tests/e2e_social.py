"""Social, sharing and auto-detection checks for Breath 1.0.7.
Run: python3 tests/e2e_social.py   (needs playwright + chromium; no network: map tiles and the server are mocked)

Covers: route privacy (start/end trimming, private zones, under-18 rules), the share sheet in 5 languages
(3 styles, stats, commute, transparent story, download), local Guardians and supporters (add, edit, remove,
cheers, point cap), the live circle against a mocked server (consent, sharing choices, join errors, removing
someone, new code, cheer limit) and the auto-detection logic (merging, commute, still-running activities)."""
import base64, io, json, struct, sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'www' / 'index.html'
CHECK_JS = open(pathlib.Path(__file__).parent / 'e2e.py', encoding='utf-8').read().split('CHECK_JS = r"""')[1].split('"""')[0]
PROBLEMS = []
def tog(pg, tab):   # 1.0.60: Guardian has two sides (I guard | my Guardians), Chat too (private | groups), Social three (my page | friends | explore)
    if not pg.locator('.stabs').count(): pg.evaluate("BreathTest.A['tog-tab']({ dataset: { v: 'guard' } })"); pg.wait_for_timeout(120)
    up = {'with': 'ranks', 'challenges': 'ranks', 'groups': 'ranks', 'gset': 'guard', 'gme': 'guard', 'people': 'chats', 'gchats': 'chats', 'pages': 'feed'}.get(tab, tab); pg.click(f'.stabs [data-v={up}]'); pg.wait_for_timeout(120)
    if up == 'chats' and pg.locator('[data-a=chat-k]').count(): pg.click(f"[data-a=chat-k][data-v={'g' if tab == 'gchats' else 'dm'}]"); pg.wait_for_timeout(60)
    if up == 'guard' and pg.locator('[data-a=gd-k]').count(): pg.click(f"[data-a=gd-k][data-v={'me' if tab in ('gset', 'gme') else 'i'}]"); pg.wait_for_timeout(60)
    if tab == 'feed' and pg.locator('[data-a=soc-k]').count(): pg.click('[data-a=soc-k][data-v=friends]'); pg.wait_for_timeout(120)
    if tab == 'people': return pg.locator('.scr [data-a=tog-tab][data-v=people]').last.click() if pg.locator('#frRow').count() else None
    if tab == 'pages': pg.click('[data-a=soc-k][data-v=all]'); pg.wait_for_timeout(120)
    if tab in ('groups', 'gset', 'pages'): pg.locator(f'.scr [data-a=tog-tab][data-v={tab}]').last.click()

def back_checks(p):
    """The phone's back button closes one thing at a time and never leaves the app from an open page."""
    errs = []; b, pg = new_page(p, errs); tag = '[back]'; onboard(pg, 'en')
    pg.evaluate("() => { const T = window.BreathTest; T.D.acts = [{ id: 'b1', kind: 'walk', km: 2, secs: 1500, co2: .3, ts: Date.now(), pts: [], steps: 2600 }]; T.save(); T.render(); }"); back = lambda: pg.evaluate('window.BreathTest.goBack()')
    pg.click('[data-a=nav][data-v=insights]'); pg.click('[data-a=day-open] >> nth=0')
    if back() != 'closed' or pg.evaluate('window.BreathTest.S.day') or pg.evaluate('window.BreathTest.S.screen') != 'insights': fail(f'{tag} back from a day in History must stay in History')
    pg.click('[data-a=nav][data-v=me]'); pg.click('[data-a=me-sub][data-v=general]')
    if [back(), back(), back(), back()] != ['sub', 'prev', 'prev', 'ask']: fail(f'{tag} back does not walk through the visited pages')
    if back() != 'closed' or pg.evaluate('window.BreathTest.S.exit'): fail(f'{tag} back does not close the question before leaving')
    ov = {'chSee': "S.chs = [{ id: 'c1', type: 'distance', title: 'x', goal_km: 5, total_km: 1, my_km: 1, joined: 1, my_status: 'joined', ends_at: new Date(Date.now() + 864e5).toISOString(), creator_name: 'A' }]; S.chSee = 'c1'", 'race': "S.race = 1", 'back': "S.back = { acts: 3, n: { posts: 6, friends: 5, guards: 1 }, routes: 1 }", 'gone': "S.gone = []", 'mailQ': "BreathTest.D.cloud.email = 'a@b.co'; S.mailQ = { step: 'code', sent: 1 }", 'egg': "S.egg = 1", 'hd': "S.hd = { sel: {}, m: 0, all: true, who: {} }", 'hold': "S.hold = { k: 'act', id: 'b1', n: '' }", 'mon': "S.mon = 1", 'ten': "S.ten = { ed: true, n: 7 }", 'sure': "S.sure = { a: 'zone-rm', d: { v: '0' } }", 'exit': "S.exit = 1", 'day': "S.day = new Date().toISOString().slice(0, 10)", 'daily': "S.daily = { w: 'home', q: '', res: null }", 'trAsk': "S.trAsk = true", 'cof': "S.cof = {}", 'detail': "S.detail = 'b1'", 'share': "S.share = { id: 'b1', base: 'b1', f0: 0, f1: 1, img: {}, note: {}, st: {}, tpl: 'meadow', fmt: 'post', col: 'orange' }", 'bgAsk': "S.bgAsk = true", 'up': "S.up = true", 'more': "S.more = 'ins'", 'view': "S.page = { photos: ['x'] }; S.view = { g: 'page', i: 0 }", 'pick': "S.pick = { sel: {} }", 'why': "S.why = 'co2'", 'info': "S.info = 'earth'", 'voice': "S.voice = { st: 'answer', text: 'x', reply: 'y' }", 'breathe': "S.breathe = true", 'tt': "S.tt = { screen: 'home', msgs: [] }", 'voiceText': "S.voiceText = true", 'pageEdit': "S.pageEdit = { pub: false, bio: '' }", 'rep': "S.rep = { target: 'post', id: 'x' }", 'posting': "S.posting = { id: 'b1', photos: [], vis: 'me', body: '' }"}
    for k, js in ov.items():
        pg.evaluate("(js) => { const T = window.BreathTest, S = T.S; new Function('S', js)(S); T.render(); }", js); n = pg.locator('.ov').count(); r = back()
        if n != 1 or r != 'closed' or pg.locator('.ov').count() != 0: fail(f'{tag} {k}: back gave {r}, sheets before {n}, after {pg.locator(".ov").count()}')
    # every suggested question gets an answer from the phone itself, in every language
    for lang in ['en', 'fa', 'de']:
        pg.evaluate("(l) => { const T = window.BreathTest; T.D.lang = l; T.S.screen = 'home'; T.render(); }", lang)
        for scr in ['home', 'insights', 'together', 'me']:
            pg.evaluate("(s) => { const T = window.BreathTest; T.S.screen = s; T.S.meSub = null; T.render(); }", scr); pg.locator('[data-a=tt-open]').first.click()
            for i in range(4):
                pg.click(f'[data-a=tt-q] >> nth={i}'); pg.wait_for_timeout(420); a = pg.locator('.tt-msg.tree').last.inner_text(); no = pg.evaluate("window.I18N[window.BreathTest.D.lang].ttNoAnswer")
                if a == no or a == '…' or pg.evaluate("window.I18N[window.BreathTest.D.lang].netErr") == a: fail(f'{tag} [{lang}] Sapling has no answer to suggested question {scr}/{i}')
            pg.evaluate("window.BreathTest.S.tt = null; window.BreathTest.render()")
        # typed or spoken commands
        for w, want in {'en': ('open my history', 'insights'), 'fa': ('سوابق من را باز کن', 'insights')}.items():
            if w != lang: continue
            pg.evaluate("(x) => { const T = window.BreathTest; T.S.screen = 'home'; T.S.voice = { st: 'listen', text: '' }; T.onVoice({ type: 'partial', text: x }); T.onVoice({ type: 'final', text: x, all: [x] }); }", want[0]); pg.wait_for_timeout(100)
            if pg.evaluate('window.BreathTest.S.screen') != want[1]: fail(f'{tag} [{lang}] "{want[0]}" did not open {want[1]}')
            pg.evaluate("window.BreathTest.S.voice = null; window.BreathTest.render()")
    pg.evaluate("window.BreathTest.D.lang = 'en'; window.BreathTest.S.screen = 'me'; window.BreathTest.S.meSub = 'tools'; window.BreathTest.render()"); pg.click('[data-a=water-add]'); pg.click('[data-a=why][data-v=sit]'); check(pg, tag + ' number explained'); back()
    pg.evaluate("window.BreathTest.S.screen = 'me'; window.BreathTest.S.meSub = 'tools'; window.BreathTest.render()"); pg.click('[data-a=me-sub][data-v=mutual]'); pg.click('[data-a=mut][data-v=earth]'); check(pg, tag + ' mutualism')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs))); b.close()
def fail(msg): PROBLEMS.append(msg)
def png_size(b): return struct.unpack('>II', b[16:24]) if b[:8] == b'\x89PNG\r\n\x1a\n' else None

def onboard(pg, lang, age='25-34', name='Alessandra'):
    pg.click('[data-a=ob-next]'); pg.click(f'[data-a=lang][data-v={lang}]'); pg.click('[data-a=ob-next]'); pg.fill('#obName', name)
    for s in range(4):
        if s == 0: pg.click(f'[data-a=ob-set][data-v="{age}"]')
        pg.click('[data-a=ob-next]'); pg.wait_for_timeout(60)
    for _ in range(4): pg.click('[data-a=impact-next]'); pg.wait_for_timeout(60)
    pg.wait_for_timeout(2700)

def new_page(p, errs, cloud=None):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 360, 'height': 740}, accept_downloads=True, device_scale_factor=float(__import__('os').environ.get('DPR', 1))); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('JS error: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.add_init_script("try { Object.defineProperty(navigator, 'canShare', { value: undefined }); } catch (e) {}")   # use the download path
    pg.add_init_script("window.__copied = []; try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } } }); } catch (e) {}")
    pg.route('https://**/*.png', lambda r: r.fulfill(status=404, body=''))                                            # never reach real tile servers
    pg.add_init_script("window.__ws = []; window.WebSocket = class { constructor(u) { this.url = u; this.readyState = 0; window.__ws.push(this); } send(m) { (this.sent = this.sent || []).push(m); } close() { this.readyState = 3; } }")   # "typing…" channel: no real network in tests
    if not cloud: pg.add_init_script("Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'',supabaseAnonKey:''}),writable:true})},get(){return undefined}});")   # offline mode even when config.js has real keys
    if cloud:
        pg.route('https://mock.test/**', cloud)
        pg.add_init_script("Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'https://mock.test',supabaseAnonKey:'k'}),writable:true})},get(){return undefined}});")
    pg.goto(ROOT.as_uri()); pg.wait_for_timeout(400)
    return b, pg

def check(pg, tag):
    pg.wait_for_timeout(200)
    for x in pg.evaluate(CHECK_JS): fail(f'{tag}: {x}')

AV = 'data:image/jpeg;base64,' + base64.b64encode(bytes.fromhex('ffd8ffe000104a46494600010100000100010000ffdb004300' + '08' * 64 + 'ffc0000b080001000101011100ffc4001400010000000000000000000000000000000affc40014100100000000000000000000000000000000ffda0008010100003f00d2cf20ffd9')).decode()
import datetime as _dt
SOON = (_dt.datetime.now(_dt.timezone.utc) + _dt.timedelta(days=2)).replace(hour=9, minute=0, second=0, microsecond=0).strftime('%Y-%m-%dT%H:%M:%SZ')
ROUTE = [[round(45.062 + i * 0.00012 + ((i % 23) - 11) * 0.00002, 5), round(7.662 + i * 0.00016, 5), 1.4] for i in range(150)]   # ~3 km

# ---------------------------------------------------------------- 1. privacy + auto-detection logic (pure functions)
def unit_checks(p):
    errs = []; b, pg = new_page(p, errs)
    r = pg.evaluate("""(route) => { const T = window.BreathTest, H = T.hav, P = (q) => ({ la: q[0], lo: q[1] });
      const out = {}; const dist = (a, b) => H(P(a), P(b));
      let x = T.privateRoute(route, 200, []); out.segs = x.segs.length;
      out.startGap = dist(route[0], x.segs[0][0]); out.endGap = dist(route[route.length - 1], x.segs[x.segs.length - 1].slice(-1)[0]);
      out.short = T.privateRoute(route.slice(0, 5), 200, []).hidden;
      const mid = route[75]; x = T.privateRoute(route, 200, [{ la: mid[0], lo: mid[1], r: 250 }]); out.zoneSegs = x.segs.length; out.zoneCut = x.cut;
      out.inZone = x.segs.flat().filter((q) => dist(q, mid) < 250).length;
      x = T.privateRoute(route, 0, []); out.noHide = x.segs[0].length;
      T.D.profile.age = '13-17'; T.D.settings.ghost = false; T.D.settings.hideM = 200; out.youngHide = T.privateRoute(route).segs.length ? dist(route[0], T.privateRoute(route).segs[0][0]) : -1;
      T.D.profile.age = '25-34';
      const m = 60e3, t0 = 1.7e12, ev = (k, e, min) => ({ k, e, t: t0 + min * m });
      // walk split by a 2-min stop, then a tram ride -> one commute walk of 20 min
      let a = T.autoSegments([ev('walk', 1, 0), ev('walk', 0, 8), ev('walk', 1, 10), ev('walk', 0, 20), ev('vehicle', 1, 22), ev('vehicle', 0, 40)], 0, []);
      out.merge = a.found.length === 1 && Math.round(a.found[0].secs / 60) === 20 && a.found[0].commute === true;
      // a 3-min walk is ignored; a still-running bike keeps "seen" before its start
      a = T.autoSegments([ev('walk', 1, 0), ev('walk', 0, 3), ev('bike', 1, 5)], 0, []);
      out.shortDropped = a.found.length === 0; out.openKept = a.seen < t0 + 5 * m;
      a = T.autoSegments([ev('walk', 1, 0), ev('walk', 0, 3), ev('bike', 1, 5), ev('bike', 0, 30)], a.seen, []);
      out.bikeLater = a.found.length === 1 && a.found[0].kind === 'bike' && Math.round(a.found[0].secs / 60) === 25 && !a.found[0].commute;
      // an activity you recorded yourself is not suggested again
      a = T.autoSegments([ev('run', 1, 0), ev('run', 0, 30)], 0, [{ ts: t0 + 2 * m, secs: 600, end: t0 + 29 * m }]); out.overlap = a.found.length === 0;
      // leisure walk far from any vehicle trip is not a commute
      a = T.autoSegments([ev('walk', 1, 0), ev('walk', 0, 30), ev('vehicle', 1, 60), ev('vehicle', 0, 80)], 0, []); out.leisure = a.found.length === 1 && !a.found[0].commute;
      // background GPS recording: 1 km straight bike ride, with standing jitter, a bad fix and one impossible jump
      const pts = []; let t = t0; for (let i = 0; i <= 100; i++) { pts.push([45.06 + i * 0.00009, 7.66, 5, 8, t]); t += 2000; }
      for (let i = 0; i < 20; i++) { pts.push([45.069 + (i % 2) * 0.00002, 7.66, 0, 10, t]); t += 2000; }   // standing still: jitter
      pts.splice(50, 0, [45.2, 7.9, 5, 8, t0 + 100001], [45.0645, 7.66, 5, 300, t0 + 100002]);             // a jump and an inaccurate fix
      const g = T.trackToAct({ kind: 'bike', start: t0, end: t, pts });
      out.gpsKm = g.km.toFixed(2); out.gpsPts = g.pts.length;
      out.km = T.autoKm({ kind: 'walk', secs: 1800, hcSteps: 3000 }).toFixed(2); out.kmEst = T.autoKm({ kind: 'walk', secs: 1800 }).toFixed(2);
      return out; }""", ROUTE)
    if r['segs'] != 1: fail(f'privacy: expected 1 segment, got {r["segs"]}')
    if r['startGap'] < 190 or r['endGap'] < 190: fail(f'privacy: start/end not hidden enough ({r["startGap"]:.0f} m / {r["endGap"]:.0f} m)')
    if not r['short']: fail('privacy: a very short route must be hidden completely')
    if r['zoneSegs'] != 2 or not r['zoneCut'] or r['inZone']: fail(f'privacy: private zone not cut out ({r})')
    if r['noHide'] != len(ROUTE): fail('privacy: with hiding off the whole route should show')
    if r['youngHide'] < 390: fail(f'privacy: under-18 must always hide at least 400 m (got {r["youngHide"]:.0f})')
    for k in ['merge', 'shortDropped', 'openKept', 'bikeLater', 'overlap', 'leisure']:
        if not r[k]: fail(f'auto-detect: {k} failed')
    if not (0.95 <= float(r['gpsKm']) <= 1.05): fail(f'auto GPS: recorded ride should be ~1.00 km, got {r["gpsKm"]}')
    if r['gpsPts'] > 120: fail(f'auto GPS: standing jitter not removed ({r["gpsPts"]} points)')
    if r['km'] != '2.28' or r['kmEst'] != '2.40': fail(f'auto-detect: distance estimate {r["km"]} / {r["kmEst"]}')
    # the website page that invite links open
    jp = pathlib.Path(__file__).resolve().parent.parent / 'website' / 'join.html'
    for lang, ua, want in [('fa', 'Mozilla/5.0 (Linux; Android 14)', 'intent://join?c=ABCD2345&t=g'), ('it', 'Mozilla/5.0 (X11; Linux x86_64)', 'breath://join?c=ABCD2345&t=g')]:
        ctx = b.new_context(user_agent=ua, locale=lang); q = ctx.new_page(); q.goto(jp.as_uri() + '?c=abcd2345&t=g&l=en'); q.wait_for_timeout(200)
        href = q.get_attribute('#open', 'href'); title = q.inner_text('#title')
        if not href.startswith(want): fail(f'[join page {lang}] open link {href[:60]}')
        if lang == 'fa' and (q.get_attribute('html', 'dir') != 'rtl' or 'نگاهبان' not in title): fail('[join page fa] not in Persian / not RTL')
        if 'ABCD2345' not in q.inner_text('#code'): fail(f'[join page {lang}] code not shown')
        ctx.close()
    # 1.0.21: the recorder reads its file after sleeping or being closed; a half-measured walk keeps its map; long routes get lighter but keep their shape
    r = pg.evaluate("""() => { const T = window.BreathTest, S = T.S, out = {}, base = 1.7e12;
      S.trk = { kind: 'walk', state: 'run', acc: 0, since: base, start: base, m: 0, pts: [], skipped: 0, gps: 'wait', brk: true, gain: 0, alt: null, kf: null, stepBase: null, steps: 0, lastGood: base, gapMs: 0, hist: [], line: 0 };
      for (let i = 0; i <= 300; i++) { const f = T.parseLine(`F,${base + i * 1000},${(45.06 + i * 1.4 / 110540).toFixed(6)},7.660000,${i % 50 === 7 ? 180 : 6}.0,1.40,220.0`); T.feed(f); }
      out.m = Math.round(S.trk.m); out.pts = S.trk.pts.length; S.trk.lastGood = base + 3e5; T.feed(T.parseLine(`F,${base + 4e5},45.063900,7.660000,6.0,1.4,220.0`)); out.gap = Math.round(S.trk.gapMs / 1000); out.bad = T.parseLine('F,12,45.1'); S.trk = null;
      const P = []; for (let i = 0; i < 4000; i++) P.push([45 + Math.sin(i / 300) * .01, 7 + i * .00001, 1.4]); const Q = T.simplify(P); out.simple = Q.length; out.ends = Q[0] === P[0] && Q[Q.length - 1] === P[3999];
      return out; }""")
    if not 385 <= r['m'] <= 450: fail(f"recorder: 420 m walked, {r['m']} m measured")
    if r['gap'] != 100: fail(f"recorder: a silence of 100 s was counted as {r['gap']}")
    if r['simple'] > 700 or not r['ends']: fail(f"simplify: {r['simple']} points")
    PROBLEMS.extend('[unit] ' + e for e in errs); b.close()

PHOTO = str(pathlib.Path(__file__).resolve().parent.parent / 'website' / 'img' / 'photos' / 'basket.webp')
# ---------------------------------------------------------------- 2. share sheet, every language
def share_flow(p, lang, age='25-34'):
    errs = []; b, pg = new_page(p, errs); tag = f'[share {lang}/{age}]'
    onboard(pg, lang, age)
    pg.click('[data-a=start][data-v=walk]'); pg.click('#tBtn'); pg.wait_for_timeout(12500); pg.click('#tFin'); pg.wait_for_timeout(2800)
    pg.evaluate("(r) => { const T = window.BreathTest; const a = T.D.acts[T.D.acts.length - 1]; a.pts = r; T.save(); }", ROUTE)   # a realistic 3 km route
    pts0 = pg.evaluate("window.BreathTest.D.points")
    ready = lambda tpl: pg.wait_for_function("(t) => { const s = window.BreathTest.S.share; return s && s.img[t]; }", arg=tpl, timeout=20000)
    pg.click('[data-a=share-act]'); young = age in ('u13', '13-17'); pg.wait_for_function("() => { const s = window.BreathTest.S.share; return s && s.img[s.tpl]; }", timeout=20000); check(pg, tag + ' studio')
    L = pg.evaluate("[...document.querySelectorAll('#shCar [data-k]')].map((x) => x.dataset.k)")
    if any(k in L for k in ('map', 'map3', 'night')): fail(f'{tag} map pictures must be off in the web demo / for under-18s: {L}')
    if not all(k in L for k in ('poster', 'photo', 'meadow', 'sticker', 'route')): fail(f'{tag} a picture style is missing: {L}')
    km0 = pg.evaluate("window.BreathTest.D.acts.slice(-1)[0].km"); pg.click('[data-a=sh-tool][data-v=part]'); check(pg, tag + ' a part')
    pg.evaluate("() => { const e = document.getElementById('shF1'); e.value = 50; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }")
    km1 = pg.evaluate("window.BreathTest.S.virt.part.km")
    if not 0.3 * km0 < km1 < 0.7 * km0: fail(f'{tag} half of the way should be about half the distance: {km1} of {km0}')
    pg.evaluate("() => { const e = document.getElementById('shF1'); e.value = 100; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }")
    if pg.evaluate("window.BreathTest.S.share.id !== window.BreathTest.S.share.base"): fail(f'{tag} the whole way is not back')
    def show(tpl): pg.evaluate("(k) => document.querySelector(`#shCar [data-k=${k}]`).click()", tpl); pg.wait_for_function("(k) => window.BreathTest.S.share.tpl === k", arg=tpl); ready(tpl); pg.wait_for_timeout(250)
    def saved(size, what, png=False):
        with pg.expect_download(timeout=15000) as dl: pg.click('[data-a=sh-to][data-v=save]')
        data = open(dl.value.path(), 'rb').read()
        if png and png_size(data) != size: fail(f'{tag} {what}: image size {png_size(data)} instead of {size}')
        if not png:
            got = tuple(pg.evaluate("async (k) => { const im = new Image(); im.src = window.BreathTest.S.share.img[k]; await im.decode(); return [im.width, im.height]; }", what))
            if data[:2] != b'\xff\xd8' or got != size: fail(f'{tag} {what}: image {got} instead of {size}')
    show('poster'); saved((1080, 1350), 'poster'); pg.click('[data-a=sh-fmt]'); show('meadow'); check(pg, tag + ' story'); saved((1080, 1920), 'meadow')
    pg.click('[data-a=sh-tool][data-v=nums]'); check(pg, tag + ' numbers'); pg.click('[data-a=sh-st][data-v=pts]'); ready('meadow')
    pg.click('[data-a=sh-tool][data-v=text]'); pg.fill('#shTitle', 'Po <b>river</b>'); pg.click('[data-a=sh-title]'); ready('meadow')
    if pg.evaluate("window.BreathTest.D.acts.slice(-1)[0].title") != 'Po <b>river</b>': fail(f'{tag} the title is not kept')
    if not young:
        pg.evaluate("document.querySelector('#shCar [data-k=photo]').click()"); pg.set_input_files('#onePic', PHOTO); ready('photo'); check(pg, tag + ' photo'); show('photo'); saved((1080, 1920), 'photo')
    for tpl in ('sticker', 'route'):
        show(tpl); check(pg, f'{tag} {tpl}'); saved((1080, 1350), tpl, True)
        if pg.evaluate("""async (k) => { const im = new Image(); im.src = window.BreathTest.S.share.img[k]; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 4, 4, 0, 0, 4, 4); return x.getImageData(0, 0, 1, 1).data[3]; }""", tpl) != 0: fail(f'{tag} {tpl}: the background is not transparent')
    pg.click('[data-a=sh-tool][data-v=color]'); pg.click('[data-a=sh-col][data-v=speed]'); ready('route')
    if pg.evaluate("window.BreathTest.D.points") - pts0 != 3: fail(f'{tag} sharing should give +3 points once a day (got {pg.evaluate("window.BreathTest.D.points") - pts0})')
    zones0 = pg.evaluate("window.BreathTest.D.settings.zones.length")
    pg.click('[data-a=sh-tool][data-v=priv]'); check(pg, tag + ' privacy'); pg.click('[data-a=sh-zone]'); pg.wait_for_timeout(600)
    if pg.evaluate("window.BreathTest.D.settings.zones.length") != zones0 + 1: fail(f'{tag} "hide this start area" did not add a private zone')
    pg.click('[data-a=sh-close]'); pg.click('[data-a=nav][data-v=home]')
    # settings: zones list and young rules
    pg.click('[data-a=nav][data-v=me]'); pg.click('[data-a=me-sub][data-v=privacy]'); pg.mouse.wheel(0, 4000); check(pg, tag + ' privacy settings')
    if pg.locator('[data-a=zone-rm]').count() != zones0 + 1: fail(f'{tag} private zone not listed in settings')
    opts = pg.locator('select[data-a=hide-m] option').all_inner_texts()
    young = age in ('u13', '13-17')
    if young:
        pg.click('[data-a=ghost]')
        if not pg.evaluate("window.BreathTest.D.settings.ghost || true") or pg.locator('select[data-a=hide-m]').count() == 0: fail(f'{tag} under-18 could turn off hiding')
        if len(opts) != 2: fail(f'{tag} under-18 should only get 400/800 m options, got {opts}')
    else:
        pg.select_option('select[data-a=hide-m]', '800')
        if pg.evaluate("window.BreathTest.D.settings.hideM") != 800: fail(f'{tag} hidden distance not saved')
    pg.locator('[data-a=zone-rm]').first.click(); pg.wait_for_timeout(200)
    if pg.evaluate("window.BreathTest.D.settings.zones.length") != zones0 + 1: fail(f'{tag} a private zone is gone without a question')
    check(pg, tag + ' delete?'); pg.click('[data-a=sure-yes]'); pg.wait_for_timeout(200)
    if pg.evaluate("window.BreathTest.D.settings.zones.length") != zones0: fail(f'{tag} removing a zone failed')
    pg.click('[data-a=me-back]')
    # an auto-detected activity (no route) can still be shared
    pg.evaluate("() => { const T = window.BreathTest; T.D.acts.push({ id: 'auto1', kind: 'walk', km: 1.6, secs: 1200, co2: 0.27, ts: Date.now() - 7200e3, auto: true, est: true, steps: 2100, pts: [] }); T.save(); }")
    pg.evaluate("BreathTest.S.detail = 'auto1'; BreathTest.render()"); pg.wait_for_timeout(150);   # not through History: shortly after midnight it is yesterday's
    check(pg, tag + ' no map card'); pg.locator('[data-a=detail-share]').first.click()
    pg.wait_for_function("() => { const s = window.BreathTest.S.share; return s && s.img.meadow; }", timeout=20000); check(pg, tag + ' share without route')
    pg.keyboard.press('Escape')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs))); b.close()

# ---------------------------------------------------------------- 3. local Guardians and supporters
def photos_flow(p, lang):
    errs = []; b, pg = new_page(p, errs); tag = f'[photos {lang}]'; onboard(pg, lang)
    pg.click('[data-a=nav][data-v=me]'); pg.click('[data-a=me-sub][data-v=acct]'); pg.click('[data-a=me-sub][data-v=photos]'); pg.set_input_files('input[type=file][multiple]', PHOTO); pg.wait_for_selector('#crImg'); pg.wait_for_timeout(400); check(pg, tag + ' crop')
    box = pg.locator('#crBox').bounding_box(); pg.mouse.move(box['x'] + 100, box['y'] + 100); pg.mouse.down(); pg.mouse.move(box['x'] + 40, box['y'] + 100, steps=4); pg.mouse.up(); pg.click('[data-a=crop-ok]'); pg.wait_for_timeout(700)
    z = pg.evaluate("async () => { const D = window.BreathTest.D, i = new Image(); i.src = D.photos[0]; await i.decode(); return [D.photos.length, i.width, i.height]; }")
    if z != [1, 560, 560]: fail(f'{tag} the cropped photo is wrong: {z}')
    check(pg, tag + ' my photos'); pg.click('.phero'); check(pg, tag + ' viewer'); pg.click('[data-a=view-x]')
    # a photo on an activity, kept on the phone, comes along into a picture
    pg.evaluate("() => { const T = window.BreathTest; T.D.acts.push({ id: 'ph1', kind: 'walk', km: 1.6, secs: 1200, co2: 0.27, ts: Date.now() - 7200e3, steps: 2100, pts: [] }); T.save(); T.S.screen = 'home'; T.S.meSub = null; T.S.detail = 'ph1'; T.render(); }")
    pg.evaluate("document.querySelector('[data-a=act-photo]').click()"); pg.set_input_files('#onePic', PHOTO); pg.wait_for_function("() => (window.BreathTest.D.acts.find((a) => a.id === 'ph1').photos || []).length === 1", timeout=8000); pg.wait_for_timeout(400); check(pg, tag + ' activity photo')
    pg.locator('[data-a=detail-share]').first.click(); pg.wait_for_function("() => { const s = window.BreathTest.S.share; return s && s.photo && s.tpl === 'photo' && s.img.photo; }", timeout=20000)
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs))); b.close()

def guardians_flow(p, lang):
    errs = []; b, pg = new_page(p, errs); tag = f'[guardians {lang}]'
    onboard(pg, lang); pg.evaluate("window.open = () => null")   # links to WhatsApp/SMS/mail open nothing in the test
    pg.click('[data-a=nav][data-v=together]'); check(pg, tag + ' guardians empty')
    pg.click('[data-a=g-add]'); pg.click('[data-a=gf-save]')
    if pg.locator('#gfName').count() == 0: fail(f'{tag} saving a Guardian without a name should be refused')
    pg.fill('#gfName', 'Mamma'); pg.click('[data-a=gf-rel][data-v=parent]'); pg.click('[data-a=gf-via][data-v=whatsapp]'); pg.fill('#gfPhone', '+39 351 000 0000'); pg.click('[data-a=gf-save]')
    check(pg, tag + ' one guardian'); pg.click('[data-a=g-add][data-k=g]'); pg.fill('#gfName', '<img src=x onerror=alert(1)>'); pg.click('[data-a=gf-via][data-v=email]'); pg.fill('#gfEmail', 'x@example.com'); pg.click('[data-a=gf-save]')
    if pg.locator('img[src=x]').count(): fail(f'{tag} names are not escaped (HTML injection)')
    if pg.evaluate("window.BreathTest.D.guardians.length") != 2: fail(f'{tag} expected 2 Guardians')
    check(pg, tag + ' two guardians')
    pg.click('[data-a=gd-k][data-v=me]'); pg.click('#gsetGo'); check(pg, tag + ' guardian settings'); pg.locator('[data-a=g-edit][data-k=g]').first.click(); pg.fill('#gfName', 'Mamma Rosa'); pg.click('[data-a=gf-save]')
    if pg.evaluate("window.BreathTest.D.guardians[0].name") != 'Mamma Rosa': fail(f'{tag} editing a Guardian failed')
    pg.locator('[data-a=g-send]').first.click(); pg.wait_for_timeout(300)
    if pg.evaluate("window.BreathTest.D.checkins.length") < 1: fail(f'{tag} sending an update was not logged')
    pg.click('[data-a=g-add][data-k=s]'); pg.fill('#gfName', 'Luca'); pg.click('[data-a=gf-save]')
    tog(pg, 'guard'); check(pg, tag + ' somebody I support')
    pts0 = pg.evaluate("window.BreathTest.D.points")
    for i in range(7):
        pg.click('[data-a=s-cheer]'); check(pg, tag + ' cheer picker') if i == 0 else None; pg.click(f'[data-a=cheer-pick][data-v="{1 + i % 4}"]'); pg.wait_for_timeout(150)
    got = pg.evaluate("window.BreathTest.D.points") - pts0
    if got > 10 + 5 + 10: fail(f'{tag} cheer points are not capped (+{got})')   # 5 cheers x 2, plus at most a mission and a badge
    if pg.evaluate("window.BreathTest.D.cheersSent.length") != 7: fail(f'{tag} cheers not logged')
    pg.click('[data-a=gd-k][data-v=me]'); pg.click('#gsetGo'); pg.click('[data-a=ck-on]'); check(pg, tag + ' check-in on'); pg.select_option('select[data-a=ck-day]', '3')
    if pg.evaluate("window.BreathTest.D.settings.checkin.day") != 3: fail(f'{tag} check-in day not saved')
    pg.locator('[data-a=g-rm]').nth(1).click(); pg.click('[data-a=g-rm-no]')
    if pg.evaluate("window.BreathTest.D.guardians.length") != 2: fail(f'{tag} "No" still removed a Guardian')
    pg.locator('[data-a=g-rm]').nth(1).click(); pg.click('[data-a=g-rm-yes]')
    if pg.evaluate("window.BreathTest.D.guardians.length") != 1: fail(f'{tag} removing a Guardian failed')
    pg.click('[data-a=be-guardian]'); n = pg.locator('.ibtn').count(); tog(pg, 'people'); pg.click('[data-a=invite]'); pg.wait_for_timeout(300)
    copied = pg.evaluate('window.__copied')
    if not copied or not all('decelio.com/breath.html?lang=' in c and '#get' in c for c in copied[-2:]): fail(f'{tag} invite texts must contain the download link: {copied[-2:]}')
    tog(pg, 'with'); n0 = n; n = pg.locator('.ibtn').count()
    if n + n0 < 6: fail(f'{tag} expected info buttons on every Together section, found {n + n0}')
    for i in range(n):
        pg.locator('.ibtn').nth(i).click(); pg.wait_for_timeout(120)
        if i == 0: check(pg, tag + ' info sheet')
        body = pg.locator('.ov p').last.inner_text()
        if len(body) < 40 or 'info_' in body: fail(f'{tag} info text {i} missing: {body!r}')
        pg.locator('button[data-a=info-close]').click(); pg.wait_for_timeout(80)
    pg.click('[data-a=ch-join]'); pg.click('[data-a=mon-see]'); check(pg, tag + ' month'); pg.click('.ov [data-a=ch-join]'); pg.click('button[data-a=mon-x]')
    if any(pg.evaluate("Object.values(window.BreathTest.D.chJoined || {})")): fail(f'{tag} leaving the monthly challenge failed')
    check(pg, tag + ' end')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs))); b.close()

# ---------------------------------------------------------------- 4. live circle against a mocked server
UID, SUP, MEM = '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1'
def cloud_flow(p, lang):
    calls, state = [], {'chMade': [], 'chAns': [], 'chs': [{'id': 'ch1', 'type': 'together', 'title': 'Saturday ride', 'kind': 'bike', 'goal_km': None, 'meet_at': SOON,
        'meet_place': 'Piazza Castello', 'starts_at': '2026-12-17T08:00:00Z', 'ends_at': '2026-12-20T09:00:00Z', 'group_name': None, 'creator_name': 'Ana', 'my_status': 'invited', 'joined': 2, 'total_km': 0, 'my_km': 0, 'mine': False}],
        'posts': [], 'posted': [], 'comments': [], 'groups': [], 'chat': [], 'people': [{'user_id': 'p-sara', 'name': 'Sara Rossi', 'handle': 'sara.r', 'relation': 'none'}], 'sent': [], 'answered': [], 'blocked': [],
        'reqs': [{'id': 'r1', 'other': 'p-luca', 'name': 'Luca', 'handle': 'luca.b', 'kind': 'guard_you', 'incoming': True, 'created_at': '2026-12-17T08:00:00Z'}],
        'friends': [{'user_id': 'p-ana', 'name': 'Ana', 'handle': 'ana.k', 'guards_me': True, 'i_guard': False}, {'user_id': 'p-kid', 'name': 'Kid', 'handle': 'kid.x', 'guards_me': False, 'i_guard': True}], 'code': 'ABCD2345',
        'page': {'pub': False, 'bio': None}, 'follow': False, 'mod': [], 'up': [], 'dm': [], 'nudges': 0, 'notifRead': 0, 'circle': [
        {'user_id': SUP, 'name': 'Sara', 'week_km': None, 'last_active': None, 'role': 'supporter'},
        {'user_id': MEM, 'name': 'Marco', 'week_km': 12.5, 'last_active': '2026-12-15T10:00:00Z', 'role': 'member'}]}
    def h(route):
        u, m = route.request.url, route.request.method; path = u.split('.test')[1].split('?')[0]
        body_in = None if '/storage/' in path else route.request.post_data; calls.append((m, path, body_in)); body, status = None, 200
        if '/auth/v1/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': UID}}
        elif path.endswith('/rpc/page_view'):
            u2 = json.loads(body_in)['uid']; me = u2 == UID; body = {'user_id': u2, 'name': 'Alessandra' if me else {'p-ana': 'Ana', 'p-sara': 'Sara Rossi'}.get(u2, 'Kid'), 'handle': 'me.a' if me else 'ana.k', 'public': state['page']['pub'] if me else u2 in ('p-ana', 'p-sara'), 'bio': state['page']['bio'] if me else 'Walks', 'avatar': None,
                'followers': 3, 'following': 2, 'i_follow': state['follow'], 'can_follow': u2 in ('p-ana', 'p-sara'), 'posts': 1, 'km': 2.4, 'co2': 0.4, 'mine': me, 'adult': me, 'moderator': me, 'suspended_until': None}
        elif path.endswith('/rpc/page_save'): a = json.loads(body_in); state['page'] = {'pub': a['pub'], 'bio': a['bio']}; body = None
        elif path.endswith('/rpc/person_follow'): state.setdefault('pf', []).append(json.loads(body_in)); body = 'sent' if json.loads(body_in)['on_'] else 'none'
        elif path.endswith('/rpc/follow_set'): state['follow'] = json.loads(body_in)['on_']; body = None
        elif path.endswith('/rpc/my_follow_list'): body = [{'user_id': 'p-ana', 'name': 'Ana', 'handle': 'ana.k'}]
        elif path.endswith('/rpc/mod_queue'): body = [] if state['mod'] else [{'target': 'comment', 'target_id': 'c9', 'author': 'p-bad', 'name': 'Bad', 'handle': 'bad.b', 'body': 'Buy followers now', 'photo': None, 'reports': 3, 'reasons': ['spam'], 'hidden': True, 'before': 1}]
        elif path.endswith('/rpc/mod_decide'): state['mod'].append(json.loads(body_in)); body = None
        elif '/storage/v1/object/post-media/' in path: state['up'].append(path); body = {}
        elif path.endswith('/rpc/my_circle'): body = state['circle']
        elif path.endswith('/rpc/my_cheers'): body = []
        elif path.endswith('/rpc/circle_week'): body = [{'user_id': UID, 'name': 'Alessandra', 'steps': 9000, 'is_me': True}, {'user_id': MEM, 'name': 'Marco', 'steps': 4000, 'is_me': False}]
        elif path.endswith('/rpc/join_circle'):
            c = json.loads(body_in)['code']
            if c == 'MANYTRY1': status, body = 400, {'message': 'too_many_tries'}
            elif c == 'FULLFULL': status, body = 400, {'message': 'circle_full'}
            elif c == 'GOODCODE': body = 'Nonna'
            else: body = None
        elif path.endswith('/rpc/feed2'):
            body = [{'id': 'po1', 'author': 'p-ana', 'name': 'Ana', 'handle': 'ana.k', 'group_id': None, 'kind': 'bike', 'km': 8.2, 'seconds': 1700, 'co2_kg': 1.39, 'estimated': False, 'commute': True,
                     'route': [[[45.06, 7.66], [45.065, 7.668], [45.07, 7.67]]], 'body': 'Two stops early', 'created_at': '2026-12-17T07:30:00Z', 'cheers': 2, 'cheered': False, 'comments': 0, 'mine': False, 'visibility': 'public', 'reshares': 0, 'can_reshare': True, 'can_react': True, 'photo': None, 'orig': None}] + state['posts']
        elif path.endswith('/rpc/post_new'): a = json.loads(body_in)['p']; state['posted'].append(a); body = 'po2'
        elif path.endswith('/rpc/post_comments2'): body = state['comments']
        elif path.endswith('/rpc/comment_new'): state['comments'].append({'id': 'c%d' % (len(state['comments']) + 1), 'likes': 0, 'liked': False, 'parent': json.loads(body_in).get('parent'), 'author': 'me', 'name': 'Me', 'handle': 'me', 'body': json.loads(body_in)['body'], 'created_at': '2026-12-17T08:00:00Z', 'mine': True, 'can_delete': True}); body = 'c1'
        elif path.endswith('/rpc/my_groups'): body = state['groups']
        elif path.endswith('/rpc/my_group_invites'): body = []
        elif path.endswith('/rpc/group_create'): state['groups'].append({'id': 'g1', 'name': json.loads(body_in)['name'], 'about': None, 'visibility': 'invite', 'role': 'owner', 'members': 1, 'last_message': None}); body = 'g1'
        elif path.endswith('/rpc/group_chat'): body = state['chat']
        elif path.endswith('/rpc/group_send'): state['chat'].append({'id': 'm' + str(len(state['chat'])), 'author': 'me', 'name': 'Me', 'body': json.loads(body_in)['body'], 'created_at': '2026-12-17T08:05:00Z', 'mine': True, 'can_delete': True}); body = 'm'
        elif path.endswith('/rpc/group_members_list'): body = [{'user_id': UID, 'name': 'Me', 'handle': 'me', 'role': 'owner'}]
        elif path.endswith('/rpc/my_challenges'): body = state['chs']
        elif path.endswith('/rpc/challenge_create'): state['chMade'].append(json.loads(body_in)); body = 'ch2'
        elif path.endswith('/rpc/challenge_answer'): state['chAns'].append(json.loads(body_in)); state['chs'][0]['my_status'] = 'joined'; body = None
        elif path.endswith('/rpc/challenge_board'): body = [{'user_id': 'p-ana', 'name': 'Ana', 'status': 'joined', 'km': 12.4}]
        elif path.endswith('/rpc/mention_suggest'): q = json.loads(body_in)['q']; state['mq'] = json.loads(body_in); body = [x for x in [{'user_id': 'p-ana', 'name': 'Ana', 'handle': 'ana.k', 'relation': 'friend', 'sees': True}, {'user_id': 'p-sam', 'name': 'Samira', 'handle': 'samira', 'relation': 'public', 'sees': False}] if q.lower() in x['handle']]
        elif path.endswith('/rpc/set_mention_all'): body = None
        elif path.endswith('/rpc/search_people'): q = json.loads(body_in)['q']; body = [x for x in state['people'] if q.lower() in (x['name'] + x['handle']).lower()]
        elif path.endswith('/rpc/send_request'): state['sent'].append(json.loads(body_in)); body = 'sent'
        elif path.endswith('/rpc/my_requests'): body = state['reqs']
        elif path.endswith('/rpc/my_friends'): body = state['friends']
        elif path.endswith('/rpc/profile_view'):
            uid = json.loads(body_in)['uid']
            body = [] if uid not in ('p-ana', 'p-kid') else [{'user_id': uid, 'name': 'Ana' if uid == 'p-ana' else 'Kid', 'handle': 'ana.k', 'avatar': AV, 'phone': '+39 333 1234567' if uid == 'p-ana' else None, 'friend': True,
                     'guards_me': uid == 'p-ana', 'i_guard': uid == 'p-kid' or bool(state.get('gana')), 'linked': True, 'week_km': 14.2, 'total_km': 321.5, 'total_pts': 4100, 'total_co2': 55.3, 'activities': 88, 'active_days_30': 19, 'since': None}]
        elif path.endswith('/rpc/guard_days'): body = {'ok': True, 'full': False, 'kcal': False, 'steps': None, 'ways': [], 'at': None} if state.get('gana') else {'ok': False}
        elif path.endswith('/rpc/friend_activities'):
            now = _dt.datetime.now(_dt.timezone.utc)
            body = [] if json.loads(body_in)['uid'] != 'p-ana' else [{'id': 'fa1', 'kind': 'walk', 'km': 3.2, 'seconds': 2400, 'co2_kg': 0.55, 'estimated': False, 'started_at': (now - _dt.timedelta(hours=2)).isoformat()},
                     {'id': 'fa2', 'kind': 'bike', 'km': 8.4, 'seconds': 1800, 'co2_kg': 1.4, 'estimated': False, 'started_at': (now - _dt.timedelta(days=2)).isoformat()}]
        elif path.endswith('/rpc/page_posts'): body = [] if json.loads(body_in)['uid'] != 'p-ana' else [{'id': 'po9', 'author': 'p-ana', 'name': 'Ana', 'handle': 'ana.k', 'group_id': None, 'kind': 'walk', 'km': 2.4, 'seconds': 1800, 'co2_kg': 0.4, 'estimated': False, 'commute': True,
                     'route': None, 'body': 'Got off two stops early', 'created_at': '2026-12-16T07:30:00Z', 'cheers': 1, 'cheered': False, 'comments': 0, 'mine': False}]
        elif path.endswith('/rpc/dm_thread') or path.endswith('/rpc/dm_thread2'): body = state['dm']
        elif path.endswith('/rpc/dm_post'):
            a = json.loads(body_in); q = next((m for m in state['dm'] if m['id'] == a.get('reply_to')), None)
            state['dm'].append({'id': 'd' + str(len(state['dm'])), 'mine': True, 'body': a['body'], 'kind': a['kind'], 'media': a['media'], 'secs': a['secs'], 'created_at': (_dt.datetime.now(_dt.timezone.utc) + _dt.timedelta(seconds=len(state['dm']))).strftime('%Y-%m-%dT%H:%M:%SZ'), 'read': False,
                                'reply_to': a.get('reply_to'), 'reply_mine': q and q['mine'], 'reply_kind': q and q.get('kind', 'text'), 'reply_body': q and q['body']}); body = state['dm'][-1]['id']
        elif path.endswith('/rpc/chat_mute'): state['mute'] = json.loads(body_in); body = None
        elif path.endswith('/rpc/msg_info'): body = [{'user_id': 'p-ana', 'name': 'Ana', 'seen_at': _dt.datetime.now(_dt.timezone.utc).isoformat()}]
        elif path.endswith('/rpc/msg_react'): a = json.loads(body_in); state['react'] = a; body = None
        elif path.endswith('/rpc/msg_reactions_of'): a = state.get('react'); body = [{'msg_id': a['msg'], 'emoji': a['emoji'], 'n': 1, 'mine': True}] if a and a.get('emoji') else []
        elif path.endswith('/rpc/group_pinned'): body = []
        elif path.endswith('/rpc/set_read_receipts'): state['rr'] = json.loads(body_in); body = None
        elif path.endswith('/rpc/dm_edit'): a = json.loads(body_in); [m.update(body=a['body'], edited_at='2026-12-17T09:30:00Z') for m in state['dm'] if m['id'] == a['id']]; body = None
        elif path.endswith('/rpc/dm_chats'): body = [{'other': 'p-ana', 'name': 'Ana', 'handle': 'ana.k', 'avatar': None, 'last_body': 'See you at 8', 'last_kind': 'text', 'last_at': '2026-12-17T08:00:00Z', 'last_mine': False, 'last_read': False, 'unread': 2}]
        elif path.endswith('/rpc/group_chats'): body = [{'id': g['id'], 'name': g['name'], 'members': 1, 'role': 'owner', 'last_body': None, 'last_kind': None, 'last_name': None, 'last_at': '2026-12-17T07:00:00Z', 'last_mine': False, 'unread': 0} for g in state['groups']]
        elif path.endswith('/rpc/group_chat2'): body = state['chat']
        elif path.endswith('/rpc/group_post'): state['chat'].append({'id': 'm' + str(len(state['chat'])), 'author': 'me', 'name': 'Me', 'body': json.loads(body_in)['body'], 'kind': 'text', 'media': None, 'created_at': '2026-12-17T08:05:00Z', 'mine': True, 'can_delete': True}); body = state['chat'][-1]['id']
        elif path.endswith('/rpc/group_link'): body = 'ABCD2345'
        elif path.endswith('/rpc/dm_send'): a = json.loads(body_in); state['dm'].append({'id': 'd' + str(len(state['dm'])), 'mine': True, 'body': a['body'], 'created_at': (_dt.datetime.now(_dt.timezone.utc) + _dt.timedelta(seconds=len(state['dm']))).strftime('%Y-%m-%dT%H:%M:%SZ'), 'read': False}); body = 'd'
        elif path.endswith('/rpc/dm_list'): body = [{'other': 'p-ana', 'name': 'Ana', 'handle': 'ana.k', 'avatar': None, 'last_body': 'See you at 8', 'last_at': '2026-12-17T08:00:00Z', 'last_mine': False, 'unread': 2}]
        elif path.endswith('/rpc/nudge'):
            state['nudges'] += 1
            if state['nudges'] > 1: status, body = 400, {'message': 'too_many_tries'}
        elif path.endswith('/rpc/my_notifications'): body = [{'id': 'n1', 'type': 'friend', 'actor': 'p-ana', 'actor_name': 'Ana', 'ref': None, 'read': state['notifRead'] > 0, 'created_at': '2026-12-17T08:30:00Z'}]
        elif path.endswith('/rpc/notifications_read'): state['notifRead'] += 1
        elif path.endswith('/rpc/answer_request'):
            a = json.loads(body_in); state['answered'].append(a)
            if a['accept']: state['friends'].append({'user_id': 'p-luca', 'name': 'Luca', 'handle': 'luca.b', 'guards_me': False, 'i_guard': False})
            state['reqs'] = []; body = 'accepted' if a['accept'] else 'declined'
        elif path.endswith('/rpc/set_handle'):
            h = json.loads(body_in)['h'].lower().strip('@ ')
            if h == 'taken.id': status, body = 400, {'message': 'handle_taken'}
            else: body = h
        elif path.endswith('/rpc/block_user'): state['blocked'].append(json.loads(body_in)['other']); state['friends'] = [f for f in state['friends'] if f['user_id'] != json.loads(body_in)['other']]; body = None
        elif path.endswith('/rpc/accept_support') or path.endswith('/rpc/accept_inviter'): body = 'Coach' if json.loads(body_in)['code'] == 'GOODCODE' else None
        elif path.endswith('/rpc/leave_circle'): state['circle'] = [x for x in state['circle'] if x['user_id'] != json.loads(body_in)['other']]; body = None
        elif path.endswith('/rpc/rotate_invite_code'): state['code'] = 'NEWC0DE9'; body = state['code']
        elif path.endswith('/rest/v1/cheers'): status, body = 400, {'message': 'cheer_limit'}
        elif path.endswith('/rest/v1/profiles'): body = [{'invite_code': state['code']}]
        elif '/rest/v1/offers' in u: body = []
        elif '/rpc/' in u: body = []
        route.fulfill(status=status, content_type='application/json', body=json.dumps(body))
    errs = []; b, pg = new_page(p, errs, h); tag = f'[cloud {lang}]'
    onboard(pg, lang)
    pg.click('[data-a=nav][data-v=together]'); tog(pg, 'feed'); pg.wait_for_timeout(1200)
    # --- feed (the default tab online)
    check(pg, tag + ' feed')
    if 'Two stops early' not in pg.inner_text('body'): fail(f'{tag} feed post not shown')
    pg.click('[data-a=post-cheer][data-v=po1]'); pg.wait_for_timeout(300)
    if not any(c[1].endswith('/rpc/post_cheer') for c in calls): fail(f'{tag} cheering a post did not reach the server')
    pg.click('[data-a=post-open][data-v=po1]'); pg.wait_for_timeout(500); check(pg, tag + ' comments')
    pg.fill('#cmtIn', 'Bravo!'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    if not any(c[1].endswith('/rpc/comment_new') and 'Bravo' in (c[2] or '') for c in calls): fail(f'{tag} comment not sent')
    pg.click('[data-a=cmt-like]'); pg.click('[data-a=cmt-reply]'); pg.fill('#cmtIn', 'And again'); pg.click('[data-a=cmt-send]'); pg.wait_for_timeout(500); check(pg, tag + ' replies')
    if state['comments'][-1].get('parent') != 'c1' or not any(c[1].endswith('/rpc/comment_like') for c in calls): fail(f'{tag} reply or comment like not sent')
    # @mention in a comment: the list, picking a person, the tappable name
    pg.fill('#cmtIn', 'Look '); pg.locator('#cmtIn').press_sequentially('@an'); pg.wait_for_timeout(500)
    if pg.locator('.atbox button').count() != 1 or state.get('mq', {}).get('post') != 'po1': fail(f'{tag} typing @ in a comment suggests nobody')
    else:
        check(pg, tag + ' mention list'); pg.locator('.atbox button').first.click()
        if pg.input_value('#cmtIn') != 'Look @ana.k ': fail(f'{tag} picking a person did not put the ID in the text')
        pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
        if pg.locator('.cb .at').count() < 1: fail(f'{tag} a mention is not a tappable name')
        if pg.evaluate("window.Mention.text('a@b.com https://x.y/@ana <b> @ana.k.')").count('at-open') != 1: fail(f'{tag} e-mail or link taken for a mention')
    pg.click('[data-a=post-close]')
    # 1.0.50: numbers beside the icons, short when they are large, none for zero
    pg.evaluate("() => { const p = BreathTest.S.feedList.find((x) => x.id === 'po1'); window.__p = [p.cheers, p.comments, p.reshares, p.liker]; Object.assign(p, { cheers: 1240, comments: 38, reshares: 5, liker: 'Sara' }); BreathTest.render(); }")
    N = pg.locator('[data-pid=po1] .pn').all_inner_texts()
    if len(N) != 3 or (N[1:] != ['38', '5'] if lang != 'fa' else N[1:] != ['۳۸', '۵']) or len(N[0]) > 8: fail(f'{tag} numbers beside the icons: {N}')
    check(pg, tag + ' numbers of a post'); pg.locator('[data-pid=po1] .pas').scroll_into_view_if_needed(); pg.screenshot(path=f'/tmp/likes-{lang}.png')
    pg.evaluate("() => { Object.assign(BreathTest.S.feedList.find((x) => x.id === 'po1'), { cheers: 2, comments: 0, reshares: 0, liker: null }); BreathTest.render(); }")
    if pg.locator('[data-pid=po1] .pn').count() != 1: fail(f'{tag} a zero is shown')
    pg.click('.pn[data-a=post-likers][data-v=po1]'); pg.wait_for_timeout(300); check(pg, tag + ' likers'); pg.click('button[data-a=likers-x]')
    pg.click('[data-a=post-menu][data-v=po1]'); pg.click('[data-a=post-report][data-v=po1]'); check(pg, tag + ' report reasons'); pg.click('[data-a=rep-go][data-v=spam]'); pg.wait_for_timeout(300)
    if not any(c[1].endswith('/rpc/report_content') for c in calls): fail(f'{tag} report not sent')
    # --- pages: my own page, going public, a public post with a photo, reshare, follow, moderation
    pg.click('[data-a=nav][data-v=me]'); pg.locator('.lrow[data-a=my-page]').click(); pg.wait_for_timeout(600); check(pg, tag + ' my page')
    pg.click('[data-a=page-edit]'); pg.fill('#pgBio', 'On foot in Turin'); pg.click('[data-a=page-pub]'); check(pg, tag + ' edit page')
    if pg.input_value('#pgBio') != 'On foot in Turin': fail(f'{tag} the public switch wiped the text')
    pg.click('[data-a=page-save]'); pg.wait_for_timeout(900)
    if state['page'] != {'pub': True, 'bio': 'On foot in Turin'}: fail(f'{tag} page not saved: {state["page"]}')
    pg.click('[data-a=fl-open][data-v=friends]'); pg.wait_for_timeout(300); check(pg, tag + ' followers'); pg.click('button[data-a=fl-x]')
    # 1.0.49: the row comes by itself, also when my page was never opened since the start
    pg.evaluate("() => { const S = BreathTest.S; S.myPage = null; S.meSub = null; S.screen = 'home'; BreathTest.render(); }"); pg.click('nav [data-a=nav][data-v=me]'); pg.wait_for_timeout(500)
    pg.click('[data-a=me-sub][data-v=manage]')
    if pg.locator('[data-a=me-sub][data-v=mod]').count() != 1: fail(f'{tag} the moderator does not see the reports in Settings')
    pg.click('[data-a=me-sub][data-v=mod]'); pg.wait_for_timeout(400); check(pg, tag + ' moderation'); pg.click('[data-a=mod-ask][data-w=remove]'); check(pg, tag + ' moderation reason'); pg.click('[data-a=mod-yes]'); pg.wait_for_timeout(500)
    if not state['mod'] or state['mod'][0]['action'] != 'remove' or not state['mod'][0]['reason']: fail(f'{tag} moderation decision not sent: {state["mod"]}')
    pg.evaluate("(r) => { const T = window.BreathTest; T.D.acts.push({ id: 'pub1', kind: 'walk', km: 3, secs: 2400, co2: 0.5, ts: Date.now(), steps: 4000, pts: r }); T.S.meSub = null; T.S.posting = null; T.S.screen = 'home'; T.S.detail = 'pub1'; T.render(); }", ROUTE)
    pg.locator('[data-a=detail-share]').first.click(); pg.click('[data-a=sh-to][data-v=page]'); pg.wait_for_timeout(500); pg.fill('#postBody', 'Morning walk'); pg.click('[data-a=post-pick][data-v=public]'); pg.set_input_files('#onePic', PHOTO) if pg.evaluate("(document.querySelector('[data-a=post-photo]').click(), true)") else None
    pg.wait_for_selector('[data-a=post-photo-x]', timeout=8000); check(pg, tag + ' new post'); pg.click('[data-a=post-send]'); pg.wait_for_timeout(1500)
    last = state['posted'][-1] if state['posted'] else {}
    if last.get('visibility') != 'public' or last.get('body') != 'Morning walk' or not str((last.get('photos') or [''])[0]).endswith('.jpg') or not state['up'] or not last.get('route'): fail(f'{tag} public photo post wrong: {str(last)[:200]}')
    pg.click('[data-a=soc-k][data-v=friends]'); pg.wait_for_timeout(300); pg.click('[data-a=post-re][data-v=po1]'); pg.wait_for_timeout(400); check(pg, tag + ' reshare'); x = pg.evaluate("(() => { const e = document.querySelector('.ov .porig'); return e ? [e.clientHeight, e.scrollHeight] : [0, 1]; })()")
    if x[0] < x[1] - 2: fail(f'{tag} the post that is shared again is cut: {x[0]} of {x[1]} px are seen')
    pg.click('[data-a=post-send]'); pg.wait_for_timeout(900)
    if state['posted'][-1].get('reshare_of') != 'po1': fail(f'{tag} reshare not sent')
    pg.evaluate("window.BreathTest.onLink('https://decelio.com/join.html?t=p&h=sara.r&l=en')"); pg.wait_for_timeout(1500)
    if pg.evaluate('window.BreathTest.S.person') != 'p-sara': fail(f'{tag} a page link did not open the page')
    pg.click('[data-a=pg-follow]'); pg.wait_for_timeout(400); check(pg, tag + ' public page')
    if {'uid': 'p-sara', 'on_': True} not in state.get('pf', []): fail(f'{tag} follow not sent')
    pg.evaluate("window.BreathTest.D.acts = window.BreathTest.D.acts.filter((a) => a.id !== 'pub1')"); state['posted'].clear()
    pg.click('[data-a=ppl-close]'); pg.wait_for_timeout(300)
    # --- "+" : a week in one post, then only words
    pg.evaluate("(r) => { const T = window.BreathTest; [1, 2, 3].forEach((i) => T.D.acts.push({ id: 'wk' + i, kind: i === 2 ? 'bike' : 'walk', km: 3, secs: 2400, co2: 0.5, ts: Date.now() - i * 864e5, steps: 4000, pts: r })); T.S.screen = 'together'; T.S.togTab = 'feed'; T.render(); }", ROUTE)
    pg.click('[data-a=new-post] >> nth=0'); check(pg, tag + ' new post: what'); pg.click('[data-a=pk-range][data-v=week]'); pg.click('[data-a=pk-next] >> nth=0'); pg.wait_for_timeout(400); check(pg, tag + ' week post'); pg.click('[data-a=post-pick][data-v=friends]'); pg.click('[data-a=post-send]'); pg.wait_for_timeout(900)
    wk = state['posted'][-1] if state['posted'] else {}
    if (wk.get('extra') or {}).get('n', 0) < 3 or not wk.get('route') or len(wk['route']) < 3: fail(f'{tag} the week was not posted as one sum with its routes: {str(wk)[:160]}')
    pg.click('[data-a=new-post] >> nth=0'); pg.click('[data-a=pk-free]'); pg.fill('#postBody', 'Just words'); pg.click('[data-a=post-send]'); pg.wait_for_timeout(900)
    if state['posted'][-1].get('body') != 'Just words' or state['posted'][-1].get('kind'): fail(f'{tag} words-only post wrong')
    pg.evaluate("window.BreathTest.D.acts = window.BreathTest.D.acts.filter((a) => !/^wk/.test(a.id))"); state['posted'].clear()
    # --- the third photo becomes the main one: first in my gallery and on the server
    pg.evaluate("(a) => { const T = window.BreathTest; T.D.photos = [a, a.replace(/.{8}$/, 'AAAA/9k='), a.replace(/.{8}$/, 'BBBB/9k=')]; T.D.gal = ['', '', '']; T.S.screen = 'me'; T.S.meSub = 'photos'; T.render(); }", AV)
    third = pg.evaluate("window.BreathTest.D.photos[2]"); pg.click('[data-a=ph-main][data-v="2"]'); pg.wait_for_timeout(1500)
    if pg.evaluate("window.BreathTest.D.photos[0]") != third: fail(f'{tag} the main photo is not first')
    gp = [json.loads(c[2])['paths'] for c in calls if c[1].endswith('/rpc/page_photos_set')]
    if not gp or len(gp[-1]) != 3: fail(f'{tag} the gallery was not sent: {gp}')
    pg.evaluate("window.BreathTest.D.photos = []; window.BreathTest.D.gal = []; window.BreathTest.S.meSub = null; window.BreathTest.S.screen = 'together'; window.BreathTest.render()")
    # --- challenges: accept an invitation, see who's in, create a distance goal with a friend
    tog(pg, 'challenges'); pg.wait_for_timeout(600); check(pg, tag + ' challenges')
    if 'Piazza Castello' not in pg.inner_text('body'): fail(f'{tag} challenge invitation not shown')
    pg.click('[data-a=chx-yes][data-v=ch1]'); pg.wait_for_timeout(600)
    if state['chAns'] != [{'id': 'ch1', 'accept': True}]: fail(f'{tag} accepting a challenge failed')
    # accepting a meetup suggests reminders (1 day and 2 hours before); the calendar button is there too
    if pg.locator('[data-a=rem-save]').count() != 1: fail(f'{tag} no reminder suggestion after joining a meetup')
    else:
        check(pg, tag + ' reminders')
        if pg.locator('[data-a=rem-t][aria-pressed=true]').count() != 2: fail(f'{tag} reminder suggestion should preselect 1 day and 2 hours')
        if pg.locator('.ov [data-a=cal-add]').count() != 1: fail(f'{tag} add-to-calendar missing')
        pg.click('[data-a=rem-save]'); pg.wait_for_timeout(300)
        if not pg.evaluate("!!(window.BreathTest.D.chRem || {}).ch1"): fail(f'{tag} reminders not saved')
    pg.click('[data-a=ch-see][data-v=ch1]'); pg.wait_for_timeout(120); check(pg, tag + ' one challenge'); pg.click('[data-a=chx-open][data-v=ch1]'); pg.wait_for_timeout(400); check(pg, tag + ' challenge board'); pg.locator('button[data-a=chb-close]').click(); pg.click('button[data-a=chs-x]')
    pg.click('[data-a=chx-new]'); pg.wait_for_timeout(600); check(pg, tag + ' new challenge (together)')
    pg.click('[data-a=chn-type][data-v=distance]'); pg.fill('#chTitle', '50 km by bike'); pg.select_option('#chKind', 'bike'); pg.fill('#chGoal', '50')
    if pg.locator('.chF').count(): pg.locator('.chF').first.check()
    check(pg, tag + ' new challenge (distance)'); pg.click('[data-a=chn-go]'); pg.wait_for_timeout(800)
    if not state['chMade'] or state['chMade'][-1]['type'] != 'distance' or state['chMade'][-1]['goal_km'] != 50 or state['chMade'][-1]['kind'] != 'bike' or not state['chMade'][-1]['invitees']:
        fail(f'{tag} challenge not created correctly: {state["chMade"]}')
    # --- groups: create, chat, invite a friend
    tog(pg, 'groups'); pg.wait_for_timeout(500); check(pg, tag + ' groups')
    pg.click('[data-a=g-new]'); pg.fill('#gName', 'Turin commuters'); pg.click('[data-a=g-create]'); pg.wait_for_timeout(900)
    if not any(c[1].endswith('/rpc/group_create') for c in calls): fail(f'{tag} group not created')
    pg.wait_for_timeout(500); check(pg, tag + ' group members')
    if 'join.html?c=ABCD2345&t=gr' not in pg.inner_text('body'): fail(f'{tag} the new group shows no invite link')
    if pg.locator('[data-a=g-invite]').count(): pg.locator('[data-a=g-invite]').first.click(); pg.wait_for_timeout(300)
    if not any(c[1].endswith('/rpc/group_invite') for c in calls): fail(f'{tag} invite not sent')
    pg.click('[data-a=g-chat]'); pg.wait_for_timeout(500); check(pg, tag + ' group chat')
    pg.fill('#cvIn', 'Ciao a tutti'); pg.click('[data-a=cv-send]'); pg.wait_for_timeout(700)
    if 'Ciao a tutti' not in pg.inner_text('.tg-body'): fail(f'{tag} chat message not shown after sending')
    pg.click('[data-a=cv-close]'); pg.wait_for_timeout(300)

    # 1.0.19: adding a Guardian on a Breath account means finding a real person — a made-up name is not accepted as a Guardian
    pg.click('[data-a=nav][data-v=together]'); pg.wait_for_timeout(300); tog(pg, 'guard'); pg.wait_for_timeout(300)
    if pg.locator('[data-a=g-add][data-k=g]').count():
        pg.locator('[data-a=g-add][data-k=g]').first.click(); pg.wait_for_timeout(200)
        if pg.locator('#gfName').count(): fail(f'{tag} Guardian form still takes a free name on a Breath account')
        pg.fill('#gfQ', 'zzqq-nobody'); pg.click('[data-a=gf-search]'); pg.wait_for_timeout(400)
        if pg.locator('[data-a=ppl-req-guardme]').count(): fail(f'{tag} a made-up name found someone')
        check(pg, tag + ' guardian search'); pg.click('[data-a=gf-close]'); pg.wait_for_timeout(200)
    pg.click('[data-a=nav][data-v=insights]'); pg.wait_for_timeout(500)
    if pg.locator('text=CO₂').count() < 1: fail(f'{tag} history does not show the CO2 spared')
    # --- posting an activity sends only the privacy-trimmed route
    pg.evaluate("(r) => { const T = window.BreathTest; T.D.acts.push({ id: 'pa1', kind: 'walk', km: 3.1, secs: 2400, co2: .53, ts: Date.now() - 3600e3, steps: 4000, gain: 0, pts: r }); T.save(); T.S.detail = 'pa1'; T.render(true); }", ROUTE)
    # 1.0.17: send the activity as a card to a friend inside Breath
    pg.locator('[data-a=detail-share]').first.click(); pg.click('[data-a=sh-to][data-v=chat]'); pg.wait_for_timeout(700); check(pg, tag + ' share sheet with card')
    if pg.locator('.tg-card').count() < 1: fail(f'{tag} share sheet shows no card preview')
    n0 = len(state['dm']); pg.locator('[data-a=shr-send][data-k=dm]').first.click(); pg.wait_for_timeout(600)
    if len(state['dm']) <= n0 or '\u27e6breath:' not in state['dm'][-1]['body']: fail(f'{tag} activity card not sent to the friend')
    pg.click('button[data-a=shr-close]'); pg.wait_for_timeout(200)
    pg.locator('[data-a=detail-share]').first.click(); pg.click('[data-a=sh-to][data-v=page]'); pg.wait_for_timeout(300); check(pg, tag + ' post sheet'); pg.fill('#postBody', 'Walked to the next tram stop'); pg.click('[data-a=post-send]'); pg.wait_for_timeout(800)
    if not state['posted']: fail(f'{tag} post not sent')
    else:
        P = state['posted'][-1]; first = P['route'][0][0] if P['route'] else None
        import math
        d = (lambda a, b: 6371000 * 2 * math.asin(math.sqrt(math.sin(math.radians(b[0] - a[0]) / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2)))
        if not first or d(ROUTE[0], first) < 190 or d(ROUTE[-1], P['route'][-1][-1]) < 190: fail(f'{tag} posted route is not trimmed: {first}')
        if P['body'] != 'Walked to the next tram stop' or P['group_id'] is not None: fail(f'{tag} post content wrong: {P}')
    tog(pg, 'people'); pg.wait_for_timeout(600)
    prof = [json.loads(c[2])[0] for c in calls if c[1] == '/rest/v1/profiles' and c[2]]
    if not prof or prof[-1].get('shares_circle') is not False: fail(f'{tag} before consent the server must be told shares_circle=false')
    tog(pg, 'gset'); pg.wait_for_timeout(300); pg.click('[data-a=consent]'); pg.wait_for_timeout(800)
    prof = [json.loads(c[2])[0] for c in calls if c[1] == '/rest/v1/profiles' and c[2]]
    if prof[-1].get('shares_circle') is not True: fail(f'{tag} consent was not sent to the server')
    check(pg, tag + ' live circle')
    txt = pg.inner_text('body')
    if 'ABCD2345' not in txt: fail(f'{tag} invite code not shown')
    pg.click(f'[data-a=sees-km]'); pg.wait_for_timeout(800)
    prof = [json.loads(c[2])[0] for c in calls if c[1] == '/rest/v1/profiles' and c[2]]
    if prof[-1].get('share_km') is not False: fail(f'{tag} hiding km was not sent to the server')
    for code, want in [('MANYTRY1', 'tooManyTries'), ('FULLFULL', 'circleFull'), ('ZZZZZZZZ', 'codeNotFound'), ('GOODCODE', 'joined')]:
        pg.fill('#joinCode', code); pg.click('[data-a=join]'); pg.wait_for_timeout(600)
        exp = pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k] || window.I18N.en[k]", want).split('{')[0].strip()
        if exp and exp not in pg.inner_text('body'): fail(f'{tag} join {code}: message "{exp}" not shown')
    tog(pg, 'gme'); pg.wait_for_timeout(500); check(pg, tag + ' guardian page'); pg.click(f'.gchips [data-v="{SUP}"]'); pg.wait_for_timeout(600); pg.click('[data-a=prof-more]'); pg.click('[data-a=live-rm-yes]'); check(pg, tag + ' remove confirm'); pg.click('[data-a=sure-yes]'); pg.wait_for_timeout(600)
    if not any(c[1].endswith('/rpc/leave_circle') and SUP in (c[2] or '') for c in calls): fail(f'{tag} removing a supporter did not call the server')
    if pg.locator(f'.gchips [data-v="{SUP}"]').count(): fail(f'{tag} removed supporter still listed')
    tog(pg, 'gset')
    pg.click('[data-a=new-code]'); pg.wait_for_timeout(600)
    if 'NEWC0DE9' not in pg.inner_text('body'): fail(f'{tag} new code not shown')
    pg.evaluate("(v) => BreathTest.A['cheer-open']({ dataset: { v, n: 'X' } })", MEM); pg.click('[data-a=cheer-send][data-v="1"]'); pg.wait_for_timeout(500)
    lim = pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'cheerLimit')
    if lim not in pg.inner_text('body'): fail(f'{tag} cheer limit message not shown')
    # friends: search, requests both ways, Breath ID, blocking
    tog(pg, 'people')
    pg.wait_for_timeout(600); check(pg, tag + ' friends card')
    if 'ana.k' not in pg.inner_text('body') or 'luca.b' not in pg.inner_text('body'): fail(f'{tag} friends or incoming requests not shown')
    pg.fill('#pplQ', 'sara'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    if 'sara.r' not in pg.inner_text('body'): fail(f'{tag} search result not shown')
    pg.click('[data-a=ppl-open][data-v=p-sara]'); check(pg, tag + ' person sheet'); pg.click('[data-a=pg-guard]'); pg.wait_for_timeout(700)
    if not any(x == {'to_user': 'p-sara', 'kind': 'guard_me'} for x in state['sent']): fail(f'{tag} "ask to be my Guardian" not sent: {state["sent"]}')
    pg.click('[data-a=ppl-close]')
    if {'uid': 'p-sara', 'on_': True} not in state.get('pf', []): fail(f'{tag} "friend and Guardian" did not add a friend: {state.get("pf")}')
    pg.click('[data-a=req-yes][data-v=r1]'); pg.wait_for_timeout(900)
    if state['answered'] != [{'id': 'r1', 'accept': True}]: fail(f'{tag} accepting the request failed: {state["answered"]}')
    if 'luca.b' not in pg.inner_text('body'): fail(f'{tag} accepted friend not listed')
    pg.evaluate('BreathTest.goBack()'); tog(pg, 'chats'); pg.click('[data-a=id-edit]'); pg.fill('#idInput', 'taken.id'); pg.click('[data-a=id-save]'); pg.wait_for_timeout(400)
    if pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'idTaken') not in pg.inner_text('body'): fail(f'{tag} taken Breath ID message missing')
    pg.fill('#idInput', 'Hadi.T'); pg.click('[data-a=id-save]'); pg.wait_for_timeout(400)
    if '@hadi.t' not in pg.inner_text('body'): fail(f'{tag} new Breath ID not shown')
    tog(pg, 'people'); pg.wait_for_timeout(300)
    # profiles, messages, Guardian nudge, notifications bell (1.0.10)
    pg.click('[data-a=ppl-open][data-v=p-ana]'); pg.wait_for_timeout(600); check(pg, tag + ' profile')
    txt = pg.inner_text('body')
    if pg.locator('.ov img.av').count() < 1: fail(f'{tag} profile photo not shown')
    if pg.locator('a[href="tel:+393331234567"]').count() != 1 or pg.locator('a[href="https://wa.me/393331234567"]').count() != 1: fail(f'{tag} call / WhatsApp buttons missing')
    if pg.locator('.pgr [data-a=post-open][data-v=po9]').count() != 1: fail(f'{tag} their posts not shown on the profile')
    pg.click('.pgr [data-a=post-open][data-v=po9]'); pg.wait_for_timeout(400)
    if 'Got off two stops early' not in pg.inner_text('body'): fail(f'{tag} a post did not open from the grid')
    pg.click('[data-a=post-close]'); (pg.click('[data-a=p-open]'), pg.wait_for_timeout(100), pg.locator('[data-a=gl-day], #gLook').count() and fail(f'{tag} a friend who does not guard sees activities'))
    state['gana'] = True; pg.click('[data-a=ppl-close]'); pg.click('[data-a=ppl-open][data-v=p-ana]'); pg.wait_for_timeout(700); (pg.locator('[data-a=gl-day], #gLook').count() and fail(f'{tag} activities are open before the tap')); pg.click('[data-a=p-open]'); pg.wait_for_timeout(200); pg.click('[data-a=gl-all]'); pg.wait_for_timeout(100); check(pg, tag + ' friend activity tab'); txt = pg.inner_text('body')
    if pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'pPts') not in txt or not pg.locator('[data-a=nudge]').count(): fail(f'{tag} stats or nudge missing for a Guardian')
    # 1.0.17: full profile — photo opens large, recent days and activities
    if pg.locator('.gbars [data-a=gl-day]').count() != 14: fail(f'{tag} 14 recent days missing on the profile')
    if pg.locator('.ov .k-bike').count() < 1: fail(f'{tag} friend activities missing')
    pg.click('[data-a=av-zoom]'); pg.wait_for_timeout(200)
    if pg.locator('[data-a=av-zoom-close] img').count() != 1: fail(f'{tag} tapping the photo does not open it')
    pg.locator('[data-a=av-zoom-close]').first.click(); pg.wait_for_timeout(200)
    pg.locator('.gbars [data-a=gl-day]').last.click(); pg.wait_for_timeout(200); check(pg, tag + ' profile day')
    pg.click('.ov [data-a=dm-open]'); pg.wait_for_timeout(500)
    if pg.locator('[data-a=cv-mic]').count() != 1: fail(f'{tag} empty message box should offer the microphone')
    pg.fill('#cvIn', 'Ciao Ana! Walk at 8?'); pg.click('[data-a=cv-send]'); pg.wait_for_timeout(700)
    if not state['dm'] or 'Walk at 8' not in pg.inner_text('.tg-body'): fail(f'{tag} direct message not sent or not shown')
    pg.locator('.tg-b').last.click(button='right'); pg.wait_for_timeout(200); pg.click('[data-a=cv-reply]'); pg.wait_for_timeout(200)
    if pg.locator('.tg-reply').count() != 1: fail(f'{tag} reply bar not shown')
    pg.fill('#cvIn', 'Yes, 8 is fine'); pg.click('[data-a=cv-send]'); pg.wait_for_timeout(700)
    if state['dm'][-1].get('reply_to') != [m['id'] for m in state['dm'][:-1] if 'Walk at 8' in (m['body'] or '')][-1] or pg.locator('.tg-q').count() < 1: fail(f'{tag} reply not sent with its quote')
    check(pg, tag + ' messages')
    # 1.0.42 (his wish of 2026-12-27): holding opens reactions and options
    pg.locator('.tg-b').first.click(); pg.wait_for_timeout(400)
    if pg.locator('.tg-menu').count(): fail(f'{tag} one tap opened the message menu')
    pg.locator('.tg-b').first.click(button='right'); pg.wait_for_timeout(200)
    if not pg.locator('.tg-menu [data-a=cv-reply]').count(): fail(f'{tag} holding did not open the message menu')
    else: pg.wait_for_timeout(300); pg.click('button[data-a=cv-unmenu]')
    if pg.locator('button[data-a=cv-info-x]').count(): pg.click('button[data-a=cv-info-x]'); pg.wait_for_timeout(150)
    # 1.0.18: tap my own message → message info; reactions from the menu; search in the chat
    pg.locator('.tg-row.me .tg-b .tg-m').last.click(button='right'); pg.wait_for_timeout(400); pg.click('.tg-menu [data-a=cv-minfo]'); pg.wait_for_timeout(500)
    if pg.locator('button[data-a=cv-info-x]').count() < 1: fail(f'{tag} tapping my message did not open message info')
    else:
        if 'Ana' not in pg.inner_text('.tg-menu'): fail(f'{tag} message info does not say who has seen it')
        check(pg, tag + ' message info'); pg.click('button[data-a=cv-info-x]'); pg.wait_for_timeout(150)
    pg.locator('.tg-row .tg-b').last.click(button='right'); pg.wait_for_timeout(200)
    if pg.locator('.tg-emo button').count() != 6: fail(f'{tag} reaction row missing in the menu')
    else:
        pg.locator('.tg-emo button').nth(2).click(); pg.wait_for_timeout(500)
        if not state.get('react') or pg.locator('.tg-rx button').count() < 1: fail(f'{tag} reaction not sent or not shown')
    pg.click('[data-a=cv-search]'); pg.fill('#cvQ', 'Walk at'); pg.wait_for_timeout(500)
    if pg.locator('.tg-found [data-a=cv-jump]').count() < 1: fail(f'{tag} chat search finds nothing')
    else: check(pg, tag + ' chat search'); pg.locator('.tg-found [data-a=cv-jump]').first.click(); pg.wait_for_timeout(300)
    if pg.locator('[data-a=cv-search-x]').count(): pg.click('[data-a=cv-search-x]')
    # mute this chat for 8 hours
    pg.click('[data-a=cv-mute]'); pg.wait_for_timeout(150); pg.click('[data-a=cv-mute-set][data-v="8"]'); pg.wait_for_timeout(300)
    if (state.get('mute') or {}).get('hours') != 8 or not str((state.get('mute') or {}).get('chat', '')).startswith('dm:'): fail(f"{tag} muting the chat failed: {state.get('mute')}")
    if pg.locator('[data-a=cv-mute][aria-pressed=true]').count() != 1: fail(f'{tag} muted chat does not show it')
    # edit my last message (Telegram-style): text goes back into the box, Send saves it, "edited" shows
    pg.locator('.tg-row.me .tg-b').last.click(button='right'); pg.wait_for_timeout(200)
    if pg.locator('[data-a=cv-edit]').count() != 1: fail(f'{tag} no Edit in the menu of my own message'); pg.click('button[data-a=cv-unmenu]')
    else:
        pg.click('[data-a=cv-edit]'); pg.wait_for_timeout(200)
        if pg.input_value('#cvIn') != 'Yes, 8 is fine': fail(f'{tag} edit did not put the text back in the box')
        pg.fill('#cvIn', 'Yes, 8:15 is fine'); pg.click('[data-a=cv-send]'); pg.wait_for_timeout(500)
        if state['dm'][-1]['body'] != 'Yes, 8:15 is fine': fail(f'{tag} edit not saved')
        if pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'edited') not in pg.inner_text('.tg-body'): fail(f'{tag} edited mark missing')
    pg.click('#cvStk'); check(pg, tag + ' stickers'); pg.click('[data-a=cv-stk][data-v=bravo]'); pg.wait_for_timeout(600)
    if state['dm'][-1].get('kind') != 'sticker' or state['dm'][-1]['body'] != 'bravo' or pg.locator('.stkb').count() < 1: fail(f'{tag} sticker not sent')
    pg.locator('.tg-row .tg-b').first.dblclick(); pg.wait_for_timeout(400)
    if not any(c[1].endswith('/rpc/msg_react') for c in calls): fail(f'{tag} double tap did not send a heart')
    pg.click('[data-a=cv-att]'); check(pg, tag + ' attach'); pg.click('button[data-a=cv-att-x]')
    pg.fill('#cvIn', 'half-typed'); pg.evaluate('window.BreathTest.render(true)')
    if pg.input_value('#cvIn') != 'half-typed': fail(f'{tag} a background refresh wiped the text being typed')
    pg.click('[data-a=cv-close]'); pg.wait_for_timeout(300)
    tog(pg, 'chats'); pg.wait_for_timeout(500)
    one = pg.inner_text('body'); tog(pg, 'gchats'); two = pg.inner_text('.scr')
    if 'See you at 8' not in one or 'Turin commuters' not in two or 'See you at 8' in two: fail(f'{tag} chats list does not show the conversation and the group')
    else: check(pg, tag + ' chats list')
    tog(pg, 'people'); pg.wait_for_timeout(300)
    pg.click('[data-a=ppl-open][data-v=p-kid]'); pg.wait_for_timeout(600); pg.click('[data-a=p-open]'); pg.wait_for_timeout(100); pg.click('[data-a=gl-all]'); pg.wait_for_timeout(100); check(pg, tag + ' guardian tools')
    if pg.locator('a[href^="tel:"]').count(): fail(f'{tag} call button shown without a shared number')
    pg.click('[data-a=nudge]'); pg.wait_for_timeout(400)
    if state['nudges'] != 1 or pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'nudgeSent') not in pg.inner_text('body'): fail(f'{tag} nudge not sent')
    pg.evaluate("window.BreathTest.S.nudged = null; window.BreathTest.render(true)"); pg.click('[data-a=nudge]'); pg.wait_for_timeout(400)
    if pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'nudgeWait') not in pg.inner_text('body'): fail(f'{tag} nudge limit message missing')
    pg.click('[data-a=chx-with]'); pg.wait_for_timeout(500)
    if pg.evaluate("JSON.stringify(window.BreathTest.S.chNew && window.BreathTest.S.chNew.inv)") != '["p-kid"]': fail(f'{tag} "walk together" did not prefill the invite')
    pg.click('[data-a=chn-close]')
    pg.evaluate("window.BreathTest.refreshNow()"); pg.wait_for_timeout(900)
    if pg.locator('[data-a=bell] .badge').count() != 1: fail(f'{tag} unread badge missing on the bell')
    pg.locator('[data-a=bell]').first.click(); pg.wait_for_timeout(500); check(pg, tag + ' notifications')
    if state['notifRead'] != 1: fail(f'{tag} opening the bell did not mark notifications read')
    pg.click('[data-a=notif-go][data-v="0"]'); pg.wait_for_timeout(600)
    if pg.evaluate('window.BreathTest.S.person') != 'p-ana': fail(f'{tag} tapping a friend request notification did not open the profile')
    pg.click('.ov [data-a=ppl-close] >> nth=-1') if False else pg.evaluate("window.BreathTest.S.person = null; window.BreathTest.render(true)")
    pg.click('[data-a=ppl-open][data-v=p-ana]'); pg.wait_for_timeout(300); pg.click('[data-a=prof-more]'); pg.click('[data-a=ppl-block-ask]'); check(pg, tag + ' block confirm'); pg.click('[data-a=ppl-block]'); pg.wait_for_timeout(700)
    if state['blocked'] != ['p-ana'] or pg.locator('[data-a=ppl-open][data-v=p-ana]').count(): fail(f'{tag} blocking failed')
    # links: my code link, "offer support" link, and opening links from others
    tog(pg, 'gset'); pg.wait_for_timeout(200); pg.click('[data-a=share-code]'); pg.wait_for_timeout(200); pg.click('[data-a=be-guardian]'); pg.wait_for_timeout(800)
    copied = pg.evaluate('window.__copied')
    if not any('join.html?c=NEWC0DE9&t=s' in c for c in copied): fail(f'{tag} code link missing in shared text: {copied}')
    if not any('join.html?c=NEWC0DE9&t=g' in c for c in copied): fail(f'{tag} offer-support link missing in shared text: {copied}')
    pg.evaluate("window.BreathTest.onLink('breath://join?c=goodcode&t=g'); window.BreathTest.render(true)"); check(pg, tag + ' join ask (guardian)')
    pg.click('[data-a=join-yes]'); pg.wait_for_timeout(900)
    if not any(c[1].endswith('/rpc/accept_inviter') and 'GOODCODE' in (c[2] or '') for c in calls): fail(f'{tag} accepting a Guardian link did not call accept_inviter')
    pg.evaluate("window.BreathTest.onLink('https://decelio.com/join.html?c=ZZZZ1111&t=s'); window.BreathTest.render(true)"); pg.click('[data-a=join-yes]'); pg.wait_for_timeout(700)
    bad = pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", 'linkInvalid')
    if bad not in pg.inner_text('body'): fail(f'{tag} invalid link message not shown')
    pg.click('[data-a=join-no]')
    check(pg, tag + ' end')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'status of 400' not in e); b.close()   # 400s are the mocked refusals

# ---------------------------------------------------------------- pull to refresh (1.0.10)
def pull_check(p):
    b = p.chromium.launch(); pg = b.new_page(has_touch=True, viewport={'width': 400, 'height': 800}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(ROOT.as_uri()); pg.wait_for_timeout(800)
    r = pg.evaluate("""async () => {
      const el = document.querySelector('.scr'), mk = (y) => new Touch({ identifier: 1, target: el, clientX: 200, clientY: y }), ind = () => document.querySelector('.ptr');
      el.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(100)], bubbles: true }));
      for (let y = 110; y <= 240; y += 20) el.dispatchEvent(new TouchEvent('touchmove', { touches: [mk(y)], bubbles: true }));
      const shown = ind().style.opacity; el.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true })); const spin = ind().classList.contains('spin');
      await new Promise((r) => setTimeout(r, 800)); const short = () => { el.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(100)], bubbles: true }));
        el.dispatchEvent(new TouchEvent('touchmove', { touches: [mk(130)], bubbles: true })); el.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true })); return ind().classList.contains('spin'); };
      return [shown, spin, ind().style.opacity, short()]; }""")
    if r != ['1', True, '0', False]: fail(f'pull to refresh: {r}')
    PROBLEMS.extend('pull: ' + e for e in errs); b.close()

# ---------------------------------------------------------------- 7. whoever invited me becomes my first Guardian (1.0.14)
def inviter_check(p):
    got = []
    def h(route):
        u = route.request.url; path = u.split('.test')[1].split('?')[0]
        if '/auth/v1/' in u: route.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': UID}})); return
        if path.endswith('/rpc/accept_inviter'): got.append(json.loads(route.request.post_data)['code']); route.fulfill(status=200, content_type='application/json', body='"Sara"'); return
        if path.endswith('/rest/v1/profiles'): route.fulfill(status=201, content_type='application/json', body=json.dumps([{'invite_code': 'ABCD2345', 'handle': 'ana.k'}])); return
        route.fulfill(status=200, content_type='application/json', body='[]')
    errs = []; b, pg = new_page(p, errs, h); tag = '[inviter]'
    pg.click('[data-a=ob-next]'); pg.click('[data-a=lang][data-v=fa]'); pg.click('[data-a=ob-next]'); pg.fill('#obName', 'Ana')
    for s_ in range(4):
        if s_ == 0: pg.click('[data-a=ob-set][data-v="25-34"]')
        if pg.locator('#obInv').count(): check(pg, tag + ' step'); pg.fill('#obInv', '@sara.k')
        pg.click('[data-a=ob-next]'); pg.wait_for_timeout(60)
    pg.wait_for_timeout(1500)
    if got != ['@sara.k']: fail(f'{tag} the inviter was not linked: {got}')
    if pg.evaluate("window.BreathTest.D.profile.inviterDone") is not True: fail(f'{tag} inviter not marked done')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs))); b.close()

# ---------------------------------------------------------------- 8. Tiny Tree assistant (1.0.15)
def tree_check(p):
    asked = []
    def h(route):
        u = route.request.url; path = u.split('.test')[1].split('?')[0]
        if '/auth/v1/' in u: route.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': UID}})); return
        if path.endswith('/functions/v1/assistant'): asked.append(json.loads(route.request.post_data)); route.fulfill(status=404, content_type='application/json', body='{"code":"NOT_FOUND","message":"Requested function was not found"}'); return
        route.fulfill(status=200, content_type='application/json', body='[]')
    for lang in ['en', 'fa', 'de']:
        errs = []; b, pg = new_page(p, errs, h); tag = f'[tree {lang}]'
        onboard(pg, lang); pg.wait_for_timeout(300)
        if pg.locator('.hr [data-a=tt-open]').count() != 1: fail(f'{tag} Tiny Tree not on the home screen'); b.close(); continue
        pg.click('.hr [data-a=tt-open]'); pg.wait_for_timeout(300); check(pg, tag + ' sheet')
        T = lambda k: pg.evaluate("(k) => window.I18N[window.BreathTest.D.lang][k]", k)
        pg.locator('[data-a=tt-q]').first.click(); pg.wait_for_timeout(700)
        last = pg.locator('.tt-msg.tree').last.inner_text()
        if not any(ch.isdigit() for ch in last) and not any(ch in '۰۱۲۳۴۵۶۷۸۹' for ch in last): fail(f'{tag} steps question got no number: {last}')
        pg.fill('#ttIn', T('tq_guardian')); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
        if len(pg.locator('.tt-msg.tree').last.inner_text()) < 40: fail(f'{tag} no built-in answer about Guardians')
        pg.fill('#ttIn', 'Who painted Guernica?'); pg.keyboard.press('Enter'); pg.wait_for_timeout(900)
        if asked: fail(f'{tag} the AI is switched off, yet a question left the phone')
        if T('ttNoAnswer')[:20] not in pg.locator('.tt-msg.tree').last.inner_text(): fail(f'{tag} no friendly note when the AI is not switched on')
        pg.click('button[data-a=tt-close]')
        # first steps card on Home, and the guide marks one of them done
        if pg.locator('[data-a=st-hide]').count() != 1: fail(f'{tag} no "first steps" card for a new person')
        pg.click('[data-a=nav][data-v=me]'); pg.click('[data-a=me-sub][data-v=help]'); pg.click('[data-a=me-sub][data-v=guide]'); pg.wait_for_timeout(300); check(pg, tag + ' guide')
        if pg.locator('.scr [data-a=g-tog]').count() < 12: fail(f'{tag} the guide is incomplete')
        if not pg.evaluate("window.BreathTest.D.guideSeen"): fail(f'{tag} reading the guide was not noted')
        pg.click('[data-a=me-back]')
        pg.click('[data-a=nav][data-v=together]'); pg.wait_for_timeout(300)
        if pg.locator('.tt-row').count() != 1 or pg.locator('.tt-fab').count(): fail(f'{tag} Tiny Tree is not at the end of the Guardian page')
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'status of 404' not in e); b.close()

# ---------------------------------------------------------------- 6. server still on an older schema.sql (1.0.11)
def old_server_check(p):
    saved = []
    def h(route):
        u = route.request.url; path = u.split('.test')[1].split('?')[0]
        if '/auth/v1/' in u: route.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': UID}})); return
        if path.endswith('/rpc/breath_schema'): route.fulfill(status=404, content_type='application/json', body='{"code":"PGRST202","message":"Could not find the function public.breath_schema"}'); return
        if path.endswith('/rest/v1/profiles'):
            if route.request.method == 'GET': route.fulfill(status=200, content_type='application/json', body='[]'); return
            row = json.loads(route.request.post_data)[0]; saved.append(row)
            if 'lang' in row: route.fulfill(status=400, content_type='application/json', body='{"code":"PGRST204","message":"Could not find the \'lang\' column of \'profiles\' in the schema cache"}'); return
            route.fulfill(status=201, content_type='application/json', body=json.dumps([{'invite_code': 'ABCD2345', 'handle': 'ana.k'}])); return
        route.fulfill(status=200, content_type='application/json', body='[]')
    errs = []; b, pg = new_page(p, errs, h); tag = '[old server]'
    onboard(pg, 'fa'); pg.wait_for_timeout(1200)
    if not any('lang' not in r for r in saved): fail(f'{tag} the profile was not saved again without the new columns')
    if pg.evaluate("window.BreathTest.D.cloud.handle") != 'ana.k': fail(f'{tag} the Breath ID was lost')
    pg.click('[data-a=nav][data-v=together]'); tog(pg, 'people'); pg.wait_for_timeout(400)
    if 'سرور نفس باید به‌روز بشه' not in pg.inner_text('body'): fail(f'{tag} no "server needs an update" card')
    else: check(pg, tag + ' card')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'status of 4' not in e and 'ERR_FAILED' not in e); b.close()

# ---------------------------------------------------------------- 5. sign-in renewal (1.0.10)
def session_checks(p):
    hits, mode = [], {'refresh': 'ok'}
    def h(route):
        u = route.request.url; path = u.split('.test')[1].split('?')[0]; hits.append(path + ('?' + u.split('?')[1] if '?' in u else ''))
        if path.endswith('/auth/v1/token'):
            if mode['refresh'] == 'down': route.abort(); return
            if mode['refresh'] == 'refused': route.fulfill(status=400, content_type='application/json', body='{"error_description":"Invalid Refresh Token"}'); return
        if '/auth/v1/' in u: route.fulfill(status=200, content_type='application/json', body=json.dumps({'access_token': 't2', 'refresh_token': 'r2', 'expires_in': 3600, 'user': {'id': UID}})); return
        route.fulfill(status=200, content_type='application/json', body='[]')
    errs = []; b, pg = new_page(p, errs, h); tag = '[session]'
    onboard(pg, 'en'); pg.wait_for_timeout(800)
    pg.evaluate("() => { window.BreathTest.D.cloud.exp = 0; }")
    n = sum(1 for x in hits if 'grant_type=refresh_token' in x)
    pg.evaluate("() => Promise.all([Cloud.friends(), Cloud.requests(), Cloud.myGroups(), Cloud.feed(null)])")
    if sum(1 for x in hits if 'grant_type=refresh_token' in x) - n != 1: fail(f'{tag} parallel calls renewed the sign-in more than once')
    uid = pg.evaluate("window.BreathTest.D.cloud.uid"); signups = sum(1 for x in hits if x.endswith('/auth/v1/signup'))
    mode['refresh'] = 'down'; pg.evaluate("() => { window.BreathTest.D.cloud.exp = 0; }")
    pg.evaluate("() => Cloud.friends().catch(() => null)")
    if pg.evaluate("window.BreathTest.D.cloud.uid") != uid or sum(1 for x in hits if x.endswith('/auth/v1/signup')) != signups: fail(f'{tag} a network error created a new account')
    if not pg.evaluate("!!window.BreathTest.D.cloud.refresh"): fail(f'{tag} a network error threw away the sign-in')
    mode['refresh'] = 'refused'; pg.evaluate("() => { window.BreathTest.D.cloud.exp = 0; }")
    pg.evaluate("() => Cloud.friends().catch(() => null)")
    if sum(1 for x in hits if x.endswith('/auth/v1/signup')) != signups: fail(f'{tag} a refused sign-in silently created a new account')
    if pg.evaluate("window.BreathTest.D.cloud.token") != '': fail(f'{tag} a refused sign-in kept the dead token (the signed-out card would never show)')
    pg.click('[data-a=nav][data-v=together]'); tog(pg, 'people'); pg.wait_for_timeout(300)
    if pg.locator('[data-a=cloud-new-q]').count() != 1: fail(f'{tag} signed-out card not shown')
    else: check(pg, tag + ' signed-out card')
    # starting over makes exactly one new account; a later refused renewal must not make another one silently
    mode['refresh'] = 'ok'; pg.click('[data-a=cloud-new-q]'); pg.click('[data-a=cloud-new]'); pg.wait_for_timeout(600)
    s1 = sum(1 for x in hits if x.endswith('/auth/v1/signup'))
    if s1 != signups + 1: fail(f'{tag} start over made {s1 - signups} new accounts')
    mode['refresh'] = 'refused'; pg.evaluate("() => { window.BreathTest.D.cloud.exp = 0; }"); pg.evaluate("() => Cloud.friends().catch(() => null)")
    if sum(1 for x in hits if x.endswith('/auth/v1/signup')) != s1: fail(f'{tag} after start over, a refused sign-in silently created another account')
    PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'status of 400' not in e and 'ERR_FAILED' not in e); b.close()

with sync_playwright() as p:
    session_checks(p); old_server_check(p); inviter_check(p); tree_check(p); pull_check(p)
    unit_checks(p); back_checks(p)
    for lang in ['en', 'fa', 'de']: share_flow(p, lang)
    share_flow(p, 'fa', '13-17')
    for lang in ['en', 'fa', 'de']: photos_flow(p, lang)
    for lang in ['en', 'fa', 'de']: guardians_flow(p, lang)
    for lang in ['en', 'fa', 'de']: cloud_flow(p, lang)
for x in PROBLEMS: print(x)
print(f'{len(PROBLEMS)} problem(s)' if PROBLEMS else 'social e2e checks passed')
sys.exit(1 if PROBLEMS else 0)
