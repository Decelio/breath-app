# 1.0.39: the Guardian page, the promise of the week, the week card, the routine, the end of a way. The server is invented here; its rules are tested in supabase/test/social.sql. Run: python3 tests/e2e_guard.py [folder for pictures]
import datetime, json, pathlib, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
DB = {}
def reset(guardian=False, theirs=(), mine=(), old=False): DB.clear(); DB.update(circle=([{'user_id': 'g1', 'name': 'Sara', 'role': 'supporter', 'week_km': None, 'last_active': None}] if guardian else []) + [{'user_id': 'm' + str(i), 'name': n, 'role': 'member', 'week_km': 6.5, 'last_active': None} for i, n in enumerate(theirs)], L=list(mine), sent=[], old=old)
day = lambda n: (datetime.date.today() + datetime.timedelta(days=n)).isoformat()
def prom(i, mine, other, name, kind='days', target=3, done=0, a=0, heard=False): return {'id': i, 'mine': mine, 'other': other, 'other_name': name, 'kind': kind, 'target': target, 'done': done, 'from_day': day(a), 'to_day': day(a + 6), 'running': a + 6 >= 0, 'heard': heard, 'kept': done >= target}
def gcloud(route):
    u = route.request.url; st = 200; body = []; J = json.loads(route.request.post_data or '{}') if route.request.method == 'POST' and 'rpc/' in u else {}
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif 'breath_schema' in u: body = '9.9.9'
    elif 'my_circle' in u: body = DB['circle']
    elif 'my_promises' in u:
        if DB['old']: st, body = 404, {'message': 'Could not find the function'}
        else: body = DB['L']
    elif 'promise_give' in u: DB['sent'].append(('give', J)); DB['L'].insert(0, prom('p9', True, J['guardian'], 'Sara', J['kind'], J['target'])); body = 'p9'
    elif 'our_week' in u: st, body = (404, {'message': 'x'}) if DB['old'] else (200, {'back': DB.get('back', True), 'L': DB.get('our', [])})
    elif 'promise_help' in u: DB['sent'].append(('help', J)); [x.update(myhelp=J['how']) for x in DB.get('our', []) if x['mine']]; body = None
    elif 'set_guard_back' in u: DB['sent'].append(('back', J)); DB['back'] = J['on_']; body = None
    elif '/cheers' in u and route.request.method == 'POST': DB['sent'].append(('cheer', json.loads(route.request.post_data)[0])); body = None
    elif 'my_notifications' in u: body = DB.get('notes', [])
    elif 'promise_drop' in u: DB['sent'].append(('drop', J)); DB['L'] = [x for x in DB['L'] if x['id'] != J['pid']]; body = None
    elif 'promise_heard' in u: DB['sent'].append(('heard', J)); body = None; [x.update(heard=True) for x in DB['L'] if x['id'] == J['pid']]
    elif 'promise_ask' in u: DB['sent'].append(('ask', J)); body = None
    elif 'dm_post' in u: DB['sent'].append(('dm', J)); body = 'd1'
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
def start(p, errs, lang):
    b, pg = new_page(p, errs, gcloud); onboard(pg, lang)
    pg.evaluate("() => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = '25-34'; D.cloud.uid = D.cloud.uid || 'me'; D.cloud.handle = 'hadi'; D.stNo = true; for (let i = 0; i < 30; i++) D.acts.push({ id: 's' + i, kind: i % 3 ? 'walk' : 'bike', km: 2.4, secs: 1700, co2: .2, car: 'car', ts: Date.now() - (i + 1) * 864e5, end: Date.now() - (i + 1) * 864e5 + 17e5, steps: 3000, pts: [] }); }")
    pg.evaluate("BreathTest.A['tog-tab']({ dataset: { v: 'guard' } })"); pg.wait_for_timeout(400); pg.click('nav [data-v=home]'); pg.wait_for_timeout(200); return b, pg
