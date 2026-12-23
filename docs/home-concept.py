import math,random,json
random.seed(4)
W,H=390,844
def tree(x,y,s,c1,c2): return f'<g transform="translate({x} {y}) scale({s})"><rect x="-2.5" y="-14" width="5" height="16" rx="2" fill="#7A5230"/><circle cy="-26" r="15" fill="{c1}"/><circle cx="-9" cy="-19" r="10" fill="{c1}"/><circle cx="9" cy="-19" r="10" fill="{c2}"/><ellipse cx="-5" cy="-32" rx="5" ry="3" fill="#fff" opacity=".25"/></g>'
def cloud(x,y,s,o): return f'<g transform="translate({x} {y}) scale({s})" fill="#fff" opacity="{o}"><circle r="15"/><circle cx="18" cy="-8" r="19"/><circle cx="40" cy="-1" r="15"/><rect x="-15" y="0" width="70" height="15" rx="7.5"/></g>'
P={'day':dict(sky=['#8FD3EE','#CFEDE6','#F8F2D0'],sun=('#FFE28A',66,158),far='#A9CFC4',city='#8DBDB5',win='#E9FBF4',h1='#8CCB8B',h2='#5FB06F',h3='#3E9459',h4='#2C7748',path='#F3E2B6',ink='#123A29',sub='#2B5A43',river='#7CC8DE',t1='#3FA565',t2='#2F8A52'),
'eve':dict(sky=['#2B3A78','#A6618F','#FFC08A'],sun=('#FFD9A0',96,300),far='#7C5F93',city='#5B4A80',win='#FFE08A',h1='#5E7F86',h2='#3F6B68',h3='#2B5650',h4='#1D423C',path='#D9B48C',ink='#FFFFFF',sub='#FBE6EE',river='#D98FA0',t1='#2F7A66',t2='#24634F')}
def scene(k):
    c=P[k]; s=f'<svg class="sc" viewBox="0 0 390 560" preserveAspectRatio="xMidYMin slice"><defs><linearGradient id="s{k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c["sky"][0]}"/><stop offset=".45" stop-color="{c["sky"][1]}"/><stop offset=".78" stop-color="{c["sky"][2]}"/></linearGradient><radialGradient id="g{k}"><stop offset="0" stop-color="{c["sun"][0]}"/><stop offset="1" stop-color="{c["sun"][0]}" stop-opacity="0"/></radialGradient><linearGradient id="h{k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c["h3"]}"/><stop offset="1" stop-color="{c["h4"]}"/></linearGradient></defs><rect width="390" height="560" fill="url(#s{k})"/>'
    if k=='eve': s+=''.join(f'<circle cx="{random.randint(8,382)}" cy="{random.randint(10,190)}" r="{random.choice([.9,1.2,1.7])}" fill="#fff" opacity="{random.choice([.5,.8,1])}"/>' for _ in range(34))
    x,y=c['sun'][1:]; s+=f'<circle cx="{x}" cy="{y}" r="95" fill="url(#g{k})"/><circle cx="{x}" cy="{y}" r="27" fill="{c["sun"][0]}"/>'
    s+=cloud(48,178,.8,.85 if k=='day' else .22)+cloud(285,236,.6,.75 if k=='day' else .2)
    # Alps behind Turin
    s+=f'<path d="M0 330 L38 268 L66 296 L112 236 L150 288 L186 256 L228 304 L272 242 L316 296 L350 262 L390 308 V400 H0Z" fill="{c["far"]}"/><path d="M112 236 L99 253 L110 250 L117 258 L125 253Z M272 242 L259 258 L270 255 L279 263 L286 258Z M38 268 L30 281 L39 278 L47 282Z" fill="#fff" opacity=".8"/>'
    b=[(6,62,26),(34,44,22),(58,74,24),(258,50,22),(282,82,26),(310,58,24),(336,96,20),(358,66,30)]
    for bx,bh,bw in b:
        s+=f'<rect x="{bx}" y="{366-bh}" width="{bw}" height="{bh+20}" rx="3" fill="{c["city"]}"/>'+''.join(f'<rect x="{bx+5+i*8}" y="{366-bh+8+j*12}" width="4" height="6" rx="1" fill="{c["win"]}" opacity="{random.choice([.35,.9,.9])}"/>' for i in range((bw-6)//8) for j in range((bh-6)//12))
    s+=f'<path d="M86 372 V318 h20 V372Z M84 318 q12 -26 24 0Z M96 296 V256" fill="{c["city"]}" stroke="{c["city"]}" stroke-width="2.5"/>'
    s+=f'<path d="M0 372 Q90 336 190 360 T390 350 V560 H0Z" fill="{c["h1"]}"/>'
    # tram
    s+=f'<path d="M0 379 H390" stroke="{c["city"]}" stroke-width="2"/><g transform="translate(262 352)"><rect width="84" height="25" rx="8" fill="#E8613C"/><rect y="14" width="84" height="5" fill="#FFF3DC"/>'+''.join(f'<rect x="{7+i*15}" y="4" width="11" height="8" rx="2" fill="#D8F3FB"/>' for i in range(5))+'<circle cx="18" cy="26" r="4" fill="#33413B"/><circle cx="66" cy="26" r="4" fill="#33413B"/><path d="M40 0 l6 -9" stroke="#33413B" stroke-width="2"/></g>'
    s+=f'<path d="M0 410 Q110 366 230 396 T390 388 V560 H0Z" fill="{c["h2"]}"/><path d="M390 402 Q300 398 262 420 T120 470 L60 560 H190 Q220 492 300 458 T390 436Z" fill="{c["river"]}" opacity=".9"/><path d="M300 418 h26 M250 440 h20 M205 470 h26" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>'
    s+=''.join(tree(*t,c['t1'],c['t2']) for t in [(30,404,1),(62,398,.75),(348,398,.7),(372,402,.95),(18,440,1.25)])
    s+=f'<path d="M0 470 Q120 418 250 462 T390 462 V560 H0Z" fill="url(#h{k})"/><path d="M150 560 Q176 500 262 474 Q300 462 330 460 L342 466 Q296 476 268 494 Q232 520 236 560Z" fill="{c["path"]}"/>'
    for fx,fy,col in [(28,496,'#FFC7DA'),(52,516,'#FFE27A'),(76,494,'#fff'),(338,506,'#FFC7DA'),(360,488,'#FFE27A'),(306,522,'#fff')]: s+=f'<path d="M{fx} {fy} v11" stroke="#BFE6B0" stroke-width="2"/>'+''.join(f'<circle cx="{fx+3.6*math.cos(a)}" cy="{fy+3.6*math.sin(a)}" r="2.7" fill="{col}"/>' for a in [i*1.257 for i in range(5)])+f'<circle cx="{fx}" cy="{fy}" r="2" fill="#F2A33A"/>'
    return s+'</svg>'
def ring(p,c,bg): r=112; C=2*math.pi*r; return f'<svg class="ring" viewBox="0 0 250 250"><circle cx="125" cy="125" r="{r}" fill="none" stroke="{bg}" stroke-width="9"/><circle cx="125" cy="125" r="{r}" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round" stroke-dasharray="{C*p} {C}" transform="rotate(-90 125 125)"/></svg>'
I={'home':'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z','bars':'M5 20V11M12 20V5M19 20v-6','ppl':'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.6-5.5 6-5.5s6 2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c2 .8 3 2.6 3 5.2','me':'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c0-4 3.3-6 7.5-6s7.5 2 7.5 6','play':'M8 5.5v13l10.5-6.5z','bell':'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 21h4','leaf':'M5 19C5 9 11 5 20 5c0 9-4 15-12 14M5 21c1-5 4-8 8-10','route':'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h7a3.5 3.5 0 0 0 0-7H9a3 3 0 0 1 0-6h7','fire':'M12 21a6 6 0 0 0 6-6c0-4-4-5-4-10-3 1.5-4 4-4 6-1-.5-1.5-1.500-1.500-2.500C6.500 10 6 12.500 6 15a6 6 0 0 0 6 6z','chev':'M15 6l-6 6 6 6'}
ic=lambda n,s=22,w=2,f='none':f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="{f}" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"><path d="{I[n]}"/></svg>'
stop='''<svg viewBox="0 0 120 92" width="120" height="92"><rect width="120" height="92" fill="#D7EFD9"/><circle cx="92" cy="20" r="11" fill="#FFDB7D"/><path d="M0 66 Q40 48 120 62 V92 H0Z" fill="#7CC289"/><path d="M0 78 Q60 68 120 76 V92 H0Z" fill="#F3E2B6"/><rect x="16" y="26" width="46" height="5" rx="2.5" fill="#1F5C40"/><path d="M20 30 V72 M58 30 V72" stroke="#1F5C40" stroke-width="3.5"/><rect x="24" y="34" width="30" height="24" rx="2" fill="#fff" opacity=".6"/><rect x="24" y="60" width="30" height="4" rx="2" fill="#A8703C"/><path d="M76 72 V34" stroke="#51635A" stroke-width="3"/><circle cx="76" cy="30" r="8" fill="#E8613C"/><path d="M73 33 v-5 a3 3 0 0 1 6 0 v5 M73 30 h6" stroke="#fff" stroke-width="1.600" fill="none"/><path d="M88 84 q6 -5 9 -2 M102 80 q6 -4 9 -1" stroke="#C2A05E" stroke-width="3" stroke-linecap="round" fill="none"/></svg>'''
def week(vals,today):
    o=''
    for i,(v,d) in enumerate(zip(vals,['د','س','چ','پ','ج','ش','ی'])):
        h=20+v*46; t=i==today; f=i>today
        if f: g='<ellipse cx="20" cy="79" rx="9" ry="4" fill="#C9A878"/><circle cx="20" cy="76" r="3.500" fill="#A8703C"/>'
        else:
            y=78-h; k=.35+v*.65; col='#2F9A5A' if t else '#74BE86'
            g=f'<ellipse cx="20" cy="80" rx="12" ry="4" fill="#C9A878"/><path d="M20 80 V{y+8}" stroke="#7A5230" stroke-width="{2+v*2}" stroke-linecap="round"/><g fill="{col}"><circle cx="20" cy="{y+8}" r="{7+9*k}"/><circle cx="{20-8*k}" cy="{y+15}" r="{5+5*k}"/><circle cx="{20+8*k}" cy="{y+15}" r="{5+5*k}"/></g>'+(''.join(f'<circle cx="{20+a}" cy="{y+8+b}" r="2.600" fill="#FFB7CF"/>' for a,b in [(-6,-3),(6,2),(1,8)]) if v>=.95 else '')
        o+=f'<div class="{"td" if t else ""}"><svg viewBox="0 0 40 86" width="34" height="73">{g}</svg><span>{d}</span></div>'
    return o
def phone(k,naf,p,steps,left,chips,task,wk,today,hello):
    c=P[k]; return f'''<div class="ph {k}">{scene(k)}<div class="top"><div><small>{hello}</small><b>هادی</b></div><i>{ic('bell')}</i></div>
<div class="num"><b>{steps}</b><span>{left}</span></div><div class="tr">{ring(p,'#FFFFFF' if k=='eve' else '#1F7A4B','rgba(255,255,255,.35)' if k=='eve' else 'rgba(255,255,255,.65)')}<div id="n{k}" data-m="{naf[0]}" data-l="{naf[1]}"></div></div>
<div class="sheet"><div class="chips">{''.join(f'<div>{ic(a,20)}<b>{b}</b><span>{x}</span></div>' for a,b,x in chips)}</div>
<div class="task"><div class="art">{stop}</div><div><small>کار امروز</small><b>{task[0]}</b><span>{task[1]}</span></div>{ic('chev',20)}</div>
<div class="wk"><h4>باغچهٔ این هفته</h4><div class="g">{week(wk,today)}</div></div></div>
<div class="nav"><span class="on">{ic('home')}خانه</span><span>{ic('bars')}سوابق</span><em>{ic('play',30,2,'currentColor')}</em><span>{ic('ppl')}دوستان</span><span>{ic('me')}من</span></div></div>'''
html='''<html lang="fa" dir="rtl"><link rel="stylesheet" href="file:///home/claude/breath-app/www/fonts.css"><style>*{box-sizing:border-box;margin:0}body{display:flex;gap:26px;padding:26px;background:#E9E4D8;font-family:Nunito,Vazirmatn;width:max-content}
.ph{position:relative;width:390px;height:844px;border-radius:46px;overflow:hidden;background:#FBF8EF;box-shadow:0 18px 50px rgba(30,50,40,.28)}.sc{position:absolute;inset:0 0 auto;width:390px;height:560px}
.top{position:absolute;top:26px;inset-inline:22px;display:flex;justify-content:space-between;align-items:center;color:var(--ink)}.top small{display:block;font-size:14px;color:var(--sub)}.top b{font-size:23px}.top i{width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.75);color:#1F5138;display:flex;align-items:center;justify-content:center}
.day{--ink:#123A29;--sub:#2B5A43}.eve{--ink:#fff;--sub:#FBE6EE}
.num{position:absolute;top:84px;width:100%;text-align:center;color:var(--ink)}.num b{font-size:62px;line-height:1.1;font-weight:900;display:block}.num span{font-size:15.5px;font-weight:700;color:var(--sub)}
.tr{position:absolute;top:206px;left:70px;width:250px;height:250px}.ring{position:absolute;inset:0}.tr>div{position:absolute;left:15px;top:16px}
.sheet{position:absolute;top:474px;bottom:0;inset-inline:0;background:#FBF8EF;border-radius:32px 32px 0 0;padding:0 16px}
.chips{display:flex;gap:9px;margin-top:-28px}.chips div{flex:1;background:#fff;border-radius:20px;padding:9px 6px 8px;text-align:center;box-shadow:0 5px 16px rgba(30,60,40,.13);color:#1F7A4B}.chips b{display:block;font-size:18px;color:#163A28;line-height:1.3}.chips span{font-size:12px;color:#55705F}
.task{margin-top:12px;background:#fff;border-radius:22px;display:flex;align-items:center;gap:13px;overflow:hidden;box-shadow:0 4px 14px rgba(30,60,40,.09);padding-inline-end:12px;color:#1F7A4B}.task .art{height:92px}.task>div:nth-child(2){flex:1}.task small{font-weight:800;font-size:12.5px}.task b{display:block;font-size:16.5px;color:#163A28}.task span{font-size:13px;color:#55705F}
.wk h4{font-size:15px;color:#163A28;margin:8px 4px -4px}.wk .g{display:flex;justify-content:space-between;padding:0 2px}.wk .g>div{text-align:center;font-size:12.5px;color:#55705F}.wk .g svg{display:block}.wk .td span{background:#1F7A4B;color:#fff;border-radius:99px;padding:1px 9px;font-weight:800}
.nav{position:absolute;bottom:0;inset-inline:0;height:74px;background:rgba(255,255,255,.96);display:flex;justify-content:space-around;align-items:center;font-size:12px;font-weight:700;color:#6B7F73;border-radius:26px 26px 0 0;box-shadow:0 -4px 18px rgba(30,60,40,.08)}.nav span{display:flex;flex-direction:column;align-items:center;gap:2px}.nav .on{color:#1F7A4B}.nav em{width:64px;height:64px;border-radius:50%;background:linear-gradient(150deg,#35A468,#145C3A);color:#fff;display:flex;align-items:center;justify-content:center;margin-top:-22px;box-shadow:0 8px 18px rgba(20,92,58,.4);border:4px solid #fff}</style><body>'''
html+=phone('day',('wave',2),.54,'۳٬۲۴۰','۲٬۷۶۰ قدم تا سیراب شدن نهال',[('route','۲٫۴ کیلومتر','امروز'),('leaf','۴۱۳ گرم','CO₂ کمتر'),('fire','۵ روز','پیاپی')],('یک ایستگاه زودتر پیاده شو','حدود ۶۰۰ قدم، ۷ دقیقه'),[.6,1,.45,0,0,0,0],2,'صبح بخیر')
html+=phone('eve',('cheer',4),1,'۷٬۱۲۰','به هدفت رسیدی؛ نهالت میوه داد',[('route','۵٫۳ کیلومتر','امروز'),('leaf','۹۰۸ گرم','CO₂ کمتر'),('fire','۱۲ روز','پیاپی')],('با سارا تا پارک قدم بزن','نگهبانش هستی؛ دو روز راه نرفته'),[.6,1,.7,1,.95,1,0],5,'عصر بخیر')
html+='''<script src="file:///home/claude/breath-app/www/mascot.js"></script><script>for(const k of ['day','eve']){const e=document.getElementById('n'+k);e.innerHTML=Nafi(e.dataset.m,220,+e.dataset.l)}</script></body></html>'''
open('/tmp/pro/a.html','w').write(html)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':860,'height':896},device_scale_factor=2); pg.goto('file:///tmp/pro/a.html'); pg.wait_for_timeout(700); pg.screenshot(path='/tmp/pro/breath-home-new.png'); b.close()
