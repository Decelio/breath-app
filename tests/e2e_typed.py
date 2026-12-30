# What a person types is understood: digits of a Persian or Arabic keyboard, numbers pasted with invisible signs, Arabic ي and ك, half spaces, accents, names that look like a code. Run: python3 tests/e2e_typed.py
import json, pathlib, sys
SRC = pathlib.Path(__file__).with_name('e2e_guard.py').read_text(encoding='utf8').rsplit('with sync_playwright() as p:', 1)[0]
sys.argv = sys.argv[:1]; exec(SRC)
CALLS = []; ANS = {}; old_cloud = gcloud
def gcloud(route):
    u = route.request.url
    if '/rpc/' in u:
        f = u.split('/rpc/')[-1].split('?')[0]; b = json.loads(route.request.post_data or '{}'); CALLS.append((f, b))
        if f in ANS: return route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(ANS[f](b)))
    return old_cloud(route)
asked = lambda f: [b for g, b in CALLS if g == f]
PHONES = [('۰۰۹۸ ۹۱۲ ۱۲۳ ۴۵۶۷', '0098 912 123 4567'), ('+٣٩ ٣٥١ ٠٠٠ ٠٠٠٠', '+39 351 000 0000'), ('\u202a+39\u00a0351\u00a0000\u00a00000\u202c', '+39 351 000 0000'), ('0171/123.45.67', '0171 123 45 67'), ('351\u2011000\u20130000', '351-000-0000'), ('+39 351 000 0000', '+39 351 000 0000')]
with sync_playwright() as p:
    for lang in ['fa', 'en', 'de']:
        errs = []; tag = f'[{lang}]'; CALLS.clear(); ANS.clear(); reset(); b, pg = start(p, errs, lang); J = pg.evaluate; w = lambda n=220: pg.wait_for_timeout(n)
        # my own number, in Settings
        J("BreathTest.D.profile.age = '25-34'; BreathTest.A['nav']({ dataset: { v: 'me' } }); BreathTest.A['me-sub']({ dataset: { v: 'settings' } })"); w()
        for typed, want in PHONES:
            J("BreathTest.D.profile.phone = ''; BreathTest.render()"); pg.fill('#phoneIn', typed); pg.click('[data-a=phone-save]'); w(80)
            got = J("BreathTest.D.profile.phone"); ok(got == want and pg.input_value('#phoneIn') == want, f'{tag} my number {typed!r} became {got!r}')
        J("BreathTest.D.profile.phone = ''; BreathTest.render()"); pg.fill('#phoneIn', 'call me'); pg.click('[data-a=phone-save]'); w(80); ok(J("BreathTest.D.profile.phone") == '', f'{tag} words were taken for a number')
        # the number of a Guardian: WhatsApp and SMS must open with it
        J("window.__url = []; window.open = (u) => { __url.push(u); return {}; }")
        for typed, want in PHONES[:3]:
            J("(v) => sendTo({ via: 'whatsapp', phone: v }, 'x')", typed); w(60); u = J("__url.pop() || ''"); n = ''.join(c for c in want if c.isdigit()); n = n[2:] if n.startswith('00') else n
            ok(u.startswith(f'https://wa.me/{n}?'), f'{tag} WhatsApp for {typed!r}: {u!r}')
        # codes and Breath IDs
        ok(J("codeFrom('abcd۲۳۴۵')") == 'ABCD2345' and J("codeFrom('ABCD٢٣٤٥')") == 'ABCD2345' and J("codeFrom('https://decelio.com/join?c=ABCD2345&t=g')") == 'ABCD2345' and J("looksLikeCode('ABCD۲۳۴۵')"), f'{tag} a code with Persian digits')
        ANS['join_circle'] = lambda b: 'Sara'
        J("(() => { const e = document.createElement('input'); e.id = 'joinCode'; e.value = ' abcd۲۳۴۵'; document.body.prepend(e); BreathTest.A.join().then(() => e.remove()); })()"); w(300); ok('ABCD2345' in json.dumps(asked('join_circle')), f"{tag} joined with {asked('join_circle')}")
        ANS['set_handle'] = lambda b: b['h']
        J("(() => { const e = document.createElement('input'); e.id = 'idInput'; e.value = 'sara۸۵'; document.body.prepend(e); BreathTest.A['id-save']().then(() => e.remove()); })()"); w(300); ok(asked('set_handle')[-1:] == [{'h': 'sara85'}], f"{tag} Breath ID: {asked('set_handle')}")
        # an ordinary name of eight letters is a name, not a broken code
        ANS['group_by_code'] = lambda b: [{'id': 'g9', 'name': 'Secret', 'about': '', 'members': 3, 'joined': False}] if b.get('code') == 'ABCD2345' else []
        ANS['group_search'] = lambda b: [{'id': 'g7', 'name': 'Cyclists Torino', 'about': '', 'members': 4, 'joined': False}] if 'cyclists' in b.get('q', '').lower() else []
        find = lambda v: (J("(v) => { BreathTest.S.gFound = null; BreathTest.S.joinAsk = null; BreathTest.S.toast = null; let e = document.getElementById('gQ'); if (!e) { e = document.createElement('input'); e.id = 'gQ'; document.body.prepend(e); } e.value = v; BreathTest.A['g-search'](); }", v), w(500))
        find('Cyclists'); ok([g['name'] for g in J("BreathTest.S.gFound") or []] == ['Cyclists Torino'], f'{tag} a group of eight letters is not found'); ok(not J("!!BreathTest.S.joinAsk"), f'{tag} and no invitation is shown')
        find('ABCD2345'); ok(J("(BreathTest.S.joinAsk || {}).c") == 'ABCD2345', f'{tag} a real code opens the invitation'); J("BreathTest.S.joinAsk = null; document.querySelectorAll('body > #gQ').forEach((e) => e.remove()); BreathTest.render()")
        # looking for people: as typed first, then in plain letters; never twice when the first answer is good
        ANS['search_people'] = lambda b: [{'user_id': 'u5', 'name': 'علی', 'handle': 'ali85', 'relation': 'none'}] if b['q'] in ('علی', 'ali85') else []
        for typed, n in [('علي', 2), ('ali۸۵', 2), ('علی', 1), ('nobody', 1)]:
            CALLS.clear(); L = J("(q) => Cloud.search(q)", typed); ok(len(L) == (typed != 'nobody') and len(asked('search_people')) == n, f"{tag} people {typed}: {L} {asked('search_people')}")
        # chats and messages: only on the phone, so every way of writing is one
        J("""() => { const S = BreathTest.S, at = new Date().toISOString(), c = (i, n) => ({ other: i, name: n, last_at: at, last_kind: 'text', last_body: 'x', unread: 0 }); S.dmchats = [c('a', 'علی رضایی'), c('b', 'José'), c('c', 'نیم‌فاصله'), c('d', 'گروه ۱۲')]; S.gchats = []; S.togTab = 'chats'; S.screen = 'together'; BreathTest.render(); }"""); w(300)
        for typed, want in [('علي', 'a'), ('رضايي', 'a'), ('jose', 'b'), ('نیم فاصله', 'c'), ('نیمفاصله', 'c'), ('12', 'd'), ('۱۲', 'd')]:
            J("(q) => { BreathTest.S.chatQ = q; BreathTest.render(); }", typed); got = J("[...document.querySelectorAll('.tg-list [data-a=cv-open]')].map((e) => e.dataset.v)"); ok(got == [want], f'{tag} chat {typed}: {got}')
        ok(not J("seekIn('سلام', 'ـ')") and not J("seekIn('abc', '\\u0301')"), f'{tag} a sign that is no letter finds everything')
        J("BreathTest.S.chatQ = 'zzz'; BreathTest.render()"); ok(pg.locator('.tg-list [data-a=cv-open]').count() == 0, f'{tag} nothing fits zzz'); J("BreathTest.S.chatQ = ''; BreathTest.render()"); ok(pg.locator('.tg-list [data-a=cv-open]').count() == 4, f'{tag} an empty search hides nobody')
        ok(not errs, f'{tag} script errors: {errs[:3]}'); b.close()
for m in PROBLEMS: print('FAIL', m)
print(f'{len(PROBLEMS)} problem(s)' if PROBLEMS else 'typed text: all good'); sys.exit(1 if PROBLEMS else 0)
