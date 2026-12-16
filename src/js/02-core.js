"use strict";
/* ============ data layer (local for Phase 1; swapped for a server DB later) ============ */
const ROLES={cashier:"roleCashier",supervisor:"roleSupervisor",ops:"roleOps",admin:"roleAdmin"};
const PERMS={
 cashier:["entry","checkout","late","guardians","history","pos","shift","invoices","partyPay","report","reportShift"],
 supervisor:["entry","checkout","late","guardians","history","pos","shift","invoices","approve","discount","parties","partyPay","attendance","report","maintain","inventory","reportShift","reports"],
 ops:["entry","checkout","late","guardians","history","pos","shift","invoices","approve","discount","parties","partyPay","attendance","hr","settings","users","audit","report","maintain","inventory","reportShift","reports","branches"],
 admin:["entry","checkout","late","guardians","history","pos","shift","invoices","approve","discount","parties","partyPay","attendance","hr","settings","users","audit","reset","report","maintain","inventory","reportShift","reports","branches"]
};
Object.keys(PERMS).forEach(r=>PERMS[r].push("expense"));
function mkVisit(s,cid,plan,ts,grp,rno,cashier,note){
 const c=s.children.find(x=>x.id===cid);
 return {id:uid(),no:++s.seq.visit,rno:rno,group:grp,childId:cid,guardianId:c.guardianId,planId:plan.id,planType:plan.type,planName:plan.name,
  minutes:plan.minutes||0,price:plan.price||0,rate:plan.rate||0,checkIn:ts,checkOut:null,status:"in",prepaid:false,invoiceId:null,cashier:cashier,note:note||"",lateMin:0,suggestedFee:0,lateFee:0,lateNote:"",total:0};
}
/* قيم الإعدادات الافتراضية لكل قسم: هنا (قبل seed) لأن seed تُنفَّذ أثناء تحميل الملف */
function partySettingsDefaults(){return {hallName:"قاعة الحفلات",partyBuffer:30,depositPct:30,partyTerms:"1) يتم تأكيد الحجز بسداد العربون.\n2) يُسدَّد المبلغ المتبقي قبل نهاية الحفلة أو حسب الاتفاق.\n3) أي زيادة في عدد الأطفال تُحاسَب بسعر الطفل حسب الباقة.\n4) يلتزم العميل بمواعيد الحجز المحددة."}}
function hrSettingsDefaults(){return {hrGrace:15,advMaxPct:25,shifts:[{id:"m",name:{ar:"صباحي",en:"Morning"},start:"11:00",end:"22:00"},{id:"e",name:{ar:"مسائي",en:"Evening"},start:"15:00",end:"22:00"}]}}
function p6SettingsDefaults(){return {pickupCheck:true}}
function defaultProducts(){return [
 {id:"pr1",name:{ar:"مياه",en:"Water"},cat:"cafe",price:8,active:true,track:true,stock:40,min:10},
 {id:"pr2",name:{ar:"عصير",en:"Juice"},cat:"cafe",price:20,active:true,track:true,stock:25,min:8},
 {id:"pr3",name:{ar:"بطاطس",en:"Fries"},cat:"cafe",price:25,active:true,track:true,stock:30,min:10},
 {id:"pr4",name:{ar:"ساندوتش",en:"Sandwich"},cat:"cafe",price:30,active:true,track:true,stock:20,min:6},
 {id:"pr5",name:{ar:"شيبسي",en:"Chips"},cat:"cafe",price:10,active:true,track:true,stock:8,min:10},
 {id:"pr6",name:{ar:"آيس كريم",en:"Ice cream"},cat:"cafe",price:15,active:true,track:true,stock:15,min:5},
 {id:"pr7",name:{ar:"لعبة إضافية",en:"Extra game"},cat:"game",price:15,active:true},
 {id:"pr8",name:{ar:"ورشة تلوين",en:"Coloring workshop"},cat:"game",price:25,active:true}]}
function defaultPackages(){return [
 {id:"pk10",name:{ar:"باقة 10 ساعات",en:"10 hours"},hours:10,price:500,validDays:30,active:true},
 {id:"pk20",name:{ar:"باقة 20 ساعة",en:"20 hours"},hours:20,price:900,validDays:30,active:true},
 {id:"pk30",name:{ar:"باقة 30 ساعة",en:"30 hours"},hours:30,price:1200,validDays:30,active:true}]}
function defaultPartyPkgs(){return [
 {id:"pp1",name:{ar:"باقة أساسية",en:"Basic party"},perChild:150,includes:["عصير وساندوتش للأطفال","منظّم حفلة وأنشطة","تزيين القاعة"],active:true},
 {id:"pp2",name:{ar:"باقة مميزة",en:"Premium party"},perChild:220,includes:["بوفيه ضيافة","منظّم حفلة وألعاب","تزيين القاعة","ديكور بثيم الحفلة"],active:true}]}
