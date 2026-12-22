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
L = lambda r: r if isinstance(r, list) else []
def step(name, ok, detail=''):
    print(('OK   ' if ok else 'FAIL ') + name + ('' if ok else f'  -> {detail}'))
    if not ok: fails.append(name)
st, s = call('/auth/v1/signup', {'data': {}})
step('anonymous sign-in is turned on', st == 200 and isinstance(s, dict) and 'access_token' in s, f'{st} {str(s)[:200]}')
if fails: sys.exit(1)
tok, uid = s['access_token'], s['user']['id']
APP_V = re.search(r"version:\s*'([^']*)'", cfg).group(1)
st, r = call('/rest/v1/rpc/breath_schema', {}, tok)
step(f'server has the newest schema.sql (app {APP_V}, server {r if st == 200 else "older than 1.0.11"})', st == 200 and r == APP_V,
     'run supabase/schema.sql FROM THIS RELEASE BRANCH (not main) in the Supabase SQL editor: ' + f'{st} {str(r)[:120]}')
st, r = call('/rest/v1/profiles?on_conflict=id', [{'id': uid, 'display_name': 'CI check', 'age_band': '25-34', 'goal_steps': 6000, 'show_on_board': False,
    'offers_support': False, 'wants_support': False, 'shares_circle': False, 'share_km': True, 'share_last': True}], tok, prefer='resolution=merge-duplicates,return=representation')
