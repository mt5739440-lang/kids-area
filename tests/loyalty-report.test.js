// تقرير الولاء. node tests/loyalty-report.test.js <html>
const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const td=E("dayKey(Date.now())");
E("S.guardians.length=0;S.loyaltyTx=[];S.settings.loy={on:true,per:10,ptVal:0.5,rewards:[]};S.guardians.push({id:'g1',name:'منى',phones:['01000000001']},{id:'g2',name:'هبة',phones:['01000000002']})");
const now=Date.now(),old=now-40*864e5;
E("S.loyaltyTx.push("+JSON.stringify([
 {id:'1',gid:'g1',pts:100,type:'earn',at:now},{id:'2',gid:'g1',pts:-40,type:'redeem',at:now},{id:'3',gid:'g1',pts:5,type:'adjust',at:now},
 {id:'4',gid:'g2',pts:30,type:'earn',at:old},{id:'5',gid:'g1',pts:50,type:'earn',at:old},{id:'x',gid:'gone',pts:9,type:'earn',at:now}]).slice(1,-1)+")");
const o=E("RT.loy('"+td+"','"+td+"')");const r=o.sheets[0].rows;
const m=r.find(x=>x[0]==="منى");
ok(m&&m[2]===100&&m[3]===40&&m[4]===5,"period earn 100, redeem 40, other 5 (old tx excluded)");
ok(m[5]===115&&m[6]===57.5,"balance includes all history: 115 pts = 57.5");
const h=r.find(x=>x[0]==="هبة");ok(h&&h[2]===0&&h[5]===30&&h[6]===15,"guardian with only old activity still shows balance 30");
const t=r[r.length-1];ok(t[5]===145&&t[6]===72.5,"total outstanding 145 pts = 72.5");
ok(!r.some(x=>x[0]==="gone"),"orphan tx ignored");
E("go('reports');R.tab='loy';R.from=R.to='"+td+"';render()");
ok(/تقرير الولاء/.test($("#view").textContent)&&/منى/.test($("#view").textContent),"tab rendered with guardian");
E("S.loyaltyTx.length=0");const e=E("RT.loy('"+td+"','"+td+"')");ok(/لا توجد حركات/.test(e.html),"empty state");
process.exit(bad?1:0);
