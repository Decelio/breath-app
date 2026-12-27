import sys, pathlib, json, random; OUT=''; sys.argv=['x']; SRC=pathlib.Path(__file__).parent.parent.joinpath('e2e_follow.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]; exec(SRC)
import datetime as dt
random.seed(4)
def scene(kind):
    now=dt.datetime.now().astimezone(); acts=[]; steps={}
    for i in range(15):
        d=now-dt.timedelta(days=i); iso=d.date().isoformat(); f=1
        if kind=='still' and i<3: f=.12
        if kind=='up' and i==0: f=1.9
        if kind=='calm' and i==0: f=.15
        steps[iso]=int((5200+random.random()*2600)*f)
        for h,k,km,m in [(8,'walk',1.4,18),(17,'bike',5.2,21)] + ([(18,'walk',1.8,24)] if i%2 else []) + ([(19,'run',4.1,26)] if i%5==4 else []):
            if f<.5 or (random.random()<.2): continue
            acts.append({'kind':k,'km':round(km*f,1),'seconds':int(m*60*f),'started_at':d.replace(hour=h,minute=int(random.random()*50)).isoformat(),'estimated':False})
    return {'ok':True,'full':True,'kcal':True,'steps':steps,'ways':[],'at':(now-dt.timedelta(minutes=20)).isoformat()}, sorted(acts,key=lambda x:x['started_at'],reverse=True)
with sync_playwright() as p:
    for lang,kinds in [('fa',['up','still','calm','same']),('en',['still'])]:
        errs=[]; SV=Server(); b,pg=new_page(p,errs,SV); onboard(pg,lang); J=pg.evaluate; w=pg.wait_for_timeout; J("BreathTest.D.profile.age='25-34'; BreathTest.save()")
        SV.guard=True; SV.rel='friend'; S=lambda a,k:{'days':7,'full':True,'active':a,'quiet':7-a,'km':k,'run':2}; SV.gg={'ok':True,'full':True,'week':{'now':S(5,10.4),'before':S(3,6)},'month':{'now':S(6,40),'before':S(5,30)},'gap':0,'today':False}
        pg.click('[data-a=nav][data-v=together]'); w(300); J("BreathTest.A['tog-tab']({dataset:{v:'people'}})"); w(500); pg.set_viewport_size({"width":380,"height":1330})
        for k in kinds:
            SV.gd,A=scene(k); orig=Server.__call__
            pg.unroute_all() if False else None
            pg.route('**/rpc/friend_activities*', lambda r,q=None,A=A: r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(A)))
            J("() => { BreathTest.S.gg=null; BreathTest.S.pOpen=false; }"); J("BreathApp.openPerson('u7','Mina')"); w(700); pg.click('[data-a=p-open]'); w(300); J("document.querySelector('.toast')&&document.querySelector('.toast').remove(); document.querySelector('.pfold').scrollIntoView()"); w(200); check(pg,lang+k); pg.screenshot(path=f'/tmp/k-{lang}-{k}.png')
            if k==kinds[-1]:
                pg.click('[data-a=info][data-v=look]'); w(300); check(pg,'guide'); pg.screenshot(path=f'/tmp/k-{lang}-guide.png'); J("BreathTest.goBack()"); w(100); pg.locator('[data-a=gl-word]').count() and pg.click('[data-a=gl-word]'); w(150); check(pg,'word'); pg.click('[data-a=gl-all]'); w(200); check(pg,'all'); pg.screenshot(path=f'/tmp/k-{lang}-all.png', full_page=True)
            J("BreathTest.goBack()"); w(200)
        print(lang, PROBLEMS[:4], errs[:3]); b.close()
