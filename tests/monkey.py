# Random taps through the whole app with a full life in it: no script error, nothing that hangs, nothing wider than the screen. Run: python3 tests/monkey.py [taps] [seeds]
import json, pathlib, random, sys
N = int(sys.argv[1]) if len(sys.argv) > 1 else 250; SEEDS = int(sys.argv[2]) if len(sys.argv) > 2 else 4; sys.argv = sys.argv[:1]; OUT = ''
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0]); OUT = ''
def server(route):
    u = route.request.url; body = []; f = u.split('rpc/')[-1] if 'rpc/' in u else ''
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif f == 'breath_schema': body = '9.9.9'
    elif random.random() < .08: return route.fulfill(status=random.choice([400, 404, 500]), content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"x"}')
    elif random.random() < .03: return route.abort()
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
SKIP = ['delete-yes', 'cloud-new', 'backup', 'restore', 'imp-']; found = {}
with sync_playwright() as p:
    for seed in range(SEEDS):
        for lang, w, h in [('fa', 380, 760), ('en', 330, 640)]:
            random.seed(seed); errs = []; b, pg = new_page(p, errs, server); pg.set_viewport_size({'width': w, 'height': h}); pg.set_default_timeout(4000); onboard(pg, lang); J = pg.evaluate
            pg.on('dialog', lambda d: d.dismiss()); J(pathlib.Path('tests/many_ways.js').read_text(encoding='utf8').split('\n', 1)[1]); J("window.BreathMaps = false; window.open = () => null; const D = BreathTest.D; D.profile.age = '25-34'; for (let i = 0; i < 20; i++) D.stepHist[dk(Date.now() - i * 864e5)] = 700 * (i % 15); BreathTest.save(); BreathTest.render()"); trail = []
            for i in range(N):
                try:
                    q = J("""(skip) => { const top = [...document.querySelectorAll('.ov')].pop(), all = [...(top || document).querySelectorAll('[data-a]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !e.disabled && !skip.some((s) => e.dataset.a.startsWith(s)); }); if (!all.length) return null; const e = all[Math.floor(Math.random() * all.length)]; e.scrollIntoView({ block: 'center' }); e.click(); return e.dataset.a + ':' + (e.dataset.v || ''); }""", SKIP)
                    trail.append(q); pg.wait_for_timeout(random.choice([5, 30, 90]))
                    if q is None or random.random() < .07: J("BreathTest.goBack()")
                    if i % 40 == 39: J("BreathTest.S.exit = null; BreathTest.S.screen = ['home', 'insights', 'together', 'me'][Math.floor(Math.random() * 4)]; BreathTest.render()")
                    if i % 5 == 0:
                        over = J("(() => { const o = document.documentElement.scrollWidth - innerWidth; return o > 1 ? o : 0; })()")
                        if over: found.setdefault(f'[{lang}] {over} px too wide after {trail[-3:]}', 1)
                    errs[:] = [e for e in errs if 'Failed to load resource' not in e]   # the made-up server fails on purpose
                    if errs: found.setdefault(f'[{lang}] {errs[0][:200]} after {trail[-4:]}', 1); errs.clear()
                except Exception as e: found.setdefault(f'[{lang}] stuck: {str(e)[:160]} after {trail[-4:]}', 1); break
            b.close()
for x in found: print(x)
print(f'{len(found)} kind(s) of trouble' if found else f'{N * SEEDS * 2} random taps without an error'); sys.exit(1 if found else 0)
