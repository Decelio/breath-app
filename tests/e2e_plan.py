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
    if 'routed-' in u or 'photon' in u or 'transitous' in u:
        state['asked'].append(u)
        if state['down']: return route.abort()
    if 'photon' in u: body = {'features': [{'properties': {'name': 'Castello del Valentino', 'street': 'Viale Mattioli', 'housenumber': '39', 'city': 'Torino', 'country': 'Italia'}, 'geometry': {'coordinates': [7.6856, 45.0545]}}, {'properties': {'name': '<img src=x onerror=window.bad=1>', 'city': 'Torino'}, 'geometry': {'coordinates': [7.69, 45.05]}}]}
    elif 'transitous' in u:   # tram 16 CD from north to south, five stops; the first and the last one near the two ends
        fr, to = [list(map(float, re.search(k + r'=([\d.]+),([\d.]+)', u.replace('%2C', ',')).groups())) for k in ('fromPlace', 'toPlace')]
        iso = lambda m: __import__('datetime').datetime.utcfromtimestamp(int(__import__('time').time()) + m * 60).strftime('%Y-%m-%dT%H:%M:%SZ')
        A, Z = [fr[0], fr[1] + .002], [to[0], to[1] + .002]; at = lambda i: [A[0] + (Z[0] - A[0]) * i / 7, A[1] + (Z[1] - A[1]) * i / 7]
        halt = lambda i: {'name': ['Fermata 12 - VALENTINO', 'Vittorio', 'Marconi', 'Dante', 'Carducci', '<b>Spezia</b>', 'Bengasi Nord', 'LINGOTTO'][i], 'lat': at(i)[0], 'lon': at(i)[1], 'arrival': iso(8 + i * 2), 'departure': iso(8 + i * 2)}
        leg = lambda mode, a, b, s, e, **k: dict({'mode': mode, 'from': a, 'to': b, 'startTime': iso(s), 'endTime': iso(e), 'legGeometry': {'points': '', 'precision': 6}}, **k)
        P = {'name': 'START', 'lat': fr[0], 'lon': fr[1]}; Q = {'name': 'END', 'lat': to[0], 'lon': to[1]}
        one = lambda n, d: {'legs': [leg('WALK', P, halt(0), 4, 8, distance=160), leg('TRAM', halt(0), halt(7), 8 + d, 22 + d, routeShortName=n, headsign='PIAZZA SABOTINO', routeColor='E2001A', routeTextColor='FFFFFF', intermediateStops=[halt(i) for i in range(1, 7)]), leg('WALK', halt(7), Q, 22 + d, 25 + d, distance=160)]}
        body = {'itineraries': [one('16 CD', 0), one('9', 4)]}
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
        errs = []; b, pg = new_page(p, errs, cloud); onboard(pg, lang); tag = f'[{lang}]'; J = pg.evaluate; pg.context.route(re.compile('routing.openstreetmap.de|photon.komoot.io|api.transitous.org'), cloud); shot = lambda n: pg.screenshot(path=f'{OUT}/plan-{lang}-{n}.png') if OUT else None
        J("Planner.gap = 0"); state.update(down=False, asked=[]); Tx = lambda k: J("(k) => window.I18N[window.BreathTest.D.lang][k]", k)
        J("BreathTest.S.up = true; BreathTest.render()"); check(pg, tag + ' up sheet'); pg.click('.ov [data-a=plan-open]'); pg.wait_for_timeout(300); check(pg, tag + ' where to')
        pg.fill('#pQ', 'valentino'); pg.wait_for_timeout(200); ok(not state['asked'], f'{tag} asked a server before the person agreed'); check(pg, tag + ' first question'); shot(1)
        pg.click('[data-a=plan-ok]'); pg.wait_for_timeout(1000); ok(pg.locator('#pRes [data-a=plan-to]').count() == 2, f'{tag} places not shown'); check(pg, tag + ' places'); shot(2)
        pg.locator('#pRes [data-a=plan-to]').first.click(); pg.wait_for_selector('[data-a=plan-go]', timeout=8000); check(pg, tag + ' ways'); shot(3)
        ids = J("BreathTest.S.plan.list.map((x) => x.id)"); ok(ids[:2] == ['short', 'more'], f'{tag} ways: {ids}'); m = J("BreathTest.S.plan.list.map((x) => x.m)"); ok(100 < m[1] - m[0] < 900, f'{tag} a little more is {m}'); ok(not J("window.bad"), f'{tag} a place name ran code')
        pg.click('[data-a=plan-go]'); pg.wait_for_timeout(400); ok(J("BreathTest.S.trk.state") == 'run' and J("!!BreathTest.S.trk.plan"), f'{tag} recording did not start with the way'); check(pg, tag + ' following'); shot(4)
        def at(i, off=0, st=15): J("([i, o, m]) => { const T = BreathTest.S.trk, p = T.plan.pts[Math.min(i, T.plan.pts.length - 1)]; T.here = { la: p[0] + o, lo: p[1] + o, acc: 8 }; T.m = m; BreathTest.planTick(); }", [i, off, st]); return pg.inner_text('#tPlan b')
        a0 = at(1); n = J("BreathTest.S.trk.plan.pts.length"); a1 = at(n // 3, 0, 800); ok(a0 != a1, f'{tag} the rest of the way does not get shorter: {a0} / {a1}')
        for _ in range(4): a2 = at(n // 3, .003, 800)
        ok(pg.locator('#tPlan.off').count() == 1, f'{tag} leaving the way is not shown: {a2}'); check(pg, tag + ' off the way'); at(n // 3 + 2, 0, 900); ok(pg.locator('#tPlan.off').count() == 0, f'{tag} back on the way is not shown')
        for i in range(n // 3, n, 3): at(i, 0, 1500)
        ok(at(n, 0, 2500) == Tx('planThere'), f'{tag} arriving is not noticed')
        pg.click('[data-a=plan-drop]'); pg.wait_for_timeout(200); ok(pg.locator('button.tplan').count() == 1, f'{tag} the way cannot be dropped')
        # too far to walk: the normal way with the tram first, then the same with a little more walking
        J("() => { const P = BreathTest.S; P.trk.here = null; BreathTest.planOpen('walk'); P.plan.to = { la: 45.031, lo: 7.664, n: 'Lingotto' }; BreathTest.planFind(); }"); pg.wait_for_selector('[data-a=plan-go]', timeout=9000); pg.wait_for_timeout(200); check(pg, tag + ' tram'); shot(8)
        L = J("BreathTest.S.plan.list.map((x) => [x.id, Math.round(x.wmin || 0), x.mins || 0, x.add || 0])"); ok([x[0] for x in L][:3] == ['tram', 'stop', 'tram2'], f'{tag} ways with the tram: {L}'); ok(2 <= L[1][3] <= 11 and L[1][2] - L[0][2] <= 11, f'{tag} a little more is too much: {L}'); ok(J("BreathTest.S.plan.sel") == 1, f'{tag} the way with a little more walking is not chosen'); ok(pg.locator('.psteps b b').count() == 0, f'{tag} a stop name became HTML')
        # how much more comes from the person: said under the ways, learnt from what is chosen, bigger for somebody who walks a lot, smaller after a break
        tr = J("BreathTest.S.plan.tr"); ok(tr['want'] <= 6 and tr['dir'] == 'new', f'{tag} a new person gets {tr}'); ok(pg.locator('.pwhy').count() == 1, f'{tag} the ways do not say why')
        W = lambda js: (J("(js) => { const T = BreathTest, D = T.D, k = Object.assign({}, { a: D.acts, tr: JSON.stringify(D.tr) }); window.__k = k; new Function('D', js)(D); T.S.plan.list = null; T.planFind(); }", js), pg.wait_for_selector('[data-a=plan-go]', timeout=9000), pg.wait_for_timeout(100), check(pg, tag + ' ways of somebody else'), J("(() => { const r = BreathTest.S.plan.tr; BreathTest.D.acts = window.__k.a; BreathTest.D.tr = JSON.parse(window.__k.tr); return r; })()"))[4]
        A = "const day = Math.floor(Date.now() / 864e5); D.acts = [...Array(56)].map((_, i) => ({ id: 'z' + i, kind: 'walk', km: 4, secs: 3000, co2: 0, pts: [], ts: Date.now() - (i + 1 + GAP) * 864e5 })); D.tr = { f: { st: null, p: [1, 1, 1, 1, 1, 1, 1, 1] } };"
        big = W(A.replace('GAP', '0')); gap = W(A.replace('GAP', '25')); ok(big['want'] > tr['want'] and big['max'] >= big['want'], f'{tag} a good walker gets {big}'); ok(gap['want'] < big['want'], f'{tag} after a break: {gap} / {big}')
        J("() => { BreathTest.S.plan.list = null; BreathTest.planFind(); }"); pg.wait_for_selector('[data-a=plan-go]', timeout=9000); pg.wait_for_timeout(200); n0 = J("BreathTest.D.tr.f.p.length")
        pg.click('[data-a=plan-go]'); pg.wait_for_timeout(200); ok(J("BreathTest.D.tr.f.p[0]") == 1 and J("BreathTest.D.tr.f.p.length") == min(10, n0 + 1), f'{tag} the choice is not remembered'); txt = at(0, 0, 10); ok('16 CD' in txt, f'{tag} it does not say which tram: {txt}'); g = J("BreathTest.S.trk.plan.legs"); y = at(g[1]['a'] + 1, 0, 200); z = at(g[1]['b'], 0, 200); ok(y != z and '16 CD' in y, f'{tag} riding: {y} / {z}'); check(pg, tag + ' riding'); shot(9)
        ok(at(9999, 0, 1200) == Tx('planThere'), f'{tag} arriving by tram is not noticed'); pg.click('[data-a=plan-drop]'); pg.wait_for_timeout(200)
        # a loop, and a bike, and no server
        pg.click('button.tplan'); pg.wait_for_timeout(200); ok(pg.locator('#pRes [data-a=plan-to]').count() == 2, f'{tag} the last place is not remembered'); pg.click('[data-a=plan-mode][data-v=loop]'); check(pg, tag + ' loop'); shot(5); pg.click('[data-a=plan-mins][data-v="30"]'); pg.click('[data-a=plan-find]'); pg.wait_for_selector('[data-a=plan-go]', timeout=8000); check(pg, tag + ' loops'); shot(6)
        L = J("BreathTest.S.plan.list.map((x) => x.m)"); ok(1700 < L[0] < 3200, f'{tag} a loop of 30 minutes is {L}')
        pg.click('[data-a=plan-go]'); pg.wait_for_timeout(200); x = at(0, 0, 10); ok(x != Tx('planBack'), f'{tag} a loop is over before it began: {x}'); n = J("BreathTest.S.trk.plan.pts.length")
        for i in range(0, n, 3): y = at(i, 0, 100 + i * 30)
        ok(at(n, 0, 2400) == Tx('planBack'), f'{tag} the end of a loop is not noticed'); pg.click('[data-a=plan-drop]')
        state['down'] = True; J("Planner.clear(); BreathTest.S.trk.here = null"); pg.click('button.tplan'); pg.locator('#pRes [data-a=plan-to]').first.click(); pg.wait_for_selector('.plan .tint', timeout=5000); check(pg, tag + ' no server'); ok(pg.locator('.plan .tint').inner_text() == Tx('planE_net'), f'{tag} no message without a server'); shot(7)
        ok(J("BreathTest.goBack()") == 'closed' and pg.locator('.plan').count() == 0, f'{tag} back does not close the planner')
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'ERR_FAILED' not in e); b.close()
print('\n'.join(PROBLEMS) or 'plan checks passed'); sys.exit(1 if PROBLEMS else 0)
