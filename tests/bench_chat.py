# how long does one drawing of an open chat take on a slow phone (processor slowed 6 times)?
import json, pathlib, sys, re
exec(pathlib.Path(__file__).with_name('e2e_plan.py').read_text(encoding='utf8').split('\nwith sync_playwright() as p:')[0])
import datetime
now=datetime.datetime.utcnow()
MS=[{'id':f'm{i}','author':'u2' if i%3 else 'me','name':'Sara','mine':i%3==0,'body':'سلام، امروز رفتیم کنار رودخانه و خیلی خوب بود '*(1+i%3),'created_at':(now-datetime.timedelta(minutes=600-i*2)).isoformat()+'Z','read':True,'kind':'text','reply_to':f'm{i-2}' if i%7==0 and i>2 else None,'reply_body':'سلام','reply_kind':'text','reply_name':'Sara'} for i in range(200)]
def server(route):
    u=route.request.url; body=[]
    if '/auth/' in u: body={'access_token':'t','refresh_token':'r','expires_in':3600,'user':{'id':'me'}}
    elif 'breath_schema' in u: body='9.9.9'
    elif 'dm_thread2' in u: body=MS
    elif 'msg_reactions_of' in u: body=[{'msg_id':f'm{i}','emoji':'❤️','n':1,'mine':False} for i in range(0,200,9)]
    route.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(body))
with sync_playwright() as p:
    errs=[]; b,pg=new_page(p,errs,server); onboard(pg,'fa'); J=pg.evaluate; w=pg.wait_for_timeout
    J("BreathTest.D.cloud.uid='me';BreathTest.S.screen='together';BreathTest.S.togTab='chats';BreathTest.render()"); cd=pg.context.new_cdp_session(pg); cd.send('Emulation.setCPUThrottlingRate',{'rate':6})
    t=J("async()=>{const a=performance.now();Chat.open('dm','u2','Sara');while(document.querySelectorAll('.tg-row').length<20)await new Promise(r=>setTimeout(r,2));document.body.offsetHeight;return performance.now()-a}"); w(2500)
    M=lambda js:J("(js)=>{const f=new Function(js),L=[];for(let i=0;i<9;i++){const a=performance.now();f(i);document.getElementById('cvBox').offsetHeight;L.push(performance.now()-a)}return Math.round(L.sort((a,b)=>a-b)[4])}",js)
    print('open',round(t),'ms | draw',M("BreathTest.render(true)"),'| menu',M("BreathTest.S.cv.menu=BreathTest.S.cv.menu?null:'m198';BreathTest.render(true)"),'| reaction',M("const c=BreathTest.S.cv;c.reacts=Object.assign({},c.reacts,{m197:[{msg_id:'m197',emoji:'👍',n:1+Math.floor(Math.random()*99),mine:true}]});BreathTest.render(true)"),'| new message',M("const c=BreathTest.S.cv;c.msgs=c.msgs.concat({id:'n'+Math.random(),mine:true,body:'hi',kind:'text',created_at:new Date().toISOString()});BreathTest.render(true)"),'| rows',J("document.querySelectorAll('.tg-row').length")); print(errs[:3]); b.close()