function addDays(k,n){const p=k.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1,p[2]+n)).toISOString().slice(0,10)}
function monthAdd(ym,n){const p=ym.split("-").map(Number);return new Date(Date.UTC(p[0],p[1]-1+n,1)).toISOString().slice(0,7)}
function qcDefaults(){return [{id:"q1",name:"نظافة منطقة اللعب",active:true},{id:"q2",name:"نظافة دورات المياه",active:true},{id:"q3",name:"فحص سلامة الألعاب",active:true},{id:"q4",name:"تعقيم الألعاب",active:true},{id:"q5",name:"ترتيب الكافيتريا",active:true},{id:"q6",name:"مخارج الطوارئ ومعدات الإطفاء",active:true}]}
function migrate(s){
 s.expenses=s.expenses||[];
 s.partyPkgs=s.partyPkgs||defaultPartyPkgs();s.bookings=s.bookings||[];s.seq.booking=s.seq.booking||0;
 s.employees=s.employees||[];s.roster=s.roster||{};s.attendance=s.attendance||{};s.leaves=s.leaves||[];s.penalties=s.penalties||[];s.advances=s.advances||[];s.bonuses=s.bonuses||[];s.faults=s.faults||[];s.users.forEach(u=>{if(u.branch===undefined)u.branch=(u.role==="ops"||u.role==="admin")?"all":"b1"});s.qcItems=s.qcItems||qcDefaults();s.qcLogs=s.qcLogs||{};s.stockLog=s.stockLog||[];s.seq=s.seq||{};s.seq.fault=s.seq.fault||0;s.payrolls=s.payrolls||{};s.taskDefs=s.taskDefs||[];s.taskLogs=s.taskLogs||{};s.evals=s.evals||{};s.seq.emp=s.seq.emp||0;
 const dflt=partySettingsDefaults();Object.keys(dflt).forEach(k=>{if(s.settings&&s.settings[k]===undefined)s.settings[k]=dflt[k]});
 const p6d=p6SettingsDefaults();Object.keys(p6d).forEach(k=>{if(s.settings&&s.settings[k]===undefined)s.settings[k]=p6d[k]});
 const hdf=hrSettingsDefaults();Object.keys(hdf).forEach(k=>{if(s.settings&&s.settings[k]===undefined)s.settings[k]=hdf[k]});
 if(s.settings&&s.settings.venue==="Little Steps"){s.settings.venue="SYSTEM KIDS AREA";if(/جرين/.test(s.settings.branch||""))s.settings.branch=""}
 s.seq=s.seq||{};["visit","receipt","invoice","shift"].forEach(k=>{s.seq[k]=s.seq[k]||0});
 s.products=s.products||defaultProducts();s.invoices=s.invoices||[];s.refunds=s.refunds||[];s.shifts=s.shifts||[];
 s.packages=s.packages||defaultPackages();s.subs=s.subs||[];s.balances=s.balances||{};s.walletTx=s.walletTx||[];s.loyaltyTx=s.loyaltyTx||[];s.coupons=s.coupons||[];s.couponUses=s.couponUses||[];legIds(s.audit=s.audit||[],a=>a.user+"|"+a.action+"|"+a.details,"ts");legIds(s.couponUses,a=>a.code+"|"+a.gid+"|"+a.inv,"at");
 s.visits.forEach(v=>{if(v.prepaid===undefined){v.prepaid=false;v.invoiceId=null}if(!v.payMode)v.payMode="std"});
}
function legIds(arr,key,tf){const seen=new Set(arr.filter(x=>x&&x.id).map(x=>x.id));arr.forEach(x=>{if(!x||typeof x!=="object"||x.id)return;let b="leg_"+x[tf]+"_"+hsh(key(x)).replace(/[|]/g,""),id=b,n=0;while(seen.has(id))id=b+"_"+(++n);seen.add(id);x.id=id})}
function seed(){
 const now=Date.now(),m=60000;
 const s={seq:{visit:0,receipt:0,invoice:0,shift:0,booking:0,emp:0,fault:0},
  settings:Object.assign(partySettingsDefaults(),hrSettingsDefaults(),p6SettingsDefaults(),{venue:"SYSTEM KIDS AREA",branch:"",graceMin:5,alertMin:10,lateFeePer15:10,
   plans:[{id:"p30",name:{ar:"نصف ساعة",en:"30 minutes"},type:"fixed",minutes:30,price:40},
          {id:"p60",name:{ar:"ساعة",en:"1 hour"},type:"fixed",minutes:60,price:70},
          {id:"open",name:{ar:"وقت مفتوح",en:"Open time"},type:"open",rate:35}]}),
  users:(typeof window!=="undefined"&&Array.isArray(window.KA_TEST_USERS)?JSON.parse(JSON.stringify(window.KA_TEST_USERS)):[]),
  guardians:[{id:"g1",name:"أحمد محمود",phone:"01012345678",notes:""},{id:"g2",name:"سارة علي",phone:"01223456789",notes:""},{id:"g3",name:"محمد حسن",phone:"01112223334",notes:""}],
  children:[{id:"c1",guardianId:"g1",name:"يوسف",age:6,notes:""},{id:"c2",guardianId:"g1",name:"مريم",age:4,notes:"حساسية من المكسرات"},
            {id:"c3",guardianId:"g2",name:"ليلى",age:5,notes:""},{id:"c4",guardianId:"g3",name:"آدم",age:7,notes:""}],
  visits:[],audit:[],products:defaultProducts(),invoices:[],refunds:[],shifts:[],packages:defaultPackages(),subs:[],balances:{},walletTx:[],coupons:[],couponUses:[],bookings:[],partyPkgs:[],employees:[],roster:{},attendance:{},leaves:[],penalties:[],advances:[],bonuses:[],qcItems:qcDefaults(),qcLogs:{},faults:[],stockLog:[],payrolls:{},taskDefs:[],taskLogs:{},evals:{}};
 const P=id=>s.settings.plans.find(p=>p.id===id);
 const add=(cid,pid,ago,g)=>{const v=mkVisit(s,cid,P(pid),now-ago*m,g,++s.seq.receipt,"u1");s.visits.push(v);return v};
 add("c1","p60",50,"s1");add("c2","p60",50,"s1");add("c3","p30",22,"s2");add("c4","p60",75,"s3");
 const o=add("c3","open",160,"s4");o.status="out";o.checkOut=now-70*m;o.price=o.rate*3;o.total=o.rate*3;o.outBy="u1";
 s.shifts.push({id:"sh0",no:++s.seq.shift,userId:"u1",openedAt:now-240*m,closedAt:now-65*m,closedBy:"u1",openingCash:200,expected:1405,counted:1405,diff:0,status:"closed",note:""});
 s.invoices.push({id:"i0",no:++s.seq.invoice,cashier:"u1",createdAt:now-70*m,shift:"sh0",lines:[{type:"visit",name:"وقت مفتوح – ليلى",qty:1,price:105,total:105,ret:0}],sub:105,disc:{type:"pct",value:0,amount:0,reason:"",by:null},total:105,payments:[{m:"cash",a:105,shift:"sh0",at:now-70*m}],creditAmt:0,gid:"g2",visitIds:[o.id],void:null});o.invoiceId="i0";
 s.subs.push({id:"sb1",gid:"g1",pkgId:"pk10",name:{ar:"باقة 10 ساعات",en:"10 hours"},total:600,remaining:360,purchasedAt:now-5*86400000,expiresAt:now+25*86400000,invoiceId:null,status:"active",usage:[]});
 s.coupons.push({id:"cp1",code:"WELCOME10",type:"pct",value:10,expires:null,maxUses:null,oncePerGuardian:true,active:true,used:0});
 s.partyPkgs=defaultPartyPkgs();
 const mkInv=(id,amt,name,ago)=>{const at=now-ago*m;s.invoices.push({id:id,no:++s.seq.invoice,cashier:"u1",createdAt:at,shift:"sh0",lines:[{type:"party",name:name,qty:1,price:amt,total:amt,ret:0}],sub:amt,disc:{type:"pct",value:0,amount:0,reason:"",by:null},total:amt,payments:[{m:"cash",a:amt,shift:"sh0",at:at}],creditAmt:0,gid:null,visitIds:[],void:null});return at};
 const a1=mkInv("i1",500,"عربون حفلة #1 – آدم",200),a2=mkInv("i2",600,"عربون حفلة #2 – ليلى",150);
 s.bookings.push({id:"bk1",no:++s.seq.booking,name:"محمد حسن",phone:"01112223334",gid:"g3",child:"آدم",age:8,date:dayKey(now+86400000),start:"17:00",end:"19:30",kids:15,pkg:"pp1",pkgName:s.partyPkgs[0].name,perChild:150,includes:s.partyPkgs[0].includes.slice(),extras:[{name:"ديكور إضافي",price:250}],cake:"ديكور سيارات",notes:"",discount:0,payments:[{inv:"i1",a:500,at:a1,by:"u1"}],status:"confirmed",check:{},createdAt:a1,createdBy:"u1"});
 s.bookings.push({id:"bk2",no:++s.seq.booking,name:"سارة علي",phone:"01223456789",gid:"g2",child:"ليلى",age:5,date:dayKey(now),start:"19:00",end:"21:00",kids:12,pkg:"pp1",pkgName:s.partyPkgs[0].name,perChild:150,includes:s.partyPkgs[0].includes.slice(),extras:[],cake:"ديكور فراشات",notes:"",discount:0,payments:[{inv:"i2",a:600,at:a2,by:"u1"}],status:"confirmed",check:{},createdAt:a2,createdBy:"u1"});
 s.employees=[{id:"e1",name:"أحمد سعيد",job:"كاشير",phone:"01000000001",hireDate:"2025-03-01",wage:200,shift:"m",active:true,notes:""},
  {id:"e2",name:"منى فؤاد",job:"مشرفة فرع",phone:"01000000002",hireDate:"2024-09-01",wage:260,shift:"m",active:true,notes:""},
  {id:"e3",name:"هدى علي",job:"عاملة نظافة",phone:"01000000003",hireDate:"2025-06-15",wage:170,shift:"e",active:true,notes:""},
  {id:"e4",name:"كريم حسن",job:"منظّم حفلات",phone:"01000000004",hireDate:"2025-01-10",wage:220,shift:"e",active:true,notes:""},
  {id:"e5",name:"سلمى مجدي",job:"موظفة ألعاب",phone:"01000000005",hireDate:"2025-08-01",wage:180,shift:"m",active:true,notes:""}];
 s.seq.emp=5;
 const td=dayKey(now),ym0=td.slice(0,7);
 for(let i=-8;i<=8;i++){const k=addDays(td,i);s.roster[k]={};s.employees.forEach(e=>{s.roster[k][e.id]=e.shift})}
 for(let i=-5;i<=-1;i++){const k=addDays(td,i);s.attendance[k]={};s.employees.forEach(e=>{
  if(e.id==="e5"&&i>=-2)return;
  const mo=e.shift==="m";s.attendance[k][e.id]={status:"present",in:mo?"11:0"+(Math.abs(i)%4):"15:0"+(Math.abs(i)%4),out:"22:00",by:"u2",at:now}});}
 s.attendance[addDays(td,-2)].e5={status:"absent",in:"",out:"",by:"u2",at:now};
 s.leaves.push({id:"lv1",emp:"e5",from:addDays(td,-1),to:td,type:"paid",reason:"ظرف عائلي",by:"u3",at:now});
 s.penalties.push({id:"pn1",emp:"e3",date:addDays(td,-2),amount:50,reason:"تأخير متكرر",by:"u3"});
 s.faults.push({id:"f1",no:1,item:"الزحليقة الكبيرة",desc:"سطح خشن عند النزول",stopped:true,status:"open",note:"",by:"u2",at:now-3600000*5},{id:"f2",no:2,item:"حمام الكور",desc:"كور ناقصة",stopped:false,status:"done",note:"تم التعويض",by:"u1",at:now-86400000*2,updatedBy:"u2",updatedAt:now-86400000});s.seq.fault=2;
 s.bonuses.push({id:"bn1",emp:"e2",date:addDays(td,-3),amount:100,reason:"أداء متميز",by:"u3"});
 s.advances.push({id:"ad1",emp:"e1",date:monthAdd(ym0,-1)+"-20",amount:300,reason:"سلفة",by:"u3",deductMonth:ym0});

 return s;
}
const SHARED=["guardians","children","subs","packages","coupons","couponUses","users","balances","walletTx","loyaltyTx"],DBKEY="ls_db2",BKKEY="ls_backups";
function splitState(s){const sh={},br={};Object.keys(s).forEach(k=>{(SHARED.indexOf(k)>=0?sh:br)[k]=s[k]});return {sh:sh,br:br}}
function blankBranchState(base,zeroStock){
 const s=JSON.parse(JSON.stringify(base));
 ["visits","audit","invoices","refunds","shifts","bookings","employees","attendance","leaves","penalties","advances","bonuses","faults","stockLog","taskDefs","expenses"].forEach(k=>{s[k]=(k==="attendance"?{}:[])});
 ["roster","payrolls","taskLogs","evals","qcLogs","attendance"].forEach(k=>{s[k]={}});
 s.seq={visit:0,receipt:0,invoice:0,shift:0,booking:0,emp:0,fault:0};
 if(zeroStock)s.products.forEach(p=>{if(p.track)p.stock=0});
 return s;
}
function demoBranch2(base){
 const s=blankBranchState(base,false),now=Date.now(),m=60000;
 const prices={pr1:10,pr2:22,pr3:28,pr4:35,pr5:12,pr6:18,pr7:20};
 s.products.forEach(p=>{if(prices[p.id]!==undefined)p.price=prices[p.id]});
 const pr=id=>s.products.find(p=>p.id===id);
 const line=(id,q)=>{const p=pr(id);if(p&&p.track)p.stock=Math.max(0,p.stock-q);return {type:p.cat,name:p.name.ar,qty:q,price:p.price,total:p.price*q,ret:0,pid:id,ded:q}};
 const mk=(id,no,l,meth,ago)=>{const at=now-ago*m,tot=l.reduce((a,x)=>a+x.total,0);return {id:id,no:no,cashier:"u5",createdAt:at,shift:"sh_b2",lines:l,sub:tot,disc:{type:"pct",value:0,amount:0,reason:"",by:null},total:tot,payments:[{m:meth,a:tot,shift:"sh_b2",at:at}],creditAmt:0,gid:null,visitIds:[],void:null}};
 const i1=mk("b2i1",1,[line("pr2",2),line("pr4",1)],"cash",200),i2=mk("b2i2",2,[line("pr3",2),line("pr5",1)],"card",150);
 s.invoices=[i1,i2];
 s.shifts=[{id:"sh_b2",no:1,userId:"u5",openedAt:now-260*m,closedAt:now-100*m,closedBy:"u5",openingCash:100,expected:100+i1.total,counted:100+i1.total,diff:0,status:"closed",note:""}];
 s.seq.invoice=2;s.seq.shift=1;
 return s;
}
function freshDB(){const sp=splitState(seed());return {v:2,branches:[{id:"b1",name:"السموحة"},{id:"b2",name:"جليمنابوليس"}],shared:sp.sh,byBranch:{b1:sp.br,b2:demoBranch2(sp.br)}}}
/* طبقة التخزين: IndexedDB للمفتاحين الكبيرين (ls_db2 و ls_backups) إن جهّزها preload.js، وإلا localStorage كما كان */
const KV=(()=>{
 const P=window.__KA_PRE,idb=!!(P&&P.ok&&window.__KA_DB),BIG={ls_db2:1,ls_backups:1},c=idb?Object.assign({},P.kv):{},pend={};let busy=false;
 const lsSet=(k,v)=>{try{if(v!==null)localStorage.setItem(k,v)}catch(e){}};
 function flush(){
  if(busy)return;const ks=Object.keys(pend);if(!ks.length)return;busy=true;
  const batch=ks.map(k=>[k,pend[k]]);ks.forEach(k=>{delete pend[k]});let tx;
  const fail=()=>{batch.forEach(b=>lsSet(b[0],b[1]));busy=false;flush()};
  try{tx=window.__KA_DB.transaction("kv","readwrite");batch.forEach(b=>{if(b[1]===null)tx.objectStore("kv").delete(b[0]);else tx.objectStore("kv").put(b[1],b[0])})}catch(e){fail();return}
  tx.oncomplete=()=>{batch.forEach(b=>{try{localStorage.removeItem(b[0])}catch(e){}});busy=false;flush()};
  tx.onerror=tx.onabort=fail;
 }
 return {idb:idb,
  get(k){if(idb&&BIG[k])return k in c?c[k]:null;try{return localStorage.getItem(k)}catch(e){return null}},
  set(k,v){if(idb&&BIG[k]){c[k]=v;pend[k]=v;flush();return}localStorage.setItem(k,v)},
  del(k){if(idb&&BIG[k]){delete c[k];pend[k]=null;flush();return}localStorage.removeItem(k)},
  size(){let n=0;Object.keys(c).forEach(k=>{n+=k.length+String(c[k]).length});return n},
  /* ينتهي حين تُكتب كل التغييرات المعلّقة في IndexedDB (أو بعد مهلة): نستخدمه قبل إعادة تحميل الصفحة */
  idle(maxMs){return new Promise(res=>{const t0=Date.now(),chk=()=>{if(!idb||(!busy&&!Object.keys(pend).length)||Date.now()-t0>(maxMs||5000))res();else setTimeout(chk,25)};chk()})}};
})();
function loadDB(){
 let raw=null;try{raw=KV.get(DBKEY)}catch(e){}
 if(raw){
  try{const d=JSON.parse(raw);if(d&&d.v===2&&d.branches&&d.shared&&d.byBranch)return d}catch(e){}
  window.__recovered="fresh";try{localStorage.setItem("ls_db2_corrupt",raw)}catch(e){}
  try{const bk=JSON.parse(KV.get(BKKEY)||"[]");for(let i=bk.length-1;i>=0;i--){try{const d=JSON.parse(bk[i].data);if(d&&d.v===2&&d.branches&&d.shared&&d.byBranch){window.__recovered="backup";return d}}catch(e){}}}catch(e){}
 }
 try{const old=localStorage.getItem("ls_db");if(old){const o=JSON.parse(old);migrate(o);const sp=splitState(o);return {v:2,branches:[{id:"b1",name:"السموحة"},{id:"b2",name:"جليمنابوليس"}],shared:sp.sh,byBranch:{b1:sp.br,b2:blankBranchState(sp.br,true)}}}}catch(e){}
 return freshDB();
}
let DB=loadDB();
let CUR=(()=>{let b="b1";try{b=sessionStorage.getItem("ls_branch")||"b1"}catch(e){}return DB.branches.some(x=>x.id===b)?b:DB.branches[0].id})();
function compose(id){const s=Object.assign({},DB.byBranch[id]);SHARED.forEach(k=>{s[k]=DB.shared[k]});return s}
let S=compose(CUR);migrate(S);
function syncOut(){const sp=splitState(S);SHARED.forEach(k=>{if(S[k]!==undefined)DB.shared[k]=S[k]});DB.byBranch[CUR]=sp.br}
syncOut();
function enterBranch(id){syncOut();CUR=id;S=compose(id);migrate(S);syncOut();try{sessionStorage.setItem("ls_branch",id)}catch(e){}}
function save(){
 syncOut();let txt;try{txt=JSON.stringify(DB)}catch(e){toast("تعذّر الحفظ في المتصفح");return}
 try{KV.set(DBKEY,txt);return}catch(e){}
 try{const a=JSON.parse(KV.get(BKKEY)||"[]");while(a.length){a.shift();try{KV.set(BKKEY,JSON.stringify(a))}catch(e){}try{KV.set(DBKEY,txt);return}catch(e){}}}catch(e){}
 toast("تعذّر الحفظ في المتصفح");
}
function log(action,details){S.audit.push({id:uid(),ts:Date.now(),user:me?me.name:"-",action:action,details:details||"",dev:devLabel()});if(S.audit.length>5000){let m=0;for(let i=1;i<S.audit.length;i++)if(S.audit[i].ts<S.audit[m].ts)m=i;S.audit.splice(m,1)}}
let me=(()=>{try{const id=sessionStorage.getItem("ls_user");return id?S.users.find(u=>u.id===id&&u.active)||null:null}catch(e){return null}})();
function bindBranch(){if(!me)return;let b=me.branch==="all"?CUR:me.branch;if(!DB.branches.some(x=>x.id===b))b=DB.branches[0].id;if(b!==CUR)enterBranch(b)}
bindBranch();
const can=p=>{if(!me)return false;const base=PERMS[me.role];if(!base)return false;
 if(me.role==="admin"||p==="reset")return base.includes(p);
 try{const up=(S.users.find(u=>u.id===me.id)||me).perms;if(up&&typeof up[p]==="boolean")return up[p]}catch(e){}
 try{const o=S.settings&&S.settings.perms&&S.settings.perms[me.role];if(o&&typeof o[p]==="boolean")return o[p]}catch(e){}
 return base.includes(p)};
