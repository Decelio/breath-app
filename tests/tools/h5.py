import json,re
R='/home/claude/breath-app/'
def ed(f,pairs):
    s=open(R+f,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(f,s.count(a),a[:110]); s=s.replace(a,b)
    open(R+f,'w',encoding='utf8').write(s)
def i18n(d, change=()):
    """d = {key: [en, fa, it, de, nl]}; replaces an existing key or adds it"""
    for i,l in enumerate(['en','fa','it','de','nl']):
        p=R+'www/'+('i18n' if i<2 else 'i18n-'+l)+'.js'; s=open(p,encoding='utf8').read()
        mark={0:'en: {',1:'\nfa: {'}.get(i,'window.I18N.%s = {'%l)
        if mark not in s: mark='\n  fa: {'
        at=s.index(mark)+len(mark); end=(s.index('\nfa: {') if '\nfa: {' in s else s.index('\n  fa: {')) if i==0 else len(s)
        seg=s[at:end]; new=''
        for k,v in d.items():
            assert len(v)==5,(k,len(v))
            m=re.search(r"(?<![A-Za-z0-9_'])"+re.escape(k)+r""": ?('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")""",seg)
            q=json.dumps(v[i],ensure_ascii=False)
            assert not m or k in change, 'text key exists already: '+k   # 1.0.59 overwrote the title of the backup page this way
            if m: seg=seg[:m.start(1)]+q+seg[m.end(1):]
            else: new+=f' {k}: {q},'
        s=s[:at]+('\n '+new if new else '')+seg+s[end:]; open(p,'w',encoding='utf8').write(s)
