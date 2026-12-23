# The way inside Breath (1.0.30), with invented servers for ways and places: ask first, search, tap, three ways, a loop, follow it, leave it, arrive. Run: python3 tests/e2e_plan.py [folder for pictures]
import json, pathlib, re, sys
from playwright.sync_api import sync_playwright
src = open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8').read().split('# ---------------------------------------------------------------- 1.')[0]
exec(src)
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
ok = lambda c, m: None if c else fail(m)
state = {'down': False, 'asked': []}
def cloud(route):
    u = route.request.url; st = 200; body = []
    if 'routed-' in u or 'photon' in u:
        state['asked'].append(u)
        if state['down']: return route.abort()
    if 'photon' in u: body = {'features': [{'properties': {'name': 'Castello del Valentino', 'street': 'Viale Mattioli', 'housenumber': '39', 'city': 'Torino', 'country': 'Italia'}, 'geometry': {'coordinates': [7.6856, 45.0545]}}, {'properties': {'name': '<img src=x onerror=window.bad=1>', 'city': 'Torino'}, 'geometry': {'coordinates': [7.69, 45.05]}}]}
    elif 'routed-' in u:
        P = [tuple(map(float, x.split(','))) for x in u.split('/')[-1].split('?')[0].split(';')]; C = [P[0]]
        for i, (a, b) in enumerate(zip(P, P[1:])):   # streets: first north-south, then east-west (or the other way round)
            c = (a[0], b[1]) if i % 2 == 0 else (b[0], a[1]); n = 12
            for q, w in ((a, c), (c, b)): C += [(q[0] + (w[0] - q[0]) * k / n, q[1] + (w[1] - q[1]) * k / n) for k in range(1, n + 1)]
        body = {'code': 'Ok', 'waypoints': [{'distance': 4}, {'distance': 4}], 'routes': [{'geometry': {'coordinates': C}, 'distance': 1}]}
    elif '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif 'breath_schema' in u: body = '9.9.9'
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
with sync_playwright() as p:
    for lang in ['en', 'fa', 'it', 'de', 'nl']:
        errs = []; b, pg = new_page(p, errs, cloud); onboard(pg, lang); tag = f'[{lang}]'; J = pg.evaluate; pg.context.route(re.compile('routing.openstreetmap.de|photon.komoot.io'), cloud); shot = lambda n: pg.screenshot(path=f'{OUT}/plan-{lang}-{n}.png') if OUT else None
        J("Planner.gap = 0"); state.update(down=False, asked=[]); Tx = lambda k: J("(k) => window.I18N[window.BreathTest.D.lang][k]", k)
        J("BreathTest.S.up = true; BreathTest.render()"); check(pg, tag + ' up sheet'); pg.click('.ov [data-a=plan-open]'); pg.wait_for_timeout(300); check(pg, tag + ' where to')
        pg.fill('#pQ', 'valentino'); pg.wait_for_timeout(200); ok(not state['asked'], f'{tag} asked a server before the person agreed'); check(pg, tag + ' first question'); shot(1)
        pg.click('[data-a=plan-ok]'); pg.wait_for_timeout(1000); ok(pg.locator('#pRes [data-a=plan-to]').count() == 2, f'{tag} places not shown'); check(pg, tag + ' places'); shot(2)
        pg.locator('#pRes [data-a=plan-to]').first.click(); pg.wait_for_selector('[data-a=plan-go]', timeout=8000); check(pg, tag + ' ways'); shot(3)
        ids = J("BreathTest.S.plan.list.map((x) => x.id)"); ok(ids[:2] == ['short', 'more'], f'{tag} ways: {ids}'); m = J("BreathTest.S.plan.list.map((x) => x.m)"); ok(250 < m[1] - m[0] < 3000, f'{tag} a little more is {m}'); ok(J("BreathTest.S.plan.sel") == 1, f'{tag} "a little more" is not the first choice'); ok(not J("window.bad"), f'{tag} a place name ran code')
        pg.click('[data-a=plan-go]'); pg.wait_for_timeout(400); ok(J("BreathTest.S.trk.state") == 'run' and J("!!BreathTest.S.trk.plan"), f'{tag} recording did not start with the way'); check(pg, tag + ' following'); shot(4)
        def at(i, off=0, st=15): J("([i, o, m]) => { const T = BreathTest.S.trk, p = T.plan.pts[Math.min(i, T.plan.pts.length - 1)]; T.here = { la: p[0] + o, lo: p[1] + o, acc: 8 }; T.m = m; BreathTest.planTick(); }", [i, off, st]); return pg.inner_text('#tPlan b')
        a0 = at(1); n = J("BreathTest.S.trk.plan.pts.length"); a1 = at(n // 3, 0, 800); ok(a0 != a1, f'{tag} the rest of the way does not get shorter: {a0} / {a1}')
        for _ in range(4): a2 = at(n // 3, .003, 800)
        ok(pg.locator('#tPlan.off').count() == 1, f'{tag} leaving the way is not shown: {a2}'); check(pg, tag + ' off the way'); at(n // 3 + 2, 0, 900); ok(pg.locator('#tPlan.off').count() == 0, f'{tag} back on the way is not shown')
        for i in range(n // 3, n, 3): at(i, 0, 1500)
        ok(at(n, 0, 2500) == Tx('planThere'), f'{tag} arriving is not noticed')
        pg.click('[data-a=plan-drop]'); pg.wait_for_timeout(200); ok(pg.locator('button.tplan').count() == 1, f'{tag} the way cannot be dropped')
        # a loop, and a bike, and no server
        pg.click('button.tplan'); pg.wait_for_timeout(200); ok(pg.locator('#pRes [data-a=plan-to]').count() == 1, f'{tag} the last place is not remembered'); pg.click('[data-a=plan-mode][data-v=loop]'); check(pg, tag + ' loop'); shot(5); pg.click('[data-a=plan-mins][data-v="30"]'); pg.click('[data-a=plan-find]'); pg.wait_for_selector('[data-a=plan-go]', timeout=8000); check(pg, tag + ' loops'); shot(6)
        L = J("BreathTest.S.plan.list.map((x) => x.m)"); ok(1700 < L[0] < 3200, f'{tag} a loop of 30 minutes is {L}')
        pg.click('[data-a=plan-go]'); pg.wait_for_timeout(200); x = at(0, 0, 10); ok(x != Tx('planBack'), f'{tag} a loop is over before it began: {x}'); n = J("BreathTest.S.trk.plan.pts.length")
        for i in range(0, n, 3): y = at(i, 0, 100 + i * 30)
        ok(at(n, 0, 2400) == Tx('planBack'), f'{tag} the end of a loop is not noticed'); pg.click('[data-a=plan-drop]')
        state['down'] = True; J("Planner.clear(); BreathTest.S.trk.here = null"); pg.click('button.tplan'); pg.locator('#pRes [data-a=plan-to]').first.click(); pg.wait_for_selector('.plan .tint', timeout=5000); check(pg, tag + ' no server'); ok(pg.locator('.plan .tint').inner_text() == Tx('planE_net'), f'{tag} no message without a server'); shot(7)
        ok(J("BreathTest.goBack()") == 'closed' and pg.locator('.plan').count() == 0, f'{tag} back does not close the planner')
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'ERR_FAILED' not in e); b.close()
print('\n'.join(PROBLEMS) or 'plan checks passed'); sys.exit(1 if PROBLEMS else 0)
