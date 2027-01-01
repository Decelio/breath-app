# The three short films of the home page: a way with one stop less, a day that fills the ring, a promise to a Guardian. Everything in them is invented (people, city, timetable). No sound.
# Run: python3 tests/tools/site_films.py <folder> [lang ...]   writes way-<lang>.mp4, day-<lang>.mp4, word-<lang>.mp4 and a .webp picture of each for before it plays. Needs ffmpeg.
import base64, pathlib, re, subprocess, sys, tempfile
HERE = pathlib.Path(__file__).resolve().parents[1]; TO = pathlib.Path(sys.argv[1]).resolve(); LANGS = sys.argv[2:] or ['en', 'fa', 'it', 'de', 'nl']; __file__ = str(HERE / 'x.py'); sys.argv = sys.argv[:1]
exec((HERE / 'e2e_guard.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
src = (HERE / 'e2e_film.py').read_text(encoding='utf8'); sys.path.insert(0, str(HERE)); from tiles import tile
exec(src[src.index('def tiles(route):'):].split('\ndef ')[0].split('\nwith ')[0])
import tiles as TL, math, json
# the day of the films: a Thursday in May, in the afternoon
SHIFT = """{ const Real = Date, off = new Real(2027, 4, 20, 16, 20).getTime() - Real.now(); window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }; }"""
WHEN = {'shift': True}; np = (HERE / 'e2e_social.py').read_text(encoding='utf8'); np = np[np.index('def new_page('):]; np = np[:np.index('\ndef ', 5)]; exec(np.replace('pg = ctx.new_page()', "pg = ctx.new_page(); WHEN['shift'] and pg.add_init_script(SHIFT)"))
# an invented town seen from above, for the planner: streets at a slant, a river with a park beside it
def town(z, x, y):
    k = 2 ** (14 - z); X, Y = x * k, y * k; f = lambda a, b: (round((a - X) * 4096 / k), round((b - Y) * 4096 / k)); A, B = int(X) - 2, int(X + k) + 3; C, D = int(Y) - 2, int(Y + k) + 3; road = []; n = .25 if z >= 13 else .5
    sl = lambda a, b: (a + b * .28, b - a * .28)
    i = math.floor((min(A, C) - 8900 * 0) / n) * n
    def line(u, v, c): road.append((2, [f(*u), f(*v)], {'class': c}))
    ca, cb = (X + k / 2 - .28 * (Y + k / 2)) / (1 + .0784), (Y + k / 2 + .28 * (X + k / 2)) / (1 + .0784); a0, b0 = math.floor(ca / n) * n, math.floor(cb / n) * n; m = int(k * 1.2 / n) + 4
    for j in range(-m, m + 1):
        a, b = a0 + j * n, b0 + j * n; w = lambda q: 'primary' if round(q / .5) % 4 == 0 and abs(q / .5 - round(q / .5)) < .01 else 'secondary' if abs(q / .5 - round(q / .5)) < .01 else 'minor'
        line(sl(a, cb - k * 1.5 - 1), sl(a, cb + k * 1.5 + 1), w(a)); line(sl(ca - k * 1.5 - 1, b), sl(ca + k * 1.5 + 1, b), w(b))
    rx = lambda t: 8541.45 + .5 * math.sin(t * .9) + .22 * math.sin(t * 2.3); T = [C + (D - C) * i / 40 for i in range(41)]
    river = [f(rx(t) - .16, t) for t in T] + [f(rx(t) + .16, t) for t in reversed(T)]; park = [f(rx(t) - .55 - .12 * math.sin(t * 5), t) for t in T if True] + [f(rx(t) - .1, t) for t in reversed(T)]
    L = TL._layer; return L('park', [(3, park, {'class': 'park'})]) + L('landcover', [(3, park, {'class': 'grass'})]) + L('water', [(3, river, {'class': 'river'})]) + L('transportation', road) + (tile(z, x, y)[len(b''):] and b'')
def towntiles(route):
    u = route.request.url; H = {'access-control-allow-origin': '*'}
    if u.endswith('/planet'): return route.fulfill(status=200, content_type='application/json', headers=H, body=json.dumps({'tilejson': '3.0.0', 'tiles': ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'], 'minzoom': 0, 'maxzoom': 14}))
    route.fulfill(status=200, content_type='application/x-protobuf', headers=H, body=town(*map(int, re.findall(r'/t/(\d+)/(\d+)/(\d+)', u)[0])) if '/t/' in u else b'')
def poly(P):
    o, a, b = '', 0, 0
    for la, lo in P:
        for v in (round(la * 1e6) - a, round(lo * 1e6) - b):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32: o += chr((32 | v & 31) + 63); v >>= 5
            o += chr(v + 63)
        a, b = round(la * 1e6), round(lo * 1e6)
    return o
def curve(body):   # the tram does not run through the houses in one straight line
    try: R = json.loads(body); L = [g for i in R['itineraries'] for g in i['legs']]
    except Exception: return body
    for i in R['itineraries']:
        ride = i['legs'][1]; a, z = ride['from']['lat'], ride['to']['lat']; b = lambda la: .0052 * math.sin(math.pi * max(0, min(1, (la - a) / (z - a or 1))) * 1.6) ** 3; halts = [ride['from'], ride['to'], *ride['intermediateStops']]
        x0, x1 = ride['from']['lon'], ride['to']['lon']; P = [(a + (z - a) * k / 48, x0 + (x1 - x0) * k / 48) for k in range(49)]; ride['legGeometry']['points'] = poly([(q, w + b(q)) for q, w in P])
        for h in halts: h['lon'] += b(h['lat'])
    return json.dumps(R)
NAME = {'en': ('Sara', 'Mina', 'Leo'), 'fa': ('سارا', 'مینا', 'امیر'), 'it': ('Sara', 'Mina', 'Leo'), 'de': ('Sara', 'Mina', 'Leo'), 'nl': ('Sara', 'Mina', 'Leo')}
def plancloud(route):   # the servers of e2e_plan, with names that look like a timetable
    u = route.request.url; keep = route.fulfill
    class R:
        request = route.request
        def fulfill(self, **k):
            k['body'] = k['body'].replace('Fermata 12 - VALENTINO', 'Valentino').replace('<b>Spezia</b>', 'Spezia').replace('<img src=x onerror=window.bad=1>', 'Torino Esposizioni').replace('PIAZZA SABOTINO', 'Lingotto').replace('16 CD', '16'); k['body'] = curve(k['body']); keep(**k)
        def abort(self): route.abort()
    cloud(R())
class Film:
    def __init__(s, pg): s.pg, s.dir, s.L = pg, pathlib.Path(tempfile.mkdtemp()), []; s.c = pg.context.new_cdp_session(pg); s.c.on('Page.screencastFrame', s.take)
    def take(s, e): f = s.dir / f'{len(s.L):04d}.jpg'; f.write_bytes(base64.b64decode(e['data'])); s.L.append((f, e['metadata']['timestamp'])); s.c.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})
    def go(s): s.c.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 720, 'maxHeight': 1480, 'everyNthFrame': 1})
    def end(s, name, still):
        s.pg.evaluate("document.body.style.opacity = .999"); s.pg.wait_for_timeout(200); s.c.send('Page.stopScreencast'); L = s.L; t = s.dir / 'l.txt'; end = L[-1][1]
        t.write_text(''.join(f"file '{f}'\nduration {max(.001, (L[i + 1][1] if i + 1 < len(L) else end + .3) - a):.4f}\n" for i, (f, a) in enumerate(L)) + f"file '{L[-1][0]}'\n"); out = TO / f'{name}.mp4'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(t), '-vf', 'fps=25,scale=540:-2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '27', '-movflags', '+faststart', '-an', str(out)], check=True)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(still), '-i', str(out), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', str(TO / f'{name}.webp')], check=True); print(name, len(L), 'frames', round(end - L[0][1], 1), 's', out.stat().st_size // 1024, 'KB')
TIDY = "() => { const w = document.createTreeWalker(document.getElementById('app'), 4); let n; while ((n = w.nextNode())) if (/ · ?$/.test(n.data)) n.data = n.data.replace(/ · ?$/, ''); }"   # the word 'demo' behind the dot is gone, so the dot goes too
WHO = 'Sara'; pr0 = prom
def prom(i, mine, other, name, *a, **k): return pr0(i, mine, other, WHO if name == 'Sara' else name, *a, **k)
TAP = """() => { const st = document.createElement('style'); st.textContent = '.toast,.tt,#tt,.greet,[class*=ttb],#bkCard,#upCard{display:none!important} #fing{position:fixed;z-index:99999;width:44px;height:44px;margin:-22px;border-radius:50%;background:rgba(20,40,30,.28);border:3px solid #fff;box-shadow:0 2px 12px rgba(0,0,0,.35);pointer-events:none;transition:left .55s cubic-bezier(.3,.1,.2,1),top .55s cubic-bezier(.3,.1,.2,1),transform .15s,opacity .3s;left:50%;top:110%}'; document.head.appendChild(st); const f = document.createElement('div'); f.id = 'fing'; document.documentElement.appendChild(f); }"""
def tap(pg, sel, n=0, after=900):
    e = pg.locator(sel).nth(n); e.scroll_into_view_if_needed(); q = e.bounding_box(); x, y = q['x'] + q['width'] / 2, q['y'] + min(q['height'] / 2, 40)
    pg.evaluate("([x, y]) => { const f = document.getElementById('fing'); f.style.opacity = 1; f.style.left = x + 'px'; f.style.top = y + 'px'; }", [x, y]); pg.wait_for_timeout(620); pg.evaluate("document.getElementById('fing').style.transform = 'scale(.72)'"); pg.wait_for_timeout(130); pg.mouse.click(x, y); pg.evaluate("document.getElementById('fing').style.transform = ''"); pg.wait_for_timeout(after)
def glide(pg, by, ms=1300, sel='#app .scr, .ov .card, .ov'):
    pg.evaluate("""([by, ms]) => { document.getElementById('fing').style.opacity = 0; const L = [document.scrollingElement, ...document.querySelectorAll('#app, #app *')].filter((e) => e.scrollHeight > e.clientHeight + 30 && /auto|scroll/.test(getComputedStyle(e).overflowY) || e === document.scrollingElement && e.scrollHeight > innerHeight + 30), e = L.pop(); if (!e) return; const a = e.scrollTop, t0 = performance.now(), f = (t) => { const k = Math.min(1, (t - t0) / ms), s = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; e.scrollTop = a + by * s; if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }""", [by, ms]); pg.wait_for_timeout(ms + 250)
ACTS = "(n) => { const D = BreathTest.D, S = BreathTest.S; D.profile.name = n; D.acts = []; [1, 2, 3, 4, 6, 7, 8, 10, 12, 13, 15, 16, 18, 20, 21, 23, 24, 26, 28, 30, 33, 36, 40, 43, 47, 52].forEach((d, i) => D.acts.push({ id: 'x' + i, kind: i % 4 ? 'walk' : 'bike', km: i % 4 ? 2.6 : 6.1, secs: i % 4 ? 1900 : 1500, co2: .4, car: 'car', ts: BreathTest.dayStart ? 0 : Date.now() - d * 864e5 - 3e6, end: Date.now() - d * 864e5, steps: i % 4 ? 3300 : 0, pts: [] })); for (let i = 1; i < 40; i++) D.stepHist[BreathTest.daysAgo(i)] = 5200 + (i * 2711) % 5400; S.toast = null; S.greet = null; }"
TO.mkdir(parents=True, exist_ok=True); NOON = datetime.datetime.now().replace(hour=14, minute=20, second=0, microsecond=0)
with sync_playwright() as p:
    for lang in LANGS:
        sara, mina, me = NAME[lang]
        def page(server=gcloud):
            errs = []; b, pg = start(p, errs, lang) if server is gcloud else new_page(p, errs, server)
            if server is not gcloud: onboard(pg, lang)
            pg.set_viewport_size({'width': 360, 'height': 740}); pg.evaluate(ACTS, me); pg.evaluate(TAP); return b, pg
        # 1. the way: normal, and one stop earlier
        WHEN['shift'] = False; b, pg = page(plancloud); WHEN['shift'] = True; J = pg.evaluate; pg.context.route(re.compile('routing.openstreetmap.de|photon.komoot.io|api.transitous.org'), plancloud); pg.context.route(re.compile('tiles.openfreemap.org'), towntiles)
        J("() => { window.BreathMaps = true; Planner.gap = 0; BreathTest.planOpen('walk'); BreathTest.render(); }"); pg.wait_for_timeout(500); pg.fill('#pQ', 'Li'); pg.wait_for_timeout(300)
        if pg.locator('[data-a=plan-ok]').count(): pg.click('[data-a=plan-ok]'); pg.wait_for_timeout(600)
        J("() => { const P = BreathTest.S; P.plan.to = { la: 45.031, lo: 7.664, n: 'Lingotto' }; BreathTest.planFind(); }"); pg.wait_for_selector('[data-a=plan-go]', timeout=15000); pg.wait_for_timeout(3500); pg.screenshot(path=f'/tmp/site/way-{lang}.png')
        print(J("[...document.querySelectorAll('[data-a]')].map((e) => e.dataset.a + ':' + (e.dataset.v || '')).join(' ')")[:900])
        f = Film(pg); f.go(); pg.wait_for_timeout(900); n = pg.locator('[data-a=plan-sel]').count()
        if n: tap(pg, '[data-a=plan-sel]', 0, 1700); tap(pg, '[data-a=plan-sel]', 1, 2000)
        glide(pg, 250, 1500); pg.wait_for_timeout(2200); f.end(f'way-{lang}', 5.2); b.close()
        # 2. the day: the ring fills, then what it did for the body
        reset(guardian=True, theirs=[mina], mine=[]); DB['circle'][0]['name'] = sara; b, pg = page(); J = pg.evaluate
        J("() => { const D = BreathTest.D; window.__n = 2400; stepsToday = () => window.__n; I18N[D.lang].demoTag = ''; I18N[D.lang].steps_demo = ''; BreathTest.S.screen = 'home'; BreathTest.render(); }"); J(TIDY); pg.wait_for_timeout(1200); pg.screenshot(path=f'/tmp/site/day-{lang}.png')
        f = Film(pg); f.go(); pg.wait_for_timeout(600)
        for i in range(26): J("(n) => { window.__n = n; BreathTest.D.stepHist[BreathTest.daysAgo(0)] = n; refreshLive(); }", 2400 + i * 152); pg.wait_for_timeout(100)
        J("BreathTest.render()"); J(TIDY); pg.wait_for_timeout(1500); tap(pg, 'nav [data-v=insights]', 0, 1000); glide(pg, 300, 1400); J("BreathTest.A['wk-body']()"); pg.wait_for_timeout(1500); glide(pg, 260, 1400); pg.wait_for_timeout(700); f.end(f'day-{lang}', 3.8); b.close()
        # 3. the promise
        reset(guardian=True, theirs=[mina], mine=[]); DB['circle'][0]['name'] = sara; WHEN['shift'] = False; WHO = sara; b, pg = page(); WHEN['shift'] = True; J = pg.evaluate; J("BreathTest.A['wk-guard']()"); pg.wait_for_timeout(1500); pg.screenshot(path=f'/tmp/site/word-{lang}.png')
        print(J("[...document.querySelectorAll('[data-a]')].map((e) => e.dataset.a + ':' + (e.dataset.v || '')).join(' ')")[:900]); f = Film(pg); f.go(); pg.wait_for_timeout(900)
        tap(pg, '[data-a=pr-new]', 0, 1100); print(J("[...document.querySelectorAll('.ov [data-a]')].map((e) => e.dataset.a + ':' + (e.dataset.v || '')).join(' ')")[:900]); pg.screenshot(path=f'/tmp/site/word2-{lang}.png')
        for s in ['.ov [data-a=pr-kind][data-v=days]', '.ov [data-a=pr-n]']:
            if pg.locator(s).count(): tap(pg, s, min(1, pg.locator(s).count() - 1), 500)
        if pg.locator('.ov [data-a=pr-give]').count(): tap(pg, '.ov [data-a=pr-give]', 0, 1800)
        DB['L'] = [dict(x, heard=True, done=2, other_name=sara) for x in DB['L']]; J("loadProm(true).then(() => BreathTest.render())"); pg.wait_for_timeout(2200); f.end(f'word-{lang}', 6.5); b.close()
