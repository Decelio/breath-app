# change texts of a site page in both languages and in the English page itself: put('index.html', {key: [en, fa]})
import json, pathlib, re
R = pathlib.Path(__file__).resolve().parents[2] / 'website'
def put(page, new):
    p = R / page; s = p.read_text(encoding='utf8'); i = s.index('const T = ') + 10; T, n = json.JSONDecoder().raw_decode(s[i:]); head, tail = s[:i], s[i + n:]
    for k, (en, fa) in new.items():
        assert k in T['en'] and k in T['fa'], k; old = T['en'][k]; T['en'][k], T['fa'][k] = en, fa
        head2, c = re.subn(r'(data-t="' + re.escape(k) + r'"[^>]*>)' + re.escape(old), lambda m: m[1] + en, head)
        if not c: print('only in the table:', page, k)
        head = head2
    p.write_text(head + json.dumps(T, ensure_ascii=False) + tail, encoding='utf8')
