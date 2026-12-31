# The fixed map of the app (docs/app-map.json): everything important is still there and not one tap deeper. Run: python3 tests/e2e_map.py
import json, pathlib, re, sys
HERE = pathlib.Path(__file__); sys.argv = sys.argv[:1]
exec(HERE.with_name('e2e_guard.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
WAYS = json.loads((HERE.parent.parent / 'docs' / 'app-map.json').read_text(encoding='utf8'))['ways']
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; reset(guardian=True); b, pg = start(p, errs, lang)
        for W in WAYS:
            pg.evaluate("() => { const S = BreathTest.S; for (const k of ['person','gone','cvNew','mailQ','back','more','prom','cof','plan','pick','info','bell','coffee','tt','gp','post','chSee','race','mon']) S[k] = null; S.meSub = null; S.togTab = 'guard'; S.soc = ''; S.insTab = 'history'; S.toast = null; BreathTest.D.settings.skin = ''; }"); pg.evaluate("BreathTest.A.nav({ dataset: { v: 'home' } })"); pg.wait_for_timeout(120)
            for i, sel in enumerate(W['taps']):
                L = pg.locator(sel).first
                if not L.count() or not L.is_visible(): fail(f"[{lang}] {W['id']}: tap {i + 1} is gone ({sel})"); break
                L.click(timeout=3000); pg.wait_for_timeout(220)
            else:
                if not any(x.is_visible() for x in pg.locator(W['see']).all()): fail(f"[{lang}] {W['id']}: not there after {len(W['taps'])} taps ({W['see']})")
        if errs: fail(f'[{lang}] errors {errs[:3]}')
        b.close()
print('\n'.join(PROBLEMS) or f'map checks passed ({len(WAYS)} ways)'); sys.exit(1 if PROBLEMS else 0)
