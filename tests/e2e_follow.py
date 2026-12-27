# 1.0.33: pages to follow, why a page cannot be followed, the page of a tapped reminder, a tap beside a window, the planner that follows the person. Run: python3 tests/e2e_follow.py [folder for pictures]
import json, pathlib, sys
from playwright.sync_api import sync_playwright
exec(open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8').read().split('# ---------------------------------------------------------------- 1.')[0])
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
ok = lambda c, m: None if c else fail(m)
class Server:
    def __init__(s): s.calls = []; s.old = False; s.full = True; s.refuse = False; s.pub = False; s.rel = 'none'; s.guard = False; s.gg = {}
    def __call__(s, route):
        r = route.request; u = r.url; b = None; out = []; st = 200; f = u.split('/rpc/')[-1].split('?')[0]
        try: b = r.post_data_json
        except Exception: pass
        s.calls.append((f, b)); H = {'access-control-allow-origin': '*'}
        if s.old and f == 'pages_find': return route.fulfill(status=404, content_type='application/json', headers=H, body='{"message":"Could not find the function"}')
        if s.refuse and f in ('person_follow', 'group_follow'): return route.fulfill(status=400, content_type='application/json', headers=H, body='{"message":"not_public"}')
        if '/auth/' in u: out = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
        elif f == 'breath_schema': out = '9.9.9'
        elif f == 'pages_find': out = [x for x in [{'sort': 'person', 'id': 'u7', 'name': 'Mina <b>x</b>', 'handle': 'mina', 'avatar': None, 'city': None, 'followers': 3, 'i_follow': False}, {'sort': 'group', 'id': 'g2', 'name': 'Unito Riders', 'handle': None, 'avatar': None, 'city': 'Torino', 'followers': 0, 'i_follow': False}] if s.full and b['q'].lower() in (x['name'] + (x['city'] or '')).lower()]
        elif f == 'page_view': me = b['uid'] == 'me'; pub = s.pub; out = {'user_id': b['uid'], 'name': 'Hadi' if me else 'Mina', 'handle': 'mina', 'public': pub, 'mine': me, 'bio': None, 'avatar': None, 'photos': [], 'posts': 0, 'followers': 3, 'following': 0, 'km': 0, 'co2': 0, 'i_follow': s.rel in ('friend', 'follow'), 'rel': None if me else s.rel, 'friends': 3, 'can_follow': pub and not me}
        elif f == 'person_follow': s.rel = 'none' if not b['on_'] else 'follow' if s.pub or b['uid'] == 'u7x' else 'sent'; out = s.rel
        elif f == 'profile_view': out = [{'user_id': b['uid'], 'name': 'Mina', 'handle': 'mina', 'friend': s.rel == 'friend', 'guards_me': False, 'i_guard': s.guard, 'linked': True, 'week_km': 5, 'total_km': 50, 'total_pts': 300, 'total_co2': 4, 'activities': 9, 'active_days_30': 7}] if s.guard or s.rel == 'friend' else []
        elif f == 'guard_garden': out = s.gg
        elif f == 'guard_days': out = getattr(s, 'gd', None) or {'ok': False}
        elif f == 'friend_activities': out = []
        elif f == 'group_follow': out = None
        route.fulfill(status=st, content_type='application/json', headers=H, body=json.dumps(out))
# every window that lies over a page, opened the way back_checks does
BACKS = [l for l in open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8') if l.startswith("    ov = {")][0].strip()[5:]
with sync_playwright() as p:
    for lang in ['en', 'fa']:
        errs = []; SV = Server(); tag = f'[{lang}]'; b, pg = new_page(p, errs, SV); onboard(pg, lang); J = pg.evaluate; w = lambda ms=350: pg.wait_for_timeout(ms); Tx = lambda k: J(f"window.I18N['{lang}']['{k}']"); shot = lambda n: pg.screenshot(path=f'{OUT}/fo-{lang}-{n}.png') if OUT else None
        J("BreathTest.D.profile.age = '25-34'; BreathTest.save()")
        # Social, +, pages: a list, follow and stop, search, open
        pg.click('[data-a=nav][data-v=together]'); w(); pg.click('[data-a=more][data-v=tog]'); check(pg, tag + ' plus'); shot(1); pg.click('.ov [data-a=tog-tab][data-v=pages]'); w(); check(pg, tag + ' pages'); shot(2)
        ok(pg.locator('[data-a=pgs-follow]').count() == 2, f'{tag} pages: {pg.locator("[data-a=pgs-follow]").count()}'); ok(not pg.locator('.scr b b').count(), f'{tag} a name is read as code')
        pg.locator('[data-a=pgs-follow]').nth(0).click(); w(200); pg.locator('[data-a=pgs-follow]').nth(1).click(); w(200); c = dict((f, q) for f, q in SV.calls if f in ('person_follow', 'group_follow')); ok(c.get('person_follow') == {'uid': 'u7', 'on_': True} and c.get('group_follow') == {'gid': 'g2', 'on_': True}, f'{tag} followed: {c}')
        ok(J("BreathTest.S.pagesL.map((x) => x.i_follow + ' ' + x.followers).join()") == 'true 4,true 1', f'{tag} after following'); check(pg, tag + ' followed'); pg.locator('[data-a=pgs-follow]').nth(0).click(); w(200); ok([q for f, q in SV.calls if f == 'person_follow'][-1]['on_'] is False, f'{tag} cannot stop')
        SV.refuse = True; pg.locator('[data-a=pgs-follow]').nth(0).click(); w(200); ok(J("BreathTest.S.pagesL[0].i_follow === false && BreathTest.S.pagesL[0].followers === 3"), f'{tag} a refused follow stays on the screen'); SV.refuse = False
        pg.fill('#pgsQ', 'torino'); pg.keyboard.press('Enter'); w(); ok(pg.locator('[data-a=pgs-follow]').count() == 1 and pg.input_value('#pgsQ') == 'torino', f'{tag} search'); SV.full = False; pg.fill('#pgsQ', ''); pg.click('[data-a=pgs-find]'); w(); ok(Tx('pgsNone') in pg.inner_text('body'), f'{tag} empty list'); check(pg, tag + ' no pages'); SV.full = True
        SV.old = True; pg.click('[data-a=pgs-find]'); w(); ok(Tx('gpServer') in pg.inner_text('body'), f'{tag} old server'); SV.old = False; pg.click('[data-a=pgs-find]'); w()
        ok(pg.locator('.ibtn[data-v=pages]').count() == 1, f'{tag} no "i"'); pg.click('.ibtn[data-v=pages]'); check(pg, tag + ' i of pages'); J("BreathTest.goBack()")
        # a private page: friend, or friend and Guardian; both ask first, and one tap takes it back
        SV.rel = 'none'; pg.locator('[data-a=ppl-open]').first.click(); w(500); B = lambda: pg.locator('.ov [data-a=pg-follow]'); ok(B().count() == 1 and pg.locator('[data-a=pg-guard]').count() == 1, f'{tag} two choices'); ok('Mina' in pg.inner_text('.ov .mut:has-text("Mina")'), f'{tag} no explanation'); check(pg, tag + ' stranger'); shot(3)
        B().click(); w(500); ok(SV.rel == 'sent' and Tx('reqSent') in B().inner_text() and pg.locator('[data-a=pg-guard]').count() == 0, f'{tag} asked: {B().inner_text()}'); check(pg, tag + ' asked'); B().click(); w(500); ok(SV.rel == 'none' and Tx('reqFriend') in B().inner_text(), f'{tag} taken back')
        pg.click('[data-a=pg-guard]'); w(500); g = [q for f, q in SV.calls if f == 'send_request']; ok(SV.rel == 'sent' and g and g[-1] == {'to_user': 'u7', 'kind': 'guard_me'}, f'{tag} friend and Guardian: {g}')
        # a friend: page and messages, no activities; ending it asks once
        SV.rel = 'friend'; J("BreathTest.goBack()"); pg.locator('[data-a=ppl-open]').first.click(); w(500); ok(Tx('isFriend') in B().inner_text() and pg.locator('[data-a=dm-open]').count() >= 1, f'{tag} friend'); ok(pg.locator('.ov .ptabs').count() == 0 and pg.locator('[data-a=p-day]').count() == 0 and Tx('pStats') not in pg.inner_text('.ov'), f'{tag} a friend sees activities'); check(pg, tag + ' friend'); shot(4)
        B().click(); w(80); ok(SV.rel == 'friend' and pg.locator('[data-a=unf-no]').count() == 1, f'{tag} a friend is lost with one tap'); check(pg, tag + ' end it?'); pg.click('[data-a=unf-no]'); w(50); B().click(); pg.click('.ov [data-a=pg-follow][data-yes]'); w(500); ok(SV.rel == 'none', f'{tag} still a friend')
        # a Guardian: the garden over time and a word that fits
        S = lambda a, km, full=True, **k: dict(dict(days=7, full=full, active=a, quiet=7 - a, km=km, run=min(a, 3), goal=None, hit=None), **k)
        SV.guard = True; SV.rel = 'friend'; SV.gg = {'ok': True, 'full': False, 'week': {'now': S(5, 10.4), 'before': S(3, 6)}, 'month': {'now': S(18, 40), 'before': S(0, 0, False)}, 'gap': 0, 'today': False}; J("BreathTest.goBack()"); pg.locator('[data-a=ppl-open]').first.click(); w(500); ok(pg.locator('.ggt, #gLook, #gDay').count() == 0, f'{tag} the garden is open before the tap'); pg.click('[data-a=p-open]'); w(80)
        # 1.0.45: the day of somebody I guard, from a phone on which nobody opened Breath
        import datetime as dt
        iso = dt.date.today().isoformat(); at = dt.datetime.now().astimezone().replace(hour=0, minute=1).isoformat(); SV.gd = {'ok': True, 'full': True, 'kcal': True, 'steps': {iso: 2000}, 'ways': [{'kind': 'bike', 'km': 9, 'seconds': 2160, 'started_at': at, 'estimated': True}], 'at': dt.datetime.now().astimezone().isoformat()}
        def day_open(): J("BreathTest.S.gg = null; BreathTest.goBack()"); pg.locator('[data-a=ppl-open]').first.click(); w(500); pg.click('[data-a=p-open]'); w(120)
        day_open(); check(pg, tag + ' the day'); T1 = pg.inner_text('#gDay').translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٫٬', '0123456789.,')); ok('2,000' in T1 and '56' in T1 and any(x in T1 for x in ['220', '210', '230']), f'{tag} the day of a friend (36 min by bike, 2000 steps): {T1!r}'); ok(pg.locator('.gbars [data-a=gl-day]').count() == 14 and pg.locator('#gDay .gday .k-bike').count() == 1, f'{tag} the chart or the clock line')
        pg.locator('.gbars [data-a=gl-day]').first.click(); w(60); ok(pg.locator('#gDay .gday').count() == 0 and Tx('pDayNone') in pg.inner_text('#gDay') and pg.locator('#gDay [data-a=gl-day]').first.is_disabled(), f'{tag} the first of the 14 days'); check(pg, tag + ' another day')
        SV.gd = dict(SV.gd, full=False, kcal=False, steps=None); day_open(); check(pg, tag + ' the day without a yes'); T1 = pg.inner_text('#gDay'); ok(Tx('sbKcal') not in T1.split('\n') and Tx('steps') not in T1.split('\n') and Tx('glMin') in T1 and Tx('glBarsM') in pg.inner_text('.ov') and pg.locator('#gDay [data-a=gg-ask]').count() == 1, f'{tag} steps without a yes: {T1!r}')
        J("BreathTest.S.gg = null; BreathTest.goBack()"); pg.locator('[data-a=ppl-open]').first.click(); w(450); pg.click('[data-a=p-open]'); w(80); ok(pg.locator('.ggt').count() == 0, f'{tag} all numbers are open from the start'); pg.click('[data-a=gl-all]'); w(80); ok(pg.locator('#ggWord').count() == 0, f'{tag} writing is open from the start'); pg.click('[data-a=gl-word]'); w(80)
        ok(pg.locator('.ggt tbody tr').count() == 4 and '+2' in pg.inner_text('.ggt').replace('۲', '2'), f'{tag} garden: {pg.inner_text(".ggt") if pg.locator(".ggt").count() else None}'); one = pg.input_value('#ggWord'); ok('Mina' in one and one == Tx('gl_new1').replace('{name}', 'Mina'), f'{tag} word: {one}'); check(pg, tag + ' garden'); pg.locator('.ggt').scroll_into_view_if_needed(); shot(5)
        pg.click('[data-a=gg-other]'); w(50); ok(pg.input_value('#ggWord') == Tx('gl_new2').replace('{name}', 'Mina'), f'{tag} another word'); pg.fill('#ggWord', 'My own <b>words</b>'); pg.click('[data-a=gg-span][data-v=month]'); w(50); ok(pg.input_value('#ggWord') == 'My own <b>words</b>' and Tx('ggNoWas') in pg.inner_text('.ov'), f'{tag} month, or my words are lost'); check(pg, tag + ' month')
        pg.click('[data-a=gg-send]'); w(300); d = [q for f, q in SV.calls if f == 'dm_post']; ok(d and d[-1]['who'] == 'u7' and d[-1]['body'] == 'My own <b>words</b>', f'{tag} sent: {d}'); ok(Tx('ggSent') in pg.inner_text('.ov'), f'{tag} not said that it was sent'); pg.click('[data-a=gg-ask]'); w(300); ok([q for f, q in SV.calls if f == 'dm_post'][-1]['body'] == Tx('ggAskMsg'), f'{tag} asking')
        steps = lambda a: {'ok': True, 'full': True, 'kcal': True, 'steps': {(dt.date.today() - dt.timedelta(days=i)).isoformat(): n for i, n in enumerate(a)}, 'ways': [], 'at': dt.datetime.now().astimezone().isoformat()}
        for m, g, d in [('still', dict(SV.gg, gap=9, week={'now': S(0, 0), 'before': S(5, 9)}), steps([0, 0, 0] + [6000] * 11)), ('up', dict(SV.gg, full=True, week={'now': S(7, 9, goal=96, hit=6), 'before': S(7, 9)}), steps([12000] + [6000] * 13)), (None, {'ok': False}, None)]:
            SV.gg = g; SV.gd = d; J("BreathTest.S.gg = null; BreathTest.goBack()"); pg.locator('[data-a=ppl-open]').first.click(); w(450); pg.click('[data-a=p-open]'); w(60); check(pg, f'{tag} garden {m}')
            if m is None: ok(pg.locator('#ggWord, #gLook, .gbars, [data-a=gl-word]').count() == 0 and Tx('statsHidden').split('{name}')[-1].strip() in pg.inner_text('.ov'), f'{tag} what is hidden is shown'); continue
            ok(Tx('gs_' + m).replace('{name}', 'Mina') in pg.inner_text('#gLook').replace('\u2068', '').replace('\u2069', '') and Tx('gd_' + m) in pg.inner_text('#gLook'), f'{tag} the sentence for {m}: {pg.inner_text("#gLook")!r}'); pg.click('[data-a=gl-word]'); w(60); ok(pg.input_value('#ggWord') == Tx(f'gl_{m}1').replace('{name}', 'Mina'), f'{tag} the word for {m}'); check(pg, f'{tag} writing {m}'); pg.click('[data-a=gl-all]'); w(60); ok(pg.locator('.ggt').count() == 1, f'{tag} all numbers {m}'); check(pg, f'{tag} all numbers {m}')
        pg.click('.ibtn[data-v=garden]') if pg.locator('.ibtn[data-v=garden]').count() else None; J("BreathTest.S.info = 'garden'; BreathTest.render()"); check(pg, tag + ' i of the garden'); J("BreathTest.S.info = 'look'; BreathTest.render()"); check(pg, tag + ' guide in pictures'); ok(pg.locator('.gguide .gno').count() == 5, f'{tag} the guide'); J("BreathTest.S.info = null; BreathTest.goBack()"); SV.guard = False; SV.gd = None; SV.rel = 'none'
        J("BreathTest.D.profile.age = ''; BreathTest.render()"); ok(pg.locator('[data-a=edit-ob]').count() == 1, f'{tag} no age: no way to give it'); check(pg, tag + ' no age')
        J("BreathTest.D.profile.age = '13-17'; BreathTest.render()"); ok(pg.locator('[data-a=pgs-follow]').count() == 0 and pg.locator('[data-a=edit-ob]').count() == 0, f'{tag} a minor sees pages'); check(pg, tag + ' minor'); J("BreathTest.D.profile.age = '25-34'; BreathTest.render()")
        SV.pub = True; pg.locator('[data-a=ppl-open]').first.click(); w(500); B().click(); w(500); ok(SV.rel == 'follow' and Tx('isFriend') in B().inner_text(), f'{tag} public page'); check(pg, tag + ' public page'); J("BreathTest.goBack()"); SV.pub = False; SV.rel = 'none'
        # somebody asks to be my friend: page only, or activities too; and the switch for steps and goal
        J("() => { const T = BreathTest; T.S.togTab = 'people'; T.S.friends = []; T.S.reqs = [{ id: 'r5', other: 'u9', name: 'Leo', handle: 'leo', kind: 'friend', incoming: true }]; T.render(); }"); check(pg, tag + ' request'); ok(pg.locator('[data-a=req-yes]').count() == 2, f'{tag} answers: {pg.locator("[data-a=req-yes]").count()}'); pg.click('[data-a=req-yes][data-g=u9]'); w(400); ok([q for f, q in SV.calls if f == 'answer_request'][-1] == {'id': 'r5', 'accept': True} and [q for f, q in SV.calls if f == 'send_request'][-1] == {'to_user': 'u9', 'kind': 'guard_me'}, f'{tag} accepted as Guardian')
        J("BreathTest.S.togTab = 'guard'; BreathTest.render()"); ok(not J("!!BreathTest.D.settings.sees.garden"), f'{tag} steps are open from the start'); pg.click('[data-a=sees-garden]'); w(300); ok([q for f, q in SV.calls if f == 'set_guard_full'][-1] == {'on_': True}, f'{tag} the switch is not sent'); check(pg, tag + ' people')
        J("document.querySelector('[data-a=nav][data-v=me]').click()"); pg.locator('[data-a=my-page]').first.click(); w(500); ok(Tx('fwMine') in pg.inner_text('body'), f'{tag} my private page says nothing'); check(pg, tag + ' my page'); J("BreathTest.goBack()")
        # a tapped reminder opens its page: do it, later, not today, off, all reminders
        SET = {4242: 'moveOn', 101: 'remind', 102: 'soilNote', 210: 'water'}
        for i, k in SET.items():
            J(f"BreathTest.D.settings.{k} = true; BreathTest.S.screen = 'home'; BreathTest.render(); BreathTest.onLink('breath://open?care={i}')"); w(60); ok(pg.locator('[data-a=later-x]').count() >= 1 and pg.locator('[data-a=later-go]').count() == 4, f'{tag} reminder {i} opened nothing'); check(pg, f'{tag} reminder {i}'); shot(f'r{i}')
            for v in ('15', '60', 'day'): J(f"BreathTest.onLink('breath://open?care={i}')"); pg.click(f'[data-a=later-go][data-v="{v}"]'); w(60); ok(not J("BreathTest.S.later") and J(f"BreathTest.D.settings.{k}") is True, f'{tag} reminder {i}: {v}')
            J(f"BreathTest.onLink('breath://open?care={i}')"); pg.click('[data-a=later-go][data-v=off]'); w(60); ok(J(f"BreathTest.D.settings.{k}") is False, f'{tag} reminder {i} is not off')
        J("BreathTest.onLink('breath://open?care=210')"); n = J("BreathTest.D.care && BreathTest.D.care.w || 0"); pg.click('[data-a=later-drank]'); w(60); ok(not J("BreathTest.S.later"), f'{tag} drank'); J("BreathTest.onLink('breath://open?care=4242')"); pg.click('[data-a=later-set]'); w(80); ok(J("BreathTest.S.screen") == 'me' and J("BreathTest.S.meSub") == 'settings', f'{tag} all reminders'); check(pg, tag + ' reminders')
        J("BreathTest.onLink('breath://open?care=4242')"); pg.click('.ibtn[data-v=later]'); check(pg, tag + ' i of the reminder'); J("BreathTest.goBack(); BreathTest.goBack()"); J("BreathTest.onLink('breath://open?care=4242')"); pg.click('[data-a=later-walk]'); w(200); ok(J("BreathTest.S.screen") == 'track', f'{tag} walk now'); J("BreathTest.S.trk = null; BreathTest.S.screen = 'home'; BreathTest.render()")
        # a tap beside a window closes it, and only it; written words ask for a second tap
        if lang in ('en', 'fa'):
            J("() => { const T = BreathTest; T.D.acts = [{ id: 'b1', kind: 'walk', km: 2, secs: 1500, co2: .3, ts: Date.now(), pts: [], steps: 2600 }]; T.save(); T.render(); }"); ov = eval(BACKS); ov.update({'later': 'S.later = 4242', 'life': 'S.life = 1', 'cheer': "S.cheerFor = 'u7'", 'repDlg': "S.rep = { target: 'post', id: 'x' }", 'chNew': None}); n = 0
            for k, js in ov.items():
                if not js: continue
                J("(js) => { const T = BreathTest, S = T.S; new Function('S', js)(S); T.render(); }", js); w(30); o = J("(() => { const o = [...document.querySelectorAll('.ov')].pop(); if (!o) return null; const c = getComputedStyle(o).backgroundColor.match(/[\\d.]+/g), r = o.firstElementChild.getBoundingClientRect(); return { half: c.length > 3 && +c[3] < 0.9, top: r.top, n: document.querySelectorAll('.ov').length }; })()")
                if not o: fail(f'{tag} {k} did not open'); continue
                if o['half'] and k != 'breathe':   # breathing fills the whole screen
                    if o['top'] < 12: fail(f'{tag} {k}: no room beside the window ({o["top"]})')
                    n += 1; pg.mouse.click(200, 5); w(30); ok(pg.locator('.ov').count() == o['n'] - 1, f'{tag} {k}: a tap beside it did not close it')
                while pg.locator('.ov').count() and J("BreathTest.goBack()") == 'closed': pass
            ok(n >= 9, f'{tag} only {n} windows were tried')
            J("BreathTest.S.info = 'earth'; BreathTest.S.why = 'co2'; BreathTest.render()"); pg.mouse.click(200, 5); w(30); ok(pg.locator('.ov').count() == 1, f'{tag} one tap closed two windows'); J("BreathTest.goBack()")
            J("BreathTest.S.pageEdit = { pub: false, bio: '' }; BreathTest.render()"); pg.fill('#pgBio', 'I love walking'); pg.mouse.click(200, 5); w(50); ok(pg.locator('#pgBio').count() == 1 and pg.input_value('#pgBio') == 'I love walking', f'{tag} written words are gone after one tap'); pg.mouse.click(200, 5); w(50); ok(pg.locator('#pgBio').count() == 0, f'{tag} the second tap does not close')
            J("BreathTest.S.info = 'earth'; BreathTest.render()"); pg.locator('.ov h3').first.click(); w(30); ok(pg.locator('.ov').count() == 1, f'{tag} a tap inside closes the window'); J("BreathTest.goBack()")
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'Failed to load' not in e and 'ERR_FAILED' not in e); b.close()
print('\n'.join(PROBLEMS) or 'follow checks passed'); sys.exit(1 if PROBLEMS else 0)
