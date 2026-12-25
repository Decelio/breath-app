# Cuts the sapling of www/sapling.js into parts (head, body, cape, arms, leg) and writes www/sapling-parts.js for the walking sapling on Home (www/nafi-live.js).
# The stride (docs/walk.json) = three waves per joint, fitted to 08_01 "walk" of the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, free for all uses).
# Outlines are in the coordinates of the picture at twice its size. Run: python3 docs/make-parts.py ; a look at the parts: /tmp/rig/sheet.png
import cv2, numpy as np
from PIL import Image
import re,base64,io,os,json
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); os.makedirs('/tmp/rig',exist_ok=True)
im=np.array(Image.open(io.BytesIO(base64.b64decode(re.search(r'data:image/\w+;base64,([A-Za-z0-9+/=]+)',open(R+'/www/sapling.js').read())[1]))).convert('RGBA')); rgb=im[...,:3].copy(); al=im[...,3].astype(np.float32)/255; H,W=al.shape
def poly(pts,soft=.8):
    m=np.zeros((H*4,W*4),np.uint8); cv2.fillPoly(m,[np.round(np.array(pts)*2).astype(np.int32)],255,cv2.LINE_AA); m=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA).astype(np.float32)/255; return cv2.GaussianBlur(m,(0,0),soft) if soft else m
def curve(p,n=12):   # closed Catmull-Rom
    p=np.array(p,float); o=[]
    for i in range(len(p)):
        a,b,c,d=p[i-1],p[i],p[(i+1)%len(p)],p[(i+2)%len(p)]
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return o
LEG=curve([(812,1078),(838,1040),(900,1020),(970,1020),(1022,1048),(1066,1100),(1108,1192),(1135,1170),(1185,1160),(1235,1180),(1252,1235),(1215,1310),(1150,1355),(1060,1360),(1012,1342),(975,1255),(915,1185),(845,1125)])
ARM=curve([(850,850),(885,848),(902,868),(902,905),(880,945),(832,1000),(778,1060),(725,1104),(682,1103),(652,1072),(649,1030),(676,985),(740,922),(800,874)])
FIST=curve([(1084,946),(1108,945),(1096,915),(1105,888),(1150,880),(1195,905),(1220,955),(1212,1010),(1180,1045),(1130,1048),(1082,1030),(1074,990)])
STRAP=curve([(884,842),(930,842),(955,880),(952,945),(925,1000),(870,1045),(800,1068),(770,1066),(780,1048),(850,1020),(890,985),(912,935),(912,885),(895,856)])
FARLEG=[(684,1300),(690,1340),(830,1340),(925,1190),(870,1130),(815,1090),(770,1150)]
COLLAR=curve([(735,835),(790,800),(860,768),(940,766),(1020,785),(1072,820),(1082,860),(1060,888),(1020,888),(950,862),(880,850),(800,858),(740,870)])
HEADCUT=curve([(735,832),(790,800),(860,768),(940,766),(1020,785),(1056,808),(1100,790),(1200,600),(1200,0),(100,0),(100,830),(480,830)],8)
m={k:poly(v) for k,v in dict(leg=LEG,arm=ARM,fist=FIST,strap=STRAP,fl=FARLEG,collar=COLLAR,head=HEADCUT).items()}
def inp(src,mask,r=6): return cv2.inpaint(src,(mask>.02).astype(np.uint8),r,cv2.INPAINT_TELEA)
def save(n,c,a):
    a=np.clip(a,0,1); ys,xs=np.where(a>.01); x0,x1,y0,y1=max(0,xs.min()-2),min(c.shape[1],xs.max()+3),max(0,ys.min()-2),min(c.shape[0],ys.max()+3); o=np.dstack([c,(a*255).astype(np.uint8)])[y0:y1,x0:x1]; Image.fromarray(o).save(f'/tmp/rig/{n}.png'); B[n]=(int(x0),int(y0),int(x1-x0),int(y1-y0)); return o
B={}
# leg, arm, fist, strap: just cut out
save('leg',rgb,al*m['leg']); save('arm',rgb,al*m['arm']); save('strap',rgb,al*m['strap'])
# head: the ball goes on under the collar
ball=np.zeros((H,W),np.uint8); cv2.ellipse(ball,(433,308),(141,112),0,0,360,255,-1,cv2.LINE_AA); ball=ball.astype(np.float32)/255
hm=m['head']*al; known=(hm>.95); hid=(ball>0.02)&~known&(np.arange(H)[:,None]>360); src=rgb.copy(); bad=(~known).astype(np.uint8); bad[:330]=0
hc=cv2.inpaint(src,((hid|(cv2.dilate(hid.astype(np.uint8),np.ones((5,5)))>0))&(np.arange(H)[:,None]>330)).astype(np.uint8),7,cv2.INPAINT_TELEA) if False else src
# colour under the collar: carry on the rows above, a little darker
fill=src.copy().astype(np.float32); 
for x in range(280,580):
    col=np.where(known[:,x]&(np.arange(H)>250))[0]
    if len(col): y=col.max()-3; fill[y:,x]=fill[max(0,y-6):y,x].mean(0)
