const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
E("go('shift')");if($("#oc")){$("#oc").value="0";w.openShift()}
const g=E("S.guardians[0].id");E("S.loyaltyTx=[];S.settings.loy=undefined");
const pay=(price,gid,pre)=>{E("payOpen({title:'t',lines:[{type:'cafe',name:'x',qty:1,price:"+price+"}],gid:"+(gid?"'"+gid+"'":"null")+",print:false})");if(pre)E(pre);w.payConfirm();return E("S.invoices[S.invoices.length-1]")};
// earn: 1 point per 10 EGP
let inv=pay(105,g);ok(E("loyBal('"+g+"')")===10&&inv.loyEarn===10,"105 EGP earns 10 points");
inv=pay(100,null);ok(inv.gid===null&&!inv.loyEarn,"no guardian => no points");
// top-up lines earn nothing
E("S.loyaltyTx=[]");E("payOpen({title:'t',lines:[{type:'topup',name:'tp',qty:1,price:100},{type:'cafe',name:'x',qty:1,price:30}],gid:'"+g+"',print:false})");w.payConfirm();
ok(E("loyBal('"+g+"')")===3,"top-up excluded from points (3)");
// redeem a reward (needs balance)
E("S.loyaltyTx=[];loyAdd('"+g+"',150,'adjust',null,'seed')");
E("payOpen({title:'t',lines:[{type:'cafe',name:'x',qty:1,price:200}],gid:'"+g+"',print:false})");
ok(/loyr/.test(w.document.body.innerHTML),"redeem block shown when balance>0");
E("document.getElementById('loyr').value='lr1';loyApply()");
ok(E("P.loy&&P.loy.pts")===100&&E("pCalc().total")===140,"reward applied: -60 EGP => 140");
w.payConfirm();inv=E("S.invoices[S.invoices.length-1]");
ok(inv.total===140&&inv.disc.amount===60&&/الولاء|Loyalty/.test(inv.disc.reason),"invoice carries loyalty discount ("+inv.disc.amount+")");
ok(E("loyBal('"+g+"')")===150-100+14,"balance = 150-100+14 earned ("+E("loyBal('"+g+"')")+")");
// reward bigger than due is rejected
E("S.loyaltyTx=[];loyAdd('"+g+"',500,'adjust',null,'seed')");E("payOpen({title:'t',lines:[{type:'cafe',name:'x',qty:1,price:30}],gid:'"+g+"',print:false})");
E("document.getElementById('loyr').value='lr1';loyApply()");ok(E("P.loy")===null,"reward larger than the bill is refused");
// amount discount by points (0.5 EGP per point)
E("document.getElementById('loyr').value='amt';document.getElementById('loya').value='20';loyApply()");
ok(E("P.loy&&P.loy.value")===10&&E("pCalc().total")===20,"20 points => 10 EGP off");
w.payConfirm();
// void restores redeemed and removes earned
const before=E("loyBal('"+g+"')");inv=E("S.invoices[S.invoices.length-1]");
E("i=S.invoices[S.invoices.length-1];loyVoid(i)");
ok(E("loyBal('"+g+"')")===before+20-inv.loyEarn,"void gives back redeemed points and removes earned");
// refund removes proportional points
E("S.loyaltyTx=[]");inv=pay(100,g);const b2=E("loyBal('"+g+"')");E("loyRefund('"+inv.id+"',50)");
ok(E("loyBal('"+g+"')")===b2-5,"refund of 50 EGP removes 5 points");
// manual adjustment cannot go negative
ok(E("(()=>{const b=loyBal('"+g+"');document.body.insertAdjacentHTML('beforeend','<input id=\"lj\" value=\"-9999\"><input id=\"ljn\" value=\"x\">');loyAdjust('"+g+"');return loyBal('"+g+"')===b})()"),"adjustment below zero refused");
// settings card + save
E("go('settings')");ok(!!$("#loycard"),"loyalty settings card present");
E("document.getElementById('ly_per').value='20';loySave()");ok(E("S.settings.loy.per")===20,"settings saved (per 20)");
// erase removes ledger (fresh guardian with no visits)
E("S.guardians.push({id:'gZ',name:'ليلى سامي',phone:'01099998888',morePhones:[]});loyAdd('gZ',5,'adjust',null,'z')");E("guardianErase('gZ')");
ok(E("S.loyaltyTx.filter(x=>x.gid==='gZ').length")===0&&E("S.guardians.some(x=>x.id==='gZ')")===false,"erase removes loyalty ledger");
process.exit(bad?1:0);
