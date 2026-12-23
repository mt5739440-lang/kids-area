const {JSDOM}=require("jsdom");const fs=require("fs");
const html=fs.readFileSync(process.argv[2],"utf8");
const dom=new JSDOM(html,{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);
w.eval("window.printHTML=function(){};window.printA4=function(){};");
let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
const login=(id,pin)=>{if(E("me"))w.logout();$("#lu").value=id;$("#lp").value=pin;w.doLogin()};
login("u3","3333");
E("S.shifts.forEach(s=>{if(s.status==='open'){s.status='closed';s.closedAt=Date.now();s.expected=0;s.counted=0;s.diff=0}})");E("S.invoices.length=0");E("save()");
login("u1","1111");w.go("shift");$("#oc").value="0";w.openShift();
const sid=E("curShift().id");
const mk=(total,shift,voided,ago)=>E("S.invoices.push({id:uid(),no:nextNo('invoice'),cashier:me.id,createdAt:Date.now()-"+(ago||0)+",shift:'"+shift+"',total:"+total+",sub:"+total+",disc:{amount:0},creditAmt:0,payments:[{m:'cash',a:"+total+",shift:'"+shift+"'}],lines:[]"+(voided?",void:{shift:'"+shift+"'}":"")+"})");
mk(100,sid,false);mk(50,sid,false);mk(70,sid,true);          // voided one is excluded
mk(30,"old-shift",false);                                       // earlier shift today counts for the day only
mk(999,"older-shift",false,3*86400000);                       // three days ago, another shift: in neither total
w.go("shift");const txt=$("#view").textContent;
ok(E("shiftStats(curShift()).sales")===150,"shift sales = 150 (voided invoice excluded)");
ok(E("daySales()")===180,"today's total = 180 (both shifts, no void, no old day)");
ok(/إجمالي مبيعات الوردية/.test(txt)&&/إجمالي مبيعات اليوم/.test(txt),"shift screen shows both totals");
ok(/150/.test(txt)&&/180/.test(txt),"shift screen shows 150 and 180");
console.log(bad?"FAILED":"ALL OK");process.exit(bad?1:0);
