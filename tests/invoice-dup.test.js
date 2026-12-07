// فاتورة الخروج برقم ثابت: لا فاتورتين لنفس الزيارة. node tests/invoice-dup.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
(async()=>{
 E("go('shift')");if($("#oc")){$("#oc").value="0";w.openShift()}
 E("S.settings.pickupCheck=false;window.V=S.visits.find(v=>v.status==='in'&&!v.prepaid&&calc(v,Date.now()).base>0)");
 ok(E("!!V"),"found visit with a charge");
 E("checkoutModal(V.id);confirmCheckout()");
 ok(E("P&&P.invId")==="co_"+E("V.id"),"payment carries deterministic invoice id");
 // جهاز آخر أنشأ نفس الفاتورة قبل التأكيد
 E("S.invoices.push({id:'co_'+V.id,no:999,lines:[],total:1,payments:[],visitIds:[V.id],void:null})");
 const n=E("S.invoices.length");w.payConfirm();
 ok(E("S.invoices.length")===n,"second invoice with same id is refused");
 ok(E("V.status")==="in","visit not closed by the refused attempt");
 process.exit(bad?1:0);
})();
