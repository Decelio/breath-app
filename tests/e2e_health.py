# 1.0.37: the Health page. Run: python3 tests/e2e_health.py [folder for pictures]
import json, pathlib, re, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
with sync_playwright() as p:
    for lang in ['en', 'fa']:
        errs = []; sent = []
        def srv(route):
            sent.append(route.request.post_data or ''); return cloud(route)
        b, pg = new_page(p, errs, srv); onboard(pg, lang); tag = f'[{lang}]'; J = pg.evaluate; w = pg.wait_for_timeout; R = lambda: J("BreathTest.render()"); shot = lambda n: pg.screenshot(path=f'{OUT}/health-{lang}-{n}.png', full_page=False) if OUT else None
        def open_it(): J("() => { BreathTest.S.detail = null; }"); pg.click('nav [data-v=insights]'); w(120); pg.click('[data-a=more][data-v=ins]'); w(120); pg.click('[data-a=ins][data-v=health]'); w(150)
        J("() => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = '25-34'; D.acts = []; D.stepHist = {}; }"); open_it(); check(pg, tag + ' empty'); ok('NaN' not in pg.inner_text('#app') and 'undefined' not in pg.inner_text('#app'), f'{tag} empty page shows nonsense')
        J("() => { const D = BreathTest.D, now = Date.now(); for (let i = 1; i < 62; i++) { if (i % 3) D.acts.push({ id: 'h' + i, kind: i % 5 ? 'walk' : 'bike', km: i % 5 ? 2.6 : 8, secs: 1800, co2: 0, car: 'no', ts: now - i * 864e5, end: now - i * 864e5 + 18e5, steps: i % 5 ? 3400 : 0, pts: [] }); D.stepHist[BreathTest.daysAgo(i)] = 4600; } }"); R(); w(100); check(pg, tag + ' page'); shot(1)
        ok(pg.locator('.scr .hist i').count() == 9, f'{tag} nine weeks'); before = pg.locator('.c-pink b.big').nth(1).inner_text()
        pg.fill('#hlKg', '۱۰۰' if lang == 'fa' else '100'); pg.click('[data-a=hl-kg]'); w(150); ok(J("BreathTest.D.body.kg") == 100, f'{tag} weight'); ok(pg.locator('.c-pink b.big').nth(1).inner_text() != before or J("new Date().getDay()") == 1, f'{tag} weight changes nothing')
        pg.fill('#hlKg', '7'); pg.click('[data-a=hl-kg]'); w(100); ok(J("BreathTest.D.body.kg") == 100, f'{tag} nonsense weight accepted'); J("Cloud.syncProfile && 1"); ok(not any('"kg"' in x or '"body":{' in x for x in sent), f'{tag} the weight left the phone')
        pg.locator('.scr .card').last.scroll_into_view_if_needed(); w(100); shot(2); pg.click('.scr [data-a=info][data-v=health]'); w(120); check(pg, tag + ' help'); shot(3); J("BreathTest.S.info = null"); R()
        J("BreathTest.D.acts.push({ id: 'td', kind: 'walk', km: 2.6, secs: 1800, co2: 0, car: 'no', ts: Date.now() - 1000, steps: 3400 }); BreathTest.D.stepHist = Object.assign({}, BreathTest.D.stepHist); BreathTest.S.screen = 'insights'; BreathTest.S.insTab = 'history'"); R(); w(150); J("document.querySelector('.scr [data-a=detail]').scrollIntoView({ block: 'center' })"); ok('≈' in pg.locator('[data-a=detail]').first.inner_text(), f'{tag} no calories in the row'); shot('row'); J("BreathTest.S.day = null; BreathTest.S.screen = 'home'"); R(); w(200); ok(pg.locator('.hchips [data-v=kcal]').count() == 1, f'{tag} no calories on Home'); check(pg, tag + ' home'); shot('home'); pg.click('.hchips [data-v=kcal]'); w(100); check(pg, tag + ' home why'); J("BreathTest.goBack(); BreathTest.D.acts = BreathTest.D.acts.filter((a) => a.id !== 'td')")
        J("BreathTest.S.detail = 'h1'"); R(); w(120); check(pg, tag + ' activity'); ok(pg.locator('.ov [data-v=kcal]').count() == 1, f'{tag} calories of one activity'); pg.click('.ov [data-v=kcal]'); w(100); check(pg, tag + ' why'); pg.click('[data-a=why-go][data-v=health]'); w(150); ok(J("BreathTest.S.insTab") == 'health', f'{tag} the way back to Health')
        J("BreathTest.D.profile.age = '13-17'"); R(); w(100); ok(pg.locator('#hlKg').count() == 0 and 'kcal' not in pg.inner_text('.scr'), f'{tag} a teenager is asked for the weight'); J("BreathTest.S.detail = 'h1'"); R(); ok(pg.locator('.ov [data-v=kcal]').count() == 0, f'{tag} a teenager sees calories')
        ok(not errs, f'{tag} errors {errs[:3]}'); b.close()
    # Days are counted on the calendar. Two days a year have 23 or 25 hours: with "n times 24 hours" the hour before midnight counted 25 October twice all winter and the hour after midnight lost 29 March all summer.
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 360, 'height': 740}, timezone_id='Europe/Rome'); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'',supabaseAnonKey:''}),writable:true})},get(){return undefined}});")
    for at in ['2026-03-29T00:30:00+01:00', '2026-03-29T12:00:00+02:00', '2026-03-30T00:30:00+02:00', '2026-06-10T00:30:00+02:00', '2026-06-10T12:00:00+02:00', '2026-10-25T00:30:00+02:00', '2026-10-25T23:30:00+01:00', '2026-10-28T12:00:00+01:00', '2026-11-10T23:30:00+01:00', '2026-12-31T23:59:30+01:00']:
        pg.clock.set_fixed_time(at); pg.goto(ROOT.as_uri()); pg.wait_for_timeout(250)
        r = pg.evaluate("""() => { const T = BreathTest, D = T.D, n = new Date(), key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), N = 100, days = [...Array(N)].map((_, i) => new Date(n.getFullYear(), n.getMonth(), n.getDate() - i, 12)), K = days.map(key), at = (i, h, m) => new Date(n.getFullYear(), n.getMonth(), n.getDate() - i, h, m).getTime();
          D.acts = []; D.wet = {}; D.goalDays = {}; D.shielded = {}; D.rests = []; D.soilFrom = 0; D.stepHist = Object.fromEntries(K.slice(1).map((k) => [k, 5000]));
          const wrong = K.filter((k, i) => T.daysAgo(i) !== k), run = BreathApp.streak();
          D.acts = [0, 1, 2, 5, 6, 7, 8].flatMap((i) => [['a', 0, 10], ['b', 23, 50]].map(([x, h, m]) => ({ id: x + i, kind: 'walk', km: 1, secs: 600, ts: at(i, h, m), co2: 0, car: 'no' })));
          const ids = (L) => L.map((a) => a.id).sort().join(' '), v = (p) => { const [f, z] = T.voiceRange(p); return ids(D.acts.filter((a) => a.ts >= f && a.ts < z)); };
          return { wrong, run, week: ids(T.rangeActs('week')), yesterday: v('yesterday'), dby: v('dby'), vweek: v('week'), last: v('lastweek') }; }""")
        week = 'a0 a1 a2 a5 a6 b0 b1 b2 b5 b6'
        ok(not r['wrong'], f"[days {at}] wrong day for {r['wrong'][:3]}"); ok(r['run'] == 100, f"[days {at}] {r['run']} days in a row instead of 100")
        ok(r['week'] == week and r['vweek'] == week, f"[days {at}] the week holds {r['week']} / {r['vweek']}"); ok((r['yesterday'], r['dby'], r['last']) == ('a1 b1', 'a2 b2', 'a7 a8 b7 b8'), f"[days {at}] yesterday, the day before, last week: {r['yesterday']}, {r['dby']}, {r['last']}")
        # "today", "yesterday" and "2 days ago" are days on the calendar too, and a promise ends with its last day, like on the server
        r = pg.evaluate("""() => { const n = new Date(), at = (i, h, m) => new Date(n.getFullYear(), n.getMonth(), n.getDate() - i, h, m).getTime(), say = (x) => lastSeen(new Date(x).toISOString()), act = (id, x) => ({ id, kind: 'walk', km: 1, secs: 600, ts: x, co2: 0, car: 'car' });
          D.acts = [act('out0', at(8, 23, 50)), act('in1', at(7, 0, 5)), act('in2', at(1, 23, 55)), act('out1', at(0, 0, 1)), act('out2', at(0, 0, 50))];
          const P = (kind) => promDone({ mine: true, kind, done: 0, from_day: daysAgo(7), to_day: daysAgo(1) });
          return { say: [say(Date.now() - 1000), say(at(1, 23, 59)), say(at(1, 0, 1)), say(at(2, 23, 59)), say(at(3, 0, 1))], prom: [P('days'), P('km'), P('car')], want: [t('todayW'), t('yesterday'), t('yesterday'), tf('daysAgo', { n: num(2) }), tf('daysAgo', { n: num(3) })] }; }""")
        ok(r['prom'] == [2, 2, 2], f"[days {at}] a promise counts days, km, trips {r['prom']} and not 2, 2, 2")
        ok(r['say'] == r['want'], f"[days {at}] {r['say']} instead of {r['want']}")
        # History shows whole days: the oldest one is not cut at the time of the day it is now
        r = pg.evaluate("""() => { const n = new Date(), at = (i, h, m) => new Date(n.getFullYear(), n.getMonth(), n.getDate() - i, h, m).getTime(), S = BreathTest.S; D.profile.onboarded = true; D.acts = [7, 29].flatMap((i) => [['walk', 0, 10], ['bike', 23, 50]].map(([k, h, m]) => ({ id: k + i, kind: k, km: 2, secs: 1500, ts: at(i, h, m), co2: 0, car: 'no' })));
          const see = () => { BreathTest.render(); return [...document.querySelectorAll('.scr [data-a=detail], .scr [data-a=h-tog]')].map((e) => e.dataset.v).sort().join(' '); }; S.screen = 'insights'; S.insTab = 'history'; S.histDays = 30; S.hSel = null; S.hOld = 7; const old = see(); S.hSel = {}; const pick = see(); S.hSel = null; S.hOld = 0; return [old, pick]; }""")
        ok(r == ['bike7 walk7', 'bike29 bike7 walk29 walk7'], f"[days {at}] History shows {r}")
    ok(not errs, f'[days] errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'health page checks passed'); sys.exit(1 if PROBLEMS else 0)