with sync_playwright() as p:
    for lang in ['fa', 'en', 'it']:
        errs = []; tag = f'[{lang}]'; reset(); b, pg = start(p, errs, lang); J = pg.evaluate; w = lambda n=220: pg.wait_for_timeout(n); shot = lambda n: pg.screenshot(path=f'{OUT}/guard-{lang}-{n}.png') if OUT else None
        quiet = lambda: J("() => { BreathTest.S.toast = null; document.querySelectorAll('.toast').forEach((x) => x.remove()); }"); again = lambda: (J("BreathTest.A['wk-guard']()"), w(350), quiet())
        ok(pg.locator('.card.wk3 .wkr').count() == 3, f'{tag} three rows on Home'); check(pg, tag + ' home'); shot('home0'); ok('kcal' in pg.inner_text('[data-a=wk-body]') or 'کالری' in pg.inner_text('[data-a=wk-body]'), f'{tag} calories on Home')
        pg.click('[data-a=wk-guard]'); w(); check(pg, tag + ' nobody yet'); ok(pg.locator('[data-a=pr-new]').count() == 0 and pg.locator('.prc [data-a=pr-inv]').count() == 1 and pg.locator('.scr .btn').count() == 2, f'{tag} somebody without a Guardian'); shot('none'); pg.click('.prc [data-a=g-add]'); w(); ok(pg.locator('#gfQ').is_visible(), f'{tag} find somebody'); pg.click('[data-a=gf-close]')
        reset(guardian=True, theirs=['Mina', '<b>Ali</b>']); again(); J("BreathTest.A['gd-k']({ dataset: { v: 'i' } })"); w(80); check(pg, tag + ' no promise'); ok(pg.locator('.prr').count() == 2 and pg.locator('.prr b b b').count() == 0, f'{tag} people I guard'); shot('ask')
        pg.locator('[data-a=pr-ask]').first.click(); w(); ok(DB['sent'][-1] == ('ask', {'who': 'm0'}), f'{tag} ask for a promise'); quiet(); J("BreathTest.A['gd-k']({ dataset: { v: 'me' } })"); w(80); 
        pg.click('[data-a=pr-new]'); w(); check(pg, tag + ' sheet'); [pg.click('[data-a=pr-n][data-v="1"]') for _ in range(9)]; ok(J("BreathTest.S.prom.n") == 7, f'{tag} at most seven days'); pg.click('[data-a=pr-kind][data-v=km]'); w(60); [pg.click('[data-a=pr-n][data-v="1"]') for _ in range(2)]; ok(J("BreathTest.S.prom.n") == 20, f'{tag} kilometres'); pg.click('[data-a=pr-kind][data-v=days]'); w(60); quiet(); shot('sheet')
        pg.click('[data-a=pr-give]'); w(400); ok(DB['sent'][-1] == ('give', {'guardian': 'g1', 'kind': 'days', 'target': 3}), f'{tag} promise sent {DB["sent"][-1:]}'); ok(pg.locator('.prc .prd i').count() == 3 and pg.locator('.prc .prd i.on').count() == 0, f'{tag} three open days')
        J("() => { BreathTest.D.acts.push({ id: 'n1', kind: 'walk', km: 3, secs: 2200, co2: 0, ts: Math.max(new Date().setHours(0, 0, 0, 0), Date.now() - 3e6), end: Date.now(), steps: 4000, pts: [] }); BreathTest.render(); }"); w(60); ok(pg.locator('.prc .prd i.on').count() == 1, f'{tag} today counts at once'); quiet(); check(pg, tag + ' running'); shot('run'); pg.click('nav [data-v=home]'); w(); ok('Sara' in pg.inner_text('[data-a=wk-guard]'), f'{tag} the promise on Home'); quiet(); shot('home'); pg.set_viewport_size({'width': 360, 'height': 1250}); w(); shot('hometall'); pg.set_viewport_size({'width': 360, 'height': 740})
        again(); pg.click('[data-a=pr-sure]'); w(60); pg.click('[data-a=pr-keep]'); w(60); pg.click('[data-a=pr-sure]'); w(60); pg.click('[data-a=pr-drop]'); w(400); ok(DB['sent'][-1][0] == 'drop' and pg.locator('[data-a=pr-new]').count() == 1, f'{tag} taken back')
        reset(guardian=True, theirs=['Mina', 'Ali', 'Reza'], mine=[prom('a', False, 'm0', 'Mina', 'days', 4, 2, -3), prom('b', False, 'm1', 'Ali', 'km', 20, 21.5, -7, True), prom('c', False, 'm2', 'Reza', 'car', 3, 1, -8, True), prom('d', True, 'g1', 'Sara', 'days', 4, 4, -9, True)]); again(); J("BreathTest.A['gd-k']({ dataset: { v: 'i' } })"); w(80); quiet(); check(pg, tag + ' the Guardian side'); shot('theirs'); pg.set_viewport_size({'width': 360, 'height': 1700}); w(); shot('tall'); pg.set_viewport_size({'width': 360, 'height': 740}); ok(pg.locator('.stabs [data-v=guard] .badge').count() == 1, f'{tag} a promise waits')
        J("document.querySelector('[data-a=pr-heard]').click()"); w(350); ok(DB['sent'][-1] == ('heard', {'pid': 'a'}) and pg.locator('[data-a=pr-heard]').count() == 0, f'{tag} heard'); txt = pg.inner_text('.scr').lower(); ok(not any(x in txt for x in ['fail', 'broke', 'شکست', 'نتوانست']), f'{tag} blame in the words')
        J("document.querySelector('[data-a=pr-msg][data-k=part]').click()"); w(); check(pg, tag + ' word'); ok('Reza' in pg.input_value('#prmIn'), f'{tag} word prepared'); pg.click('[data-a=prm-send]'); w(350); ok(DB['sent'][-1][0] == 'dm', f'{tag} word sent')
        J("() => { BreathTest.S.sum = { a: BreathTest.D.acts[BreathTest.D.acts.length - 1], pts: 30, fresh: [] }; BreathTest.S.screen = 'summary'; BreathTest.render(); }"); w(); quiet(); check(pg, tag + ' end of a way'); shot('end'); J("BreathTest.A.nav({ dataset: { v: 'home' } })"); w(); pg.click('[data-a=wk-body]'); w(); check(pg, tag + ' health'); ok(pg.locator('.rtl4 i.on').count() == 3, f'{tag} thirty days are a settled routine'); quiet(); shot('health')
        # 1.0.64: our week, one person first, the kind of help, the invitation with a promise
        reset(guardian=True, theirs=['Mina', 'Ali', 'Reza', '<i>Eva</i>'], mine=[prom('a', False, 'm0', 'Mina', 'days', 3, 1, -4, True), prom('b', False, 'm1', 'Ali', 'days', 3, 3, -7, True), prom('d', True, 'g1', 'Sara', 'days', 3, 1, -2, True)])
        W = lambda i, mine, days, **k: dict({'id': i, 'i': not mine, 'mine': mine, 'days': days, 'help': None, 'myhelp': None}, **k)
        DB['our'] = [W('m0', False, [0, 1, 1, 0, 0, 0, 0], help='ask'), W('m1', False, [1, 0, 1, 1, 0, 0, 0], help='cheer'), W('m2', False, [0, 0, 1, 0, 0, 0, 1]), W('m3', False, None), W('g1', True, [0, 1, 0, 1, 0, 1, 1], myhelp='cheer')]
        J("() => { const D = BreathTest.D; D.gSaid = {}; D.prSaid = {}; }"); again(); J("BreathTest.A['gd-k']({ dataset: { v: 'i' } })"); w(80); quiet(); check(pg, tag + ' one person first'); shot('now')
        ok('Mina' in pg.inner_text('#gNow') and pg.locator('#gNow .owr').count() == 3 and pg.locator('.prr').count() == 3 and pg.locator('.prr b b b, .prr b i').count() == 0, f'{tag} who needs me comes first'); ok(pg.locator('#gNow .owr i.both').count() % 2 == 0, f'{tag} rings come in pairs')
        pg.click('#gNow [data-a=pr-msg][data-k=quiet]'); w(); ok('Mina' in pg.input_value('#prmIn'), f'{tag} the question is prepared'); pg.click('[data-a=prm-send]'); w(350); quiet(); ok('Ali' in pg.inner_text('#gNow'), f'{tag} then the next one'); pg.click('#gNow [data-a=pr-msg]'); w(); pg.click('[data-a=prm-send]'); w(350); quiet()
        ok('Reza' in pg.inner_text('#gNow'), f'{tag} who was out today'); pg.click('#gNow [data-a=g-clap]'); w(350); ok(DB['sent'][-1] == ('cheer', {'to_user': 'm2', 'kind': 2}), f'{tag} one tap cheers {DB["sent"][-1:]}'); quiet(); ok(pg.locator('#gNow').count() == 0 and pg.locator('#gCalm').count() == 1, f'{tag} nobody waits'); check(pg, tag + ' nobody waits'); shot('calm')
        pg.click('[data-a=g-back]'); w(); ok(DB['sent'][-1] == ('back', {'on_': False}), f'{tag} my days stay mine'); J("BreathTest.A['gd-k']({ dataset: { v: 'me' } })"); w(80); quiet(); check(pg, tag + ' my promise'); shot('mine'); ok(pg.locator('.prc .owr').count() == 3 and pg.locator('.stp').count() == 0, f'{tag} our week with Sara')
        pg.click('[data-a=gh-open]'); w(); check(pg, tag + ' how he helps'); pg.click('[data-a=pr-help][data-v=walk]'); w(); ok(DB['sent'][-1] == ('help', {'pid': 'd', 'how': 'walk'}) and J("window.I18N[BreathTest.D.lang].gh_walk") in pg.inner_text('[data-a=gh-open]'), f'{tag} how he helps')
        reset(); again(); J("BreathTest.D.our = null; BreathTest.D.cloud.code = 'ABCD2345'; BreathTest.D.guardians = []; BreathTest.render()"); pg.click('[data-a=pr-inv]'); w(); pg.click('[data-a=pr-inv-n][data-v="4"]'); w(60); check(pg, tag + ' invitation'); shot('invite'); pg.click('[data-a=pr-inv-go]'); w(500); ok('t=s' in J("JSON.stringify([BreathTest.S.shareTxt, window.__copied])") and 'n=4' in J("JSON.stringify([BreathTest.S.shareTxt, window.__copied])"), f'{tag} the link carries the promise'); J("() => { BreathTest.S.shareTxt = null; BreathTest.S.prInv = null; BreathTest.render(); }")
        J("() => { BreathTest.D.profile.age = '13-17'; BreathTest.A.nav({ dataset: { v: 'home' } }); }"); w(); x = pg.inner_text('.card.wk3'); ok('kcal' not in x and 'کالری' not in x, f'{tag} calories for a minor')
        reset(guardian=True, old=True); again(); check(pg, tag + ' older server'); ok(pg.locator('.prc').count() == 0, f'{tag} promises on an older server'); ok(not [e for e in errs if '404' not in e], f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'guardian checks passed'); sys.exit(1 if PROBLEMS else 0)
