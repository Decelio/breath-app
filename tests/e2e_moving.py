# The moving route of a shared way (1.0.47) in the feed: a new post, one shared again, one with photos, drawn anew; and after the map could not be reached for a moment (his fault of 2026-12-29:
# "the moving route of the shares is gone": one failed answer left the map maker empty until the app was closed). Run: python3 tests/e2e_moving.py
import pathlib, re, sys
SRC = pathlib.Path(__file__).with_name('e2e_film.py').read_text(encoding='utf8'); OUT2 = sys.argv[1] if len(sys.argv) > 1 else ''; sys.argv = sys.argv[:1]; exec(SRC[:SRC.rindex('\nwith sync_playwright() as p:')]); OFF = {'on': False, 'asked': 0}; good = tiles
def tiles(route): OFF['asked'] += 1; return route.abort() if OFF['on'] else good(route)
FEED = """(r) => { window.BreathMaps = true; const D = BreathTest.D; D.profile.age = '25-34'; D.settings.privTrim = 0; D.acts = [{ id: 'w1', kind: 'walk', km: 3.2, secs: 2400, co2: .5, ts: Date.now() - 36e5, steps: 4000, pts: r }]; BreathTest.save();
  const R = postRoute(findAct('w1')), now = new Date().toISOString(), P = (id, mv, x) => Object.assign({ id, author: 'u1', name: 'Mina', kind: 'walk', km: 3, seconds: 2000, co2_kg: .4, route: R, created_at: now, cheers: 0, comments: 0, can_react: true, extra: { mv } }, x || {});
  S.screen = 'together'; S.togTab = 'feed'; S.soc = 'friends'; S.feedList = [P('new', 'live'), Object.assign(P('again', '', { orig: P('o', 'live'), kind: null, route: null })), P('photo', 'live', { photos: ['u1/a.jpg'], photo: 'u1/a.jpg', extra: { mv: 'live', ar: .8, ra: 0 } }), P('still', '')]; BreathTest.render(); }"""
SEE = "() => Object.fromEntries([...document.querySelectorAll('.pcard')].map((c) => [c.dataset.pid, c.querySelector('.mvl animateMotion') ? 'moves' : c.querySelector('img.rmi') ? 'map' : 'line']))"
WANT = {'new': 'moves', 'again': 'moves', 'photo': 'moves', 'still': 'map'}; ALL = "() => document.querySelectorAll('.mvl animateMotion').length === 3 && document.querySelectorAll('.pcard[data-pid=still] img.rmi').length === 1"
with sync_playwright() as p:
    for off in [False, True]:
        errs = []; tag = '[map reached late]' if off else '[map there]'; DB.clear(); DB.update(asked=[], find=[], known=[]); OFF.update(on=off, asked=0)
        b, pg = new_page(p, errs, server); pg.context.route(re.compile('tiles.openfreemap.org'), tiles); onboard(pg, 'fa'); J = pg.evaluate; J(FEED, R0)
        if off:
            pg.wait_for_timeout(14000); ok(J(SEE) == {k: 'line' for k in WANT}, f'{tag} without a map there must still be a line: {J(SEE)}'); n = OFF['asked']; ok(n < 12, f'{tag} the server is asked too often: {n}'); OFF['on'] = False   # nothing is touched from here on: it has to come back by itself
        try: pg.wait_for_function(ALL, timeout=75000)
        except Exception: pass
        ok(J(SEE) == WANT, f'{tag} {J(SEE)}'); J("BreathTest.render(true)"); pg.wait_for_timeout(200); ok(J(SEE) == WANT, f'{tag} drawn anew: {J(SEE)}'); b.close()
# the share page: the cards with the route are there, and when they cannot be there it says why (his question of 2026-12-29: "again there is no way to share the path, why?")
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang} share]'; OFF['on'] = False; DB.clear(); DB.update(asked=[], find=[], known=[]); b, pg = new_page(p, errs, server); pg.context.route(re.compile('tiles.openfreemap.org'), tiles); onboard(pg, lang); J = pg.evaluate
        J("""async (r) => { window.BreathMaps = true; const D = BreathTest.D, n = Date.now(), A = (id, x) => Object.assign({ id, kind: 'walk', km: 1.18, secs: 958, co2: 0, ts: n - 36e5, end: n - 26e5, steps: 1550, pts: [] }, x); D.profile.age = '25-34';
          D.acts = [A('gps', { pts: r }), A('steps', { auto: true, sw: true }), A('short', { pts: r.slice(0, 6) }), A('late', { rt: 1, pts: undefined })]; await Pics.put('rlate', r); unsaved(D.acts[3], []); D.settings.ghost = true; D.settings.hideM = 200; BreathTest.save(); }""", R0)
        for k, route, why in [('gps', True, ''), ('late', True, ''), ('steps', False, 'nr_auto'), ('short', False, 'nr_hid')]:
            J("(k) => openShare(k)", k); pg.wait_for_function("() => S.share && S.share.tpl", timeout=20000); pg.wait_for_timeout(500); L = J("[...document.querySelectorAll('#shCar .sh-card')].map((c) => c.dataset.k)")
            ok(('map' in L and 'live' in L and 'route' in L) == route, f'{tag} {k}: cards {L}'); ok(pg.locator('#noRoute').count() == (0 if route else 1), f'{tag} {k}: the reason'); check(pg, f'{tag} {k}')
            if why: ok(J("(w) => t(w)", why) in pg.inner_text('#noRoute'), f'{tag} {k}: {pg.inner_text("#noRoute")}')
            if OUT2: pg.screenshot(path=f'{OUT2}/share-{lang}-{k}.png')
            if k == 'steps': ok('≈' in J("approx(findAct('steps'))"), f'{tag} a distance out of steps without the sign for an estimate')
            J("S.share = null; BreathTest.render()")
        J("(k) => openShare(k)", 'steps'); pg.wait_for_timeout(600); pg.click('[data-a=nr-go]'); pg.wait_for_timeout(300); ok(J("!S.share && S.screen === 'me' && S.meSub === 'gps'"), f'{tag} the button leads to the location check'); b.close()
print('\n'.join(PROBLEMS) or 'moving routes checks passed'); sys.exit(1 if PROBLEMS else 0)
