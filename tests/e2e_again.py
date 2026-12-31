# 1.0.59: Breath is removed from the phone, installed again and signed in: nothing of the account may be lost or overwritten, and what cannot come back is said (his report of 2026-12-31).
# Also: the four tabs of Social, explore, the bell of a friend, removed posts, the code for the e-mail address, the new surprises. The server is invented here and remembers. Run: python3 tests/e2e_again.py [folder for pictures]
import base64, datetime, json, pathlib, re, sys
P = pathlib.Path(__file__).with_name('e2e_guard.py'); OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
exec(P.read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0].replace('__file__', repr(str(P)))); OUT = OUTDIR
JPG = base64.b64decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=')
iso = lambda days, h=0: (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days, hours=h)).isoformat()
ROUTE = [[[45.05 + i * 1e-4, 7.67 + i * 1e-4] for i in range(40)]]
def post(i, author, name, vis='friends', d=1, **k): return dict({'id': i, 'author': author, 'name': name, 'handle': name.lower(), 'kind': 'walk', 'km': 2.4, 'seconds': 1700, 'co2_kg': .2, 'route': ROUTE, 'photos': None, 'photo': None, 'extra': {}, 'body': 'post ' + i, 'created_at': iso(d), 'visibility': vis, 'mine': author == 'me', 'cheers': 0, 'comments': 0, 'reshares': 0, 'can_react': True, 'group_id': None, 'page': False}, **k)
W = {}
def fresh(): W.clear(); W.update(prof={'display_name': 'Hadi', 'age_band': '25-34', 'goal_steps': 7000, 'avatar': None, 'phone': None, 'avatar_vis': 'friends', 'stats_vis': 'friends', 'phone_vis': 'nobody', 'share_km': False, 'share_last': True, 'searchable': False, 'show_on_board': False, 'shares_circle': True, 'offers_support': False, 'wants_support': False, 'city': None, 'country': None, 'guard_full': True, 'terms_v': re.search(r"TERMS_V = '([^']+)'", (pathlib.Path(P).parent.parent / 'www/app/16n-play.js').read_text(encoding='utf8')).group(1)},
    acts=[{'client_id': f'w{i}', 'kind': 'walk', 'km': 2.4 if i == 1 else 1 + i / 10, 'seconds': 1700 if i == 1 else 900 + i, 'co2_kg': .2, 'elevation_gain_m': 0, 'started_at': iso(i + 1), 'estimated': False} for i in range(8)], posts=[post(f'p{i}', 'me', 'Hadi', d=1 + i, km=2.4 if i == 0 else 9) for i in range(6)], gone=[], bells=[], ups=[], photos=['me/a1.jpg', 'me/a2.jpg'], sentPics=None, mail=[], ok='', postsErr=False, explore=[post(f'x{i}', f'u{i}', f'Person{i}', 'public', i) for i in range(5)], notifs=[{'id': 'n1', 'type': 'promise_ok', 'actor': 'g1', 'actor_name': 'Sara', 'ref': None, 'read': True, 'created_at': iso(0, 2)}])
