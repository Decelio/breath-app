# 1.0.54: days that Guardians do not see: the sheet, its ways in, and the Guardian's side. The rules themselves are tested in supabase/test/social.sql. Run: python3 tests/e2e_hide.py [folder for pictures]
import datetime, json, pathlib, sys
PICS = sys.argv[1] if len(sys.argv) > 1 else ''
SRC2 = pathlib.Path(__file__).with_name('e2e_guard.py').read_text(encoding='utf8').rsplit('with sync_playwright() as p:', 1)[0]
sys.argv = sys.argv[:1]; exec(SRC2); OUT = PICS
H = {}; SENT = []; MODE = {'st': 200}; OFF = []; old_cloud = gcloud
def gcloud(route):
    u = route.request.url; J = json.loads(route.request.post_data or '{}') if 'rpc/' in u else {}; st = 200; body = None
    if 'my_hidden_days' in u or 'hide_days' in u:
        if MODE['st'] != 200: st, body = MODE['st'], {'message': 'Could not find the function'}
        else:
            if 'rpc/hide_days' in u: SENT.append(J); [H.pop(d, None) if J['who'] == [] else H.update({d: J['who']}) for d in J['days']]
            body = [{'d': d, 'w': w} for d, w in sorted(H.items())]
    elif 'guard_days' in u: body = {'ok': True, 'full': True, 'kcal': False, 'steps': {day(-i): 6000 for i in range(14) if day(-i) not in OFF}, 'ways': [], 'off': OFF, 'at': None}
    elif 'guard_garden' in u: body = {'ok': True, 'full': True, 'week': {}, 'month': {}, 'gap': 0, 'today': None}
    elif 'profile_view' in u: body = [{'user_id': 'm0', 'name': 'Mina', 'handle': 'mina', 'friend': True, 'guards_me': False, 'i_guard': True, 'linked': True, 'week_km': 6, 'total_km': 50, 'total_pts': 300, 'total_co2': 4, 'activities': 9, 'active_days_30': 9, 'since': None}]
    elif 'my_friends' in u: body = [{'user_id': 'm0', 'name': 'Mina', 'handle': 'mina', 'guards_me': False, 'i_guard': True}]
    if body is None: return old_cloud(route)
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
with sync_playwright() as p:
    for lang in ['fa', 'en', 'it', 'de', 'nl']:
        errs = []; tag = f'[{lang}]'; H.clear(); SENT.clear(); OFF.clear(); MODE['st'] = 200; reset(guardian=True, theirs=['Mina']); DB['circle'].insert(1, {'user_id': 'g2', 'name': '<b>Reza</b>', 'role': 'supporter', 'week_km': None, 'last_active': None}); b, pg = start(p, errs, lang); J = pg.evaluate; w = lambda n=250: pg.wait_for_timeout(n); shot = lambda n: pg.screenshot(path=f'{OUT}/hide-{lang}-{n}.png') if OUT else None
        J("BreathTest.S.toast = null"); T0 = J("BreathTest.today ? BreathTest.today() : (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })()")
        dy = lambda n: (datetime.date.fromisoformat(T0) + datetime.timedelta(days=n)).isoformat()
        # from a day of History
        J("BreathTest.A.nav({ dataset: { v: 'insights' } })"); w(); J("(k) => BreathTest.A['day-open']({ dataset: { v: k } })", dy(-1)); w(); check(pg, tag + ' day'); J("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }", '#hideRow'); shot('day'); pg.click('#hideRow'); w(350); check(pg, tag + ' sheet'); shot('sheet')
        ok(J("Object.keys(BreathTest.S.hd.sel).join()") == dy(-1) and pg.locator('.hdd.on').count() == 1, f'{tag} the day is chosen'); ok(pg.locator('#hideWho .chip').count() == 3 and pg.locator('#hideWho b b').count() == 0, f'{tag} all, and two Guardians'); ok(pg.locator('#hideWho .chip.on[data-v=all]').count() == 1, f'{tag} all is the start')
        pg.click('#hideWho [data-v=g1]'); w(80); pg.click('#hideWho [data-v=g2]'); w(80); pg.click('#hideWho [data-v=g2]'); w(80); pg.click('[data-a=hide-go]'); w(350); ok(SENT[-1:] and SENT[-1]['days'] == [dy(-1)] and SENT[-1]['who'] == ['g1'] and '/' in SENT[-1]['tz'] + '/', f'{tag} one day from one: {SENT[-1:]}'); ok(not J("BreathTest.S.hd") and 'Sara' in pg.inner_text('#hideRow'), f'{tag} the day says from whom')
        # opened again: the choice is remembered, and it can be shown again
        pg.click('#hideRow'); w(); ok(pg.locator('#hideWho .on').count() == 1 and pg.locator('#hideWho .on[data-v=g1]').count() == 1, f'{tag} remembers from whom'); pg.click('[data-a=hide-show]'); w(350); ok(SENT[-1]['who'] == [] and 'Sara' not in pg.inner_text('#hideRow'), f'{tag} shown again'); J("BreathTest.S.day = null; BreathTest.render()")
        # several days from the Guardian page, over two months, from all
        J("BreathTest.A['wk-guard']()"); w(); pg.click('#gsetGo'); w(); check(pg, tag + ' settings page'); shot('gset'); pg.click('#hideGo'); w(350); ok(pg.locator('[data-a=hide-go]').is_disabled(), f'{tag} nothing chosen, nothing to do')
        J("() => BreathTest.A['hide-m']({ dataset: { v: '-1' } })"); w(80); L = [pg.locator('button.hdd').nth(i).get_attribute('data-v') for i in (3, 4, 9)]; [pg.click(f'.hdd[data-v="{k}"]') for k in L]; w(80); check(pg, tag + ' several'); shot('many'); pg.click(f'.hdd[data-v="{L[2]}"]'); w(80); pg.click('[data-a=hide-m][data-v="1"]'); w(80); ok(J("Object.keys(BreathTest.S.hd.sel).length") == 2, f'{tag} kept over months')
        pg.click('#hideWho [data-v=g1]'); w(60); pg.click('#hideWho [data-v=g1]'); w(60); ok(pg.locator('[data-a=hide-go]').is_disabled(), f'{tag} from nobody is no choice'); pg.click('#hideWho [data-v=all]'); w(60); pg.click('[data-a=hide-go]'); w(350); ok(SENT[-1]['who'] is None and sorted(SENT[-1]['days']) == sorted(L[:2]), f'{tag} several from all: {SENT[-1:]}')
        # the i, back, an older server
        pg.click('#hideGo'); w(); pg.locator('.ov .ibtn[data-v=hide]').click(); w(); check(pg, tag + ' i'); shot('info'); J("BreathTest.goBack()"); w(80); ok(J("!!BreathTest.S.hd && !BreathTest.S.info"), f'{tag} back closes the i first'); J("BreathTest.goBack()"); ok(not J("BreathTest.S.hd"), f'{tag} back closes the sheet')
        MODE['st'] = 404; pg.click('#hideGo'); w(350); ok(pg.locator('.ov [role=alert]').count() == 1, f'{tag} an older server is explained'); MODE['st'] = 200; J("BreathTest.S.hd = null; BreathTest.render()")
        # holding a day in the calendar
        J("BreathTest.A.nav({ dataset: { v: 'insights' } })"); w(); q = f'.cal [data-a=day-open][data-v="{T0}"]'; pg.locator(q).evaluate("e => e.scrollIntoView({ block: 'center' })"); w(150); r = pg.locator(q).bounding_box(); pg.mouse.move(r['x'] + r['width'] / 2, r['y'] + 15); pg.mouse.down(); w(650); pg.mouse.up(); w(); check(pg, tag + ' held day'); shot('held'); ok(pg.locator('#holdS [data-do=hide-open]').count() == 1, f'{tag} holding a day'); pg.click('#holdS [data-do=hide-open]'); w(); ok(J("Object.keys(BreathTest.S.hd.sel).join()") == T0, f'{tag} the held day is chosen'); J("BreathTest.S.hd = null; BreathTest.render()")
        # the Guardian's side: not shown is not quiet
        OFF[:] = [T0, dy(-2)]; J("BreathTest.A['ppl-open']({ dataset: { v: 'm0', n: 'Mina' } })"); w(600)
        if not pg.locator('#gLook').count(): pg.click('[data-a=p-open]'); w(300)
        check(pg, tag + ' Guardian side'); shot('guardian'); x = pg.inner_text('#gLook'); ok({'fa': 'چیزی برای نمایش', 'en': 'Nothing to show', 'it': 'niente da mostrare', 'de': 'nichts zu zeigen', 'nl': 'niets te tonen'}[lang] in x, f'{tag} neutral words: {x[:80]}'); ok(pg.locator('#gOff').count() == 1 and pg.locator('#gDay .g3').count() == 0, f'{tag} no zero for a hidden day')
        J("(k) => BreathTest.A['gl-day']({ dataset: { v: k } })", dy(-1)); w(100); ok(pg.locator('#gOff').count() == 0 and pg.locator('#gDay .g3').count() == 1, f'{tag} the day before is there')
        J("BreathTest.S.person = null; BreathTest.D.prom.G = []; BreathTest.S.day = arguments[0]; BreathTest.render()") if False else J("() => { BreathTest.S.person = null; BreathTest.D.prom.G = []; BreathTest.S.day = '" + T0 + "'; BreathTest.render(); }"); w(100); ok(pg.locator('#hideRow').count() == 0, f'{tag} without a Guardian no row'); ok(not [e for e in errs if '404' not in e], f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'hidden days checks passed'); sys.exit(1 if PROBLEMS else 0)
