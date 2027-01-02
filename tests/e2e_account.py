# 1.0.31: e-mail sign-in, the same account on a new phone, two phones on one walk, Persian calendar, previous days, every "i", how much may ring. Run: python3 tests/e2e_account.py [folder for pictures]
import json, pathlib, sys, time, datetime
from playwright.sync_api import sync_playwright
exec(open(pathlib.Path(__file__).with_name('e2e_social.py'), encoding='utf8').read().split('# ---------------------------------------------------------------- 1.')[0])
OUT = sys.argv[1] if len(sys.argv) > 1 else ''
ok = lambda c, m: None if c else fail(m)
class Server:   # one account database for all phones of a test
    def __init__(s): s.users = {}; s.acts = {}; s.parts = {}; s.live = {}; s.notify = None; s.down = False; s.n = 0; s.calls = []
    def __call__(s, route):
        r = route.request; u = r.url; b = None; st = 200; out = []
        try: b = r.post_data_json
        except Exception: pass
        tok = (r.headers.get('authorization') or '').replace('Bearer ', ''); me = tok.split(':')[0]; s.calls.append((r.method, u.split('.co')[-1], b))
        if s.down: return route.abort()
        ses = lambda i, mail='': {'access_token': i + ':x', 'refresh_token': i, 'expires_in': 3600, 'user': {'id': i, 'email': mail}}
        if '/auth/v1/signup' in u: s.n += 1; out = ses(f'u{s.n}')
        elif '/auth/v1/recover' in u: out = {}
        elif '/auth/v1/user' in u and 'password' not in b: out = {'id': me, 'email': next((k for k, v in s.users.items() if v[0] == me), '')}
        elif '/auth/v1/user' in u:
            if b.get('email') in s.users: st = 422; out = {'error_code': 'email_exists', 'msg': 'taken'}
            else:
                mail = b.get('email') or next(k for k, v in s.users.items() if v[0] == me); s.users[mail] = (me, b['password']); out = {'id': me, 'email': mail}
        elif 'grant_type=password' in u:
            x = s.users.get(b['email']); (st, out) = (200, ses(x[0], b['email'])) if x and x[1] == b['password'] else (400, {'error_code': 'invalid_credentials', 'msg': 'no'})
        elif 'grant_type=refresh' in u: out = ses(b['refresh_token'])
        elif 'breath_schema' in u: out = '9.9.9'
        elif '/profiles?select' in u: out = [{'display_name': 'Hadi', 'age_band': '25-34', 'goal_steps': 7000, 'avatar': None}]
        elif '/profiles' in u: out = [{'invite_code': 'ABCD2345', 'handle': 'hadi.1'}]
        elif '/activities' in u and r.method == 'POST': [s.acts.setdefault(me, {}).update({a['client_id']: a}) for a in b]
        elif '/activities' in u and r.method == 'PATCH': s.acts[me][u.split('client_id=eq.')[1]].update(b)
        elif '/activities' in u and r.method == 'DELETE': s.acts.get(me, {}).pop(u.split('client_id=eq.')[1], None)
        elif '/activities' in u: out = [dict(a, co2_kg=0) for a in s.acts.get(me, {}).values()]
        elif '/daily_steps' in u: out = [{'day': (datetime.date.today() - datetime.timedelta(3)).isoformat(), 'steps': 8123}]
        elif 'rec_ping' in u:
            if b['live']: s.live[b['dev']] = b['nm']
            else: s.live.pop(b['dev'], None)
            out = [{'device': d, 'name': 'Galaxy A54', 'kind': 'walk'} for d in s.live if d != b['dev']]
        elif 'track_put' in u: s.parts[b['cid']] = b
        elif 'track_twin' in u: out = [{'client_id': k, 'device': v['dev'], 'data': v['d']} for k, v in s.parts.items() if v['dev'] != b['dev']][:1]
        elif 'set_notify' in u: s.notify = b['j']
        route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(out))
WALK = """([km0, dx, sigma, phone]) => { const T = BreathTest.S.trk, t0 = Date.now() - 600000; T.start = t0; T.acc = 600000; T.state = 'pause'; T.gps = 'ok'; T.m = 780 + phone * 40; T.pts = [];
  for (let i = 0; i < 300; i++) { const w = Math.sin(i * 1.7 + phone * 2) * sigma; T.pts.push({ la: 45.06 + i * 2.6 / 111320 + w / 111320, lo: 7.68 + dx / 78000 + Math.cos(i * 2.3 + phone) * sigma / 78000, t: t0 + i * 2000, a: phone ? 14 : 6, v: 1.3 }); } }"""
