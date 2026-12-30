"""Phone pictures for Google Play (1080 x 2160), English and Persian: store/screenshots/<lang>-1-home.png … Invented people, no real map or route. Run: python3 tests/store_shots.py [other folder]"""
import os, pathlib, sys
os.environ['DPR'] = '3'
PLACE = sys.argv[1] if len(sys.argv) > 1 else ''
HERE = pathlib.Path(__file__).resolve().parent; __file__ = str(HERE / 'x.py'); sys.argv = sys.argv[:1]
exec((HERE / 'e2e_guard.py').read_text(encoding='utf8').rsplit('\nwith sync_playwright() as p:', 1)[0])
DIR = pathlib.Path(PLACE) if PLACE else HERE.parent / 'store' / 'screenshots'; DIR.mkdir(parents=True, exist_ok=True); bad = []
with sync_playwright() as p:
    for lang, (sara, mina, ali, me) in {'en': ('Sara', 'Mina', 'Tom', 'Leo'), 'fa': ('سارا', 'مینا', 'علی', 'امیر'), 'it': ('Sara', 'Giulia', 'Marco', 'Luca'), 'de': ('Sara', 'Lena', 'Tom', 'Jonas'), 'nl': ('Sara', 'Emma', 'Daan', 'Bram')}.items():
        reset(guardian=True, theirs=[mina, ali], mine=[prom('a', True, 'g1', sara, 'days', 5, 3, -4, True), prom('b', False, 'm0', mina, 'km', 15, 9.5, -3)]); DB['circle'][0]['name'] = sara
        errs = []; b, pg = start(p, errs, lang); J = pg.evaluate; pg.set_viewport_size({'width': 360, 'height': 720})
        J("""(n) => { const D = BreathTest.D, S = BreathTest.S; D.profile.name = n; D.acts = []; const now = new Date(); now.setHours(8, 40, 0, 0); const T = Math.min(now.getTime(), Date.now() - 36e5);
          for (let d = 0; d < 34; d++) { if ([5, 11, 17, 23, 26].includes(d)) continue; const w = d % 4 !== 1, km = w ? 2.1 + (d * 7 % 9) / 5 : 5.2 + d % 3, s = Math.round(km * (w ? 720 : 235)); D.acts.push({ id: 'x' + d, kind: w ? 'walk' : 'bike', km: +km.toFixed(2), secs: s, co2: +(km * .17).toFixed(2), car: 'car', ts: T - d * 864e5, end: T - d * 864e5 + s * 1000, steps: w ? Math.round(km * 1300) : 0, pts: [] });
            const y = new Date(T - d * 864e5), k = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'); D.stepHist[k] = 4300 + (d * 1733) % 5200; } D.settings.ttOff = D.settings.wkOff = true; ['en', 'fa', 'it', 'de', 'nl'].forEach((l) => { window.I18N[l].demoTag = ''; }); S.toast = null; BreathTest.save && BreathTest.save(); }""", me)
        J("() => { const st = document.createElement('style'); st.textContent = '.toast,.tt-fab,.tt-say{display:none!important}'; document.head.appendChild(st); }")
        def snap(n):
            J("() => { BreathTest.S.toast = null; document.querySelectorAll('.home small, .home span, .home div').forEach((e) => { if (!e.children.length) e.textContent = e.textContent.replace(/ · $/, ''); }); }"); pg.wait_for_timeout(900); check(pg, f'[{lang}] {n}'); f = DIR / f'{lang}-{n}.png'; pg.screenshot(path=str(f)); w_, h_ = __import__('struct').unpack('>II', f.read_bytes()[16:24]); (w_, h_) == (1080, 2160) or bad.append(f'{f.name}: {w_} x {h_}')
        top = lambda s: (J("(s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'start' }); const q = document.querySelector('.scr'); if (e && q) q.scrollTop -= 14; }", s), pg.wait_for_timeout(200))
        J("BreathTest.A.nav({ dataset: { v: 'home' } })"); pg.wait_for_timeout(2500); snap('1-home'); J("BreathTest.A['wk-guard']()"); pg.wait_for_timeout(700); snap('2-guardian')
        J("BreathTest.A['wk-body']()"); pg.wait_for_timeout(700); snap('3-health'); J("BreathTest.A.nav({ dataset: { v: 'home' } }); BreathTest.A.nav({ dataset: { v: 'insights' } }); BreathTest.S.insTab = 'history'; BreathTest.render()"); pg.wait_for_timeout(400); J("document.querySelector('.scr .cal').closest('.card').id = 'calC'"); top('#calC'); snap('4-history')
        J("BreathTest.S.togTab = 'guard'; BreathTest.A['hide-open']({ dataset: { v: '" + day(-1) + "' } })"); snap('5-privacy'); J("BreathTest.S.hd = null; BreathTest.render()")
        J("BreathTest.A['me-sub']({ dataset: { v: 'themes' } }); BreathTest.S.screen = 'me'; BreathTest.render()"); snap('6-looks'); b.close(); bad += [f'{lang}: {e}' for e in errs if '404' not in e][:3]
bad += PROBLEMS; print('\n'.join(bad) or 'store pictures: ' + str(DIR)); sys.exit(1 if bad else 0)