const G=id=>S.guardians.find(g=>g.id===id)||{name:t("erasedName"),phone:""};
const C=id=>S.children.find(c=>c.id===id)||{name:t("erasedName")};
const pn=v=>v.planName[lang]||v.planName.ar;
function toast(m){const e=$("#toast");e.innerHTML="<span></span><button type=\"button\" class=\"xbtn\" aria-label=\"close\" onclick=\"this.parentNode.style.display='none'\">✕</button>";e.firstChild.textContent=m;e.style.display="flex";clearTimeout(toast._t);toast._t=setTimeout(()=>e.style.display="none",Math.max(1,toastSec())*1000)}
let _modalOpener=null;
function modal(h){const m=$("#modal");if(m.hidden){const ae=document.activeElement;_modalOpener=ae&&ae!==document.body&&!m.contains(ae)?ae:null}m.innerHTML='<div class="dlg" tabindex="-1">'+h+"</div>";m.hidden=false;
 try{const d=m.firstChild,f=d.querySelector("input:not([type=hidden]),select,textarea"),coarse=window.matchMedia&&window.matchMedia("(pointer:coarse)").matches;(f&&!coarse?f:d).focus()}catch(e){}}
function closeModal(){const m=$("#modal");m.hidden=true;m.innerHTML="";const o=_modalOpener;_modalOpener=null;try{if(o&&o.isConnected)o.focus()}catch(e){}}