code = r[0]['invite_code'] if st in (200, 201) and r else ''
step('schema is installed (profile saved with the 1.0.7+ columns)', st in (200, 201), f'{st} {str(r)[:200]}')
step('invite codes are 8 safe characters', bool(re.fullmatch(r'[A-HJ-NP-Z2-9]{8}', code)), code)
for fn, args in [('my_circle', {}), ('circle_week', {}), ('my_cheers', {}), ('my_friends', {}), ('my_requests', {}), ('search_people', {'q': 'zzzz'}),
                 ('feed', {'grp': None, 'before': None}), ('my_groups', {}), ('my_group_invites', {}), ('my_challenges', {}),
                 ('my_notifications', {}), ('notifications_read', {}), ('dm_list', {}), ('posts_of', {'uid': uid, 'before': None})]:
    st, r = call('/rest/v1/rpc/' + fn, args, tok); step(f'function {fn}()', st in (200, 204), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/activities?on_conflict=user_id,client_id', [{'client_id': 'ci-1', 'estimated': False, 'kind': 'bike', 'km': 5, 'seconds': 1200, 'co2_kg': 0.85, 'elevation_gain_m': 0, 'started_at': '2026-12-01T08:00:00Z'}], tok, prefer='return=minimal,resolution=ignore-duplicates')
step('activities accept app ids and estimates (1.0.9)', st in (200, 201), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/board', {'days': 30, 'kind': None}, tok); step('board(days, kind) gives points (1.0.9)', st == 200 and isinstance(r, list) and (not r or 'pts' in r[0]), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/profile_view', {'uid': uid}, tok); step('profile_view() is installed (1.0.10)', st == 200 and isinstance(r, list), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/nudge', {'who': uid}, tok); step('only a Guardian can nudge (1.0.10)', st >= 400 and 'not_guardian' in str(r), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/dm_send', {'who': uid, 'body': 'hi'}, tok); step('messages only to friends (1.0.10)', st >= 400 and 'not_friend' in str(r), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/notifications?select=id', None, tok); step('notifications are not readable directly', st in (401, 403) or r == [], f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/push_register', {'tok': 'ci-fake-token-' + 'x' * 30}, tok); step('a phone can register for pushes', st in (200, 204), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/push_unregister', {'tok': 'ci-fake-token-' + 'x' * 30}, tok); step('a phone can unregister', st in (200, 204), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/assistant_take', {}, tok); step('Tiny Tree daily allowance works (1.0.15)', st == 200 and isinstance(r, int), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/chat_mute', {'chat': 'g:00000000-0000-0000-0000-000000000000', 'hours': 1}, tok); step('chats can be muted (1.0.16)', st in (200, 204), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/page_save', {'pub': True, 'bio': 'CI'}, tok); step('a page can be public (1.0.19)', st in (200, 204), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/post_new', {'p': {'kind': 'walk', 'km': 1, 'seconds': 700, 'co2_kg': 0.1, 'visibility': 'public', 'body': 'CI'}}, tok); step('a public post is accepted (1.0.19)', st == 200 and isinstance(r, str), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/page_view', {'uid': uid}, tok); step('page_view() shows it (1.0.19)', st == 200 and isinstance(r, dict) and r.get('public') is True and r.get('posts', 0) >= 1, f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/feed2', {'grp': None, 'before': None}, tok); step('feed2() (1.0.19)', st == 200 and len(r) >= 1 and r[0]['visibility'] == 'public', f'{st} {str(r)[:200]}')
for fn, args in [('faces', {'ids': [uid]}), ('page_photos_set', {'paths': []}), ('polls_of', {'ids': []}), ('set_insights', {'on_': False})]:
    st, r = call('/rest/v1/rpc/' + fn, args, tok); step(f'{fn}() (1.0.20)', st in (200, 204), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/post_new', {'p': {'visibility': 'me', 'body': 'words only'}}, tok); step('a words-only post is accepted (1.0.20)', st == 200, f'{st} {str(r)[:200]}'); pid = r
st, r = call('/rest/v1/rpc/comment_new', {'post': pid, 'body': 'hi', 'parent': None}, tok); step('comment_new() (1.0.20)', st == 200, f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/post_comments2', {'post': pid}, tok); step('post_comments2() (1.0.20)', st == 200 and len(r) == 1 and r[0]['likes'] == 0, f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/mod_queue', {}, tok); step('moderation is closed to everyone else (1.0.19)', st >= 400 and 'not_moderator' in str(r), f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/join_circle', {'code': 'ZZZZ2222'}, tok); step('join_circle() refuses an unknown code', st == 200 and r is None, f'{st} {r}')
st, r = call('/rest/v1/rpc/accept_support', {'code': 'ZZZZ2222'}, tok); step('accept_support() is installed (1.0.8)', st == 200 and r is None, f'{st} {r}')
st, r = call('/rest/v1/rpc/rotate_invite_code', {}, tok); step('rotate_invite_code() gives a new code', st == 200 and r and r != code, f'{st} {r}')
# ---- two people, exactly as the app does it: profile with every 1.0.10 column, Breath ID, search, request, bell, accept, message ----
def person(name):
    st, s2 = call('/auth/v1/signup', {'data': {}})
    if st != 200: step(f'second sign-in ({name})', False, f'{st} {str(s2)[:200]}'); return None
    t2, u2 = s2['access_token'], s2['user']['id']
    st, r = call('/rest/v1/profiles?on_conflict=id', [{'id': u2, 'display_name': name, 'age_band': '25-34', 'goal_steps': 6000, 'show_on_board': False,
        'offers_support': False, 'wants_support': False, 'shares_circle': False, 'share_km': True, 'share_last': True, 'searchable': True,
        'lang': 'fa', 'avatar_vis': 'friends', 'phone_vis': 'nobody', 'stats_vis': 'friends', 'phone': None}], t2, prefer='resolution=merge-duplicates,return=representation')
    step(f'app profile save works with the 1.0.10 columns ({name})', st in (200, 201), f'{st} {str(r)[:200]}')
    import random; h = 'ci.' + name.lower() + '.' + str(random.randint(100000, 999999))
    st, r = call('/rest/v1/rpc/set_handle', {'h': h}, t2); step(f'Breath ID is saved ({name})', st == 200 and r == h, f'{st} {str(r)[:200]}')
    return t2, u2, h
A, B = person('Ana'), person('Bo')
if A and B:
    (ta, ua, ha), (tb, ub, hb) = A, B
    st, r = call('/rest/v1/rpc/search_people', {'q': hb}, ta); step('search finds a person by exact Breath ID', st == 200 and any(x['user_id'] == ub for x in L(r)), f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/send_request', {'to_user': ub, 'kind': 'friend'}, ta); step('send_request() -> sent', st == 200 and r == 'sent', f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/my_requests', {}, tb); req = [x for x in L(r) if isinstance(r, list) and x['other'] == ua and x['incoming']]
    step('the receiver sees the incoming request', st == 200 and len(req) == 1, f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/my_notifications', {}, tb)
    step('the receiver gets a bell notification for the request', st == 200 and any(n['type'] == 'friend' and n['actor'] == ua and not n['read'] for n in L(r)), f'{st} {str(r)[:200]}')
    if req:
        st, r = call('/rest/v1/rpc/answer_request', {'id': req[0]['id'], 'accept': True}, tb); step('answer_request() -> accepted', st == 200 and r == 'accepted', f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/my_friends', {}, ta); step('both are friends now', st == 200 and any(x['user_id'] == ub for x in L(r)), f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/my_notifications', {}, ta); step('the sender is told the request was accepted', st == 200 and any(n['type'] == 'accepted' and n['actor'] == ub for n in L(r)), f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/profile_view', {'uid': ub}, ta); step('a friend can open the profile', st == 200 and r and r[0]['friend'] is True, f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/dm_send', {'who': ub, 'body': 'CI hello'}, ta); step('friends can message each other', st == 200, f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/my_notifications', {}, tb); step('a message rings the bell', st == 200 and any(n['type'] == 'dm' for n in L(r)), f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/dm_thread', {'who': ua, 'after': None}, tb); step('the receiver reads the message', st == 200 and any(m['body'] == 'CI hello' for m in L(r)), f'{st} {str(r)[:200]}')
    # 1.0.13: messenger chat (reply), chats list, group link + join by code, group chat, push diagnostics
    st, r = call('/rest/v1/rpc/dm_thread2', {'who': ua, 'after': None}, tb); first = L(r)[0]['id'] if L(r) else None
    st, r = call('/rest/v1/rpc/dm_post', {'who': ua, 'body': 'CI reply', 'reply_to': first, 'kind': 'text', 'media': None, 'secs': None}, tb); step('a reply can be sent (1.0.13)', st == 200, f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/dm_thread2', {'who': ub, 'after': None}, ta); step('the reply shows its quote', st == 200 and any(m['reply_body'] == 'CI hello' for m in L(r)), f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/dm_chats', {}, ta); step('the chats list shows the conversation', st == 200 and any(x['other'] == ub and x['last_body'] == 'CI reply' for x in L(r)), f'{st} {str(r)[:200]}')
    st, gid = call('/rest/v1/rpc/group_create', {'name': 'CI group', 'about': None, 'visibility': 'invite'}, ta)
    st, code = call('/rest/v1/rpc/group_link', {'gid': gid}, ta); step('a group has an invite code', st == 200 and isinstance(code, str) and len(code) == 8, f'{st} {code}')
    st, r = call('/rest/v1/rpc/group_join_code', {'code': code}, tb); step('joining a group with its code works', st == 200 and r == gid, f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/group_post', {'id': gid, 'body': 'CI group hello', 'reply_to': None, 'kind': 'text', 'media': None, 'secs': None}, ta); step('group messages can be sent (1.0.13)', st == 200, f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/group_chats', {}, tb); step('the group shows an unread message', st == 200 and any(x['id'] == gid and +x['unread'] == 1 for x in L(r)), f'{st} {str(r)[:200]}')
    st, r = call('/rest/v1/rpc/push_status', {}, ta); step('push diagnostics answer', st == 200 and isinstance(r, dict) and 'pg_net' in r, f'{st} {str(r)[:200]}')
    if st == 200 and isinstance(r, dict): print('     push set-up on the server: pg_net=%s configured=%s url_ok=%s secret_set=%s' % (r.get('pg_net'), r.get('configured'), r.get('url_ok'), r.get('secret_set')))
    for t2, g in ((tb, gid), (ta, gid)): call('/rest/v1/rpc/group_leave', {'id': g}, t2)
    # push probe: a fake phone address goes all the way to Firebase; Firebase's answer shows the whole chain works up to the real phones
    import time
    call('/rest/v1/rpc/push_register', {'tok': 'ci-probe-' + 'x' * 40}, ta); call('/rest/v1/rpc/push_test', {}, ta); time.sleep(8)
    st, r = call('/rest/v1/rpc/push_status', {}, ta)
    for x in (r.get('function_answers') or [])[:3] if isinstance(r, dict) else []: print('     push function answered: %s %s' % (x.get('status_code'), str(x.get('answer'))[:300]))
    for x in (r.get('my_log') or [])[:2] if isinstance(r, dict) else []: print('     push log: %s' % x.get('info'))
    for t2 in (ta, tb): call('/rest/v1/rpc/delete_my_data', {}, t2)
    st, r = call('/rest/v1/rpc/my_notifications', {}, ta); step('test people are cleaned up', st == 200 and r == [], f'{st} {str(r)[:200]}')
st, r = call('/rest/v1/rpc/delete_my_data', {}, tok); step('delete_my_data() cleans up', st in (200, 204), f'{st} {r}')
st, r = call('/rest/v1/profiles?select=id', None, tok); step('nothing left behind', st == 200 and r == [], f'{st} {r}')
print('cloud smoke check: ' + ('all good' if not fails else f'{len(fails)} problem(s)')); sys.exit(1 if fails else 0)
