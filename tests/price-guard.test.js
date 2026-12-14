// تعديل سعر الباقة عند الخروج يحتاج صلاحية الخصم (الكاشير العادي لا يستطيع تخفيضه). node tests/price-guard.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
function login(id,pin){E("me&&logout()");$("#lu").value=id;$("#lp").value=pin;w.doLogin()}
function mkVisit(){E("S.visits.length=0;S.children.length=0;S.guardians.length=0;S.children.push({id:'c1',name:'ط',guardianId:'g1',age:5});S.guardians.push({id:'g1',name:'و',phones:['01000001111']});S.visits.push({id:'v1',rno:1,childId:'c1',guardianId:'g1',status:'in',planType:'fixed',minutes:60,price:70,checkIn:Date.now()-20*60000,planName:{ar:'ساعة',en:'1h'}})")}
login("u1","1111");mkVisit();
E("S.settings.pickupCheck=false;checkoutModal('v1')");
ok(!!$("#cbp")&&$("#cbp").disabled,"cashier: plan price field is disabled");
E("closeModal()");
login("u3","3333");mkVisit();E("S.settings.pickupCheck=false;checkoutModal('v1')");
ok(!!$("#cbp")&&!$("#cbp").disabled,"ops/supervisor with discount right: field enabled");
E("closeModal()");
login("u1","1111");mkVisit();E("grp=0;checkoutGroupModal('g1')");
const g=$("#gbp0");ok(!g||g.disabled,"group exit: cashier cannot edit price");
process.exit(bad?1:0);