/* ============ time & price calculation ============ */
/* إيقاف الوقت: وقت اللعب = (وقت الإيقاف أو الآن) − الدخول − مجموع فترات الإيقاف السابقة */
function elMs(v,now){return Math.max(0,(v.pausedAt||now)-v.checkIn-(v.pausedMs||0))}
function pauseEnd(v,ts){if(v.pausedAt){v.pausedMs=(v.pausedMs||0)+Math.max(0,ts-v.pausedAt);v.pausedAt=null}}
function visitPause(id){const v=S.visits.find(x=>x.id===id);if(!v||v.status!=="in"||v.pausedAt||!can("checkout"))return;
 v.pausedAt=Date.now();log("visit paused",C(v.childId).name+" #"+v.rno);save();render()}
function visitResume(id){const v=S.visits.find(x=>x.id===id);if(!v||v.status!=="in"||!v.pausedAt||!can("checkout"))return;
 pauseEnd(v,Date.now());log("visit resumed",C(v.childId).name+" #"+v.rno);save();render()}
function calc(v,now){
 const el=Math.floor(elMs(v,now)/60000);
 if(v.payMode==="pkg"){
  const units=Math.max(1,Math.ceil(Math.max(0,el-(S.settings.graceMin||0))/30)),mins=units*30,use=Math.min(mins,pkgAvail(v.guardianId)),extra=mins-use;
  return {el:el,late:0,sug:0,base:r2(extra/30*openRate()),units:units,pkg:{mins:mins,use:use,extra:extra}};
 }
 if(v.planType==="open"){const units=Math.max(1,Math.ceil(el/30));return {el:el,late:0,sug:0,base:units*v.rate,units:units}}
 const late=Math.max(0,el-v.minutes);
 const sug=late>S.settings.graceMin?Math.ceil(late/15)*S.settings.lateFeePer15:0;
 const alt=el<=v.minutes?S.settings.plans.filter(p=>p.type==="fixed"&&p.price<v.price&&p.minutes<v.minutes&&el<=p.minutes+S.settings.graceMin).sort((a,b)=>a.price-b.price)[0]:null;
 return {el:el,late:late,sug:sug,base:v.price,units:0,sugBase:alt?alt.price:v.price,sugName:alt?(alt.name[lang]||alt.name.ar):""};
}
function info(v,now){
 const el=Math.floor(elMs(v,now)/1000);
 if(v.planType==="open")return {state:"open",el:el};
 const left=v.minutes*60-el;
 return {state:left<0?"over":left<=S.settings.alertMin*60?"soon":"ok",left:left,el:el};
}

