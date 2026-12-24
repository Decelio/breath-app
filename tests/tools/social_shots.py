import sys,io,json
sys.path.insert(0,'/tmp/pwpatch')
from PIL import Image
from playwright.sync_api import sync_playwright
src=open('/home/claude/breath-app/tests/e2e_groups.py',encoding='utf8').read().split('with sync_playwright')[0].replace("pathlib.Path(__file__)","pathlib.Path('/home/claude/breath-app/tests/e2e_groups.py')")
lang=sys.argv[1]; th=sys.argv[2] if len(sys.argv)>2 else 'nature'; sys.argv=['x']; __file__='/home/claude/breath-app/tests/x.py'; exec(src)
FILL="""()=>{const S=BreathTest.S,n=(h)=>new Date(Date.now()-h*36e5).toISOString();const fa=BreathTest.D.lang==='fa';const R=(a)=>{let la=45.06,lo=7.68,h=a;const P=[];for(let k=0;k<60;k++){h+=Math.sin(k/6+a)*.35;la+=Math.cos(h)*3e-4;lo+=Math.sin(h)*4e-4;P.push([la,lo])}return [P]};
S.friends=[['u1',fa?'سارا احمدی':'Sara Rossi'],['u2',fa?'مینا':'Mina'],['u3','Luca Bianchi'],['u4',fa?'علی رضایی':'Ali R.'],['u5','Anna']].map(([user_id,name])=>({user_id,name,handle:'x'+user_id}));
const post=(id,a,nm,h,kind,km,body,x)=>Object.assign({id,author:a,name:nm,created_at:n(h),kind,km,seconds:km*720,route:R(+id.slice(1)),body,visibility:'friends',cheers:12,comments:3,cheered:false,can_react:true,can_reshare:true,liker:fa?'مینا':'Mina',last_comment:{name:'Luca',body:fa?'چه مسیر قشنگی!':'What a lovely way!'}},x||{});
S.feedList=[post('p1','u1',S.friends[0].name,2,'walk',4.2,fa?'دو ایستگاه زودتر پیاده شدم و از کنار رود آمدم.':'Got off two stops early and came along the river.'),post('p2','u3','Luca Bianchi',20,'bike',11.8,'Superga!',{cheered:true}),post('p3','u2',S.friends[1].name,70,'walk',2.1,'')];
S.groups=[{id:'g1',name:fa?'پیاده‌روهای پلی‌تکنیک':'Polito Walkers',about:fa?'یکشنبه‌ها کنار پو راه می‌رویم.':'Sundays along the Po',visibility:'public',role:'owner',members:14},{id:'g2',name:'Bici Torino',visibility:'invite',role:'member',members:6}];S.gInvites=[];
S.gchats=[{id:'g1',name:S.groups[0].name,last_name:'Luca',last_kind:'text',last_body:fa?'فردا ساعت ده؟':'Tomorrow at ten?',last_at:n(1),unread:3,members:14},{id:'g2',name:'Bici Torino',last_name:'Anna',last_kind:'photo',last_body:'',last_at:n(30),unread:0,members:6}];
S.dmchats=[{other:'u1',name:S.friends[0].name,last_at:n(3),last_kind:'text',last_body:fa?'مرسی از پیامت':'Thank you!',unread:1}];
S.gMembers=[{user_id:'me',name:'Hadi',handle:'hadi',role:'owner'},{user_id:'u1',name:S.friends[0].name,handle:'sara',role:'admin'},{user_id:'u3',name:'Luca Bianchi',handle:'luca',role:'member'}];S.gLink={g1:'ABCD2345'};
S.chs=[{id:'c1',type:'together',title:fa?'یکشنبه کنار رود پو':'Sunday along the Po',kind:'walk',meet_at:n(-50),ends_at:n(-60),meet_place:'Parco del Valentino',creator_name:S.friends[0].name,group_name:S.groups[0].name,joined:5,my_status:'invited'},{id:'c2',type:'distance',title:fa?'صد کیلومتر بدون ماشین':'100 km without a car',goal_km:100,total_km:62.4,my_km:14.2,ends_at:n(-90),creator_name:'Hadi',joined:4,my_status:'joined',mine:true}];
S.duels=[{id:'d1',title:'Derby',kind:'walk',days:7,status:'on',starts_at:n(24),ends_at:n(-120),a:{id:'g1',name:S.groups[0].name,n:14,km:60,per:4.3,mine:true},b:{id:'g3',name:'Unito Riders',n:9,km:31,per:3.4}}];}"""
V=["S.togTab='feed'","S.togTab='chats'","S.togTab='groups'","S.group='g1';S.gTab='members'","S.group=null;S.togTab='challenges'","S.togTab='feed';S.person='u1';S.personName=S.friends[0].name;S.page={user_id:'u1',name:S.friends[0].name,handle:'sara.r',bio:'Torino 🌿',public:true,rel:'friend',friends:42,posts:3,photos:['a','b'],km:51,co2:7};S.prof={user_id:'u1',friend:true};S.profPosts=S.feedList.concat(S.feedList);S.profActs=[]"]
with sync_playwright() as p:
    errs=[]; b,pg=new_page(p,errs,Server()); onboard(pg,lang); im=[]
    pg.evaluate("(t)=>{BreathTest.D.settings.theme=t;BreathTest.S.screen='together'}",th)
    for v in V:
        pg.evaluate(FILL); pg.evaluate("(x)=>{const S=BreathTest.S;eval(x);BreathTest.render()}",v); pg.wait_for_timeout(500); pg.evaluate(FILL); pg.evaluate("(x)=>{const S=BreathTest.S;eval(x);BreathTest.render()}",v); pg.wait_for_timeout(150); im.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB'))
    o=Image.new('RGB',(370*3,750*2),'#888')
    for i,x in enumerate(im): o.paste(x,(370*(i%3),750*(i//3)))
    o.save(f'/tmp/ig-{lang}-{th}.png'); print(errs); b.close()
