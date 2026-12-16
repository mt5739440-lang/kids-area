// المرحلة 3: استرجاع الآجل، إعادة الطباعة، نقاط الولاء على المدفوع، قفل الخروج المزدوج. node tests/phase3.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
w.eval("window.printHTML=function(h){window.__p=h};window.printA4=function(){}");
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 E("S.shifts.forEach(s=>{if(s.status==='open')s.status='closed'});S.shifts.push({id:'shT',userId:'u4',openedAt:Date.now(),status:'open',openingCash:0});1");
 const mkInv=(id,total,paid,gid)=>E("(function(){const i={id:'"+id+"',no:900,cashier:'u4',createdAt:Date.now(),shift:'shT',lines:[{type:'cafe',name:'x',qty:1,price:"+total+",total:"+total+",ret:0}],sub:"+total+",disc:{type:'pct',value:0,amount:0,reason:'',by:null},total:"+total+",payments:"+(paid>0?"[{m:'cash',a:"+paid+",shift:'shT',at:Date.now()}]":"[]")+",creditAmt:"+(total-paid)+",gid:"+(gid?"'"+gid+"'":"null")+",visitIds:[],void:null};S.invoices.push(i);return i.id})()");
 const refund=async(id,q)=>{E("refundForm('"+id+"','u4')");$("#rq0").value=String(q);$("#rr").value="test";E("refCalc()");w.__split=$("#rsplit").textContent;E("refundDo()")};
 // 1) فاتورة آجل بالكامل 100 ولا مدفوع: الاسترجاع يخفّض المديونية ولا يخرج نقدًا
 let id=mkInv("c1",100,0);ok(E("dueOf(S.invoices.find(i=>i.id==='c1'))")===100,"credit invoice: due 100");
 await refund(id,1);let r=E("S.refunds.filter(x=>x.inv==='c1')[0]");
 ok(r&&r.a===100&&r.cash===0,"refund on unpaid credit: value 100, cash out 0");
 ok(E("dueOf(S.invoices.find(i=>i.id==='c1'))")===0,"debt cleared by the refund (due 0)");
 // 2) 60 مدفوع و40 آجل، استرجاع 50 (الكمية 1 من سطر سعره 100 => 100): نستخدم سطرًا بسعر 50 عبر فاتورة 100 = سطران
 E("S.invoices.push({id:'c2',no:901,cashier:'u4',createdAt:Date.now(),shift:'shT',lines:[{type:'cafe',name:'a',qty:1,price:50,total:50,ret:0},{type:'cafe',name:'b',qty:1,price:50,total:50,ret:0}],sub:100,disc:{type:'pct',value:0,amount:0,reason:'',by:null},total:100,payments:[{m:'cash',a:60,shift:'shT',at:Date.now()}],creditAmt:40,gid:null,visitIds:[],void:null});1");
 ok(E("dueOf(S.invoices.find(i=>i.id==='c2'))")===40,"partly paid: due 40");
 await refund("c2",1);r=E("S.refunds.filter(x=>x.inv==='c2')[0]");
 ok(/10/.test(w.__split)&&/40/.test(w.__split),"refund form shows the cash / debt split: "+w.__split);
 ok(r.a===50&&r.cash===10,"refund 50 on due 40: debt first, only 10 leaves the drawer (cash "+r.cash+")");
 ok(E("dueOf(S.invoices.find(i=>i.id==='c2'))")===0,"due after refund is 0");
 // 3) مدفوعة بالكامل: الاسترجاع كله نقدًا والمديونية صفر (السلوك القديم)
 id=mkInv("c3",80,80);await refund(id,1);r=E("S.refunds.filter(x=>x.inv==='c3')[0]");
 ok(r.a===80&&r.cash===80&&E("dueOf(S.invoices.find(i=>i.id==='c3'))")===0,"fully paid invoice: whole refund is cash, due 0");
 // 4) استرجاع قديم بلا cash يُعامل كنقد: due لا يتغيّر
 E("S.invoices.push({id:'c4',no:904,cashier:'u4',createdAt:Date.now(),shift:'shT',lines:[{type:'cafe',name:'a',qty:1,price:90,total:90,ret:1}],sub:90,disc:{amount:0},total:90,payments:[{m:'cash',a:90,shift:'shT',at:Date.now()}],creditAmt:0,gid:null,visitIds:[],void:null});S.refunds.push({id:'old',inv:'c4',items:[],a:90,m:'cash',reason:'x',by:'u4',at:Date.now(),shift:'shT'});1");
 ok(E("dueOf(S.invoices.find(i=>i.id==='c4'))")===0,"legacy refund (no cash field) keeps due unchanged");
 // 5) إقفال الوردية: النقد الخارج = cash فقط
 const net=E("shiftStats(S.shifts.find(s=>s.id==='shT')).net.cash"),refAmt=E("shiftStats(S.shifts.find(s=>s.id==='shT')).refAmt");
 // مدفوعات: c2 60 + c3 80 + c4 90 = 230. نقد خارج: c1 0 + c2 10 + c3 80 + c4(قديم) 90 = 180 => صافي 50. قيمة المرتجع: 100+50+80+90 = 320
 ok(net===50&&refAmt===320,"shift: drawer net uses cash out only ("+net+"), refund value still counts (320: "+refAmt+")");
 // 6) إعادة الطباعة: الفاتورة كما صدرت
 E("S.invoices.push({id:'rp1',no:950,cashier:'u4',createdAt:Date.now(),shift:'shT',lines:[{type:'visit',name:'v',qty:1,price:100,total:100,ret:0}],sub:100,disc:{type:'amt',value:20,amount:20,reason:'REASON20',by:'u4'},total:80,payments:[{m:'cash',a:80,shift:'shT',at:Date.now()}],creditAmt:0,gid:null,visitIds:['rpv'],void:null});");
 E("S.visits.push({id:'rpv',rno:77,childId:S.children[0].id,guardianId:S.children[0].guardianId,status:'out',checkIn:Date.now()-3600000,checkOut:Date.now(),planType:'fixed',planName:{ar:'ساعة',en:'1h'},minutes:60,price:100,total:100,exitInvoiceId:'rp1',group:'g77',items:[]});1");
 w.__p="";E("reprint('rpv')");const h1=w.__p;
 ok(h1===E("receiptInvoice(S.invoices.find(i=>i.id==='rp1'))")&&/20/.test(h1),"reprint prints the invoice receipt (with its discount), not the plain exit receipt");
 E("S.visits.push({id:'rpv2',rno:78,childId:S.children[0].id,guardianId:S.children[0].guardianId,status:'out',checkIn:Date.now()-3600000,checkOut:Date.now(),planType:'fixed',planName:{ar:'ساعة',en:'1h'},minutes:60,price:100,total:100,exitInvoiceId:'rp2',group:'g78',items:[]});S.invoices.push({id:'rp2',no:951,cashier:'u4',createdAt:Date.now(),shift:'shT',lines:[{type:'visit',name:'v',qty:1,price:200,total:200,ret:0}],sub:200,disc:{type:'amt',value:0,amount:0,reason:'',by:null},total:200,payments:[{m:'cash',a:200,shift:'shT',at:Date.now()}],creditAmt:0,gid:null,visitIds:['rpv','rpv2'],void:null});1");
 w.__p="";E("reprint('rpv2')");
 ok(w.__p===E("receiptExitGroup(['rpv','rpv2'].map(x=>S.visits.find(v=>v.id===x)),S.invoices.find(i=>i.id==='rp2'))"),"group invoice reprint uses the group receipt");
 // 7) نقاط الولاء
 const per=E("loyCfg().per");E("S.loyaltyTx=[]");
 const li=(tot,credit,po)=>{E("S.settings.loy=Object.assign({},S.settings.loy||{},{on:true,paidOnly:"+po+"})");return E("(function(){const inv={id:'L"+Math.random()+"',gid:'gL',lines:[{type:'cafe',name:'x',qty:1,price:"+tot+",total:"+tot+"}],total:"+tot+",creditAmt:"+credit+",payments:[]};loyPost(inv);return inv})()")};
 let inv=li(200,100,false);ok(inv.loyEarn===Math.floor(200/per),"default: points on the whole total (unchanged behaviour)");
 inv=li(200,100,true);ok(inv.loyEarn===Math.floor(100/per),"paid-only: points only on the paid part");
 E("S.invoices.push(Object.assign({},"+JSON.stringify(inv)+"))");
 const stored=E("S.invoices[S.invoices.length-1]");E("loyCollect(S.invoices[S.invoices.length-1],100)");
 ok(E("S.invoices[S.invoices.length-1].loyEarn")===Math.floor(200/per),"paid-only: collecting the credit adds the rest, capped at the full points");
 E("loyCollect(S.invoices[S.invoices.length-1],100)");ok(E("S.invoices[S.invoices.length-1].loyEarn")===Math.floor(200/per),"collecting again never exceeds the cap");
 E("S.settings.loy=Object.assign({},S.settings.loy,{paidOnly:false})");const n0=E("S.loyaltyTx.length");E("loyCollect({id:'z',gid:'gL',lines:[],total:100,loyEarn:0},100)");ok(E("S.loyaltyTx.length")===n0,"loyCollect does nothing when paid-only is off");
 // 8) قفل الخروج المزدوج أثناء انتظار السحب
 E("SY.on=true;SY.tok='t';SY.url='http://x';SY.key='k'");let slow=0;w.fetch=async()=>{slow++;await sleep(120);return {ok:true,status:200,text:async()=>"[]"}};
 E("window._co={id:'nonexistent',c:{}}");const p1=E("confirmCheckout()");ok(E("coLock")===true,"first checkout click takes the lock");
 const p2=E("confirmCheckout()");ok(p2===undefined,"second quick click is ignored");await p1;ok(E("coLock")===false,"lock released afterwards");
 E("SY.on=false");
 process.exit(bad?1:0);
})().catch(e=>{console.log("CRASH",e);process.exit(2)});
