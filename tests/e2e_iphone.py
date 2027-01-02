# The iPhone version (website/app, built by website/make-app.js): install page, real GPS route, no demo numbers, offline start.
# Chromium with an iPhone's name and a moving position; a real iPhone still has to be tried by hand.
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'website')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('localhost', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_port}/app/index.html'; BAD = []; SHOTS = os.environ.get('SHOTS')
def fail(m): BAD.append(m); print('FAIL', m)
UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
def api(route):
    u = route.request.url; body = []
    if '/auth/v1/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': '11111111-1111-1111-1111-111111111111'}}
    if 'breath_schema' in u: body = '1.0.63'
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'access-control-allow-origin': '*'})
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ('en', 'fa'):
        c = b.new_context(user_agent=UA, viewport={'width': 390, 'height': 780}, has_touch=True, locale=lang, geolocation={'latitude': 45.0600, 'longitude': 7.6800, 'accuracy': 6}, permissions=['geolocation'])
        c.route('**/*.supabase.co/**', api); c.route('**/tiles.openfreemap.org/**', lambda r: r.abort()); c.route('**/tile.openstreetmap.org/**', lambda r: r.abort())
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL + '?c=ABCD2345&t=g'); pg.wait_for_timeout(500)
        if pg.locator('#inst li').count() != 3: fail(lang + ' install page missing')
        if pg.evaluate('document.documentElement.scrollWidth') > 390: fail(lang + ' install page too wide')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/ip_{lang}_0.png')
        pg.click('#instHere')
        if pg.evaluate("window.BreathTest.S.joinAsk && window.BreathTest.S.joinAsk.c") != 'ABCD2345': fail(lang + ' the invite code was lost')
        pg.evaluate("l=>{const T=window.BreathTest;T.D.lang=l;T.D.profile.onboarded=true;T.D.profile.age='25-34';T.D.profile.name='Sara';T.S.joinAsk=null;T.D.terms={v:'2026-12-29',at:1};T.S.screen='home';T.save();T.render()}", lang); pg.wait_for_timeout(300)
        if pg.evaluate("window.BreathApp.stepsToday()") != 0: fail(lang + ' demo steps shown')
        if pg.locator('[data-a=voice]').count(): fail(lang + ' voice button shown (not possible on iPhone)')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/ip_{lang}_1.png')
        # the browser's back button goes back level by level and leaves only from the first page
        V = lambda: pg.evaluate("(() => { const S = BreathTest.S; return [S.screen, S.meSub || '', S.info || '', webDepth()]; })()"); ck = lambda s: (pg.locator(s).first.click(), pg.wait_for_timeout(250)); bk = lambda: (pg.evaluate("history.back()"), pg.wait_for_timeout(300))
        ck('nav [data-v=me]'); ck('[data-a=me-sub][data-v=general]'); ck('[data-a=info]'); seen = [V()]
        for _ in range(3): bk(); seen.append(V())
        if [x[:2] for x in seen] != [['me', 'general'], ['me', 'general'], ['me', ''], ['home', '']] or not seen[0][2] or seen[1][2]: fail(f'{lang} back in the browser: {seen}')
        ck('nav [data-v=insights]'); ck('nav [data-v=together]'); ck('nav [data-v=me]'); ck('[data-a=me-sub][data-v=privacy]'); ck('[data-a=me-back]'); ck('nav [data-v=home]'); bk(); pg.wait_for_timeout(300)
        if V()[0] != 'home' or pg.evaluate('webAt') != 0 or '/app/' not in pg.url: fail(f'{lang} back on the first page: {V()} {pg.evaluate("webAt")} {pg.url}')
        # two levels with one tap, and sixty random taps: back closes what is open, one thing at a time, and never leaves the app before the first page
        pg.evaluate("(() => { const b = document.createElement('button'); b.id = 'two'; b.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:40px;height:40px'; b.onclick = (e) => { e.stopPropagation(); setTimeout(webTrail, 80); A['care-set'](); }; document.body.append(b); })()"); pg.click('#two'); pg.wait_for_timeout(300); a1 = V(); bk(); a2 = V(); bk(); a3 = V(); pg.evaluate("document.getElementById('two').remove()")
        if [a1[:2], a2[:2], a3[:2]] != [['me', 'reminders'], ['me', ''], ['home', '']]: fail(f'{lang} two levels with one tap: {a1} {a2} {a3}')
        import random; R = random.Random(7)
        for _ in range(60):
            L = pg.locator('nav button, .stabs button, .subt button, [data-a=me-sub], [data-a=info], [data-a=me-back], [data-a=day-open], [data-a=more]').all(); L = [x for x in L if x.is_visible()]
            if L:
                try: R.choice(L).click(timeout=700)
                except Exception: pass
            pg.wait_for_timeout(110)
            if pg.evaluate('webAt < webDepth()'): fail(f'{lang} a level without its way back: {V()} {pg.evaluate("webAt")}'); break
        n = 0
        while V()[3] and n < 60: was = V(); bk(); n += 1; now = V(); (now == was) and fail(f'{lang} back did nothing: {was}')
        if V()[0] != 'home' or '/app/' not in pg.url: fail(f'{lang} after random taps: {V()} {pg.url}')
        pg.locator('[data-a=start][data-v=walk]').first.click(); pg.wait_for_timeout(900)
        if pg.evaluate("window.BreathTest.S.trk.gps") not in ('ok', 'wait'): fail(lang + ' no GPS: ' + str(pg.evaluate("window.BreathTest.S.trk.gps")))
        pg.locator('[data-a=trk-go]').first.click()
        for i in range(1, 31): c.set_geolocation({'latitude': 45.0600 + i * .00002, 'longitude': 7.6800, 'accuracy': 6}); pg.wait_for_timeout(1000)
        T = pg.evaluate("({m:window.BreathTest.S.trk.m,n:window.BreathTest.S.trk.pts.length,g:window.BreathTest.S.trk.gps})"); print(lang, T)
        if not (35 < T['m'] < 90 and T['n'] > 4): fail(f'{lang} route not recorded: {T}')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/ip_{lang}_2.png')
        pg.locator('[data-a=trk-fin]').first.click(); pg.wait_for_timeout(700)
        a = pg.evaluate("(()=>{const L=window.BreathTest.D.acts;return L[L.length-1]})()")
        if not a or a['sim'] or a.get('rt') != 1 or pg.evaluate('window.BreathTest.D.acts.slice(-1)[0].pts.length') < 2: fail(f'{lang} walk saved as demo or without a map: {a}')
        if pg.evaluate("window.BreathApp.stepsToday()") < 40: fail(lang + ' steps of the walk are not counted today')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/ip_{lang}_3.png')
        pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.reload(); pg.wait_for_timeout(1200); srvless = c.set_offline(True); pg.reload(); pg.wait_for_timeout(800)
        if not pg.evaluate("!!window.BreathApp && window.BreathTest.D.acts.length===1"): fail(lang + ' does not open without internet')
        BAD.extend(f'{lang} {e}' for e in errs); c.close()
    b.close()
print('\n'.join(BAD) or 'iphone checks passed'); sys.exit(1 if BAD else 0)
