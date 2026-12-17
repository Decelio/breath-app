"""Live check of the real Supabase project in www/config.js (run by CI on release branches).
Signs in anonymously, saves a profile, calls the circle functions, then deletes its own data.
Run: python3 tests/cloud_smoke.py   (needs internet access to the project)"""
import json, re, sys, urllib.request, urllib.error, pathlib
cfg = (pathlib.Path(__file__).resolve().parent.parent / 'www' / 'config.js').read_text(encoding='utf-8')
URL = re.search(r"supabaseUrl:\s*'([^']*)'", cfg).group(1).rstrip('/'); KEY = re.search(r"supabaseAnonKey:\s*'([^']*)'", cfg).group(1)
if not URL or not KEY: print('no server configured — skipped'); sys.exit(0)
fails = []
def call(path, body=None, token=None, method=None, prefer=None):
    h = {'apikey': KEY, 'Content-Type': 'application/json'}
    if token: h['Authorization'] = 'Bearer ' + token
    if prefer: h['Prefer'] = prefer
    req = urllib.request.Request(URL + path, data=None if body is None else json.dumps(body).encode(), headers=h, method=method or ('POST' if body is not None else 'GET'))
    try:
        with urllib.request.urlopen(req, timeout=20) as r: t = r.read().decode(); return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e: t = e.read().decode(); return e.code, t
def step(name, ok, detail=''):
    print(('OK   ' if ok else 'FAIL ') + name + ('' if ok else f'  -> {detail}'))
    if not ok: fails.append(name)
st, s = call('/auth/v1/signup', {'data': {}})
step('anonymous sign-in is turned on', st == 200 and isinstance(s, dict) and 'access_token' in s, f'{st} {str(s)[:200]}')
if fails: sys.exit(1)
tok, uid = s['access_token'], s['user']['id']
st, r = call('/rest/v1/profiles?on_conflict=id', [{'id': uid, 'display_name': 'CI check', 'age_band': '25-34', 'goal_steps': 6000, 'show_on_board': False,
    'offers_support': False, 'wants_support': False, 'shares_circle': False, 'share_km': True, 'share_last': True}], tok, prefer='resolution=merge-duplicates,return=representation')
code = r[0]['invite_code'] if st in (200, 201) and r else ''
step('schema is installed (profile saved with the 1.0.7+ columns)', st in (200, 201), f'{st} {str(r)[:200]}')
step('invite codes are 8 safe characters', bool(re.fullmatch(r'[A-HJ-NP-Z2-9]{8}', code)), code)
for fn, args in [('my_circle', {}), ('circle_week', {}), ('my_cheers', {}), ('my_friends', {}), ('my_requests', {}), ('search_people', {'q': 'zzzz'}),
                 ('feed', {'grp': None, 'before': None}), ('my_groups', {}), ('my_group_invites', {}), ('my_challenges', {}),
                 ('my_notifications', {}), ('notifications_read', {}), ('dm_list', {}), ('posts_of', {'uid': uid, 'before': None})]:
    st, r = call('/rest/v1/rpc/' + fn, args, tok); step(f'function {fn}()', st == 200, f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/activities?on_conflict=user_id,client_id', [{'client_id': 'ci-1', 'estimated': False, 'kind': 'bike', 'km': 5, 'seconds': 1200, 'co2_kg': 0.85, 'elevation_gain_m': 0, 'started_at': '2026-12-01T08:00:00Z'}], tok, prefer='return=minimal,resolution=ignore-duplicates')
step('activities accept app ids and estimates (1.0.9)', st in (200, 201), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/board', {'days': 30, 'kind': None}, tok); step('board(days, kind) gives points (1.0.9)', st == 200 and isinstance(r, list) and (not r or 'pts' in r[0]), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/profile_view', {'uid': uid}, tok); step('profile_view() is installed (1.0.10)', st == 200 and isinstance(r, list), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/nudge', {'who': uid}, tok); step('only a Guardian can nudge (1.0.10)', st >= 400 and 'not_guardian' in str(r), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/dm_send', {'who': uid, 'body': 'hi'}, tok); step('messages only to friends (1.0.10)', st >= 400 and 'not_friend' in str(r), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/notifications?select=id', None, tok); step('notifications are not readable directly', st in (401, 403) or r == [], f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/join_circle', {'code': 'ZZZZ2222'}, tok); step('join_circle() refuses an unknown code', st == 200 and r is None, f'{st} {r}')
st, r = call('/rest/v1/rpc/accept_support', {'code': 'ZZZZ2222'}, tok); step('accept_support() is installed (1.0.8)', st == 200 and r is None, f'{st} {r}')
st, r = call('/rest/v1/rpc/rotate_invite_code', {}, tok); step('rotate_invite_code() gives a new code', st == 200 and r and r != code, f'{st} {r}')
st, r = call('/rest/v1/rpc/delete_my_data', {}, tok); step('delete_my_data() cleans up', st in (200, 204), f'{st} {r}')
st, r = call('/rest/v1/profiles?select=id', None, tok); step('nothing left behind', st == 200 and r == [], f'{st} {r}')
print('cloud smoke check: ' + ('all good' if not fails else f'{len(fails)} problem(s)')); sys.exit(1 if fails else 0)