/* ============ printing (80mm thermal) ============ */
function prnCfg(){let o={};try{o=JSON.parse(localStorage.getItem("ls_print")||"{}")||{}}catch(e){}
 const n=(v,a,b,d)=>{v=parseFloat(v);return isFinite(v)?Math.min(b,Math.max(a,v)):d};
 return {w:[58,80].indexOf(+o.w)>=0?+o.w:80,fs:n(o.fs,9,18,12),m:n(o.m,0,10,4),cp:Math.round(n(o.cp,1,3,1)),a4:o.a4==="A5"?"A5":"A4",a4m:n(o.a4m,5,25,14),a4f:n(o.a4f,11,18,14)}}
function prnFrame(css,body){
 const f=document.createElement("iframe");f.style.cssText="position:fixed;width:0;height:0;border:0;";document.body.appendChild(f);
 const d=f.contentWindow.document;d.open();
 d.write('<html dir="'+(lang==="ar"?"rtl":"ltr")+'"><head><meta charset="utf-8"><style>'+css+'</style></head><body>'+body+"</body></html>");
 d.close();f.contentWindow.focus();setTimeout(()=>{try{f.contentWindow.print()}catch(e){}setTimeout(()=>f.remove(),3000)},300);
}
function printHTML(body){
 const c=prnCfg(),one='<div class="pg">'+body+"</div>";let all="";for(let i=0;i<c.cp;i++)all+=one;
 prnFrame("@page{size:"+c.w+"mm auto;margin:0}body{width:"+(c.w-2*c.m)+"mm;margin:0 auto;padding:3mm 0;font-family:Tahoma,Arial,sans-serif;font-size:"+c.fs+"px;color:#000}.pg{page-break-after:always}.pg:last-child{page-break-after:auto}h1{font-size:"+(c.fs+4)+"px;text-align:center;margin:0}h2{font-size:"+(c.fs+1)+"px;text-align:center;margin:4px 0}.c{text-align:center}.r{display:flex;justify-content:space-between;gap:6px}hr{border:0;border-top:1px dashed #000;margin:6px 0}.kid{margin:5px 0}.b{font-weight:700}",all);
}
function rcptHead(title,rno,ts){
 return '<h1>'+esc(S.settings.venue)+'</h1>'+(S.settings.branch?'<div class="c">'+esc(S.settings.branch)+'</div>':'')+(S.settings.prnHead?'<div class="c">'+esc(S.settings.prnHead).replace(/\n/g,"<br>")+'</div>':'')+'<h2>'+title+' • '+t("rcptNo")+' '+rno+'</h2><div class="c">'+fDate(ts)+' '+fTime(ts)+'</div><hr>';
}
function receiptEntry(vs){
 const g=G(vs[0].guardianId);
 let h=rcptHead(t("rcptEntry"),vs[0].rno,vs[0].checkIn)+'<div class="r"><span>'+t("guardian")+'</span><span class="b">'+esc(g.name)+"</span></div><hr>";
 vs.forEach(v=>{
  const ex=v.planType==="open"?t("open"):fTime(v.checkIn+v.minutes*60000);
  h+='<div class="kid"><div class="b">'+esc(C(v.childId).name)+'</div><div class="r"><span>'+t("checkIn")+'</span><span>'+fTime(v.checkIn)+'</span></div><div class="r"><span>'+t("expectedExit")+'</span><span>'+ex+'</span></div><div class="r"><span>'+t("plan")+'</span><span>'+esc(pn(v))+'</span></div><div class="r"><span>'+t("price")+'</span><span>'+(v.payMode==="pkg"?t("fromPackage"):v.planType==="open"?esc(money(v.rate))+" / 30":esc(money(v.price)))+"</span></div></div>";
 });
 return h+(vs[0].prepaid?"<hr>"+(()=>{const inv=S.invoices.find(x=>x.id===vs[0].invoiceId);return inv?rw(t("paidTag")+" • "+t("rcptNo")+" "+inv.no,money(inv.total),true):""})():"")+'<hr><div class="c">'+prnFoot()+"</div>";
}
function receiptExitGroup(vs,inv){
 const g=G(vs[0].guardianId),ts=vs[0].checkOut;let tot=0;
 let h=rcptHead(t("rcptExit"),vs[0].rno+(inv?" / "+inv.no:""),ts)+'<div class="r"><span>'+t("guardian")+'</span><span class="b">'+esc(g.name)+"</span></div><hr>";
 vs.forEach(v=>{const dur=Math.round((v.checkOut-v.checkIn-(v.pausedMs||0))/60000),sub=(v.total||0)+(v.itemsTotal||0),its=vItems(v);tot+=sub;
  /* إيصال مضغوط: سطر للاسم والمجموع، سطر واحد للوقت والمدة والباقة، سطر للسعر، سطر واحد لكل البنود */
  h+='<div class="kid"><div class="r b"><span>'+esc(C(v.childId).name)+'</span><span>'+esc(money(sub))+'</span></div>'+
  '<div class="r" style="font-size:11px"><span>'+fTime(v.checkIn)+" → "+fTime(v.checkOut)+" • "+fMin(dur)+" • "+esc(pn(v))+"</span></div>"+
  (v.payMode==="pkg"?'<div class="r"><span>'+t("fromPackage")+'</span><span>'+fMin(v.pkgMins||0)+"</span></div>":'<div class="r"><span>'+t("planPrice")+'</span><span>'+esc(money(v.price))+"</span></div>")+
  (v.lateFee>0?'<div class="r"><span>'+t("late")+" ("+fMin(v.lateMin)+')</span><span>'+esc(money(v.lateFee))+"</span></div>":"")+
  (its.length?'<div class="r"><span>'+its.map(x=>esc(x.name)+(x.qty>1?" ×"+x.qty:"")).join("، ")+'</span><span>'+esc(money(its.reduce((a,x)=>a+x.qty*x.price,0)))+"</span></div>":"")+"</div><hr>";
 });
 if(inv&&inv.disc&&inv.disc.amount>0)h+='<div class="r"><span>'+t("discount")+'</span><span>-'+esc(money(inv.disc.amount))+"</span></div>";
 h+='<div class="r b"><span>'+t("total")+'</span><span>'+esc(money(inv?inv.total:tot))+'</span></div><hr><div class="c">'+t("thanks")+"</div>";
 return h;
}
function receiptExit(v){
 const g=G(v.guardianId);const dur=Math.round((v.checkOut-v.checkIn-(v.pausedMs||0))/60000);
 let h=rcptHead(t("rcptExit"),v.rno,v.checkOut)+'<div class="r"><span>'+t("guardian")+'</span><span class="b">'+esc(g.name)+'</span></div><hr><div class="kid"><div class="b">'+esc(C(v.childId).name)+'</div>';
 h+='<div class="r"><span>'+t("checkIn")+'</span><span>'+fTime(v.checkIn)+'</span></div><div class="r"><span>'+t("checkOut")+'</span><span>'+fTime(v.checkOut)+'</span></div><div class="r"><span>'+t("duration")+'</span><span>'+fMin(dur)+'</span></div><div class="r"><span>'+t("plan")+'</span><span>'+esc(pn(v))+"</span></div></div><hr>";
 h+=(v.payMode==="pkg"?'<div class="r"><span>'+t("fromPackage")+'</span><span>'+fMin(v.pkgMins||0)+"</span></div>":'<div class="r"><span>'+t("planPrice")+'</span><span>'+esc(money(v.price))+"</span></div>");
 if(v.lateFee>0)h+='<div class="r"><span>'+t("late")+" ("+fMin(v.lateMin)+')</span><span>'+esc(money(v.lateFee))+"</span></div>";
 vItems(v).forEach(x=>{h+='<div class="r"><span>'+esc(x.name)+(x.qty>1?" ×"+x.qty:"")+'</span><span>'+esc(money(x.qty*x.price))+"</span></div>"});
 h+='<div class="r b"><span>'+t("total")+'</span><span>'+esc(money((v.total||0)+(v.itemsTotal||0)))+'</span></div><hr><div class="c">'+t("thanks")+"</div>";
 return h;
}

