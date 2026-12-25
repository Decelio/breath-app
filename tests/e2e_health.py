# 1.0.37: the Health page. Run: python3 tests/e2e_health.py [folder for pictures]
import json, pathlib, re, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
with sync_playwright() as p:
    for lang in ['en', 'fa']:
        errs = []; sent = []
        def srv(route):
            sent.append(route.request.post_data or ''); return cloud(route)
        b, pg = new_page(p, errs, srv); onboard(pg, lang); tag = f'[{lang}]'; J = pg.evaluate; w = pg.wait_for_timeout; R = lambda: J("BreathTest.render()"); shot = lambda n: pg.screenshot(path=f'{OUT}/health-{lang}-{n}.png', full_page=False) if OUT else None
        def open_it(): J("() => { BreathTest.S.detail = null; }"); pg.click('nav [data-v=insights]'); w(120); pg.click('[data-a=more][data-v=ins]'); w(120); pg.click('[data-a=ins][data-v=health]'); w(150)
        J("() => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = '25-34'; D.acts = []; D.stepHist = {}; }"); open_it(); check(pg, tag + ' empty'); ok('NaN' not in pg.inner_text('#app') and 'undefined' not in pg.inner_text('#app'), f'{tag} empty page shows nonsense')
        J("() => { const D = BreathTest.D, now = Date.now(); for (let i = 1; i < 62; i++) { if (i % 3) D.acts.push({ id: 'h' + i, kind: i % 5 ? 'walk' : 'bike', km: i % 5 ? 2.6 : 8, secs: 1800, co2: 0, car: 'no', ts: now - i * 864e5, end: now - i * 864e5 + 18e5, steps: i % 5 ? 3400 : 0, pts: [] }); D.stepHist[BreathTest.daysAgo(i)] = 4600; } }"); R(); w(100); check(pg, tag + ' page'); shot(1)
        ok(pg.locator('.scr .hist i').count() == 9, f'{tag} nine weeks'); before = pg.locator('.c-pink b.big').nth(1).inner_text()
        pg.fill('#hlKg', '۱۰۰' if lang == 'fa' else '100'); pg.click('[data-a=hl-kg]'); w(150); ok(J("BreathTest.D.body.kg") == 100, f'{tag} weight'); ok(pg.locator('.c-pink b.big').nth(1).inner_text() != before or J("new Date().getDay()") == 1, f'{tag} weight changes nothing')
        pg.fill('#hlKg', '7'); pg.click('[data-a=hl-kg]'); w(100); ok(J("BreathTest.D.body.kg") == 100, f'{tag} nonsense weight accepted'); J("Cloud.syncProfile && 1"); ok(not any('"kg"' in x or '"body":{' in x for x in sent), f'{tag} the weight left the phone')
        pg.locator('.scr .card').last.scroll_into_view_if_needed(); w(100); shot(2); pg.click('.scr [data-a=info][data-v=health]'); w(120); check(pg, tag + ' help'); shot(3); J("BreathTest.S.info = null"); R()
        J("BreathTest.S.detail = 'h1'"); R(); w(120); check(pg, tag + ' activity'); ok(pg.locator('.ov [data-v=kcal]').count() == 1, f'{tag} calories of one activity'); pg.click('.ov [data-v=kcal]'); w(100); check(pg, tag + ' why'); pg.click('[data-a=why-go][data-v=health]'); w(150); ok(J("BreathTest.S.insTab") == 'health', f'{tag} the way back to Health')
        J("BreathTest.D.profile.age = '13-17'"); R(); w(100); ok(pg.locator('#hlKg').count() == 0 and 'kcal' not in pg.inner_text('.scr'), f'{tag} a teenager is asked for the weight'); J("BreathTest.S.detail = 'h1'"); R(); ok(pg.locator('.ov [data-v=kcal]').count() == 0, f'{tag} a teenager sees calories')
        ok(not errs, f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'health page checks passed'); sys.exit(1 if PROBLEMS else 0)
