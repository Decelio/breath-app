# 1.0.37: looks out of somebody's own pictures. Run: python3 tests/e2e_skins.py [folder for pictures] [pictures …]   (without pictures: made-up ones)
import io, json, os, pathlib, re, sys, tempfile
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''; PICS = sys.argv[2:]
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC); OUT = OUTDIR
MADE = """(v) => { const c = document.createElement('canvas'); c.width = 400; c.height = 520; const x = c.getContext('2d'); if (v.border) { x.fillStyle = '#05060a'; x.fillRect(0, 0, 400, 520); } x.fillStyle = v.bg; x.fillRect(0, v.border || 0, 400, 520 - 2 * (v.border || 0)); v.dots.forEach((d, i) => { x.fillStyle = d; x.beginPath(); x.arc(90 + i * 110, 260, 60, 0, 7); x.fill(); }); return c.toDataURL('image/png'); }"""
SETS = [dict(bg='#F6E7C0', dots=['#E88A2C', '#6B3A1C', '#4F9E9B'], border=20), dict(bg='#0C1020', dots=['#2EC4DA', '#FF5A6E', '#223']), dict(bg='#808080', dots=['#888', '#777', '#999']), dict(bg='#FFFFFF', dots=['#FFFF00', '#FFFFAA', '#FFF']), dict(bg='#000000', dots=['#000', '#010101', '#000'], border=0), dict(bg='#7FA8E8', dots=['#E23B2E', '#23202A', '#fff']), dict(bg='#B79AD0', dots=['#9A6FC4', '#F0A35A', '#fff'])]
LUM = """() => { const el = document.createElement('i'); document.body.append(el); const g = (n) => { el.style.color = `var(--${n})`; return getComputedStyle(el).color.match(/[\\d.]+/g).slice(0, 3).map(Number); }; const o = {}; for (const [a, b] of [['ink', 'bg'], ['ink', 'card'], ['mut', 'bg'], ['mut', 'card'], ['green-d', 'card'], ['green-d', 'green-t'], ['purple-d', 'purple-t'], ['pink-d', 'pink-t'], ['green-d', 'bg']]) o[a + '/' + b] = +PhotoLook.con(g(a), g(b)).toFixed(2); el.remove(); return o; }"""
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; sent = []
        def srv(route): sent.append(len(route.request.post_data or '')); return cloud(route)
        b, pg = new_page(p, errs, srv); onboard(pg, lang); tag = f'[{lang}]'; J = pg.evaluate; w = pg.wait_for_timeout; R = lambda: J("BreathTest.render()"); shot = lambda n: pg.screenshot(path=f'{OUT}/look-{lang}-{n}.png') if OUT else None
        J("() => { const D = BreathTest.D; D.accNo = D.starterHidden = true; D.profile.age = '25-34'; D.points = 700; for (let i = 0; i < 9; i++) D.acts.push({ id: 's' + i, kind: i % 3 ? 'walk' : 'bike', km: 2.4, secs: 1700, co2: .2, car: 'car', ts: Date.now() - i * 864e5 - 36e5, end: Date.now() - i * 864e5, steps: 3000, pts: [] }); }")
        def looks(): pg.click('nav [data-v=me]'); J("() => { BreathTest.S.meSub = 'themes'; }"); R(); w(60)
        pg.click('nav [data-v=me]'); J("() => { BreathTest.S.meSub = 'settings'; }"); R(); pg.click('[data-a=me-sub][data-v=themes]'); w(150); check(pg, tag + ' looks'); ok(pg.locator('.skc').count() == 3, f'{tag} three cards at first')
        if PICS: files = PICS
        else:
            import base64; files = []
            for i, v in enumerate(SETS): f = pathlib.Path(tempfile.gettempdir()) / f'look{i}.png'; f.write_bytes(base64.b64decode(J(MADE, v).split(',')[1])); files.append(str(f))
        n0 = len(sent); pg.set_input_files('#lookIn', files); pg.wait_for_function(f"() => (BreathTest.D.looks || []).length === {len(files)} && document.documentElement.dataset.skin", timeout=60000); w(300); check(pg, tag + ' own looks'); shot('page')
        ok(max(sent[n0:] or [0]) < 20000, f'{tag} a picture was sent'); IDS = J("BreathTest.D.looks.map((x) => x.id)"); ok('data:' not in J("JSON.stringify(BreathTest.D)"), f'{tag} a picture lies in the settings')
        for i, k in enumerate(IDS):
            looks(); pg.click(f'.skc[data-v={k}]'); w(60); ok(J("document.documentElement.dataset.skin") == k, f'{tag} {i} is not on'); c = J(LUM); bad = {a: v for a, v in c.items() if v < 4.5}; ok(not bad, f'{tag} picture {i} is hard to read: {bad}')
            J("() => { BreathTest.S.toast = null; }"); pg.click('nav [data-v=home]'); w(200); check(pg, f'{tag} {i} home'); ok(pg.locator('.hh.ph .phi img').count() == 1 and pg.locator('.phb .tree').count() == 1, f'{tag} {i} picture and sapling'); shot(f'{i:02d}'); pg.click('nav [data-v=insights]'); w(70); check(pg, f'{tag} {i} history')
            shot(f'{i:02d}h') if PICS else None
        if not PICS: ok(J("BreathTest.D.looks[1].dark") == 1 and not J("BreathTest.D.looks[0].dark"), f'{tag} dark and light')
        looks(); shot('edit'); J("() => { const e = document.getElementById('le_r'); e.value = 9; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }"); w(60); ok(J("BreathTest.D.looks.at(-1).ed.r") == 9 and 'rotate(9deg)' in J("getComputedStyle(document.documentElement).getPropertyValue('--pt')"), f'{tag} the angle'); pg.click('[data-a=look-flip]'); w(50); ok('scale(-' in J("getComputedStyle(document.documentElement).getPropertyValue('--pt')"), f'{tag} mirrored'); pg.click('[data-a=look-mot][data-v=paw]'); w(50); ok(J("BreathTest.D.looks.at(-1).mot") == 'paw', f'{tag} shape of the look'); pg.click('[data-a=look-still]'); w(50); ok(pg.locator('.pfx').count() == 0, f'{tag} it still moves'); check(pg, tag + ' changing the picture'); shot('edit2'); pg.click('[data-a=look-reset]'); w(50); ok(J("Object.keys(BreathTest.D.looks.at(-1).ed).length") == 0, f'{tag} as it was')
        looks(); pg.fill('#lookNm', 'کتابخون'); pg.click('[data-a=look-name]'); w(60); ok(J("BreathTest.D.looks.at(-1).name") == 'کتابخون', f'{tag} name'); pg.click('[data-a=look-nav][data-v=tabs]'); w(60); ok(J("document.documentElement.dataset.nav") == 'tabs', f'{tag} shape')
        pg.click('[data-a=look-del]'); w(60); ok(J("BreathTest.D.looks.length") == len(IDS), f'{tag} deleted without asking'); pg.click('[data-a=look-del]'); w(80); ok(J("BreathTest.D.looks.length") == len(IDS) - 1 and J("BreathTest.D.settings.skin") == '', f'{tag} not deleted')
        pg.click('.skc[data-v=pure]'); w(60); pg.click('nav [data-v=home]'); w(120); check(pg, tag + ' nature'); shot('pure'); looks(); pg.click('.skc[data-v=""]'); w(60); ok(J("document.documentElement.dataset.skin || ''") == '' and J("document.documentElement.dataset.theme") == 'nature', f'{tag} no way back to Breath'); ok(not errs, f'{tag} errors {errs[:3]}'); b.close()
        if PICS: break
print('\n'.join(PROBLEMS) or 'looks checks passed'); sys.exit(1 if PROBLEMS else 0)
