# 1.0.32: the page of a group, group against group, rankings of groups, cities and countries; the chart while choosing days; step check; guide. Run: python3 tests/e2e_groups.py [folder for pictures]
import json, pathlib, sys, re, datetime
from playwright.sync_api import sync_playwright
exec(open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8').read().split('# ---------------------------------------------------------------- 1.')[0])
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
ok = lambda c, m: None if c else fail(m)
PIC = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
now = lambda d=0: (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=d)).isoformat()
class Server:
    def __init__(s): s.calls = []; s.page = False; s.follow = False; s.duel = None; s.old = False; s.place = None
    def grp(s): return {'id': 'g1', 'name': 'Polito <b>Walkers</b>', 'about': 'We walk on Sundays', 'visibility': 'public', 'role': 'owner', 'members': 5, 'last_message': None, 'is_page': s.page, 'avatar': None, 'city': 'Torino', 'country': 'IT'}
    def __call__(s, route):
        r = route.request; u = r.url; b = None; st = 200; out = []; f = u.split('/rpc/')[-1].split('?')[0]
        try: b = r.post_data_json
        except Exception: pass
        s.calls.append((f, b))
        side = lambda i, n, per, km, mine: {'id': i, 'name': n, 'avatar': None, 'n': 5, 'km': km, 'per': per, 'mine': mine}
        if s.old and f in ('group_page', 'group_board', 'duels', 'place_board'): return route.fulfill(status=404, content_type='application/json', headers={'access-control-allow-origin': '*'}, body='{"message":"Could not find the function"}')
        if 'photon' in u: out = {'features': [{'properties': {'name': 'Torino', 'state': 'Piemonte', 'countrycode': 'IT'}}, {'properties': {'name': 'Torino <i>x</i>', 'countrycode': 'IT'}}, {'properties': {'name': 'Nowhere'}}]}
        elif '/auth/' in u: out = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
        elif f == 'breath_schema': out = '9.9.9'
        elif f == 'my_groups': out = [s.grp()]
        elif f == 'group_members_list': out = [{'user_id': 'me', 'name': 'Hadi', 'handle': 'hadi', 'role': 'owner'}, {'user_id': 'u2', 'name': 'Sara', 'handle': 'sara', 'role': 'member'}]
        elif f == 'group_link': out = 'ABCD2345'
        elif f == 'group_rank': out = [{'user_id': 'me', 'name': 'Hadi', 'km': 12.4, 'me': True}, {'user_id': 'u2', 'name': 'Sara', 'km': 9, 'me': False}]
        elif f == 'group_page': own = b['gid'] == 'g1'; out = {'id': b['gid'], 'name': s.grp()['name'] if own else 'Unito Riders', 'about': 'x', 'avatar': PIC if not own else None, 'city': 'Torino', 'country': 'IT', 'page': s.page if own else True, 'open': True, 'role': 'owner' if own else None, 'members': 5, 'followers': 7, 'i_follow': s.follow, 'can_follow': not own, 'week_km': 40, 'month_km': 163.5, 'per': 32.7, 'co2': 27.8, 'can_page': own}
        elif f == 'group_page_posts': out = [{'id': 'p1', 'author': None, 'name': 'Unito Riders', 'group_id': b['gid'], 'page': True, 'page_avatar': PIC, 'visibility': 'friends', 'body': 'Sunday ride', 'created_at': now(-3), 'cheers': 3, 'comments': 0, 'can_react': True, 'mine': False}]
        elif f == 'group_page_save': s.page = b['page']; out = None
        elif f == 'group_follow': s.follow = b['on_']; out = None
        elif f == 'group_find': out = [{'id': 'g2', 'name': 'Unito Riders', 'avatar': PIC, 'city': 'Torino', 'country': 'IT', 'members': 8, 'role': None}]
        elif f == 'duel_new': s.duel = 'asked'; out = 'd1'
        elif f == 'duel_answer': s.duel = 'on' if b['yes'] else None; out = None
        elif f == 'duels': out = [{'id': 'd1', 'title': 'Derby', 'kind': 'walk', 'days': 7, 'status': s.duel, 'starts_at': now(-1), 'ends_at': now(6) if s.duel == 'on' else None, 'over': False, 'a': side('g1', 'Polito', 4.2, 21, True), 'b': side('g2', 'Unito Riders', 3.1, 24.8, False), 'can_answer': s.duel == 'asked', 'can_cancel': False}] if s.duel else []
        elif f == 'group_board': out = [{'id': 'g2', 'name': 'Unito Riders', 'avatar': PIC, 'city': 'Torino', 'country': 'IT', 'members': 8, 'km': 90, 'per': 11.3, 'mine': False}, {'id': 'g1', 'name': 'Polito', 'avatar': None, 'city': 'Torino', 'country': 'IT', 'members': 5, 'km': 50, 'per': 10, 'mine': True}]
        elif f == 'place_board': out = [{'place': 'Torino' if b['scope'] == 'city' else 'IT', 'country': 'IT', 'people': 12, 'km': 220, 'per': 18.3, 'mine': True}, {'place': 'Utrecht' if b['scope'] == 'city' else 'NL', 'country': 'NL', 'people': 9, 'km': 100, 'per': 11.1, 'mine': False}]
        elif f == 'set_place': s.place = (b['city'], b['country']); out = None
        elif f == 'post_new': out = 'p9'
        route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(out))
