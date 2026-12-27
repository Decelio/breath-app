# 1.0.46: one line for each kind in a day, and the page that shows what the phone noticed. Run: python3 tests/e2e_detect.py
import pathlib, sys
SRC = pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('with sync_playwright() as p:')[0]
sys.argv = sys.argv[:1]; exec(SRC)
def srv(r): r.fulfill(status=200, content_type='application/json', body='[]')
with sync_playwright() as p:
    for lang in ['fa', 'en']:
        errs = []; b, pg = new_page(p, errs, srv); onboard(pg, lang); J = pg.evaluate; w = pg.wait_for_timeout
        J("""() => { const D=BreathTest.D,S=BreathTest.S; D.accNo=D.starterHidden=true; D.stNo=true; const d0=new Date(); d0.setHours(0,1,0,0); D.acts=[]; [['walk',.6,8],['walk',1.1,14],['bike',3.1,13],['walk',.5,7],['bike',4.4,18],['run',2,12]].forEach(([k,km,m],i)=>D.acts.push({id:'z'+i,kind:k,km,secs:m*60,co2:0,car:'no',ts:d0.getTime()+i*1000,end:d0.getTime()+i*1000+m*6e4,steps:0,pts:[],auto:true})); S.screen='insights'; S.insTab='history'; BreathTest.render(); }"""); w(300); check(pg, lang + ' history')
        n = lambda: pg.locator('.scr [data-a=detail]').count(); ok(pg.locator('[data-a=h-open]').count() == 2 and n() == 1, f'{lang} one line for each kind: {n()}'); pg.click('[data-a=h-open][data-v$=walk]'); w(150); check(pg, lang + ' open'); ok(n() == 4, f'{lang} the single walks: {n()}'); pg.locator('.hsub [data-a=detail]').first.click(); w(200); ok(J("!!BreathTest.S.detail"), f'{lang} one way opens'); J("BreathTest.goBack()"); w(100)
        J("""() => { const S=BreathTest.S, n=Date.now()-864e5, e=(k,o,m)=>({k,e:o,t:n-m*6e4}); BreathTest.D.acts=[]; S.meSub='steps'; S.stepDiag={days:{},seen:{}}; S.det={st:{enabled:true,askOk:true,askAt:n},ev:[e('walk',1,300),e('walk',0,285),e('vehicle',1,280),e('vehicle',0,244),e('bike',0,120),e('bike',1,90),e('bike',0,60)]}; S.screen='me'; BreathTest.render(); }"""); w(250); check(pg, lang + ' noticed')
        ok(pg.locator('[data-a=det-add]').count() == 2 and pg.locator('[data-a=det-bike]').count() == 1, f'{lang} what the phone noticed'); pg.click('[data-a=det-bike]'); w(200); pg.locator('[data-a=det-add]').first.click(); w(200); A = J("BreathTest.D.acts.map((a) => [a.kind, Math.round(a.secs / 60), a.est])"); ok(A == [['bike', 36, True], ['bike', 30, True]], f'{lang} saved: {A}'); ok('bike start' in J("BreathTest.stepReport()"), f'{lang} the report')
        J("() => { BreathTest.S.det.st.askOk = false; BreathTest.render(); }"); w(100); ok(pg.locator('[data-a=det-on]').count() == 1, f'{lang} a refused request is told'); ok(not errs, f'{lang} errors {errs[:3]}'); b.close()
print('\n'.join(PROBLEMS) or 'detection page checks passed'); sys.exit(1 if PROBLEMS else 0)