/* ============ shell ============ */
let view="present";
const views={};
function setLang(l){lang=l;try{localStorage.setItem("ls_lang",l)}catch(e){}render()}
/* manual theme: "" = follow the OS, "dark" / "light" = forced. Per device (localStorage), never synced. */
const THEMES=["","dark","light"];
let theme=(()=>{try{const v=localStorage.getItem("ls_theme");return v==="dark"||v==="light"?v:""}catch(e){return ""}})();
function applyTheme(){
 const r=document.documentElement;
 if(theme)r.setAttribute("data-theme",theme);else r.removeAttribute("data-theme");
 const m=document.querySelectorAll('meta[name="theme-color"]');
 if(m.length>1){const c=theme==="dark"?["#2a2470","#2a2470"]:theme==="light"?["#3f33b0","#3f33b0"]:["#3f33b0","#2a2470"];m[0].setAttribute("content",c[0]);m[1].setAttribute("content",c[1])}
}
function setTheme(v){theme=v==="dark"||v==="light"?v:"";try{if(theme)localStorage.setItem("ls_theme",theme);else localStorage.removeItem("ls_theme")}catch(e){}applyTheme();render()}
function cycleTheme(){setTheme(THEMES[(THEMES.indexOf(theme)+1)%THEMES.length])}
function themeBtn(){const k=theme==="dark"?"themeDark":theme==="light"?"themeLight":"themeAuto";const ic=theme==="dark"?"🌙":theme==="light"?"☀️":"🌓";return '<button class="btn sm themebtn" onclick="cycleTheme()" title="'+esc(t(k))+'" aria-label="'+esc(t(k))+'">'+ic+'</button>'}
applyTheme();
function go(v){view=v;ALK={};render()}
function render(){
 document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";
 document.title=S.settings.venue;
 if(!me){return renderLogin()}
 const items=[["present","present",true],["entry","newEntry",can("entry")],["pos","posTitle",can("pos")],["shift","shiftTitle",can("shift")],["invoices","invoices",can("invoices")],["expenses","expTitle",can("expense")],["parties","partiesTitle",can("parties")],["hr","hrTitle",can("attendance")||can("hr")],["inventory","invTitle",can("inventory")],["maint","maintTitle",can("report")],["reports","reportsTitle",can("reportShift")],["guardians","guardians",can("guardians")],["settings","settings",can("settings")||can("users")||can("audit")]].filter(x=>x[2]);
 if(view==="audit"){window._st="audit";view="settings"}
 if(!items.some(x=>x[0]===view))view="present";
 $("#app").innerHTML='<header><h1>'+esc(S.settings.venue)+(S.settings.branch?" – "+esc(S.settings.branch):"")+'</h1>'+branchBadge()+'<span class="who">'+esc(me.name)+" ("+t(ROLES[me.role])+')</span><button class="btn sm" onclick="setLang(\''+(lang==="ar"?"en":"ar")+'\')">'+(lang==="ar"?"English":"عربي")+'</button>'+themeBtn()+'<button class="btn sm" onclick="logout()">'+t("logout")+'</button></header><nav>'+
  items.map(x=>'<button class="'+(view===x[0]?"on":"")+'" onclick="go(\''+x[0]+'\')">'+t(x[1])+"</button>").join("")+'</nav><main id="view"></main>';
 {const cb=document.getElementById("cartbar");if(cb&&view!=="pos")cb.remove();const hd=document.querySelector("header");if(hd)document.documentElement.style.setProperty("--hh",hd.offsetHeight+"px");const on=document.querySelector("nav button.on");if(on&&on.scrollIntoView)try{on.scrollIntoView({inline:"center",block:"nearest"})}catch(e){}}
 views[view]();
 try{syBannerApply();drBannerApply()}catch(e){}
}
function renderLogin(){
 const act=S.users.filter(u=>u.active);
 if(!act.length)return renderSetup();
 $("#app").innerHTML='<div class="login card"><h2>'+t("appName")+'</h2><label>'+t("user")+'<select id="lu">'+act.map(u=>'<option value="'+u.id+'">'+esc(u.name)+" – "+t(ROLES[u.role])+"</option>").join("")+'</select></label><label>'+t("pin")+'<input id="lp" type="password" inputmode="numeric" maxlength="4" onkeydown="if(event.key===\'Enter\')doLogin()"></label><button class="btn pri big" onclick="doLogin()">'+t("enter")+'</button>'+'<p class="muted" style="font-size:11px;text-align:center;margin-top:14px">'+t("rights")+'</p><div class="row"><button class="btn sm" onclick="setLang(\''+(lang==="ar"?"en":"ar")+'\')">'+(lang==="ar"?"English":"عربي")+"</button>"+themeBtn()+"</div></div>";
}
/* ============ first run: create the first admin (no default PINs) ============ */
/* كود إعداد أول مدير: الـ hash فقط داخل الملف (SHA-256)؛ فارغ = بدون كود. يُضبط بـ tools/set-setup-code.js
   ملاحظة: حماية خفيفة لأن الصفحة ثابتة؛ بيانات النظام نفسها محمية بتسجيل دخول Supabase */
