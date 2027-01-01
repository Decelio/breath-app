# 1.0.34: the virtual coffee: cup, gifts, invited friends, code and its end, old server, no net, bell, i, guide, assistant. Run: python3 tests/e2e_coffee.py [folder for pictures]
import json, pathlib, sys, datetime
from playwright.sync_api import sync_playwright
exec(open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8').read().split('# ---------------------------------------------------------------- 1.')[0])
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
ok = lambda c, m: None if c else fail(m)
class Server:
    def __init__(s): s.calls = []; s.mode = ''; s.secs = 300; s.j = {'cups': 4, 'pts': 20, 'walked': 1, 'mail': False, 'welcome': False, 'gifts': 3, 'used': 0, 'invites': [{'name': 'Mina <b>x</b>', 'done': False, 'day': 38, 'week': 90}, {'name': 'Leo', 'done': True, 'day': None, 'week': None}, {'name': 'Ali', 'done': False, 'day': None, 'week': None}]}
    def __call__(s, route):
        r = route.request; u = r.url; f = u.split('/rpc/')[-1].split('?')[0]; H = {'access-control-allow-origin': '*'}; out = []; s.calls.append(f)
        if f.startswith('coffee') and s.mode == 'net': return route.abort()
        if f.startswith('coffee') and s.mode == 'old': return route.fulfill(status=404, content_type='application/json', headers=H, body='{"message":"Could not find the function"}')
        if '/auth/' in u: out = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
        elif f == 'breath_schema': out = '9.9.9'
        elif f == 'coffee_mine': out = s.j
        elif f == 'coffee_code': out = {'code': 'BREATH1:0123456789ABCDEF0123456789ABCDEF', 'until': (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(seconds=s.secs)).isoformat()}
        elif 'notifications' in u or f == 'my_notifications' or f == 'notifs': out = [{'id': 'n1', 'type': 'coffee', 'actor': 'u7', 'actor_name': 'Mina', 'ref': None, 'read': False, 'created_at': '2026-12-24T10:00:00Z'}]
        route.fulfill(status=200, content_type='application/json', headers=H, body=json.dumps(out))
with sync_playwright() as p:
    for lang in ['en', 'fa', 'de']:
        errs = []; SV = Server(); tag = f'[{lang}]'; b, pg = new_page(p, errs, SV); onboard(pg, lang); J = pg.evaluate; w = lambda ms=350: pg.wait_for_timeout(ms); shot = lambda n: pg.screenshot(path=f'{OUT}/co-{lang}-{n}.png') if OUT else None
        Tx = lambda k, /, **v: J("([l, k, v]) => { let s = window.I18N[l][k]; for (const q in v) s = s.replace('{' + q + '}', v[q]); return s; }", [lang, k, v]); N = lambda s: s if lang != 'fa' else s.translate(str.maketrans('0123456789.', '۰۱۲۳۴۵۶۷۸۹٫')); txt = lambda: pg.inner_text('.ov')
        J("document.querySelector('[data-a=nav][data-v=me]').click()"); w(); pg.click('.lrow[data-a=coffee]'); w(500); shot(1); check(pg, tag + ' cup')
        ok(Tx('cofN', n=N('4')) in txt(), f'{tag} how many: {txt()[:200]}'); ok(Tx('cofLeft', k=N('3')) in txt(), f'{tag} what is left: {txt()[:300]}'); ok(Tx('cofNoCafe') in txt(), f'{tag} does not say that no cafe takes part')
        ok('Mina <b>x</b>' in txt(), f'{tag} a name is read as code'); ok(Tx('cofWay', a=N('3.8' if lang in ('en', 'fa') else '3,8')) in txt() and txt().count(Tx('cofInvNo')) == 2 and Tx('cofInvDone') in txt(), f'{tag} invited friends'); ok(pg.locator('.ov [data-a=cof-mail]').count() == 1, f'{tag} no way to the welcome cup')
        pg.click('.ov .ibtn[data-v=rewards]'); w(); check(pg, tag + ' i'); shot(2); J("BreathTest.goBack()"); ok(J("!!BreathTest.S.cof") is True, f'{tag} back closes two windows')
        # the code: a real QR with the text of the server, a clock, then its end and a new one
        pg.click('[data-a=cof-qr]'); w(400); shot(3); check(pg, tag + ' code'); ok(pg.locator('.ov svg[role=img] path').count() == 1 and Tx('cofNoCafe') in txt() and 'BREATH1' not in txt(), f'{tag} code page'); a = pg.inner_text('#cofLeft'); w(2100); ok(a != pg.inner_text('#cofLeft'), f'{tag} the clock stands still at {a}')
        pg.click('[data-a=cof-back]'); w(100); SV.secs = 1; pg.click('[data-a=cof-qr]'); w(1900); ok(Tx('cofQrEnd') in txt() and pg.locator('.ov svg[role=img]').count() == 0, f'{tag} an ended code stays'); SV.secs = 300; pg.click('.ov [data-a=cof-qr]'); w(400); ok(pg.locator('.ov svg[role=img]').count() == 1, f'{tag} no new code')
        J("BreathTest.goBack()"); w(100); ok(not J("!!BreathTest.S.cof"), f'{tag} back does not close it')
        # nothing yet, everything got, no server, old server
        # 1.0.40: cups are kept, day by day, also without a net; ways of a few metres are no activities
        J("() => { const D = BreathTest.D, d = Date.parse('2026-12-24T09:00:00+01:00'); D.acts = [['c1', 0, 7, 0], ['c2', 1, 4, 0], ['c3', 2, 3, 1]].map(([id, n, km, est]) => ({ id, kind: 'walk', km, secs: 4000, co2: 0, ts: d + n * 864e5, est: !!est })); BreathTest.goBack && (BreathTest.S.cof = null); BreathTest.A.coffee(); }"); w(600)
        got = J("BreathTest.cofDays().map((x) => [x.pts, x.cups])"); ok(got == [[40, 1], [70, 1]], f'{tag} coffee by day: {got}'); ok(pg.locator('.cofd .row').count() == 2 and Tx('cofKeep') in txt(), f'{tag} the days are not on the page'); check(pg, tag + ' coffee days'); shot('days')
        got = J("() => { const B = BreathTest, was = B.D.acts, d = Date.parse('2027-01-03T09:00:00+01:00'); B.D.acts = [3, 4.9, 7, 10].map((km, n) => ({ id: 'n' + n, kind: 'walk', km, secs: 4000, co2: 0, ts: d + n * 864e5 })); const r = B.cofDays().map((x) => x.cups); B.D.acts = was; return r; }"); ok(got == [2, 1, 0, 0], f'{tag} a cup within one day: {got}')
        got = J("() => { const S = BreathTest.S, was = S.coffee; S.coffee = { cups: 2, pts: 30, d: '2027-01-01' }; const a = cofNow().pts; S.coffee.d = today(); const b = cofNow().pts; S.coffee = was; return [a, b]; }"); ok(got[1] == 30 and (got[0] == 0 or J("today()") == '2027-01-01'), f'{tag} the cup of yesterday: {got}')
        SV.mode = 'net'; J("BreathTest.S.coffee = null; BreathTest.A.coffee()"); w(500); ok(Tx('cofLast') in txt() and pg.locator('.cofd .row').count() == 2, f'{tag} without a net the coffees are gone'); SV.mode = ''; J("BreathTest.goBack()"); w(100)
        got = J("[['a1766700000000', .05], ['a1766700000000', .19], ['a1766700000000', .2], ['mk3x', .04], ['mk3x', .06]].map(([id, km]) => BreathTest.tinyAct({ id, km }))"); ok(got == [True, True, False, True, False], f'{tag} too short: {got}'); J("BreathTest.D.cof = null")
        SV.j = {'cups': 0, 'pts': 0, 'walked': 0, 'mail': True, 'welcome': True, 'gifts': 0, 'used': 0, 'invites': []}; pg.click('.lrow[data-a=coffee]'); w(400); shot(4); check(pg, tag + ' empty'); ok(Tx('cofNone') in txt() and pg.locator('[data-a=cof-qr]').count() == 0 and pg.locator('.ov [data-a=cof-mail]').count() == 0, f'{tag} empty cup'); pg.click('[data-a=cof-x]')
        for m, k in (('old', 'serverOldHint'), ('net', 'netErr')): SV.mode = m; J("BreathTest.S.coffee = null"); pg.click('.lrow[data-a=coffee]'); w(500); ok(Tx(k) in txt(), f'{tag} {m}: {txt()[:120]}'); check(pg, f'{tag} {m}'); J("BreathTest.goBack()")
        SV.mode = ''; pg.click('.lrow[data-a=coffee]'); w(400); pg.click('[data-a=cof-earth]'); w(200); ok(J("BreathTest.S.screen") == 'impact', f'{tag} the page about the Earth is lost'); J("BreathTest.S.screen = 'home'; BreathTest.render()")
        # Social, people: the card; the bell; the assistant; the guide
        pg.click('[data-a=nav][data-v=together]'); w(); J("BreathTest.S.togTab = 'people'; BreathTest.render()"); w(300); check(pg, tag + ' people'); ok(pg.locator('.scr [data-a=coffee]').count() == 0, f'{tag} the cup still stands under people'); shot(5)
        J("BreathTest.S.notifs = [{ id: 'n1', type: 'coffee', actor: 'u7', actor_name: 'Mina', ref: null, read: false, created_at: new Date().toISOString() }]; BreathTest.S.bell = true; BreathTest.render()"); ok(Tx('n_coffee', name='Mina') in txt(), f'{tag} bell'); pg.click('[data-a=notif-go]'); w(300); ok(J("!!BreathTest.S.cof"), f'{tag} the bell opens nothing'); J("BreathTest.goBack()")
        J("document.querySelector('[data-a=nav][data-v=me]').click()"); w(100); J("BreathTest.S.meSub = 'guide'; BreathTest.S.gOpen = 'g6'; BreathTest.render()"); check(pg, tag + ' guide'); ok(Tx('g6P') in pg.inner_text('body'), f'{tag} guide'); shot(6)
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'Failed to load' not in e and 'ERR_FAILED' not in e); b.close()
print('\n'.join(PROBLEMS) or 'coffee checks passed'); sys.exit(1 if PROBLEMS else 0)
