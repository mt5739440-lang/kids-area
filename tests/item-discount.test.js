// خصم على مستوى الصنف داخل شاشة الدفع. node tests/item-discount.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,d=w.document,$=s=>d.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const shift=()=>{E("go('shift')");if($("#oc")){$("#oc").value="0";w.openShift()}};shift();
function open(){E("S.invoices.length=0;P=null;payOpen({title:'t',print:false,lines:[{type:'cafe',name:'عصير',qty:2,price:30},{type:'game',name:'لعبة',qty:1,price:40},{type:'topup',name:'شحن',qty:1,price:100}]})")}
open();
ok(E("pCalc().total")===200&&E("pCalc().d")===0,"no discount: total 200");
ok(d.querySelectorAll(".ldrow").length===2,"item discount row only for non-topup lines (2)");
// 10% على العصير (60) = 6
$("#ldt_0").value="pct";$("#ldv_0").value="10";w.pLine(0);
ok(E("pCalc().lineD")===6&&E("pCalc().total")===194,"10% of juice 60 -> 6, total 194");
// 5 جنيه على اللعبة
$("#ldt_1").value="amt";$("#ldv_1").value="5";w.pLine(1);
ok(E("pCalc().lineD")===11&&E("pCalc().total")===189,"+5 EGP on game -> lineD 11, total 189");
// لا يتجاوز قيمة السطر
$("#ldt_1").value="amt";$("#ldv_1").value="999";w.pLine(1);
ok(E("pCalc().lda[1]")===40,"capped at line value");
$("#ldv_1").value="5";w.pLine(1);
// خصم الفاتورة يُطبَّق على الباقي (الشحن لا يُخصم): 10% من (100-11)=8.9
E("P.disc.type='pct';P.disc.value=10");
ok(E("pCalc().d")===19.9&&E("pCalc().total")===180.1,"invoice 10% applies after item discounts, topup excluded: d="+E("pCalc().d"));
E("P.disc.value=0");
// الدفع يتطلب سببًا
E("P.rows=[{m:'cash',a:pCalc().total}]");
w.payConfirm();ok(E("S.invoices.length")===0,"blocked without reason");
E("P.disc.reason='عميل دائم'");w.payConfirm();
ok(E("S.invoices.length")===1,"paid with reason");
const inv=E("S.invoices[0]");
ok(inv.total===189&&inv.disc.amount===11&&inv.sub===200,"invoice: sub 200, disc 11, total 189");
ok(inv.lines[0].ld===6&&inv.lines[1].ld===5&&inv.lines[2].ld===undefined,"per-line discounts stored");
const rc=E("receiptInvoice(S.invoices[0])");ok(/-6\b|-6\.00|6/.test(rc)&&(rc.match(/<div class="r"><span>&nbsp;/g)||[]).length===2,"receipt shows 2 item-discount rows");
// قسيمة تلغي خصم الأصناف
open();$("#ldv_0").value="10";w.pLine(0);ok(E("pCalc().lineD")===6,"line discount active");
E("P.coupon={code:'X',type:'pct',value:10};");ok(E("pCalc().lineD")===0,"coupon disables item discounts");
// إعادة الفتح لا تحمل خصمًا قديمًا
open();ok(E("pCalc().lineD")===0,"reopen starts clean");
// كاشير بدون صلاحية لا يرى الصفوف
E("logout()");$("#lu").value="u1";$("#lp").value="1111";w.doLogin();
shift();
open();ok(d.querySelectorAll(".ldrow").length===0,"cashier without discount right sees no item-discount rows");
process.exit(bad?1:0);
