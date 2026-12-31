# 1.0.40: his four faults in writing a post (2026-12-26): it jumps to the top, it closes without asking, the route disappears behind many photos, "Edit" cannot move photos. Run: python3 tests/e2e_post.py [folder for pictures]
import json, pathlib, struct, sys, zlib
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0]); OUT = OUTDIR
DB = {}
def pic(i):   # a picture of one colour, written by hand: the build server has no Pillow
    k = lambda n, d: struct.pack('>I', len(d)) + n + d + struct.pack('>I', zlib.crc32(n + d)); row = b'\0' + bytes((30 * i % 255, 90, 200 - 20 * i)) * 400
    return {'name': f'{i}.png', 'mimeType': 'image/png', 'buffer': b'\x89PNG\r\n\x1a\n' + k(b'IHDR', struct.pack('>IIBBBBB', 400, 500, 8, 2, 0, 0, 0)) + k(b'IDAT', zlib.compress(row * 500)) + k(b'IEND', b'')}
R0 = [[45.05 + i * .0004, 7.66 + i * .0003, 1.4] for i in range(80)]
def server(route):
    u = route.request.url; st = 200; body = []; J = json.loads(route.request.post_data or '{}') if route.request.method == 'POST' and 'rpc/' in u else {}
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif 'breath_schema' in u: body = '9.9.9'
    elif 'rpc/post_new' in u: DB['new'].append(J['p']); body = 'p9'
    elif 'rpc/post_arrange' in u:
        if DB.get('old'): st, body = 404, {'code': 'PGRST202', 'message': 'Could not find the function'}
        else: DB['arr'].append(J); body = None
    elif 'rpc/post_edit' in u: DB['edit'].append(J); body = None
    elif 'rpc/feed2' in u: body = [DB['post']]
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang}]'; DB.clear(); DB.update(new=[], arr=[], edit=[], post={'id': 'p1', 'author': 'me', 'name': 'Me', 'mine': True, 'visibility': 'friends', 'kind': 'walk', 'km': 3, 'seconds': 2400, 'co2_kg': .5, 'route': [[[q[0], q[1]] for q in R0]], 'photos': ['me/a.jpg', 'me/b.jpg', 'me/c.jpg'], 'photo': 'me/a.jpg', 'extra': {}, 'body': 'hello', 'created_at': '2026-12-26T10:00:00Z', 'cheers': 0, 'comments': 0, 'can_react': True})
        b, pg = new_page(p, errs, server); pg.set_viewport_size({'width': 360, 'height': 640}); onboard(pg, lang); J = pg.evaluate; w = pg.wait_for_timeout; shot = lambda n: pg.screenshot(path=f'{OUT}/post-{lang}-{n}.png') if OUT else None
        Sx = lambda k: J(f'BreathTest.S.{k}'); body = lambda: pg.input_value('#postBody')
        J("(r) => { const D = BreathTest.D; D.cloud.uid = D.cloud.uid || 'me'; D.profile.age = '25-34'; D.acts = [{ id: 'w1', kind: 'walk', km: 3, secs: 2400, co2: .5, ts: Date.now() - 36e5, steps: 4000, pts: r }]; BreathTest.S.groups = [{ id: 'g1', name: 'G', role: 'member' }]; BreathTest.A['post-new']({ dataset: { v: 'w1' } }); }", R0); w(500)
        # many photos: six come in, the route stays and is first
        pg.set_input_files('#onePic', []) ; J("pickPhoto && (onePic.click = () => {}, BreathTest.A['post-photo']())"); pg.set_input_files('#onePic', [pic(i) for i in range(8)]); w(1800)
        ok(J("BreathTest.S.posting.photos.length") == 6 and pg.locator('.pth').count() == 7, f'{tag} photos in the post: {J("BreathTest.S.posting.photos.length")}, places {pg.locator(".pth").count()}')
        first = lambda: J("[...document.querySelectorAll('.ov .card .car .csl')].findIndex((x) => x.querySelector('.rmap, .rmh, svg:not(button svg)'))"); ok(first() == 0, f'{tag} the route is not first: {first()}'); check(pg, tag + ' post with six photos'); shot('1')
        # a tap somewhere in the window does not move it
        pg.fill('#postBody', 'my way'); top = lambda: J("document.querySelector('.ov .card').scrollTop"); J("document.querySelector('.ov .card').scrollTop = 1e5"); y = top(); ok(y > 100, f'{tag} the window is too short for this test ({y})')
        for s in ['[data-a=post-pick][data-v=me]', '[data-a=post-pick][data-v=friends]', '[data-a=post-map]']:
            J("(s) => document.querySelector(s).scrollIntoView({ block: 'center' })", s); y = top(); pg.click(s); w(80); ok(abs(top() - y) < 3, f'{tag} {s} jumps from {y} to {top()}')
        J("document.querySelector('.ov .card').scrollTop = 1e5"); y = top(); J("BreathTest.render(true)"); ok(abs(top() - y) < 3 and body() == 'my way', f'{tag} drawing in the background moves the window or wipes the text'); shot('2')
        # order: with the buttons, and with the finger
        P = lambda: J("[BreathTest.S.posting.ra, BreathTest.S.posting.photos.length]"); a0 = J("BreathTest.S.posting.photos[0].slice(-60)")
        pg.locator('.pth').nth(0).click(); pg.click('[data-a=st-mv][data-v="1"]'); ok(P()[0] == 1 and first() == 1, f'{tag} the button does not move the route: {P()} {first()}'); shot('3')
        w(400); J("document.querySelector('.pth').scrollIntoView({ block: 'nearest' })"); w(60); f, g = pg.locator('.pth').nth(0).bounding_box(), pg.locator('.pth').nth(3).bounding_box(); pg.mouse.move(f['x'] + 30, f['y'] + 30); pg.mouse.down(); pg.mouse.move(f['x'] + 60, f['y'] + 34, steps=4); pg.mouse.move(g['x'] + 32, g['y'] + 32, steps=6); shot('4'); pg.mouse.up(); w(120)
        ok(P()[0] == 0 and J("BreathTest.S.posting.photos[2].slice(-60)") == a0, f'{tag} dragging the first photo to the fourth place: {P()}'); ok(Sx('stSel') is None, f'{tag} a drag counts as a tap')
        # leaving asks: beside the window, the back button, Cancel
        pg.mouse.click(180, 8); w(150); ok(Sx('leave') == 'posting' and Sx('posting') is not None, f'{tag} a tap beside closes without a question'); check(pg, tag + ' question'); shot('5'); J("BreathTest.goBack()"); w(80); ok(Sx('leave') is None and body() == 'my way', f'{tag} back from the question must go on writing')
        J("BreathTest.goBack()"); w(80); ok(Sx('leave') == 'posting', f'{tag} the back button closes without a question'); pg.click('[data-a=lv-stay]'); J("document.querySelector('[data-a=posting-close]').click()"); w(80); ok(Sx('leave') == 'posting', f'{tag} Cancel closes without a question')
        pg.click('[data-a=lv-save]'); w(500); ok(Sx('posting') is None and J("BreathTest.D.drafts.length") == 1, f'{tag} draft not saved')
        J("BreathTest.S.pick = { sel: {} }; BreathTest.render()"); ok(pg.locator('[data-a=dr-open]').count() == 1, f'{tag} the draft is not under New post'); check(pg, tag + ' drafts'); shot('6'); pg.click('[data-a=dr-open]'); w(500)
        ok(body() == 'my way' and P() == [0, 6] and J("BreathTest.S.posting.id") == 'w1', f'{tag} the draft came back wrong: {P()}'); J("BreathTest.goBack()"); w(80); ok(Sx('leave') is None and Sx('posting') is None and J("BreathTest.D.drafts.length") == 1, f'{tag} an untouched draft needs no question and stays')
        J("BreathTest.A['post-new']({ dataset: { v: 'w1' } })"); w(500); ok(body() == 'my way', f'{tag} the same way does not open its draft'); pg.locator('.pth').nth(0).click(); pg.click('[data-a=st-mv][data-v="1"]'); J("document.querySelector('[data-a=post-send]').click()"); w(1500)
        N = DB['new'][-1] if DB['new'] else {}; ok(len(N.get('photos') or []) == 6 and N.get('route') and N['extra'].get('ra') == 1, f'{tag} sent: {len(N.get("photos") or [])} photos, extra {N.get("extra")}'); ok(J("BreathTest.D.drafts.length") == 0, f'{tag} the draft stays after sending')
        J("BreathTest.A['post-new']({ dataset: { v: 'w1' } })"); w(300); J("BreathTest.goBack()"); w(80); ok(Sx('posting') is None and Sx('leave') is None, f'{tag} nothing written: no question')
        # a post that is already there: the route first, "Edit" moves photos
        J("BreathTest.S.screen = 'together'; BreathTest.S.togTab = 'feed'; BreathTest.S.soc = 'friends'; BreathTest.S.feedList = null; loadFeed()"); w(600); ok(J("[...document.querySelectorAll('.pcard .csl')].findIndex((x) => x.querySelector('.rmap, .rmh, svg'))") == 0, f'{tag} feed: the route is not first')
        # 1.0.41: two fingers enlarge a photo, a hard swipe moves one photo, the heart is red
        cd = pg.context.new_cdp_session(pg); cd.send('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5}); J("document.querySelector('.pmw').scrollIntoView({ block: 'center' })"); w(100); q = pg.locator('.pmw').first.bounding_box(); X, Y = q['x'] + q['width'] / 2, q['y'] + q['height'] / 2
        tch = lambda typ, *pt: cd.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pt)]})
        tch('touchStart', (X - 30, Y), (X + 30, Y)); [tch('touchMove', (X - d, Y), (X + d, Y)) for d in (40, 55, 70)]; w(60); z = J("(document.querySelector('.pzoom') || { style: {} }).style.transform"); shot('8'); ok(z and 'scale(2.3' in z, f'{tag} two fingers on a photo: {z}'); tch('touchEnd'); w(400); ok(pg.locator('.pzoom').count() == 0 and J("document.querySelector('.pmw .car').scrollLeft") == 0 and Sx('post') is None, f'{tag} the photo does not go back')
        d = 1 if lang == 'fa' else -1; x0 = 180 - d * 150; tch('touchStart', (x0, Y)); [(tch('touchMove', (x0 + d * k * 42, Y)), w(6)) for k in range(1, 8)]; tch('touchEnd'); w(1200); n = J("(() => { const c = document.querySelector('.pmw .car'); return Math.round(Math.abs(c.scrollLeft) / c.clientWidth); })()"); ok(n == 1 and J("getComputedStyle(document.querySelector('.pmw .csl')).scrollSnapStop") == 'always', f'{tag} one hard swipe moved {n} photos')
        J("BreathTest.S.view = { g: 'p:p1', i: 0 }; BreathTest.render(true); document.querySelectorAll('.vw img').forEach((i) => { const c = document.createElement('canvas'); c.width = 400; c.height = 500; c.getContext('2d').fillRect(0, 0, 400, 500); i.src = c.toDataURL(); })"); w(300)
        tch('touchStart', (150, 300), (210, 300)); [tch('touchMove', (180 - d, 300), (180 + d, 300)) for d in (40, 60, 75)]; tch('touchEnd'); w(100); z = J("[+document.querySelector('.vw img').dataset.z, document.querySelector('.vw img').getBoundingClientRect().width]"); ok(2.3 < z[0] < 2.7 and z[1] > 800, f'{tag} zoom in the viewer {z}'); J("BreathTest.goBack()"); w(80)
        col = J("(() => { const b = document.querySelector('.pas .pa'); b.classList.add('on'); const c = getComputedStyle(b).color; b.classList.remove('on'); return c; })()"); ok(col == 'rgb(224, 38, 60)', f'{tag} the heart is {col}'); cd.send('Emulation.setTouchEmulationEnabled', {'enabled': False}); J("document.querySelector('.scr').scrollTop = 0")
        pg.click('[data-a=post-menu]'); pg.click('[data-a=post-edit]'); w(150); ok(pg.locator('.pth').count() == 4, f'{tag} Edit shows no photos: {pg.locator(".pth").count()}'); pg.fill('#peBody', 'new words'); pg.locator('.pth').nth(1).click(); pg.click('[data-a=st-mv][data-v="1"]'); ok(pg.input_value('#peBody') == 'new words', f'{tag} moving wipes the text'); check(pg, tag + ' edit'); shot('7')
        J("BreathTest.goBack()"); w(80); ok(Sx('leave') == 'edit', f'{tag} back from Edit does not ask'); DB['old'] = 1; pg.click('[data-a=lv-pe]'); w(400); ok(Sx('postEdit') == 'p1' and not DB['edit'], f'{tag} on an older server the edit must stay open'); DB['old'] = 0; pg.click('[data-a=pe-save]'); w(400)
        ok(DB['arr'][-1:] == [{'id': 'p1', 'paths': ['me/b.jpg', 'me/a.jpg', 'me/c.jpg'], 'ra': 0}] and DB['edit'][-1:] == [{'id': 'p1', 'body': 'new words'}] and Sx('postEdit') is None, f'{tag} edit sent {DB["arr"]} {DB["edit"]}')
        ok(J("document.querySelector('.pcard .csl:nth-child(2) img').dataset.pm") == 'me/b.jpg', f'{tag} the new order is not on the page'); E = [e for e in errs if '404' not in e]; ok(not E, f'{tag} errors {E[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'post checks passed'); sys.exit(1 if PROBLEMS else 0)
