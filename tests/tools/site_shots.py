# Pictures of the app for the site: website/img/app-health(-fa).webp, app-guard(-fa).webp, 540 x 1090. Invented people. Run: python3 tests/tools/site_shots.py
import io, pathlib, sys
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parents[1]; __file__ = str(HERE / 'x.py'); sys.argv = sys.argv[:1]
exec((HERE / 'e2e_guard.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
with sync_playwright() as p:
    for lang, (sara, mina, me) in {'en': ('Sara', 'Mina', 'Leo'), 'fa': ('سارا', 'مینا', 'امیر')}.items():
        reset(guardian=True, theirs=[mina], mine=[prom('a', True, 'g1', sara, 'days', 5, 3, -4, True), prom('b', False, 'm0', mina, 'km', 15, 9.5, -3)]); DB['circle'][0]['name'] = sara
        errs = []; b, pg = start(p, errs, lang); J = pg.evaluate; pg.set_viewport_size({'width': 360, 'height': 727})
        J("(n) => { const D = BreathTest.D, S = BreathTest.S; D.profile.name = n; D.acts = []; [0, 1, 3, 4, 6, 7, 8, 10, 12, 13, 15, 16, 18, 20, 21, 23, 24, 26, 28, 30, 33, 36, 40, 43, 47, 52].forEach((d, i) => D.acts.push({ id: 'x' + i, kind: i % 4 ? 'walk' : 'bike', km: i % 4 ? 2.6 : 6.1, secs: i % 4 ? 1900 : 1500, co2: .4, car: 'car', ts: Date.now() - d * 864e5 - 3e6, end: Date.now() - d * 864e5, steps: i % 4 ? 3300 : 0, pts: [] })); S.toast = null; }", me)
        J("() => { const st = document.createElement('style'); st.textContent = '.toast,.tt,#tt,.greet,[class*=ttb]{display:none!important}'; document.head.appendChild(st); }")
        def snap(n): J("() => { BreathTest.S.toast = null; BreathTest.S.greet = null; }"); pg.wait_for_timeout(500); Image.open(io.BytesIO(pg.screenshot(scale='css'))).size; im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((540, 1090), Image.LANCZOS); im.save(HERE.parent / 'website' / 'img' / f"app-{n}{'-fa' if lang == 'fa' else ''}.webp", quality=88, method=6)
        J("BreathTest.A['wk-guard']()"); pg.wait_for_timeout(4500); snap('guard'); J("BreathTest.A['wk-body']()"); pg.wait_for_timeout(4500); snap('health'); b.close()