let SETUP_H="5ddb07f58f80989eb9151a33e328e664b57e3247851364c7f12960dac4692962";
let SC_FAIL={n:0,until:0};
function setupCodeOk(v){
 if(!SETUP_H)return true;
 if(SC_FAIL.until>Date.now()){toast(t("setupCodeLock"));return false}
 if(sha256("ka-setup|"+norm(v))===SETUP_H){SC_FAIL.n=0;return true}
 if(++SC_FAIL.n>=5){SC_FAIL.until=Date.now()+60000;SC_FAIL.n=0}
 log("setup code failed","");toast(t("setupCodeBad"));return false;
}
function setupNeeded(){return !((S&&S.users)||[]).some(u=>u.active)}
function pinWeak(p){return /^(\d)\1{3}$/.test(p)||["1234","4321","0123","3210","2345","5432","6789","9876"].includes(p)}
function renderSetup(){
 $("#app").innerHTML='<div class="login card"><h2>'+t("appName")+'</h2><h3>'+t("setupTitle")+'</h3><p class="muted">'+t("setupHint")+'</p>'+
 (SETUP_H?'<label>'+t("setupCode")+'<input id="sc" type="password" dir="ltr" autocomplete="off"></label>':"")+
 '<label>'+t("setupName")+'<input id="sn" autocomplete="off"></label>'+
 '<label>'+t("setupPin")+'<input id="sp" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>'+
 '<label>'+t("setupPin2")+'<input id="sp2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password" onkeydown="if(event.key===\'Enter\')setupAdmin()"></label>'+
 '<button class="btn pri big" onclick="setupAdmin()">'+t("setupCreate")+'</button>'+
 '<details style="margin-top:14px"><summary>'+t("setupJoin")+'</summary><p class="muted">'+t("setupJoinHint")+'</p>'+
 '<label>'+t("syUrl")+'<input id="syu" dir="ltr" value="'+esc(SY.url)+'"></label><label>'+t("syKey")+'<input id="syk" dir="ltr" value="'+esc(SY.key)+'"></label>'+
 '<label>'+t("syEmail")+'<input id="sye" dir="ltr" value="'+esc(SY.email)+'"></label><label>'+t("syPass")+'<input id="syp" type="password" dir="ltr"></label>'+
 '<div class="muted" id="symsg"></div><button class="btn" onclick="syJoinDB()">'+t("setupJoinBtn")+'</button></details>'+
 '<p class="muted" style="font-size:11px;text-align:center;margin-top:14px">'+t("rights")+'</p><div class="row"><button class="btn sm" onclick="setLang(\''+(lang==="ar"?"en":"ar")+'\')">'+(lang==="ar"?"English":"عربي")+"</button>"+themeBtn()+"</div></div>";
}
function setupAdmin(){
 if(!setupNeeded())return;
 if(!setupCodeOk($("#sc")?$("#sc").value:""))return;
 const name=($("#sn").value||"").trim(),p1=norm($("#sp").value),p2=norm($("#sp2").value);
 if(!name){toast(t("setupNoName"));return}
 if(!/^\d{4}$/.test(p1)){toast(t("setupPin4"));return}
 if(p1!==p2){toast(t("setupMismatch"));return}
 if(pinWeak(p1)){toast(t("setupWeak"));return}
 const u={id:uid(),name:name,role:"admin",active:true,branch:"all"};pinSet(u,p1);S.users.push(u);
 me=u;APIN=p1;log("first admin created",name);bindBranch();try{sessionStorage.setItem("ls_user",u.id)}catch(e){}save();view="present";render();
}
/* حماية الدخول: قفل مؤقت بعد 5 محاولات خاطئة لنفس المستخدم، ويتضاعف زمن القفل (30ث، 60ث، 2د ... حتى 15د) */
const PINFK="ls_pinfail";
function pinFails(){try{return JSON.parse(localStorage.getItem(PINFK)||"{}")}catch(e){return {}}}
function pinFailSave(o){try{localStorage.setItem(PINFK,JSON.stringify(o))}catch(e){}}
function pinLockLeft(id){const f=pinFails()[id];return f&&f.until>Date.now()?Math.ceil((f.until-Date.now())/1000):0}
function pinFailAdd(id){const o=pinFails(),f=o[id]||{n:0,until:0};f.n++;if(f.n>=5)f.until=Date.now()+Math.min(900000,30000*Math.pow(2,f.n-5));o[id]=f;pinFailSave(o);log("login failed",id)}
function doLogin(){
 const u=S.users.find(x=>x.id===$("#lu").value&&x.active);
 const lk=u?pinLockLeft(u.id):0;
 if(lk){toast(t("pinLocked")+" "+lk+" "+t("secs"));return}
 if(!u||!pinOk(u,norm($("#lp").value))){if(u){pinFailAdd(u.id);save()}toast(t("wrongPin"));return}
 {const o=pinFails();if(o[u.id]){delete o[u.id];pinFailSave(o)}}
 me=u;APIN=(u.role==="admin"||u.role==="ops")?norm($("#lp").value):null;if(APIN)apinRemember(APIN);bindBranch();try{sessionStorage.setItem("ls_user",u.id)}catch(e){}log("login");autoBackup();save();view="present";render();setTimeout(lsWarn,1500);
}
/* خروج تلقائي عند عدم النشاط (الافتراضي 30 دقيقة؛ S.settings.idleMin=0 لإيقافه) */
let lastAct=Date.now();
function idleLimit(){const m=S&&S.settings&&S.settings.idleMin;return (m==null?30:+m)*60000}
function idleCheck(){if(!me)return;const L=idleLimit();if(L>0&&Date.now()-lastAct>L){toast(t("idleOut"));logout()}}
["click","keydown","touchstart","mousemove"].forEach(e=>document.addEventListener(e,()=>{lastAct=Date.now()},{passive:true,capture:true}));
setInterval(idleCheck,30000);
function logout(){log("logout");save();me=null;APIN=null;try{sessionStorage.removeItem("ls_user")}catch(e){}render()}
