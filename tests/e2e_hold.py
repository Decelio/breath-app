# 1.0.53: holding a finger on activities and people, deleting several, reserved names, the small surprises. Run: python3 tests/e2e_hold.py [folder for pictures]
import json, pathlib, sys
PICS = sys.argv[1] if len(sys.argv) > 1 else ''
SRC2 = pathlib.Path(__file__).with_name('e2e_guard.py').read_text(encoding='utf8').rsplit('with sync_playwright() as p:', 1)[0]
sys.argv = sys.argv[:1]; exec(SRC2); OUT = PICS
CALLS = []; old_cloud = gcloud
def gcloud(route):
    u = route.request.url; J = route.request.post_data or ''
    for k in ('guard_end', 'unfriend', 'person_follow', 'chat_mute', 'follow_set', 'name_free', 'set_handle', 'leave_circle'):
        if '/rpc/' + k in u: CALLS.append((k, json.loads(J or '{}')))
    body = [{'user_id': 'g1', 'name': 'Sara', 'handle': 'sara', 'guards_me': True, 'i_guard': True}, {'user_id': 'f2', 'name': 'Luca', 'handle': 'luca'}] if 'my_friends' in u else False if 'name_free' in u and 'Elon' in J else True if 'name_free' in u else None
    if 'rpc/set_handle' in u and 'breath' in J: return route.fulfill(status=400, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"name_reserved"}')
    if body is None: return old_cloud(route)
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
def hold(pg, sel, ms=650):
    r = None
    for _ in range(20):  # the page may be drawn anew at any moment: ask in one step, until it stands still
        q = pg.evaluate("(s) => { const e = document.querySelector(s); if (!e) return null; const v = e.getBoundingClientRect(); if (v.top < 90 || v.bottom > innerHeight - 110) e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; }", sel)
        if q and q == r: break
        r = q; pg.wait_for_timeout(100)
    pg.mouse.move(r['x'] + r['width'] / 2, r['y'] + min(20, r['height'] / 2)); pg.mouse.down(); pg.wait_for_timeout(ms); pg.mouse.up(); pg.wait_for_timeout(150)
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang}]'; CALLS.clear(); reset(guardian=True, theirs=['Mina']); DB['circle'][0]['both_ways'] = True; b, pg = start(p, errs, lang); J = pg.evaluate; w = lambda n=220: pg.wait_for_timeout(n); shot = lambda n: pg.screenshot(path=f'{OUT}/hold-{lang}-{n}.png') if OUT else None
        # activities
        J("() => { const D = BreathTest.D, n = Math.max(Date.now(), new Date().setHours(1, 0, 0, 1)); /* an hour ago, but never yesterday: two walks of one day are one row */ D.acts.push({ id: 'a' + (n - 36e5), kind: 'walk', km: 1.2, secs: 900, co2: 0, ts: n - 36e5, end: n - 27e5, steps: 1500, auto: true, pts: [] }); BreathTest.A.nav({ dataset: { v: 'insights' } }); BreathTest.S.hOld = 7; BreathTest.render(); }"); w()
        n0 = J("BreathTest.D.acts.length"); row = '.scr [data-a=detail]'
        hold(pg, row); check(pg, tag + ' held activity'); shot('act'); ok(pg.locator('#holdS').is_visible() and not J("BreathTest.S.detail"), f'{tag} holding opens the sheet, not the activity')
        pg.click('[data-a=hd-x]'); w(); pg.locator(row).first.click(); w(); ok(bool(J("BreathTest.S.detail")) and not J("BreathTest.S.hold"), f'{tag} an ordinary tap still opens the activity'); J("BreathTest.S.detail = null; BreathTest.render()")
        r = pg.locator(row).first.bounding_box(); pg.mouse.move(r['x'] + 60, r['y'] + 20); pg.mouse.down(); w(100); pg.mouse.move(r['x'] + 60, r['y'] - 40, steps=4); w(600); pg.mouse.up(); ok(not J("BreathTest.S.hold"), f'{tag} scrolling is not holding'); J("BreathTest.S.detail = null; BreathTest.render()")
        hold(pg, row); pg.click('#holdS [data-do=acts-del]'); w(); check(pg, tag + ' delete question'); ok(('این فعالیت' if lang == 'fa' else 'This activity') in pg.inner_text('[role=alertdialog]'), f'{tag} one activity, not several'); ok(J("BreathTest.D.acts.length") == n0, f'{tag} deleted without a question'); pg.click('[data-a=sure-no]'); w(); ok(J("BreathTest.D.acts.length") == n0, f'{tag} "no" deleted it')
        hold(pg, row); pg.click('#holdS [data-do=acts-del]'); w(); pg.click('[data-a=sure-yes]'); w(); ok(J("BreathTest.D.acts.length") == n0 - 1 and J("(BreathTest.D.autoDel || []).length") == 1, f'{tag} the activity was not deleted for good')
        hold(pg, row); pg.click('#holdS [data-do=hd-sel]'); w(); check(pg, tag + ' selecting'); ok(J("Object.keys(BreathTest.S.hSel || {}).length") >= 1 and pg.locator('.hbar [data-a=h-del]').is_visible(), f'{tag} selecting several'); shot('select')
        pg.locator('.scr [data-a=h-tog][aria-checked=false]').first.click(); w(); k = J("Object.keys(BreathTest.S.hSel).length"); n1 = J("BreathTest.D.acts.length"); pg.click('[data-a=h-del]'); w(); pg.click('[data-a=sure-yes]'); w(); ok(J("BreathTest.D.acts.length") == n1 - k and k > 1, f'{tag} several deleted together')
        hold(pg, row); pg.click('#holdS [data-do=hd-share]'); w(400); ok(bool(J("BreathTest.S.sa || BreathTest.S.share")), f'{tag} sharing from the sheet'); J("BreathTest.S.sa = null; BreathTest.S.share = null; BreathTest.render()")
        # people
        J("BreathTest.A['tog-tab']({ dataset: { v: 'people' } }); BreathTest.A.nav({ dataset: { v: 'together' } }); BreathTest.A['tog-tab']({ dataset: { v: 'people' } })"); w(500)
        hold(pg, '.scr [data-a=ppl-open][data-v=g1]'); check(pg, tag + ' held person'); shot('person'); ok([pg.locator(f'#holdS [data-do={x}]').count() for x in ('ppl-open', 'dm-open', 'hd-unf', 'hd-g1', 'hd-g2')] == [1, 1, 1, 1, 1], f'{tag} the five choices for a friend who is Guardian both ways')
        pg.click('#holdS [data-do=hd-g1]'); w(); check(pg, tag + ' one side question'); pg.click('[data-a=sure-yes]'); w(400); ok(('guard_end', {'other': 'g1', 'side': 'mine'}) in CALLS and not any(c[0] == 'leave_circle' for c in CALLS), f'{tag} only one side ends: {CALLS}')
        hold(pg, '.scr [data-a=ppl-open][data-v=f2]'); ok(pg.locator('#holdS [data-do=hd-g1], #holdS [data-do=hd-g2]').count() == 0, f'{tag} a plain friend is no Guardian'); pg.click('#holdS [data-do=hd-unf]'); w(); pg.click('[data-a=sure-yes]'); w(400); ok(any(c[0] == 'person_follow' and 'f2' in c[1].values() and False in c[1].values() for c in CALLS), f'{tag} friendship was not ended: {CALLS}')
        # reserved names
        J("BreathTest.S.person = null; BreathTest.S.pageEdit = { pub: false, bio: '', name: 'Hadi', h: 'hadi' }; BreathTest.render()"); w(); pg.fill('#pgName', 'Elon Musk'); pg.click('[data-a=page-save]'); w(300); ok(J("BreathTest.D.profile.name") != 'Elon Musk', f'{tag} a famous name was taken')
        J("BreathTest.S.toast = null"); pg.fill('#pgName', 'Hadi'); pg.fill('#pgId', 'breath'); pg.click('[data-a=page-save]'); w(400); ok(pg.locator('[role=alert]').count() == 1, f'{tag} a reserved ID is not explained'); check(pg, tag + ' reserved ID'); J("BreathTest.S.pageEdit = null; BreathTest.render()")
        # the surprises
        J("BreathTest.A.nav({ dataset: { v: 'home' } })"); w(300); r = pg.locator('.home .hh').bounding_box()
        for i in range(9): pg.mouse.click(r['x'] + 14, r['y'] + 150); w(60)
        ok(not J("BreathTest.S.egg"), f'{tag} nine taps are not ten'); pg.mouse.click(r['x'] + 14, r['y'] + 150); w(300); ok(J("BreathTest.S.egg === (eggNight() ? 8 : 1)"), f'{tag} ten taps'); check(pg, tag + ' surprise'); shot('egg'); w(1300); pg.click('[data-a=egg-x]'); w()
        hold(pg, '.home .tree', 1800); ok(J("BreathTest.S.egg") == 3 and not J("BreathTest.S.tt"), f'{tag} holding the sapling'); w(1500); pg.click('[data-a=egg-x]'); w()
        J("BreathTest.A.nav({ dataset: { v: 'me' } })"); w(300); [(pg.locator('#verT').click(), w(60)) for _ in range(7)]; w(200); ok(J("BreathTest.S.egg") == 2, f'{tag} seven taps on the version'); pg.click('[data-a=egg-x]')
        ok(not [e for e in errs if '404' not in e and '400' not in e], f'{tag} errors {errs[:3]}')
        b.close()
print('\n'.join(PROBLEMS) or 'holding checks passed'); sys.exit(1 if PROBLEMS else 0)