with sync_playwright() as p:
    for lang in ['en', 'fa', 'it']:
        errs = []; SV = Server(); tag = f'[{lang}]'; b, pg = new_page(p, errs, SV); J = pg.evaluate; shot = lambda q, n: q.screenshot(path=f'{OUT}/acc-{lang}-{n}.png') if OUT else None; Tx = lambda k: J("(k) => window.I18N[window.BreathTest.D.lang][k]", k)
        # the first questions: name, age, e-mail
        pg.click('[data-a=ob-next]'); pg.click(f'[data-a=lang][data-v={lang}]'); pg.click('[data-a=ob-next]'); pg.fill('#obName', 'Hadi'); pg.fill('#acMail', 'hadi@example'); pg.fill('#acPass', 'secret-99'); pg.click('[data-a=ob-set][data-v="25-34"]'); check(pg, tag + ' about you'); shot(pg, 1)
        ok(pg.input_value('#acMail') == 'hadi@example' and pg.input_value('#acPass') == 'secret-99', f'{tag} choosing the age wipes the e-mail'); pg.click('[data-a=ob-next]'); pg.wait_for_timeout(200); ok(pg.locator('[role=alert]').inner_text() == Tx('accMailBad'), f'{tag} a wrong e-mail is accepted')
        pg.fill('#acMail', 'hadi@example.com'); pg.click('[data-a=ob-next]'); pg.wait_for_timeout(600); ok(SV.users.get('hadi@example.com', [0])[0] == 'u1', f'{tag} the e-mail was not saved: {SV.users}'); ok(pg.locator('#obInv').count() == 1, f'{tag} not on the Guardian page'); check(pg, tag + ' the code for the address'); pg.click('[data-a=mq-x]'); pg.wait_for_timeout(100); check(pg, tag + ' guardian'); shot(pg, 2)
        ok('secret-99' not in J("JSON.stringify(localStorage)"), f'{tag} the password is stored on the phone')
        for _ in range(3): pg.click('[data-a=ob-next]'); pg.wait_for_timeout(80)
        for _ in range(4): pg.click('[data-a=impact-next]'); pg.wait_for_timeout(60)
        # activities on several days: previous days, choose across days
        J("""() => { const D = BreathTest.D; for (const [i, km] of [[0, 1.2], [1, 2], [2, 3], [5, 1], [12, 4]]) { const a = { id: 'a' + i, kind: 'walk', km, secs: km * 720, co2: km * .17, ts: Date.now() - i * 864e5 - 60000, end: Date.now() - i * 864e5, pts: [[45.06, 7.68, 1.4], [45.07 + i / 1000, 7.69, 1.4]] }; D.acts.push(a); } D.acts.sort((x, y) => x.ts - y.ts); D.acts.forEach((a) => Cloud.queue(a)); D.guideSeen = 1; D.starterHidden = true; BreathTest.save(); BreathTest.S.screen = 'insights'; BreathTest.render(); }""")
        check(pg, tag + ' history'); n0 = pg.locator('[data-a=detail]').count(); pg.click('[data-a=h-old]'); pg.wait_for_timeout(150); check(pg, tag + ' previous days'); shot(pg, 3); n1 = pg.locator('[data-a=detail]').count(); ok(n1 - n0 >= 3, f'{tag} previous days are not shown: {n0} > {n1}'); pg.click('[data-a=h-older]'); pg.wait_for_timeout(100); ok(pg.locator('[data-a=detail]').count() > n1, f'{tag} no older days')
        pg.locator('[data-a=h-sel]').last.click(); pg.wait_for_timeout(100); T = pg.locator('[data-a=h-tog]'); T.nth(0).click(); T.nth(2).click(); T.nth(3).click(); check(pg, tag + ' choose'); ok(J("Object.keys(BreathTest.S.hSel).length") == 3, f'{tag} three days cannot be chosen'); pg.click('[data-a=h-share]'); pg.wait_for_timeout(500); ok(J("!!BreathTest.S.share || !!BreathTest.S.sa || document.querySelectorAll('.ov').length > 0"), f'{tag} sharing several days does not open'); J("BreathTest.goBack()"); J("BreathTest.goBack()")
        if lang == 'fa':   # the Persian calendar: right month, right number of days, starts on Saturday
            J("BreathTest.S.screen = 'insights'; BreathTest.S.calM = 0; BreathTest.render()"); R = J("""() => { const f = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric' }), P = (d) => Object.fromEntries(f.formatToParts(d).map((x) => [x.type, +x.value])), o = []; for (let i = 0; i > -14; i--) { const m = BreathTest.monthOf(i), a = P(m.first), z = new Date(m.first); z.setDate(z.getDate() + m.n - 1); const e = P(z), y = new Date(z); y.setDate(y.getDate() + 1); o.push([a.day, a.month, e.month, P(y).day, m.n]); } return o; }""")
            ok(all(x[0] == 1 and x[1] == x[2] and x[3] == 1 and 29 <= x[4] <= 31 for x in R), f'{tag} months: {R}'); ok(J("document.querySelector('.cal-w').textContent") == 'ش', f'{tag} the week does not start on Saturday'); J("(k) => BreathTest.D.settings.cal = k", 'greg'); J("BreathTest.render()"); check(pg, tag + ' gregorian'); J("BreathTest.D.settings.cal = 'jalali'; BreathTest.render()")
        # every "i"
        for k in J("Object.keys(BreathTest.INFO_T)"):
            if J("(k) => !window.I18N.en['info_' + k]", k): fail(f'{tag} no text for i: {k}'); continue
            J("(k) => { BreathTest.S.info = k; BreathTest.render(); }", k); check(pg, f'{tag} i {k}')
            if k in ('sapling', 'guardians', 'planner'): shot(pg, 'i-' + k)
        J("BreathTest.S.info = null; BreathTest.S.screen = 'home'; BreathTest.render()"); check(pg, tag + ' home'); shot(pg, 4); pg.click('.hinfo'); ok(pg.locator('.grow6 > div').count() == 6, f'{tag} the story of the sapling is missing'); J("BreathTest.goBack()")
        # settings: how much may ring, and the account
        J("BreathTest.S.screen = 'me'; BreathTest.S.meSub = 'reminders'; BreathTest.D.settings.water = true; BreathTest.render()"); check(pg, tag + ' settings'); pg.click('[data-a=nlvl][data-v=calm]'); pg.wait_for_timeout(400); check(pg, tag + ' quiet'); pg.locator('[data-a=nlvl]').first.scroll_into_view_if_needed(); shot(pg, 5); ok(J("!BreathTest.D.settings.water") and (SV.notify or {}).get('lvl') == 'calm' and (SV.notify or {}).get('from') == 22, f'{tag} the server does not know: {SV.notify}')
        J("BreathTest.S.meSub = 'acct'; BreathTest.render()"); check(pg, tag + ' account'); shot(pg, 6); pg.fill('#acPass', 'new-secret-1'); pg.click('[data-a=acc-save]'); pg.wait_for_timeout(300); ok(SV.users['hadi@example.com'][1] == 'new-secret-1' and pg.input_value('#acPass') == '', f'{tag} the password was not changed'); J("BreathTest.cloudSync()"); pg.wait_for_timeout(700); ok(len(SV.acts.get('u1', {})) == 5, f'{tag} activities on the server: {len(SV.acts.get("u1", {}))}')
        J("BreathTest.S.screen = 'insights'; BreathTest.S.detail = 'a12'; BreathTest.render()"); pg.click('[data-a=detail-del]'); pg.click('[data-a=detail-del]'); pg.wait_for_timeout(400); ok('a12' not in SV.acts['u1'], f'{tag} a deleted activity stays on the server')
        # a new phone
        b2, q = new_page(p, errs, SV); Q = q.evaluate; q.click('[data-a=ob-next]'); q.click(f'[data-a=lang][data-v={lang}]'); q.click('[data-a=ob-back]'); q.click('[data-a=login-open]'); check(q, tag + ' sign in'); shot(q, 7); q.fill('#acMail', 'hadi@example.com'); q.fill('#acPass', 'wrong-one'); q.click('[data-a=acc-in]'); q.wait_for_timeout(400); ok(q.locator('[role=alert]').inner_text() == Tx('accBad'), f'{tag} a wrong password'); q.fill('#acPass', 'new-secret-1'); q.click('[data-a=acc-in]'); q.wait_for_timeout(1500)
        ok(Q("[BreathTest.D.acts.length, BreathTest.D.profile.name, BreathTest.D.cloud.uid, BreathTest.S.screen, BreathTest.D.profile.goalSteps, Object.values(BreathTest.D.stepHist).includes(8123), BreathTest.D.points > 0]") == [4, 'Hadi', 'u1', 'home', 7000, True, True], f'{tag} the new phone: ' + str(Q("[BreathTest.D.acts.length, BreathTest.D.profile.name, BreathTest.D.cloud.uid, BreathTest.S.screen, BreathTest.D.profile.goalSteps, BreathTest.D.points]"))); check(q, tag + ' home again'); q.click('[data-a=back-x]'); q.wait_for_timeout(80); Q("BreathTest.S.screen = 'insights'; BreathTest.S.detail = 'a1'; BreathTest.render()"); check(q, tag + ' without a map'); Q("BreathTest.goBack()")
        # both phones record the same walk
        for x in (pg, q): x.evaluate("BreathTest.openTrack('walk'); BreathTest.trkStart()"); x.wait_for_timeout(500)
        ok(q.locator('[data-a=twin-x]').count() >= 1, f'{tag} the second phone says nothing'); check(q, tag + ' two phones'); shot(q, 8); q.locator('[data-a=twin-x]').first.click(); J("BreathTest.twinPing(true)"); pg.wait_for_timeout(300)
        for i, x in enumerate((pg, q)): x.evaluate(WALK, [0, 3 * i, 2 + 3 * i, i]); x.evaluate("BreathTest.trkFinish()"); x.wait_for_timeout(900)
        J("BreathTest.twinJoin()"); pg.wait_for_timeout(900); A, B = [x.evaluate("(() => { const a = BreathTest.D.acts[BreathTest.D.acts.length - 1]; return [a.two, +a.km.toFixed(3), (a.pts || []).length]; })()") for x in (pg, q)]
        ok(A[0] == 1 and B[0] == 1 and A[1] == B[1] and .74 < A[1] < .83 and A[2] > 1, f'{tag} the two did not become one: {A} {B}'); ok(not J("(BreathTest.D.twins || []).length") and not Q("(BreathTest.D.twins || []).length"), f'{tag} still waiting for the other phone'); Q("BreathTest.S.detail = BreathTest.D.acts[BreathTest.D.acts.length - 1].id; BreathTest.S.screen = 'insights'; BreathTest.render()"); check(q, tag + ' joined'); shot(q, 9)
        # the e-mail is already in use; no internet
        b3, z = new_page(p, errs, SV); Z = z.evaluate; onboard(z, lang); Z("BreathTest.S.screen = 'me'; BreathTest.S.meSub = 'acct'; BreathTest.render()"); check(z, tag + ' no e-mail yet'); z.fill('#acMail', 'hadi@example.com'); z.fill('#acPass', 'something-8'); z.click('[data-a=acc-save]'); z.wait_for_timeout(500); ok(z.locator('[role=alert]').inner_text() == Tx('accExists'), f'{tag} e-mail in use: ' + z.locator('[role=alert]').inner_text()); check(z, tag + ' in use'); SV.down = True; z.fill('#acMail', 'other@example.com'); z.click('[data-a=acc-save]'); z.wait_for_timeout(400); ok(z.locator('[role=alert]').inner_text() == Tx('accNet'), f'{tag} no internet'); SV.down = False
        # 1.0.64 (his wish of 2027-01-02): see the password while typing, delete the account on its own page; one tap deletes nothing, without a server nothing goes
        if SV.users:
            J("() => { document.querySelectorAll('.ov').length && BreathTest.goBack(); BreathTest.A.acct(); }"); pg.wait_for_timeout(200); ok(Tx('accHereH') in pg.inner_text('.scr'), f'{tag} why the old password cannot be shown'); pg.fill('#acPass', 'new-secret-1'); ok(pg.get_attribute('#acPass', 'type') == 'password', f'{tag} the password is open by itself')
            pg.click('[data-a=acc-show]'); ok(pg.get_attribute('#acPass', 'type') == 'text' and pg.input_value('#acPass') == 'new-secret-1' and pg.inner_text('[data-a=acc-show]') == Tx('accHide'), f'{tag} show my password'); check(pg, tag + ' account page'); shot(pg, 'page')
            ok(pg.locator('#accDel [data-a=delete]').count() == 1, f'{tag} delete account'); n = lambda: sum('delete_my_data' in c[1] for c in SV.calls); pg.click('#accDel [data-a=delete]'); pg.wait_for_timeout(100); ok(n() == 0 and pg.locator('#accDel [data-a=delete-yes]').count() == 1, f'{tag} one tap deletes'); check(pg, tag + ' delete account, sure?'); J("BreathTest.A.acct()"); ok(pg.locator('[data-a=delete-yes]').count() == 0, f'{tag} the question stays armed')
            pg.click('#accDel [data-a=delete]'); SV.down = True; pg.click('#accDel [data-a=delete-yes]'); pg.wait_for_timeout(1200); ok(J("!!localStorage.getItem('breath.v1')") and J("BreathTest.D.acts.length") > 0, f'{tag} deleted although the server was away'); SV.down = False
            pg.click('#accDel [data-a=delete-yes]'); pg.wait_for_timeout(2000); ok(n() == 1 and J("BreathTest.D.acts.length") == 0 and not J("BreathTest.D.cloud.email"), f'{tag} the account is still there')
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if 'Failed to load' not in e and 'ERR_FAILED' not in e); [x.close() for x in (b, b2, b3)]
print('\n'.join(PROBLEMS) or 'account checks passed'); sys.exit(1 if PROBLEMS else 0)
