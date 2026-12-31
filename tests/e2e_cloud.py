"""Cloud-mode UI check with a mocked Supabase: weekly race with friends, partner rewards, redeem flow.
Run: python3 tests/e2e_cloud.py"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'www' / 'index.html'
CHECK_JS = open(pathlib.Path(__file__).parent / 'e2e.py', encoding='utf-8').read().split('CHECK_JS = r"""')[1].split('"""')[0]
PROBLEMS, CALLS = [], []
UID = '00000000-0000-0000-0000-00000000000a'
def tog(pg, tab):   # 1.0.60: Guardian has two sides (I guard | my Guardians), Chat too (private | groups), Social three (my page | friends | explore)
    if not pg.locator('.stabs').count(): pg.evaluate("BreathTest.A['tog-tab']({ dataset: { v: 'guard' } })"); pg.wait_for_timeout(120)
    up = {'with': 'ranks', 'challenges': 'ranks', 'groups': 'ranks', 'gset': 'guard', 'gme': 'guard', 'people': 'chats', 'gchats': 'chats', 'pages': 'feed'}.get(tab, tab); pg.click(f'.stabs [data-v={up}]'); pg.wait_for_timeout(120)
    if up == 'chats' and pg.locator('[data-a=chat-k]').count(): pg.click(f"[data-a=chat-k][data-v={'g' if tab == 'gchats' else 'dm'}]"); pg.wait_for_timeout(60)
    if up == 'guard' and pg.locator('[data-a=gd-k]').count(): pg.click(f"[data-a=gd-k][data-v={'me' if tab in ('gset', 'gme') else 'i'}]"); pg.wait_for_timeout(60)
    if tab == 'feed' and pg.locator('[data-a=soc-k]').count(): pg.click('[data-a=soc-k][data-v=friends]'); pg.wait_for_timeout(120)
    if tab == 'people': return pg.locator('.scr [data-a=tog-tab][data-v=people]').last.click() if pg.locator('#frRow').count() else None
    if tab == 'pages': pg.click('[data-a=soc-k][data-v=all]'); pg.wait_for_timeout(120)
    if tab in ('groups', 'gset', 'pages'): pg.locator(f'.scr [data-a=tog-tab][data-v={tab}]').last.click()

def handler(route):
    u, m = route.request.url, route.request.method; CALLS.append(m + ' ' + u.split('.test')[1].split('?')[0])
    body = None
    if '/auth/v1/' in u: body = {'access_token': 't', 'refresh_token': 'r', 'expires_in': 3600, 'user': {'id': UID}}
    elif '/rpc/circle_week' in u: body = [{'user_id': 'b', 'name': 'Sara', 'steps': 21000, 'is_me': False}, {'user_id': UID, 'name': 'Alessandra', 'steps': 9000, 'is_me': True}, {'user_id': 'c', 'name': 'Marco Bianchi-Rossi', 'steps': 4000, 'is_me': False}]
    elif '/rpc/redeem_offer' in u: body = 'BREATH10' if json.loads(route.request.post_data)['offer'] == 1 else None
    elif '/rest/v1/offers' in u: body = [{'id': 1, 'partner': 'Caffè Verde', 'title': '10% off any drink', 'details': 'Show the code at the till.', 'lang': None, 'city': 'Torino', 'min_km_30d': 0, 'url': None}, {'id': 2, 'partner': 'Bici Torino', 'title': 'Free bike check-up', 'details': None, 'lang': None, 'city': None, 'min_km_30d': 40, 'url': None}]
    elif '/rest/v1/profiles' in u: body = [{'invite_code': 'ABCD2345'}]
    elif '/rpc/' in u: body = []
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
for lang in ['en', 'fa', 'nl']:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 360, 'height': 740}); errs = []
        pg.on('pageerror', lambda e: errs.append('JS error: ' + str(e)))
        pg.route('https://mock.test/**', handler)
        pg.add_init_script("window.__cfg=1; Object.defineProperty(window,'BREATH_CONFIG',{configurable:true,set(v){Object.defineProperty(window,'BREATH_CONFIG',{value:Object.assign(v,{supabaseUrl:'https://mock.test',supabaseAnonKey:'k'}),writable:true})},get(){return undefined}});")
        pg.goto(ROOT.as_uri()); pg.wait_for_timeout(400)
        pg.click('[data-a=ob-next]'); pg.click(f'[data-a=lang][data-v={lang}]'); pg.click('[data-a=ob-next]'); pg.fill('#obName', 'Alessandra')
        for s in range(4):
            if s == 0: pg.click('[data-a=ob-set][data-v="25-34"]')
            pg.click('[data-a=ob-next]'); pg.wait_for_timeout(80)
        for i in range(4): pg.click('[data-a=impact-next]'); pg.wait_for_timeout(80)
        pg.wait_for_timeout(2600)
        pg.evaluate("(() => { const d = JSON.parse(localStorage.getItem('breath.v1')); const y = new Date(Date.now() - 864e5); d.stepHist[y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0')] = 7400; localStorage.setItem('breath.v1', JSON.stringify(d)); })()"); pg.reload(); pg.wait_for_timeout(2500)
        pg.click('[data-a=nav][data-v=together]'); pg.wait_for_timeout(1200)
        tog(pg, 'with'); pg.wait_for_timeout(300); pg.click('[data-a=race-see]'); pg.wait_for_timeout(150)
        txt = pg.inner_text('body')
        for want in ['Sara', 'Marco', 'Caffè Verde', 'Bici Torino']:
            if want not in txt: PROBLEMS.append(f'[{lang}] missing "{want}" on Together')
        for x in pg.evaluate(CHECK_JS): PROBLEMS.append(f'[{lang}] together cloud: {x}')
        pg.click('button[data-a=race-x]'); pg.locator('[data-a=redeem]').first.click(); pg.wait_for_timeout(800)
        if 'BREATH10' not in pg.inner_text('body'): PROBLEMS.append(f'[{lang}] redeem code not shown')
        for x in pg.evaluate(CHECK_JS): PROBLEMS.append(f'[{lang}] after redeem: {x}')
        if lang == 'it': pg.locator('text=Gara').first.scroll_into_view_if_needed(); pg.screenshot(path='/tmp/cloud_it.png', full_page=False)
        PROBLEMS.extend(f'[{lang}] {e}' for e in errs); b.close()
if not any('daily_steps' in c or 'steps_put' in c for c in CALLS): PROBLEMS.append('steps were never pushed to daily_steps')
print('\n'.join(PROBLEMS)); print(f'{len(PROBLEMS)} problem(s)' if PROBLEMS else 'cloud e2e checks passed')
