# 1.0.50: the admin panel, the word to everybody, who counts as a Guardian, my name on "Edit page", the small recording bar. Server rules: supabase/test/social.sql. Run: python3 tests/e2e_admin.py [folder for pictures]
import json, pathlib, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
DB = {}; NOW = '2026-12-28T10:00:00Z'
def reset(): DB.clear(); DB.update(mod=True, old=False, circle=[], friends=[], reqs=[], sent=[], news=None, prof={}, people=[{'id': 'u1', 'name': 'Sara', 'handle': 'sara', 'born': NOW, 'seen': NOW, 'mod': False, 'me': False, 'until': None, 'removed': 1}, {'id': 'me', 'name': 'Hadi', 'handle': 'hadi', 'born': NOW, 'seen': NOW, 'mod': True, 'me': True, 'until': None, 'removed': 0}])
def srv(route):
    u = route.request.url; st = 200; body = []; J = json.loads(route.request.post_data or '{}') if route.request.method == 'POST' and 'rpc/' in u else {}
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif 'breath_schema' in u: body = '9.9.9'
    elif '/rest/v1/profiles' in u and route.request.method in ('POST', 'PATCH'): d = json.loads(route.request.post_data or '{}'); DB['prof'].update(d[0] if isinstance(d, list) else d)
    elif 'page_save' in u: DB['sent'].append(('page', J)); body = None
    elif 'page_view' in u: body = {'user_id': J['uid'], 'name': DB['prof'].get('display_name', 'Hadi'), 'handle': 'hadi', 'public': False, 'bio': '', 'avatar': None, 'followers': 0, 'friends': 0, 'posts': 0, 'km': 0, 'co2': 0, 'mine': True, 'adult': True, 'moderator': DB['mod'], 'suspended_until': None}
    elif DB['old'] and ('admin_' in u or 'news_' in u): st, body = 404, {'message': 'Could not find the function'}
    elif 'admin_overview' in u: body = {'people': 41, 'new7': 6, 'today': 12, 'week': 28, 'acts7': 133, 'km7': 402, 'guarded': 9, 'posts7': 17, 'reports': 2, 'suspended': 0, 'days': [{'d': f'2026-12-{15 + i}', 'n': i % 3, 'a': (i * 5) % 13} for i in range(14)]}
    elif 'admin_people' in u: q = J['q'].lower().lstrip('@'); body = [x for x in DB['people'] if q in x['handle'] or q in x['name'].lower()]
    elif 'admin_suspend' in u: DB['sent'].append(('susp', J)); [x.update(until='2027-01-04T10:00:00Z' if J['days'] else None) for x in DB['people'] if x['id'] == J['uid']]; body = None
    elif 'admin_health' in u: body = {'server': '9.9.9', 'push_set': True, 'phones': 30, 'sent': 55, 'held': 4, 'failed': 1, 'refused': 0, 'jobs': [{'job': 'breath-tidy', 'ok': True, 'at': NOW}], 'mb': 31}
    elif 'news_send' in u: DB['sent'].append(('news', J)); DB['news'] = {'id': 'n1', 'fa': J['fa'], 'en': J['en'], 'at': NOW}; body = 41
    elif 'news_drop' in u: DB['sent'].append(('drop', J)); DB['news'] = None; body = None
    elif 'news_now' in u: body = DB['news']
    elif 'my_circle' in u: body = DB['circle']
    elif 'my_friends' in u: body = DB['friends']
    elif 'my_requests' in u: body = DB['reqs']
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang}]'; reset(); b = p.chromium.launch(); cx = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True); cx.close(); b.close()
        b, pg = new_page(p, errs, srv); onboard(pg, lang); J = pg.evaluate; w = lambda n=250: pg.wait_for_timeout(n); shot = lambda n: pg.screenshot(path=f'{OUT}/adm-{lang}-{n}.png', full_page=False) if OUT else None
        J("() => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = '25-34'; D.cloud.uid = 'me'; D.cloud.handle = 'hadi'; D.stNo = true; BreathTest.save(); }")
        # ---- the panel
        pg.click('nav [data-v=me]'); w(500); ok(pg.locator('#admCard [data-v=admin]').count() == 1, f'{tag} no way to the panel'); pg.click('#admCard [data-v=admin]'); w(700); check(pg, tag + ' panel'); shot('1')
        R = J("""async () => { const P = { phone: { model: 'X' }, app: { installed: 1798821989000 }, reminders: { daily: ['210 9:00 LOST', '101 18:00 waiting'], sitting: '60 min, 8 to 22', sitting_last: 0, log: '1798790400000|1798794000000|4|sitting: has walked\\n1798794400000|1798794400000|1|210 NOT SHOWN: notifications are off for Breath' }, ends: { list: [[1798794400000, 10, 400, 'stop com.decelio.breath']] } }; errKeep('boom from a@b.nl', 'x.js:1'); errKeep('boom from a@b.nl', 'x.js:1'); return phoneLines(P).join('\\n') + '\\n' + await fullReport(); }""")
        ok(all(k in R for k in ['water1 9:00 LOST', '(4 times) sitting: has walked', 'water1 NOT SHOWN', 'force stop', 'x2', 'step check', 'water false', 'daily walk 18:00']) and 'a@b.nl' not in R and 'hadi' not in R.lower(), f'{tag} full report: {R[:900]}'); ok(pg.locator('#admFullCard [data-a=rep-copy]').count() == 1, f'{tag} no full report')
        T = pg.inner_text('#admNow'); ok(('41' if lang == 'en' else '۴۱') in T and ('402' if lang == 'en' else '۴۰۲') in T, f'{tag} numbers {T[:120]}'); ok(pg.locator('#admNow .rbars > div').count() == 14, f'{tag} 14 days')
        ok(pg.locator('#admPpl [data-a=ad-who]').count() == 1, f'{tag} a moderator can be suspended'); pg.fill('#adQ', '@sara'); pg.click('[data-a=ad-find]'); w(); ok(pg.locator('#admPpl [data-a=ppl-open]').count() == 1, f'{tag} search')
        pg.locator('#admPpl').scroll_into_view_if_needed(); pg.click('[data-a=ad-who]'); w(100); pg.click('[data-a=ad-susp]'); w(100); ok(not DB['sent'], f'{tag} suspended without a reason'); pg.click('[data-a=ad-days][data-v="30"]'); pg.fill('#adWhy', 'spam'); check(pg, tag + ' suspend'); shot('2'); pg.click('[data-a=ad-susp]'); w(400)
        ok(DB['sent'] and DB['sent'][-1] == ('susp', {'uid': 'u1', 'days': 30, 'reason': 'spam'}), f'{tag} {DB["sent"]}'); pg.click('[data-a=ad-lift]'); w(400); ok(DB['sent'][-1][1]['days'] == 0 and pg.locator('[data-a=ad-who]').count() == 1, f'{tag} lift')
        ok(pg.locator('#admSrv .c-pink').count() == 1 and pg.locator('#admSrv .c-green').count() == 3, f'{tag} one failed notification must be seen'); pg.locator('#admSay').scroll_into_view_if_needed(); shot('3')
        n = len(DB['sent']); pg.click('[data-a=ad-send]'); w(100); ok(pg.locator('[data-a=sure-yes]').count() == 1, f'{tag} sending is not asked'); pg.click('[data-a=sure-yes]'); w(200); ok(len(DB['sent']) == n, f'{tag} an empty word went out')
        pg.fill('#adFa', 'نسخهٔ تازه آماده‌ست'); pg.fill('#adEn', 'A new version is here'); pg.click('[data-a=ad-send]'); w(100); check(pg, tag + ' sure'); pg.click('[data-a=sure-no]'); w(100); ok(len(DB['sent']) == n and pg.input_value('#adEn') == 'A new version is here', f'{tag} "no" sends or wipes the text'); pg.click('[data-a=ad-send]'); w(80); pg.click('[data-a=sure-yes]'); w(600)
        ok(DB['sent'][-1][0] == 'news' and pg.input_value('#adEn') == '' and pg.locator('[data-a=ad-drop]').count() == 1, f'{tag} the word to everybody: {DB["sent"][-1]}')
        pg.click('nav [data-v=home]'); w(400); ok(pg.locator('#newsCard').count() == 1 and ('تازه' if lang == 'fa' else 'new version') in pg.inner_text('#newsCard'), f'{tag} it is not on Home'); check(pg, tag + ' news'); shot('4'); pg.click('[data-a=news-x]', timeout=3000); w(100); J("loadNews(true)"); w(300); ok(pg.locator('#newsCard').count() == 0, f'{tag} closed, but it comes back')
        DB['old'] = True; J("BreathTest.S.adm = null"); pg.click('nav [data-v=me]'); w(300); pg.click('#admCard [data-v=admin]'); w(500); ok('schema.sql' in pg.inner_text('#admNow'), f'{tag} an older server is not explained'); check(pg, tag + ' old server'); DB['old'] = False
        DB['mod'] = False; pg.click('nav [data-v=home]'); pg.click('nav [data-v=me]'); w(500); ok(pg.locator('#admCard').count() == 0, f'{tag} everybody sees the panel'); DB['mod'] = True
        # ---- my name on "Edit page"
        pg.click('.lrow[data-a=my-page]'); w(500); pg.click('[data-a=page-edit]'); w(100); check(pg, tag + ' name'); shot('5'); pg.fill('#pgName', 'Hadi G'); pg.click('[data-a=page-pub]'); w(100); ok(pg.input_value('#pgName') == 'Hadi G', f'{tag} the switch wipes the name')
        ok(pg.input_value('#pgId') != '', f'{tag} my Breath ID is not on Edit page');
        pg.fill('#pgName', '  '); pg.click('[data-a=page-save]'); w(200); ok(pg.locator('#pgName').count() == 1 and J("BreathTest.D.profile.name") not in ('', '  '), f'{tag} an empty name was taken'); pg.fill('#pgName', 'Hadi G'); pg.click('[data-a=page-save]'); w(900)
        ok(J("BreathTest.D.profile.name") == 'Hadi G' and DB['prof'].get('display_name') == 'Hadi G', f'{tag} name not saved: {DB["prof"].get("display_name")}'); J("BreathTest.goBack()"); ok(J("BreathTest.S.screen") == 'me', f'{tag} back from my page')
        # ---- Guardians: each other's, added by hand, asked
        both = {'user_id': 'g1', 'name': 'Sara', 'role': 'member', 'week_km': 5, 'last_active': None}; fr = {'user_id': 'g1', 'name': 'Sara', 'handle': 'sara', 'guards_me': True, 'i_guard': True, 'since': NOW, 'avatar': None}; one = '1' if lang == 'en' else '۱'
        def guard(): J("BreathTest.A['tog-tab']({ dataset: { v: 'guard' } })"); pg.click('nav [data-v=home]'); w(100); J("loadPeople().then(() => loadProm(true)).then(() => { go('together'); BreathTest.S.togTab = 'guard'; BreathTest.S.guardK = 'me'; BreathTest.render(); })"); w(500)
        for server in ('new', 'old'):
            DB['circle'] = [dict(both, both_ways=True) if server == 'new' else both]; DB['friends'] = [fr] if server == 'old' else []; guard()
            ok(pg.locator('[data-a=pr-new]').count() == 1 and pg.locator('.prc [data-a=g-add]').count() == 0, f'{tag} {server}: each other\'s Guardian counts as none'); ok(one in pg.inner_text('#guardN'), f'{tag} {server} count'); ok(J("iGuardL().length") == 1, f'{tag} {server}: I guard her too'); check(pg, f'{tag} both {server}')
        shot('6'); DB['circle'] = []; DB['friends'] = []; J("BreathTest.D.guardians = [{ id: 'x1', name: 'Maman', phone: '' }]"); guard(); T = pg.inner_text('.prc'); ok('Maman' in T and one in pg.inner_text('#guardN'), f'{tag} a Guardian added by hand is not counted: {T[:80]}'); check(pg, tag + ' by hand'); shot('7')
        pg.click('nav [data-v=home]'); w(150); ok('Maman' in pg.inner_text('.wkr[data-a=wk-guard]'), f'{tag} Home says no Guardian')
        J("BreathTest.D.guardians = []"); DB['reqs'] = [{'id': 'r1', 'incoming': False, 'kind': 'guard_me', 'user_id': 'u1', 'name': 'Reza', 'handle': 'reza', 'created_at': NOW}]; guard(); ok('Reza' in pg.inner_text('.prc') and pg.locator('#guardN').count() == 0, f'{tag} the asked one is not named'); check(pg, tag + ' asked')
        # ---- the bar while recording: pulled right it is small and nothing covers the way back
        J("() => { BreathTest.openTrack('walk'); }"); w(200); J("BreathTest.trkStart()"); w(300); J("BreathTest.A['trk-close'] ? BreathTest.A['trk-close']() : trkClose()"); w(300); ok(pg.locator('.mini:not(.sm)').count() == 1, f'{tag} no bar'); shot('8')
        cd = pg.context.new_cdp_session(pg); r = pg.locator('.mini-open').bounding_box(); X, Y = r['x'] + 60, r['y'] + r['height'] / 2; Tt = lambda t, x=None, y=None: cd.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]})
        def pull(dx):
            Tt('touchStart', X, Y)
            for k in range(1, 7): Tt('touchMove', X + dx * k / 6, Y + k / 3); w(15)
            Tt('touchEnd'); w(250)
        pull(25); ok(pg.locator('.mini:not(.sm)').count() == 1 and J("BreathTest.S.screen") != 'track', f'{tag} a short pull'); pull(-90); ok(pg.locator('.mini:not(.sm)').count() == 1, f'{tag} a pull to the left'); pull(120); ok(pg.locator('.mini.sm').count() == 1, f'{tag} pulling right does not make it small')
        check(pg, tag + ' small bar'); shot('9'); J("openPerson(BreathTest.D.cloud.uid, 'x')"); w(500); shot('10'); B, m = pg.locator('[data-a=ppl-close]').bounding_box(), pg.locator('.mini.sm').bounding_box(); ok(m['y'] > B['y'] + B['height'] + 60 and m['x'] + m['width'] >= 355, f'{tag} the small bar covers the way back {B} {m}')
        J("document.elementFromPoint(%f, %f).closest('[data-a]').click()" % (B['x'] + B['width'] / 2, B['y'] + B['height'] / 2)); w(200); ok(J("!BreathTest.S.person"), f'{tag} the way back is not free'); a = pg.inner_text('#miniT'); [w(250) for _ in range(20) if pg.inner_text('#miniT') == a]; ok(pg.inner_text('#miniT') != a, f'{tag} the time stands still'); pg.click('.mini.sm'); w(150); ok(pg.locator('.mini:not(.sm)').count() == 1, f'{tag} it does not come back'); pg.click('[data-a=mini-small]'); w(100); ok(pg.locator('.mini.sm').count() == 1, f'{tag} the button for it')
        errs = [x for x in errs if '404' not in x]   # the older server was asked on purpose
        ok(not errs, f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'admin checks passed'); sys.exit(1 if PROBLEMS else 0)
