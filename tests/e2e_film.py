# 1.0.42: a way as a film (line and 3D flight), the question before the app closes, friends from the contacts. Run: python3 tests/e2e_film.py [folder for pictures and films]
import base64, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from tiles import tile
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0]); OUT = OUTDIR
DB = {}
WAY = [[45.0628, 7.6936], [45.0600, 7.6908], [45.0571, 7.6881], [45.0540, 7.6862], [45.0512, 7.6858], [45.0498, 7.6835], [45.0520, 7.6822], [45.0550, 7.6835], [45.0580, 7.6858]]
R0 = [[a[0] + (b[0] - a[0]) * k / 14, a[1] + (b[1] - a[1]) * k / 14, 1.4] for a, b in zip(WAY, WAY[1:]) for k in range(14)]
def server(route):
    u = route.request.url; st = 200; body = []; J = json.loads(route.request.post_data or '{}') if route.request.method == 'POST' and 'rpc/' in u else {}
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif 'breath_schema' in u: body = '9.9.9'
    elif 'rpc/contacts_find' in u:
        DB['asked'].append(J['hashes'])
        if DB.get('st'): st, body = DB['st']
        else: body = [{'h': h, 'user_id': 'u' + str(i), 'name': 'Mina <b>', 'handle': 'mina', 'relation': 'none'} for i, h in enumerate(J['hashes']) if h in DB['known']]
    elif 'rpc/set_phone_find' in u: DB['find'].append(J['number']); body = None
    elif 'rpc/phone_find_on' in u: body = bool(DB['find'] and DB['find'][-1])
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
def tiles(route):   # an invented city (tests/tiles.py)
    u = route.request.url; H = {'access-control-allow-origin': '*'}
    if u.endswith('/planet'): return route.fulfill(status=200, content_type='application/json', headers=H, body=json.dumps({'tilejson': '3.0.0', 'tiles': ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'], 'minzoom': 0, 'maxzoom': 14}))
    route.fulfill(status=200, content_type='application/x-protobuf', headers=H, body=tile(*map(int, re.findall(r'/t/(\d+)/(\d+)/(\d+)', u)[0])) if '/t/' in u else b'')
def boxes(b, a=0, z=None):
    z = len(b) if z is None else z; o = []
    while a < z: n = int.from_bytes(b[a:a + 4], 'big'); o.append((b[a + 4:a + 8].decode(), a, n)); a += n
    return o
INIT = """window.BreathMaps = true; const real = window.plug;"""
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang}]'; DB.clear(); DB.update(asked=[], find=[], known=['b' * 64])
        b, pg = new_page(p, errs, server); pg.set_viewport_size({'width': 380, 'height': 760}); pg.context.route(re.compile('tiles.openfreemap.org'), tiles); onboard(pg, lang); J = pg.evaluate; w = pg.wait_for_timeout; shot = lambda n: pg.screenshot(path=f'{OUT}/film-{lang}-{n}.png') if OUT else None
        J("(r) => { window.BreathMaps = true; const D = BreathTest.D; D.profile.age = '25-34'; D.settings.privTrim = 0; D.acts = [{ id: 'w1', kind: 'walk', km: 3.2, secs: 2400, co2: .5, ts: Date.now() - 36e5, steps: 4000, pts: r }]; BreathTest.save(); MANY.slow1 = MANY.slow = 1e9; FILM.live.s = 1.2; FILM.live.tail = .3; FILM.fly.s = 1.2; FILM.fly.tail = .8; Object.assign(FILM.city, { s: 1.2, max: 1.2, tail: .5 }); }", R0)
        # the studio offers both films, each with a still picture and a button; sending waits for the film
        J("openShare('w1')"); pg.wait_for_function("Object.keys(S.share.img).length >= 7", timeout=90000); ks = J("shareTpls(findAct('w1'))"); ok(ks[:5] == ['map', 'live', 'fly', 'city', 'map3'], f'{tag} cards: {ks}')
        go = lambda k: (J("(k) => { document.querySelector(`.sh-card[data-k=\"${k}\"]`).scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }); }", k), w(500))
        for k in ['live', 'fly', 'city']:
            go(k); ok(J("S.share.tpl") == k, f'{tag} the card {k} is not in front: {J("S.share.tpl")}'); ok(not pg.locator('#shGo [data-v=save]').is_disabled(), f'{tag} {k}: the buttons must work before the film is made'); ok(not pg.locator('#shGo [data-v=copy]').is_visible(), f'{tag} {k}: copy is offered for a film')
            check(pg, f'{tag} {k} card'); shot(k + '-card'); pg.click(f'[data-a=film-go][data-v={k}]'); w(250); ok(pg.locator('[data-a=film-stop]').count() == 1, f'{tag} {k}: no progress'); shot(k + '-make')
            pg.wait_for_function("(k) => !S.share.mk", arg=k, timeout=240000); v = J("(k) => (S.share.vid || {})[k] || null", k); ok(v, f'{tag} {k}: no film ({J("S.filmErr || document.body.innerText.slice(-80)")})')
            if not v: continue
            w(600); q = J("() => { const v = document.querySelector('.sh-card[data-k=' + S.share.tpl + '] video'); return v && [v.videoWidth, v.videoHeight, v.duration, v.error && v.error.message]; }"); fr = J(f"FILM.{k}"); ok(q and q[0] == 1080 and q[1] == 1344 and abs(q[2] - fr['s'] - fr['tail']) < .1, f'{tag} {k}: the film is {q}')
            ok(not pg.locator('#shGo [data-pic]').first.is_disabled(), f'{tag} {k}: a finished film cannot be sent'); check(pg, f'{tag} {k} film'); shot(k + '-done')
            raw = base64.b64decode(J("async (k) => { const u = new Uint8Array(await (await fetch(S.share.vid[k].url)).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 9e3) s += String.fromCharCode(...u.subarray(i, i + 9e3)); return btoa(s); }", k)); B = boxes(raw); ok([x[0] for x in B] == ['ftyp', 'moov', 'mdat'] and B[-1][1] + B[-1][2] == len(raw), f'{tag} {k}: boxes {B}')
            if OUT: pathlib.Path(f'{OUT}/{lang}-{k}.mp4').write_bytes(raw)
        # 1.0.47: a tap on a place before the film is there makes the film, never a still picture; on the phone it goes out by itself
        J("() => { const s = S.share; URL.revokeObjectURL(s.vid.live.url); delete s.vid.live; window.__sent = []; window.__ss = window.sendShare; }"); go('live'); pg.click('#shGo [data-v=save]'); w(200); ok(J("!!S.share.mk && S.share.after === 'save'"), f'{tag} a tap before the film does not make it'); pg.wait_for_function("() => !S.share.mk", timeout=240000); ok(J("!!S.share.vid.live && !S.share.after"), f'{tag} the film after a tap: {J("S.filmErr")}')
        # inside Breath: my page and a chat get the moving map too
        for k, mv in [('live', 'live'), ('city', 'fly'), ('map', '')]:
            go(k); ok(J("S.share.tpl") == k, f'{tag} {k} is not in front'); J("BreathTest.A['sh-to']({ dataset: { v: 'page' } })"); w(300); ok((J("(S.posting || {}).mv") or '') == mv, f'{tag} post from {k}: {J("(S.posting || {}).mv")}')
            if mv: pg.wait_for_function("() => document.querySelectorAll('.csl .mvl path').length >= 3 && document.querySelector('.csl .mvl animateMotion')", timeout=60000); check(pg, f'{tag} post {k}'); shot('post-' + k)
            ok(J("(m) => { const h = pMedia({ id: 'x', name: 'A', kind: 'walk', km: 3, route: postRoute(findAct('w1')), extra: { mv: m } }), n = pMedia({ id: 'x', name: 'A', kind: 'walk', km: 3, route: postRoute(findAct('w1')), extra: { mv: m, nomap: 1 } }); return h.includes('mvm') === !!m && !n.includes('mvm'); }", mv), f'{tag} the post of others: {k}')
            J("S.posting = null; BreathTest.render()"); c = J("(k) => { const c = wayCard(findAct('w1'), k); return [c.mv || '', (routeOf(c.r) || []).flat().length, JSON.stringify(c).length, c.r]; }", k); ok(c[0] == mv and c[1] > 5 and c[2] <= 600 and '@' not in c[3], f'{tag} card of {k}: {c}')
            J("openShare('w1')"); pg.wait_for_function("Object.keys(S.share.img).length >= 7", timeout=90000)
        far = J("(() => { const a = findAct('w1'), r = postRoute(a), c = wayCard(a, 'live'), q = routeOf(c.r).flat(); let m = 0; for (const p of q) m = Math.max(m, Math.min(...r.flat().map((z) => hav({ la: p[0], lo: p[1] }, { la: z[0], lo: z[1] })))); return m; })()"); ok(far < 12, f'{tag} the card draws another way: {far} m')
        ok(J("wayCard(findAct('w1'), 'poster').r === undefined && cardMap({ t: 'act', k: 'walk', r: '<img src=x>' }) === '' && !cardMap({ t: 'act', k: 'walk', r: 5 })"), f'{tag} a card without a map')
        J("(() => { const c = wayCard(findAct('w1'), 'live'); window.Chat.share('x', c); })()"); w(1500); ok(pg.locator('.tg-map .mvl').count() == 1, f'{tag} the card in the share sheet does not move'); check(pg, f'{tag} chat card'); shot('chat-card'); J("S.shareTxt = null; S.shareCard = null; BreathTest.render()"); J("openShare('w1')"); pg.wait_for_function("Object.keys(S.share.img).length >= 7", timeout=90000); go('live'); J("filmMake('live')"); pg.wait_for_function("() => !S.share.mk", timeout=240000)
        with pg.expect_download() as d: J("navigator.canShare = undefined; navigator.share = undefined; sendShare('save')")
        ok(d.value.suggested_filename.endswith('.mp4'), f'{tag} saved as {d.value.suggested_filename}')
        # 1.0.43: several days and types in one film: a scene for each place, sums that only grow, the way used most
        # 1.0.47: where the steps of a watch get stuck: every state says what to do, nothing is claimed that is not so
        J("BreathTest.A['sh-close']()"); T = lambda key, **v: J("([k, v]) => tf(k, v)", [key, v]); n = 'Samsung Health'; ap = lambda st: {'sdk': 34, 'apps': [{'id': 'com.sec.android.app.shealth', 'name': n, 'ver': '6.1', 'state': st}]}
        for q, src, want, no in [({'sdk': 34, 'apps': []}, None, T('hwAppNo2', n=n), 'hwMaySam'), (ap('no'), None, T('hwOld', n=n, v='6.1'), 'hwMaySam'), (ap('ask'), None, T('hwMaySam', n=n), 'hwAppNo2'), (ap('ok'), [], T('hwGotNo'), 'hwMaySam'), (ap('maybe'), [{'id': 'com.sec.android.app.shealth', 'name': n, 'day': 3210, 'week': 9, 'at': 1}], T('hwMay', n=n), 'hwMaySam')]:
            J("([q, s]) => { S.hcApps = q; S.hcSrc = s; S.hcErr = ''; BreathTest.D.settings.health = !!s; S.hcHelp = true; BreathTest.render(); }", [q, src]); x = pg.inner_text('#hcChain'); ok(want in x and T(no, n=n) not in x, f'{tag} watch: {want!r} not in {x!r}'); check(pg, f'{tag} watch')
        shot('watch'); J("S.hcHelp = false; S.hcApps = null; S.hcSrc = null; BreathTest.D.settings.health = false; BreathTest.render()")
        w(200); J("window.__old = BreathTest.D.acts"); J(pathlib.Path('tests/many_ways.js').read_text(encoding='utf8').split('\n', 1)[1]); J("MANY.min = 3; MANY.max = 3; MANY.tail = .8; window.__m = combineActs(BreathTest.D.acts).id")
        q = J("(() => { const P = manyPlan(findAct(__m), 30), z = P.scenes[P.scenes.length - 1]; return [P.scenes.map((s) => s.L.map((x) => x.id).join('')), z.lines(1).max, z.lines(6).top.n, z.lines(6).top.m, P.n]; })()"); ok(q[0] == ['e', 'abcdfg'] and q[1] == 1 and q[2] == 6 and 800 < q[3] < 1400, f'{tag} plan of many ways: {q}')
        g = J("(() => { const a = findAct(__m), P = manyPlan(a, 30), o = [], seen = []; P.scenes.forEach((s) => s.L.forEach((z) => { [0, .5, 1].forEach((u) => o.push(manySum(a, seen.slice(), z.act, u).km)); seen.push(z.act); })); return [o, a.km]; })()"); ok(g[0] == sorted(g[0]) and abs(g[0][-1] - g[1]) < .01, f'{tag} the sum goes down or ends wrong: {g}')
        J("openShare(__m)"); pg.wait_for_function("Object.keys(S.share.img).length >= 6", timeout=90000); ok(J("shareTpls(findAct(__m))")[:4] == ['map', 'live', 'fly', 'map3'], f'{tag} no films for many ways')
        for k in ['live', 'fly']:
            go(k); J("(k) => filmMake(k)", k); pg.wait_for_function("() => !S.share.mk", timeout=240000); v = J("(k) => (S.share.vid || {})[k] || null", k); ok(v and v['size'] > 50000, f'{tag} {k} of many ways: {v} {J("S.filmErr")}'); check(pg, f'{tag} {k} many')
        J("MANY.slow = -1; filmMake('fly')"); pg.wait_for_function("() => !S.share.mk", timeout=240000); v = J("(S.share.vid || {}).fly"); ok(v and v['size'] > 50000, f'{tag} the film of a slow phone: {v} {J("S.filmErr")}'); J("MANY.slow = 1e9")
        J("BreathTest.A['sh-close']()"); J("BreathTest.S.screen = 'insights'; BreathTest.S.insTab = 'mapTab'; MR().r = 'all'; MR().mode = ''; BreathTest.render()"); w(400); ok(tf6 in pg.inner_text('.scr') if (tf6 := J("topTxt(multiData().top)")) else False, f'{tag} the thick line is not explained'); check(pg, tag + ' map of many'); J("BreathTest.S.insTab = 'history'; BreathTest.S.screen = 'home'; BreathTest.D.acts = window.__old; BreathTest.save(); BreathTest.render(); openShare('w1')"); pg.wait_for_function("S.share.img.live", timeout=90000); go('live'); J("filmMake('live')"); pg.wait_for_function("() => !S.share.mk", timeout=240000)
        go('fly'); J("MANY.slow1 = -1; filmMake('fly')"); pg.wait_for_function("() => !S.share.mk", timeout=240000); v = J("(S.share.vid || {}).fly"); ok(v and v['size'] > 30000, f'{tag} the flight of a slow phone: {v} {J("S.filmErr")}'); J("MANY.slow1 = 1e9")
        # another colour or another size makes an old film wrong: it goes; closing stops the work
        J("BreathTest.A['sh-fmt']({ dataset: { v: 'story' } })"); w(200); ok(not J("Object.keys(S.share.vid).length"), f'{tag} an old film stays after the size changed'); go('live'); J("filmMake('live')"); w(200); J("BreathTest.A['sh-close']()"); w(1500); ok(J("S.share") is None and pg.locator('video').count() == 0, f'{tag} the studio does not close')
        # a phone without an encoder says so and keeps the pictures
        J("openShare('w1')"); pg.wait_for_function("S.share.img.live", timeout=90000); go('live'); J("window.VE = VideoEncoder; VideoEncoder.isConfigSupported = async () => ({ supported: false }); window.__said = ''; { const o = toast; window.toast = (x) => { __said += x; o(x); }; } filmMake('live')"); w(200); pg.wait_for_function("() => !S.share.mk", timeout=60000); ok(J("S.share.mk == null && !(S.share.vid || {}).live") and J("__said.includes(t('vidNo')) || (document.querySelector('.toast') || document.body).innerText.includes(t('vidNo'))"), f'{tag} no word about a missing encoder'); J("BreathTest.A['sh-close']()")
        ok(J("(() => { const e = D.profile.age; D.profile.age = '13-17'; const r = shareTpls(findAct('w1')); D.profile.age = e; return r; })()")[0] not in ('map', 'live', 'fly'), f'{tag} a map film for somebody under 18')
        # back on the first page asks
        J("S.detail = null; BreathTest.S.screen = 'home'; NAV.length = 0; BreathTest.render()"); r = J("BreathTest.goBack()"); w(100); ok(r == 'ask' and pg.locator('[data-a=exit-go]').is_visible(), f'{tag} back on Home: {r}'); check(pg, tag + ' leave?'); shot('exit'); ok(J("BreathTest.goBack()") == 'closed' and pg.locator('[data-a=exit-go]').count() == 0, f'{tag} back does not close the question')
        J("BreathTest.goBack()"); w(60); pg.click('[data-a=exit-stay]'); ok(not J("S.exit"), f'{tag} Stay does not stay')
        # contacts: not in the browser copy; on a phone only after a tap, without names on the way
        J("BreathTest.S.screen = 'together'; BreathTest.S.togTab = 'people'; BreathTest.render()"); w(300); ok(pg.locator('[data-a=con-open]').count() == 0, f'{tag} contacts in the browser copy')
    # the phone's side invented: the plugin is a const, so the page is loaded once more with it
        pg.context.add_init_script("window.__con = { deny: false, n: 0 }; window.__BreathContacts = { read: async () => { __con.n++; if (__con.deny) throw new Error('denied'); return { list: [{ n: 'مینا خانه', h: 'b'.repeat(64) }, { n: 'Ali', h: 'c'.repeat(64) }] }; }, normal: async ({ number }) => { if (!/^\\+/.test(number)) throw new Error('bad_number'); return { number: number.replace(/[^0-9+]/g, '') }; } };")
        pg.context.route(re.compile(r'app/16f-contacts\.js'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=pathlib.Path('www/app/16f-contacts.js').read_text(encoding='utf8').replace("plug('BreathContacts')", 'window.__BreathContacts')))
        pg.reload(); w(900); J("BreathTest.D.cloud.uid = BreathTest.D.cloud.uid || 'me'; BreathTest.D.settings.phoneFind = false; BreathTest.S.screen = 'together'; BreathTest.S.togTab = 'people'; BreathTest.render()"); w(300); ok(pg.locator('[data-a=con-open]').count() == 1, f'{tag} no way to the contacts'); shot('people')
        pg.click('[data-a=con-open]'); w(150); ok(J("__con.n") == 0 and not DB['asked'], f'{tag} contacts read before the tap'); check(pg, tag + ' contacts why'); shot('con-1')
        J("__con.deny = true"); pg.click('[data-a=con-go]'); w(300); ok(pg.locator('[data-a=con-set]').count() == 1 and not DB['asked'], f'{tag} no help after "no"'); check(pg, tag + ' contacts denied')
        J("__con.deny = false"); pg.click('[data-a=con-go]'); w(500); ok(DB['asked'] == [['b' * 64, 'c' * 64]], f'{tag} sent to the server: {DB["asked"]}'); ok(pg.locator('.ov [data-a=ppl-open]').count() == 1 and 'مینا خانه' in pg.locator('.ov .card').inner_text() and pg.locator('.ov b b').count() == 0, f'{tag} the found friend is not shown right'); check(pg, tag + ' contacts found'); shot('con-2')
        ok('مینا خانه' not in J("JSON.stringify(BreathTest.D)") and 'مینا خانه' not in J("JSON.stringify(Object.entries(localStorage))"), f'{tag} a contact is stored')
        J("BreathTest.D.profile.phone = ''"); pg.click('[data-a=con-me]'); w(200); ok(pg.locator('#conNum').count() == 1, f'{tag} no field for the number'); check(pg, tag + ' my number'); shot('con-3'); pg.fill('#conNum', '333 123 4567'); pg.click('[data-a=con-num]'); w(200); ok(not DB['find'], f'{tag} a number without a country went out'); pg.fill('#conNum', '+39 333 123 4567'); pg.click('[data-a=con-num]'); w(400); ok(DB['find'] == ['+393331234567'] and J("BreathTest.D.settings.phoneFind") is True, f'{tag} my number: {DB["find"]}')
        pg.click('[data-a=con-me]'); w(300); ok(DB['find'][-1] is None and J("BreathTest.D.settings.phoneFind") is False, f'{tag} it cannot be switched off')
        DB['st'] = (400, {'message': 'too_many_tries'}); J("S.con.st = 'ask'; BreathTest.A['con-go']()"); w(400); ok(J("S.con.err") == 'conMany', f'{tag} too many: {J("S.con.err")}'); DB['st'] = (404, {'code': 'PGRST202', 'message': 'Could not find the function'}); J("BreathTest.A['con-go']()"); w(400); ok(J("S.con.err") == 'serverOldHint', f'{tag} old server: {J("S.con.err")}'); DB['st'] = None
        # 1.0.44: both relations of one friend stand under the name and cover nothing, also for a long name on a narrow phone
        for wd in (380, 320):
            pg.set_viewport_size({'width': wd, 'height': 760}); J("S.con = null; S.friends = [{ user_id: 'f1', name: 'Hossein Alizadeh Mohammadi', handle: 'hossein.alizadeh.13', guards_me: true, i_guard: true }, { user_id: 'f2', name: 'MReza', handle: 'friend.8249', i_guard: true }]; BreathTest.render()"); w(150)
            hit = J("""() => { const out = []; document.querySelectorAll('.tg-list .r').forEach((r) => { const L = [...r.querySelectorAll('b, .mut, .pill, .icon')].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = e.classList.contains('pill') || e.classList.contains('icon') ? e.getBoundingClientRect() : e.getBoundingClientRect(); return [e.textContent.trim(), q]; }); L.forEach(([a, p], i) => L.slice(i + 1).forEach(([b, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(a + ' / ' + b); })); L.forEach(([a, p]) => { if (p.width < 30) out.push(a + ' has no room'); }); }); return out; }""")
            ok(pg.locator('.tg-list .r').count() == 2 and pg.locator('.ptag .pill').count() == 3 and not hit, f'{tag} {wd}: a friend row covers itself: {hit}'); check(pg, f'{tag} friends {wd}'); shot(f'friends-{wd}')
        pg.set_viewport_size({'width': 380, 'height': 760}); J("BreathTest.A['con-open']()"); w(100)
        J("BreathTest.goBack()"); ok(J("S.con") is None, f'{tag} back does not close the contacts'); J("BreathTest.D.profile.age = '13-17'; BreathTest.render()"); ok(pg.locator('[data-a=con-open]').count() == 0, f'{tag} contacts for somebody under 18')
        PROBLEMS.extend(f'{tag} {e}' for e in sorted(set(errs)) if '404' not in e and '400' not in e); b.close()
for x in PROBLEMS: print(x)
print(f'{len(PROBLEMS)} problem(s)' if PROBLEMS else 'film, exit and contacts checks passed')
sys.exit(1 if PROBLEMS else 0)
