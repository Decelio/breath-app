# An invented city as vector tiles (streets, houses with heights), for tests without the internet. tile() = the bytes of one OpenMapTiles tile.
import random
def _v(n):
    o = bytearray()
    while n > 127: o.append(n & 127 | 128); n >>= 7
    o.append(n); return bytes(o)
_f = lambda i, b: _v(i << 3 | 2) + _v(len(b)) + b
_n = lambda i, n: _v(i << 3) + _v(n)
_z = lambda n: n << 1 if n >= 0 else (-n << 1) - 1
def _geo(P, close):
    o, x, y = [], 0, 0
    for i, (a, b) in enumerate(P):
        if i == 0: o.append(9)
        elif i == 1: o.append((len(P) - 1) << 3 | 2)
        o += [_z(a - x), _z(b - y)]; x, y = a, b
    return b''.join(map(_v, o + ([15] if close else [])))
def _layer(name, feats):   # feats: [(type, points, {key: value})]
    K, V, F = [], [], b''
    for ty, P, T in feats:
        tg = []
        for k, v in T.items():
            if k not in K: K.append(k)
            if v not in V: V.append(v)
            tg += [K.index(k), V.index(v)]
        F += _f(2, _n(1, len(F) % 97 + 1) + _f(2, b''.join(map(_v, tg))) + _n(3, ty) + _f(4, _geo(P, ty == 3)))
    return _f(3, _n(15, 2) + _f(1, name.encode()) + F + b''.join(_f(3, k.encode()) for k in K) + b''.join(_f(4, _f(1, v.encode()) if isinstance(v, str) else _n(5, v)) for v in V) + _n(5, 4096))
def tile(z, x, y):
    if z < 13: return _layer('transportation', [(2, [(0, 2048), (4096, 2048)], {'class': 'primary'})])
    r = random.Random(z * 7919 + x * 131 + y); S = 256 if z == 14 else 128; road, house = [], []
    for i in range(0, 4096, S):
        c = {'class': 'secondary' if i % (S * 4) == 0 else 'minor'}; road += [(2, [(i, 0), (i, 4096)], c), (2, [(0, i), (4096, i)], c)]
    for i in range(0, 4096, S):
        for j in range(0, 4096, S):
            if r.random() < .12: continue
            a, b = i + 26, j + 26; w, h = S - 52 - r.randrange(0, S // 4), S - 52 - r.randrange(0, S // 4); house.append((3, [(a, b), (a + w, b), (a + w, b + h), (a, b + h)], {'render_height': r.choice([9, 12, 15, 18, 21, 24, 24, 36, 60]), 'render_min_height': 0}))
    return _layer('transportation', road) + _layer('building', house)