FR = [{'user_id': i, 'name': n, 'handle': n.lower(), 'guards_me': i == 'g1', 'i_guard': False, 'since': iso(9), 'avatar': None} for i, n in [('g1', 'Sara'), ('f2', 'Arezou'), ('f3', 'Matteo Bianchi'), ('f4', 'Lena')]]
def srv(route):
    r = route.request; u = r.url; m = r.method; b = None; st = 200
    try: j = json.loads(r.post_data or '{}')
    except Exception: j = {}
    cut = lambda k: u.split('/rpc/')[1].split('?')[0] == k if '/rpc/' in u else False
    if '/storage/v1/object/' in u: return route.fulfill(status=200, content_type='image/jpeg', headers={'access-control-allow-origin': '*'}, body=JPG)
    if '/auth/v1/recover' in u: W['mail'].append(j['email']); b = {}
    elif '/auth/v1/verify' in u: st, b = (200, {'access_token': 'x', 'user': {'id': 'me', 'email': j['email']}}) if j['token'] == '12345678' else (403, {'error_code': 'otp_expired', 'msg': 'no'})
    elif '/auth/v1/user' in u: W['ok'] = j.get('data', {}).get('mail_ok', W['ok']); W['ups'].append(j); b = {'id': 'me', 'email': j.get('email', 'hadi@example.com')}
    elif '/auth/' in u: b = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me', 'email': 'hadi@example.com', 'user_metadata': {'mail_ok': W['ok']}}}
    elif '/rest/v1/profiles' in u and m == 'GET': b = [W['prof']]
    elif '/rest/v1/profiles' in u: W['ups'].append(j[0]); b = [{'invite_code': 'ABCD2345', 'handle': 'hadi.1'}]
    elif '/rest/v1/activities' in u and m == 'GET': b = W['acts']
    elif '/rest/v1/daily_steps' in u and m == 'GET': b = [{'day': day(-1), 'steps': 6400}]
    elif cut('page_photos_set'): W['sentPics'] = j['paths']; b = None
    elif cut('page_view'): b = {'user_id': j['uid'], 'name': 'Hadi' if j['uid'] == 'me' else 'Arezou', 'handle': 'hadi', 'public': False, 'mine': j['uid'] == 'me', 'photos': W['photos'] if j['uid'] == 'me' else [], 'posts': len(W['posts']) if j['uid'] == 'me' else 2, 'friends': 4, 'km': 0, 'co2': 0, 'rel': 'friend'}
    elif cut('page_posts'): st, b = (500, {'message': 'x'}) if W['postsErr'] else (200, [] if j.get('before') else W['posts'] if j['uid'] == 'me' else [post('q1', j['uid'], 'Arezou'), post('q2', j['uid'], 'Arezou')])
    elif cut('feed2'): b = [] if j.get('before') else [post('q1', 'f2', 'Arezou')] + W['posts']
    elif cut('explore'): b = [] if j.get('before') else W['explore']
    elif cut('my_counts'): b = {'posts': len(W['posts']), 'acts': len(W['acts']), 'friends': 4, 'steps': 1, 'guards': 1}
    elif cut('posts_removed'): b = [dict(id=x['id'], kind='walk', km=x['km'], body=x['body'], photo=None, created_at=x['created_at'], deleted_at=iso(0), days=30) for x in W['gone']]
    elif cut('post_delete'): W['gone'] += [x for x in W['posts'] if x['id'] == j['id']]; W['posts'] = [x for x in W['posts'] if x['id'] != j['id']]; b = None
    elif cut('post_restore'): W['posts'] += [x for x in W['gone'] if x['id'] == j['id']]; W['gone'] = [x for x in W['gone'] if x['id'] != j['id']]; b = None
    elif cut('post_bell'):
        if j['on_'] is True: W['bells'].append(j['uid'])
        if j['on_'] is False: W['bells'].remove(j['uid'])
        b = j['uid'] in W['bells']
    elif cut('my_friends'): b = FR
    elif cut('profile_view'): b = [{'user_id': j['uid'], 'name': 'Arezou', 'handle': 'arezou', 'friend': True, 'guards_me': False, 'i_guard': False, 'linked': True}]
    elif cut('my_notifications'): b = W['notifs']
    elif cut('my_requests'): b = [{'id': 'r1', 'other': 'z1', 'name': 'Leo', 'handle': 'leo', 'kind': 'friend', 'incoming': True}]
    elif cut('dm_chats'): b = [{'other': 'f3', 'name': 'Matteo Bianchi', 'handle': 'matteo', 'last_at': iso(0, 3), 'last_kind': 'text', 'last_body': 'Shall we walk?', 'unread': 2, 'last_mine': False}]
    elif cut('group_chats'): b = [{'id': 'gr1', 'name': 'Polito walkers', 'members': 12, 'last_at': iso(0, 9), 'last_kind': 'text', 'last_body': 'Saturday!', 'last_name': 'Lena', 'unread': 0}]
    elif cut('search_people'): b = [{'user_id': 'f2', 'name': 'Arezou', 'handle': 'arezou', 'relation': 'friend'}, {'user_id': 'n7', 'name': 'Arezo K', 'handle': 'arezo.k', 'relation': 'none'}]
    elif cut('pages_find'): b = [{'sort': 'group', 'id': 'gr9', 'name': 'Torino a piedi', 'handle': None, 'avatar': None, 'city': 'Torino', 'followers': 30, 'i_follow': False}]
    elif cut('board'): b = [{'name': n, 'is_me': n == 'x', 'pts': k, 'km': k / 10} for n, k in [('Sara', 300), ('x', 210), ('Lena', 90)]]
    elif cut('group_find'): b = [{'id': 'gr9', 'name': 'Torino a piedi', 'city': 'Torino', 'members': 30}]
    elif cut('place_board'): b = [{'place': 'Torino', 'country': 'IT', 'people': 12, 'per': 9.4, 'km': 113, 'mine': True}, {'place': 'Milano', 'country': 'IT', 'people': 9, 'per': 7, 'km': 63, 'mine': False}]
    elif cut('group_board'): b = [{'id': 'gr9', 'name': 'Torino a piedi', 'city': 'Torino', 'members': 30, 'per': 8, 'km': 240}]
    elif cut('my_challenges'): b = [{'id': 'c1', 'type': 'distance', 'title': 'To the river', 'goal_km': 40, 'total_km': 12, 'my_km': 4, 'joined': 3, 'my_status': 'invited', 'ends_at': iso(-4), 'creator_name': 'Sara'}]
    elif cut('circle_week'): b = [{'user_id': 'me', 'name': 'x', 'steps': 9000, 'is_me': True}, {'user_id': 'g1', 'name': 'Sara', 'steps': 12000, 'is_me': False}]
    elif cut('my_circle'): DB['circle'] = DB['circle']; return gcloud(route)
    if b is None and st == 200 and not (cut('page_photos_set') or cut('post_delete') or cut('post_restore')): return gcloud(route)
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(b))
with sync_playwright() as p:
    for lang in ['fa', 'en', 'it', 'de', 'nl']:
        fresh(); reset(guardian=True, theirs=['Arezou', 'Mina'], mine=[prom('t1', False, 'm1', 'Mina', 'days', 3, 1)]); DB['circle'][1]['week_km'] = 0; errs = []; tag = f'[{lang}]'; b, pg = new_page(p, errs, srv); J = pg.evaluate; w = lambda n=250: pg.wait_for_timeout(n)
        quiet = lambda: J("() => { BreathTest.S.toast = null; document.querySelectorAll('.toast').forEach((x) => x.remove()); }"); shot = lambda n: (quiet(), pg.screenshot(path=f'{OUT}/again-{lang}-{n}.png')) if OUT else None; T = lambda k: J("(k) => window.I18N[BreathTest.D.lang][k]", k)
        # ---------- a phone without anything: language, "I have an account" ----------
        pg.click('[data-a=ob-next]'); pg.click(f'[data-a=lang][data-v={lang}]'); pg.click('[data-a=ob-back]'); pg.click('[data-a=login-open]'); pg.fill('#acMail', 'hadi@example.com'); pg.fill('#acPass', 'secret-99'); pg.click('[data-a=acc-in]'); w(1600)
        sync = [x for x in W['ups'] if 'display_name' in x]; ok(sync and all(x['age_band'] == '25-34' and x['share_km'] is False and x['searchable'] is False and x['show_on_board'] is False and x['shares_circle'] is True for x in sync), f'{tag} the new installation overwrote the account: {sync[:1]}')
        ok(W['sentPics'] in (None, ['me/a1.jpg', 'me/a2.jpg']), f'{tag} the pictures of the page were replaced: {W["sentPics"]}'); ok(J("BreathTest.D.photos.length") == 2, f'{tag} the pictures did not come back')
        ok(J("BreathTest.D.acts.length") == 8 and bool(J("!!BreathTest.S.back")), f'{tag} what came back is not said'); check(pg, tag + ' back'); shot('back'); x = pg.inner_text('.ov'); ok(T('bkPosts').replace('{n}', J("(n) => num(n)", 6)) in x and T('bkNoT') in x and T('bkMiss') not in x, f'{tag} the list: {x}')
        ok(J("BreathTest.D.acts.filter((a) => a.noMap === 'post').length") == 1 and J("BreathTest.D.acts.filter((a) => a.noMap === 'cloud').length") == 7, f'{tag} the route of a post was not used'); pg.click('.ov [data-a=back-x]'); w()
        J("() => { BreathTest.D.accNo = BreathTest.D.starterHidden = BreathTest.D.stNo = true; }"); J("(() => { const a = BreathTest.D.acts.find((x) => x.noMap === 'post'); BreathTest.S.screen = 'insights'; BreathTest.S.detail = a.id; BreathTest.render(); })()"); w(); ok(T('noMap_post') in pg.inner_text('#app'), f'{tag} where the route comes from'); check(pg, tag + ' route of a post'); J("BreathTest.S.detail = null; BreathTest.render()")
        # something is missing: said, with a button
        J("BreathTest.S.back = { acts: 1, n: { posts: 6, friends: 1 }, miss: 3 }; BreathTest.render()"); w(80); ok(T('bkMiss') in pg.inner_text('.ov'), f'{tag} missing things are not said'); check(pg, tag + ' missing'); J("BreathTest.S.back = null; BreathTest.render()")
        # ---------- Guardian: whoever waits stands first, no invented zero ----------
        J("BreathTest.A['wk-guard']()"); w(500); quiet(); check(pg, tag + ' guardian'); shot('guard'); rows = pg.locator('.prr').all_inner_texts(); ok(len(rows) == 2 and 'Mina' in rows[0] and pg.locator('.prr.hot').count() == 1, f'{tag} who waits does not stand first: {rows}'); ok(T('gNoWalk') in rows[1], f'{tag} nothing walked is shown as a number: {rows[1]}')
        J("BreathTest.S.notifs = " + json.dumps(W['notifs']) + "; BreathTest.render(true)"); ok(pg.locator('#gWords').count() == 1, f'{tag} words of my Guardians'); ok(J("document.querySelector('.prr').getBoundingClientRect().top < document.querySelector('.gchips').getBoundingClientRect().top"), f'{tag} the people I guard do not come first')
        ok(pg.locator('.stabs button').count() == 4 and J("[...document.querySelectorAll('.stabs button')].map((x) => x.dataset.v).join()") == 'guard,chats,feed,ranks', f'{tag} four tabs'); ok(J("(() => { const s = document.querySelector('.stabs'); return s.scrollWidth <= s.clientWidth + 1; })()"), f'{tag} the tabs do not fit')
        # ---------- Chat ----------
        pg.click('.stabs [data-v=chats]'); w(500); quiet(); check(pg, tag + ' chat'); shot('chat'); ok(pg.locator('#frRow [data-a=cv-open]').count() == 4 and pg.locator('#frRow [data-a=cv-open]').first.get_attribute('data-v') == 'f3', f'{tag} friends on top'); ok(pg.locator('#reqBar').count() == 1, f'{tag} the request'); ok(pg.locator('.tg-list .r').count() == 2, f'{tag} chats')
        pg.click('[data-a=cv-new]'); w(); check(pg, tag + ' new chat'); shot('newchat'); ok('@hadi' in pg.inner_text('.ov'), f'{tag} my ID in new chat'); J("BreathTest.goBack()"); w(80); pg.click('#frRow [data-v=f2]'); w(400); ok(J("BreathTest.S.cv && BreathTest.S.cv.id") == 'f2', f'{tag} a friend opens the chat'); J("BreathTest.goBack()"); w()
        pg.click('#frRow [data-v=people]'); w(300); check(pg, tag + ' people'); ok(pg.locator('#pplQ').count() == 1 and pg.locator('[data-a=req-yes]').count() >= 1, f'{tag} the page behind Add'); J("BreathTest.goBack()"); w(150); ok(J("BreathTest.S.togTab") == 'chats', f'{tag} back from people')
        # ---------- Social ----------
        pg.click('.stabs [data-v=feed]'); w(500); quiet(); check(pg, tag + ' social'); shot('social'); ok(pg.locator('.pcard').count() == 7, f'{tag} posts of friends'); pg.click('[data-a=soc-grid]'); w(150); check(pg, tag + ' social tiles'); shot('social-tiles'); ok(pg.locator('.gt').count() == 7, f'{tag} tiles'); pg.click('[data-a=soc-grid]')
        pg.click('[data-a=soc-k][data-v=all]'); w(400); check(pg, tag + ' explore'); shot('explore'); ok(pg.locator('.gt').count() == 5, f'{tag} explore'); pg.locator('.gt').first.click(); w(300); ok(J("BreathTest.S.post") == 'x0', f'{tag} a tile opens the post'); J("BreathTest.goBack()"); w(100)
        J("BreathTest.D.profile.age = ''; BreathTest.render()"); ok(T('fwAge') in pg.inner_text('.scr'), f'{tag} explore without an age'); J("BreathTest.D.profile.age = '13-17'; BreathTest.render()"); ok(T('pgYoung') in pg.inner_text('.scr') and pg.locator('.gt').count() == 0, f'{tag} explore for the young'); J("BreathTest.D.profile.age = '25-34'; BreathTest.render()")
        pg.fill('#socQ', 'arez'); pg.press('#socQ', 'Enter'); w(400); check(pg, tag + ' search'); shot('search'); ok(pg.locator('#socFound > .row').count() == 3, f'{tag} people and pages together'); pg.click('[data-a=soc-find][data-v=x]'); w(100); ok(pg.locator('#socFound').count() == 0, f'{tag} close the search'); pg.click('[data-a=soc-k][data-v=friends]')
        # ---------- Rankings ----------
        pg.click('.stabs [data-v=ranks]'); w(600); quiet(); check(pg, tag + ' rankings'); shot('ranks'); ok(J("document.querySelector('#chBox').getBoundingClientRect().top < document.querySelector('.rk4').getBoundingClientRect().top"), f'{tag} challenges on top'); ok('Sara' in pg.inner_text('.scr'), f'{tag} the people')
        pg.click('[data-a=rk-tab][data-v=cities]'); w(400); check(pg, tag + ' cities'); ok('Torino' in pg.inner_text('.scr'), f'{tag} the cities'); pg.fill('#rkQ', 'tor'); pg.press('#rkQ', 'Enter'); w(400); check(pg, tag + ' find a city'); shot('rk-search'); ok(pg.locator('#rkFound .wrow').count() == 2, f'{tag} groups and cities'); pg.click('[data-a=rk-find][data-v=x]'); w(100); pg.locator('.scr [data-a=tog-tab][data-v=groups]').click(); w(300); check(pg, tag + ' groups'); J("BreathTest.goBack()"); w(100); ok(J("BreathTest.S.togTab") == 'ranks', f'{tag} back from groups'); J("RK().tab = 'people'")
        # ---------- the bell of a friend, an error is not an empty page ----------
        J("BreathTest.A['ppl-open']({ dataset: { v: 'f2', n: 'Arezou' } })"); w(500); check(pg, tag + ' friend'); shot('friend'); ok(pg.get_attribute('[data-a=post-bell]', 'aria-pressed') == 'false', f'{tag} the bell is on by itself'); pg.click('[data-a=post-bell]'); w(200); ok(W['bells'] == ['f2'] and pg.get_attribute('[data-a=post-bell]', 'aria-pressed') == 'true', f'{tag} the bell'); quiet(); pg.click('[data-a=post-bell]'); w(200); ok(W['bells'] == [], f'{tag} the bell off')
        J("BreathTest.A['ppl-close']()"); W['postsErr'] = True; J("BreathTest.A['ppl-open']({ dataset: { v: 'f2', n: 'Arezou' } })"); w(500); quiet(); check(pg, tag + ' posts did not load'); ok(pg.locator('#ppErr').count() == 1 and T('noPostsYet') not in pg.inner_text('.ov'), f'{tag} an error looks like "no posts"'); W['postsErr'] = False; pg.click('#ppErr button'); w(500); ok(pg.locator('.ov .gt').count() == 2, f'{tag} try again'); J("BreathTest.A['ppl-close']()")
        # ---------- my page: ID, a removed post comes back ----------
        pg.click('.mypg'); w(500); check(pg, tag + ' my page'); shot('mypage'); ok(pg.locator('.idb').count() == 1, f'{tag} my ID on my page'); ok(pg.locator('.pgr [data-a=new-post]').count() == 0 and pg.locator('.ov .addp').bounding_box()['y'] < 90, f'{tag} the plus stands among the posts'); c = J("(() => { const e = document.querySelector('.ov .addp'), a = getComputedStyle(e); return [a.backgroundColor, a.color]; })()"); ok(c[0] != c[1] and 'rgba(0, 0, 0, 0)' not in c[0], f'{tag} the plus cannot be seen: {c}'); J("Cloud.postDelete('p2')"); w(150); pg.click('[data-a=gone-open]'); w(300); quiet(); check(pg, tag + ' removed posts'); shot('gone'); ok(pg.locator('.gonr').count() == 1, f'{tag} the removed post'); pg.click('[data-a=gone-back]'); w(400); ok(len(W['posts']) == 6 and not W['gone'], f'{tag} it did not come back'); J("BreathTest.goBack(); BreathTest.goBack()"); w(100)
        # ---------- the code for the address ----------
        J("BreathTest.A.nav({ dataset: { v: 'home' } })"); w(200); ok(pg.locator('#mqCard').count() == 1, f'{tag} nobody asks about the address'); check(pg, tag + ' home'); pg.click('#mqCard [data-a=mq-open]'); w(300); ok(W['mail'] == ['hadi@example.com'], f'{tag} no mail'); check(pg, tag + ' code'); shot('code'); pg.fill('#mqCode', '11111111'); pg.click('[data-a=mq-ok]'); w(200); ok(pg.locator('.ov [role=alert]').inner_text() == T('accCodeBad'), f'{tag} a wrong code'); pg.click('[data-a=mq-fix]'); w(100); check(pg, tag + ' other address'); pg.fill('#mqMail', 'new@example.com'); pg.click('[data-a=mq-save]'); w(300); ok(W['mail'][-1] == 'new@example.com' and J("BreathTest.D.cloud.email") == 'new@example.com', f'{tag} the corrected address')
        pg.fill('#mqCode', '1234 5678'); pg.click('[data-a=mq-ok]'); w(300); quiet(); ok(W['ok'] == 'new@example.com' and pg.locator('#mqCard').count() == 0 and not J("BreathTest.S.mailQ"), f'{tag} the address is not proved')
        # ---------- the new surprises: found by quick taps, not closed by them ----------
        def taps(sel, n): pg.locator(sel).first.evaluate("(e) => e.scrollIntoView({ block: 'center' })"); w(60); r = pg.locator(sel).first.bounding_box(); [(pg.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2), w(45)) for _ in range(n)]
        J("BreathTest.D.eggs = {}; BreathTest.S.insTab = 'history'; BreathTest.A.nav({ dataset: { v: 'insights' } })"); w(300); taps('.cal-w', 9); ok(J("BreathTest.S.egg") == 18, f'{tag} the week card'); r = pg.locator('.eggX').bounding_box(); ok(r['y'] > 844 * .8 or r['y'] > J("innerHeight") * .82, f'{tag} the button stands in the middle: {r}'); pg.mouse.click(r['x'] + 20, r['y'] + 20); ok(J("BreathTest.S.egg") == 18, f'{tag} a quick tap closes it'); w(1500); shot('egg'); pg.click('.eggX'); w(80); ok(not J("BreathTest.S.egg"), f'{tag} it does not close')
        for k, js, sel in [(15, "A['tog-tab']({ dataset: { v: 'chats' } })", 'h2[data-egg]'), (16, "A['tog-tab']({ dataset: { v: 'ranks' } })", 'h2[data-egg]'), (17, "S.insTab = 'history'; BreathTest.A.nav({ dataset: { v: 'insights' } })", '#calName'), (19, "S.screen = 'me'; BreathTest.S.meSub = 'themes'; BreathTest.render()", 'h2[data-egg]'), (20, "S.meSub = 'guide'; BreathTest.render()", 'h2[data-egg]'), (22, "S.meSub = 'about'; BreathTest.render()", 'img[data-egg]')]:
            if k in (15, 16): J("BreathTest.S.screen = 'together'")
            J('BreathTest.' + js); w(200); quiet(); pg.locator(sel).first.scroll_into_view_if_needed(); taps(sel, 5); ok(J("BreathTest.S.egg") == k, f'{tag} surprise {k}: {J("BreathTest.S.egg")}'); J("BreathTest.S.egg = null; BreathTest.render()")
        seen = set()
        for k in J("Object.keys(EGGS)"):
            for n in (1, 2): J("([k, n]) => { BreathTest.D.eggs = { [k]: n }; BreathTest.S.egg = k; BreathTest.render(); }", [k, n]); x = pg.inner_text('.egg p'); ok('{' not in x and not re.match(r'egg', x) and x not in seen, f'{tag} words of surprise {k}: {x}'); seen.add(x)
            check(pg, f'{tag} surprise {k}')
        J("BreathTest.S.egg = null; BreathTest.render()"); ok(not [e for e in errs if '404' not in e and '500' not in e and '403' not in e], f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'installed again, four tabs, explore, bells, code: all good'); sys.exit(1 if PROBLEMS else 0)
