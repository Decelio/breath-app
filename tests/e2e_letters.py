# Large letters: a phone set to bigger text makes every letter of Breath 1.3 times as big. No word may leave its box then. Run: python3 tests/e2e_letters.py [folder for pictures]
# The browser has no such switch, so a copy of www/ gets every font size multiplied.
import atexit, pathlib, re, shutil, sys, tempfile
PICS = sys.argv[1] if len(sys.argv) > 1 else ''; sys.argv = sys.argv[:1]; HERE = pathlib.Path(__file__)
exec(HERE.with_name('e2e_guard.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
WWW = ROOT.parent; TMP = pathlib.Path(tempfile.mkdtemp()); atexit.register(shutil.rmtree, TMP, True)
def bigger(f):
    d = TMP / str(f)
    if d.exists(): return d / 'index.html'
    shutil.copytree(WWW, d)
    for x in [d / 'index.html', d / 'chat.js', d / 'mention.js', d / 'tree.js', d / 'map.js', *(d / 'app').glob('*.js')]:
        s = x.read_text(encoding='utf8'); s = re.sub(r'font-size:\s*((?:clamp|min|max|calc)\([^;"]*?\)(?=[;"}])|\$\{[^}]*\}px|[\d.]+px)', lambda m: f'font-size:calc({m[1]} * {f})', s)
        x.write_text(re.sub(r'(font:[^;"}]*?)([\d.]+)px/', lambda m: f'{m[1]}{float(m[2]) * f:.2f}px/', s), encoding='utf8')
    return d / 'index.html'
# words that stick out of the button, chip or tile around them, and tiles whose content is higher than they are
OUTSIDE = """() => { const root = [...document.querySelectorAll('#app .ov')].pop() || document.getElementById('app'), w = document.createTreeWalker(root, 4), bad = new Set(); let n;
  while ((n = w.nextNode())) { const e = n.parentElement, box = e.closest('button,.btn,.pill,.chip'); if (!n.textContent.trim() || !box || box.closest('nav,.sr') || e.closest('svg')) continue; const b = box.getBoundingClientRect(), g = document.createRange(), fs = parseFloat(getComputedStyle(e).fontSize); if (!b.width) continue; g.selectNodeContents(n);
    let dots = false; for (let a = e; a && a !== box.parentElement; a = a.parentElement) { const s = getComputedStyle(a); if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' || /auto|scroll/.test(s.overflowX + s.overflowY)) dots = true; } if (dots) continue;
    for (const r of g.getClientRects()) { const m = (r.top + r.bottom) / 2; if (r.width > 2 && (r.left < b.left - 1 || r.right > b.right + 1 || m - fs * .4 < b.top - 1 || m + fs * .4 > b.bottom + 1)) bad.add(n.textContent.trim().slice(0, 40)); } }
  return [...bad]; }"""
with sync_playwright() as p:
    for f, wide in [(1.3, 360), (1.3, 330), (1, 330)]:
        ROOT = bigger(f)
        for lang in ['fa', 'en', 'it', 'de', 'nl']:
            errs = []; reset(guardian=True, theirs=['Mina', 'Alessandra Maria'], mine=[prom('d', True, 'g1', 'Sara', 'days', 4, 2, -3)]); b, pg = start(p, errs, lang); pg.set_viewport_size({'width': wide, 'height': 700}); J = pg.evaluate; tag = f'[{lang} x{f} {wide}]'
            def look(name):
                pg.wait_for_timeout(120)
                for x in J(OUTSIDE): fail(f'{tag} {name}: "{x}" leaves its box')
                if J("document.getElementById('app').scrollWidth > innerWidth + 1"): fail(f'{tag} {name}: wider than the screen')
                if PICS: pg.screenshot(path=f'{PICS}/letters-{lang}-{f}-{wide}-{name}.png')
            to = lambda s: J("(s) => { const S = BreathTest.S; for (const k of ['person', 'more', 'prom', 'daily', 'day', 'detail', 'trAsk', 'ten', 'cof', 'toast']) S[k] = null; Object.assign(S, { meSub: null }, s); BreathTest.render(); }", s)
            J("() => { const D = BreathTest.D; for (let i = 0; i < 30; i++) D.stepHist[BreathTest.daysAgo(i)] = 16800 + i * 37; D.daily = { days: [1, 2, 3, 4, 5], home: { la: 45.05, lo: 7.68, n: 'Castello del Valentino, Viale Mattioli 39' }, work: { la: 45.06, lo: 7.66, n: 'Politecnico di Torino, Corso Duca degli Abruzzi 24' } }; BreathTest.save(); }")
            to({'screen': 'home'}); J("document.querySelectorAll('.hchips b')[0].textContent = num(12.6, 1) + ' ' + t('km')"); look('home')
            J("() => { BreathTest.D.keepCar = BreathTest.D.acts.map((a) => a.car); BreathTest.D.acts.forEach((a) => { a.co2 = 0; a.car = undefined; }); }"); to({'screen': 'home'}); look('home-ask'); J("() => { BreathTest.D.acts.forEach((a, i) => { a.car = BreathTest.D.keepCar[i]; }); delete BreathTest.D.keepCar; }")
            to({'screen': 'home', 'daily': {'w': '', 'q': '', 'res': None}}); look('everyday')
            for tab in ['history', 'ranks', 'patterns', 'health']: to({'screen': 'insights', 'insTab': tab}); look(tab)
            for tab in ['guard', 'ranks', 'feed', 'chats', 'people', 'groups', 'gset']: to({'screen': 'together', 'togTab': tab}); look(tab)
            for k, v, tab in [('guardK', 'i', 'guard'), ('guardK', 'me', 'guard'), ('chatK', 'dm', 'chats'), ('chatK', 'g', 'chats'), ('soc', 'me', 'feed'), ('soc', 'friends', 'feed'), ('soc', 'all', 'feed')]: to({'screen': 'together', 'togTab': tab, k: v}); look(f'{tab} {v}')
            for sub in [None, 'general', 'tracking', 'reminders', 'privacy', 'tools', 'guide']: to({'screen': 'me', 'meSub': sub}); look('me' if not sub else sub)
            to({'screen': 'home'}); pg.click('nav .go'); look('recorder')
            if errs: fail(f'{tag} errors {errs[:3]}')
            b.close()
print('\n'.join(dict.fromkeys(PROBLEMS)) or 'large letters checks passed'); sys.exit(1 if PROBLEMS else 0)
