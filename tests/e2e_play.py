# 1.0.55: what Google Play asks for: rules before anything social, nothing online under 13, a report for groups, the notice of a new version, and the planner without timetables. Run: python3 tests/e2e_play.py [folder for pictures]
import json, pathlib, re, sys
PICS = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = PICS; SENT = []; old_cloud = cloud
def cloud(route):
    u = route.request.url; f = u.split('/rpc/')[-1] if '/rpc/' in u else ''
    if f or '/auth/' in u or '/rest/' in u: SENT.append((f or u, route.request.post_data or ''))
    if 'transitous' in u: SENT.append(('TRANSITOUS', u))
    return old_cloud(route)
with sync_playwright() as p:
    for lang in ['fa', 'en', 'it', 'de', 'nl']:
        errs = []; tag = f'[{lang}]'; SENT.clear(); b, pg = new_page(p, errs, cloud); J = pg.evaluate; w = lambda n=250: pg.wait_for_timeout(n); shot = lambda n: pg.screenshot(path=f'{OUT}/play-{lang}-{n}.png') if OUT else None
        pg.context.route(re.compile('routing.openstreetmap.de|photon.komoot.io|api.transitous.org'), cloud)
        # the first start: the button of the page with name and age is the yes
        pg.click('[data-a=ob-next]'); pg.click(f'[data-a=lang][data-v={lang}]'); pg.click('[data-a=ob-next]'); w(); pg.fill('#obName', 'Ana'); pg.click('[data-a=ob-set][data-v="25-34"]'); w(80); ok(pg.locator('#obTerms a').count() == 2, f'{tag} the rules are named at the start'); J("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }", '#obTerms'); check(pg, tag + ' start'); shot('start'); ok(not J("BreathTest.D.terms"), f'{tag} agreed before the tap'); pg.click('[data-a=ob-next]'); w(500); ok(bool(J("BreathTest.D.terms")), f'{tag} the tap is the yes')
        while pg.locator('[data-a=ob-next]').count(): pg.click('[data-a=ob-next]'); w(80)
        while pg.locator('[data-a=impact-next]').count(): pg.click('[data-a=impact-next]'); w(80)
        w(2700); ok(any(f == 'terms_accept' for f, _ in SENT), f'{tag} the yes is kept on the server'); go = lambda s: (J(f"BreathTest.A.nav({{ dataset: {{ v: '{s}' }} }})"), w(400)); go('together'); ok(pg.locator('#termsS').count() == 0, f'{tag} asked twice')
        # somebody who has Breath already (or skipped the questions): the rules come before Social, and everything else stays open
        J("delete BreathTest.D.terms"); go('home'); ok(pg.locator('#termsS').count() == 0, f'{tag} Home is not locked'); go('insights'); ok(pg.locator('#termsS').count() == 0, f'{tag} History is not locked'); go('together'); check(pg, tag + ' rules'); shot('rules'); ok(pg.locator('#termsS').is_visible(), f'{tag} no rules before Social')
        pg.click('[data-a=tm-no]'); w(); ok(J("BreathTest.S.screen") == 'home' and pg.locator('#termsS').count() == 0, f'{tag} "not now" goes home'); J("BreathTest.S.person = 'x1'; BreathTest.render()"); w(80); ok(pg.locator('#termsS').count() == 1, f'{tag} a page of somebody'); J("BreathTest.goBack()"); w(80); ok(not J("BreathTest.S.person") and pg.locator('#termsS').count() == 0, f'{tag} back leaves the rules')
        go('together'); pg.click('[data-a=tm-yes]'); w(); ok(pg.locator('#termsS').count() == 0 and J("BreathTest.S.screen") == 'together', f'{tag} agreed: Social is open')
        # a group can be reported
        J("() => { const S = BreathTest.S; S.groups = [{ id: 'g7', name: 'Bikers', members: 4, role: 'member', visibility: 'public' }]; S.group = 'g7'; S.gTab = 'members'; S.gMembers = []; BreathTest.render(); }"); w(80); pg.click('[data-a=grp-report]'); w(80); check(pg, tag + ' report'); pg.locator('[data-a=rep-go]').first.click(); w(300); ok(any(f == 'report_content' and '"group"' in d for f, d in SENT), f'{tag} the report was not sent'); J("BreathTest.S.group = null; BreathTest.render()")
        # under 13: nothing leaves the phone
        J("() => { const D = BreathTest.D; D.profile.age = 'u13'; BreathTest.save && BreathTest.save(); BreathTest.render(); }"); w(300); SENT.clear(); go('home'); go('together'); check(pg, tag + ' under 13'); shot('kid'); [J(f"BreathTest.A['tog-tab']({{ dataset: {{ v: '{x}' }} }})") for x in ('with', 'feed', 'chats', 'people', 'guard')]; w(300); J("BreathTest.cloudSync()"); w(400); ok(not SENT, f'{tag} under 13 something was sent: {SENT[:3]}'); J("BreathTest.A['tog-tab']({ dataset: { v: 'feed' } })"); w(80); ok(('۱۳' if lang == 'fa' else '13') in pg.inner_text('.scr'), f'{tag} it is not explained'); ok(pg.locator('#termsS').count() == 0, f'{tag} no rules to agree to under 13'); J("() => { BreathTest.D.profile.age = '25-34'; BreathTest.render(); }")
        # from the store: no timetables, a button to Google Maps, its own texts
        SENT.clear(); J("() => { const T = BreathTest; T.D.play = true; T.D.planOk = 2; T.S.screen = 'home'; T.planOpen('walk'); T.S.plan.to = { la: 45.031, lo: 7.664, n: 'Lingotto' }; T.planFind(); }"); pg.wait_for_selector('[data-a=plan-gtram]', timeout=9000); w(300); check(pg, tag + ' planner from the store'); shot('plan')
        ok(not any(f == 'TRANSITOUS' for f, _ in SENT), f'{tag} the timetables were asked'); ok(J("(BreathTest.S.plan.list || []).every((r) => !r.legs)"), f'{tag} a tram in the list'); ok(pg.locator('[data-a=plan-gtram]').count() == 1, f'{tag} no way to Google Maps for the tram'); ok('Transitous' not in J("BreathTest.t ? BreathTest.t('planAskP') : ''"), f'{tag} the text names the timetables')
        J("() => { BreathTest.S.plan = null; BreathTest.S.trk = null; BreathTest.S.screen = 'home'; BreathTest.S.upd = { st: 'new', code: 99 }; BreathTest.render(); }"); w(); J("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }", '#updC'); check(pg, tag + ' new version'); shot('update'); pg.click('[data-a=upd-no]'); w(80); ok(pg.locator('#updC').count() == 0 and J("BreathTest.D.updNo") == 99, f'{tag} not now'); J("() => { BreathTest.S.upd = { st: 'ready' }; BreathTest.render(); }"); w(80); ok(pg.locator('[data-a=upd-end]').count() == 1, f'{tag} loaded: restart')
        J("() => { BreathTest.D.play = false; BreathTest.S.upd = null; BreathTest.render(); }"); ok(not [e for e in errs if '404' not in e and '400' not in e], f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'store checks passed'); sys.exit(1 if PROBLEMS else 0)
