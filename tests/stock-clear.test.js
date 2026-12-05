const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
E("const p=S.products[0];p.track=true;stockMove(p,5,'in','','t');stockMove(p,-2,'adj','','t')");
const st=E("S.products[0].stock"),n=E("S.stockLog.length");
E("go('inventory')");
const btn=()=>[...w.document.querySelectorAll("#view button")].find(b=>/مسح حركة المخزون/.test(b.textContent));
ok(n>=2&&!!btn(),"clear button shown to admin ("+n+" moves)");
btn().click();
ok(E("S.stockLog.length")===0,"log emptied");ok(E("S.products[0].stock")===st,"stock quantities unchanged");
ok(E("S.audit.some(a=>a.action==='stock log cleared')"),"audit entry written");
ok(!btn(),"button hidden when log empty");
// cashier cannot
E("me=S.users.find(u=>u.role==='cashier');S.stockLog.push({id:'z',pid:S.products[0].id,d:1,after:1,type:'in',at:Date.now()});stockClear()");
ok(E("S.stockLog.length")===1,"cashier cannot clear");
process.exit(bad?1:0);