with sync_playwright() as p:
    for lang in ['en', 'fa', 'nl']:
        errs = []; SV = Server(); tag = f'[{lang}]'; b, pg = new_page(p, errs, SV); onboard(pg, lang); J = pg.evaluate; pg.context.route(re.compile('photon'), SV); shot = lambda n: pg.screenshot(path=f'{OUT}/grp-{lang}-{n}.png') if OUT else None; w = lambda ms=350: pg.wait_for_timeout(ms); Tx = lambda k: J("(k) => window.I18N[window.BreathTest.D.lang][k]", k); J("Planner.gap = 0; BreathTest.D.settings.ttOff = true")
        # my group has no page yet: make one, with a city from the list
        J("BreathTest.S.screen = 'together'; BreathTest.S.togTab = 'groups'; BreathTest.render()"); J("BreathTest.loadGroups()"); w(); check(pg, tag + ' groups'); J("BreathTest.gpOpen('g1')"); w(); check(pg, tag + ' no page yet'); pg.click('[data-a=gp-edit]'); w(150); check(pg, tag + ' edit page')
        pg.fill('#gpeAbout', 'Every Sunday'); pg.click('[data-a=city-x]'); w(100); ok(pg.input_value('#gpeAbout') == 'Every Sunday', f'{tag} the text is lost'); pg.fill('#cityQ', 'tor'); pg.click('[data-a=city-go]'); w(); ok(pg.locator('[data-a=city-set]').count() == 2, f'{tag} cities'); check(pg, tag + ' cities'); pg.locator('[data-a=city-set]').first.click(); w(100); pg.click('[data-a=gpe-save]'); w(500)
        sv = [c[1] for c in SV.calls if c[0] == 'group_page_save'][-1]; ok(sv['page'] and sv['city'] == 'Torino' and sv['country'] == 'IT' and sv['about'] == 'Every Sunday', f'{tag} saved: {sv}'); check(pg, tag + ' my page'); shot(1); ok(not J("!!document.querySelector('.ov h2 b')"), f'{tag} a group name became HTML')
        # an admin posts as the page
        pg.click('[data-a=gp-post]'); w(400); ok(pg.input_value('#postTo') == 'g1|page', f'{tag} posts as {pg.input_value("#postTo")}'); check(pg, tag + ' post'); pg.fill('#postBody', 'Hello'); pg.click('[data-a=post-send]'); w(600); po = [c[1] for c in SV.calls if c[0] == 'post_new']; ok(po and (po[-1].get('p') or po[-1]).get('as_page') is True, f'{tag} not posted as the page: {po}'); ok(pg.locator('[data-a=gp-edit]').count() == 1, f'{tag} not back on the page')
        # challenge another group, they accept
        pg.click('[data-a=duel-new]'); w(200); pg.fill('#duTitle', 'Derby'); pg.fill('#duQ', 'unito'); pg.click('[data-a=duel-find]'); w(); pg.click('[data-a=duel-pick]'); w(80); pg.click('[data-a=duel-set][data-f=kind][data-v=walk]'); check(pg, tag + ' challenge a group'); shot(2); pg.click('[data-a=duel-send]'); w(500); du = [c[1] for c in SV.calls if c[0] == 'duel_new'][-1]; ok(du == {'mine': 'g1', 'other': 'g2', 'title': 'Derby', 'kind': 'walk', 'days': 7}, f'{tag} challenge: {du}')
        check(pg, tag + ' asked'); pg.locator('.ov [data-a=duel-yes]').first.click(); w(600); check(pg, tag + ' running'); pg.locator('.ov .dside').first.scroll_into_view_if_needed(); shot(3); ok(pg.locator('.dside.win').count() >= 1, f'{tag} nobody leads')
        # a page of others
        J("BreathTest.gpOpen('g2')"); w(); ok(pg.locator('[data-a=gp-edit]').count() == 0, f'{tag} strangers may edit'); pg.click('[data-a=gp-follow]'); w(200); ok(SV.follow, f'{tag} not followed'); check(pg, tag + ' page of others'); shot(4); ok(J("BreathTest.goBack()") == 'closed' and pg.locator('.gav.big').count() == 0, f'{tag} back does not close the page')
        J("BreathTest.S.screen = 'together'; BreathTest.S.togTab = 'ranks'; BreathTest.render(); BreathTest.loadDuels()"); w(); check(pg, tag + ' challenges'); J("BreathTest.S.togTab = 'groups'; BreathTest.S.group = 'g1'; BreathTest.S.gTab = 'rank'; BreathTest.render()"); pg.click('[data-a=g-tab][data-v=rank]'); w(); check(pg, tag + ' week in the group'); J("BreathTest.goBack()")
        # rankings
        J("BreathTest.S.screen = 'insights'; BreathTest.S.insTab = 'ranks'; BreathTest.render()")
        for k in ('groups', 'cities', 'countries'): pg.click(f'[data-a=rk-tab][data-v={k}]'); w(); check(pg, f'{tag} ranking {k}'); ok(pg.locator('.rkr').count() == 2, f'{tag} ranking {k} is empty'); shot('rk-' + k)
        pg.click('[data-a=place-open]'); w(100); pg.fill('#cityQ', 'torino'); pg.keyboard.press('Enter'); w(); pg.locator('[data-a=city-set]').first.click(); check(pg, tag + ' my city'); pg.click('[data-a=place-save]'); w(400); ok(SV.place == ('Torino', 'IT'), f'{tag} my city: {SV.place}'); pg.click('[data-a=rk-tab][data-v=groups]'); w(200); pg.click('[data-a=rk-area][data-v=city]'); w(); bd = [c[1] for c in SV.calls if c[0] == 'group_board'][-1]; ok(bd['cty'] == 'Torino' and bd['ctry'] == 'IT', f'{tag} ranking of my city: {bd}'); check(pg, tag + ' in my city')
        # how far a ranking looks back (1.0.64): 7, 30, 90, 365 days; "last 30 days" says what it is; an older server is not asked for more than it can
        ask = lambda f: [c[1] for c in SV.calls if c[0] == f][-1]['days']; R4 = '.scr [data-a=rk-range]'; ok([pg.locator(R4).nth(i).inner_text() for i in range(pg.locator(R4).count())] == [Tx(k) for k in ('week', 'rk30', 'rk90', 'rk365')], f'{tag} the four spans')
        for v, d in (('m3', 90), ('year', 365), ('month', 30)): pg.click(f'{R4}[data-v={v}]'); w(); ok(ask('group_board') == d and pg.get_attribute(f'{R4}[data-v={v}]', 'aria-pressed') == 'true', f'{tag} groups {v}: {ask("group_board")}'); check(pg, f'{tag} groups {v}')
        pg.click('[data-a=rk-tab][data-v=cities]'); w(); pg.click(f'{R4}[data-v=year]'); w(); ok(ask('place_board') == 365, f'{tag} cities of a year'); pg.click('[data-a=rk-tab][data-v=people]'); w(); ok(ask('board') == 365, f'{tag} people of a year'); check(pg, tag + ' people of a year'); shot('rk-year')
        J("() => { const C = Cloud.board; Cloud.board = (d) => new Promise((r) => setTimeout(() => r([{ name: 'D' + d, km: 9, pts: 9, is_me: false }]), d > 300 ? 500 : 20)); BreathTest.A.range({ dataset: { v: 'year' } }); BreathTest.A.range({ dataset: { v: 'week' } }); window.boardWas = C; }"); w(800); ok('D7' in pg.inner_text('.scr') and 'D365' not in pg.inner_text('.scr'), f'{tag} a late answer of the year lands under the week')
        J("() => { Cloud.board = window.boardWas; BreathTest.S.range = 'year'; BreathTest.S.serverOld = true; BreathTest.render(); }"); ok(pg.locator('.scr [data-a=range]').count() == 2 and pg.get_attribute('.scr [data-a=range][data-v=month]', 'aria-pressed') == 'true', f'{tag} an older server is asked for a year'); J("() => { BreathTest.S.serverOld = false; BreathTest.S.range = 'week'; BreathTest.render(); }")
        # the chart while choosing: activities and days with steps only
        J("""() => { const D = BreathTest.D; for (const [i, k, km] of [[1, 'walk', 2], [2, 'bike', 6], [4, 'walk', 1]]) D.acts.push({ id: 'h' + i, kind: k, km, secs: km * 700, co2: 0, ts: Date.now() - i * 864e5, end: Date.now() - i * 864e5 }); D.stepHist[BreathTest.daysAgo(3)] = 5400; D.stepHist[BreathTest.daysAgo(1)] = 7000; BreathTest.S.insTab = 'history'; BreathTest.render(); }""")
        pg.locator('[data-a=h-sel]').first.click(); w(80); check(pg, tag + ' choose'); D1 = J("[1, 2, 3].map((i) => BreathTest.daysAgo(i))"); [pg.click(f'[data-a=h-day][data-v="{d}"]') for d in D1]; w(80); H = lambda: J("[...document.querySelectorAll('.hpick .rbars > div > div')].map((e) => Math.round(e.offsetHeight))"); x = H(); ok(len(x) == 3 and max(x) > 80 and x[0] == 0, f'{tag} chart of km: {x}'); check(pg, tag + ' chart'); shot(5)
        pg.click('[data-a=h-met][data-v=steps]'); w(80); x = H(); ok(len(x) == 3 and x[0] > 60 and x[2] > 80, f'{tag} chart of steps: {x}'); ok(pg.locator('.hpick').is_visible() and pg.locator('.hpick').bounding_box()['y'] < 420, f'{tag} the chart is not at the top'); shot(6); pg.click('[data-a=h-map]'); w(200); check(pg, tag + ' on the map'); ok(J("document.querySelector('.rbars').getBoundingClientRect().top < document.getElementById('allMap').getBoundingClientRect().top"), f'{tag} the chart is under the map')
        # step check, guide
        J("BreathTest.S.screen = 'me'; BreathTest.S.stepDiag = { days: { [BreathTest.daysAgo(1)]: 7000 }, seen: { [BreathTest.daysAgo(1)]: { n: 40, g: 15 }, [BreathTest.daysAgo(2)]: { n: 3, g: 620 } }, first: Date.now() - 5e8, last: Date.now(), raw: 123456, boot: 7, rejected: 1 }; BreathTest.S.meSub = 'steps'; BreathTest.render()"); check(pg, tag + ' step check'); shot(7); ok('longest sleep 620' in J("BreathTest.stepReport()"), f'{tag} report')
        J("BreathTest.S.meSub = 'guide'; BreathTest.render()"); check(pg, tag + ' guide'); shot(8); n = pg.locator('[data-a=g-tog]').count()
        for i in range(n): pg.locator('[data-a=g-tog]').nth(i).click(); w(40); check(pg, f'{tag} guide {i + 1}')
        # a server that has not been updated says so
        SV.old = True; J("BreathTest.S.screen = 'insights'; BreathTest.S.insTab = 'ranks'; BreathTest.render()"); pg.click('[data-a=rk-tab][data-v=cities]'); w(300); ok(Tx('gpServer') in pg.inner_text('body'), f'{tag} an old server is not explained')
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'Failed to load' not in e and 'ERR_FAILED' not in e); b.close()
print('\n'.join(PROBLEMS) or 'group checks passed'); sys.exit(1 if PROBLEMS else 0)
