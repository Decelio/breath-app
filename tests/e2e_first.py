# 1.0.47 (his fault of 2026-12-28: "the first visit to Social hangs on Loading, only another tab and back helps"): the answers of the server come late, in any order, or not at all. Run: python3 tests/e2e_first.py
import pathlib, random, json, sys
exec(pathlib.Path(__file__).with_name('e2e_follow.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0])
POST = lambda i: {'id': f'p{i}', 'author': f'u{i % 4}', 'name': f'N{i}', 'handle': 'n', 'group_id': None, 'kind': 'walk' if i % 3 else None, 'km': 2.1, 'seconds': 1500, 'co2_kg': .3, 'estimated': False, 'route': [[[45.06, 7.68], [45.07, 7.69]]] if i % 3 else None, 'photo': None, 'photos': None, 'extra': {'gain': 3} if i % 2 else None, 'body': f'post {i}', 'created_at': '2026-12-27T10:00:00Z', 'cheers': 0, 'comments': 0, 'mine': False, 'visibility': 'friends'}
N = int(sys.argv[1]) if len(sys.argv) > 1 else 6; BAD = []
def ok(c, m):
    if not c: BAD.append(m); print('FAIL', m)
with sync_playwright() as p:
    for n in range(N):
        random.seed(n); errs = []; SV = Server(); hold = []; feeds = []
        def srv(route, request=None):
            if 'feed2' in route.request.url: feeds.append(1); return hold.append(lambda: route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps([POST(i) for i in range(31 if n % 2 else 5)])))
            hold.append(lambda: SV(route))
        def drain(k=99):
            random.shuffle(hold)
            for _ in range(min(k, len(hold))):
                f = hold.pop()
                try: f()
                except Exception: pass   # the page has given up this question
        b, pg = new_page(p, errs, srv); J = pg.evaluate; w = pg.wait_for_timeout
        pg.click('[data-a=ob-next]'); pg.click('[data-a=lang][data-v=en]'); pg.click('[data-a=ob-next]'); pg.fill('#obName', 'A')
        for s in range(4):
            if s == 0: pg.click('[data-a=ob-set][data-v="25-34"]')
            pg.click('[data-a=ob-next]'); w(60)
        for _ in range(4): pg.click('[data-a=impact-next]'); w(60)
        if n % 3:
            for _ in range(8): drain(); w(150)
        J("() => { BreathTest.S.feedList = null; BreathTest.S.togTab = 'feed'; BreathTest.S.soc = 'friends'; BreathTest.A.nav({ dataset: { v: 'together' } }); }")
        for _ in range(40): w(50); drain(2)
        for _ in range(8): drain(); w(120)
        x = pg.inner_text('.scr'); ok('Loading' not in x and 'post 1' in x, f'[{n}] the posts are there but not on the screen: {x[:80]!r} {J("typeof BreathTest.S.feedList")}'); ok(not [e for e in errs if 'JS' in e], f'[{n}] {errs[:2]}')
        if n < 2:   # the first question is never answered: it is asked again by itself; the next start shows the last posts at once; no answer at all: a button, no endless waiting
            hold.clear(); feeds.clear(); J("() => { BreathTest.S.feedList = null; BreathTest.A.nav({ dataset: { v: 'home' } }); BreathTest.S.togTab = 'feed'; BreathTest.S.soc = 'friends'; BreathTest.A.nav({ dataset: { v: 'together' } }); }"); w(500); hold.clear(); ok(pg.locator('.scr .skel').count() > 0 or 'post 1' in pg.inner_text('.scr'), f'[{n}] nothing is shown while it waits'); w(3200); ok(len(feeds) == 2, f'[{n}] asked {len(feeds)} times'); drain(); w(300); drain(); w(300); ok('post 1' in pg.inner_text('.scr'), f'[{n}] the second question did not help'); w(1800)
            hold.clear(); pg.reload(); w(900); J("() => { BreathTest.S.togTab = 'feed'; BreathTest.S.soc = 'friends'; BreathTest.A.nav({ dataset: { v: 'together' } }); }"); w(250); ok('post 1' in pg.inner_text('.scr'), f'[{n}] the last posts are not there at once: {pg.inner_text(".scr")[:90]!r}')
            J("() => { BreathTest.S.feedList = 'error'; BreathTest.render(); }"); ok(pg.locator('[data-a=feed-again]').count() == 1, f'[{n}] no way to try again')
        b.close()
print('first visit checks passed' if not BAD else f'{len(BAD)} failed'); sys.exit(bool(BAD))
