import json,re
R='/home/claude/breath-app/'
def ed(f,pairs):
    s=open(R+f,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:90]); s=s.replace(a,b)
    open(R+f,'w',encoding='utf8').write(s)
def i18n(d):
    """d = {key: [en, fa, it, de, nl]}; replaces an existing key or adds it"""
    for i,(l,f) in enumerate([('en','i18n'),('fa','i18n'),('it','i18n-it'),('de','i18n-de'),('nl','i18n-nl')]):
        p=R+'www/'+f+'.js'; s=open(p,encoding='utf8').read()
        mark={'en':'en: {','fa':'\nfa: {'}.get(l,'window.I18N.%s = {'%l)
        if mark not in s: mark={'en':'en: {','fa':'\n  fa: {'}.get(l,mark)
        at=s.index(mark)+len(mark); end=s.index('\nfa: {') if l=='en' and '\nfa: {' in s else (s.index('\n  fa: {') if l=='en' else len(s))
        seg=s[at:end]; new=''
        for k,v in d.items():
            assert len(v)==5,(k,len(v))
            m=re.search(r"(?<![A-Za-z0-9_'])"+re.escape(k)+r""": ?('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")""",seg)
            q=json.dumps(v[i],ensure_ascii=False)
            if m: seg=seg[:m.start(1)]+q+seg[m.end(1):]
            else: new+=f' {k}: {q},'
        s=s[:at]+('\n '+new if new else '')+seg+s[end:]; open(p,'w',encoding='utf8').write(s)