fill=cv2.GaussianBlur(fill,(0,0),4); k=cv2.GaussianBlur(((np.arange(H)[:,None]>330)&~known).astype(np.float32),(0,0),1.2)[...,None]; hc=(src*(1-k)+fill*k).astype(np.uint8)
hm=hm*(1-((np.arange(H)[:,None]>411)&(np.arange(W)[None]<330)));ha=np.maximum(hm,ball*(np.arange(H)[:,None]>380)*(np.arange(W)[None]>300)); save('head',hc,ha)
# body: without arm, leg, fist, far leg, head; holes painted
hole=np.maximum.reduce([m['arm'],m['leg']]); BODY=curve([(735,832),(860,768),(940,766),(1020,785),(1076,825),(1080,860),(1072,900),(1086,960),(1082,1030),(1066,1090),(1010,1128),(930,1142),(850,1125),(800,1140),(735,1172),(680,1176),(635,1150),(628,1100),(622,1070),(608,1030),(625,960),(660,910),(700,880),(735,868)])
bm=poly(BODY); c=rgb.copy(); hd=cv2.dilate((hole>.02).astype(np.uint8),np.ones((3,3)))
# seed the hip with the green of the vest so that the hole is filled from the right colour
vest=rgb[490:512,475:500].reshape(-1,3).mean(0); bot=(poly(curve([(815,1080),(900,1020),(1000,1010),(1070,1060),(1062,1095),(1010,1130),(930,1145),(850,1128)]))>.4); c2=inp(c,hd.astype(np.float32),5).astype(np.float32); g=np.linspace(1.0,.62,H)[:,None]; yy=np.clip((np.arange(H)-505)/65,0,1)[:,None]
sh=vest*(1-.42*yy[...,None])*np.ones((H,W,1)); bk=cv2.GaussianBlur((bot&(m['leg']>.3)).astype(np.float32),(0,0),2)[...,None]; c2=c2*(1-bk)+sh*bk
ck=(m['fl']>.4)&(np.arange(H)[:,None]>540)&~bot; ba=bm*np.maximum(al,(bot|(hole>.4)).astype(np.float32)); ba=ba*(1-(ck&(bm<.99)).astype(np.float32)); save('body',c2.astype(np.uint8),ba)
# cape: everything on the left that is not body; continues under the collar
CAPE=curve([(40,930),(60,960),(190,850),(380,835),(560,888),(660,870),(740,828),(840,800),(900,850),(860,900),(760,960),(690,1080),(640,1090),(560,1150),(490,1175),(360,1140),(200,1120),(90,1040)]); cp=poly(curve([(20,900),(150,840),(380,825),(560,880),(650,868),(740,826),(860,790),(900,850),(840,930),(730,1000),(690,1090),(560,1180),(480,1185),(200,1150),(60,1060)])); pack=poly(curve([(735,868),(700,880),(660,910),(625,960),(608,1030),(622,1070),(628,1100),(660,1180),(900,1180),(900,860)])); cc=rgb.copy(); hidp=((pack>.05)&(cp>.2)).astype(np.uint8); g1=rgb[438:452,300:318].reshape(-1,3).mean(0); kk=cv2.GaussianBlur(cv2.dilate(hidp,np.ones((5,5))).astype(np.float32),(0,0),2)[...,None]; cc=(cc*(1-kk)+g1*kk).astype(np.uint8); save('cape',cc,cp*np.maximum(al,hidp.astype(np.float32)))
# far fist with a piece of arm behind the body
f=m['fist']*al; fc=rgb.copy().astype(np.float32); st=poly(curve([(950,850),(1010,850),(1060,935),(1100,950),(1100,1035),(1040,1030),(980,960)])); tan=rgb[480:495,380:400].reshape(-1,3).mean(0)*.92; k=((st>0)&(f<.5)).astype(np.float32); k=cv2.GaussianBlur(k,(0,0),1.5)[...,None]; fc=fc*(1-k)+tan*k; save('fist',fc.astype(np.uint8),np.maximum(f,st))
import json,base64,io
A={}; P=[('head',1),('cape',1),('body',1),('leg',1),('arm',1),('fist',1),('strap',1)]
x=y=rh=0; W2=1024; boxes={}
for n,_ in P:
    i=Image.open(f'/tmp/rig/{n}.png'); 
    if x+i.width+4>W2: x=0; y+=rh+4; rh=0
    boxes[n]=(x,y,i); x+=i.width+4; rh=max(rh,i.height)
AT=Image.new('RGBA',(W2,y+rh)); [AT.paste(i,(a,b)) for a,b,i in boxes.values()]
bf=io.BytesIO(); AT.save(bf,'WEBP',quality=84,alpha_quality=90,method=6); print('atlas',AT.size,len(bf.getvalue()))
o={'w':AT.width,'h':AT.height,'at':{n:[boxes[n][0],boxes[n][1],*B[n]] for n in boxes},'walk':json.load(open(R+'/docs/walk.json')),'img':'data:image/webp;base64,'+base64.b64encode(bf.getvalue()).decode()}
open(R+'/www/sapling-parts.js','w').write('// Made by docs/make-parts.py: the sapling of the logo cut into parts, and one stride of a recorded human walk (CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, 08_01; free for all uses), as three waves for each joint.\n// at: name = [x, y in the atlas, x, y in the picture, width, height]\nwindow.SAPLING_PARTS = '+json.dumps(o)+';\n')
N=['cape','fist','head','body','strap','arm','leg']; I=[Image.open(f'/tmp/rig/{n}.png') for n in N]; h=max(i.height for i in I); S=Image.new('RGB',(sum(i.width+10 for i in I),h),'#e9b'); x=0
for i in I: S.paste(i,(x,0),i); x+=i.width+10
S.save('/tmp/rig/sheet.png'); print(S.size)
