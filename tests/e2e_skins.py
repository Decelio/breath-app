# 1.0.37: the looks. Run: python3 tests/e2e_skins.py [folder for pictures]
import json, pathlib, re, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
LUM = """(sel) => { const L = (c) => { const v = c.match(/[\\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; const el = document.createElement('i'); document.body.append(el); const g = (n) => { el.style.color = `var(--${n})`; return L(getComputedStyle(el).color); }; const r = (a, b) => { const x = g(a), y = g(b); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); }; const o = {}; for (const [a, b] of [['ink', 'bg'], ['ink', 'card'], ['mut', 'bg'], ['mut', 'card'], ['green-d', 'card'], ['green-d', 'green-t'], ['purple-d', 'purple-t'], ['pink-d', 'pink-t'], ['green-d', 'bg']]) o[a + '/' + b] = r(a, b); el.remove(); return o; }"""
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; b, pg = new_page(p, errs, cloud); onboard(pg, lang); tag = f'[{lang}]'; J = pg.evaluate; w = pg.wait_for_timeout; R = lambda: J("BreathTest.render()"); shot = lambda n: pg.screenshot(path=f'{OUT}/skin-{lang}-{n}.png') if OUT else None
        J("() => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = '25-34'; D.points = 700; for (let i = 0; i < 9; i++) D.acts.push({ id: 's' + i, kind: i % 3 ? 'walk' : 'bike', km: 2.4, secs: 1700, co2: .2, car: 'car', ts: Date.now() - i * 864e5 - 36e5, end: Date.now() - i * 864e5, steps: 3000, pts: [] }); }")
        J("() => { const w0 = Scene.when; Scene.when = (h, d) => d ? 'night' : 'day'; }"); pg.click('nav [data-v=me]'); w(80); J("() => { BreathTest.S.meSub = 'settings'; }"); R(); pg.click('[data-a=me-sub][data-v=themes]'); w(200); check(pg, tag + ' looks'); shot('page'); IDS = J("Skins.list.map((x) => x.id)"); ok(pg.locator('.skc').count() == len(IDS) + 1, f'{tag} cards')
        ok('undefined' not in pg.inner_text('.scr') and not re.search(r'\bsk_', pg.inner_text('.scr')), f'{tag} a name is missing')
        for k in IDS:
            pg.click('nav [data-v=me]'); J("() => { BreathTest.S.meSub = 'themes'; BreathTest.S.toast = null; }"); R(); w(40)
            pg.click(f'.skc[data-v={k}]'); w(60); free = J(f"!!Skins.by.{k}.open"); ok(J("BreathTest.D.settings.skin || ''") == (k if free else ('laugh')) or free or J("BreathTest.S.skinTry") == k, f'{tag} {k} is not on')
            ok(J("document.documentElement.dataset.skin") == k, f'{tag} {k} does not dress the app'); c = J(LUM); bad = {a: v for a, v in c.items() if v < 4.5}; ok(not bad, f'{tag} {k} is hard to read: {bad}') if lang == 'fa' else None
            pg.click('nav [data-v=home]'); w(120); check(pg, f'{tag} {k} home'); ok(pg.locator('.hr .tree.sk .sk-a').count() == (0 if k == 'pure' else 1), f'{tag} {k} figure'); shot(k); pg.click('nav [data-v=insights]'); w(80); check(pg, f'{tag} {k} history'); shot(k + '-2') if k in ('book', 'rider', 'anime', 'sad') else None; pg.click('nav [data-v=me]'); w(60)
        ok(J("BreathTest.D.settings.skin") == 'laugh', f'{tag} a tried look was kept: {J("BreathTest.D.settings.skin")}'); J("BreathTest.S.skinTry = null"); R(); ok(J("document.documentElement.dataset.skin") == 'laugh', f'{tag} the own look does not come back')
        J("() => { BreathTest.S.meSub = 'themes'; }"); R(); pg.click('.skc[data-v=""]'); w(80); ok(J("document.documentElement.dataset.skin || ''") == '' and J("document.documentElement.dataset.theme") == 'nature', f'{tag} no way back to Breath'); ok(not errs, f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'looks checks passed'); sys.exit(1 if PROBLEMS else 0)
