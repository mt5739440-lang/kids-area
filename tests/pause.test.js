const {JSDOM}=require("jsdom"),fs=require("fs");
const dom=new JSDOM(fs.readFileSync(process.argv[2],"utf8"),{runScripts:"dangerously",url:"http://localhost/",pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.print=()=>{};w.open=()=>{}}});
const w=dom.window,$=s=>w.document.querySelector(s),E=c=>w.eval(c);let bad=0;const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m);if(!c)bad++};
$("#lu").value="u4";$("#lp").value="4444";w.doLogin();
const M=60000;
E("window.V=S.visits.find(v=>v.status==='in'&&v.planType==='fixed');V.checkIn=Date.now()-40*60000;V.minutes=60;V.pausedMs=0;V.pausedAt=null");
const el0=E("Math.floor(info(V,Date.now()).el/60)");ok(el0===40,"elapsed 40 min before pause ("+el0+")");
E("visitPause(V.id)");ok(!!E("V.pausedAt"),"pause sets pausedAt");
E("V.pausedAt=Date.now()-15*60000");   // paused 15 min ago
ok(E("Math.floor(info(V,Date.now()+30*60000).el/60)")===25,"time frozen while paused (25 min = 40-15)");
E("visitResume(V.id)");ok(!E("V.pausedAt")&&E("Math.round(V.pausedMs/60000)")===15,"resume adds paused span (15 min)");
ok(E("Math.floor(info(V,Date.now()).el/60)")===25,"elapsed excludes paused time after resume");
ok(E("calc(V,Date.now()).late")===0,"no late fee: 25 of 60 min");
// checkout while paused closes the pause
E("V.pausedAt=Date.now()-5*60000");
ok(E("pauseEnd(V,Date.now()),V.pausedAt")===null&&E("Math.round(V.pausedMs/60000)")===20,"pauseEnd closes an open pause on checkout");
// UI buttons
E("V.pausedAt=null;go('present')");
const txt=()=>$("#view").textContent;
ok(/إيقاف الوقت/.test(txt()),"pause button shown");
E("visitPause(V.id)");ok(/متوقف/.test(txt())&&/تشغيل الوقت/.test(txt()),"paused tag + resume button shown");
// cashier can pause (checkout perm) ; audit logged
ok(E("S.audit.some(a=>a.action==='visit paused')"),"audit entry written");
process.exit(bad?1:0);
