const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
ok(/^\d{4}-\d{2}-\d{2}$/.test(E("dayKey(Date.now())")),"dayKey gives YYYY-MM-DD");
ok(E("dayKey(Date.UTC(2026,0,5,12))")==="2026-01-05","dayKey fixed date");
ok(E("dayKey(undefined)")==="Invalid Date","dayKey tolerates bad input");
ok(E("t('rate')")!=="rate","rate key defined");
ok((fs.readFileSync(process.argv[2],"utf8").match(/function guardianRows\(\)/g)||[]).length===1,"guardianRows defined once");
// payroll total row aligns with 12 columns
try{E("HR.month=dayKey(Date.now()).slice(0,7);go('hr');HR.tab='payroll';render()");}catch(e){}
const tb=[...w.document.querySelectorAll("#view table")].pop();
if(tb){const hdr=tb.querySelectorAll("thead th").length,last=[...tb.querySelectorAll("tbody tr")].pop();
 ok(hdr===12&&last.children.length===12,"payroll total row has 12 cells (hdr "+hdr+", row "+last.children.length+")");}
else ok(false,"payroll table found");
// single exit receipt shows cafe items and includes them in total
const html=E("(()=>{const v=S.visits[0]||mkVisit(S,S.children[0].id,S.settings.plans[0],Date.now()-1000,'g1',1,'u4','');v.status='out';v.checkOut=Date.now();v.total=50;v.items=[{pid:'zz',name:'عصير',qty:2,price:10,cat:'cafe'}];v.itemsTotal=20;return receiptExit(v)})()");
ok(/عصير/.test(html)&&/70/.test(html),"single exit receipt lists items and total 70");
// POS stock check subtracts reserved child orders
const r=E("(()=>{const p=S.products.find(x=>tracked(x));if(!p)return 'none';p.stock=5;const real=itemsFree(p);return [cartStockOk(p.id,real),cartStockOk(p.id,real+1)].join()})()");
ok(r==="true,false"||r==="none","cartStockOk uses itemsFree ("+r+")");
// erase also cleans free-text reason fields
const er=E("(()=>{const g=S.guardians[0]||(S.guardians.push({id:'gE',name:'سعاد منصور',phone:'01012345678',morePhones:[]}),S.guardians[0]);g.name='سعاد منصور';S.visits.forEach(v=>{if(v.status==='in')v.status='out'});S.refunds=[{id:'r1',reason:'طلبت سعاد منصور الإلغاء'}];S.invoices=[{id:'iE',no:9,lines:[],disc:{reason:'خصم لسعاد منصور'}}];S.bookings=[{id:'bE',cancel:{reason:'اعتذرت سعاد منصور'}}];guardianErase(g.id);return JSON.stringify([S.refunds[0].reason,S.invoices.find(i=>i.id==='iE').disc.reason,S.bookings.find(b=>b.id==='bE').cancel.reason])})()");
ok(!/سعاد منصور/.test(er),"erase cleans refund/discount/cancel reasons: "+er);
ok(!/plain text/.test(E("t('syWarn')")),"syWarn no longer claims plain-text PINs");
// POS hides items whose whole stock is reserved by in-park kids' orders
const pos=E("(()=>{const p=S.products.find(x=>x.active&&tracked(x));if(!p)return 'none';p.stock=3;S.visits.forEach(v=>{if(v.status==='in')v.status='out'});K.cat='all';K.showOut=false;go('pos');const has=()=>document.body.innerHTML.includes('cartAdd('+String.fromCharCode(39)+p.id+String.fromCharCode(39)+')');const before=has();S.visits.push({id:'vR',status:'in',childId:S.children[0].id,guardianId:S.guardians[0].id,items:[{pid:p.id,name:p.name,qty:3,price:p.price}],checkIn:Date.now()});const free=itemsFree(p);go('pos');const after=has();S.visits.pop();return [before,free,after].join()})()");
ok(pos==="none"||pos==="true,0,false","POS hides fully-reserved item ("+pos+")");
// package deduction honours the grace minutes (graceMin=5): 2h33 -> 2.5h, 2h36 -> 3h
const pk=E("(()=>{S.settings.graceMin=5;S.subs=[{id:'sx',gid:'gP',status:'active',remaining:600,expiresAt:Date.now()+864e5*30}];const now=Date.now(),r=m=>calc({payMode:'pkg',guardianId:'gP',checkIn:now-m*60000},now).pkg.mins;return [r(153),r(155),r(156),r(10),r(0)].join()})()");
ok(pk==="150,150,180,30,30","package units use grace ("+pk+")");
// visit note shows in the "present now" list
const vn=E("(()=>{const c=S.children[0];S.visits.forEach(v=>{if(v.status==='in')v.status='out'});S.visits.push(mkVisit(S,c.id,S.settings.plans[0],Date.now(),'gN',999,'u4','حساسية من المكسرات'));go('present');presentRows();const h=document.getElementById('rows').innerHTML;S.visits.pop();return h.includes('حساسية من المكسرات')})()");
ok(vn===true,"visit note is shown in present list ("+vn+")");
process.exit(bad?1:0);
