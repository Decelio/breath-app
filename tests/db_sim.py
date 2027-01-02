"""Simulated weeks for the server (1.0.33): made-up people, groups, challenges and cities. Everything the app shows as a number or a place in a ranking
is worked out twice, by schema.sql and by this file from the raw activities, and must be the same. Needs a database with stub.sql + schema.sql:
  PGDATABASE=... python3 tests/db_sim.py [number of worlds]"""
import json, random, subprocess, sys, uuid
from decimal import Decimal as X, ROUND_HALF_UP
KP = {'walk': 10, 'run': 10, 'hike': 12, 'bike': 4, 'mtb': 5, 'wheel': 10}; ADULT = ['18-24', '25-34', '35-49', '50+']
PLACES = [('Torino', 'IT'), ('torino', 'IT'), ('Milano', 'IT'), ('Utrecht', 'NL'), ('تهران', 'IR'), ("L'Aquila", 'IT'), ('Köln', 'DE'), (None, 'FR'), (None, None), ('Lonely', 'IS')]
bad = []; checked = 0
def rnd(x, n=1): return X(x).quantize(X(1).scaleb(-n), rounding=ROUND_HALF_UP)
def q(v): return 'null' if v is None else "'" + str(v).replace("'", "''") + "'" if not isinstance(v, (bool, int, X)) else str(v).lower()
def ago(sec): return f"now() - interval '{sec} seconds'"
DAY = 86400
def world(seed):
    global checked
    R = random.Random(seed); uid = lambda: str(uuid.UUID(int=R.getrandbits(128), version=4)); n = R.choice([12, 60, 220])
    U = {}
    for i in range(n):
        pl = R.choices(PLACES, [9, 3, 6, 5, 4, 3, 3, 2, 6, .3])[0]; age = R.choice(ADULT * 4 + ['13-17', 'u13', None])
        U[uid()] = dict(name=R.choice(['Ali', 'Sara', "D'Angelo", 'Zoë', 'نرگس', None]), age=age, show=R.random() < .8 and age not in ('13-17', 'u13'), city=pl[0], country=pl[1])
    ids = list(U); G = {}
    for i in range(max(3, n // 8)):
        own = R.choice(ids); pl = R.choice(PLACES); M = set(R.sample(ids, min(n - 1, R.choice([0, 1, 2, 3, 5, 9, 20])))) | {own}
        G[uid()] = dict(name=f'Group {i % 7} x', owner=own, page=R.random() < .8, city=pl[0], country=pl[1], M={m: (int(R.choice([60, 25, 6, 2, .1]) * DAY * R.uniform(.2, 1)), 'owner' if m == own else R.choice(['member'] * 4 + ['admin'])) for m in M})
    A = []
    for u in ids:
        if R.random() < .15: continue   # people who never move
        for _ in range(R.choice([1, 4, 15, 40])):
            t = R.choice([int(R.uniform(0, 40) * DAY), int(R.uniform(0, 8) * DAY), 7 * DAY + R.choice([-1, 1]), 30 * DAY + R.choice([-1, 1]), R.randrange(1, 60)])   # also right at the edges of a week and a month
            A.append((u, R.choice(list(KP)), rnd(R.choice([R.uniform(.05, 9), R.uniform(0, 1.2), R.uniform(5, 60)]), 3), t, R.random() < .15))
    B = {tuple(R.sample(ids, 2)) for _ in range(n // 6)}; blk = lambda a, b: (a, b) in B or (b, a) in B; adult = lambda u: U[u]['age'] in ADULT
    gl = list(G); D = {}
    for _ in range(len(gl) * 2):
        a, b = R.sample(gl, 2); st = int(R.uniform(0, 26) * DAY) + 7; days = R.choice([3, 7, 14, 30]); D[uid()] = dict(a=a, b=b, kind=R.choice([None, None, 'walk', 'bike']), start=st, days=days, na=R.choice([1, len(G[a]['M']), len(G[a]['M']) + 2]), nb=len(G[b]['M']), status=R.choice(['on', 'on', 'on', 'asked', 'no']))
    C = {}
    for _ in range(n // 6 + 2):
        cr = R.choice(ids); st = int(R.uniform(0, 20) * DAY) + 5; C[uid()] = dict(creator=cr, kind=R.choice([None, 'walk', 'bike']), start=st, days=R.choice([1, 7, 30]), M={**{m: R.choice(['invited', 'joined', 'joined', 'declined']) for m in R.sample(ids, min(n - 1, R.choice([1, 4, 12])))}, cr: 'joined'})
    S = ['\\set ON_ERROR_STOP 1', '\\set QUIET 1', '\\pset tuples_only on', '\\pset format unaligned', 'begin;', 'truncate auth.users cascade;', 'set local session_replication_role = replica;']
    ins = lambda t, cols, rows: S.append(f'insert into {t}({cols}) values ' + ',\n'.join('(' + ','.join(r) + ')' for r in rows) + ';') if rows else None
    ins('auth.users', 'id', [[q(u)] for u in ids]); ins('profiles', 'id,display_name,age_band,show_on_board,city,country,invite_code', [[q(u), q(p['name']), q(p['age']), q(p['show']), q(p['city']), q(p['country']), q(uuid.UUID(u).hex[:20])] for u, p in U.items()])
    ins('groups', 'id,name,owner,visibility,is_page,city,country', [[q(g), q(v['name']), q(v['owner']), q(R.choice(['public', 'invite'])), q(v['page']), q(v['city']), q(v['country'])] for g, v in G.items()])
    ins('group_members', 'group_id,user_id,role,joined_at', [[q(g), q(m), q(r), ago(t)] for g, v in G.items() for m, (t, r) in v['M'].items()])
    ins('activities', 'user_id,kind,km,seconds,started_at,estimated', [[q(u), q(k), str(km), '3600', ago(t), q(e)] for u, k, km, t, e in A]); ins('blocks', 'blocker,blocked', [[q(a), q(b)] for a, b in B])
    ins('group_duels', 'id,a,b,kind,days,status,starts_at,ends_at,na,nb,created_at', [[q(i), q(d['a']), q(d['b']), q(d['kind']), str(d['days']), q(d['status'])] + ([ago(d['start']), ago(d['start'] - d['days'] * DAY), str(d['na']), str(d['nb'])] if d['status'] == 'on' else ['null'] * 4) + [ago(d['start'])] for i, d in D.items()])
    ins('challenges', 'id,creator,type,title,kind,goal_km,starts_at,ends_at', [[q(i), q(c['creator']), "'distance'", "'Together'", q(c['kind']), '100', ago(c['start']), ago(c['start'] - c['days'] * DAY)] for i, c in C.items()]); ins('challenge_members', 'challenge_id,user_id,status', [[q(i), q(m), q(s)] for i, c in C.items() for m, s in c['M'].items()])
    S.append('set local session_replication_role = origin;'); want = []
    def ask(sql, exp, what): S.append(f"select coalesce(json_agg(row_to_json(x)), '[]') from ({sql}) x;"); want.append((exp, what))
    km = lambda u, lo, hi=0, k=None: sum((a[2] for a in byU.get(u, []) if hi < a[3] <= lo and not a[4] and (k is None or a[1] == k)), X(0))   # lo, hi = seconds ago
    byU = {}; [byU.setdefault(a[0], []).append(a) for a in A]
    page = lambda g: G[g]['page'] and adult(G[g]['owner'])
    gkm = lambda g, lo, hi=0, k=None: rnd(sum((sum((a[2] for a in byU.get(m, []) if hi < a[3] <= min(lo, t) and not a[4] and (k is None or a[1] == k)), X(0)) for m, (t, r) in G[g]['M'].items()), X(0)))
    for me in R.sample(ids, min(n, 14)):
        S.append(f"select set_config('request.uid', {q(me)}, true) is null;"); want.append((None, None))
        for days in (7, 30, 90, 999):
            w = min(days, 366) * DAY - 1; k = R.choice([None, None, 'walk', 'bike'])   # "started_at > now() - 7 days"
            rows = [(sum((a[2] * (KP[a[1]] if k is None else 1) for a in byU.get(u, []) if a[3] <= w and not a[4] and (k is None or a[1] == k)), X(0)), u) for u in ids if (u == me or (U[u]['show'] and not blk(me, u))) and any(a[3] <= w and not a[4] and (k is None or a[1] == k) for a in byU.get(u, []))]
            rows.sort(key=lambda r: (-r[0], r[1])); ask(f'select name, km, pts, is_me from board({days}, {q(k)})', [dict(name=U[u]['name'] or 'Runner', km=rnd(km(u, w, 0, k)), pts=rnd(sum((a[2] * KP[a[1]] for a in byU.get(u, []) if a[3] <= w and not a[4] and (k is None or a[1] == k)), X(0)), 0), is_me=u == me) for _, u in rows[:20]], f'people, {days} days, {k}')
            for ctry, cty in ((None, None), ('IT', None), ('IT', 'TORINO')):
                for tot in (False, True):
                    L = [(g, gkm(g, min(days, 366) * DAY), len(G[g]['M'])) for g in G if page(g) and len(G[g]['M']) >= 3 and (ctry is None or G[g]['country'] == ctry) and (cty is None or (G[g]['city'] or '').lower() == cty.lower())]
                    L = sorted([x for x in L if x[1] > 0], key=lambda x: (-(x[1] if tot else x[1] / x[2]), G[x[0]]['name']))[:50]
                    ask(f'select id, members, km, per, mine from group_board({days}, {q(ctry)}, {q(cty)}, {str(tot).lower()})', ('ties', [dict(id=g, members=m, km=v, per=rnd(v / m), mine=me in G[g]['M']) for g, v, m in L], 'km' if tot else 'per'), f'groups, {days} days, {ctry} {cty}')
            for scope in ('city', 'country'):
                P = {}
                for u in ids:
                    p = U[u]
                    if adult(u) and p['country'] and (scope == 'country' or p['city']): P.setdefault(((p['city'] or '').lower() if scope == 'city' else p['country'], p['country']), []).append(u)
                L = [(k2, v, sum((km(u, w) for u in v), X(0))) for k2, v in P.items() if sum(1 for u in v if any(a[3] <= w and not a[4] for a in byU.get(u, []))) >= 3]; L = sorted([x for x in L if x[2] > 0], key=lambda x: -x[2] / len(x[1]))
                ask(f"select lower(place) as place, country, people, km, per, mine from place_board('{scope}', {days})", ('ties', [dict(place=(k2[0] if scope == 'city' else k2[1].lower()), country=k2[1], people=len(v), km=rnd(s), per=rnd(s / len(v)), mine=me in v) for k2, v, s in L], 'per'), f'{scope}, {days} days')
        for g in R.sample(gl, min(len(gl), 5)):
            M = G[g]['M']; w = 7 * DAY - 1; L = [] if me not in M else sorted([dict(user_id=u, km=rnd(km(u, w)), me=u == me) for u in M if (u == me or U[u]['show']) and not blk(u, me)], key=lambda x: -x['km'])
            ask(f"select user_id, km, me from group_rank({q(g)}, 7)", ('ties', L[:100], 'km'), 'inside a group')
        L = [];
        for i, d in D.items():
            if d['status'] == 'no' or not (me in G[d['a']]['M'] or me in G[d['b']]['M']) or (d['status'] == 'asked' and d['start'] >= 14 * DAY): continue
            end = d['start'] - d['days'] * DAY
            if d['status'] == 'on' and end >= 30 * DAY: continue
            o = dict(id=i)
            for s, na in (('a', d['na']), ('b', d['nb'])):
                N = max(na if d['status'] == 'on' else 1, len(G[d[s]]['M']), 1); v = gkm(d[s], d['start'], end, d['kind']) if d['status'] == 'on' else X(0); o[s] = [N, rnd(v), rnd(v / N, 2)]
            o['over'] = d['status'] == 'on' and end > 0; L.append(o)
        if len(L) <= 30: ask("select j->>'id' as id, json_build_array((j->'a'->>'n')::int, (j->'a'->>'km')::numeric, (j->'a'->>'per')::numeric) as a, json_build_array((j->'b'->>'n')::int, (j->'b'->>'km')::numeric, (j->'b'->>'per')::numeric) as b, (j->>'over')::boolean as over from duels() j", ('any', L), 'group against group')
        mine = [i for i, c in C.items() if me in c['M']]
        for i in mine:
            c = C[i]; end = c['start'] - c['days'] * DAY; ask(f'select user_id, status, km from challenge_board({q(i)})', ('any', [dict(user_id=m, status=s, km=km(m, c['start'], end, c['kind']) if s == 'joined' else X(0)) for m, s in c['M'].items() if s != 'declined' and not blk(m, me)]), 'challenge')
        ask('select id, joined, total_km, my_km from my_challenges()', ('any', [dict(id=i, joined=sum(s == 'joined' for s in C[i]['M'].values()), total_km=sum((km(m, C[i]['start'], C[i]['start'] - C[i]['days'] * DAY, C[i]['kind']) for m, s in C[i]['M'].items() if s == 'joined'), X(0)), my_km=km(me, C[i]['start'], C[i]['start'] - C[i]['days'] * DAY, C[i]['kind'])) for i in mine if C[i]['M'][me] != 'declined' and C[i]['start'] - C[i]['days'] * DAY < 14 * DAY]), 'my challenges')
    # the life of an ended challenge: people come, go and send late walks; the written result must not move
    over = [i for i, d in D.items() if d['status'] == 'on' and d['days'] * DAY + DAY < d['start'] and d['start'] - d['days'] * DAY < 29 * DAY]
    if over:
        S += ["select set_config('request.uid', null, true) is null;", 'select duels_close() is null;', "create temp table was on commit drop as select id, fin from group_duels where fin is not null;", "delete from group_members where random() < .3 and role = 'member';", f"insert into group_members(group_id, user_id, joined_at) select g.id, u.id, now() - interval '60 days' from groups g cross join lateral (select id from profiles order by md5(id::text || g.id::text) limit 4) u on conflict do nothing;", "insert into activities(user_id, kind, km, seconds, started_at) select user_id, 'walk', 9, 6000, now() - interval '9 days' from group_members;"]
        want += [(None, None), (None, None)]; ask('select count(*) as moved from was join group_duels d using (id) where d.fin is distinct from was.fin', [dict(moved=0)], 'result of an ended challenge'); ask('select count(*) as n from was', [dict(n=len(over) + sum(1 for i, d in D.items() if d['status'] == 'on' and d['days'] * DAY + DAY < d['start'] and i not in over))], 'ended challenges written down')
    S.append('rollback;')
    r = subprocess.run(['psql', '-X', '-q'], input='\n'.join(S), capture_output=True, text=True)
    if r.returncode: bad.append(f'world {seed}: {r.stderr[:600]}'); return
    out = [x for x in r.stdout.split('\n') if x.strip()]
    if len(out) != len(want): bad.append(f'world {seed}: {len(out)} answers to {len(want)} questions'); return
    norm = lambda v: str(X(str(v)).normalize()) if isinstance(v, (int, float, X)) and not isinstance(v, bool) else [norm(x) for x in v] if isinstance(v, list) else v
    for line, (exp, what) in zip(out, want):
        if what is None: continue
        got = json.loads(line, parse_float=X); checked += 1; mode = 'exact'
        if isinstance(exp, tuple): mode, exp, *key = exp
        g = [{k: norm(v) for k, v in x.items()} for x in got]; e = [{k: norm(v) for k, v in x.items()} for x in exp]; ks = lambda L: sorted(json.dumps(x, sort_keys=True, ensure_ascii=False) for x in L)
        ok = g == e if mode == 'exact' else ks(g) == ks(e)
        if ok and mode == 'ties': vals = [X(x[key[0]]) for x in g]; ok = vals == sorted(vals, reverse=True)   # equal ones may change places, a better one never stands lower
        if not ok: bad.append(f'world {seed}, {what}: server {json.dumps([x for x in g if x not in e][:2], ensure_ascii=False)} expected {json.dumps([x for x in e if x not in g][:2], ensure_ascii=False)} ({len(g)}/{len(e)} rows)')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 40
for s in range(N): world(1000 + s)
for b in bad[:25]: print('FAIL', b)
print(f'{len(bad)} problem(s) in {checked} answers' if bad else f'SIMULATED_WEEKS_OK: {N} worlds, {checked} rankings and results compared'); sys.exit(1 if bad else 0)
