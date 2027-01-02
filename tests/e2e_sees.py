# 1.0.58: what a Guardian really gets. A walk that never reached the server is sent again, nothing is lost between two uploads, a new installation does not switch the sharing off,
# the page "what my Guardians see", ten taps on the sapling and the other surprises, a walk without its route says why. The server is invented here. Run: python3 tests/e2e_sees.py [folder for pictures]
import json, pathlib, re, sys
P = pathlib.Path(__file__).with_name('e2e_guard.py'); OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
exec(P.read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0].replace('__file__', repr(str(P)))); OUT = OUTDIR
SRV = {}; old = gcloud
def gcloud(route):
    r = route.request; u = r.url; b = None
    if '/rest/v1/activities' in u:
        if r.method == 'GET': b = list(SRV['acts'].values())
        elif r.method == 'POST': rows = json.loads(r.post_data); SRV['posts'].append([x['client_id'] for x in rows]); [SRV['acts'].setdefault(x['client_id'], x) for x in rows]; b = []
    elif '/rest/v1/daily_steps' in u: b = [{'day': day(-1), 'steps': 6400}]
    elif '/rest/v1/profiles' in u and r.method == 'GET': b = [{'guard_full': SRV['full']}]
    elif 'set_guard_full' in u: SRV['full'] = json.loads(r.post_data)['on_']; SRV['set'].append(SRV['full'])
    elif '/rpc/board' in u: b = [{'name': 'Sara', 'is_me': False, 'pts': 300, 'km': 30}, {'name': 'x', 'is_me': True, 'pts': 200, 'km': 20}]
    if b is None: return old(route)
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(b))
with sync_playwright() as p:
    for lang in ['fa', 'en', 'it', 'de', 'nl']:
        SRV.update(acts={}, posts=[], set=[], full=True); errs = []; tag = f'[{lang}]'; reset(guardian=True, theirs=['Mina']); b, pg = start(p, errs, lang); J = pg.evaluate; w = lambda n=220: pg.wait_for_timeout(n)
        quiet = lambda: J("() => { BreathTest.S.toast = null; document.querySelectorAll('.toast').forEach((x) => x.remove()); }"); shot = lambda n: pg.screenshot(path=f'{OUT}/sees-{lang}-{n}.png') if OUT else None
        # the account knows the yes of the old phone; nobody answered here, so nothing may be sent
        J("() => { const D = BreathTest.D; D.settings.sees.garden = false; delete D.settings.seesG; delete D.cloud.guardFull; D.cloud.healAt = 0; D.cloud.healed = []; }"); J("BreathTest.cloudSync()"); w(500)
        ok(False not in SRV['set'], f'{tag} a new installation switched the sharing off'); ok(J("BreathTest.D.settings.sees.garden") is True, f'{tag} the yes of the account was not taken over')
        # everything of the last 14 days that was missing is there now, and only that, and only once
        want = set(J("BreathTest.D.acts.filter((a) => a.ts > Date.now() - 14 * 864e5).map((a) => String(a.id))")); ok(want and set(SRV['acts']) == want, f'{tag} not healed: {len(SRV["acts"])} of {len(want)}')
        SRV['acts'].pop(sorted(want)[0]); n = len(SRV['posts']); J("BreathTest.D.cloud.healAt = 0; BreathTest.cloudSync()"); w(400); ok(len(SRV['posts']) == n, f'{tag} sent a second time')
        # two uploads at the same moment and a walk saved in between: nothing falls out of the queue
        J("() => { const q = (i) => ({ client_id: i, kind: 'walk', km: 1, seconds: 900, started_at: new Date().toISOString() }), D = BreathTest.D; D.cloud.queue.push(q('q1')); BreathTest.cloudSync(); BreathTest.cloudSync(); setTimeout(() => D.cloud.queue.push(q('q2')), 5); }"); w(500); J("BreathTest.cloudSync()"); w(400); ok({'q1', 'q2'} <= set(SRV['acts']) and J("BreathTest.D.cloud.queue.length") == 0, f'{tag} lost between two uploads')
        # asked once, in words; then the preview
        J("() => { const D = BreathTest.D; D.settings.sees.garden = false; delete D.settings.seesG; BreathTest.A['wk-guard'](); }"); w(350); quiet(); check(pg, tag + ' asked'); ok(pg.locator('#gSeeAsk').count() == 1, f'{tag} not asked'); pg.click('[data-a=g-see-set][data-v="1"]'); w(300); ok(SRV['set'][-1:] == [True] or SRV['full'] is True, f'{tag} the yes did not arrive'); ok(pg.locator('#gSeeAsk').count() == 0 and pg.locator('#gSeeGo').count() == 1, f'{tag} asked again')
        SRV['acts'].clear(); pg.click('#gSeeGo'); w(500); quiet(); check(pg, tag + ' preview'); shot('preview'); ok(pg.locator('.gbars .gb').count() == 14 and pg.locator('.gmets [data-a=gl-met]').count() == 4, f'{tag} the preview'); pg.click('[data-a=gl-met][data-v=steps]'); w(80); ok(pg.locator('.gbars .miss').count() >= 1, f'{tag} days without news'); pg.click('.ov [data-a=sees-garden]'); w(300); ok(SRV['set'][-1:] == [False] and pg.locator('.gmets [data-a=gl-met]').count() == 2, f'{tag} the switch in the preview'); J("BreathTest.goBack()"); w(80); ok(not J("BreathTest.S.gSee"), f'{tag} back closes it')
        ok(pg.locator('.tt-fab').count() == 0 and pg.locator('.tt-row').count() == 1, f'{tag} the sapling stands over the buttons'); J("BreathTest.A['tog-tab']({ dataset: { v: 'with' } })"); w(350); quiet(); check(pg, tag + ' together'); ok('Sara' in pg.inner_text('.scr') and pg.locator('.rk4').count() == 1, f'{tag} rankings')
        # the sapling: one tap opens the assistant, ten quick ones are a surprise
        quiet(); J("BreathTest.A.nav({ dataset: { v: 'home' } })"); w(300); J("BreathTest.D.eggs = {}"); pg.locator('.home .tree').click(); w(450); ok(bool(J("BreathTest.S.tt")), f'{tag} one tap opens the assistant'); J("BreathTest.S.tt = null; BreathTest.render()"); w(100); r = pg.locator('.home .tree').bounding_box()
        for i in range(10): pg.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); w(70)
        w(350); e = J("BreathTest.S.egg"); ok(e in (4, 21, 'd1', 'd2', 'd3', 'd4', 'd5', 'd6') and not J("BreathTest.S.tt"), f'{tag} ten taps on the sapling: {e}'); J("BreathTest.S.egg = null; BreathTest.render()")
        J("BreathTest.A.nav({ dataset: { v: 'insights' } }); BreathTest.S.insTab = 'history'; BreathTest.render()"); w(200); [(pg.locator('h2[data-egg]').first.click(), w(50)) for _ in range(5)]; ok(J("BreathTest.S.egg") == 6, f'{tag} the title of History'); J("BreathTest.S.egg = null; BreathTest.A['wk-guard']()"); w(300); [(pg.locator('h2[data-egg]').first.click(), w(50)) for _ in range(5)]; ok(J("BreathTest.S.egg") == 5, f'{tag} the title of Social')
        seen = set()
        for k in ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '13', '14', "'d1'", "'d2'", "'d3'", "'d4'"]:
            for n in (1, 2): J(f"BreathTest.D.eggs = {{ [{k}]: {n} }}; BreathTest.S.egg = {k}; BreathTest.render()"); w(30); x = pg.inner_text('.egg h2') + '|' + pg.inner_text('.egg p'); ok(not re.search(r'egg(d?\d|N)', x) and '{' not in x and x not in seen, f'{tag} words of surprise {k}: {x}'); seen.add(x)
            check(pg, f'{tag} surprise {k}')
        J("() => { const B = BreathTest; B.D.settings.notif = true; B.D.settings.moveOn = true; B.S.careMiss = 3; go('me'); B.S.meSub = 'reminders'; B.render(); }"); w(150); mo = pg.eval_on_selector_all('[data-a=hl-move] option', 'L => L.map((o) => o.textContent)'); ok(len(set(mo)) == 4, f'{tag} minutes to choose {mo}'); ok(pg.locator('#careMiss [data-a=care-fix]').count() == 1, f'{tag} missed reminders'); J("() => { const S = BreathTest.S; S.meSub = null; go('home'); }"); w(100); ok(pg.locator('#careCard').count() == 1 or pg.locator('.home').count() == 1, f'{tag} home'); J("() => { BreathTest.S.careMiss = 0; }")
        J("() => { const B = BreathTest, d = Date.now() - 11 * 864e5; B.__acts = B.D.acts; const a = (id, km, min, x) => Object.assign({ id, kind: 'walk', km, secs: min * 60, co2: 0, ts: d, auto: true }, x); B.D.acts = [a('L1', 1.886, 243), a('L2', 4, 55), a('L3', 1, 200, { gps: true }), a('L4', 1, 200, { auto: false })]; B.S.insTab = 'history'; B.S.egg = null; go('insights'); B.S.egg = null; render(); }"); w(200)
        ok(J("longOnes().map((x) => x.id).join()") == 'L1', f'{tag} which walks are too long'); tx = pg.inner_text('#longCard')
        pg.click('[data-a=long-fix]'); w(500); ok(J("(() => { const a = BreathTest.D.acts[0]; return a.secsWas === 14580 && Math.abs(a.secs / 60 - 28) < 1.5 && a.end === a.ts + a.secs * 1000; })()") and pg.locator('#longCard').count() == 0, f'{tag} the length was not corrected: {tx}'); J("() => { BreathTest.D.acts = BreathTest.__acts; go('home'); }"); w(100)
        H = 36e5; wl = J("(H) => [watchLate(undefined, 0), watchLate({ day: 0, at: 100 * H }, 110 * H), watchLate({ day: 0, at: 100 * H }, 121 * H), watchLate({ day: 5, at: 1 }, 121 * H)]", H); ok(wl == [True, False, True, False], f'{tag} late watch {wl}')
        mn = J("lookDays([{ k: BreathTest.daysAgo(10), ts: Date.now() - 864e6, L: [{ kind: 'walk', km: 1.886, seconds: 14580, started_at: new Date(Date.now() - 864e6).toISOString() }] }], { d: { ok: true, steps: { [BreathTest.daysAgo(10)]: 5119 } } })[0].T.min"); ok(45 < mn < 65, f'{tag} a walk whose end never came: {mn} active minutes')   # 282 on his Guardian's page, 2027-01-01
        J("BreathTest.S.egg = null; BreathTest.render()"); ok(not [e for e in errs if '404' not in e], f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'what Guardians see: all good'); sys.exit(1 if PROBLEMS else 0)
