// إشعارات سطح المكتب عند قرب/انتهاء وقت الطفل. node tests/notify.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const shown=[];let perm="default";
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{};
 w.Notification=function(t,o){shown.push([t,o&&o.body,o&&o.tag])};w.Notification.permission=perm;
 w.Notification.requestPermission=cb=>{w.Notification.permission=perm="granted";cb&&cb("granted");return Promise.resolve("granted")}}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
E("S.visits.length=0;S.children.length=0;S.guardians.length=0;S.settings.alertMin=10;S.children.push({id:'c1',name:'يوسف',guardianId:'g1',age:5},{id:'c2',name:'ليلى',guardianId:'g1',age:5},{id:'c3',name:'عمر',guardianId:'g1',age:5},{id:'c4',name:'نور',guardianId:'g1',age:5});S.guardians.push({id:'g1',name:'ولي',phones:['0100']})");
const mk=(id,c,min,agoMin,extra)=>E("S.visits.push(Object.assign({id:'"+id+"',rno:1,childId:'"+c+"',guardianId:'g1',status:'in',planType:'fixed',minutes:"+min+",price:50,checkIn:Date.now()-"+agoMin+"*60000,planName:{ar:'x',en:'x'}},"+(extra||"{}")+"))");
mk("v1","c1",60,55);      // باقي 5 دقائق => soon
mk("v2","c2",30,40);      // انتهى => over
mk("v3","c3",60,55,"{pausedAt:Date.now()}"); // موقوف مؤقتًا => لا إشعار
mk("v4","c4",60,10);      // باقي 50 => ok
// 1) الإشعار معطّل افتراضيًا
E("nfCheck()");ok(shown.length===0,"off by default: nothing shown");
ok(/nfbtn/.test(E("nfBtn()")),"enable button present");
// 2) التفعيل يطلب الإذن ويرسل إشعار تجريبي
E("nfToggle()");await_(0);
function await_(){}
ok(E("nfOn()")===true,"enabled after permission granted");
ok(shown.some(x=>/الإشعارات تعمل/.test(x[0])),"test notification shown");
shown.length=0;
// 3) soon + over فقط، مرة واحدة لكل زيارة
E("nfCheck()");
ok(shown.length===2,"two notifications (soon + over): "+JSON.stringify(shown.map(x=>x[0])));
ok(shown.some(x=>/يوسف/.test(x[0])&&/5/.test(x[1])),"soon notification has child name and minutes");
ok(shown.some(x=>/ليلى/.test(x[0])&&/انتهى/.test(x[1])),"over notification has child name");
ok(!shown.some(x=>/عمر|نور/.test(x[0])),"paused / ok visits are silent");
E("nfCheck();nfCheck()");ok(shown.length===2,"no duplicates on later checks");
// 4) soon يتحول لانتهى => إشعار ثان لنفس الطفل
E("S.visits.find(v=>v.id==='v1').checkIn=Date.now()-61*60000");E("nfCheck()");
ok(shown.length===3&&/يوسف/.test(shown[2][0]),"soon then over gives a second notification");
// 5) إيقاف
E("nfToggle()");ok(E("nfOn()")===false,"turning off");shown.length=0;E("nfCheck()");ok(shown.length===0,"silent when off");
// 6) وقت مفتوح لا يُنبَّه
E("nfToggle()");shown.length=0;mk("v5","c4",0,500,"{planType:'open'}");E("nfCheck()");ok(!shown.some(x=>/نور/.test(x[0])),"open-time visit never notifies");
process.exit(bad?1:0);
