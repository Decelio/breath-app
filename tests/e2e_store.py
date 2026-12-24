# What must never be lost (1.0.29): routes in the phone's store, the backup file, GPX, rest days, deleting only when the server really deleted. Run: python3 tests/e2e_store.py
import json, pathlib, sys
from playwright.sync_api import sync_playwright
src = open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8').read().split('# ---------------------------------------------------------------- 1.')[0]
exec(src)
ok = lambda c, m: None if c else fail(m)
GEN = """(N) => { const D = BreathTest.D, now = Date.now(), A = []; for (let i = 0; i < N; i++) { const P = []; for (let k = 0; k < 600; k++) P.push([+(45.06 + i * 1e-4 + k * 4e-5).toFixed(6), +(7.68 + k * 5e-5).toFixed(6), 1.4]);
  A.push({ id: 'h' + i, kind: ['walk', 'bike'][i % 2], km: 2, secs: 1500, co2: .3, ts: now - (N - i) * 864e5 + 1000, steps: 2500, gain: 5, pts: P }); } D.acts = A; localStorage.setItem('breath.v1', JSON.stringify({ ...D, acts: A.slice(-150) })); }"""
def cloud(route):
    u = route.request.url
    if 'delete_my_data' in u and state['down']: return route.abort()
    body = []
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    if 'breath_schema' in u: body = '9.9.9'
    if 'delete_my_data' in u: state['deleted'] += 1; body = None
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
state = {'down': False, 'deleted': 0}
with sync_playwright() as p:
    errs = []; b, pg = new_page(p, errs, cloud); onboard(pg, 'en')
    J = pg.evaluate
    # 1. an old phone: 150 routes inside localStorage are moved to the store, nothing lost, localStorage gets small
    J(GEN, 150); pg.reload(); pg.wait_for_timeout(2500)
    size = J("localStorage.getItem('breath.v1').length"); ok(size < 400000, f'localStorage still has {size} characters')
    ok(J("BreathTest.D.acts.length") == 150 and J("BreathTest.D.acts.every((a) => a.rt && a.pts.length === 600)"), 'routes missing after moving them')
    pg.reload(); pg.wait_for_timeout(2000)
    ok(J("BreathTest.D.acts.every((a) => a.pts.length === 600 && Math.abs(a.pts[5][0] - 45.06) < .1)"), 'routes missing after the next start')
    J("BreathTest.save()"); ok(not J("localStorage.getItem('breath.v1').includes('\"pts\"')"), 'a route was written into localStorage again')
    # a part of an activity and a sum still know their route
    ok(J("BreathTest.partAct(BreathTest.D.acts[3], 0.2, 0.8).pts.length") == 600 and J("BreathTest.combineActs(BreathTest.D.acts.slice(0, 3)).pts.length") == 1800, 'shared parts lost the route')
    # 2. backup on this phone, restored on another one
    J("window.dl = null; HTMLAnchorElement.prototype.click = function () { window.dl = [this.download, this.href]; }; BreathTest.S.meSub = 'data'; BreathTest.S.screen = 'me'; BreathTest.render()")
    pg.click('[data-a=export]'); pg.wait_for_timeout(500); name = J("dl[0]"); txt = J("fetch(dl[1]).then((r) => r.text())"); f = json.loads(txt)
    ok(name.startswith('Breath-') and len(f['data']['acts']) == 150 and len(f['data']['acts'][0]['pts']) == 600, 'backup file is not complete'); ok('cloud' not in f['data'] and '"refresh"' not in txt, 'the backup carries the account key')
    J("BreathTest.S.meSub = null; BreathTest.S.detail = 'h149'; BreathTest.render()"); pg.click('[data-a=gpx]'); pg.wait_for_timeout(300); g = J("fetch(dl[1]).then((r) => r.text())")
    ok(g.count('<trkpt') == 600 and J("(s) => !new DOMParser().parseFromString(s, 'text/xml').querySelector('parsererror')", g), 'GPX file is broken')
    b2, q = new_page(p, errs, cloud); onboard(q, 'fa'); K = q.evaluate
    f['data']['acts'].append({'id': '"><img src=x onerror=window.bad=1>', 'kind': 'walk', 'km': 1, 'secs': 60, 'ts': 1}); f['data']['acts'].append({'id': 'zz', 'kind': 'constructor', 'km': 1, 'secs': 60, 'ts': 1}); f['data']['acts'][0]['title'] = '<img src=x onerror=window.bad=1>'
    fp = '/tmp/breath-restore.json'; open(fp, 'w').write(json.dumps(f)); q.set_input_files('input[type=file][accept*=json]', fp); q.wait_for_timeout(1500)
    ok(K("BreathTest.D.acts.length") == 150 and K("BreathTest.D.acts[7].pts.length") == 600, 'restore did not bring everything back')
    q.set_input_files('input[type=file][accept*=json]', fp); q.wait_for_timeout(800); ok(K("BreathTest.D.acts.length") == 150, 'restoring twice doubled the activities')
    K("BreathTest.S.detail = BreathTest.D.acts[0].id; BreathTest.render()"); q.wait_for_timeout(300); ok(not K("window.bad"), 'a backup file could run code')
    open(fp, 'w').write('hello'); q.set_input_files('input[type=file][accept*=json]', fp); q.wait_for_timeout(500); ok(K("BreathTest.D.acts.length") == 150, 'a wrong file changed something')
    # 3. rest days: the run of days waits
    K("""() => { const D = BreathTest.D, day = 864e5, now = Date.now(); D.acts = [0, 4, 5, 6].map((i) => ({ id: 's' + i, kind: 'walk', km: 1, secs: 600, co2: 0, ts: now - i * day })); D.shielded = {}; D.goalDays = {}; D.wet = {}; D.stepHist = {}; const k = (i) => { const d = new Date(now - i * day); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }; D.rests = [[k(3), k(1)]]; }""")
    ok(K("BreathApp.streak()") == 4, f'streak over rest days is {K("BreathApp.streak()")}, not 4'); K("BreathTest.D.rests = []"); ok(K("BreathApp.streak()") == 1, 'streak without rest days is wrong')
    K("BreathTest.S.detail = null; BreathTest.S.screen = 'me'; BreathTest.S.meSub = 'settings'; BreathTest.render()"); q.select_option('[data-a=rest-set]', '3'); q.wait_for_timeout(300); ok(K("BreathTest.D.rests.length") == 1, 'rest days cannot be set')
    K("BreathTest.S.meSub = null; BreathTest.S.screen = 'home'; BreathTest.render()"); check(q, 'home while resting'); q.click('[data-a=rest-off]'); q.wait_for_timeout(200); ok(q.locator('[data-a=rest-off]').count() == 0, 'rest cannot be ended')
    # 3b. a quiet day: the water in the soil, the card on Home, "I could not walk"
    for lg in ('fa', 'en', 'it', 'de', 'nl'):
        K("""(lg) => { const D = BreathTest.D, S = BreathTest.S, day = 864e5, now = Date.now(); D.lang = lg; D.rests = []; D.wet = {}; D.goalDays = {}; D.shielded = {}; D.dryOk = ''; D.soilFrom = 1; D.acts = []; S.demoSteps = -3240; const k = (i) => { const d = new Date(now); d.setDate(d.getDate() - i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
          D.stepHist = {}; for (let i = 2; i < 12; i++) D.stepHist[k(i)] = 4000; D.stepHist[k(1)] = 620; S.meSub = null; S.screen = 'home'; BreathTest.render(); }""", lg); q.wait_for_timeout(250)
        check(q, lg + ' quiet day'); ok(K("BreathApp.streak()") == 10, f'{lg} a quiet day changed the days: {K("BreathApp.streak()")}'); ok(q.locator('.dry .drops i.on').count() == 2, lg + ' water is wrong'); q.wait_for_timeout(900); q.locator('.dry').screenshot(path=f'/tmp/dry-{lg}.png')
        q.click('.dry [data-a=life]'); q.wait_for_timeout(500); check(q, lg + ' it happens'); q.screenshot(path=f'/tmp/life-{lg}.png')
        q.click('[data-a=life-set][data-v="0"]'); q.wait_for_timeout(300); ok(K("BreathApp.streak()") == 10 and q.locator('.dry').count() == 0 and K("BreathTest.D.rests.length") == 1, lg + ' yesterday did not become rest')
        q.click('.hchips [data-v=streak]'); q.wait_for_timeout(400); check(q, lg + ' water sheet'); ok(q.locator('.drops i.on').count() == 3, lg + ' rest gave no water back'); q.screenshot(path=f'/tmp/soil-{lg}.png'); q.click('[data-a=life]'); q.wait_for_timeout(200); q.click('[data-a=life-set][data-v="7"]'); q.wait_for_timeout(200); ok(q.locator('[data-a=rest-off]').count() == 1, lg + ' a week of rest was not taken'); q.click('[data-a=rest-off]'); q.wait_for_timeout(200)
    b2.close()
    # 4. "delete everything": without the server nothing is deleted, and the person is told
    J("BreathTest.S.detail = null; BreathTest.S.meSub = 'data'; BreathTest.S.screen = 'me'; BreathTest.S.confirmDel = true; BreathTest.render()"); state['down'] = True
    pg.click('[data-a=delete-yes]'); pg.wait_for_timeout(1500); ok(J("BreathTest.D.acts.length") == 150 and J("!!localStorage.getItem('breath.v1')"), 'data was deleted although the server was not reached')
    state['down'] = False; pg.click('[data-a=delete-yes]'); pg.wait_for_timeout(2500); ok(state['deleted'] == 1 and J("BreathTest.D.acts.length") == 0, 'delete did not work')
    PROBLEMS.extend(sorted(set(e for e in errs if 'ERR_FAILED' not in e))); b.close()
print('\n'.join(PROBLEMS) or 'store checks passed'); sys.exit(1 if PROBLEMS else 0)
