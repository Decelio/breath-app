# 1.0.40: the owner's three faults in the chat (2026-12-26): the text goes on Enter and there is no send button, the keyboard jumps, a read message stays in the bell. Run: python3 tests/e2e_chat.py [folder for pictures]
import datetime, json, pathlib, sys
OUTDIR = sys.argv[1] if len(sys.argv) > 1 else ''
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0]); OUT = OUTDIR
now = lambda s=0: (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(seconds=s)).isoformat()
DB = {}
def msg(i, mine, body, at, read=True): return {'id': i, 'mine': mine, 'body': body, 'created_at': at, 'read': read, 'kind': 'text', 'media': None, 'secs': None, 'reply_to': None, 'reply_mine': None, 'reply_kind': None, 'reply_body': None, 'edited_at': None}
def note(i, typ, actor, name, at, ref=None): return {'id': i, 'type': typ, 'actor': actor, 'actor_name': name, 'ref': ref, 'read': False, 'created_at': at}
def server(route):
    u = route.request.url; st = 200; body = []; J = json.loads(route.request.post_data or '{}') if route.request.method == 'POST' and 'rpc/' in u else {}
    if '/auth/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': 'me'}}
    elif 'breath_schema' in u: body = '9.9.9'
    elif 'dm_thread2' in u: a = J.get('after'); body = [m for m in DB['M'] if not a or m['created_at'] > a]
    elif 'dm_post' in u:
        if DB.get('fail'): st, body = 500, {'message': 'x'}
        else: DB['n'] += 1; body = f"srv{DB['n']}"; DB['sent'].append(J); DB['hold'].append(msg(body, True, J.get('body') or J.get('txt') or J.get('content'), now(), False)); (not DB.get('slow')) and (DB['M'].extend(DB['hold']), DB['hold'].clear())
    elif 'dm_pinned' in u: body = [DB['pin']] if DB.get('pin') else []
    elif 'dm_pin' in u: DB['pin'] = J['msg'] and {'id': J['msg'], 'body': 'pinned words', 'kind': 'text'}; body = None
    elif 'dm_delete' in u: DB['gone'].append(J['id']); DB['M'] = [m for m in DB['M'] if m['id'] != J['id']]; body = None
    elif 'msg_react' in u and 'reactions' not in u: DB['hearts'].append([J.get('msg'), J.get('emoji')]); body = None
    elif 'dm_chats' in u: body = DB['chats']
    elif 'my_notifications' in u: body = DB['N']
    route.fulfill(status=st, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
def phone(p, errs):
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True); pg = c.new_page(); return b, c, pg
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; tag = f'[{lang}]'; DB.clear(); DB.update(gone=[], hearts=[], M=[msg('m1', False, 'hello', now(-60), False)], sent=[], hold=[], n=0, chats=[{'other': 'a', 'name': 'Ana', 'handle': 'ana', 'avatar': '', 'last_body': 'hello', 'last_kind': 'text', 'last_mine': False, 'last_read': False, 'last_at': now(-60), 'unread': 1}, {'other': 'z', 'name': 'Zed', 'handle': 'zed', 'avatar': '', 'last_body': 'yo', 'last_kind': 'text', 'last_mine': False, 'last_read': False, 'last_at': now(-50), 'unread': 1}],
            N=[note('n1', 'dm', 'a', 'Ana', now(-60)), note('n2', 'dm', 'z', 'Zed', now(-50)), note('n3', 'post_cheer', 'a', 'Ana', now(-40), 'p1'), note('n4', 'dm', 'old', 'Old', now(-900))])
        b, pg = new_page(p, errs, server); onboard(pg, lang); J = pg.evaluate; w = pg.wait_for_timeout; shot = lambda n: pg.screenshot(path=f'{OUT}/chat-{lang}-{n}.png') if OUT else None
        J("() => { const M = window.matchMedia.bind(window); window.matchMedia = (q) => q === '(pointer: coarse)' ? { matches: !window.__pc, addEventListener() {}, removeEventListener() {} } : M(q); BreathTest.D.cloud.uid = BreathTest.D.cloud.uid || 'me'; }")
        J("loadNotifs().then(() => BreathTest.render())"); w(500); ids = lambda: J("BreathTest.S.notifs.map((n) => n.id)")
        ok(ids() == ['n1', 'n2', 'n3'], f'{tag} bell before reading (n4 was read on another phone): {ids()}')
        J("Chat.open('dm', 'a', 'Ana')"); w(600); check(pg, tag + ' chat'); ok(ids() == ['n2', 'n3'], f'{tag} a read message stays in the bell: {ids()}'); J("loadNotifs()"); w(400); ok(ids() == ['n2', 'n3'], f'{tag} it comes back after loading: {ids()}')
        # 1.0.50: seen in the app = gone from the notification bar; nothing is cleared as long as it was not seen
        J("() => { window.__c = []; Sys = { clearChat: async (x) => { __c.push(x.chat); }, clearSeen: async (x) => { __c.push(x.what); } }; }"); J("loadNotifs()"); w(300); ok(J("window.__c") == [], f'{tag} unread, but cleared: {J("window.__c")}')
        J("document.dispatchEvent(new Event('visibilitychange'))"); w(200); ok('dm:a' in J("window.__c") and 'social' not in J("window.__c"), f'{tag} coming back to an open chat: {J("window.__c")}')
        J("window.__c = []; Cloud.notifsRead = async () => {}; openBell()"); w(500); ok('social' in J("window.__c"), f'{tag} the bell leaves the notification bar full: {J("window.__c")}'); J("BreathTest.S.bell = false; Sys = null; BreathTest.S.notifs.forEach((n) => { n.read = false; }); BreathTest.render()"); w(100)
        # the box is the same element through everything, and never loses the focus: that is what closes the keyboard
        pg.click('#cvIn'); J("() => { const i = document.getElementById('cvIn'); window.__i = i; window.__b = 0; i.addEventListener('blur', () => window.__b++); }"); same = lambda what: ok(J("document.getElementById('cvIn') === window.__i && document.activeElement === window.__i && window.__b === 0"), f'{tag} the keyboard jumps: {what} (blur {J("window.__b")})')
        pg.keyboard.type('one'); same('typing'); J("BreathTest.render(true)"); same('drawing'); ok(pg.input_value('#cvIn') == 'one', f'{tag} the text is gone after drawing')
        go = pg.locator('#cvGo'); r = go.bounding_box(); ok(go.get_attribute('data-a') == 'cv-send' and r and r['width'] >= 44 and r['x'] >= 0 and r['x'] + r['width'] <= 360 and r['y'] + r['height'] <= 740, f'{tag} no send button {r}'); shot('text')
        pg.keyboard.press('Enter'); pg.keyboard.type('two'); ok(pg.input_value('#cvIn') == 'one\ntwo' and not DB['sent'], f'{tag} Enter on a phone must be a new line'); go.click(); w(700); same('sending'); ok(len(DB['sent']) == 1 and pg.input_value('#cvIn') == '', f'{tag} the button sends'); ok(pg.locator('.tg-row.me').count() == 1, f'{tag} one bubble, {pg.locator(".tg-row.me").count()}')
        for i in range(4): pg.keyboard.type(f'q{i}'); go.click(); w(40)
        w(900); same('four quick messages'); ok(pg.locator('.tg-row.me').count() == 5, f'{tag} quick messages: {pg.locator(".tg-row.me").count()} of 5')
        DB['M'].append(msg('m9', False, 'answer', now(1))); J("Chat.pull()"); w(300); J("Chat.pull()"); w(300); J("Chat.pull()"); w(400); same('an answer comes'); ok(pg.locator('.tg-row:not(.me)').count() == 2, f'{tag} the answer is not there')
        # 1.0.41: pull to the left = answer, also with a finger that is not quite straight and a drawing on the way; up, right and short pulls do nothing
        cd = pg.context.new_cdp_session(pg); T = lambda t, x=None, y=None: cd.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if x is None else [{'x': x, 'y': y}]}); r = pg.locator('.tg-row:not(.me)').last.bounding_box(); X, Y = r['x'] + 200, r['y'] + r['height'] / 2; rep = lambda: J("(BreathTest.S.cv.reply || {}).id || null")
        def pull(dx, dy, mid=None):
            T('touchStart', X, Y)
            for k in range(1, 9):
                T('touchMove', X + dx * k / 8, Y + dy * k / 8); w(12)
                if mid and k == 5: J(mid)
            if dx < -70 and OUT: shot('swipe')
            T('touchEnd'); w(250)
        pull(-30, 2); ok(rep() is None, f'{tag} a short pull must not answer'); pull(90, 0); ok(rep() is None, f'{tag} a pull to the right must not answer'); pull(-20, 90); ok(rep() is None, f'{tag} scrolling must not answer')
        pull(-110, 28, 'BreathTest.render(true)'); ok(rep() == 'm9' and J("document.activeElement.id") == 'cvIn', f'{tag} pulling to the left does not answer: {rep()}'); ok(J("[...document.querySelectorAll('.tg-row')].every((x) => !x.style.transform)"), f'{tag} the message stays pulled'); check(pg, tag + ' answering'); J("BreathTest.S.cv.reply = null; BreathTest.render(true)"); cd.detach()
        J("BreathTest.S.cv.typing = 'Ana'; BreathTest.render(true)"); same('somebody is typing'); J("BreathTest.S.cv.typing = null"); J("setTimeout(() => {}, 0)")
        # the server is slow to give the message back: the bubble stays
        DB['slow'] = True; pg.keyboard.type('slow'); go.click(); w(500); ok('slow' in pg.inner_text('#cvBox'), f'{tag} a sent message vanishes'); J("Chat.pull()"); w(300); ok(pg.inner_text('#cvBox').count('slow') == 1, f'{tag} slow message shown {pg.inner_text("#cvBox").count("slow")} times'); DB['slow'] = False; DB['M'].extend(DB['hold']); DB['hold'].clear(); [(J("Chat.pull()"), w(250)) for _ in range(3)]; ok(pg.inner_text('#cvBox').count('slow') == 1, f'{tag} slow message twice')
        # not sent: the text comes back
        DB['fail'] = True; pg.keyboard.type('keep me'); go.click(); w(600); ok(pg.input_value('#cvIn') == 'keep me', f'{tag} a text that was not sent is lost'); DB['fail'] = False; J("() => { BreathTest.S.toast = null; }")
        J("document.getElementById('cvIn').blur()"); J("BreathTest.render(true)"); ok(pg.input_value('#cvIn') == 'keep me' and pg.locator('#cvGo').get_attribute('data-a') == 'cv-send', f'{tag} the text is gone when the keyboard is closed')
        J("Chat.close()"); w(200); J("Chat.open('dm', 'z', 'Zed')"); w(500); ok(pg.input_value('#cvIn') == '', f'{tag} the text of one chat in another'); J("Chat.close()"); J("Chat.open('dm', 'a', 'Ana')"); w(500); ok(pg.input_value('#cvIn') == 'keep me', f'{tag} the draft is gone')
        # reply, menu, search, edit still work on the page that stays
        J("() => document.querySelector('.tg-row:not(.me) .tg-b').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))"); w(100); check(pg, tag + ' menu'); pg.click('.tg-menu [data-a=cv-reply]'); w(100); ok(pg.locator('.tg-pill .tg-reply').count() == 1 and J("document.activeElement.id") == 'cvIn', f'{tag} reply'); shot('reply'); pg.click('[data-a=cv-unreply]'); w(60); ok(pg.locator('.tg-pill .tg-reply').count() == 0 and pg.input_value('#cvIn') == 'keep me', f'{tag} reply closed')
        pg.click('[data-a=cv-search]'); w(80); pg.fill('#cvQ', 'answer'); w(300); ok(pg.locator('.tg-found button').count() == 1 and pg.input_value('#cvQ') == 'answer', f'{tag} search'); pg.click('[data-a=cv-search-x]'); w(80); check(pg, tag + ' end')
        # 1.0.45: holding opens reactions, two taps are a heart, a message is pinned for both, deleting asks, a long chat draws only its end and opens older ones when scrolled up
        # a finger that stays: the menu comes, and leaving the glass presses nothing in it
        def HOLD(n):
            J("() => { const e = document.querySelector('.tg-row.me .tg-b'), r = e.getBoundingClientRect(), t = new Touch({ identifier: 1, target: e, clientX: r.x + 9, clientY: r.y + 9 }); window.__e = e; e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], changedTouches: [t] })); }"); w(520)
            J("() => { const e = window.__e; e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [] })); document.querySelector('.tg-menu').click(); }"); w(60)
        w(400); B = pg.locator('.tg-row.me .tg-b').first; B.click(position={'x': 12, 'y': 10}); w(400); ok(pg.locator('.tg-menu').count() == 0, f'{tag} one tap opens the menu'); HOLD(12); ok(pg.locator('.tg-emo button').count() >= 5, f'{tag} holding opens no reactions'); check(pg, tag + ' tap menu'); shot('tap'); w(350); pg.click('.tg-emo button >> nth=0'); w(150); ok(len(DB['hearts']) == 1 and pg.locator('.tg-menu').count() == 0, f'{tag} reaction: {DB["hearts"]}')
        B = pg.locator('.tg-row:not(.me) .tg-b').first; B.dblclick(position={'x': 12, 'y': 10}); w(200); ok(DB['hearts'][-1][1] == '❤️' and len(DB['hearts']) == 2 and pg.locator('.tg-menu').count() == 0, f'{tag} two taps: {DB["hearts"]}')
        w(400); mid = B.get_attribute('data-mid'); B.click(button='right', position={'x': 12, 'y': 10}); w(400); pg.click('[data-a=cv-pin]'); w(250); ok((DB.get('pin') or {}).get('id') == mid and pg.locator('.tg-pin').count() == 1, f'{tag} pin in a chat of two: {DB.get("pin")}'); shot('pin'); J("Chat.close()"); w(100); J("Chat.open('dm', 'a', 'Ana')"); w(500); ok(pg.locator('.tg-pin').count() == 1, f'{tag} the pin is gone after opening again'); check(pg, tag + ' pinned')
        B = pg.locator('.tg-row.me .tg-b').first; mid = B.get_attribute('data-mid'); B.click(button='right', position={'x': 12, 'y': 10}); w(400); pg.click('[data-a=cv-del]'); w(150); ok(not DB['gone'] and pg.locator('[data-a=sure-yes]').is_visible(), f'{tag} a message is deleted without a question'); check(pg, tag + ' delete?'); shot('sure'); pg.click('[data-a=sure-no]'); w(100); ok(not DB['gone'] and J("BreathTest.S.sure") is None, f'{tag} No deletes'); J("BreathTest.A['cv-unmenu']()"); B.click(button='right', position={'x': 12, 'y': 10}); w(400); pg.click('[data-a=cv-del]'); w(100); pg.click('[data-a=sure-yes]'); w(300); ok(DB['gone'] == [mid] and pg.locator(f'.tg-row[data-mid="{mid}"]').count() == 0, f'{tag} Yes does not delete: {DB["gone"]}')
        old = DB['M']; DB['M'] = [msg(f'L{i}', i % 3 == 0, f'line {i}', now(-9000 + i * 20)) for i in range(180)]; J("Chat.close()"); w(80); J("Chat.open('dm', 'a', 'Ana')"); w(500); cnt = lambda: pg.locator('.tg-row').count(); ok(cnt() == 60 and 'line 179' in pg.inner_text('#cvBox'), f'{tag} a long chat draws {cnt()} rows')
        J("window.__r = document.querySelector('.tg-row[data-mid=L150]'); (() => { const b = document.getElementById('cvBox'); b.scrollTop = -(b.scrollHeight - b.clientHeight - 300); })()"); w(300); y = J("[document.querySelectorAll('.tg-row').length, Math.round(document.querySelector('.tg-row[data-mid=L125]').getBoundingClientRect().top)]"); ok(y[0] == 140 and -200 < y[1] < 700 and J("window.__r === document.querySelector('.tg-row[data-mid=L150]')"), f'{tag} older messages: {y}'); J("jumpT = 0; BreathTest.A['cv-jump']({ dataset: { v: 'L3' } })"); w(900); ok(J("(() => { const r = document.querySelector('.tg-row[data-mid=L3]'); if (!r) return false; const q = r.getBoundingClientRect(); return q.top > 0 && q.bottom < 740; })()"), f'{tag} jump to an old message'); order = J("[...document.querySelectorAll('.tg-row')].map((x) => +x.dataset.mid.slice(1))"); ok(order == sorted(order), f'{tag} the order is wrong'); TOPS = "(() => { const b = document.getElementById('cvBox'), T = b.getBoundingClientRect(); const e = [...document.querySelectorAll('.tg-row')].find((x) => x.getBoundingClientRect().bottom > T.top + 4); return [e.dataset.mid, Math.round(e.getBoundingClientRect().top - T.top)]; })()"; END = "(() => { const b = document.getElementById('cvBox').getBoundingClientRect(), e = [...document.querySelectorAll('.tg-row')].pop().getBoundingClientRect(); return Math.round(b.bottom - e.bottom); })()"
        J("Chat.close()"); w(80); J("Chat.open('dm', 'a', 'Ana')"); w(500); ok(0 <= J(END) < 30, f'{tag} opens at the end: {J(END)}')
        J("() => { const e = document.querySelector('.tg-row[data-mid=L170] .tg-b'), i = document.createElement('div'); i.style.height = '240px'; e.append(i); }"); w(120); ok(0 <= J(END) < 30, f'{tag} a late picture moves the end away: {J(END)}')
        pg.set_viewport_size({'width': 380, 'height': 460}); w(150); ok(0 <= J(END) < 30, f'{tag} the keyboard hides the last message: {J(END)}'); pg.set_viewport_size({'width': 380, 'height': 800}); w(150); ok(0 <= J(END) < 30, f'{tag} after the keyboard: {J(END)}')
        J("document.getElementById('cvBox').scrollTop = -900"); w(200); at = J(TOPS); DB['M'] = DB['M'] + [msg('L900', False, 'new one', now(0))]; J("Chat.pull()"); w(300); ok(J(TOPS)[0] == at[0] and abs(J(TOPS)[1] - at[1]) < 3, f'{tag} a new message moves what I read: {at} {J(TOPS)}')
        J("() => { document.getElementById('app').innerHTML = ''; BreathTest.render(true); }"); w(300); ok(J(TOPS)[0] not in ('L0', 'L120'), f'{tag} drawn anew it starts at the top: {J(TOPS)}')
        DB['M'] = old; J("Chat.close()"); w(80); J("Chat.open('dm', 'a', 'Ana')"); w(500)
        J("window.__pc = true"); n = len(DB['sent']); pg.click('#cvIn'); pg.keyboard.press('Enter'); w(400); ok(len(DB['sent']) == n + 1, f'{tag} Enter with a real keyboard sends')
        J("Chat.close()"); w(300); ok(pg.locator('.ov.tg').count() == 0, f'{tag} chat closes'); E = [e for e in errs if '500' not in e]; ok(not E, f'{tag} errors {E[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'chat checks passed'); sys.exit(1 if PROBLEMS else 0)
