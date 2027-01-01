# 1.0.48: the start of the week on Home and on the page Health. Run: python3 tests/e2e_week.py [folder for pictures]
import pathlib, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
FILL = """([per, kind, age]) => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = age; D.wl = ''; D.rests = []; D.acts = []; D.stepHist = {}; const n = new Date(), off = (n.getDay() + (D.lang === 'fa' ? 1 : 6)) % 7;
  for (let w = 0; w < 6; w++) for (let i = 0; i < 7; i++) { const back = off + w * 7 + (7 - i), d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - back, 10), k = BreathTest.daysAgo(back); D.stepHist[k] = w ? 4000 : 4000 * per; if (kind && i % 2 === 0) D.acts.push({ id: 'w' + w + i, kind, km: w ? 1.7 : 1.7 * per, secs: w ? 1200 : Math.round(1200 * per), ts: +d, end: +d + 12e5, co2: 0, car: 'no', steps: 0, pts: [] }); }
  if (!D.acts.length) D.acts.push({ id: 'old', kind: 'walk', km: 1, secs: 700, ts: Date.now() - 80 * 864e5, end: 0, co2: 0, car: 'no', steps: 0, pts: [] }); BreathTest.S.screen = 'home'; BreathTest.render(); }"""
with sync_playwright() as p:
    for lang, first in [('fa', '2026-12-26'), ('en', '2026-12-28')]:   # a Saturday, a Monday
        errs = []; b, pg = new_page(p, errs, cloud); pg.clock.set_fixed_time(first + 'T10:00:00'); onboard(pg, lang); J = pg.evaluate; w = lambda n=120: pg.wait_for_timeout(n); tag = f'[{lang}]'
        shot = lambda n: pg.locator('.wkc').first.screenshot(path=f'{OUT}/week-{lang}-{n}.png') if OUT else None
        box = lambda: pg.locator('.home .wkc').inner_text() if pg.locator('.home .wkc').count() else ''
        J(FILL, [1.4, 'walk', '25-34']); w(); check(pg, tag + ' up'); up = box(); ok('150' in up or '۱۵۰' in up, f'{tag} the advice of the WHO: {up}'); ok(pg.locator('.home .wcb span').count() >= 1 and 'undefined' not in up and 'NaN' not in up and '{' not in up, f'{tag} what got better: {up}'); shot('up')
        J(FILL, [0.6, 'walk', '25-34']); w(); check(pg, tag + ' calm'); ok(box() and pg.locator('.home .wcb').count() == 0, f'{tag} calm'); shot('calm')
        J(FILL, [1.3, '', '25-34']); w(); ok('5,200' in box() or '۵٬۲۰۰' in box(), f'{tag} only steps: {box()}'); shot('steps')
        J(FILL, [1.4, 'walk', '13-17']); w(); ok('150' not in box() and '۱۵۰' not in box(), f'{tag} a teenager gets the number for adults')
        J(FILL, [1.4, 'wheel', '25-34']); w(); ok(not any(x in pg.inner_text('.home .wl').lower() for x in ['shoe', 'feet', 'legs', 'stairs', 'کفش', 'پاهات', 'پله']), f'{tag} a line about feet for a wheelchair')
        J(FILL, [1.4, 'walk', '25-34']); w(); one = pg.inner_text('.home .wl'); J("BreathTest.render()"); w(); ok(pg.inner_text('.home .wl') == one, f'{tag} the line changes by itself')
        pg.click('.home [data-a=wk-x]'); w(); ok(not box(), f'{tag} one tap closes it'); J("BreathTest.render()"); w(); ok(not box(), f'{tag} it comes back in the same week')
        d = lambda n: J("(n) => { const d = new Date('" + first + "T10:00:00'); d.setDate(d.getDate() + n); return d.toISOString(); }", n)
        pg.clock.set_fixed_time(d(7)); J("BreathTest.render()"); w(); ok(box() and pg.inner_text('.home .wl') != one, f'{tag} a new line next week'); pg.clock.set_fixed_time(d(10)); J("BreathTest.render()"); w(); ok(not box(), f'{tag} gone from the fourth day'); pg.clock.set_fixed_time(d(0))
        J("() => { BreathTest.D.wl = ''; BreathTest.D.rests = [[BreathTest.daysAgo(0), BreathTest.daysAgo(-3)]]; BreathTest.render(); }"); w(); ok(not box(), f'{tag} a cheerful line for somebody who is ill'); J("() => { BreathTest.D.rests = []; BreathTest.render(); }"); w(); ok(bool(box()), f'{tag} back after the rest')
        J("BreathTest.A['wk-body']()"); w(); check(pg, tag + ' health'); ok(pg.locator('.wkc').count() == 1 and pg.locator('.wkc [data-a=wk-x]').count() == 0, f'{tag} last week on the page Health')
        pg.click('nav [data-v=me]'); w(); J("BreathTest.A['me-sub']({ dataset: { v: 'reminders' } })"); w(200); pg.click('[data-a=wkcard]'); w(); ok(J("BreathTest.D.settings.wkOff") is True, f'{tag} the switch'); pg.click('nav [data-v=home]'); w(); ok(not box(), f'{tag} switched off')
        pg.click('nav [data-v=me]'); w(); J("BreathTest.A['me-sub']({ dataset: { v: 'reminders' } })"); w(); pg.click('[data-a=wkcard]'); w(); pg.click('nav [data-v=home]'); w(); ok(bool(box()), f'{tag} switched on again'); pg.click('.home .wkc [data-a=plan-open]'); w(300); ok(pg.locator('.plan, .ov').count() > 0, f'{tag} the button to the planner')
        ok(not errs, f'{tag} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'start of the week checks passed'); sys.exit(1 if PROBLEMS else 0)
